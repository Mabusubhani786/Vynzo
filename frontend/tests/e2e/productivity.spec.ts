import { chooseOption } from "./choose-option";
import { randomUUID } from "node:crypto";
import { readFile } from "node:fs/promises";
import { expect, test } from "@playwright/test";

test("a manager persists subtasks, attachments, saved views and sprint work", async ({ page }) => {
  await page.goto("/sign-up");
  await page.getByLabel("Name", { exact: true }).fill("Planning Owner");
  await page.getByLabel("Email", { exact: true }).fill(`plan-${randomUUID()}@example.test`);
  await page.getByLabel("Password", { exact: true }).fill("Test password 2026");
  await page.getByRole("button", { name: "Sign up" }).click();
  await expect(page).toHaveURL(/\/workspaces\/?$/);
  await page.getByText("Planning Owner's Workspace", { exact: true }).click();
  await page.getByRole("link", { name: "Projects", exact: true }).click();
  await page.getByRole("button", { name: "New project" }).click();
  await page.getByLabel("Project name").fill("Release prep");
  await page.getByLabel("New team name").fill("Engineering");
  await page.getByRole("button", { name: "Create project" }).click();
  await expect(page.getByRole("region", { name: "Project board" })).toBeVisible();

  const today = new Date().toISOString().slice(0, 10);
  await page.getByRole("button", { name: "New task" }).click();
  await page.getByLabel("Title", { exact: true }).fill("Deploy release");
  await page.getByLabel("Due date", { exact: true }).fill(today);
  await page.getByRole("button", { name: "Create task" }).click();
  await page.getByRole("button", { name: /Deploy release/ }).click();
  const detail = page.getByRole("dialog", { name: "Task details" });
  await detail.getByRole("button", { name: "New subtask" }).click();
  await page.getByRole("dialog", { name: "New subtask" }).getByLabel("Subtask title").fill("Check deployment");
  await page.getByRole("dialog", { name: "New subtask" }).getByRole("button", { name: "Add subtask" }).click();
  await expect(detail.getByText("0 of 1 complete")).toBeVisible();
  await detail.getByRole("button", { name: "Check deployment" }).click();
  await detail.getByRole("button", { name: "New checklist item" }).click();
  await page.getByRole("dialog", { name: "New checklist item" }).getByLabel("New checklist item").fill("Verify health");
  await page.getByRole("dialog", { name: "New checklist item" }).getByRole("button", { name: "Add item" }).click();
  const checklist = detail.getByRole("checkbox", { name: "Verify health" });
  await checklist.click();
  await expect(checklist).toBeChecked();
  const bytes = Buffer.from("%PDF-1.7\n");
  await detail.getByRole("button", { name: "New attachment" }).click();
  await page.getByRole("dialog", { name: "New attachment" }).getByLabel("File (PDF, PNG, or JPEG up to 2 MB)", { exact: true }).setInputFiles({
    name: "Deployment.pdf", mimeType: "application/pdf", buffer: bytes,
  });
  await page.getByRole("dialog", { name: "New attachment" }).getByRole("button", { name: "Attach file" }).click();
  const [download] = await Promise.all([
    page.waitForEvent("download"),
    detail.getByRole("button", { name: "Download Deployment.pdf" }).click(),
  ]);
  expect(await readFile(await download.path())).toEqual(bytes);
  await detail.getByRole("button", { name: "Close" }).click();

  await page.getByRole("tab", { name: "Planning", exact: true }).click();
  await page.getByLabel("Search tasks").fill("Deploy release");
  await chooseOption(page, page.getByLabel("Team", { exact: true }), "Engineering");
  await chooseOption(page, page.getByLabel("Status", { exact: true }), "To Do");
  await chooseOption(page, page.getByLabel("Priority", { exact: true }), "Medium");
  await chooseOption(page, page.getByLabel("Assignee", { exact: true }), "Unassigned");
  await chooseOption(page, page.getByLabel("Due date", { exact: true }), "Unscheduled");
  await expect(page.getByText("No tasks match these filters.")).toBeVisible();
  await chooseOption(page, page.getByLabel("Due date", { exact: true }), "Scheduled");
  await expect(page.getByRole("tabpanel", { name: "Task list" }).getByRole("button", { name: "Deploy release" })).toBeVisible();
  await page.getByRole("button", { name: "New saved view" }).click();
  await page.getByLabel("View name").fill("Deployment tasks");
  await page.getByRole("button", { name: "Save view" }).click();
  await expect(page.getByText("View saved.")).toBeVisible();
  await page.reload();
  await page.getByRole("tab", { name: "Planning", exact: true }).click();
  await chooseOption(page, page.getByLabel("Saved view"), "Deployment tasks");
  await expect(page.getByLabel("Search tasks")).toHaveValue("Deploy release");
  await expect(page.getByLabel("Priority", { exact: true })).toHaveText("Medium");
  await expect(page.getByLabel("Assignee", { exact: true })).toHaveText("Unassigned");
  await expect(page.getByLabel("Due date", { exact: true })).toHaveText("Scheduled");
  await page.getByRole("tab", { name: "Calendar" }).click();
  await expect(page.getByRole("tabpanel", { name: "Calendar" }).getByRole("button", { name: "Deploy release" }).filter({ visible: true })).toBeVisible();
  await page.getByRole("button", { name: "Clear filters" }).click();
  await expect(page.getByLabel("Search tasks")).toHaveValue("");

  await page.getByRole("tab", { name: "Delivery plan" }).click();
  await page.getByRole("button", { name: "New sprint" }).click();
  await page.getByLabel("Sprint name").fill("Release sprint");
  await page.getByLabel("Start date").fill(today);
  await page.getByLabel("End date").fill(today);
  await page.getByRole("button", { name: "Create sprint" }).click();
  await chooseOption(page, page.getByLabel("Sprint for Check deployment"), "Release sprint");
  await expect(page.getByLabel("Sprint for Check deployment")).toHaveCount(0);
  await chooseOption(page, page.getByLabel("Sprint or backlog"), "Release sprint");
  await expect(page.getByRole("button", { name: "Check deployment", exact: true })).toBeVisible();

  await page.getByRole("tab", { name: "Workload" }).click();
  await chooseOption(page, page.getByLabel("Scope"), "Release sprint");
  await expect(page.getByRole("row", { name: /Engineering/ })).toContainText("0 / 1");
});
