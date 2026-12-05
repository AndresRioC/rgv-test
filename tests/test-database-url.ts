import "dotenv/config";

/**
 * Tests use their own database so they never touch development data:
 * TEST_DATABASE_URL if set, otherwise DATABASE_URL with "_test" added to the
 * database name (rgv_test -> rgv_test_test).
 */
export function testDatabaseUrl(): string {
  if (process.env.TEST_DATABASE_URL) return process.env.TEST_DATABASE_URL;
  const url = new URL(process.env.DATABASE_URL!);
  if (!url.pathname.endsWith("_test")) url.pathname = `${url.pathname}_test`;
  return url.toString();
}
