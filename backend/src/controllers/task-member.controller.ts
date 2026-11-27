import RestController from "@/helper/rest.controller.ts";
import { TaskMember } from "@/schemas/collections/task-member.schema.ts";
import type { ITaskMember } from "@/schemas/types/task-member.types.ts";
import identityController from "./identity.controller.ts";
import projectController from "./project.controller.ts";

class TaskMemberController extends RestController<ITaskMember> {
  protected override readonly model = TaskMember;

  constructor() {
    super({
      tableName: "task_member",
      schema: "task_member",
      lookupID: "task_id",
    });
  }

  async syncTaskMembers(input: {
    project_id: string;
    task_id: string;
    task_title: string;
    assignee_id?: string | undefined;
    reporter_id: string;
  }): Promise<void> {
    const project = await projectController.findProject(input.project_id);
    if (!project) return;
    const rawIds = [input.reporter_id, ...(input.assignee_id ? [input.assignee_id] : [])];
    const members = await identityController.resolveMembers(rawIds, undefined);
    const shared = {
      workspace_id: project.workspace_id,
      project_id: input.project_id,
      task_id: input.task_id,
      task_title: input.task_title,
    };
    await TaskMember.deleteMany({ task_id: input.task_id, relation: "assignee" }).exec();
    const reporter = members.get(input.reporter_id);
    if (reporter) {
      await TaskMember.updateOne(
        { member_id: reporter.id, task_id: input.task_id, relation: "reporter" },
        {
          $set: {
            ...shared,
            member_id: reporter.id,
            member_name: reporter.name,
            relation: "reporter",
          },
        },
        { upsert: true },
      ).exec();
    }
    if (input.assignee_id) {
      const assignee = members.get(input.assignee_id);
      if (assignee) {
        await TaskMember.updateOne(
          { member_id: assignee.id, task_id: input.task_id, relation: "assignee" },
          {
            $set: {
              ...shared,
              member_id: assignee.id,
              member_name: assignee.name,
              relation: "assignee",
            },
          },
          { upsert: true },
        ).exec();
      }
    }
  }

  listTasksForMember(memberId: string, projectId: string) {
    return TaskMember.find({ member_id: memberId, project_id: projectId }).lean().exec() as Promise<
      Array<Record<string, unknown>>
    >;
  }
}

export default new TaskMemberController();
