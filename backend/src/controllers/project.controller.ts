import RestController from "@/helper/rest.controller.ts";
import { Project } from "@/schemas/collections/project.schema.ts";
import type { IProject } from "@/schemas/types/project.types.ts";

class ProjectController extends RestController<IProject> {
  protected override readonly model = Project;

  constructor() {
    super({ tableName: "project", schema: "project", lookupID: "project_id" });
  }
}

export default new ProjectController();
