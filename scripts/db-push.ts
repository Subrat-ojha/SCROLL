import "dotenv/config";
import dotenv from "dotenv";
dotenv.config({ path: ".env.local" });

import { readFileSync } from "node:fs";
import { join } from "node:path";
import { directDb } from "../lib/db";

async function main() {
  const schema = readFileSync(join(process.cwd(), "db", "schema.sql"), "utf8");
  const statements = schema
    .split(/;\s*(?:\n|$)/)
    .map((statement) => statement.trim())
    .filter(Boolean);

  const sql = directDb();
  for (const statement of statements) {
    await sql.query(statement);
    console.log("·", statement.split("\n")[0].slice(0, 72));
  }
  console.log(`Schema applied (${statements.length} statements).`);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
