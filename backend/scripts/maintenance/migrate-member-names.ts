import { isDeepStrictEqual } from "node:util";
import { readdir } from "node:fs/promises";
import mongoose from "mongoose";
import connectDB from "../../src/infrastructure/db/dbConfig.ts";
import { MemberNotification } from "../../src/schemas/collections/collaboration.schema.ts";
import { Member } from "../../src/schemas/collections/member.schema.ts";
import { MemberAuthToken } from "../../src/schemas/collections/member_auth_token.schema.ts";
import { SavedView } from "../../src/schemas/collections/saved_view.schema.ts";
import { Workspace } from "../../src/schemas/collections/workspace.schema.ts";
import { WorkspaceMembership } from "../../src/schemas/collections/workspace_membership.schema.ts";

type Database = NonNullable<typeof mongoose.connection.db>;

const collections = [
  { from: "user", to: "member", fields: { user_id: "member_id", user_name: "member_name" }, model: Member },
  { from: "user_auth_token", to: "member_auth_token", fields: { user_id: "member_id" }, model: MemberAuthToken },
  { from: "user_notification", to: "member_notification", fields: { user_id: "member_id" }, model: MemberNotification },
  { from: "workspace", to: "workspace", fields: { owner_user_id: "owner_member_id" }, model: Workspace },
  { from: "project", to: "project", fields: { owner_user_id: "owner_member_id" }, model: null },
  { from: "workspace_membership", to: "workspace_membership", fields: { user_id: "member_id" }, model: WorkspaceMembership },
  { from: "saved_view", to: "saved_view", fields: { user_id: "member_id" }, model: SavedView },
];

function indexOptions(options: Record<string, unknown>) {
  const { name, v, ns, key, background, ...retained } = options;
  return retained;
}

async function planCollections(db: Database, names: Set<string>) {
  return Promise.all(collections.map(async (entry) => {
    const { from, to, model } = entry;
    const fields: Record<string, string> = entry.fields;
    const replaceEmptyTarget = from !== to && names.has(from) && names.has(to);
    const source = names.has(from) ? from : to;
    if (!names.has(source)) return null;

    if (replaceEmptyTarget) {
      if (await db.collection(to).findOne({}, { projection: { _id: 1 } })) {
        throw new Error(`Both ${from} and ${to} exist and the target contains data.`);
      }
      const target = await db.listCollections({ name: to }, { nameOnly: false }).next();
      const targetIndexes = await db.collection(to).indexes();
      if (Object.keys(target?.options ?? {}).length || targetIndexes.some((index) =>
        index.name !== "_id_" && !model?.schema.indexes().some(([key, options]) =>
          isDeepStrictEqual(Object.entries(key), Object.entries(index.key))
            && isDeepStrictEqual(indexOptions(index), indexOptions(options as Record<string, unknown>)),
        ),
      )) {
        throw new Error(`The empty target ${to} has custom options or indexes. Review it before replacing it.`);
      }
    }

    const collection = db.collection(source);
    for (const [legacy, current] of Object.entries(fields)) {
      const conflict = await collection.findOne({
        [legacy]: { $exists: true },
        [current]: { $exists: true },
        $expr: { $ne: [`$${legacy}`, `$${current}`] },
      }, { projection: { _id: 1 } });
      if (conflict) throw new Error(`${source} has conflicting values for ${legacy} and ${current}.`);
    }
    const oldIndexes: string[] = [];
    for (const index of await collection.indexes()) {
      if (!Object.keys(index.key).some((key) => Object.hasOwn(fields, key))) continue;
      const replacement = Object.entries(index.key).map(([key, order]) => [fields[key] ?? key, order]);
      const supported = model?.schema.indexes().some(([keys, options]) =>
        isDeepStrictEqual(Object.entries(keys), replacement)
          && isDeepStrictEqual(indexOptions(index), indexOptions(options as Record<string, unknown>)),
      );
      if (!supported || !index.name) {
        throw new Error(`Index ${source}.${index.name} needs a replacement before migrating.`);
      }
      oldIndexes.push(index.name);
    }
    const matches = await collection.countDocuments({
      $or: Object.keys(fields).map((field) => ({ [field]: { $exists: true } })),
    });
    return { source, to, fields, oldIndexes, matches, replaceEmptyTarget };
  }));
}

