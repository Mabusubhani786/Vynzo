import { defineConfig } from "@playwright/test";

const mongoUri = process.env.VYNZO_TEST_MONGODB_URI ?? "mongodb://127.0.0.1:37037/vynzo_browser?replicaSet=vynzo_test";
const backendUrl = "http://localhost:4400";
const frontendUrl = "http://localhost:5517";

export default defineConfig({
  testDir: "./tests/e2e",
  workers: 1,
  timeout: 60_000,
  use: {
    baseURL: frontendUrl,
    launchOptions: process.env.VYNZO_CHROME_PATH ? { executablePath: process.env.VYNZO_CHROME_PATH } : {},
  },
  webServer: [
    {
      cwd: "../backend",
      command: `"${process.execPath}" --import tsx scripts/database/seed.ts --roles-only && "${process.execPath}" --import tsx src/server.ts`,
      url: `${backendUrl}/api/v1/health`,
      env: {
        NODE_ENV: "test", MONGODB_URI: mongoUri, PORT: "4400", FRONTEND_ORIGIN: frontendUrl,
        JWT_SECRET: "test-only-vynzo-browser-secret", RATE_LIMIT_MAX: "1000",
        INVITATION_DELIVERY: "link", COOKIE_SECURE: "false", BCRYPT_SALT_ROUNDS: "4",
      },
    },
    {
      command: `"${process.execPath}" node_modules/vite/bin/vite.js --host localhost --port 5517 --strictPort`,
      url: frontendUrl,
      env: { VITE_API_URL: backendUrl },
    },
  ],
});
