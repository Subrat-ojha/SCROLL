import { NextResponse } from "next/server";
import { db } from "@/lib/db";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const sql = db();
    const rows = await sql`
      select now() as time, (select count(*) from facts) as facts,
      (select count(*) from bookmarks) as bookmarks,
      (select count(*) from reads) as reads
    `;
    const row = (
      rows as Array<{
        time: string;
        facts: string | number;
        bookmarks: string | number;
        reads: string | number;
      }>
    )[0];
    return NextResponse.json({
      ok: true,
      database: "neon",
      ...row,
    });
  } catch (error) {
    console.error("health error", error);
    return NextResponse.json(
      { ok: false, error: "Database check failed" },
      { status: 500 },
    );
  }
}
