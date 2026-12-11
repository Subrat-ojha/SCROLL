import { neon } from "@neondatabase/serverless";

type Sql = ReturnType<typeof neon>;

let cached: Sql | null = null;

export function db(): Sql {
  const url = process.env.DATABASE_URL;
  if (!url) {
    throw new Error(
      "DATABASE_URL is not set. Run `neon env pull` or add it to .env.local.",
    );
  }
  if (!cached) cached = neon(url);
  return cached;
}

/** Direct (non-pooled) connection for schema work and scripts. */
export function directDb(): Sql {
  const url = process.env.DATABASE_URL_UNPOOLED ?? process.env.DATABASE_URL;
  if (!url) {
    throw new Error("DATABASE_URL is not set.");
  }
  return neon(url.replace("-pooler.", "."));
}
