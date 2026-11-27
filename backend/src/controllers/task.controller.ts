import RestController from "@/helper/rest.controller.ts";
import { Task } from "@/schemas/collections/task.schema.ts";
import type { ITask } from "@/schemas/types/task.types.ts";

class TaskController extends RestController<ITask> {
  protected override readonly model = Task;

  constructor() {
    super({ tableName: "task", schema: "task", lookupID: "task_id" });
  }
}

export default new TaskController();
