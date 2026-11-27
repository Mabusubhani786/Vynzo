import RestController from "@/helper/rest.controller.ts";
import { Task } from "@/schemas/collections/task.schema.ts";
import type { ITask, TaskRecord } from "@/schemas/types/task.types.ts";
import taskMemberController from "./task_member.controller.ts";

class TaskController extends RestController<ITask> {
  protected override readonly model = Task;

  constructor() {
    super({ tableName: "task", schema: "task", lookupID: "task_id" });
  }

  private task(doc: Record<string, unknown>): TaskRecord {
    return doc as unknown as TaskRecord;
  }

  async createTask(
    input: Omit<TaskRecord, "version" | "status" | "position" | "labels"> &
      Partial<Pick<TaskRecord, "position" | "labels">>,
  ): Promise<TaskRecord> {
    const doc = await Task.create({
      ...input,
      labels: input.labels ?? [],
      position: input.position ?? 0,
      version: 1,
      status: "active",
    });
    await taskMemberController.syncTaskMembers({
      project_id: input.project_id,
      task_id: input.task_id,
      task_title: input.title,
      ...(input.assignee_id ? { assignee_id: input.assignee_id } : {}),
      reporter_id: input.reporter_id,
    });
    return this.task(doc.toObject() as Record<string, unknown>);
  }

  async findTask(task_id: string): Promise<TaskRecord | null> {
    const doc = await Task.findOne({ task_id }).lean().exec();
    return doc ? this.task(doc as Record<string, unknown>) : null;
  }

  async listTasks(project_id: string): Promise<TaskRecord[]> {
    const docs = await Task.find({ project_id, deleted_at: null }).lean().exec();
    return docs.map((doc) => this.task(doc as Record<string, unknown>));
  }

  async updateTask(
    task_id: string,
    patch: Partial<Omit<TaskRecord, "task_id" | "app_name">>,
  ): Promise<TaskRecord | null> {
    const doc = await Task.findOneAndUpdate(
      { task_id },
      { $set: patch },
      { new: true, lean: true },
    ).exec();
    if (!doc) return null;
    await taskMemberController.syncTaskMembers({
      project_id: doc.project_id,
      task_id: doc.task_id,
      task_title: doc.title,
      ...(doc.assignee_id ? { assignee_id: doc.assignee_id } : {}),
      reporter_id: doc.reporter_id,
    });
    return this.task(doc as Record<string, unknown>);
  }

  async deleteTask(task_id: string): Promise<void> {
    await Task.updateOne(
      { task_id },
      { $set: { deleted_at: new Date(), status: "archived" } },
    ).exec();
  }
}

export default new TaskController();
