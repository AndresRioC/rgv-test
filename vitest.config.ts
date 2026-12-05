import path from "node:path";
import { defineConfig } from "vitest/config";
import { databaseName, testDatabaseUrl } from "./tests/test-database-url";

const testUrl = testDatabaseUrl();

export default defineConfig({
  resolve: { alias: { "@": path.resolve(__dirname) } },
  test: {
    environment: "node",
    include: ["tests/**/*.test.ts"],
    globalSetup: ["tests/global-setup.ts"],
    env: {
      DATABASE_URL: testUrl,
      // resetDatabase() checks it's connected to this database before emptying it.
      EXPECTED_TEST_DATABASE: databaseName(testUrl),
    },
    // One database, so test files run one after another.
    fileParallelism: false,
  },
});
