import { NextResponse } from "next/server";
import { CATEGORIES, CATEGORY_BY_SLUG } from "@/lib/categories";
import { getDeviceId } from "@/lib/device";
import { generateFacts } from "@/lib/ai";
import { generateAsciiArtFacts } from "@/lib/ascii-art";
import { getUsedWikiTitles, insertFacts } from "@/lib/feed";
import { WIKI_TOPICS } from "@/lib/topics";
import { generateOdiaFacts } from "@/lib/odia";
import { generateYCombinatorFacts } from "@/lib/ycombinator";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

const recent = new Map<string, number>();
const globalRecent: number[] = [];

export async function POST(request: Request) {
  const deviceId = getDeviceId(request);
  const now = Date.now();
  const last = recent.get(deviceId) ?? 0;
  if (now - last < 60_000) {
    return NextResponse.json(
      { error: "Give the researcher a minute between requests." },
      { status: 429 },
    );
  }

  while (globalRecent.length && now - globalRecent[0] > 60 * 60_000) {
    globalRecent.shift();
  }
  if (globalRecent.length >= 8) {
    return NextResponse.json(
      { error: "The researcher has hit today's limit. Try again later." },
      { status: 429 },
    );
  }

  try {
    const body = (await request.json().catch(() => ({}))) as {
      category?: unknown;
    };
    const requested =
      typeof body.category === "string" ? body.category : undefined;
    if (requested && !CATEGORY_BY_SLUG.has(requested)) {
      return NextResponse.json({ error: "Unknown category" }, { status: 400 });
    }

    if (requested === "ascii-art") {
      recent.set(deviceId, now);
      globalRecent.push(now);
      const facts = await generateAsciiArtFacts(4);
      if (!facts.length) {
        return NextResponse.json(
          {
            error:
              "Every photograph in the ASCII archive has already been typed out. More coming soon.",
          },
          { status: 409 },
        );
      }
      const inserted = await insertFacts(facts);
      return NextResponse.json({
        category: "ascii-art",
        facts: inserted.map((fact) => ({ ...fact, bookmarked: false })),
      });
    }

    if (requested === "odia") {
      recent.set(deviceId, now);
      globalRecent.push(now);
      const facts = await generateOdiaFacts(4);
      if (!facts.length) {
        return NextResponse.json(
          {
            error:
              "The Odia desk has filed everything it can find today. Come back tomorrow.",
          },
          { status: 409 },
        );
      }
      const inserted = await insertFacts(facts);
      return NextResponse.json({
        category: "odia",
        facts: inserted.map((fact) => ({ ...fact, bookmarked: false })),
      });
    }

    if (requested === "ycombinator") {
      recent.set(deviceId, now);
      globalRecent.push(now);
      const facts = await generateYCombinatorFacts(4);
      if (!facts.length) {
        return NextResponse.json(
          {
            error:
              "Today's Hacker News front page is already filed. Come back tomorrow.",
          },
          { status: 409 },
        );
      }
      const inserted = await insertFacts(facts);
      return NextResponse.json({
        category: "ycombinator",
        facts: inserted.map((fact) => ({ ...fact, bookmarked: false })),
      });
    }

    const used = await getUsedWikiTitles();
    const candidateCategories = requested
      ? CATEGORIES.filter((category) => category.slug === requested)
      : CATEGORIES.filter(
          (category) =>
            category.slug !== "ascii-art" &&
            category.slug !== "odia" &&
            category.slug !== "ycombinator",
        );

    let chosen: (typeof CATEGORIES)[number] | null = null;
    let chosenTopics: string[] = [];
    for (const category of candidateCategories) {
      const topics = WIKI_TOPICS.filter(
        (topic) =>
          topic.category === category.slug && !used.has(topic.title),
      ).map((topic) => topic.title);
      if (topics.length >= 2) {
        chosen = category;
        chosenTopics = topics;
        break;
      }
    }

    if (!chosen) {
      return NextResponse.json(
        {
          error:
            "The researcher has used every prepared topic in this drawer. Try another category.",
        },
        { status: 409 },
      );
    }

    recent.set(deviceId, now);
    globalRecent.push(now);
    const facts = await generateFacts({
      category: chosen.slug,
      topics: chosenTopics,
      count: 4,
    });
    const inserted = await insertFacts(facts);

    return NextResponse.json({
      category: chosen.slug,
      facts: inserted.map((fact) => ({ ...fact, bookmarked: false })),
    });
  } catch (error) {
    console.error("generate error", error);
    return NextResponse.json(
      { error: "The researcher could not finish this batch. Try again." },
      { status: 500 },
    );
  }
}
