import { buildApp } from "../src/app/build-app.ts";
import { createMemoryRepository } from "../src/modules/identity/memory.repository.ts";

/** Generates the contract from the live Zod-backed routes, without a database. */
export const getOpenApiSpec = async (): Promise<string> => {
  const { repository } = createMemoryRepository();
  const app = await buildApp({ repository, checkDb: () => true, registerDocs: false });
  const spec = app.swagger();
  await app.close();
  return `${JSON.stringify(spec, null, 2)}\n`;
};
