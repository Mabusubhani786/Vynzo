import type { Prisma } from "@prisma/client";

// Prisma's MongoDB schema cannot declare sparse, partial, or TTL options.
export const customIndexes = {
  member: [
    { name: "member_id_1", key: { member_id: 1 }, sparse: true, unique: true },
    { name: "email_1", key: { email: 1 }, sparse: true, unique: true },
    { name: "member_name_1", key: { member_name: 1 }, sparse: true, unique: true },
    { name: "workspace_id_1", key: { workspace_id: 1 }, sparse: true },
  ],
  role: [
    { name: "app_name_1_code_1", key: { app_name: 1, code: 1 }, unique: true,
      partialFilterExpression: { code: { $exists: true } } },
    { name: "app_name_1_id_1", key: { app_name: 1, id: 1 }, unique: true,
      partialFilterExpression: { id: { $type: "number" } } },
  ],
  project_event_outbox: [
    { name: "notice_next_at_1", key: { notice_next_at: 1 }, sparse: true },
    { name: "purge_at_1", key: { purge_at: 1 }, expireAfterSeconds: 0 },
  ],
  webhook_delivery: [
    { name: "purge_at_1", key: { purge_at: 1 }, expireAfterSeconds: 0 },
  ],
} satisfies Record<string, Prisma.InputJsonObject[]>;

