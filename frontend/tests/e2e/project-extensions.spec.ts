import { chooseOption } from "./choose-option";
import { randomUUID } from "node:crypto"
import { expect, test } from "@playwright/test"

test.use({ viewport: { width: 1536, height: 1024 } })

test("a manager configures boards, roles, and project integrations", async ({
  page,
}, testInfo) => {
  await page.goto("/sign-up")
  await page.getByLabel("Name", { exact: true }).fill("Project Manager")
  await page
    .getByLabel("Email", { exact: true })
    .fill(`manager-${randomUUID()}@example.test`)
  await page.getByLabel("Password", { exact: true }).fill("Test password 2026")
  await page.getByRole("button", { name: "Sign up" }).click()
  await expect(page).toHaveURL(/\/workspaces\/?$/)
  await page.getByText("Project Manager's Workspace", { exact: true }).click()
  await expect(page).toHaveURL(/\/workspaces\/[^/]+$/)
  await page.getByRole("link", { name: "Projects", exact: true }).click()
  await page.getByRole("button", { name: "New project" }).click()
  await page.getByLabel("Project name").fill("Product launch")
  await page.getByLabel("New team name").fill("Product")
  await page.getByRole("button", { name: "Create project" }).click()
  await expect(
    page.getByRole("region", { name: "Project board" })
  ).toBeVisible()

  await page.getByRole("button", { name: "New board" }).click()
  await page.getByLabel("Board name").fill("Release QA")
  await page.getByRole("button", { name: "Save board" }).click()
  await expect(
    page.getByRole("combobox", { name: "Project board", exact: true })
  ).toHaveText("Release QA")

  await page.getByRole("button", { name: "New task" }).click()
  await page
    .getByLabel("Title", { exact: true })
    .fill("Verify release checklist")
  await page.getByRole("button", { name: "Create task" }).click()
  await page.getByRole("button", { name: /Verify release checklist/ }).click()
  const taskSheet = page.getByRole("dialog", { name: "Task details" })
  await chooseOption(page, taskSheet.getByLabel("Destination column"), "Review")
  let releaseMove = () => {}
  const moveResponseGate = new Promise<void>((resolve) => {
    releaseMove = resolve
  })
  await page.route("**/api/v1/tasks/*/move", async (route) => {
    if (route.request().method() !== "PATCH") {
      await route.continue()
      return
    }
    const response = await route.fetch()
    await moveResponseGate
    await route.fulfill({ response })
  })
  try {
    await taskSheet.getByRole("button", { name: "Move to column" }).click()
    await expect(
      taskSheet.getByRole("button", { name: "Move to column" })
    ).toBeDisabled()
    await taskSheet.getByRole("button", { name: "Close" }).click()
  } finally {
    releaseMove()
  }
  await expect(page.getByText("Moved Verify release checklist.")).toBeVisible()
  await expect(taskSheet).toBeHidden()
  const movedTask = page
    .getByRole("region", { name: "Review", exact: true })
    .getByRole("button", { name: /Verify release checklist/ })
  await expect(movedTask).toBeVisible()
  await page.reload()
  await expect(movedTask).toBeVisible()

  await page.getByRole("button", { name: "Project settings" }).click()
  const settings = page.getByRole("dialog", { name: "Project settings" })
  await settings.getByLabel("Role name").fill("Workflow editor")
  await settings.getByRole("checkbox", { name: "Manage board columns" }).check()
  await settings.getByRole("button", { name: "Save role" }).click()
  await expect(
    settings.getByLabel("Role to edit")
  ).toHaveText("Workflow editor")
  await settings.getByRole("button", { name: "Close" }).click()

  await page.getByRole("tab", { name: "Integrations" }).click()
  await page.getByRole("button", { name: "New API key" }).click()
  await page.getByLabel("Key name").fill("QA reader")
  await page.getByRole("button", { name: "Create key" }).click()
  await expect(
    page.getByText("Copy this value now. It will only be shown once.")
  ).toBeVisible()
  await page.getByRole("button", { name: "Dismiss" }).click()
  await expect(page.getByText("QA reader", { exact: true })).toBeVisible()
  await page.getByRole("button", { name: "Revoke key", exact: true }).click()
  await page
    .getByRole("alertdialog")
    .getByRole("button", { name: "Revoke key" })
    .click()
  await expect(page.getByText("No active API keys.")).toBeVisible()
  await page.getByRole("button", { name: "New recurring task" }).click()
  const recurrence = page.getByRole("dialog", { name: "New recurring task" })
  await expect(recurrence.getByLabel("Primary board column")).toHaveText("To Do")
  await recurrence.getByLabel("Task title").fill("Review release checklist")
  await recurrence.getByLabel("First occurrence").fill("2099-01-01T09:00")
  await recurrence.getByRole("button", { name: "Schedule task" }).click()
  await expect(page.getByText("Review release checklist", { exact: true })).toBeVisible()
  await page.getByRole("button", { name: "Stop recurrence" }).click()
  await page.getByRole("alertdialog").getByRole("button", { name: "Stop recurrence" }).click()
  await expect(page.getByText("No recurring tasks scheduled.")).toBeVisible()
  const [download] = await Promise.all([
    page.waitForEvent("download"),
    page.getByRole("button", { name: "Export project" }).click(),
  ])
  expect(download.suggestedFilename()).toBe("vynzo-project.json")

  await page.getByRole("tab", { name: "Board", exact: true }).click()
  await testInfo.attach("project-board", {
    body: await page.screenshot(),
    contentType: "image/png",
  })
  await page.setViewportSize({ width: 390, height: 844 })
  await expect(
    page.getByRole("region", { name: "Project board" })
  ).toBeVisible()
  const widths = await page.evaluate(() => ({
    viewport: document.documentElement.clientWidth,
    page: document.documentElement.scrollWidth,
  }))
  expect(widths.page).toBeLessThanOrEqual(widths.viewport)
  await testInfo.attach("project-board-mobile", {
    body: await page.screenshot(),
    contentType: "image/png",
  })
})
