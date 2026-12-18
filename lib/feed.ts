import { db } from "./db";
import type { Fact, FeedPage, Reference } from "./types";

const PAGE_SIZE = 8;

type FactRow = {
  id: string;
  slug: string;
  category: string;
  title: string;
  summary: string;
  detail: string | null;
  example: string | null;
  sources: Reference[] | string;
  created_at: string | Date;
  bookmarked?: boolean;
  remaining?: string | number;
};

function parseSources(value: FactRow["sources"]): Reference[] {
  const parsed = typeof value === "string" ? JSON.parse(value) : value;
  if (!Array.isArray(parsed)) return [];
  return parsed.filter(
    (ref): ref is Reference =>
      Boolean(ref) &&
      typeof ref.title === "string" &&
      typeof ref.url === "string",
  );
}

export function mapFact(row: FactRow): Fact {
  return {
    id: row.id,
    slug: row.slug,
    category: row.category,
    title: row.title,
    summary: row.summary,
    detail: row.detail,
    example: row.example ?? null,
    references: parseSources(row.sources),
    createdAt: new Date(row.created_at).toISOString(),
    bookmarked: Boolean(row.bookmarked),
  };
}

export function encodeCursor(fact: Pick<Fact, "id" | "createdAt">) {
  return Buffer.from(`${fact.createdAt}|${fact.id}`, "utf8").toString("base64url");
}

function decodeCursor(cursor: string | null) {
  if (!cursor) return null;
  try {
    const raw = Buffer.from(cursor, "base64url").toString("utf8");
    const separator = raw.lastIndexOf("|");
    if (separator < 1) return null;
    const createdAt = raw.slice(0, separator);
    const id = raw.slice(separator + 1);
    if (!/^\d{4}-\d{2}-\d{2}T/.test(createdAt)) return null;
    if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
    return { createdAt, id };
  } catch {
    return null;
  }
}

export async function getFeed(options: {
  deviceId: string;
  category?: string;
  cursor?: string | null;
  limit?: number;
}): Promise<FeedPage> {
  const sql = db();
  const limit = Math.min(Math.max(options.limit ?? PAGE_SIZE, 1), 24);
  const category = options.category ?? "";
  const cursor = decodeCursor(options.cursor ?? null);

  const rows = (await sql`
    select
      f.id,
      f.slug,
      f.category,
      f.title,
      f.summary,
      f.detail,
      f.example,
      f.sources,
      f.created_at,
      (b.fact_id is not null) as bookmarked,
      count(*) over() as remaining
    from facts f
    left join bookmarks b
      on b.fact_id = f.id and b.device_id = ${options.deviceId}
    where f.status = 'published'
      and (${category} = '' or f.category = ${category})
      and (
        ${category} = 'ascii-art'
        or not exists (
          select 1 from reads r
          where r.device_id = ${options.deviceId} and r.fact_id = f.id
        )
      )
      and (
        ${cursor === null}
        or (f.created_at, f.id) < (
          ${cursor?.createdAt ?? null}::timestamptz,
          ${cursor?.id ?? null}::uuid
        )
      )
    order by f.created_at desc, f.id desc
    limit ${limit}
  `) as FactRow[];

  const facts = rows.map(mapFact);
  const last = facts[facts.length - 1];
  return {
    facts,
    nextCursor: facts.length === limit && last ? encodeCursor(last) : null,
    remaining: rows.length ? Number(rows[0].remaining ?? rows.length) : 0,
  };
}

export async function getBookmarks(deviceId: string): Promise<Fact[]> {
  const sql = db();
  const rows = (await sql`
    select
      f.id, f.slug, f.category, f.title, f.summary, f.detail, f.example, f.sources,
      f.created_at, true as bookmarked
    from bookmarks b
    join facts f on f.id = b.fact_id
    where b.device_id = ${deviceId}
    order by b.created_at desc
  `) as FactRow[];
  return rows.map(mapFact);
}

export async function markRead(deviceId: string, ids: string[]) {
  const clean = [...new Set(ids)].filter((id) =>
    /^[0-9a-f-]{36}$/i.test(id),
  );
  if (!clean.length) return 0;
  const sql = db();
  const rows = await sql`
    insert into reads (device_id, fact_id)
    select ${deviceId}, unnest(${clean}::uuid[])
    on conflict (device_id, fact_id) do nothing
    returning fact_id
  `;
  return (rows as unknown[]).length;
}

export async function setBookmark(
  deviceId: string,
  factId: string,
  bookmarked: boolean,
) {
  if (!/^[0-9a-f-]{36}$/i.test(factId)) throw new Error("Invalid fact id");
  const sql = db();
  if (bookmarked) {
    await sql`
      insert into bookmarks (device_id, fact_id)
      values (${deviceId}, ${factId})
      on conflict (device_id, fact_id) do nothing
    `;
  } else {
    await sql`
      delete from bookmarks
      where device_id = ${deviceId} and fact_id = ${factId}
    `;
  }
  return bookmarked;
}

export async function getUsedWikiTitles(): Promise<Set<string>> {
  const sql = db();
  const rows = (await sql`
    select wiki_title from facts where wiki_title is not null
  `) as { wiki_title: string }[];
  return new Set(rows.map((row) => row.wiki_title));
}

export async function getCategoryCounts(): Promise<Record<string, number>> {
  const sql = db();
  const rows = (await sql`
    select category, count(*)::int as count from facts group by category
  `) as Array<{ category: string; count: number }>;
  return Object.fromEntries(rows.map((row) => [row.category, row.count]));
}

export async function insertFacts(
  facts: Array<{
    slug: string;
    category: string;
    title: string;
    summary: string;
    detail: string | null;
    example: string | null;
    sources: Reference[];
    wikiTitle: string;
    createdAt?: Date;
  }>,
) {
  if (!facts.length) return [];
  const sql = db();
  const inserted: Fact[] = [];
  for (const fact of facts) {
    const rows = (await sql`
      insert into facts (slug, category, title, summary, detail, example, sources, wiki_title, created_at)
      values (
        ${fact.slug}, ${fact.category}, ${fact.title}, ${fact.summary},
        ${fact.detail}, ${fact.example}, ${JSON.stringify(fact.sources)}::jsonb, ${fact.wikiTitle},
        ${(fact.createdAt ?? new Date()).toISOString()}::timestamptz
      )
      on conflict do nothing
      returning id, slug, category, title, summary, detail, example, sources, created_at
    `) as FactRow[];
    if (rows[0]) inserted.push(mapFact(rows[0]));
  }
  return inserted;
}
