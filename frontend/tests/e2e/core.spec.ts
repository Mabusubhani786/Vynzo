import { chooseOption } from "./choose-option";
import { randomUUID } from "node:crypto";
import { expect, test, type Page } from "@playwright/test";

async function signUp(page: Page, name: string, email: string) {
  await page.goto("/sign-up");
  await page.getByLabel("Name", { exact: true }).fill(name);
  await page.getByLabel("Email", { exact: true }).fill(email);
  await page.getByLabel("Password", { exact: true }).fill("Test password 2026");
  await page.getByRole("button", { name: "Sign up" }).click();
  await expect(page).toHaveURL(/\/workspaces\/?$/);
}

test("the former verification URL opens sign-in or the signed-in dashboard", async ({ page }) => {
  await page.goto("/validate");
  await expect(page).toHaveURL(/\/sign-in$/);
  await signUp(page, "Immediate Access", `owner-${randomUUID()}@example.test`);
  await page.goto("/validate");
  await expect(page).toHaveURL(/\/home$/);
});

test("workspace navigation can retry an interrupted response", async ({ page }) => {
  await signUp(page, "Workspace Recovery", `recovery-${randomUUID()}@example.test`);
  const workspace = page.getByText("Workspace Recovery's Workspace", { exact: true });
  await expect(workspace).toBeVisible();
  await page.route(/\/api\/v1\/workspaces\/[^/?]+$/, (route) =>
    route.fulfill({ status: 200, contentType: "application/json", body: "{" }),
  { times: 1 });
  await workspace.click();
  await expect(page.getByText("Unable to load this workspace.")).toBeVisible();
  await page.getByRole("button", { name: "Try again" }).click();
  await expect(page.getByRole("heading", { name: "Workspace Recovery's Workspace" })).toBeVisible();
});

test("the workspace list can recover after its initial request fails", async ({ page }) => {
  let unavailable = true;
  await page.route(/\/api\/v1\/workspaces$/, (route) =>
    unavailable ? route.abort("failed") : route.continue());
  await signUp(page, "Workspace List Recovery", `recovery-${randomUUID()}@example.test`);
  await expect(page.getByRole("alert")).toHaveText("Unable to load workspaces.");
  unavailable = false;
  await page.getByRole("button", { name: "Refresh", exact: true }).press("Enter");
  await expect(page.getByText("Workspace List Recovery's Workspace", { exact: true })).toBeVisible();
  await expect(page.getByRole("alert")).toHaveCount(0);
});

test("notification history survives an empty page and a retry at a narrow viewport", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 844 });
  await page.emulateMedia({ colorScheme: "dark", reducedMotion: "reduce" });
  await signUp(page, "History Reader", `reader-${randomUUID()}@example.test`);

  const before = "0123456789abcdef01234567";
  let failOnce = true;
  await page.route("**/api/v1/notifications*", async (route) => {
    if (failOnce) {
      failOnce = false;
      await route.abort("failed");
      return;
    }
    const older = new URL(route.request().url()).searchParams.get("before") === before;
    await route.fulfill({
      headers: {
        "Access-Control-Allow-Origin": new URL(page.url()).origin,
        "Access-Control-Allow-Credentials": "true",
        "Access-Control-Expose-Headers": "Link",
        ...(older ? {} : { Link: `</api/v1/notifications?before=${before}>; rel="next"` }),
      },
      json: { data: older ? [{
        kind: "workspace_invitation", notification_id: "fixture", invitation_id: "fixture",
        workspace_id: "workspace", read_at: null, created_date: new Date().toISOString(),
        title: "You’re invited to the International Product Operations and Customer Research Workspace",
      }] : [] },
    });
  });

  await page.goto("/notifications");
  await expect(page.getByText("Unable to load notifications.")).toBeVisible();
  await page.getByRole("button", { name: "Try again" }).press("Enter");
  await expect(page.getByText("No notifications on this page.")).toBeVisible();
  await page.getByRole("link", { name: "Older notifications" }).press("Enter");
  await expect(page).toHaveURL(new RegExp(`before=${before}`));
  await expect(page.getByText(/International Product Operations/)).toBeVisible();
  await expect(page.getByRole("link", { name: "Older notifications" })).toHaveCount(0);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
  await page.getByRole("link", { name: "Newest notifications" }).click();
  await expect(page).toHaveURL(/\/notifications$/);
});

