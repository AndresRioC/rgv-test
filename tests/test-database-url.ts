import "dotenv/config";

/**
 * Tests use their own database so they never touch development data:
 * TEST_DATABASE_URL if set, otherwise DATABASE_URL with "_test" always added
 * to the database name (rgv_test -> rgv_test_test).
 *
 * Throws if that would point at the development database, because the tests
 * empty every table before each test.
 */
export function testDatabaseUrl(): string {
  const devUrl = new URL(process.env.DATABASE_URL!);
  let testUrl: URL;
  if (process.env.TEST_DATABASE_URL) {
    testUrl = new URL(process.env.TEST_DATABASE_URL);
  } else {
    testUrl = new URL(devUrl);
    testUrl.pathname = `${devUrl.pathname}_test`;
  }

  if (testUrl.host === devUrl.host && testUrl.pathname === devUrl.pathname) {
    throw new Error(
      `Refusing to run tests against the development database (${devUrl.pathname.slice(1)}).`,
    );
  }
  return testUrl.toString();
}

export function databaseName(url: string): string {
  return new URL(url).pathname.slice(1);
}
