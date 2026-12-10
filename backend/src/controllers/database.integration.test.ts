import { randomUUID } from "node:crypto";
import { execFile } from "node:child_process";
import { readFileSync } from "node:fs";
import { promisify } from "node:util";
import mongoose from "mongoose";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { buildApp } from "@/app/build_app.ts";
import { cleanLegacySessionFields } from "@/infrastructure/db/legacy-session-cleanup.ts";
import { connectPrisma, disconnectPrisma, getPrisma } from "@/infrastructure/db/prisma.ts";
import { testDatabaseUri } from "@/infrastructure/db/test-database-uri.ts";
import { MemberNotification, ProjectActivity } from "@/schemas/collections/collaboration.schema.ts";
import { ProjectEventOutbox, ProjectWebhook, TaskRecurrence, WebhookDelivery } from "@/schemas/collections/integration.schema.ts";
import { Invitation } from "@/schemas/collections/invitation.schema.ts";
import { Task } from "@/schemas/collections/task.schema.ts";
import { Member } from "@/schemas/collections/member.schema.ts";
import { MemberAuthToken } from "@/schemas/collections/member_auth_token.schema.ts";
import { parseSeedFile, seedRoles } from "@/seeds/roles.seed.ts";
import * as workspaceActivity from "@/shared/utils/workspace-activity.ts";
import { hashToken } from "@/shared/auth/token.ts";
import { onProjectChange, projectTransaction } from "@/shared/realtime/project-events.ts";
import { collaboration, dispatchNotices } from "./collaboration.controller.ts";
import domain from "./domain.controller.ts";
import { teamInvitations } from "./team-invitation.controller.ts";
import identity from "./identity.controller.ts";
import { generateRecurrences, integrations, queueWebhookDeliveries } from "./integration.controller.ts";
import { recurrenceTaskId } from "./integration.rules.ts";
import workspace from "./workspace.controller.ts";

const uri = process.env.VYNZO_TEST_MONGODB_URI;
const run = promisify(execFile);
const register = (name: string) => identity.register({
  name, email: `${randomUUID()}@example.test`, password: "vynzo-fixture-password",
});

