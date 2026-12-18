# SCROLL

A personal, full-screen fact reader. One sourced card at a time, full colour
per field, no repeats.

## What it does

- Opens straight into a full-screen, snap-scrolling feed (no landing page).
- Every category has its own colour; the chrome stays dark so the card is the
  whole screen.
- Each card has a lede, a short explanation and a real-life example, written
  from a mix of Wikipedia, academic papers (OpenAlex / Crossref) and the
  original books, papers and archives cited by the source article.
- Every card links its sources.
- Read cards are recorded per browser and excluded from future feed requests.
- Bookmarks are stored server-side, keyed by an anonymous device id.
- The category picker is a grid of field covers, opened from the bottom
  control bar. Pick a field to switch, or choose “All fields” for the mixed feed.
- 20 cards are preloaded into every field, except ASCII Art which starts with
  4. The daily research quotas are: **AI 20**, **Developer 10**, **Odia 10**,
  **Y Combinator 20**, **Philosophy 10**, and **3 per day** for every other
  field.
- The **AI** field is topped up automatically every day, mixing foundational
  AI history with current research.
- The **Developer** field mixes live GitHub releases with framework, language,
  tooling and software-craft cards. Its reading list is curated: individual
  engineers and writers such as Simon Willison, Julia Evans, Dan Abramov, Josh
  Comeau, Lea Verou, Dan Luu, Martin Fowler and matklad, alongside engineering
  teams at Cloudflare, Stripe, Netflix, Discord, Slack, Shopify and others.
- The **Y Combinator** field follows the Hacker News front page. Up to 20 fresh
  stories are filed every day, each linked to the original article and its HN
  discussion.
- The **ASCII Art** field renders photographs from the personal archive with
  `asciify-engine/field` (`mountGlyphField`, shape-matched source-coloured
  glyphs) and keeps the 72-column text art as a fallback. It starts with 4
  cards; more are added on request. Unlike other fields, its cards remain
  scrollable after being read. It is never filled by the daily quota job.
- The **Odia** field is written entirely in Odia: 2–10 line shayari from public
  Odia feeds and shayari sites. Card titles, summaries, detail and excerpts
  contain no English.
- Installable as a PWA with standalone full-screen display.

## Deployment

The app is live at `https://rju6v.aiccloud.online/scroll/` on the VPS, behind
Nginx. The existing site at `/` is a separate static site and is not touched.
Next.js runs as the `scroll` systemd service on `127.0.0.1:3010`.

The daily jobs are installed in root's crontab:

```bash
# 04:20 UTC — 20 new AI cards
curl -X POST -H "Authorization: Bearer $CRON_SECRET" \
  "http://127.0.0.1:3010/scroll/api/cron/daily?mode=ai"

# 05:20 UTC — up to 20 Y Combinator / Hacker News cards
curl -X POST -H "Authorization: Bearer $CRON_SECRET" \
  "http://127.0.0.1:3010/scroll/api/cron/daily?mode=ycombinator"

# 06:20 UTC — 10 new Developer cards (live GitHub releases + concepts)
curl -X POST -H "Authorization: Bearer $CRON_SECRET" \
  "http://127.0.0.1:3010/scroll/api/cron/daily?mode=developer"

# 07:20 UTC — 10 Odia shayari cards
curl -X POST -H "Authorization: Bearer $CRON_SECRET" \
  "http://127.0.0.1:3010/scroll/api/cron/daily?mode=odia"

# 08:20 UTC — 10 Philosophy cards + 3 for every other field
curl -X POST -H "Authorization: Bearer $CRON_SECRET" \
  "http://127.0.0.1:3010/scroll/api/cron/daily?mode=quota"
```

`AI_DAILY_NEW`, `DEVELOPER_DAILY_NEW`, `ODIA_DAILY_NEW`,
`YCOMBINATOR_DAILY_NEW`, `PHILOSOPHY_DAILY_NEW` and `OTHER_DAILY_NEW` control
the volume. A dry run is
available to an authenticated caller:

```bash
curl -H "Authorization: Bearer $CRON_SECRET" \
  "http://127.0.0.1:3010/scroll/api/cron/daily?mode=all&dry=1"
```

