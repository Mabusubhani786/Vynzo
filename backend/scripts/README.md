# Backend scripts

Run these commands from `backend/`.

| When | Command |
|---|---|
| Daily development | `npm run dev` |
| Verify a backend change | `npm run verify` |
| Set up Prisma or change its schema | `npm run prisma:setup` |
| Update the exported API contract after a route change | `npm run openapi:generate` |
| Load all development seeds | `npm run db:seed` |

`verify` runs the TypeScript build, Vitest, OpenAPI drift check, and collection mapping check. Set `VYNZO_TEST_MONGODB_URI` to a disposable replica set to include the database integration tests. `prisma:setup` checks collection mappings, validates the schema, applies guarded schema changes, sets up indexes, and generates the client.

The schema push uses Prisma’s datasource and reviews the diff before writing. It applies additions when the diff has no removals. Prisma Client installs sparse, partial, and TTL indexes through MongoDB commands. If the diff contains only extra runtime indexes, the command leaves them in place and reports that there are no additions.

## Explicit database operations

- `node --import tsx scripts/database/ensure-indexes.ts` reruns index setup on the database configured for the API. When called by `prisma:setup`, it uses the Prisma database selected for that setup.
- `npm run db:seed` loads system roles, sample members, and the sample workspace in that order. Reruns update role definitions and preserve existing members and workspaces. Use `npm run db:seed -- --roles-only` on shared databases. Sample accounts use a known development password.
- `node --import tsx scripts/maintenance/clean-legacy-sessions.ts` counts legacy session fields.
- `node --import tsx scripts/maintenance/normalize-member-workspace-ids.ts` counts null or missing member workspace IDs.
- `node --import tsx scripts/maintenance/migrate-member-names.ts` previews the legacy account, session, notification, and reference renames. See the [database rollout](../../docs/DATABASE.md#member-naming-migration) before applying it.
- `npm run db:drop` lists every collection and document count without writing. Pass `-- --apply <expected-database>` to drop all collections; the connected database name must match exactly.

Maintenance commands default to read-only mode. After verifying the target, pass `--apply <expected-database>` to the Node scripts or `-- --apply <expected-database>` through `npm run`. The role seed stops if it finds the retired `app_name_1_role_code_1` index. Review that index separately on a legacy database.

## Script layout

- `checks/` validates model mappings.
- `openapi/` checks and regenerates the API contract.
- `database/` contains explicit index and seed commands.
- `maintenance/` contains guarded legacy data updates.
