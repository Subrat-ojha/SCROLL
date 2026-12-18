import { CATEGORIES, CATEGORY_BY_SLUG } from "./categories";
import { generateFacts } from "./ai";
import { topUpAsciiArtDaily } from "./ascii-art";
import { discoverTopics } from "./discovery";
import { db } from "./db";
import { getCategoryCounts, getUsedWikiTitles, insertFacts } from "./feed";
import { topUpOdiaDaily } from "./odia";
import { WIKI_TOPICS } from "./topics";
import { topUpYCombinatorDaily } from "./ycombinator";

export type TopUpResult = {
  category: string;
  before: number;
  inserted: number;
  after: number;
  topics: string[];
  error?: string;
};

export async function topUpCategory(options: {
  category: string;
  target?: number;
  add?: number;
  batchSize?: number;
}): Promise<TopUpResult> {
  const category = CATEGORY_BY_SLUG.get(options.category);
  if (!category) throw new Error(`Unknown category: ${options.category}`);

  const counts = await getCategoryCounts();
  const before = counts[options.category] ?? 0;
  const wanted =
    options.target !== undefined
      ? Math.max(0, options.target - before)
      : Math.max(0, options.add ?? 0);
  const result: TopUpResult = {
    category: category.slug,
    before,
    inserted: 0,
    after: before,
    topics: [],
  };
  if (wanted === 0) return result;

  // The Y Combinator field is a live news feed, not a research topic pile.
  if (category.slug === "ycombinator") {
    const outcome = await topUpYCombinatorDaily(wanted);
    result.inserted = outcome.inserted;
    result.after += outcome.inserted;
    result.topics = outcome.titles;
    if (outcome.error) result.error = outcome.error;
    return result;
  }

  // ASCII Art is a fixed pool of photos converted to text art.
  if (category.slug === "ascii-art") {
    const outcome = await topUpAsciiArtDaily(wanted);
    result.inserted = outcome.inserted;
    result.after += outcome.inserted;
    result.topics = outcome.titles;
    if (outcome.error) result.error = outcome.error;
    return result;
  }

  // Odia files short shayari from public Odia feeds and shayari pages.
  if (category.slug === "odia") {
    const outcome = await topUpOdiaDaily(wanted);
    result.inserted = outcome.inserted;
    result.after += outcome.inserted;
    result.topics = outcome.titles;
    if (outcome.error) result.error = outcome.error;
    return result;
  }

  const used = await getUsedWikiTitles();
  const excluded = new Set([...used].map((title) => title.toLowerCase()));
  const curated = WIKI_TOPICS.filter(
    (topic) =>
      topic.category === category.slug && !excluded.has(topic.title.toLowerCase()),
  ).map((topic) => topic.title);

  const batchSize = options.batchSize ?? 10;
  let failures = 0;

  while (result.inserted < wanted && failures < 2) {
    const remaining = wanted - result.inserted;
    const batch = Math.min(batchSize, Math.max(1, remaining));
    const topics: string[] = [];

    for (const title of curated) {
      if (topics.length >= batch) break;
      if (excluded.has(title.toLowerCase())) continue;
      topics.push(title);
      excluded.add(title.toLowerCase());
    }

    if (topics.length < batch) {
      try {
        const discovered = await discoverTopics({
          category: category.slug,
          count: batch - topics.length,
          exclude: excluded,
        });
        topics.push(...discovered);
      } catch (error) {
        result.error = error instanceof Error ? error.message : String(error);
      }
    }

    if (!topics.length) {
      failures++;
      continue;
    }

    try {
      const facts = await generateFacts({
        category: category.slug,
        topics,
        count: topics.length,
      });
      const inserted = await insertFacts(facts);
      result.inserted += inserted.length;
      result.after += inserted.length;
      result.topics.push(...inserted.map((fact) => fact.title));
      failures = 0;
      console.log(
        `  · ${category.name}: +${inserted.length} (${result.after} total)`,
      );
    } catch (error) {
      failures++;
      result.error = error instanceof Error ? error.message : String(error);
      console.error(`  ! ${category.name}: ${result.error}`);
      await new Promise((resolve) => setTimeout(resolve, 1500));
    }
  }

  return result;
}

export async function topUpAll(options: {
  target?: number;
  add?: number;
  batchSize?: number;
}) {
  const results: TopUpResult[] = [];
  for (const category of CATEGORIES) {
    results.push(
      await topUpCategory({
        category: category.slug,
        target: options.target,
        add: options.add,
        batchSize: options.batchSize,
      }),
    );
  }
  return results;
}

export async function getReadCounts(days = 7) {
  const sql = db();
  const rows = (await sql`
    select f.category, count(*)::int as reads
    from reads r
    join facts f on f.id = r.fact_id
    where r.read_at > now() - (${days} || ' days')::interval
    group by f.category
    order by reads desc
  `) as Array<{ category: string; reads: number }>;
  return rows;
}
