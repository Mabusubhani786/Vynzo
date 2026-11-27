import mongoose, { type Model } from "mongoose";
import type { ITaskMember } from "@/schemas/types/task-member.types.ts";
import { collectionOptions } from "./collection-options.ts";
import { Project } from "./project.schema.ts";
import { resolveMembers } from "./user.schema.ts";

export const taskMemberSchema = new mongoose.Schema<ITaskMember>(
  {
    workspace_id: { type: String, required: true },
    project_id: { type: String, required: true },
    member_id: { type: String, required: true },
    member_name: { type: String, required: true },
    task_id: { type: String, required: true },
    task_title: { type: String, required: true },
    relation: { type: String, enum: ["assignee", "reporter"], required: true },
  },
  { ...collectionOptions, collection: "task_member" },
);

taskMemberSchema.index({ member_id: 1, task_id: 1, relation: 1 }, { unique: true });
taskMemberSchema.index({ member_id: 1, project_id: 1 });

export const TaskMember: Model<ITaskMember> =
  (mongoose.models.TaskMember as Model<ITaskMember>) ||
  mongoose.model<ITaskMember>("TaskMember", taskMemberSchema);

export const syncTaskMembers = async (input: {
  project_id: string;
  task_id: string;
  task_title: string;
  assignee_id?: string | undefined;
  reporter_id: string;
}): Promise<void> => {
  const project = await Project.findOne({ project_id: input.project_id })
    .select("workspace_id")
    .lean()
    .exec();
  if (!project) return;
  const rawIds = [input.reporter_id, ...(input.assignee_id ? [input.assignee_id] : [])];
  const members = await resolveMembers(rawIds, undefined);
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
};

export const listTasksForMember = (memberId: string, projectId: string) =>
  TaskMember.find({ member_id: memberId, project_id: projectId }).lean().exec() as Promise<
    Array<Record<string, unknown>>
  >;
