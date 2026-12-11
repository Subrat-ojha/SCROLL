import * as cheerio from "cheerio";
import type { GeneratedFact } from "./ai";
import { db } from "./db";
import { getUsedWikiTitles, insertFacts } from "./feed";
import { shortHash, slugify } from "./utils";

const API = "https://hacker-news.firebaseio.com/v0";
const HN_HOME = "https://news.ycombinator.com";
const DAILY_LIMIT = 20;
const SCAN_LIMIT = 80;
const FETCH_CONCURRENCY = 8;
const PAGE_TIMEOUT_MS = 8_000;
const UA =
  "Mozilla/5.0 (compatible; ScrollFacts/1.0; +https://news.ycombinator.com)";

type HnItem = {
  id?: number;
  type?: string;
  by?: string;
  title?: string;
  url?: string;
  text?: string;
  score?: number;
  descendants?: number;
  deleted?: boolean;
  dead?: boolean;
};

type Story = {
  id: number;
  rank: number;
  title: string;
  url: string | null;
  text: string | null;
  by: string;
  score: number;
  comments: number;
  host: string | null;
  key: string;
};

type PageMeta = {
  description: string;
};

function htmlToText(value: string) {
  try {
    return cheerio.load(value).text();
  } catch {
    return value.replace(/<[^>]+>/g, " ");
  }
}

function cleanText(
  value: unknown,
  max: number,
  min = 15,
  html = false,
): string | null {
  if (typeof value !== "string") return null;
  const text = (html ? htmlToText(value) : value)
    .replace(/\s+/g, " ")
    .trim();
  if (text.length < min) return null;
  if (text.length <= max) return text;
  const slice = text.slice(0, max);
  const sentence = Math.max(
    slice.lastIndexOf(". "),
    slice.lastIndexOf("! "),
    slice.lastIndexOf("? "),
  );
  if (sentence > max * 0.55) return slice.slice(0, sentence + 1).trim();
  const space = slice.lastIndexOf(" ");
  return `${slice.slice(0, space > 40 ? space : max).trim()}…`;
}

function isFetchableUrl(value: string) {
  try {
    const url = new URL(value);
    if (url.protocol !== "http:" && url.protocol !== "https:") return false;
    const host = url.hostname.toLowerCase().replace(/^\[|\]$/g, "");
    return !(
      host === "localhost" ||
      host === "0.0.0.0" ||
      host === "::1" ||
      host.endsWith(".local") ||
      host.endsWith(".internal") ||
      host.endsWith(".localhost") ||
      host.startsWith("127.") ||
      host.startsWith("10.") ||
      host.startsWith("192.168.") ||
      host.startsWith("169.254.") ||
      /^172\.(1[6-9]|2\d|3[01])\./.test(host) ||
      /^f[cd][0-9a-f]{2}:/i.test(host) ||
      /^fe[89ab][0-9a-f]:/i.test(host)
    );
  } catch {
    return false;
  }
}

async function mapLimit<T, R>(
  items: T[],
  limit: number,
  mapper: (item: T, index: number) => Promise<R>,
): Promise<R[]> {
  const results = new Array<R>(items.length);
  let next = 0;
  const workers = Array.from(
    { length: Math.min(limit, items.length) },
    async () => {
      while (next < items.length) {
        const index = next++;
        results[index] = await mapper(items[index], index);
      }
    },
  );
  await Promise.all(workers);
  return results;
}

