import { buildApp } from "../src/app/build-app.ts";

/** Generates the contract from the live Zod-backed routes, without a database. */
export const getOpenApiSpec = async (): Promise<string> => {
  const app = await buildApp({ checkDb: () => true, registerDocs: false });
  const spec = app.swagger();
  await app.close();
  return `${JSON.stringify(spec, null, 2)}\n`;
};
