import type { PrismaClient } from "@prisma/client";
import { expect, it, vi } from "vitest";
import { listCollections } from "./mongo-commands.ts";

it("lists collection names without a filter that Atlas may reject", async () => {
  const firstBatch = [{ name: "user", type: "collection" }, { name: "member", type: "collection" }];
  const $runCommandRaw = vi.fn<PrismaClient["$runCommandRaw"]>()
    .mockResolvedValue({ cursor: { firstBatch } });

  await expect(listCollections({ $runCommandRaw })).resolves.toEqual(firstBatch);
  expect($runCommandRaw).toHaveBeenCalledWith({
    listCollections: 1,
    nameOnly: true,
    cursor: { batchSize: 1000 },
  });
});
