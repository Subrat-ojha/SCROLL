import { NextResponse } from "next/server";
import { getDeviceId } from "@/lib/device";
import { getBookmarks, setBookmark } from "@/lib/feed";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try {
    const facts = await getBookmarks(getDeviceId(request));
    return NextResponse.json(
      { facts },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    console.error("bookmarks error", error);
    return NextResponse.json(
      { error: "Could not load saved facts" },
      { status: 500 },
    );
  }
}

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as {
      factId?: unknown;
      bookmarked?: unknown;
    };
    if (typeof body.factId !== "string" || typeof body.bookmarked !== "boolean") {
      return NextResponse.json({ error: "Invalid request" }, { status: 400 });
    }
    const bookmarked = await setBookmark(
      getDeviceId(request),
      body.factId,
      body.bookmarked,
    );
    return NextResponse.json({ bookmarked });
  } catch (error) {
    console.error("bookmark error", error);
    return NextResponse.json(
      { error: "Could not update saved facts" },
      { status: 500 },
    );
  }
}
