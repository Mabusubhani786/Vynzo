import type { ClientSession } from "mongoose";
import { randomUUID } from "node:crypto";
import { ProjectActivity } from "@/schemas/collections/collaboration.schema.ts";
import { logger } from "./logger.ts";

export function recordWorkspaceActivity(workspaceId: string, actorId: string, type: string, resourceId: string, session?: ClientSession) {
  const event = {
    event_id: randomUUID(), workspace_id: workspaceId, actor_id: actorId, type,
    resource_id: resourceId, occurred_at: new Date(),
  };
  if (session) return ProjectActivity.create([event], { session });
  return ProjectActivity.create(event).catch(() => logger.error({ workspaceId, type }, "Unable to record workspace activity"));
}
