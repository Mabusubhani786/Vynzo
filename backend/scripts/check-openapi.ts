import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { getOpenApiSpec } from "./openapi-spec.ts";

process.env.JWT_SECRET ??= "openapi-generation-placeholder-secret-1234";

const main = async (): Promise<void> => {
  const target = resolve(process.cwd(), "../docs/openapi/openapi.json");
  const expected = await getOpenApiSpec();
  let committed: string;
  try {
    committed = readFileSync(target, "utf8");
  } catch {
    console.error(`Missing ${target}. Run npm run openapi:generate.`);
    process.exit(1);
    return;
  }
  if (committed !== expected) {
    console.error("OpenAPI specification is stale. Run npm run openapi:generate.");
    process.exit(1);
  }
  console.log("OpenAPI specification is current.");
};

main().catch((error: unknown) => {
  console.error("OpenAPI check failed:", error);
  process.exit(1);
});
