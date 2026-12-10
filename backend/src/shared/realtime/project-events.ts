import { randomUUID } from "node:crypto";
import { EventEmitter } from "node:events";
import mongoose, { type ClientSession } from "mongoose";
import type { Prisma } from "@prisma/client";
import { prismaTransaction } from "@/infrastructure/db/prisma.ts";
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

function projectEventRecorder() {
  const eventIds: string[] = [];
  const occurredAt = new Date().toISOString();
  const occurredAtDate = new Date(occurredAt);
  let changes: { workspaceId: string; event: ProjectEvent; notices: NoticeIntent[] }[] = [];
  return {
    start(): RecordChange {
      changes = [];
      return (workspaceId, change, notices = []) => {
        const eventId = eventIds[changes.length] ??= randomUUID();
        changes.push({ workspaceId, notices, event: { ...change, eventId, occurredAt } });
      };
    },
    rows() {
      return {
        outbox: changes.map(({ workspaceId, event, notices }) => ({
          event_id: event.eventId, project_id: event.projectId, workspace_id: workspaceId,
          payload: JSON.stringify(event),
          ...(notices.length ? { notice_payload: JSON.stringify(notices), notice_next_at: occurredAtDate } : {}),
          occurred_at: occurredAtDate, next_at: occurredAtDate,
        })),
        activity: changes.map(({ workspaceId, event }) => ({
          event_id: event.eventId, workspace_id: workspaceId, project_id: event.projectId,
          type: event.type, actor_id: event.actorId, resource_id: event.resourceId,
          occurred_at: occurredAtDate,
        })),
      };
    },
    publish() {
      for (const { event } of changes) events.emit("change", event);
    },
  };
}

export async function projectTransaction<T>(
  work: (session: ClientSession, record: RecordChange) => Promise<T>,
): Promise<T> {
  const session = await mongoose.startSession();
  const recorder = projectEventRecorder();
  let result!: T;
  try {
    await session.withTransaction(async () => {
      result = await work(session, recorder.start());
      const { outbox, activity } = recorder.rows();
      if (outbox.length) {
        await ProjectEventOutbox.insertMany(outbox, { session });
        await ProjectActivity.insertMany(activity, { session });
      }
    });
  } finally {
    await session.endSession();
  }
  recorder.publish();
  return result;
}

export async function prismaProjectTransaction<T>(
  work: (tx: Prisma.TransactionClient, record: RecordChange) => Promise<T>,
): Promise<T> {
  const recorder = projectEventRecorder();
  const result = await prismaTransaction(async (tx) => {
    const value = await work(tx, recorder.start());
    const { outbox, activity } = recorder.rows();
    if (outbox.length) {
      await tx.projectEventOutbox.createMany({ data: outbox });
      await tx.projectActivity.createMany({ data: activity });
    }
    return value;
  });
  recorder.publish();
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
