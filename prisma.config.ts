import { defineConfig } from "prisma/config";

// Load .env for local CLI runs; on Vercel the platform injects env vars.
try {
  process.loadEnvFile();
} catch {
  // no .env file — fine
}

// Migrations need a direct (non-pooled) connection. Neon on Vercel exposes
// DATABASE_URL_UNPOOLED; plain Postgres just has DATABASE_URL.
const url =
  process.env.DATABASE_URL_UNPOOLED ||
  process.env.POSTGRES_URL_NON_POOLING ||
  process.env.DATABASE_URL ||
  process.env.POSTGRES_URL ||
  process.env.POSTGRES_PRISMA_URL;

if (!url) {
  throw new Error(
    "Missing database connection string. Set DATABASE_URL or a supported Vercel Postgres URL in the Vercel project environment variables.",
  );
}

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: { path: "prisma/migrations" },
  datasource: { url },
});
