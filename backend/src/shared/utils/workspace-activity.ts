import { randomUUID } from "node:crypto";
import { ProjectActivity } from "@/schemas/collections/collaboration.schema.ts";
import { logger } from "./logger.ts";

export function recordWorkspaceActivity(workspaceId: string, actorId: string, type: string, resourceId: string): void {
  void ProjectActivity.create({
    event_id: randomUUID(), workspace_id: workspaceId, actor_id: actorId, type,
    resource_id: resourceId, occurred_at: new Date(),
  }).catch(() => logger.error({ workspaceId, type }, "Unable to record workspace activity"));
}
