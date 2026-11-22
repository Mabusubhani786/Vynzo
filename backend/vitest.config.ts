import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: {
    alias: {
      "@": fileURLToPath(new URL("./src", import.meta.url)),
    },
  },
  test: {
    environment: "node",
    include: ["src/**/*.test.ts"],
    restoreMocks: true,
    env: {
      NODE_ENV: "test",
      JWT_SECRET: "test-secret-that-is-long-enough-1234567890",
      BCRYPT_SALT_ROUNDS: "4",
      RATE_LIMIT_MAX: "1000",
      LOG_LEVEL: "silent",
    },
  },
});
