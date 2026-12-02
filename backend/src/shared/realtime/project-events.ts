import { randomUUID } from "node:crypto";
import { EventEmitter } from "node:events";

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

export const publishProjectChange = (change: ProjectChange): void => {
  const event: ProjectEvent = {
    ...change,
    eventId: randomUUID(),
    occurredAt: new Date().toISOString(),
  };
  events.emit("change", event);
};

export const onProjectChange = (listener: (event: ProjectEvent) => void): (() => void) => {
  events.on("change", listener);
  return () => { events.off("change", listener); };
};
