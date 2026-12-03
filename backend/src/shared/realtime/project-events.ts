import { randomUUID } from "node:crypto";
import { EventEmitter } from "node:events";
import mongoose, { type ClientSession } from "mongoose";
import { ProjectEventOutbox } from "@/schemas/collections/integration.schema.ts";

export interface ProjectChange {
  projectId: string;
  type: string;
  resourceId: string;
  actorId: string;
  version?: number;
}

export interface ProjectEvent extends ProjectChange {
  eventId: string;
  occurredAt: string;
}

const events = new EventEmitter();

export async function projectTransaction<T>(
  work: (session: ClientSession, record: (workspaceId: string, change: ProjectChange) => void) => Promise<T>,
): Promise<T> {
  const session = await mongoose.startSession();
  const eventIds: string[] = [];
  const occurredAt = new Date().toISOString();
  let changes: { workspaceId: string; event: ProjectEvent }[] = [];
  let result!: T;
  try {
    await session.withTransaction(async () => {
      changes = [];
      result = await work(session, (workspaceId, change) => {
        const eventId = eventIds[changes.length] ??= randomUUID();
        changes.push({ workspaceId, event: { ...change, eventId, occurredAt } });
      });
      if (changes.length) {
        await ProjectEventOutbox.insertMany(changes.map(({ workspaceId, event }) => ({
          event_id: event.eventId, project_id: event.projectId, workspace_id: workspaceId,
          payload: JSON.stringify(event), occurred_at: new Date(occurredAt), next_at: new Date(occurredAt),
        })), { session });
      }
    });
  } finally {
    await session.endSession();
  }
  for (const { event } of changes) events.emit("change", event);
  return result;
}

export const onProjectChange = (listener: (event: ProjectEvent) => void): (() => void) => {
  events.on("change", listener);
  return () => { events.off("change", listener); };
};
