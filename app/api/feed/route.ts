import { NextResponse } from "next/server";
import { CATEGORY_BY_SLUG } from "@/lib/categories";
import { getDeviceId } from "@/lib/device";
import { getFeed } from "@/lib/feed";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const category = searchParams.get("category") ?? "";
    if (category && !CATEGORY_BY_SLUG.has(category)) {
      return NextResponse.json(
        { error: "Unknown category" },
        { status: 400 },
      );
    }
    const limitParam = Number(searchParams.get("limit") ?? 8);
    const page = await getFeed({
      deviceId: getDeviceId(request),
      category,
      cursor: searchParams.get("cursor"),
      limit: Number.isFinite(limitParam) ? limitParam : 8,
    });
    return NextResponse.json(page, {
      headers: { "Cache-Control": "no-store" },
    });
  } catch (error) {
    console.error("feed error", error);
    return NextResponse.json(
      { error: "Could not load the feed" },
      { status: 500 },
    );
  }
}