## Stack

- Next.js 15 (App Router) + TypeScript + Tailwind
- Neon Postgres via `@neondatabase/serverless`
- OpenCode Console inference (OpenAI-compatible chat completions)
- Wikipedia, OpenAlex and Crossref for research
- GSAP for the category drawer stack
- TanStack Virtual for the full-screen feed

## Setup

```bash
npm install
cp .env.example .env.local
```

Fill in the Neon URL, the OpenCode key and (if deploying under a subpath)
`APP_BASE_PATH` / `NEXT_PUBLIC_BASE_PATH`. The live build uses `/scroll`:

```dotenv
DATABASE_URL=postgresql://...
DATABASE_URL_UNPOOLED=postgresql://...   # optional, used by scripts
LLM_API_KEY=oc_sk_...
LLM_BASE_URL=https://opencode.ai/inference/go/openai/v1
LLM_MODEL=glm-5.3-flash
APP_BASE_PATH=/scroll
NEXT_PUBLIC_BASE_PATH=/scroll
CRON_SECRET=change-me
AI_DAILY_NEW=20
DEVELOPER_DAILY_NEW=10
ODIA_DAILY_NEW=10
YCOMBINATOR_DAILY_NEW=20
PHILOSOPHY_DAILY_NEW=10
OTHER_DAILY_NEW=3
CLEANUP_READ_DAYS=5
CLEANUP_UNREAD_DAYS=90
```

Create the schema and preload at least 20 cards in every field:

```bash
npm run db:push
npm run db:topup -- --target=20
```

Run it locally:

```bash
npm run dev
# http://localhost:3000/scroll/feed
npm run build && npm start
```

## Scripts

| Command | What it does |
| --- | --- |
| `npm run db:push` | Applies `db/schema.sql` |
| `npm run db:topup -- --target=20` | Tops every field up to 20 multi-source cards |
| `npm run db:topup -- --category=science --target=20 --batch=10` | Top up one field |
| `npm run db:topup -- --category=science --add=20` | Add 20 new cards regardless of the total |
| `npm run db:seed` | Older curated seed helper |
| `npm run db:reset` | Clears facts, reads and bookmarks |
| `npm run build` | Production build + type check |

## Cleanup and duplicates

Duplicate topic cards are prevented by a unique index on `facts.wiki_title`
(blog URLs and GitHub release tags are used as their topic keys) and by
`insertFacts` skipping unique conflicts. A cleanup job runs **every 5 days** at
03:20 UTC:

- keeps one card per topic;
- deletes read cards once their latest read is older than **5 days**, unless
  they are bookmarked;
- deletes unread cards older than **90 days**, unless they are bookmarked;
- **never deletes a bookmarked card**.

`CLEANUP_READ_DAYS` and `CLEANUP_UNREAD_DAYS` tune this. Preview a cleanup at
any time:

```bash
curl -H "Authorization: Bearer $CRON_SECRET" \
  "http://127.0.0.1:3010/scroll/api/cron/cleanup?dry=1"
```

## Notes

- Read history and bookmarks are keyed by a device id kept in `localStorage`.
  They are per-browser, not accounts.
- The feed API is paginated and excludes read cards; the client prefetches the
  next page before the end of the stack.
- Cards are only kept when they cite at least two sources, including at least
  one non-Wikipedia source (a paper, book, archive or publication).
- The "Ask for four more" end screen calls `POST /api/generate` and inserts new
  cards in the selected field.
- `npm run db:topup` is safe to re-run: used Wikipedia topics and duplicate
  slugs are skipped. For the Y Combinator field it reads the live Hacker News
  front page instead of discovering Wikipedia topics.
- The Y Combinator job reads `topstories.json` from the official Hacker News
  API, keeps at most 20 new stories per UTC day, and builds each card from the
  story metadata plus the linked page's description.
- The daily jobs on the VPS run at 04:20 (AI), 05:20 (Y Combinator),
  06:20 (Developer), 07:20 (Odia) and 08:20 (quota) UTC.
- The Odia field is never filled by the generic quota job: it has its own
  public Odia shayari pipeline. If the live Odia sources fail, it files fewer
  cards rather than inserting English filler.
