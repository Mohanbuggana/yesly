import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: { alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) } },
  test: {
    environment: "node",
    fileParallelism: false, // DB tests share one database
    setupFiles: ["./tests/setup.ts"],
    env: {
      DATABASE_URL: process.env.TEST_DATABASE_URL ?? "postgresql://postgres:postgres@localhost:5432/yesly_test",
      ADMIN_PASSWORD: "test-password-123",
      APP_TIMEZONE: "America/Chicago",
      CRON_SECRET: "test-cron-secret",
    },
  },
});
