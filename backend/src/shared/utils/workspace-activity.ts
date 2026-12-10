import type { Prisma } from "@prisma/client";
import { randomUUID } from "node:crypto";
import { getPrisma } from "@/infrastructure/db/prisma.ts";
import { logger } from "./logger.ts";

export async function recordWorkspaceActivity(
  workspaceId: string, actorId: string, type: string, resourceId: string, tx?: Prisma.TransactionClient,
) {
  try {
    await (tx ?? getPrisma()).projectActivity.create({
      data: {
        event_id: randomUUID(), workspace_id: workspaceId, actor_id: actorId, type,
        resource_id: resourceId, occurred_at: new Date(),
      },
      select: { id: true },
    });
  } catch (error) {
    if (tx) throw error;
    logger.error({ workspaceId, type }, "Unable to record workspace activity");
  }
}
