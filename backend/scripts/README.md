# Backend scripts

Run these commands from `backend/`.

| When | Command |
|---|---|
| Daily development | `npm run dev` |
| Verify a backend change | `npm run verify` |
| Initialize a database and install custom indexes | `npm run prisma:setup` |
| Apply Prisma collection and index changes, and backfill missing document fields | `npm run db:push` |
| Validate the Prisma schema and connection configuration | `npm run prisma:validate` |
| Regenerate Prisma Client | `npm run prisma:generate` |
| Check collection mappings and MongoDB IDs | `npm run db:check` |
| Update the exported API contract after a route change | `npm run openapi:generate` |
| Load all development seeds | `npm run db:seed` |

`verify` runs the collection mapping check, TypeScript build, Vitest, and OpenAPI drift check. Set `VYNZO_TEST_MONGODB_URI` to a disposable replica set to include the database integration tests. The build also generates Prisma Client.

`db:push` checks collection mappings, validates the schema, generates Prisma Client, and applies a guarded schema push. It uses `DATABASE_URL` first, then `MONGODB_URI` or the `DB_*` settings. The push preserves the project's existing custom indexes and stops if applying additions would remove other indexes. `prisma:setup` also installs missing sparse, partial, and TTL indexes on the same database.

The field check runs even when collections and indexes are current. It reports missing top-level keys and fills supported required defaults, including strings, booleans, numbers, and empty lists. Use `/// @backfill` on an optional field to materialize its supported default or `null`. Existing values are preserved. [Field rollout details](../../docs/DATABASE.md#add-a-collection-or-update-the-prisma-schema)

## Explicit database operations

- `node --import tsx scripts/database/ensure-indexes.ts` reruns index setup on the database configured for the API. When called by `prisma:setup`, it uses the Prisma database selected for that setup.
- `npm run db:seed` loads system roles, sample members, and the sample workspace in that order. A blank seed `member_id` gets a UUID on insertion. The seed finds that member by email on reruns, and the sample workspace uses the same email to resolve its owner. Reruns update role definitions and preserve existing member credentials and workspaces. Use `npm run db:seed -- --roles-only` on shared databases.
- `node --import tsx scripts/maintenance/clean-legacy-sessions.ts` counts legacy session fields.
- `node --import tsx scripts/maintenance/normalize-member-workspace-ids.ts` counts null or missing member workspace IDs.
- `node --import tsx scripts/maintenance/migrate-member-names.ts` previews the legacy account, session, notification, and reference renames. See the [database rollout](../../docs/DATABASE.md#member-naming-migration) before applying it.
- `npm run db:drop` lists every collection and document count without writing. Pass `-- --apply <expected-database>` to drop all collections; the connected database name must match exactly.

Maintenance commands default to read-only mode. After verifying the target, pass `--apply <expected-database>` to the Node scripts or `-- --apply <expected-database>` through `npm run`. The role seed stops if it finds the retired `app_name_1_role_code_1` index. Review that index separately on a legacy database.

## Script layout

- `checks/` validates model mappings.
- `openapi/` checks and regenerates the API contract.
- `database/` contains schema push, index setup, and seed commands.
- `maintenance/` contains guarded legacy data updates.
