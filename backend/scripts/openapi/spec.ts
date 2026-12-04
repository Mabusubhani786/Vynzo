import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { buildApp } from "../../src/app/build_app.ts";

process.env.JWT_SECRET ??= "openapi-generation-placeholder-secret-1234";

async function main() {
  const [mode, ...otherArguments] = process.argv.slice(2);
  if (otherArguments.length || (mode !== "check" && mode !== "generate")) {
    throw new Error("Use npm run openapi:check or npm run openapi:generate.");
  }

  const app = await buildApp({ checkDb: () => true, registerDocs: false });
  let spec: string;
  try {
    spec = `${JSON.stringify(app.swagger(), null, 2)}\n`;
  } finally {
    await app.close();
  }

  const target = resolve(process.cwd(), "../docs/openapi/openapi.json");
  if (mode === "generate") {
    mkdirSync(dirname(target), { recursive: true });
    writeFileSync(target, spec);
    console.log(`Wrote ${target}`);
    return;
  }

  let committed: string;
  try {
    committed = readFileSync(target, "utf8");
  } catch {
    console.error("OpenAPI specification is missing. Run npm run openapi:generate.");
    process.exitCode = 1;
    return;
  }
  if (committed !== spec) {
    console.error("OpenAPI specification is stale. Run npm run openapi:generate.");
    process.exitCode = 1;
    return;
  }
  console.log("OpenAPI specification is current.");
}

main().catch((error: unknown) => {
  console.error("OpenAPI script failed", { name: error instanceof Error ? error.name : "Unknown" });
  process.exitCode = 1;
});
