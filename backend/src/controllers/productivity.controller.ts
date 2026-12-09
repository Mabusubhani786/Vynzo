import { randomUUID } from "node:crypto";
import domainController from "@/controllers/domain.controller.ts";
import { SavedView } from "@/schemas/collections/saved_view.schema.ts";
import { TaskAttachment } from "@/schemas/collections/task_attachment.schema.ts";
import { TaskChecklistItem } from "@/schemas/collections/task_checklist_item.schema.ts";
import type { Actor } from "@/schemas/types/member.types.ts";
import { AppError } from "@/shared/errors/index.ts";
import { decodeAttachment } from "./productivity.rules.ts";

const checklistFields = "item_id title done -_id";
const attachmentFields = "attachment_id uploader_id name content_type size -_id";
const savedViewFields = "view_id name filters -_id";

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
    return TaskChecklistItem.find({ task_id: taskId })
      .select(checklistFields)
      .sort({ _id: 1 })
      .lean()
      .exec();
  },

  async createChecklistItem(actor: Actor, taskId: string, title: string) {
    await requireProductivityTask(actor, taskId, true);
    const item = { item_id: randomUUID(), title, done: false };
    await TaskChecklistItem.create({ ...item, task_id: taskId });
    return item;
  },

  async updateChecklistItem(
    actor: Actor,
    taskId: string,
    itemId: string,
    update: { title?: string | undefined; done?: boolean | undefined },
  ) {
    await requireProductivityTask(actor, taskId, true);
    const item = await TaskChecklistItem.findOneAndUpdate(
      { task_id: taskId, item_id: itemId },
      { $set: update },
      { returnDocument: "after", runValidators: true },
    ).select(checklistFields).lean().exec();
    if (!item) throw new AppError(404, "not_found", "Checklist item not found");
    return item;
  },

  async deleteChecklistItem(actor: Actor, taskId: string, itemId: string) {
    await requireProductivityTask(actor, taskId, true);
    const result = await TaskChecklistItem.deleteOne({ task_id: taskId, item_id: itemId }).exec();
    if (!result.deletedCount) throw new AppError(404, "not_found", "Checklist item not found");
  },

  async listAttachments(actor: Actor, taskId: string) {
    await requireProductivityTask(actor, taskId);
    const files = await TaskAttachment.find({ task_id: taskId })
      .select(attachmentFields)
      .sort({ _id: -1 })
      .lean()
      .exec();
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
    await TaskAttachment.create({
      ...file,
      task_id: taskId,
      uploader_id: actor.member_id,
      bytes,
    });
    return { ...file, can_delete: true };
  },

  async downloadAttachment(actor: Actor, taskId: string, attachmentId: string) {
    await requireProductivityTask(actor, taskId);
    const file = await TaskAttachment.findOne({ task_id: taskId, attachment_id: attachmentId })
      .select("name content_type +bytes")
      .exec();
    if (!file) throw new AppError(404, "not_found", "Attachment not found");
    return { name: file.name, content_type: file.content_type, bytes: Buffer.from(file.bytes) };
  },

  async removeAttachment(actor: Actor, taskId: string, attachmentId: string) {
    await requireProductivityTask(actor, taskId, true);
    const result = await TaskAttachment.deleteOne({
      task_id: taskId,
      attachment_id: attachmentId,
      uploader_id: actor.member_id,
    }).exec();
    if (!result.deletedCount) throw new AppError(404, "not_found", "Attachment not found");
  },

  async listViews(actor: Actor, projectId: string) {
    await domainController.getProject(actor, projectId);
    return SavedView.find({ project_id: projectId, member_id: actor.member_id })
      .select(savedViewFields)
      .sort({ name: 1, view_id: 1 })
      .lean()
      .exec();
  },

  async createView(actor: Actor, projectId: string, name: string, filters: object) {
    await domainController.getProject(actor, projectId);
    const view = { view_id: randomUUID(), name, filters };
    await SavedView.create({ ...view, project_id: projectId, member_id: actor.member_id });
    return view;
  },

  async updateView(actor: Actor, projectId: string, viewId: string, name: string, filters: object) {
    await domainController.getProject(actor, projectId);
    const view = await SavedView.findOneAndUpdate(
      { project_id: projectId, member_id: actor.member_id, view_id: viewId },
      { $set: { name, filters } },
      { returnDocument: "after", runValidators: true },
    ).select(savedViewFields).lean().exec();
    if (!view) throw new AppError(404, "not_found", "Saved view not found");
    return view;
  },

  async deleteView(actor: Actor, projectId: string, viewId: string) {
    await domainController.getProject(actor, projectId);
    const result = await SavedView.deleteOne({
      project_id: projectId,
      member_id: actor.member_id,
      view_id: viewId,
    }).exec();
    if (!result.deletedCount) throw new AppError(404, "not_found", "Saved view not found");
  },
};