test("an existing account sees one invitation notice and can mark it read", async ({ page, browser }) => {
  const suffix = randomUUID();
  const email = `invitee-${suffix}@example.test`;
  const inviteeContext = await browser.newContext();
  try {
    const invitee = await inviteeContext.newPage();
    await signUp(invitee, "Inbox Invitee", email);
    await signUp(page, "Inbox Owner", `owner-${suffix}@example.test`);
    await page.getByText("Inbox Owner's Workspace", { exact: true }).click();
    await expect(page).toHaveURL(/\/workspaces\/[^/]+$/);
    const workspaceUrl = page.url();
    await page.goto(`${workspaceUrl}/members`);
    await page.getByRole("button", { name: "Invite a member" }).click();
    await page.getByLabel("First name").fill("Inbox");
    await page.getByLabel("Last name").fill("Invitee");
    await page.getByLabel("Email").fill(email);
    const created = page.waitForResponse((response) =>
      response.request().method() === "POST" && response.url().endsWith("/invitations"));
    await page.getByRole("button", { name: "Invite", exact: true }).click();
    const response = await created;
    expect(response.status()).toBe(201);
    const { link } = (await response.json()).data as { link: string };

    await invitee.goto("/notifications");
    const notice = invitee.getByText("You're invited to Inbox Owner's Workspace", { exact: true });
    await expect(notice).toHaveCount(1);
    await expect(invitee.getByText("Unread", { exact: true })).toBeVisible();
    await invitee.getByRole("button", { name: "Mark read" }).click();
    await expect(invitee.getByRole("button", { name: "Mark read" })).toHaveCount(0);
    await invitee.reload();
    await expect(notice).toBeVisible();
    await expect(invitee.getByText("Unread", { exact: true })).toHaveCount(0);

    await invitee.route(/\/api\/v1\/invitations\/[^/?]+$/, (route) => route.abort("failed"), { times: 1 });
    await invitee.goto(link);
    await expect(invitee.getByText("Unable to check this invitation. Try again.")).toBeVisible();
    await invitee.getByRole("button", { name: "Try again" }).press("Enter");
    await invitee.getByRole("button", { name: "Accept invitation" }).click();
    await expect(invitee).toHaveURL(workspaceUrl);
    await invitee.goto("/notifications");
    await expect(invitee.getByText("You’re all caught up.")).toBeVisible();
  } finally {
    await inviteeContext.close();
  }
});

