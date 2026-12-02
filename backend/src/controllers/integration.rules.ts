import { createHash } from "node:crypto";
import { AppError } from "@/shared/errors/index.ts";

export const webhookOrigins = (configured: string) => configured.split(",").map((origin) => origin.trim()).filter(Boolean);

export function validateWebhookUrl(input: string, configured: string): string {
  const url = new URL(input);
  if (url.protocol !== "https:" || url.username || url.password || url.hash || !webhookOrigins(configured).includes(url.origin)) {
    throw new AppError(422, "validation_error", "Select a configured HTTPS webhook origin");
  }
  return url.href;
}

export function recurrenceTaskId(recurrenceId: string, occurrence: Date): string {
  return createHash("sha256").update(recurrenceId).update(occurrence.toISOString()).digest("hex").slice(0, 32);
}
