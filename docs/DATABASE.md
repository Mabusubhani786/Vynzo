# Vynzo database reference

Vynzo stores application data in one MongoDB replica set. The Fastify API and background workers use Mongoose for runtime reads and writes. Prisma 6.19.3 mirrors the 24 MongoDB collections for schema validation and client generation. The replica set supports the transactions used for account setup, invitations, task changes, and background jobs.

The [Mongoose schemas](../backend/src/schemas/collections/) define runtime validation and indexes. The [Prisma schema](../backend/prisma/schema.prisma) maps those collections. The [database task checklist](../tasks/modules/database.md) records rollout steps and verification results.

## Connection and setup

| Setting | Used by | Purpose |
| --- | --- | --- |
| `MONGODB_URI` | API, workers, setup scripts | Preferred connection string. Include the target database name and, for a local replica set, its replica set name. |
| `DB_USER`, `DB_PASSWORD`, `DB_HOST`, `DB_NAME`, `DB_OPTIONS` | API and Prisma fallback | Builds an Atlas-style `mongodb+srv` URL when a full URI is absent. `DB_OPTIONS` holds the optional query string. |
| `DATABASE_URL` | Prisma CLI and generated client | Optional override. Prisma configuration uses it before `MONGODB_URI` and the `DB_*` fallback. For setup, both clients should point to the same database. |
| `VYNZO_TEST_MONGODB_URI` | Vitest and Playwright | Connection to a disposable replica set. Integration tests use isolated databases and remove their fixtures. |

Set connection values in [`backend/.env`](../backend/.env.example) or inject them from the deployment environment. The browser connects to the API through `VITE_API_URL`. Keep MongoDB credentials on the backend.

For a local replica set running on port `37037` under the name `vynzo_test`, a disposable connection string looks like this:

```dotenv
MONGODB_URI=mongodb://127.0.0.1:37037/vynzo_e2e?replicaSet=vynzo_test
```

From `backend/`, set up the configured database on Node 24:

```bash
npm run prisma:setup
npm run db:seed:roles
```

`prisma:setup` checks collection mappings, validates the schema, generates the client, and initializes Mongoose-owned indexes for users, notifications, the outbox, webhook deliveries, and recurrences. API startup also initializes worker collections. Seed the system roles before the first signup on a fresh database. Reserve `db:push` for isolated schema experiments because runtime indexes include sparse, partial, and TTL options managed by Mongoose.

## Collection inventory

The table lists MongoDB collection names and the fields that explain their role in the application. Use the schemas for the full field definitions and indexes.

### Accounts, sessions, and workspace access

| Collection | Main data | Why it exists |
| --- | --- | --- |
| `user` | User ID, normalized email, profile, password hash, active status | Stores the account used for sign-in and identity checks. |
| `user_auth_token` | User reference, refresh-token hash, token family, expiration, revocation | Supports refresh rotation, logout, and revoking a token family. |
| `role` | App-scoped role code, name, scope, active status | Supplies seeded roles for account and access flows. |
| `workspace` | Workspace ID, owner, name, status, member and project totals | Defines the main boundary for membership and project access. |
| `invitation` | Workspace, invitee email, role, token hash, temporary password hash, expiration, acceptance and revocation timestamps | Controls who can join a workspace and when an invitation can be used. |
| `workspace_membership` | Workspace ID, user ID, role, status | Stores authoritative workspace membership and access state. |
| `workspace_member` | Workspace and member IDs, cached names, role code | Provides the synchronized member lookup used by member-access views. Authorization uses workspace membership. |

### Projects, teams, boards, and tasks

| Collection | Main data | Why it exists |
| --- | --- | --- |
| `project` | Workspace, owner, visibility, status, associated team IDs, embedded boards and columns, custom roles | Defines project scope and owns the board configuration. |
| `project_membership` | Workspace, project, member, role, explicit-access flag, status | Stores project-specific access grants and revocations. |
| `team` | Workspace, name, status, embedded members and team roles | Organizes members and provides valid team assignments for project tasks. |
| `task` | Project, board, column, team, assignee, reporter, parent task, position, version, dates, status | Stores board work, subtasks, assignment, ordering, and concurrency state. |
| `task_member` | Project, task, member, relation | Indexes member-to-task relationships such as assignee and reporter for member-access lookups. |

Boards, columns, and custom project roles are embedded in `project`. Team members are embedded in `team`. Tasks reference those records by ID and keep their own collection for board queries, updates, and ordering.

### Collaboration and planning