test("owner onboards, invites a member, and shares a live persisted project board", async ({ page, browser }) => {
  const suffix = randomUUID();
  await signUp(page, "Board Owner", `owner-${suffix}@example.test`);
  await page.getByText("Board Owner's Workspace", { exact: true }).click();
  await expect(page).toHaveURL(/\/workspaces\/[^/]+$/);
  const workspaceUrl = page.url();

  await page.goto(`${workspaceUrl}/members`);
  await page.getByRole("button", { name: "Invite a member" }).click();
  await page.getByLabel("First name").fill("Team");
  await page.getByLabel("Last name").fill("Member");
  await page.getByLabel("Email").fill(`member-${suffix}@example.test`);
  const invitePromise = page.waitForResponse((response) =>
    response.request().method() === "POST" && response.url().endsWith("/invitations"));
  await page.getByRole("button", { name: "Invite", exact: true }).click();
  const inviteResponse = await invitePromise;
  expect(inviteResponse.status()).toBe(201);
  const invitation = (await inviteResponse.json()).data as { link: string; temporary_password: string };

  await page.goto(`${workspaceUrl}/projects`);
  await page.getByRole("button", { name: "New project" }).click();
  await page.getByLabel("Project name").fill("Website launch");
  await page.getByLabel(/team name/i).fill("Engineering");
  await page.getByRole("button", { name: "Create project" }).click();
  await expect(page.getByRole("region", { name: "Project board" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "To Do" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "In Progress" })).toBeVisible();

  const memberContext = await browser.newContext();
  try {
    const member = await memberContext.newPage();
    await member.goto(invitation.link);
    await member.getByLabel("Temporary password").fill(invitation.temporary_password);
    await member.getByLabel("New password").fill("Test password 2026");
    await member.getByRole("button", { name: "Activate and join" }).click();
    await expect(member).toHaveURL(workspaceUrl);
    await member.goto(`${workspaceUrl}/members`);
    await expect(member.getByText("Board Owner", { exact: true })).toBeVisible();
    await expect(member.getByRole("button", { name: "Invite", exact: true })).toHaveCount(0);
    await member.goto(page.url());
    await expect(member.getByRole("region", { name: "Project board" })).toBeVisible();
    await expect(member.getByText("Synced", { exact: true })).toBeVisible();

    await page.getByRole("button", { name: "New task" }).click();
    await page.getByLabel("Title", { exact: true }).fill("Prepare release");
    const taskCreated = page.waitForResponse((response) =>
      response.request().method() === "POST" && response.url().endsWith("/tasks"));
    await page.getByRole("button", { name: "Create task" }).click();
    const { task_id: taskId } = (await (await taskCreated).json()).data as { task_id: string };
    await expect(member.getByRole("button", { name: /Prepare release/ })).toBeVisible();
    const taskCard = page.getByRole("button", { name: /Prepare release/ });
    const inProgress = page.getByRole("region", { name: "In Progress" }).getByRole("button", { name: /Prepare release/ });
    const toDo = page.getByRole("region", { name: "To Do" }).getByRole("button", { name: /Prepare release/ });
    await page.route("**/api/v1/tasks/*/move", (route) => route.fulfill({
      status: 409,
      headers: {
        "Access-Control-Allow-Origin": new URL(page.url()).origin,
        "Access-Control-Allow-Credentials": "true",
      },
      json: { error: { code: "conflict", message: "Stale fixture revision" } },
    }), { times: 1 });
    await taskCard.press("ArrowRight");
    await expect(page.getByRole("alert")).toContainText("The board changed elsewhere");
    await expect(toDo).toBeFocused();
    await taskCard.press("ArrowRight");
    await expect(inProgress).toBeFocused();
    await expect(member.getByRole("region", { name: "In Progress" }).getByRole("button", { name: /Prepare release/ })).toBeVisible();
    await page.reload();
    await expect(inProgress).toBeVisible();
    const search = page.getByRole("searchbox", { name: "Search project tasks" });
    await search.fill("another task");
    await expect(page.getByText("No tasks match these filters.")).toBeVisible();
    await search.fill("prepare");
    const boardFilters = [
      ["status", "In Progress"], ["team", "Engineering"], ["priority", "Medium"],
      ["assignee", "Unassigned"], ["due date", "No due date"],
    ];
    for (const [name, label] of boardFilters) {
      await chooseOption(page, page.getByLabel(`Filter by ${name}`), label);
    }
    await expect(inProgress).toBeVisible();
    await chooseOption(page, page.getByLabel("Filter by due date"), "Overdue");
    await expect(page.getByText("No tasks match these filters.")).toBeVisible();
    await page.reload();
    await expect(search).toHaveValue("prepare");
    await expect(page.getByLabel("Filter by due date")).toHaveText("Overdue");
    await expect(page.getByText("No tasks match these filters.")).toBeVisible();
    await page.getByRole("button", { name: "Clear filters" }).click();
    await expect(inProgress).toBeVisible();
    await page.getByRole("button", { name: /Prepare release/ }).click();
    await member.getByRole("button", { name: /Prepare release/ }).click();
    await page.getByLabel("Add a comment").fill("Ready for review");
    await page.getByRole("button", { name: "Post comment" }).click();
    await expect(member.getByText("Ready for review", { exact: true })).toBeVisible();

    const projectId = new URL(page.url()).pathname.split("/").at(-1);
    const [memberId, ownerToken] = await Promise.all([
      member.evaluate(() => sessionStorage.getItem("member_id")),
      page.evaluate(() => sessionStorage.getItem("access_token")),
    ]);
    const api = new URL(inviteResponse.url()).origin;
    const headers = { authorization: `Bearer ${ownerToken}` };
    const grant = await page.request.put(`${api}/api/v1/projects/${projectId}/members/${memberId}`, {
      headers, data: { role: "VIEWER" },
    });
    expect(grant.ok()).toBe(true);
    await expect(member.getByRole("button", { name: "Post comment" })).toHaveCount(0);
    await expect(member.getByText("Ready for review", { exact: true })).toBeVisible();

    const workspaceMembershipUrl = `${api}/api/v1${new URL(workspaceUrl).pathname}/members/${memberId}`;
    const workspacePromotion = await page.request.patch(workspaceMembershipUrl, { headers, data: { role_code: "ADMIN" } });
    expect(workspacePromotion.ok()).toBe(true);
    await expect(member.getByRole("button", { name: "Post comment" })).toBeVisible();
    await member.getByRole("dialog", { name: "Task details" }).getByRole("button", { name: "Close" }).click();
    await member.getByRole("button", { name: "Project settings" }).click();
    await expect(member.getByRole("dialog", { name: "Project settings" })).toBeVisible();
    const workspaceDemotion = await page.request.patch(workspaceMembershipUrl, { headers, data: { role_code: "EMPLOYEE" } });
    expect(workspaceDemotion.ok()).toBe(true);
    await expect(member.getByRole("dialog", { name: "Project settings" })).toHaveCount(0);
    await member.getByRole("button", { name: /Prepare release/ }).click();
    await expect(member.getByRole("button", { name: "Post comment" })).toHaveCount(0);
    await expect(member.getByText("Ready for review", { exact: true })).toBeVisible();

    const oldTaskUrl = new URL(member.url());
    oldTaskUrl.searchParams.set("task", taskId);
    const removal = await page.request.delete(workspaceMembershipUrl, { headers });
    expect(removal.ok()).toBe(true);
    await expect(member.getByText("Ready for review", { exact: true })).toHaveCount(0);
    await member.goto(oldTaskUrl.toString());
    await expect(member.getByRole("heading", { name: "Page unavailable" })).toBeVisible();

    const olderRow = { id: "000000000000000000000001", event_id: "older", type: "task.updated",
      occurred_at: new Date().toISOString(), resource: { kind: "task", label: "Earlier task", available: false } };
    const recentRows = Array.from({ length: 50 }, (_, index) => ({ ...olderRow,
      id: (index + 2).toString(16).padStart(24, "0"), event_id: String(index),
      resource: { ...olderRow.resource, label: `Recent task ${index}` },
    }));
    const olderRequested = Promise.withResolvers<void>();
    const finishEarlier = Promise.withResolvers<void>();
    await page.route("**/api/v1/projects/*/activity*", async (route) => {
      const earlier = new URL(route.request().url()).searchParams.has("before");
      if (earlier) {
        olderRequested.resolve();
        await finishEarlier.promise;
      }
      await route.fulfill({
        headers: { "Access-Control-Allow-Origin": new URL(page.url()).origin, "Access-Control-Allow-Credentials": "true" },
        json: { data: earlier ? [olderRow] : recentRows },
      });
    });
    await page.getByRole("dialog", { name: "Task details" }).getByRole("button", { name: "Close" }).click();
    await page.setViewportSize({ width: 320, height: 844 });
    await page.getByRole("tab", { name: "Activity" }).click();
    try {
      await page.getByRole("button", { name: "Earlier activity" }).click();
      await olderRequested.promise;
      await expect(page.getByText("Loading activity…")).toBeVisible();
      await expect(page.getByRole("button", { name: "Earlier activity" })).toHaveCount(0);
    } finally {
      finishEarlier.resolve();
    }
    await expect(page.getByText(/Earlier task/)).toHaveCount(1);
    await expect(page.getByRole("button", { name: "Earlier activity" })).toHaveCount(0);
    await page.getByRole("button", { name: "Newest activity" }).press("Enter");
    await expect(page.getByText(/Recent task 0$/)).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
  } finally {
    await memberContext.close();
  }
});
