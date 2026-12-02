import { describe, expect, it } from "vitest";
import { decodeAttachment, findMentionIds } from "./productivity.rules.ts";

describe("attachments", () => {
  it("checks the decoded file against the permitted extension and media type", () => {
    const data = Buffer.from("%PDF-1.7\n").toString("base64");
    expect(decodeAttachment({ name: "Notes.PDF", content_type: "application/pdf", data }).bytes)
      .toEqual(Buffer.from("%PDF-1.7\n"));
    expect(() => decodeAttachment({ name: "Notes.png", content_type: "image/png", data })).toThrow();
  });

  it("rejects path-like names and invalid base64", () => {
    expect(() => decodeAttachment({ name: "../Notes.pdf", content_type: "application/pdf", data: "JVBERi0=" })).toThrow();
    expect(() => decodeAttachment({ name: "Notes.pdf", content_type: "application/pdf", data: "JVBERi0=garbage" })).toThrow();
  });
});

describe("mentions", () => {
  it("deduplicates explicit mention tokens without treating email addresses as mentions", () => {
    expect(findMentionIds("Hello @[id-1], @[id-2] and @[id-1]. Email me@example.com or @[bad id]."))
      .toEqual(["id-1", "id-2"]);
  });
});