describe.runIf(Boolean(uri))("database delivery and legacy safety", () => {
  beforeAll(async () => {
    process.env.JWT_SECRET = "disposable-test-secret-for-database";
    process.env.INVITATION_DELIVERY = "link";
    process.env.BCRYPT_SALT_ROUNDS = "4";
    const databaseUri = testDatabaseUri(uri!, `vynzo_database_test_${randomUUID().replaceAll("-", "")}`);
    await mongoose.connect(databaseUri, { serverSelectionTimeoutMS: 5_000 });
    await connectPrisma(databaseUri);
    await Promise.all(Object.values(mongoose.models).map((model) => model.init()));
    await seedRoles(getPrisma(), parseSeedFile(JSON.parse(readFileSync(new URL("../seeds/roles.json", import.meta.url), "utf8"))));
  }, 15_000);

  afterAll(async () => {
    await disconnectPrisma();
    if (mongoose.connection.readyState !== 1) return;
    await mongoose.connection.dropDatabase();
    await mongoose.disconnect();
  });

  async function projectFixture() {
    const { member: owner, accessToken } = await register("Owner");
    const project = await domain.createProject(owner, {
      workspace_id: owner.workspace_id, name: "Database fixture", initial_team_name: "Engineering",
    });
    const board = await domain.getBoard(owner, project.project_id);
    return { owner, accessToken, project, taskInput: {
      title: "Database task", team_id: board.teams[0]!.team_id, column_id: board.columns[0]!.column_id,
    } };
  }

  it("scopes API keys to their project and revokes public export when a key is removed", async () => {
    const { owner, project } = await projectFixture();
    const { key_id, token } = await integrations.createKey(owner, project.project_id, "Export");
    expect((await integrations.list(owner, project.project_id)).keys).toEqual([{ key_id, name: "Export" }]);
    expect(await integrations.publicExport(token)).toMatchObject({ project: { project_id: project.project_id } });
    const other = await domain.createProject(owner, {
      workspace_id: owner.workspace_id, name: "Other project", initial_team_name: "Engineering",
    });
    await expect(integrations.remove(owner, other.project_id, "keys", key_id))
      .rejects.toMatchObject({ statusCode: 404 });
    await integrations.remove(owner, project.project_id, "keys", key_id);
    await expect(integrations.publicExport(token)).rejects.toMatchObject({ statusCode: 401 });
  });

  async function joinProjectTeam(owner: Awaited<ReturnType<typeof register>>["member"], teamId: string) {
    const { member } = await register("Teammate");
    const { token } = await workspace.createInvitation(owner, owner.workspace_id, { email: member.email, role_code: "EMPLOYEE" });
    await workspace.acceptInvitation(member, token);
    const team = await getPrisma().team.findFirstOrThrow({ where: { team_id: teamId }, select: { project_id: true } });
    const invite = await teamInvitations.create(owner, team.project_id!, teamId, member.member_id);
    await teamInvitations.accept(member, invite.invitation_id);
    return member;
  }

  it("requires a project-team invitation to be accepted by the intended member", async () => {
    const { owner, accessToken, project, taskInput } = await projectFixture();
    const { member: invitee, accessToken: inviteeToken } = await register("Invited teammate");
    const { member: outsider } = await register("Outsider");
    const { token } = await workspace.createInvitation(owner, owner.workspace_id, { email: invitee.email, role_code: "EMPLOYEE" });
    await workspace.acceptInvitation(invitee, token);
    const projectId = project.project_id;
    const teamId = taskInput.team_id;
    expect(await domain.listProjectMembers(owner, projectId)).toContainEqual(expect.objectContaining({
      member_id: owner.member_id, role_code: "PROJECT_MANAGER",
    }));
    await expect(domain.removeTeamMember(owner, teamId, owner.member_id)).rejects.toMatchObject({ statusCode: 409 });
    await expect(domain.addTeamMember(owner, teamId, invitee.member_id, "TEAM_MEMBER")).rejects.toMatchObject({ statusCode: 409 });
    await expect(teamInvitations.create(owner, projectId, teamId, outsider.member_id)).rejects.toMatchObject({ statusCode: 422 });

    const cancelled = await teamInvitations.create(owner, projectId, teamId, invitee.member_id);
    await teamInvitations.revoke(owner, projectId, teamId, cancelled.invitation_id);
    await expect(teamInvitations.accept(invitee, cancelled.invitation_id)).rejects.toMatchObject({ statusCode: 404 });
    const app = await buildApp();
    try {
      const headers = { authorization: `Bearer ${inviteeToken}` };
      const created = await app.inject({ method: "POST", url: `/api/v1/projects/${projectId}/teams/${teamId}/invitations`,
        headers: { authorization: `Bearer ${accessToken}` }, payload: { member_id: invitee.member_id } });
      expect(created.statusCode).toBe(201);
      const invitationId = created.json().data.invitation_id as string;
      const notices = await app.inject({ url: "/api/v1/notifications", headers });
      expect(notices.json().data).toContainEqual(expect.objectContaining({
        kind: "team_invitation", invitation_id: invitationId, project_id: projectId, team_id: teamId,
      }));
      expect((await domain.getBoard(invitee, projectId)).teams).toEqual([]);
      await expect(domain.createTask(owner, projectId, { ...taskInput, assignee_id: invitee.member_id })).rejects.toMatchObject({ statusCode: 422 });
      await expect(teamInvitations.accept(outsider, invitationId)).rejects.toMatchObject({ statusCode: 404 });
      const accepted = await app.inject({ method: "POST", url: `/api/v1/team-invitations/${invitationId}/accept`, headers });
      expect(accepted.statusCode).toBe(200);
      expect(accepted.json().data).toMatchObject({ project_id: projectId, team_id: teamId });
      await expect(teamInvitations.accept(invitee, invitationId)).rejects.toMatchObject({ statusCode: 404 });
    } finally {
      await app.close();
    }
    expect((await collaboration.notifications(invitee)).notices.some((notice) => notice.kind === "team_invitation")).toBe(false);
    const task = await domain.createTask(owner, projectId, { ...taskInput, assignee_id: invitee.member_id });
    expect(await domain.getTask(invitee, task.task_id)).toMatchObject({ assignee_id: invitee.member_id });
  });

  it("notifies a teammate of an assignment made through a task edit", async () => {
    const { owner, project, taskInput } = await projectFixture();
    const teammate = await joinProjectTeam(owner, taskInput.team_id);
    const task = await domain.createTask(owner, project.project_id, taskInput);
    await domain.updateTask(owner, task.task_id, { assignee_id: teammate.member_id, expected_version: task.version });
    await dispatchNotices();
    const { notices } = await collaboration.notifications(teammate);
    expect(notices).toEqual([expect.objectContaining({ task_id: task.task_id, title: "Task assigned: Database task" })]);
  });

  it("identifies a board move in the assignee's inbox", async () => {
    const { owner, project, taskInput } = await projectFixture();
    const teammate = await joinProjectTeam(owner, taskInput.team_id);
    const task = await domain.createTask(owner, project.project_id, { ...taskInput, assignee_id: teammate.member_id });
    const { columns } = await domain.getBoard(owner, project.project_id);
    await domain.moveTask(owner, task.task_id, { column_id: columns[1]!.column_id, position: 0, expected_version: task.version });
    await dispatchNotices();
    const { notices } = await collaboration.notifications(teammate);
    expect(notices.map(({ title }) => title)).toEqual(expect.arrayContaining(["Task moved: Database task"]));
  });

  it("delivers one assignment notice when the assignee is mentioned in the description", async () => {
    const { owner, project, taskInput } = await projectFixture();
    const teammate = await joinProjectTeam(owner, taskInput.team_id);
    const task = await domain.createTask(owner, project.project_id, {
      ...taskInput, assignee_id: teammate.member_id, description: `@[${teammate.member_id}] Please review`,
    });
    await dispatchNotices();
    const { notices } = await collaboration.notifications(teammate);
    expect(notices).toEqual([expect.objectContaining({ task_id: task.task_id, title: "Task assigned: Database task" })]);
  });

  it("delivers one notice when a comment mentions the assignee", async () => {
    const { owner, project, taskInput } = await projectFixture();
    const teammate = await joinProjectTeam(owner, taskInput.team_id);
    const task = await domain.createTask(owner, project.project_id, taskInput);
    await domain.updateTask(owner, task.task_id, { assignee_id: teammate.member_id, expected_version: task.version });
    await dispatchNotices();
    const content = `@[${teammate.member_id}] Please review`;
    const comment = await collaboration.addComment(owner, task.task_id, content);
    await dispatchNotices();
    await collaboration.changeComment(owner, task.task_id, comment.comment_id, `${content} today`);
    await dispatchNotices();
    const { notices } = await collaboration.notifications(teammate);
    expect(notices).toHaveLength(2);
    expect(notices.filter((notice) => notice.title === "You were mentioned on a task")).toHaveLength(1);
  });

  it("rolls back an invitation and its inbox notice when its activity cannot be saved", async () => {
    const [{ member: owner }, { member: recipient }] = await Promise.all([register("Owner"), register("Recipient")]);
    vi.spyOn(workspaceActivity, "recordWorkspaceActivity").mockRejectedValueOnce(new Error("Activity write failed"));
    await expect(workspace.createInvitation(owner, owner.workspace_id, {
      email: recipient.email, role_code: "EMPLOYEE",
    })).rejects.toThrow("Activity write failed");
    expect(await Invitation.exists({ workspace_id: owner.workspace_id, email: recipient.email })).toBeNull();
    expect(await MemberNotification.exists({ workspace_id: owner.workspace_id, member_id: recipient.member_id })).toBeNull();
  });

  it("leaves an invitation usable when its acceptance activity cannot be saved", async () => {
    const [{ member: owner }, { member: recipient }] = await Promise.all([register("Owner"), register("Recipient")]);
    const { token, invitation } = await workspace.createInvitation(owner, owner.workspace_id, {
      email: recipient.email, role_code: "EMPLOYEE",
    });
    vi.spyOn(workspaceActivity, "recordWorkspaceActivity").mockRejectedValueOnce(new Error("Activity write failed"));
    await expect(workspace.acceptInvitation(recipient, token)).rejects.toThrow("Activity write failed");
    await expect(domain.requireWorkspaceMember(owner.workspace_id, recipient.member_id)).rejects.toMatchObject({ statusCode: 404 });
    await workspace.acceptInvitation(recipient, token);
    expect(await ProjectActivity.countDocuments({ resource_id: invitation.invitation_id, type: "invitation.accepted" })).toBe(1);
  });

  it("keeps legacy notices readable and stores and deduplicates invitation notices through HTTP", async () => {
    const [sender, recipient, stranger] = await Promise.all([register("Sender"), register("Recipient"), register("Stranger")]);
    const app = await buildApp();
    try {
      const auth = (accessToken: string) => ({ authorization: `Bearer ${accessToken}` });
      const project = await domain.createProject(recipient.member, {
        workspace_id: recipient.member.workspace_id, name: "Legacy notices", initial_team_name: "Engineering",
      });
      const board = await domain.getBoard(recipient.member, project.project_id);
      const task = await domain.createTask(recipient.member, project.project_id, {
        title: "Legacy", team_id: board.teams[0]!.team_id, column_id: board.columns[0]!.column_id,
      });
      const legacy = { member_id: recipient.member.member_id, event_id: "legacy", notification_id: randomUUID(),
        project_id: project.project_id, workspace_id: project.workspace_id, task_id: task.task_id, title: "Old notice" };
      await MemberNotification.collection.insertOne({ ...legacy });
      const url = `/api/v1/workspaces/${sender.member.workspace_id}/invitations`;
      const created = await app.inject({ method: "POST", url, headers: auth(sender.accessToken),
        payload: { email: recipient.member.email, role_code: "EMPLOYEE" } });
      expect(created.statusCode).toBe(201);
      const invitationId = created.json().data.invitation.invitation_id as string;
      const getNotices = (accessToken: string) => app.inject({ url: "/api/v1/notifications", headers: auth(accessToken) });
      const notices = (await getNotices(recipient.accessToken)).json().data;
      expect(notices).toHaveLength(2);
      expect(notices.find((row: { kind: string }) => row.kind === "task")).toMatchObject(legacy);
      const invitation = notices.find((row: { kind: string }) => row.kind === "workspace_invitation");
      expect(invitation).toMatchObject({ invitation_id: invitationId, workspace_id: sender.member.workspace_id });
      for (const field of ["task_id", "project_id", "token", "token_hash", "temp_password_hash"]) {
        expect(invitation).not.toHaveProperty(field);
      }
      await expect(MemberNotification.create({
        kind: "workspace_invitation", notification_id: randomUUID(), event_id: randomUUID(),
        member_id: recipient.member.member_id, workspace_id: sender.member.workspace_id, title: "Invalid",
      })).rejects.toThrow(/invitation_id/);
      await expect(MemberNotification.create({ ...legacy, notification_id: randomUUID() })).rejects.toMatchObject({ code: 11000 });
      expect((await getNotices(stranger.accessToken)).json().data).toEqual([]);
      const readUrl = `/api/v1/notifications/${invitation.notification_id}/read`;
      expect((await app.inject({ method: "PATCH", url: readUrl, headers: auth(stranger.accessToken) })).statusCode).toBe(404);
      expect((await app.inject({ method: "PATCH", url: readUrl, headers: auth(recipient.accessToken) })).statusCode).toBe(200);
      await Invitation.updateOne({ invitation_id: invitationId }, { $set: { expires_at: new Date(0) } });
      expect((await getNotices(recipient.accessToken)).json().data).toHaveLength(1);
      const resend = await app.inject({
        method: "POST", url: `${url}/${invitationId}/resend`, headers: auth(sender.accessToken),
      });
      expect(resend.statusCode).toBe(200);
      expect(await MemberNotification.countDocuments({ invitation_id: invitationId })).toBe(1);
      expect((await getNotices(recipient.accessToken)).json().data).toHaveLength(2);
      const accept = await app.inject({ method: "POST",
        url: `/api/v1/invitations/${resend.json().data.token}/accept`, headers: auth(recipient.accessToken) });
      expect(accept.statusCode).toBe(200);
      expect((await getNotices(recipient.accessToken)).json().data.map((row: { kind: string }) => row.kind)).toEqual(["task"]);
    } finally {
      await app.close();
    }
  });

  it("migrates representative pre-rename data without changing identities and can safely rerun", async () => {
    const name = `vynzo_renames_${randomUUID().replaceAll("-", "")}`;
    const db = mongoose.connection.getClient().db(name);
    const account = await db.collection("user").insertOne({ user_id: "legacy-member", user_name: "legacy", password: "fixture-hash" });
    const session = await db.collection("user_auth_token").insertOne({ user_id: "legacy-member", token_hash: "fixture-token-hash" });
    await db.collection("user").createIndex({ user_id: 1 }, { unique: true, sparse: true });
    await db.collection("workspace").insertOne({ workspace_id: "legacy-workspace", owner_user_id: "legacy-member" });
    await db.collection("project").insertOne({ project_id: "legacy-project", owner_user_id: "legacy-member" });
    await db.collection("workspace_membership").insertOne({ workspace_id: "legacy-workspace", user_id: "legacy-member" });
    await db.collection("team").insertOne({ team_id: "legacy-team", member_ids: [{ user_id: "legacy-member", role: "TEAM_LEAD" }] });
    await db.collection("saved_view").insertOne({ view_id: "legacy-view", user_id: "legacy-member" });
    await db.collection("user_notification").insertOne({ notification_id: "legacy-notice", user_id: "legacy-member" });
    await db.collection("project_event_outbox").insertOne({
      event_id: "legacy-event", notice_payload: JSON.stringify([{ userId: "legacy-member", title: "Fixture" }]),
    });
    const migrate = (...args: string[]) => run(process.execPath, [
      "--import", "tsx", "scripts/maintenance/migrate-member-names.ts", ...args,
    ], { env: { ...process.env, MONGODB_URI: testDatabaseUri(uri!, name) } });

    try {
      const preview = await migrate();
      expect(preview.stdout).toContain("user → member");
      expect(await db.collection("user").countDocuments()).toBe(1);
      await migrate("--apply", name);
      expect(await db.collection("member").findOne({ _id: account.insertedId }))
        .toMatchObject({ member_id: "legacy-member", member_name: "legacy", password: "fixture-hash" });
      expect(await db.collection("member_auth_token").findOne({ _id: session.insertedId }))
        .toMatchObject({ member_id: "legacy-member", token_hash: "fixture-token-hash" });
      for (const collection of ["workspace", "project"]) {
        expect(await db.collection(collection).findOne()).toMatchObject({ owner_member_id: "legacy-member" });
      }
      for (const collection of ["workspace_membership", "saved_view", "member_notification"]) {
        expect(await db.collection(collection).findOne()).toMatchObject({ member_id: "legacy-member" });
      }
      expect(await db.collection("team").findOne()).toMatchObject({ member_ids: [{ member_id: "legacy-member", role: "TEAM_LEAD" }] });
      expect(await db.collection("project_event_outbox").findOne()).toMatchObject({
        notice_payload: JSON.stringify([{ title: "Fixture", memberId: "legacy-member" }]),
      });
      expect((await migrate()).stdout).toContain("Team documents: 0. Pending notice batches: 0.");
      await migrate("--apply", name);
      expect(await db.collection("member").countDocuments()).toBe(1);
      await db.collection("user").insertOne({ user_id: "another-legacy-member" });
      await expect(migrate("--apply", name)).rejects.toMatchObject({
        stderr: expect.stringContaining("Both user and member exist and the target contains data."),
      });
      expect(await db.collection("user").countDocuments()).toBe(1);
      expect(await db.collection("member").countDocuments()).toBe(1);
    } finally {
      await db.dropDatabase();
    }
  }, 30_000);

  it("lets a member reach older authorized notices across an empty page", async () => {
    const { owner, accessToken, project, taskInput } = await projectFixture();
    const task = await domain.createTask(owner, project.project_id, taskInput);
    const fields = {
      member_id: owner.member_id, project_id: project.project_id,
      workspace_id: project.workspace_id, kind: "task" as const, title: "Inbox history",
    };
    const oldNotice = await MemberNotification.create({ ...fields, task_id: task.task_id, notification_id: randomUUID(), event_id: randomUUID() });
    await MemberNotification.insertMany(Array.from({ length: 100 }, () => ({
      ...fields, task_id: "deleted-task", notification_id: randomUUID(), event_id: randomUUID(),
    })));
    const app = await buildApp();
    try {
      const headers = { authorization: `Bearer ${accessToken}`, origin: "http://localhost:5173" };
      const page = await app.inject({ url: "/api/v1/notifications", headers });
      expect(page.statusCode).toBe(200);
      expect(page.headers["access-control-expose-headers"]).toContain("Link");
      expect(page.json().data).toEqual([]);
      const older = String(page.headers.link).match(/<([^>]+)>/)?.[1];
      expect(older).toMatch(/^\/api\/v1\/notifications\?before=[a-f0-9]{24}$/);
      const newNotice = await MemberNotification.create({ ...fields, task_id: task.task_id, notification_id: randomUUID(), event_id: randomUUID() });
      const next = await app.inject({ url: older!, headers });
      expect(next.json().data).toEqual([expect.objectContaining({ notification_id: oldNotice.notification_id })]);
      expect(next.headers.link).toBeUndefined();
      const latest = await app.inject({ url: "/api/v1/notifications", headers });
      expect(latest.json().data).toEqual([expect.objectContaining({ notification_id: newNotice.notification_id })]);
      await Task.updateOne({ task_id: task.task_id }, { $set: { deleted_at: new Date() } });
      const afterDeletion = await app.inject({ url: older!, headers });
      expect(afterDeletion.json().data).toEqual([]);
    } finally {
      await app.close();
    }
  });

  it("rolls back on an outbox write failure and recovers an expired claim without duplicate receipts", async () => {
    const { owner, project, taskInput } = await projectFixture();
    await ProjectWebhook.create({ hook_id: randomUUID(), project_id: project.project_id, url: "https://hooks.example.test", secret: "fixture" });
    const events: string[] = [];
    const stop = onProjectChange((event) => events.push(event.eventId));
    const abortedId = randomUUID();
    try {
      await expect(projectTransaction(async (session, record) => {
        await Task.create([{ task_id: abortedId, project_id: project.project_id,
          board_id: project.primary_board_id!, reporter_id: owner.member_id, ...taskInput }], { session });
        record("", { projectId: project.project_id, type: "task.created", resourceId: abortedId, actorId: owner.member_id });
      })).rejects.toThrow(/workspace_id/);
      expect(await Task.exists({ task_id: abortedId })).toBeNull();
      expect(await ProjectEventOutbox.countDocuments({ project_id: project.project_id })).toBe(0);
      expect(events).toEqual([]);

      const task = await domain.createTask(owner, project.project_id, taskInput);
      const outbox = (await ProjectEventOutbox.findOne({ project_id: project.project_id }).lean().exec())!;
      expect(JSON.parse(outbox.payload)).toMatchObject({ eventId: outbox.event_id, resourceId: task.task_id, type: "task.created" });
      expect(outbox.workspace_id).toBe(project.workspace_id);
      expect(events).toEqual([outbox.event_id]);
      await ProjectEventOutbox.updateOne({ _id: outbox._id }, { $set: { next_at: new Date(0), claim_id: "abandoned-worker" } });
      await WebhookDelivery.create({ event_id: outbox.event_id, hook_id: (await ProjectWebhook.findOne({ project_id: project.project_id }))!.hook_id,
        payload: outbox.payload, next_at: new Date(0) });
      // Reconnect before processing to exercise recovery from persisted state.
      const dbName = mongoose.connection.name;
      await mongoose.disconnect();
      await mongoose.connect(uri!, { dbName, serverSelectionTimeoutMS: 5_000 });
      await Promise.all([queueWebhookDeliveries(), queueWebhookDeliveries()]);
      expect(await WebhookDelivery.countDocuments({ event_id: outbox.event_id })).toBe(1);
      expect((await ProjectEventOutbox.findById(outbox._id))?.finished_at).toBeInstanceOf(Date);

      const another = await domain.createTask(owner, project.project_id, { ...taskInput, title: "Next event" });
      await queueWebhookDeliveries();
      const receipts = await WebhookDelivery.find().lean().exec();
      expect(receipts.some((receipt) => JSON.parse(receipt.payload).resourceId === another.task_id)).toBe(true);
    } finally {
      stop();
    }
  });

  it("installs setup indexes on the Prisma database when the runtime URI differs", async () => {
    const id = randomUUID().replaceAll("-", "");
    const target = mongoose.connection.getClient().db(`vynzo_index_target_${id}`);
    const runtime = mongoose.connection.getClient().db(`vynzo_index_runtime_${id}`);
    const runIndexes = (...args: string[]) => run(process.execPath, ["--import", "tsx", "scripts/database/ensure-indexes.ts", ...args], {
      env: { ...process.env, DATABASE_URL: testDatabaseUri(uri!, target.databaseName), MONGODB_URI: testDatabaseUri(uri!, runtime.databaseName) },
    });
    try {
      await runIndexes("--prisma-target");
      expect(await target.listCollections({ name: "member" }).hasNext()).toBe(true);
      expect(await target.collection("member").indexes()).toEqual(expect.arrayContaining([
        expect.objectContaining({ name: "member_name_1", unique: true, sparse: true }),
        expect.objectContaining({ name: "email_1", unique: true, sparse: true }),
      ]));
      expect(await target.collection("role").indexes()).toContainEqual(expect.objectContaining({
        name: "app_name_1_id_1", unique: true, partialFilterExpression: { id: { $type: "number" } },
      }));
      expect(await target.collection("webhook_delivery").indexes()).toContainEqual(expect.objectContaining({
        name: "purge_at_1", expireAfterSeconds: 0,
      }));
      expect(await runtime.listCollections().toArray()).toEqual([]);
      await runIndexes();
      expect(await runtime.listCollections({ name: "member" }).hasNext()).toBe(true);
    } finally {
      await Promise.all([target.dropDatabase(), runtime.dropDatabase()]);
    }
  }, 30_000);

  it("serializes cancellation, competing generation, and the recurring occurrence across retries", async () => {
    const { owner, project, taskInput } = await projectFixture();
    const now = new Date();
    const due = new Date(now.getTime() - 1_000);
    const create = async (extra = {}) => TaskRecurrence.create({
      recurrence_id: randomUUID(), project_id: project.project_id, created_by: owner.member_id,
      interval_days: 1, next_run_at: due, ...taskInput, ...extra,
    });
    const cancelled = await create();
    await generateRecurrences(now, async (id) => {
      expect(id).toBe(cancelled.recurrence_id);
      await integrations.remove(owner, project.project_id, "recurrences", id);
    });
    expect(await Task.exists({ task_id: recurrenceTaskId(cancelled.recurrence_id, due) })).toBeNull();
    expect(await ProjectEventOutbox.countDocuments({ project_id: project.project_id })).toBe(0);

    const active = await create();
    const occurrenceId = recurrenceTaskId(active.recurrence_id, due);
    await Promise.all([generateRecurrences(now), generateRecurrences(now)]);
    await generateRecurrences(now);
    expect(await Task.countDocuments({ task_id: occurrenceId })).toBe(1);
    expect((await TaskRecurrence.findById(active._id))?.next_run_at.getTime()).toBe(due.getTime() + 86_400_000);
    expect(await ProjectEventOutbox.countDocuments({ project_id: project.project_id })).toBe(1);

    const legacy = await create();
    const existingId = recurrenceTaskId(legacy.recurrence_id, due);
    await domain.createTask(owner, project.project_id, taskInput, existingId);
    await generateRecurrences(now);
    expect(await Task.countDocuments({ task_id: existingId })).toBe(1);
    expect((await TaskRecurrence.findById(legacy._id))?.next_run_at.getTime()).toBe(due.getTime() + 86_400_000);
    const invalid = await create({ column_id: "deleted-column" });
    await generateRecurrences(now);
    expect((await TaskRecurrence.findById(invalid._id))?.halted_at).toBeInstanceOf(Date);
    expect((await TaskRecurrence.findById(invalid._id))?.next_run_at).toEqual(due);
    expect(await Task.exists({ task_id: recurrenceTaskId(invalid.recurrence_id, due) })).toBeNull();

    const inactive = await create();
    await Member.updateOne({ member_id: owner.member_id }, { $set: { is_active: false } });
    await generateRecurrences(now);
    expect(await TaskRecurrence.findById(inactive._id)).toMatchObject({ halt_reason: "Inactive member", next_run_at: due });
    expect(await Task.exists({ task_id: recurrenceTaskId(inactive.recurrence_id, due) })).toBeNull();
  });

  it("cleans raw credential fields idempotently while existing refresh tokens rotate and members can sign in again", async () => {
    const auth = await register("Session owner");
    const filter = { token_hash: hashToken(auth.refreshToken) };
    await MemberAuthToken.collection.updateOne(filter, { $set: { access_token: "fixture-only", refresh_token: "fixture-only" } });
    expect(await cleanLegacySessionFields()).toEqual({ accessTokens: 1, refreshTokens: 1, withoutHash: 0, changed: 0 });
    expect(await cleanLegacySessionFields(true)).toEqual({ accessTokens: 1, refreshTokens: 1, withoutHash: 0, changed: 1 });
    expect(await cleanLegacySessionFields(true)).toEqual({ accessTokens: 0, refreshTokens: 0, withoutHash: 0, changed: 0 });
    const rotated = await identity.refresh(auth.refreshToken);
    expect(rotated.refreshToken).not.toBe(auth.refreshToken);
    await identity.logout(rotated.refreshToken);
    await expect(identity.refresh(rotated.refreshToken)).rejects.toMatchObject({ statusCode: 401 });
    expect((await identity.login({ email: auth.member.email, password: "vynzo-fixture-password" })).member.member_id).toBe(auth.member.member_id);
  });

  it("rotates a token at most once when two requests use it concurrently", async () => {
    const { refreshToken } = await register("Concurrent session owner");
    const attempts = await Promise.allSettled([identity.refresh(refreshToken), identity.refresh(refreshToken)]);
    const issued = attempts.filter((attempt) => attempt.status === "fulfilled");
    expect(issued).toHaveLength(1);
    expect(attempts.find((attempt) => attempt.status === "rejected"))
      .toMatchObject({ reason: { statusCode: 401 } });
    await expect(identity.refresh(issued[0]!.value.refreshToken)).rejects.toMatchObject({ statusCode: 401 });
  });

  it("installs the live unique, claim, and TTL indexes", async () => {
    const [members, notices, outbox, receipts, recurrences] = await Promise.all(
      [Member, MemberNotification, ProjectEventOutbox, WebhookDelivery, TaskRecurrence].map((model) => model.collection.indexes()),
    );
    expect(members).toEqual(expect.arrayContaining([expect.objectContaining({ key: { email: 1 }, unique: true, sparse: true })]));
    expect(notices).toEqual(expect.arrayContaining([expect.objectContaining({ key: { member_id: 1, event_id: 1 }, unique: true })]));
    expect(outbox).toEqual(expect.arrayContaining([
      expect.objectContaining({ key: { event_id: 1 }, unique: true }),
      expect.objectContaining({ key: { finished_at: 1, next_at: 1 } }),
      expect.objectContaining({ key: { purge_at: 1 }, expireAfterSeconds: 0 }),
    ]));
    expect(receipts).toEqual(expect.arrayContaining([
      expect.objectContaining({ key: { hook_id: 1, event_id: 1 }, unique: true }),
      expect.objectContaining({ key: { purge_at: 1 }, expireAfterSeconds: 0 }),
    ]));
    expect(recurrences).toEqual(expect.arrayContaining([
      expect.objectContaining({ key: { recurrence_id: 1 }, unique: true }),
      expect.objectContaining({ key: { next_run_at: 1 } }),
    ]));
  });
});
