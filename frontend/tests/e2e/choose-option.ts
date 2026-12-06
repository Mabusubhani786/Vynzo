import type { Locator, Page } from "@playwright/test";

export async function chooseOption(page: Page, field: Locator, label: string) {
  await field.click();
  await page.getByRole("option", { name: label, exact: true }).click();
}
