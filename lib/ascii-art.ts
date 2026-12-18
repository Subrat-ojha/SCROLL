import rawPool from "./ascii-art-data.json";
import type { GeneratedFact } from "./ai";
import { getUsedWikiTitles, insertFacts } from "./feed";
import { shortHash, slugify } from "./utils";

type AsciiArtItem = {
  key: string;
  title: string;
  summary: string;
  detail: string;
  art: string;
  photoUrl: string;
};

const POOL = rawPool as AsciiArtItem[];
const ARCHIVE_URL = "https://rju6v.aiccloud.online/";

export async function generateAsciiArtFacts(
  limit = 4,
): Promise<GeneratedFact[]> {
  const total = Math.min(
    POOL.length,
    Math.max(0, Math.floor(Number(limit) || 0)),
  );
  if (!total) return [];

  const used = await getUsedWikiTitles();
  return POOL.filter((item) => !used.has(item.key))
    .slice(0, total)
    .map((item, index) => ({
      slug: `${slugify(item.title) || "ascii-art"}-${shortHash(item.key)}`,
      category: "ascii-art",
      title: item.title,
      summary: item.summary,
      detail: item.detail,
      example: item.art,
      sources: [
        {
          title: `Original photo · ${item.title}`,
          url: item.photoUrl,
          publisher: "heyy.subrat",
        },
        {
          title: "heyy.subrat · Instagram archive",
          url: ARCHIVE_URL,
          publisher: "heyy.subrat",
        },
      ],
      wikiTitle: item.key,
      createdAt: new Date(Date.now() - index * 45_000),
    }));
}

export async function topUpAsciiArtDaily(total = 4) {
  try {
    const facts = await generateAsciiArtFacts(total);
    const inserted = await insertFacts(facts);
    return {
      inserted: inserted.length,
      titles: inserted.map((fact) => fact.title),
      pool: POOL.length,
    };
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    console.error("ascii-art", message);
    return {
      inserted: 0,
      titles: [] as string[],
      pool: POOL.length,
      error: message,
    };
  }
}