async function fetchStory(candidate: {
  id: number;
  rank: number;
}): Promise<Story | null> {
  try {
    const response = await fetch(`${API}/item/${candidate.id}.json`, {
      headers: { Accept: "application/json", "User-Agent": UA },
      signal: AbortSignal.timeout(12_000),
    });
    if (!response.ok) return null;
    const item = (await response.json()) as HnItem | null;
    if (!item || item.deleted || item.dead) return null;
    if (item.type !== "story" || !item.title || !item.by) return null;

    const title = cleanText(item.title, 180, 5);
    if (!title) return null;

    const url =
      typeof item.url === "string" && isFetchableUrl(item.url)
        ? item.url
        : null;
    let host: string | null = null;
    if (url) {
      try {
        host = new URL(url).hostname.replace(/^www\./, "");
      } catch {
        host = null;
      }
    }

    const id = item.id ?? candidate.id;
    return {
      id,
      rank: candidate.rank,
      title,
      url,
      text: typeof item.text === "string" ? item.text : null,
      by: item.by,
      score: Number(item.score ?? 0),
      comments: Number(item.descendants ?? 0),
      host,
      key: `hn:${id}`,
    };
  } catch {
    return null;
  }
}

async function fetchStories(
  wanted: number,
  used: Set<string>,
): Promise<Story[]> {
  const response = await fetch(`${API}/topstories.json`, {
    headers: { Accept: "application/json", "User-Agent": UA },
    signal: AbortSignal.timeout(12_000),
  });
  if (!response.ok) {
    throw new Error(`Hacker News request failed (${response.status})`);
  }
  const data = (await response.json()) as unknown;
  if (!Array.isArray(data)) throw new Error("Hacker News returned no stories");

  const ranked = data
    .slice(0, SCAN_LIMIT)
    .map((value, rank) => ({ id: Number(value), rank }))
    .filter(({ id }) => Number.isInteger(id) && id > 0);
  const fresh = ranked.filter(({ id }) => !used.has(`hn:${id}`));
  if (!fresh.length) return [];

  const candidates = fresh.slice(0, Math.min(fresh.length, wanted + 8));
  const stories = (
    await mapLimit(candidates, FETCH_CONCURRENCY, fetchStory)
  ).filter((story): story is Story => Boolean(story));

  const seen = new Set<string>();
  return stories
    .filter((story) => {
      if (seen.has(story.key)) return false;
      seen.add(story.key);
      return true;
    })
    .slice(0, wanted);
}

async function readLimited(response: Response, limit: number) {
  if (!response.body) return (await response.text()).slice(0, limit);
  const reader = response.body.getReader();
  const chunks: Uint8Array[] = [];
  let size = 0;
  while (size < limit) {
    const { done, value } = await reader.read();
    if (done) break;
    if (!value?.length) continue;
    const chunk =
      value.length > limit - size ? value.slice(0, limit - size) : value;
    chunks.push(chunk);
    size += chunk.length;
  }
  await reader.cancel().catch(() => undefined);
  const merged = new Uint8Array(size);
  let offset = 0;
  for (const chunk of chunks) {
    merged.set(chunk, offset);
    offset += chunk.length;
  }
  return new TextDecoder().decode(merged);
}

async function fetchHtml(rawUrl: string): Promise<string | null> {
  const deadline = AbortSignal.timeout(PAGE_TIMEOUT_MS);
  let url = rawUrl;
  for (let hop = 0; hop < 4; hop++) {
    if (!isFetchableUrl(url)) return null;
    const response = await fetch(url, {
      redirect: "manual",
      headers: {
        Accept: "text/html,application/xhtml+xml",
        "User-Agent": UA,
      },
      signal: deadline,
    });
    if (response.status >= 300 && response.status < 400) {
      const location = response.headers.get("location");
      if (!location) return null;
      url = new URL(location, url).toString();
      continue;
    }
    if (!response.ok) return null;
    const type = response.headers.get("content-type") ?? "";
    if (!type.includes("text/html")) return null;
    return readLimited(response, 300_000);
  }
  return null;
}

async function fetchPageMeta(rawUrl: string): Promise<PageMeta | null> {
  if (!isFetchableUrl(rawUrl)) return null;
  try {
    const html = await fetchHtml(rawUrl);
    if (!html) return null;
    const $ = cheerio.load(html);
    const description =
      cleanText($('meta[property="og:description"]').attr("content"), 500, 25) ??
      cleanText($('meta[name="description"]').attr("content"), 500, 25) ??
      cleanText($('meta[name="twitter:description"]').attr("content"), 500, 25) ??
      cleanText($('meta[property="twitter:description"]').attr("content"), 500, 25) ??
      cleanText($("article p").first().text(), 500, 40) ??
      cleanText($("main p").first().text(), 500, 40);
    if (!description) return null;
    return { description };
  } catch {
    return null;
  }
}

