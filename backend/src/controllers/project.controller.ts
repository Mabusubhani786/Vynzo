import RestController from "@/helper/rest.controller.ts";
import { Project } from "@/schemas/collections/project.schema.ts";
import { Workspace } from "@/schemas/collections/workspace.schema.ts";
import type { IProject, ProjectRecord } from "@/schemas/types/project.types.ts";
import projectMembershipController from "./project-membership.controller.ts";

class ProjectController extends RestController<IProject> {
  protected override readonly model = Project;

  constructor() {
    super({ tableName: "project", schema: "project", lookupID: "project_id" });
  }

  private project(doc: Record<string, unknown>): ProjectRecord {
    return doc as unknown as ProjectRecord;
  }

  async createProject(
    input: Omit<ProjectRecord, "status" | "team_ids">,
  ): Promise<ProjectRecord> {
    const doc = await Project.create({ ...input, status: "active", team_ids: [] });
    await Workspace.updateOne(
      { workspace_id: input.workspace_id },
      { $inc: { total_projects: 1 } },
    ).exec();
    await projectMembershipController.syncProjectMembers({
      workspace_id: input.workspace_id,
      project_id: input.project_id,
      project_name: input.name,
    });
    return this.project(doc.toObject() as Record<string, unknown>);
  }

  async findProject(project_id: string): Promise<ProjectRecord | null> {
    const doc = await Project.findOne({ project_id }).lean().exec();
    return doc ? this.project(doc as Record<string, unknown>) : null;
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
        "name" | "description" | "status" | "visibility" | "target_date" | "primary_board_id"
      >
    >,
  ): Promise<ProjectRecord | null> {
    const doc = await Project.findOneAndUpdate(
      { project_id },
      { $set: patch },
      { new: true, lean: true },
    ).exec();
    return doc ? this.project(doc as Record<string, unknown>) : null;
  }

  async addProjectTeam(project_id: string, team_id: string): Promise<void> {
    await Project.updateOne(
      { project_id, team_ids: { $ne: team_id } },
      { $push: { team_ids: team_id } },
    ).exec();
  }

  async removeProjectTeam(project_id: string, team_id: string): Promise<void> {
    await Project.updateOne({ project_id }, { $pull: { team_ids: team_id } }).exec();
  }
}

export default new ProjectController();