| Collection | Main data | Why it exists |
| --- | --- | --- |
| `task_comment` | Task, project, author, content, timestamps | Stores task discussions and supports author-scoped changes. |
| `task_checklist_item` | Task, item ID, title, completion state | Persists checklist progress. |
| `task_attachment` | Task, uploader, filename, content type, size, binary contents | Stores protected task files. The API caps each file at 2 MiB. |
| `saved_view` | User, project, name, filters | Restores personal project filters across sessions. |
| `project_planning` | Project, revision, sprints, milestones, assignments, estimates, dependencies, capacity | Persists planning changes and guards against stale edits. |
| `project_activity` | Event ID, workspace or project scope, actor, action, resource, occurrence time | Supports activity feeds and workspace audit reads. |
| `user_notification` | Recipient, event ID, workspace, notice kind, title, read time, task or invitation reference | Powers the inbox. Task notices reference a project and task. Invitation notices reference the workspace and invitation. |

### Integrations and background jobs

| Collection | Main data | Why it exists |
| --- | --- | --- |
| `project_api_key` | Project, creator, label, token hash | Enables scoped project API access and key revocation. |
| `project_webhook` | Project, hook ID, HTTPS URL, encrypted signing secret | Stores outbound webhook destinations and signing configuration. |
| `project_event_outbox` | Event ID, workspace, project, payload, occurrence time, next attempt, claim and completion state | Durably stores committed project changes for webhook dispatch. |
| `webhook_delivery` | Hook and event IDs, payload, attempts, next attempt, outcome, expiration | Tracks delivery per destination and supports retries with a stable event ID. |
| `task_recurrence` | Project, creator, target team and column, interval, next run, claim, halt reason | Stores recurring schedules and coordinates generation with cancellation. |

## End-to-end data flows

| Flow | What MongoDB reads or writes | What the user sees |
| --- | --- | --- |
| Signup and sign-in | Signup creates the account, its default workspace, and owner membership in one transaction. Login writes a hashed refresh session. Refresh revokes the previous session and creates its replacement. | An account can sign in and resume using the same workspace. Logout invalidates the refresh session family. |
| Send and accept an invitation | Invitation creation stores hashes and expiry. If the address belongs to an active user, the same transaction upserts one invitation notice for that recipient and event. Acceptance updates the invitation and workspace membership. | The recipient sees one pending inbox notice, can mark it read, and can join using the invitation link. Accepted, expired, and revoked notices no longer appear as pending. |
| Create a project and move a task | Project setup creates the project, initial team, and primary board. Task mutations check project access and task version. The move persists its column and position, and the event is written to the outbox in the same transaction. | The task stays in its new column after reload. Other connected clients receive the committed change signal and reload board data. |
| Discuss work and plan a sprint | Comments, checklists, attachments, saved views, and planning data persist in their own collections. Planning writes check the stored revision. Notification and activity reads use recipient or project scope. | Discussion, attachments, views, and sprint changes survive reload. The API checks access when those records are requested. |
| Deliver a webhook | After commit, the worker claims the outbox event and upserts one delivery per eligible hook and event. It signs the payload and uses the same event ID on retries. | Integrations can receive changes after a worker restart and deduplicate repeated deliveries by `X-Vynzo-Event`. |
| Generate or cancel a recurring task | The worker checks the schedule claim, creator permissions, team, and target column. A successful transaction creates the occurrence, advances the schedule, and records the event. Occurrence IDs are derived from the schedule and due time. | If cancellation commits first, no new task appears. Competing workers do not create duplicate occurrences. Invalid schedules show a halt reason. |
| Open a legacy board or rotate a legacy session | A legacy board read can repair missing primary-board metadata. The session cleanup inventories and removes old raw token fields while preserving hashed refresh sessions. | Existing tasks and board ordering are preserved. Active hashed sessions can still rotate after cleanup. |

## Integrity, retention, and verification

- **Access and secrets.** The API checks current workspace and project access. Passwords, refresh tokens, invitation tokens, and API keys are stored as hashes in their respective collections. Webhook signing secrets are encrypted. Inbox records contain references and display text rather than credentials.
- **Uniqueness.** Project and task IDs are unique within the app. Recipient and event IDs deduplicate inbox notices. Hook and event IDs deduplicate webhook receipts. Outbox event IDs and recurrence IDs have unique indexes.
- **Leases and expiration.** Workers can reclaim abandoned outbox events and recurrence claims after two minutes. Completed outbox events and delivery receipts are eligible for TTL cleanup after seven days. Session and invitation expiry are checked by the application.
- **Release checks.** On an existing deployment, confirm the connection target, rehearse the legacy board read on staging, and run the session cleanup inventory before applying any cleanup. See the [deployment checklist](../tasks/modules/database.md#deployment-checks-still-open).
- **E2E evidence.** The latest recorded local run passed all 25 backend tests and all four Playwright journeys on a fresh replica set, including invitation acceptance, board persistence, productivity, and integrations. See the [verification record](../tasks/modules/database.md#verification-record--2026-12-03).
