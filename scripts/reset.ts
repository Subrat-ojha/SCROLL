import "dotenv/config";
import dotenv from "dotenv";
dotenv.config({ path: ".env.local" });

import { directDb } from "../lib/db";

async function main() {
  const sql = directDb();
  await sql`truncate table facts cascade`;
  console.log("Facts, reads and bookmarks cleared.");
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
