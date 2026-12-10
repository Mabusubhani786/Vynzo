import { Prisma, type PrismaClient } from "@prisma/client";
import { z } from "zod";

type Model = (typeof Prisma.dmmf.datamodel.models)[number];
type Field = Model["fields"][number];

const aggregateResult = z.object({
  cursor: z.object({ firstBatch: z.array(z.record(z.string(), z.number().int().nonnegative())) }),
});
const updateResult = z.object({
  ok: z.literal(1),
  nModified: z.number().int().nonnegative(),
  writeErrors: z.array(z.unknown()).optional(),
  writeConcernError: z.unknown().optional(),
});

function backfillValue(field: Field, unique: boolean): Prisma.InputJsonValue | null | undefined {
  // Optional fields can intentionally distinguish missing from null.
  const optedIn = field.documentation?.split("\n").some((line) => line.trim() === "@backfill");
  if (unique || (!field.isRequired && !optedIn)) return undefined;
  if (field.isList) return Array.isArray(field.default) && field.default.length === 0 ? [] : undefined;
  if (!field.hasDefaultValue) return !field.isRequired && optedIn ? null : undefined;
  if (field.nativeType?.[0] === "ObjectId") return undefined;
  if ((field.type === "String" && field.kind === "scalar") || field.kind === "enum") {
    return typeof field.default === "string" ? field.default : undefined;
  }
  if (field.type === "Boolean" && typeof field.default === "boolean") return field.default;
  if (field.type === "Int" && typeof field.default === "number" && Number.isInteger(field.default)) {
    return { $numberInt: String(field.default) };
  }
  if (field.type === "Float" && typeof field.default === "number" && Number.isFinite(field.default)) {
    return { $numberDouble: String(field.default) };
  }
  return undefined;
}

export async function pushFields(
  client: Pick<PrismaClient, "$runCommandRaw">,
  collections: ReadonlySet<string>,
  models: readonly Model[] = Prisma.dmmf.datamodel.models,
) {
  const messages: string[] = [];
  for (const model of models) {
    const collection = model.dbName ?? model.name;
    if (!collections.has(collection)) continue;

    const fields = model.fields.filter((field) => !field.isId && !field.relationName);
    if (!fields.length) continue;
    const uniqueFields = new Set([...model.uniqueFields.flat(), ...model.uniqueIndexes.flatMap((index) => index.fields)]);
    const counters = Object.fromEntries(fields.map((field, index) => [
      `field${index}`,
      { $sum: { $cond: [{ $eq: [{ $type: `$${field.dbName ?? field.name}` }, "missing"] }, 1, 0] } },
    ]));
    const result = await client.$runCommandRaw({
      aggregate: collection,
      pipeline: [{ $group: { _id: 0, documents: { $sum: 1 }, ...counters } }],
      cursor: {},
    });
    const [counts] = aggregateResult.parse(result).cursor.firstBatch;
    if (!counts) continue;

    for (const [index, field] of fields.entries()) {
      const missing = counts[`field${index}`] ?? 0;
      if (!missing) continue;
      const key = field.dbName ?? field.name;
      const label = `${collection}.${key}`;
      const value = backfillValue(field, field.isUnique || uniqueFields.has(field.name));
      if (value === undefined) {
        if (field.isRequired || missing === counts.documents) {
          const action = field.isRequired ? "requires a data migration" : "optional key left unset";
          messages.push(`${label}: missing in ${missing} document(s), ${action}.`);
        }
        continue;
      }

      const update = updateResult.parse(await client.$runCommandRaw({
        update: collection,
        updates: [{ q: { [key]: { $exists: false } }, u: { $set: { [key]: value } }, multi: true }],
      }));
      if (update.writeErrors?.length || update.writeConcernError) throw new Error(`Backfill failed for ${label}`);
      messages.push(`${label}: missing in ${missing} document(s), backfilled ${update.nModified}.`);
    }
  }
  return messages;
}
