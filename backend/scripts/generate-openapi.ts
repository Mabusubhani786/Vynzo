import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { getOpenApiSpec } from "./openapi-spec.ts";

process.env.JWT_SECRET ??= "openapi-generation-placeholder-secret-1234";

const main = async (): Promise<void> => {
  const target = resolve(process.cwd(), "../docs/openapi/openapi.json");
  mkdirSync(dirname(target), { recursive: true });
  writeFileSync(target, await getOpenApiSpec());
  console.log(`Wrote ${target}`);
};

main().catch((error: unknown) => {
  console.error("OpenAPI generation failed:", error);
  process.exit(1);
});
