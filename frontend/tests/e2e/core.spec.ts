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

test("owner onboards, invites a member, and shares a live persisted project board", async ({ page, browser }) => {
  const suffix = randomUUID();
  await signUp(page, "Board Owner", `owner-${suffix}@example.test`);
  await page.getByText("Board Owner's Workspace", { exact: true }).click();
  await expect(page).toHaveURL(/\/workspaces\/[^/]+$/);
  const workspaceUrl = page.url();

  await page.goto(`${workspaceUrl}/members`);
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
    await page.getByRole("button", { name: "Create task" }).click();
    await expect(member.getByRole("button", { name: /Prepare release/ })).toBeVisible();
    await page.reload();
    await expect(page.getByRole("button", { name: /Prepare release/ })).toBeVisible();
  } finally {
    await memberContext.close();
  }
});
