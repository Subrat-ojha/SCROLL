import { NextResponse } from "next/server";
import { CATEGORIES } from "@/lib/categories";
import { topUpCategory } from "@/lib/topup";
import { topUpDeveloperDaily } from "@/lib/developer";
import { topUpOdiaDaily } from "@/lib/odia";
import { topUpYCombinatorDaily } from "@/lib/ycombinator";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";
export const maxDuration = 300;

let running = false;

type Mode = "ai" | "developer" | "odia" | "ycombinator" | "quota" | "all";

function clamp(value: number, min: number, max: number) {
  return Math.min(max, Math.max(min, value));
}

function authorized(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret) return false;
  return request.headers.get("authorization") === `Bearer ${secret}`;
}

function modeOf(request: Request): Mode {
  const mode = new URL(request.url).searchParams.get("mode");
  if (
    mode === "ai" ||
    mode === "developer" ||
    mode === "odia" ||
    mode === "ycombinator" ||
    mode === "quota"
  ) {
    return mode;
  }
  return "all";
}

function config() {
  return {
    ai: clamp(Number(process.env.AI_DAILY_NEW ?? 20), 0, 40),
    developer: clamp(Number(process.env.DEVELOPER_DAILY_NEW ?? 10), 0, 20),
    odia: clamp(Number(process.env.ODIA_DAILY_NEW ?? 10), 0, 10),
    ycombinator: clamp(
      Number(process.env.YCOMBINATOR_DAILY_NEW ?? 20),
      0,
      20,
    ),
    philosophy: clamp(Number(process.env.PHILOSOPHY_DAILY_NEW ?? 10), 0, 20),
    other: clamp(Number(process.env.OTHER_DAILY_NEW ?? 3), 0, 10),
  };
}

function quotaCategories(philosophy: number, other: number) {
  return CATEGORIES.filter(
    (category) =>
      category.slug !== "ai" &&
      category.slug !== "ascii-art" &&
      category.slug !== "developer" &&
      category.slug !== "odia" &&
      category.slug !== "ycombinator",
  ).map((category) => ({
    category: category.slug,
    count: category.slug === "philosophy" ? philosophy : other,
  }));
}

async function run(mode: Mode, dry = false) {
  if (running && !dry) {
    return NextResponse.json(
      { ok: false, error: "A research job is already running" },
      { status: 409 },
    );
  }
  const limits = config();

  if (dry) {
    return NextResponse.json({
      ok: true,
      dry: true,
      mode,
      aiPerDay: limits.ai,
      developerPerDay: limits.developer,
      odiaPerDay: limits.odia,
      ycombinatorPerDay: limits.ycombinator,
      philosophyPerDay: limits.philosophy,
      otherPerDay: limits.other,
      quotas: quotaCategories(limits.philosophy, limits.other),
    });
  }

  running = true;
  try {
    const results: Array<Record<string, unknown>> = [];

    if ((mode === "ai" || mode === "all") && limits.ai > 0) {
      results.push({
        kind: "ai",
        ...(await topUpCategory({
          category: "ai",
          add: limits.ai,
          batchSize: 10,
        })),
      });
    }

    if ((mode === "developer" || mode === "all") && limits.developer > 0) {
      results.push({
        kind: "developer",
        ...(await topUpDeveloperDaily(limits.developer)),
      });
    }

    if ((mode === "odia" || mode === "all") && limits.odia > 0) {
      results.push({
        kind: "odia",
        ...(await topUpOdiaDaily(limits.odia)),
      });
    }

    if ((mode === "ycombinator" || mode === "all") && limits.ycombinator > 0) {
      results.push({
        kind: "ycombinator",
        ...(await topUpYCombinatorDaily(limits.ycombinator)),
      });
    }

    if (mode === "quota" || mode === "all") {
      for (const item of quotaCategories(limits.philosophy, limits.other)) {
        if (item.count <= 0) continue;
        results.push({
          kind: "field",
          ...(await topUpCategory({
            category: item.category,
            add: item.count,
            batchSize: 10,
          })),
        });
      }
    }

    return NextResponse.json({
      ok: true,
      mode,
      limits,
      results,
    });
  } finally {
    running = false;
  }
}

export async function GET(request: Request) {
  if (!authorized(request)) {
    return NextResponse.json({ ok: false, error: "Unauthorized" }, { status: 401 });
  }
  return run(modeOf(request), new URL(request.url).searchParams.get("dry") === "1");
}

export async function POST(request: Request) {
  if (!authorized(request)) {
    return NextResponse.json({ ok: false, error: "Unauthorized" }, { status: 401 });
  }
  return run(modeOf(request), new URL(request.url).searchParams.get("dry") === "1");
}
