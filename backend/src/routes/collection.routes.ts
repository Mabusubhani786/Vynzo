import type { FastifyInstance } from "fastify";
import identityController from "@/controllers/identity.controller.ts";
import invitationController from "@/controllers/invitation.controller.ts";
import projectController from "@/controllers/project.controller.ts";
import projectMembershipController from "@/controllers/project_membership.controller.ts";
import roleController from "@/controllers/role.controller.ts";
import taskController from "@/controllers/task.controller.ts";
import taskMemberController from "@/controllers/task_member.controller.ts";
import teamController from "@/controllers/team.controller.ts";
import memberAuthTokenController from "@/controllers/member_auth_token.controller.ts";
import workspaceController from "@/controllers/workspace.controller.ts";
import workspaceMemberController from "@/controllers/workspace_member.controller.ts";
import workspaceMembershipController from "@/controllers/workspace_membership.controller.ts";
import { makeAuthenticate } from "@/shared/auth/authenticate.ts";

type CrudController = {
  create: (request: never, reply: never) => Promise<unknown>;
  getAll: (request: never, reply: never) => Promise<unknown>;
  getById: (request: never, reply: never) => Promise<unknown>;
  update: (request: never, reply: never) => Promise<unknown>;
  remove: (request: never, reply: never) => Promise<unknown>;
};

const crud = (controller: object): CrudController => controller as CrudController;

/** Generic CRUD endpoints backed by RestController handlers (preSave/postSave included). */
export const registerCollectionRoutes = (app: FastifyInstance): void => {
  const authenticate = {
    preHandler: makeAuthenticate(identityController.findMemberById),
  };

  const collections: Array<[string, CrudController]> = [
    ["member", crud(identityController)],
    ["role", crud(roleController)],
    ["member-auth-token", crud(memberAuthTokenController)],
    ["workspace", crud(workspaceController)],
    ["invitation", crud(invitationController)],
    ["workspace-membership", crud(workspaceMembershipController)],
    ["project", crud(projectController)],
    ["team", crud(teamController)],
    ["task", crud(taskController)],
    ["workspace-member", crud(workspaceMemberController)],
    ["project-membership", crud(projectMembershipController)],
    ["task-member", crud(taskMemberController)],
  ];

  for (const [path, controller] of collections) {
    app.get(`/api/v1/${path}`, authenticate, controller.getAll as never);
    app.get(`/api/v1/${path}/:id`, authenticate, controller.getById as never);
    app.post(`/api/v1/${path}`, authenticate, controller.create as never);
    app.patch(`/api/v1/${path}/:id`, authenticate, controller.update as never);
    app.delete(`/api/v1/${path}/:id`, authenticate, controller.remove as never);
  }
};
