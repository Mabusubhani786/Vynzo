import { Prisma, PrismaClient } from "@prisma/client";
import { AppError } from "@/shared/errors/index.ts";

let client: PrismaClient | undefined;

export async function connectPrisma(databaseUri: string): Promise<void> {
  if (client) throw new Error("Prisma is already connected");
  const next = new PrismaClient({ datasourceUrl: databaseUri });
  await next.$connect();
  client = next;
}

export function getPrisma(): PrismaClient {
  if (!client) throw new Error("Prisma has not been connected");
  return client;
}

export async function disconnectPrisma(): Promise<void> {
  if (!client) return;
  await client.$disconnect();
  client = undefined;
}

export function isPrismaError(error: unknown, code: string): boolean {
  return error instanceof Prisma.PrismaClientKnownRequestError && error.code === code;
}

export async function prismaTransaction<T>(work: (tx: Prisma.TransactionClient) => Promise<T>): Promise<T> {
  for (let attempt = 1; ; attempt++) {
    try {
      return await getPrisma().$transaction(work);
    } catch (error) {
      if (attempt >= 4 || !isPrismaError(error, "P2034")) throw error;
      await new Promise<void>((resolve) => setTimeout(resolve, attempt * 10));
    }
  }
}

export async function prismaRecord<T>(operation: PromiseLike<T>, message: string): Promise<T> {
  try {
    return await operation;
  } catch (error) {
    if (isPrismaError(error, "P2025")) {
      throw new AppError(404, "not_found", message);
    }
    throw error;
  }
}