async function applyCollections(db: Database, plans: Awaited<ReturnType<typeof planCollections>>) {
  for (const plan of plans) {
    if (!plan) continue;
    const { source, to, fields, oldIndexes, replaceEmptyTarget } = plan;
    if (replaceEmptyTarget && await db.collection(to).findOne({}, { projection: { _id: 1 } })) {
      throw new Error(`Target ${to} received data after preflight. Stop writers before retrying.`);
    }
    if (source !== to) await db.collection(source).rename(to, { dropTarget: replaceEmptyTarget });
    const collection = db.collection(to);
    for (const name of oldIndexes) await collection.dropIndex(name);
    for (const [legacy, current] of Object.entries(fields)) {
      await collection.updateMany(
        { [legacy]: { $exists: true }, [current]: { $exists: false } },
        { $rename: { [legacy]: current } },
      );
      await collection.updateMany(
        { [legacy]: { $exists: true }, [current]: { $exists: true }, $expr: { $eq: [`$${legacy}`, `$${current}`] } },
        { $unset: { [legacy]: "" } },
      );
    }
  }
}

async function main() {
  const [mode, expectedDatabase, ...rest] = process.argv.slice(2);
  if (rest.length || (mode !== undefined && (mode !== "--apply" || !expectedDatabase))) {
    throw new Error("Usage: node --import tsx scripts/maintenance/migrate-member-names.ts [--apply <expected-database>]");
  }

  await connectDB({ autoCreate: false, autoIndex: false });
  try {
    const db = mongoose.connection.db;
    if (!db || (expectedDatabase && db.databaseName !== expectedDatabase)) {
      throw new Error("Connected database does not match the expected database.");
    }
    const names = new Set((await db.listCollections({}, { nameOnly: true }).toArray()).map(({ name }) => name));
    const plans = await planCollections(db, names);
    const teams = db.collection("team");
    const legacyTeams = names.has("team") ? await teams.countDocuments({ "member_ids.user_id": { $exists: true } }) : 0;
    if (legacyTeams && await teams.findOne({
      member_ids: { $elemMatch: { user_id: { $exists: true }, member_id: { $exists: true } } },
    }, { projection: { _id: 1 } })) {
      throw new Error("A team entry has both user_id and member_id. Resolve it before applying.");
    }
    const outbox = db.collection<{ notice_payload: string }>("project_event_outbox");
    const pending = names.has("project_event_outbox")
      ? await outbox.find({ notice_payload: { $regex: '"userId"\\s*:' } }, { projection: { notice_payload: 1 } }).toArray()
      : [];
    const notices = pending.map((row) => ({
      ...row,
      updatedPayload: JSON.stringify((JSON.parse(row.notice_payload) as Array<Record<string, unknown>>).map(({ userId, ...notice }) => {
        if (userId !== undefined && notice.memberId !== undefined && notice.memberId !== userId) {
          throw new Error("An outbox notice has conflicting recipient IDs.");
        }
        return userId === undefined ? notice : { ...notice, memberId: userId };
      })),
    }));

    for (const plan of plans) {
      if (plan && (plan.matches || plan.oldIndexes.length || plan.source !== plan.to)) {
        console.log(`${plan.source} → ${plan.to}: ${plan.matches} documents, ${plan.oldIndexes.length} indexes to replace`);
        if (plan.replaceEmptyTarget) console.log(`  Replace the empty ${plan.to} target.`);
      }
    }
    console.log(`Team documents: ${legacyTeams}. Pending notice batches: ${notices.length}.`);
    if (mode !== "--apply") return;

    await applyCollections(db, plans);
    if (legacyTeams) {
      await teams.updateMany({ "member_ids.user_id": { $exists: true } }, [
        { $set: { member_ids: { $map: { input: "$member_ids", as: "row", in: {
          $arrayToObject: { $map: { input: { $objectToArray: "$$row" }, as: "field", in: {
            k: { $cond: [{ $eq: ["$$field.k", "user_id"] }, "member_id", "$$field.k"] },
            v: "$$field.v",
          } } },
        } } } } },
      ]);
    }
    for (const row of notices) {
      await outbox.updateOne({ _id: row._id, notice_payload: row.notice_payload }, { $set: { notice_payload: row.updatedPayload } });
    }
    const schemaDirectory = new URL("../../src/schemas/collections/", import.meta.url);
    for (const file of await readdir(schemaDirectory)) {
      if (file.endsWith(".schema.ts")) await import(new URL(file, schemaDirectory).href);
    }
    const migrated = new Set((await db.listCollections({}, { nameOnly: true }).toArray()).map(({ name }) => name));
    for (const model of Object.values(mongoose.models)) {
      if (!migrated.has(model.collection.name)) await model.createCollection();
      await model.createIndexes();
    }
    console.log("Member naming migration complete.");
  } finally {
    await mongoose.disconnect();
  }
}

main().catch((error: unknown) => {
  if (error instanceof mongoose.mongo.MongoError) {
    console.error("Member naming migration failed.", error.code ?? error.name);
  } else {
    console.error(error instanceof Error ? error.message : "Member naming migration failed.");
  }
  process.exitCode = 1;
});
