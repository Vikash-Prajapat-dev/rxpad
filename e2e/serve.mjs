// Empties and seeds the test database, then serves the built app on it.
import { execSync, spawn } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { PrismaClient } from "@prisma/client";

const port = Number(process.argv[2] ?? 3015);

function testDatabaseUrl() {
  if (process.env.E2E_DATABASE_URL) return process.env.E2E_DATABASE_URL;
  // The database from Docker Compose on this PC, under another database name.
  const env = existsSync(".env") ? readFileSync(".env", "utf8") : "";
  const value = (name) => env.match(new RegExp(`^${name}=(.*)$`, "m"))?.[1].trim();
  const password = value("POSTGRES_PASSWORD");
  if (!password) throw new Error("Set E2E_DATABASE_URL, or POSTGRES_PASSWORD in .env");
  return `postgresql://rxpad:${password}@localhost:${value("DB_PORT") || 5441}/rxpad_e2e`;
}

const url = testDatabaseUrl();
// Everything in this database is deleted, so it has to be named as a test one.
if (!new URL(url).pathname.endsWith("_e2e")) {
  throw new Error("The test database name must end in _e2e. Nothing was changed.");
}
if (!existsSync(".next/BUILD_ID")) throw new Error("Build the app first: npm run build");

const env = {
  ...process.env,
  DATABASE_URL: url,
  AUTH_SECRET: "e2e-only-secret-not-used-anywhere-else",
  APP_URL: `http://localhost:${port}`,
  DEMO_MODE: "false",
  SEED_DEMO: "true",
  SEED_PASSWORD: "e2e-test-pass",
  RETENTION_DAYS: "365",
  REPO_URL: "",
  DEMO_URL: "",
};

// Creates the database too, if it is not there yet.
execSync("npx prisma migrate deploy", { env, stdio: "inherit" });

const prisma = new PrismaClient({ datasourceUrl: url });
await prisma.$executeRawUnsafe(
  "TRUNCATE audit_logs, prescription_items, prescriptions, templates, patients, interaction_hints, drugs, users, clinics CASCADE",
);
await prisma.$disconnect();

execSync("npx prisma db seed", { env, stdio: "inherit" });

const server = spawn(`npx next start -p ${port}`, { env, stdio: "inherit", shell: true });
server.on("exit", (code) => process.exit(code ?? 0));
