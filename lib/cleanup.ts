import { db } from "./db";

function clamp(value: number, min: number, max: number) {
  return Math.min(max, Math.max(min, value));
}

export type CleanupResult = {
  dryRun: boolean;
  readDays: number;
  unreadDays: number;
  duplicateTopics: number;
  readCards: number;
  staleUnreadCards: number;
  total: number;
};

export async function cleanupFacts(options?: {
  dryRun?: boolean;
}): Promise<CleanupResult> {
  const dryRun = Boolean(options?.dryRun);
  const readDays = clamp(Number(process.env.CLEANUP_READ_DAYS ?? 5), 1, 365);
  const unreadDays = clamp(
    Number(process.env.CLEANUP_UNREAD_DAYS ?? 90),
    7,
    730,
  );
  const sql = db();

  const dedupeSelect = sql`
    select coalesce(sum(n - 1), 0)::int as n
    from (
      select wiki_title, count(*)::int as n
      from facts
      where wiki_title is not null
      group by wiki_title
      having count(*) > 1
    ) duplicates
  `;

  const readSelect = sql`
    select count(*)::int as n
    from facts f
    where not exists (
      select 1 from bookmarks b where b.fact_id = f.id
    )
    and exists (select 1 from reads r where r.fact_id = f.id)
    and (
      select max(r.read_at) from reads r where r.fact_id = f.id
    ) < now() - (${readDays} || ' days')::interval
    and f.created_at < now() - (${readDays} || ' days')::interval
  `;

  const staleSelect = sql`
    select count(*)::int as n
    from facts f
    where not exists (
      select 1 from bookmarks b where b.fact_id = f.id
    )
    and not exists (select 1 from reads r where r.fact_id = f.id)
    and f.created_at < now() - (${unreadDays} || ' days')::interval
  `;

  if (dryRun) {
    const [duplicates, readCards, staleUnreadCards] = await Promise.all([
      dedupeSelect,
      readSelect,
      staleSelect,
    ]);
    const duplicateTopics = Number(
      (duplicates as Array<{ n: number }>)[0]?.n ?? 0,
    );
    const read = Number((readCards as Array<{ n: number }>)[0]?.n ?? 0);
    const stale = Number((staleUnreadCards as Array<{ n: number }>)[0]?.n ?? 0);
    return {
      dryRun,
      readDays,
      unreadDays,
      duplicateTopics,
      readCards: read,
      staleUnreadCards: stale,
      total: duplicateTopics + read + stale,
    };
  }

  // One card per topic. Prefer a bookmarked version, then the one with the
  // most sources and detail. The partial unique index prevents new duplicates.
  const duplicates = await sql`
    with ranked as (
      select
        f.id,
        row_number() over (
          partition by f.wiki_title
          order by
            (exists (
              select 1 from bookmarks b where b.fact_id = f.id
            )) desc,
            jsonb_array_length(f.sources) desc,
            length(coalesce(f.detail, '')) desc,
            f.created_at asc
        ) as rn
      from facts f
      where f.wiki_title is not null
    )
    delete from facts f
    using ranked r
    where f.id = r.id and r.rn > 1
    returning f.id
  `;

  const readCards = await sql`
    delete from facts f
    where not exists (
      select 1 from bookmarks b where b.fact_id = f.id
    )
    and (
      select max(r.read_at) from reads r where r.fact_id = f.id
    ) < now() - (${readDays} || ' days')::interval
    and f.created_at < now() - (${readDays} || ' days')::interval
    returning f.id
  `;

  const staleUnreadCards = await sql`
    delete from facts f
    where not exists (
      select 1 from bookmarks b where b.fact_id = f.id
    )
    and not exists (select 1 from reads r where r.fact_id = f.id)
    and f.created_at < now() - (${unreadDays} || ' days')::interval
    returning f.id
  `;

  const duplicateTopics = (duplicates as unknown[]).length;
  const read = (readCards as unknown[]).length;
  const stale = (staleUnreadCards as unknown[]).length;

  return {
    dryRun,
    readDays,
    unreadDays,
    duplicateTopics,
    readCards: read,
    staleUnreadCards: stale,
    total: duplicateTopics + read + stale,
  };
}
