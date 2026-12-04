import RestController from "@/helper/rest.controller.ts";
import type { ClientSession } from "mongoose";
import { Task } from "@/schemas/collections/task.schema.ts";
import { TaskMember } from "@/schemas/collections/task_member.schema.ts";
import type { ITask, TaskRecord } from "@/schemas/types/task.types.ts";
import taskMemberController from "./task_member.controller.ts";

class TaskController extends RestController<ITask> {
  protected override readonly model = Task;

  constructor() {
    super({ tableName: "task", schema: "task", lookupID: "task_id" });
  }

  private task(doc: Record<string, unknown>): TaskRecord {
    return { ...doc, labels: Array.isArray(doc.labels) ? doc.labels : [] } as TaskRecord;
  }

  async createTask(
    input: Omit<TaskRecord, "version" | "status" | "position" | "labels"> &
      Partial<Pick<TaskRecord, "position" | "labels">>,
    session: ClientSession,
  ): Promise<TaskRecord> {
    const doc = await new Task({
      ...input,
      labels: input.labels ?? [],
      position: input.position ?? 0,
      version: 1,
      status: "active",
    }).save({ session });
    await taskMemberController.syncTaskMembers({
      project_id: input.project_id,
      task_id: input.task_id,
      task_title: input.title,
      ...(input.assignee_id ? { assignee_id: input.assignee_id } : {}),
      reporter_id: input.reporter_id,
    }, session);
    return this.task(doc.toObject() as Record<string, unknown>);
  }

  async findTask(task_id: string, session?: ClientSession): Promise<TaskRecord | null> {
    const doc = await Task.findOne({ task_id }).session(session ?? null).lean().exec();
    return doc ? this.task(doc as Record<string, unknown>) : null;
  }

  async listTasks(project_id: string, board_id?: string): Promise<TaskRecord[]> {
    const docs = await Task.find({ project_id, ...(board_id ? { board_id } : {}), status: "active", deleted_at: null })
      .sort({ position: 1, task_id: 1 }).lean().exec();
    return docs.map((doc) => this.task(doc as Record<string, unknown>));
  }

  async updateTask(
    task_id: string,
    expectedVersion: number,
    patch: Partial<Omit<TaskRecord, "task_id" | "app_name" | "version">>,
    unset: Partial<Record<"assignee_id" | "start_date" | "due_date", "">>,
    session: ClientSession,
  ): Promise<TaskRecord | null> {
    const doc = await Task.findOneAndUpdate(
      { task_id, status: "active", deleted_at: null, version: expectedVersion },
      { $set: patch, $unset: unset, $inc: { version: 1 } },
      { new: true, lean: true, runValidators: true, session },
    ).exec();
    if (!doc) return null;
    if (patch.title !== undefined || patch.assignee_id !== undefined || "assignee_id" in unset) {
      await taskMemberController.syncTaskMembers({
        project_id: doc.project_id,
        task_id: doc.task_id,
        task_title: doc.title,
        ...(doc.assignee_id ? { assignee_id: doc.assignee_id } : {}),
        reporter_id: doc.reporter_id,
      }, session);
    }
    return this.task(doc as Record<string, unknown>);
  }

  async deleteTask(task_id: string, session: ClientSession): Promise<TaskRecord | null> {
    const task = await Task.findOneAndUpdate(
      { task_id, status: "active", deleted_at: null },
      { $set: { deleted_at: new Date(), status: "archived" }, $inc: { version: 1 } },
      { session, new: true, lean: true },
    ).exec();
    if (task) await TaskMember.deleteMany({ task_id }).session(session).exec();
    return task;
  }
}

export default new TaskController();
