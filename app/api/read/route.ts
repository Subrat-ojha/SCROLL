import { NextResponse } from "next/server";
import { getDeviceId } from "@/lib/device";
import { markRead } from "@/lib/feed";
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as { ids?: unknown };
    const ids = Array.isArray(body.ids)
      ? body.ids.filter((id): id is string => typeof id === "string")
      : [];
    const marked = await markRead(getDeviceId(request), ids.slice(0, 24));
    return NextResponse.json({ marked });
  } catch (error) {
    console.error("read error", error);
    return NextResponse.json({ error: "Could not save progress" }, { status: 500 });
  }
}
