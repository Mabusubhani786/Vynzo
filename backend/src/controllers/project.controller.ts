import RestController from "@/helper/rest.controller.ts";
import type { ClientSession } from "mongoose";
import { Project } from "@/schemas/collections/project.schema.ts";
import { Workspace } from "@/schemas/collections/workspace.schema.ts";
import type { IProject, ProjectColumn, ProjectRecord } from "@/schemas/types/project.types.ts";
import projectMembershipController from "./project_membership.controller.ts";

class ProjectController extends RestController<IProject> {
  protected override readonly model = Project;

  constructor() {
    super({ tableName: "project", schema: "project", lookupID: "project_id" });
  }

  private project(doc: Record<string, unknown>): ProjectRecord {
    return doc as unknown as ProjectRecord;
  }

  async createProject(
    input: Omit<ProjectRecord, "status"> & { primary_columns: ProjectColumn[] },
    session: ClientSession,
  ): Promise<ProjectRecord> {
    const doc = await new Project({ ...input, status: "active" }).save({ session });
    await Workspace.updateOne(
      { workspace_id: input.workspace_id },
      { $inc: { total_projects: 1 } },
      { session },
    ).exec();
    await projectMembershipController.syncProjectMembers({
      workspace_id: input.workspace_id,
      project_id: input.project_id,
      project_name: input.name,
    }, session);
    return this.project(doc.toObject() as Record<string, unknown>);
  }

  async findProject(project_id: string, session?: ClientSession): Promise<IProject | null> {
    return Project.findOne({ project_id }).session(session ?? null).lean().exec();
  }

  async listProjects(workspace_id: string): Promise<ProjectRecord[]> {
    const docs = await Project.find({ workspace_id, status: "active" }).lean().exec();
    return docs.map((doc) => this.project(doc as Record<string, unknown>));
  }

  async updateProject(
    project_id: string,
    patch: Partial<
      Pick<
        ProjectRecord,
        "name" | "description" | "status" | "visibility"
      >
    > & { start_date?: Date | null; target_date?: Date | null },
    session: ClientSession,
  ): Promise<ProjectRecord | null> {
    const { start_date, target_date, ...fields } = patch;
    const doc = await Project.findOneAndUpdate(
      { project_id },
      {
        $set: { ...fields, ...(start_date ? { start_date } : {}), ...(target_date ? { target_date } : {}) },
        $unset: { ...(start_date === null ? { start_date: "" } : {}), ...(target_date === null ? { target_date: "" } : {}) },
      },
      { new: true, lean: true, session },
    ).exec();
    return doc ? this.project(doc as Record<string, unknown>) : null;
  }

  async addProjectTeam(project_id: string, team_id: string, session: ClientSession): Promise<void> {
    await Project.updateOne(
      { project_id, team_ids: { $ne: team_id } },
      { $push: { team_ids: team_id } },
      { session },
    ).exec();
  }

  async removeProjectTeam(project_id: string, team_id: string, session: ClientSession): Promise<void> {
    await Project.updateOne({ project_id }, { $pull: { team_ids: team_id } }, { session }).exec();
  }
}

export default new ProjectController();
