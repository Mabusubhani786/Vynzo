import { randomUUID } from "node:crypto";
import type { z } from "zod";
import domainController from "@/controllers/domain.controller.ts";
import { getPrisma, prismaRecord } from "@/infrastructure/db/prisma.ts";
import type { Actor } from "@/schemas/types/member.types.ts";
import { AppError } from "@/shared/errors/index.ts";
import { savedViewFilters } from "./productivity.contract.ts";
import { decodeAttachment } from "./productivity.rules.ts";

const checklistFields = { item_id: true, title: true, done: true } as const;
const attachmentFields = { attachment_id: true, uploader_id: true, name: true, content_type: true, size: true } as const;
const savedViewFields = { view_id: true, name: true, filters: true } as const;
type SavedViewFilters = z.infer<typeof savedViewFilters>;

export async function requireProductivityTask(actor: Actor, taskId: string, write = false) {
  const task = await domainController.findTask(taskId);
  if (!task || task.deleted_at || task.status !== "active") {
    throw new AppError(404, "not_found", "Task not found");
  }
  if (write) {
    await domainController.requireProjectWrite(task.project_id, actor.member_id);
  } else {
    await domainController.getProject(actor, task.project_id);
  }
  return task;
}

export const productivityController = {
  async listChecklist(actor: Actor, taskId: string) {
    await requireProductivityTask(actor, taskId);
    return getPrisma().taskChecklistItem.findMany({
      where: { task_id: taskId }, select: checklistFields, orderBy: { id: "asc" },
    });
  },

  async createChecklistItem(actor: Actor, taskId: string, title: string) {
    await requireProductivityTask(actor, taskId, true);
    return getPrisma().taskChecklistItem.create({
      data: { item_id: randomUUID(), title, task_id: taskId },
      select: checklistFields,
    });
  },

  async updateChecklistItem(
    actor: Actor,
    taskId: string,
    itemId: string,
    update: { title?: string | undefined; done?: boolean | undefined },
  ) {
    await requireProductivityTask(actor, taskId, true);
    const { title, done } = update;
    return prismaRecord(getPrisma().taskChecklistItem.update({
      where: { task_id: taskId, item_id: itemId },
      data: {
        ...(title !== undefined && { title }),
        ...(done !== undefined && { done }),
      },
      select: checklistFields,
    }), "Checklist item not found");
  },

  async deleteChecklistItem(actor: Actor, taskId: string, itemId: string) {
    await requireProductivityTask(actor, taskId, true);
    const { count } = await getPrisma().taskChecklistItem.deleteMany({
      where: { task_id: taskId, item_id: itemId },
    });
    if (!count) throw new AppError(404, "not_found", "Checklist item not found");
  },

  async listAttachments(actor: Actor, taskId: string) {
    await requireProductivityTask(actor, taskId);
    const files = await getPrisma().taskAttachment.findMany({
      where: { task_id: taskId }, select: attachmentFields, orderBy: { id: "desc" },
    });
    return files.map(({ uploader_id, ...file }) => ({
      ...file,
      can_delete: uploader_id === actor.member_id,
    }));
  },

  async addAttachment(
    actor: Actor,
    taskId: string,
    input: { name: string; content_type: string; data: string },
  ) {
    await requireProductivityTask(actor, taskId, true);
    const { bytes, contentType } = decodeAttachment(input);
    const file = {
      attachment_id: randomUUID(),
      name: input.name,
      size: bytes.length,
      content_type: contentType,
    };
    await getPrisma().taskAttachment.create({
      data: { ...file, task_id: taskId, uploader_id: actor.member_id, bytes: new Uint8Array(bytes) },
      select: { id: true },
    });
    return { ...file, can_delete: true };
  },

  async downloadAttachment(actor: Actor, taskId: string, attachmentId: string) {
    await requireProductivityTask(actor, taskId);
    const file = await getPrisma().taskAttachment.findUnique({
      where: { task_id: taskId, attachment_id: attachmentId },
      select: { name: true, content_type: true, bytes: true },
    });
    if (!file) throw new AppError(404, "not_found", "Attachment not found");
    return { name: file.name, content_type: file.content_type, bytes: Buffer.from(file.bytes) };
  },

  async removeAttachment(actor: Actor, taskId: string, attachmentId: string) {
    await requireProductivityTask(actor, taskId, true);
    const { count } = await getPrisma().taskAttachment.deleteMany({
      where: { task_id: taskId, attachment_id: attachmentId, uploader_id: actor.member_id },
    });
    if (!count) throw new AppError(404, "not_found", "Attachment not found");
  },

  async listViews(actor: Actor, projectId: string) {
    await domainController.getProject(actor, projectId);
    const views = await getPrisma().savedView.findMany({
      where: { project_id: projectId, member_id: actor.member_id },
      select: savedViewFields,
      orderBy: [{ name: "asc" }, { view_id: "asc" }],
    });
    return views.map((view) => ({ ...view, filters: savedViewFilters.parse(view.filters) }));
  },

  async createView(actor: Actor, projectId: string, name: string, filters: SavedViewFilters) {
    await domainController.getProject(actor, projectId);
    const view = await getPrisma().savedView.create({
      data: { view_id: randomUUID(), name, filters, project_id: projectId, member_id: actor.member_id },
      select: savedViewFields,
    });
    return { ...view, filters: savedViewFilters.parse(view.filters) };
  },

  async updateView(actor: Actor, projectId: string, viewId: string, name: string, filters: SavedViewFilters) {
    await domainController.getProject(actor, projectId);
    const view = await prismaRecord(getPrisma().savedView.update({
      where: { project_id: projectId, member_id: actor.member_id, view_id: viewId },
      data: { name, filters },
      select: savedViewFields,
    }), "Saved view not found");
    return { ...view, filters: savedViewFilters.parse(view.filters) };
  },

  async deleteView(actor: Actor, projectId: string, viewId: string) {
    await domainController.getProject(actor, projectId);
    const { count } = await getPrisma().savedView.deleteMany({
      where: { project_id: projectId, member_id: actor.member_id, view_id: viewId },
    });
    if (!count) throw new AppError(404, "not_found", "Saved view not found");
  },
};
