import RestController from "@/helper/rest.controller.ts";
import { TaskMember } from "@/schemas/collections/task-member.schema.ts";
import type { ITaskMember } from "@/schemas/types/task-member.types.ts";

class TaskMemberController extends RestController<ITaskMember> {
  protected override readonly model = TaskMember;

  constructor() {
    super({
      tableName: "task_member",
      schema: "task_member",
      lookupID: "task_id",
    });
  }
}

export default new TaskMemberController();
