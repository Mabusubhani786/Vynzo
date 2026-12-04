import { randomUUID } from "node:crypto";
import { EventEmitter } from "node:events";
import mongoose, { type ClientSession } from "mongoose";
import { ProjectEventOutbox } from "@/schemas/collections/integration.schema.ts";
import { ProjectActivity } from "@/schemas/collections/collaboration.schema.ts";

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

export type NoticeIntent = { memberId: string; title: string; dedupeKey?: string };
type RecordChange = (workspaceId: string, change: ProjectChange, notices?: NoticeIntent[]) => void;

const events = new EventEmitter();

export async function projectTransaction<T>(
  work: (session: ClientSession, record: RecordChange) => Promise<T>,
): Promise<T> {
  const session = await mongoose.startSession();
  const eventIds: string[] = [];
  const occurredAt = new Date().toISOString();
  let changes: { workspaceId: string; event: ProjectEvent; notices: NoticeIntent[] }[] = [];
  let result!: T;
  try {
    await session.withTransaction(async () => {
      changes = [];
      result = await work(session, (workspaceId, change, notices = []) => {
        const eventId = eventIds[changes.length] ??= randomUUID();
        changes.push({ workspaceId, notices, event: { ...change, eventId, occurredAt } });
      });
      if (changes.length) {
        await ProjectEventOutbox.insertMany(changes.map(({ workspaceId, event, notices }) => ({
          event_id: event.eventId, project_id: event.projectId, workspace_id: workspaceId,
          payload: JSON.stringify(event),
          ...(notices.length ? { notice_payload: JSON.stringify(notices), notice_next_at: new Date(occurredAt) } : {}),
          occurred_at: new Date(occurredAt), next_at: new Date(occurredAt),
        })), { session });
        await ProjectActivity.insertMany(changes.map(({ workspaceId, event }) => ({
          event_id: event.eventId, workspace_id: workspaceId, project_id: event.projectId,
          type: event.type, actor_id: event.actorId, resource_id: event.resourceId,
          occurred_at: new Date(event.occurredAt),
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

type WorkspaceAccessChange = { workspaceId: string; memberId: string; removed: boolean };

export function publishWorkspaceAccessChange(change: WorkspaceAccessChange): void {
  events.emit("workspace-access", change);
}

export function onWorkspaceAccessChange(listener: (change: WorkspaceAccessChange) => void): () => void {
  events.on("workspace-access", listener);
  return () => { events.off("workspace-access", listener); };
}
