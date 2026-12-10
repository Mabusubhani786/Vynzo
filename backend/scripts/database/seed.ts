import { readFileSync } from "node:fs";
import { randomUUID } from "node:crypto";
import { resolve } from "node:path";
import { parseArgs } from "node:util";
import { z, ZodError } from "zod";
import { buildMongoUri } from "../../src/infrastructure/db/mongo-uri.ts";
import { connectPrisma, disconnectPrisma, getPrisma, prismaTransaction } from "../../src/infrastructure/db/prisma.ts";
import { parseCollectionSeed, seedMemberDocument, seedWorkspaceDocument } from "../../src/seeds/generic.seed.ts";
import { parseSeedFile, seedRoles } from "../../src/seeds/roles.seed.ts";
import { logger } from "../../src/shared/utils/logger.ts";

const readSeed = (name: string): unknown => JSON.parse(readFileSync(resolve("src/seeds", name), "utf8"));
class SeedConfigurationError extends Error {}

async function main() {
  const { values: { "roles-only": rolesOnly, app } } = parseArgs({
    options: { "roles-only": { type: "boolean" }, app: { type: "string" } },
  });
  if (!rolesOnly && process.env.NODE_ENV === "production") {
    throw new SeedConfigurationError("Sample accounts are for development. Use npm run db:seed -- --roles-only.");
  }
  const roles = parseSeedFile(readSeed("roles.json"), app);
  const memberSeed = rolesOnly ? null : parseCollectionSeed(readSeed("member.json"), app);
  const workspaceSeed = rolesOnly ? null : parseCollectionSeed(readSeed("workspace.json"), app);
  const members = z.array(seedMemberDocument).parse(memberSeed?.documents ?? []);
  const workspaces = z.array(seedWorkspaceDocument).parse(workspaceSeed?.documents ?? []);

  await connectPrisma(buildMongoUri());
  try {
    const indexes = z.array(z.object({ name: z.string() })).parse(await getPrisma().role.aggregateRaw({
      pipeline: [{ $indexStats: {} }, { $project: { name: 1 } }],
    }));
    if (indexes.some(({ name }) => name === "app_name_1_role_code_1")) {
      throw new SeedConfigurationError("Review the legacy role index app_name_1_role_code_1 before seeding.");
    }
    const counts = await prismaTransaction(async (tx) => {
      const roleCounts = await seedRoles(tx, roles);
      let membersInserted = 0;
      let workspacesInserted = 0;
      for (const fixture of members) {
        const { role_id, role_code, role_name, email, ...member } = fixture;
        const app_name = memberSeed!.app_name;
        const existing = await tx.member.findFirst({
          where: { app_name, ...(member.member_id ? { member_id: member.member_id } : { email }) },
          select: { id: true },
        });
        if (existing) continue;
        const role = typeof role_id === "number"
          ? await tx.role.findFirst({
            where: { app_name: roles.app_name, role_number: role_id, code: role_code ?? "", is_active: true },
          })
          : null;
        if (typeof role_id === "number" && !role) {
          throw new SeedConfigurationError("Seed member role number and code must match an active role");
        }
        const roleCode = role?.code ?? role_code;
        const roleName = role?.name ?? role_name;
        await tx.member.create({
          data: {
            ...member, app_name, email, member_id: member.member_id || randomUUID(),
            role_id: role?.id ?? (typeof role_id === "string" ? role_id : ""),
            ...(roleCode !== undefined && { role_code: roleCode }),
            ...(roleName !== undefined && { role_name: roleName }),
          },
        });
        membersInserted++;
      }
      for (const workspace of workspaces) {
        const app_name = workspaceSeed!.app_name;
        const existing = await tx.workspace.findUnique({
          where: { app_name_workspace_id: { app_name, workspace_id: workspace.workspace_id } }, select: { id: true },
        });
        if (existing) continue;
        const { workspace_id, name, status } = workspace;
        const owner = "owner_email" in workspace
          ? await tx.member.findFirst({
            where: { app_name, email: workspace.owner_email }, select: { member_id: true },
          })
          : { member_id: workspace.owner_member_id };
        if (!owner?.member_id) throw new SeedConfigurationError("Seed workspace owner could not be resolved.");
        await tx.workspace.create({ data: { workspace_id, name, status, app_name, owner_member_id: owner.member_id } });
        workspacesInserted++;
      }
      return { roles: roleCounts, membersInserted, workspacesInserted };
    });
    logger.info(counts, "Seed complete");
  } finally {
    await disconnectPrisma();
  }
}

main().catch((error: unknown) => {
  const issues = error instanceof ZodError ? error.issues.map(({ path, code }) => ({ path, code })) : undefined;
  const message = error instanceof SeedConfigurationError ? error.message : "Seed failed";
  logger.error({ name: error instanceof Error ? error.name : "Unknown", issues }, message);
  process.exitCode = 1;
});