async function getTodayCount() {
  const sql = db();
  const rows = (await sql`
    select count(*)::int as count
    from facts
    where category = 'ycombinator'
      and created_at >= date_trunc('day', now())
  `) as Array<{ count: number }>;
  return Number(rows[0]?.count ?? 0);
}

function buildCard(
  story: Story,
  meta: PageMeta | null,
  order: number,
): GeneratedFact {
  const description = meta?.description ?? null;
  const selfText = story.url
    ? null
    : cleanText(story.text, 1400, 40, true);
  const usefulText =
    selfText && !/^https?:\/\/\S+$/i.test(selfText) ? selfText : null;

  const points = story.score.toLocaleString("en-US");
  const comments = story.comments.toLocaleString("en-US");
  const stats = `Ranked #${story.rank + 1} on Hacker News with ${points} points and ${comments} comments. Submitted by ${story.by}${
    story.host ? ` · ${story.host}` : ""
  }.`;

  let summary: string;
  let detail: string;

  if (description) {
    summary = cleanText(description, 300, 40) ?? description;
    detail = stats;
  } else if (usefulText) {
    summary = cleanText(usefulText, 300, 40) ?? usefulText.slice(0, 300);
    const usedLength = summary.replace(/…$/, "").length;
    const rest =
      usefulText.length > usedLength + 40
        ? usefulText.slice(usedLength).trim()
        : "";
    detail = rest
      ? `${cleanText(rest, 500, 40) ?? rest.slice(0, 500)} ${stats}`
      : stats;
  } else {
    summary = `A Hacker News story from ${
      story.host ?? "the community"
    } drawing ${points} points and ${comments} comments.`;
    detail = stats;
  }

  const sources: Array<{ title: string; url: string; publisher: string }> = [];
  if (story.url && story.host) {
    sources.push({
      title: story.title,
      url: story.url,
      publisher: story.host,
    });
  }
  sources.push({
    title: `Hacker News: ${story.title}`,
    url: `${HN_HOME}/item?id=${story.id}`,
    publisher: "Hacker News",
  });

  return {
    slug: `${slugify(story.title)}-${shortHash(story.key)}`,
    category: "ycombinator",
    title: story.title,
    summary,
    detail,
    example: null,
    sources,
    wikiTitle: story.key,
    createdAt: new Date(Date.now() - order * 30_000),
  };
}

export async function generateYCombinatorFacts(
  limit = DAILY_LIMIT,
): Promise<GeneratedFact[]> {
  const requested = Math.min(
    DAILY_LIMIT,
    Math.max(0, Math.floor(Number(limit) || 0)),
  );
  if (!requested) return [];

  const [today, used] = await Promise.all([
    getTodayCount(),
    getUsedWikiTitles(),
  ]);
  const wanted = Math.min(requested, Math.max(0, DAILY_LIMIT - today));
  if (!wanted) return [];

  const stories = await fetchStories(wanted, used);
  if (!stories.length) return [];

  const metas = await mapLimit(stories, FETCH_CONCURRENCY, async (story) =>
    story.url ? fetchPageMeta(story.url) : null,
  );

  return stories.map((story, index) => buildCard(story, metas[index], index));
}

export async function topUpYCombinatorDaily(total = DAILY_LIMIT) {
  try {
    const facts = await generateYCombinatorFacts(total);
    const inserted = await insertFacts(facts);
    return {
      inserted: inserted.length,
      titles: inserted.map((fact) => fact.title),
      dailyLimit: DAILY_LIMIT,
    };
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    console.error("ycombinator", message);
    return {
      inserted: 0,
      titles: [] as string[],
      dailyLimit: DAILY_LIMIT,
      error: message,
    };
  }
}
