import type { Prisma, PrismaClient } from "@prisma/client";
import { z } from "zod";

const collectionsResult = z.object({
  cursor: z.object({
    firstBatch: z.array(z.object({ name: z.string(), type: z.string() })),
  }),
});

export async function listCollections(client: PrismaClient, filter: Prisma.InputJsonObject = {}) {
  const result = await client.$runCommandRaw({
    listCollections: 1,
    nameOnly: true,
    filter,
    cursor: { batchSize: 1000 },
  });
  const { cursor } = collectionsResult.parse(result);
  if (cursor.firstBatch.length === 1000) throw new Error("Collection list exceeded the setup tool limit");
  return cursor.firstBatch;
}

export async function countDocuments(client: PrismaClient, collection: string, query: Prisma.InputJsonObject = {}) {
  const result = await client.$runCommandRaw({ count: collection, query });
  return z.object({ n: z.number().int().nonnegative() }).parse(result).n;
}
