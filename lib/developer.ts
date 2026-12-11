import * as cheerio from "cheerio";
import type { GeneratedFact } from "./ai";
import { getUsedWikiTitles, insertFacts } from "./feed";
import { topUpCategory } from "./topup";
import { shortHash, slugify } from "./utils";

const REPOS = [
  "vercel/next.js",
  "facebook/react",
  "nodejs/node",
  "microsoft/TypeScript",
  "rust-lang/rust",
  "python/cpython",
  "golang/go",
  "denoland/deno",
  "oven-sh/bun",
  "kubernetes/kubernetes",
  "docker/compose",
  "pytorch/pytorch",
  "huggingface/transformers",
  "langchain-ai/langchain",
  "microsoft/vscode",
  "neovim/neovim",
  "tailwindlabs/tailwindcss",
  "vitejs/vite",
  "prisma/prisma",
  "supabase/supabase",
];

type Release = {
  repo: string;
  tag: string;
  name: string;
  body: string;
  url: string;
  repoUrl: string;
  publishedAt: string;
  key: string;
};

type ReleaseCard = {
  releaseIndex: number | string;
  title: string;
  summary: string;
  detail: string;
  example?: string;
};

type FeedKind = "person" | "engineering" | "product" | "community";

// A deliberately opinionated reading list: people who explain the craft,
// teams who show the machinery, and the major framework/language desks.
const BLOG_FEEDS = [
  // People
  {
    name: "Simon Willison",
    url: "https://simonwillison.net/atom/everything/",
    home: "https://simonwillison.net/",
    kind: "person",
  },
  {
    name: "Julia Evans",
    url: "https://jvns.ca/atom.xml",
    home: "https://jvns.ca/",
    kind: "person",
  },
  {
    name: "The Pragmatic Engineer",
    url: "https://blog.pragmaticengineer.com/rss/",
    home: "https://blog.pragmaticengineer.com/",
    kind: "person",
  },
  {
    name: "Dan Abramov",
    url: "https://overreacted.io/rss.xml",
    home: "https://overreacted.io/",
    kind: "person",
  },
  {
    name: "Josh W. Comeau",
    url: "https://www.joshwcomeau.com/rss.xml",
    home: "https://www.joshwcomeau.com/",
    kind: "person",
  },
  {
    name: "Cassidy Williams",
    url: "https://cassidoo.co/rss.xml",
    home: "https://cassidoo.co/",
    kind: "person",
  },
  {
    name: "Lea Verou",
    url: "https://lea.verou.me/feed/",
    home: "https://lea.verou.me/",
    kind: "person",
  },
  {
    name: "Chris Coyier",
    url: "https://chriscoyier.net/feed/",
    home: "https://chriscoyier.net/",
    kind: "person",
  },
  {
    name: "Ahmad Shadeed",
    url: "https://ishadeed.com/feed.xml",
    home: "https://ishadeed.com/",
    kind: "person",
  },
  {
    name: "Adam Argyle",
    url: "https://nerdy.dev/rss.xml",
    home: "https://nerdy.dev/",
    kind: "person",
  },
  {
    name: "Dan Luu",
    url: "https://danluu.com/atom.xml",
    home: "https://danluu.com/",
    kind: "person",
  },
  {
    name: "Charity Majors",
    url: "https://charity.wtf/feed/",
    home: "https://charity.wtf/",
    kind: "person",
  },
  {
    name: "Martin Fowler",
    url: "https://martinfowler.com/feed.atom",
    home: "https://martinfowler.com/",
    kind: "person",
  },
  {
    name: "matklad",
    url: "https://matklad.github.io/feed.xml",
    home: "https://matklad.github.io/",
    kind: "person",
  },
  {
    name: "Mitchell Hashimoto",
    url: "https://mitchellh.com/feed.xml",
    home: "https://mitchellh.com/",
    kind: "person",
  },
  {
    name: "TkDodo",
    url: "https://tkdodo.eu/blog/rss.xml",
    home: "https://tkdodo.eu/blog",
    kind: "person",
  },
  {
    name: "Drew DeVault",
    url: "https://drewdevault.com/blog/index.xml",
    home: "https://drewdevault.com/",
    kind: "person",
  },
  {
    name: "Hillel Wayne",
    url: "https://buttondown.com/hillelwayne/rss",
    home: "https://hillelwayne.com/",
    kind: "person",
  },
  {
    name: "Marc Brooker",
    url: "https://brooker.co.za/blog/rss.xml",
    home: "https://brooker.co.za/blog/",
    kind: "person",
  },
  {
    name: "Phil Eaton",
    url: "https://notes.eatonphil.com/rss.xml",
    home: "https://notes.eatonphil.com/",
    kind: "person",
  },
  {
    name: "Antirez",
    url: "https://antirez.com/rss",
    home: "https://antirez.com/",
    kind: "person",
  },
  {
    name: "BurntSushi",
    url: "https://blog.burntsushi.net/index.xml",
    home: "https://blog.burntsushi.net/",
    kind: "person",
  },
  {
    name: "Eli Bendersky",
    url: "https://eli.thegreenplace.net/feeds/all.atom.xml",
    home: "https://eli.thegreenplace.net/",
    kind: "person",
  },
  {
    name: "Will Larson",
    url: "https://lethain.com/feeds/",
    home: "https://lethain.com/",
    kind: "person",
  },
  {
    name: "Camille Fournier",
    url: "https://www.elidedbranches.com/feeds/posts/default",
    home: "https://www.elidedbranches.com/",
    kind: "person",
  },
  {
    name: "Jim Nielsen",
    url: "https://blog.jim-nielsen.com/feed.xml",
    home: "https://blog.jim-nielsen.com/",
    kind: "person",
  },
  {
    name: "Alex Russell",
    url: "https://infrequently.org/feed/",
    home: "https://infrequently.org/",
    kind: "person",
  },
  {
    name: "Jeff Atwood",
    url: "https://blog.codinghorror.com/rss/",
    home: "https://blog.codinghorror.com/",
    kind: "person",
  },

  // Engineering teams
  {
    name: "Cloudflare",
    url: "https://blog.cloudflare.com/rss/",
    home: "https://blog.cloudflare.com/",
    kind: "engineering",
  },
  {
    name: "Stripe",
    url: "https://stripe.com/blog/feed.rss",
    home: "https://stripe.com/blog",
    kind: "engineering",
  },
  {
    name: "Netflix Tech Blog",
    url: "https://netflixtechblog.com/feed",
    home: "https://netflixtechblog.com/",
    kind: "engineering",
  },
  {
    name: "Spotify Engineering",
    url: "https://engineering.atspotify.com/feed/",
    home: "https://engineering.atspotify.com/",
    kind: "engineering",
  },
  {
    name: "Meta Engineering",
    url: "https://engineering.fb.com/feed/",
    home: "https://engineering.fb.com/",
    kind: "engineering",
  },
  {
    name: "Fly.io",
    url: "https://fly.io/blog/feed.xml",
    home: "https://fly.io/blog/",
    kind: "engineering",
  },
  {
    name: "Discord Engineering",
    url: "https://discord.com/blog/rss.xml",
    home: "https://discord.com/blog",
    kind: "engineering",
  },
  {
    name: "Slack Engineering",
    url: "https://slack.engineering/feed/",
    home: "https://slack.engineering/",
    kind: "engineering",
  },
  {
    name: "Shopify Engineering",
    url: "https://shopify.engineering/blog.atom",
    home: "https://shopify.engineering/",
    kind: "engineering",
  },
  {
    name: "GitLab",
    url: "https://about.gitlab.com/atom.xml",
    home: "https://about.gitlab.com/blog/",
    kind: "engineering",
  },
  {
    name: "Canva Engineering",
    url: "https://www.canva.dev/blog/engineering/feed.xml",
    home: "https://www.canva.dev/blog/engineering/",
    kind: "engineering",
  },
  {
    name: "Dropbox Tech",
    url: "https://dropbox.tech/feed",
    home: "https://dropbox.tech/",
    kind: "engineering",
  },
  {
    name: "PlanetScale",
    url: "https://planetscale.com/blog/rss.xml",
    home: "https://planetscale.com/blog",
    kind: "engineering",
  },
  {
    name: "Neon",
    url: "https://neon.com/blog/rss.xml",
    home: "https://neon.com/blog",
    kind: "engineering",
  },
  {
    name: "Rust Blog",
    url: "https://blog.rust-lang.org/feed.xml",
    home: "https://blog.rust-lang.org/",
    kind: "engineering",
  },
  {
    name: "Go Blog",
    url: "https://go.dev/blog/feed.atom",
    home: "https://go.dev/blog/",
    kind: "engineering",
  },
  {
    name: "TypeScript Blog",
    url: "https://devblogs.microsoft.com/typescript/feed/",
    home: "https://devblogs.microsoft.com/typescript/",
    kind: "engineering",
  },

  // Framework and product desks
  {
    name: "Y Combinator",
    url: "https://www.ycombinator.com/blog/rss.xml",
    home: "https://www.ycombinator.com/blog",
    kind: "community",
  },
  {
    name: "Vercel",
    url: "https://vercel.com/atom",
    home: "https://vercel.com/blog",
    kind: "product",
  },
  {
    name: "Next.js",
    url: "https://nextjs.org/feed.xml",
    home: "https://nextjs.org/blog",
    kind: "product",
  },
  {
    name: "React",
    url: "https://react.dev/rss.xml",
    home: "https://react.dev/blog",
    kind: "product",
  },
  {
    name: "The GitHub Blog",
    url: "https://github.blog/feed/",
    home: "https://github.blog/",
    kind: "product",
  },
  {
    name: "Supabase",
    url: "https://supabase.com/blog/rss.xml",
    home: "https://supabase.com/blog",
    kind: "product",
  },
] as const;

type BlogPost = {
  feed: string;
  home: string;
  kind: FeedKind;
  title: string;
  url: string;
  publishedAt: string;
  excerpt: string;
  key: string;
};

type BlogCard = {
  postIndex: number | string;
  title: string;
  summary: string;
  detail: string;
  example?: string;
};

function cleanText(value: unknown, max: number, min = 15) {
  if (typeof value !== "string") return null;
  const text = value
    .replace(/<[^>]+>/g, " ")
    .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")
    .replace(/[#*_>`]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  if (text.length < min || text.length > max) return null;
  return text;
}

// Feed bodies are often much longer than the 1.8k we send to the model.
// Keep the opening, trimmed at a word boundary, instead of dropping the post.
function cleanExcerpt(value: unknown, max = 1800) {
  if (typeof value !== "string") return null;
  const text = value
    .replace(/<[^>]+>/g, " ")
    .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")
    .replace(/[#*_>`]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  if (text.length < 40) return null;
  if (text.length <= max) return text;
  const slice = text.slice(0, max);
  const space = slice.lastIndexOf(" ");
  return `${slice.slice(0, space > 40 ? space : max).trim()}…`;
}

function parseJson(text: string) {
  const cleaned = text
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/\s*```$/i, "")
    .trim();
  const start = cleaned.indexOf("{");
  const end = cleaned.lastIndexOf("}");
  if (start === -1 || end <= start) throw new Error("No JSON in reply");
  return JSON.parse(cleaned.slice(start, end + 1)) as { cards?: ReleaseCard[] };
}

async function fetchLatestReleases(limit: number): Promise<Release[]> {
  const used = await getUsedWikiTitles();
  const found: Release[] = [];

  for (const repo of REPOS) {
    if (found.length >= limit) break;
    try {
      const response = await fetch(
        `https://api.github.com/repos/${repo}/releases?per_page=5`,
        {
          headers: {
            Accept: "application/vnd.github+json",
            "User-Agent": "scroll-facts/1.0",
            "X-GitHub-Api-Version": "2022-11-28",
          },
          signal: AbortSignal.timeout(12_000),
        },
      );
      if (!response.ok) continue;
      const releases = (await response.json()) as Array<{
        tag_name?: string;
        name?: string;
        body?: string;
        html_url?: string;
        published_at?: string;
        draft?: boolean;
        prerelease?: boolean;
      }>;
      for (const release of releases) {
        if (release.draft || release.prerelease) continue;
        if (!release.tag_name || !release.html_url || !release.published_at) {
          continue;
        }
        if (!release.body || release.body.length < 80) continue;
        const published = new Date(release.published_at);
        if (Number.isNaN(published.getTime())) continue;
        const age = Date.now() - published.getTime();
        if (age > 180 * 24 * 60 * 60 * 1000) continue;

        const key = `gh:${repo}@${release.tag_name}`;
        if (used.has(key) || found.some((item) => item.key === key)) continue;
        found.push({
          repo,
          tag: release.tag_name,
          name: release.name || release.tag_name,
          body: release.body.slice(0, 1800),
          url: release.html_url,
          repoUrl: `https://github.com/${repo}`,
          publishedAt: release.published_at,
          key,
        });
        break;
      }
      await new Promise((resolve) => setTimeout(resolve, 100));
    } catch {
      /* GitHub is optional; concept cards fill the gap */
    }
  }

  return found
    .sort(
      (a, b) =>
        new Date(b.publishedAt).getTime() - new Date(a.publishedAt).getTime(),
    )
    .slice(0, limit);
}

async function callModel(releases: Release[]) {
  const apiKey = process.env.LLM_API_KEY;
  const baseUrl = (process.env.LLM_BASE_URL ?? "").replace(/\/$/, "");
  const model = process.env.LLM_MODEL ?? "glm-5.3-flash";
  if (!apiKey || !baseUrl) throw new Error("LLM is not configured");

  const system = `You are the developer-release writer for SCROLL, a personal reading app.

For each release, write one short card for a working developer:
- title: under 72 characters, declarative, no version-number soup, never a question.
- summary: 20-32 words. What actually changed and why a developer should care.
- detail: 45-70 words. Explain the change with a concrete detail from the release notes. No invented benchmarks.
- example: 15-30 words. A concrete migration, API, workflow or use case. If not supported, return "".
- Focus on the most meaningful change, not a changelog dump.
- Use only the supplied release notes as evidence. Never invent dates, numbers or quotes.
- No markdown, no bullet points.
- Choose the relevant releaseIndex for each card.

Output valid JSON only:
{"cards":[{"releaseIndex":0,"title":"...","summary":"...","detail":"...","example":"..."}]}
Return one card for every release, in order.`;

  const sourceBlock = releases.map((release, index) => ({
    index,
    repo: release.repo,
    tag: release.tag,
    name: release.name,
    publishedAt: release.publishedAt,
    notes: release.body,
  }));

  const response = await fetch(`${baseUrl}/chat/completions`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
      "User-Agent": "scroll-facts/1.0",
      "x-opencode-session": `scroll-dev-${crypto.randomUUID()}`,
    },
    body: JSON.stringify({
      model,
      messages: [
        { role: "system", content: system },
        { role: "user", content: JSON.stringify(sourceBlock, null, 2) },
      ],
      temperature: 0.55,
      max_tokens: 3500,
      response_format: { type: "json_object" },
    }),
    signal: AbortSignal.timeout(120_000),
  });

  if (!response.ok) {
    throw new Error(`Model request failed (${response.status})`);
  }
  const data = (await response.json()) as {
    choices?: Array<{ message?: { content?: string } }>;
  };
  const content = data.choices?.[0]?.message?.content;
  if (!content) throw new Error("Empty model reply");
  return parseJson(content);
}

export async function generateDeveloperReleaseFacts(
  limit = 5,
): Promise<GeneratedFact[]> {
  const releases = await fetchLatestReleases(limit);
  if (!releases.length) return [];

  const parsed = await callModel(releases);
  if (!Array.isArray(parsed.cards)) return [];

  const facts: GeneratedFact[] = [];
  for (const [order, card] of parsed.cards.entries()) {
    const index = Number(card.releaseIndex);
    const release = releases[Number.isInteger(index) ? index : order];
    if (!release) continue;
    const title = cleanText(card.title, 88);
    const summary = cleanText(card.summary, 320, 55);
    const detail = cleanText(card.detail, 760, 110);
    const example = cleanText(card.example, 360, 18);
    if (!title || !summary || !detail) continue;

    facts.push({
      slug: `${slugify(title)}-${shortHash(release.key)}`,
      category: "developer",
      title,
      summary,
      detail,
      example: example ?? null,
      sources: [
        {
          title: `${release.repo} ${release.tag}`,
          url: release.url,
          publisher: "GitHub release",
        },
        {
          title: release.repo,
          url: release.repoUrl,
          publisher: "GitHub",
        },
      ],
      wikiTitle: release.key,
      createdAt: new Date(Date.now() - order * 60_000),
    });
  }
  return facts;
}

function parseFeed(xml: string, feed: (typeof BLOG_FEEDS)[number]): BlogPost[] {
  const $ = cheerio.load(xml, { xmlMode: true });
  const isAtom = $("feed").length > 0;
  const nodes = isAtom ? $("entry").toArray() : $("item").toArray();
  const posts: BlogPost[] = [];

  for (const node of nodes) {
    const title = cleanText($(node).find("title").first().text(), 240, 10);
    const link = isAtom
      ? ($(node).find('link[rel="alternate"]').attr("href") ??
        $(node).find("link").attr("href"))
      : $(node).find("link").first().text().trim();
    const rawDate = isAtom
      ? $(node).find("published").first().text() ||
        $(node).find("updated").first().text()
      : $(node).find("pubDate").first().text();
    const rawContent =
      $(node).find("content\\:encoded").first().text() ||
      $(node).find("content").first().text() ||
      $(node).find("description").first().text() ||
      $(node).find("summary").first().text();
    if (!title || !link) continue;
    const published = new Date(rawDate);
    if (Number.isNaN(published.getTime())) continue;
    if (Date.now() - published.getTime() > 180 * 24 * 60 * 60 * 1000) {
      continue;
    }
    const url = new URL(link, feed.home).toString();
    posts.push({
      feed: feed.name,
      home: feed.home,
      kind: feed.kind,
      title,
      url,
      publishedAt: published.toISOString(),
      excerpt: cleanExcerpt(rawContent) ?? "",
      key: `blog:${url}`,
    });
  }
  return posts;
}

function byRecency(a: BlogPost, b: BlogPost) {
  return new Date(b.publishedAt).getTime() - new Date(a.publishedAt).getTime();
}

async function fetchPageExcerpt(rawUrl: string) {
  try {
    const response = await fetch(rawUrl, {
      headers: {
        Accept: "text/html,application/xhtml+xml",
        "User-Agent": "Mozilla/5.0 ScrollFacts/1.0",
      },
      signal: AbortSignal.timeout(8_000),
    });
    if (!response.ok) return null;
    const type = response.headers.get("content-type") ?? "";
    if (!type.includes("text/html")) return null;
    const html = (await response.text()).slice(0, 300_000);
    const $ = cheerio.load(html);
    const candidates = [
      $('meta[property="og:description"]').attr("content"),
      $('meta[name="description"]').attr("content"),
      $('meta[name="twitter:description"]').attr("content"),
      ...$("article p, main p, body p")
        .map((_, element) => $(element).text())
        .get(),
    ];
    for (const candidate of candidates) {
      const excerpt = cleanExcerpt(candidate);
      if (excerpt) return excerpt;
    }
    return null;
  } catch {
    return null;
  }
}

function pickBlogPosts(posts: BlogPost[], limit: number) {
  const pools = {
    person: posts.filter((post) => post.kind === "person").sort(byRecency),
    engineering: posts
      .filter((post) => post.kind === "engineering")
      .sort(byRecency),
    other: posts
      .filter((post) => post.kind !== "person" && post.kind !== "engineering")
      .sort(byRecency),
  };
  const indexes = { person: 0, engineering: 0, other: 0 };
  const rotation = ["person", "engineering", "person", "other"] as const;
  const picked: BlogPost[] = [];
  const take = (key: keyof typeof pools) => pools[key][indexes[key]++];

  // Mostly individual voices and engineering teams, with one desk slot.
  for (let step = 0; picked.length < limit; step++) {
    const want = rotation[step % rotation.length];
    const post =
      take(want) ??
      (want === "person"
        ? take("engineering") ?? take("other")
        : want === "engineering"
          ? take("person") ?? take("other")
          : take("engineering") ?? take("person"));
    if (!post) break;
    picked.push(post);
  }
  return picked;
}

export async function fetchBlogPosts(limit: number): Promise<BlogPost[]> {
  const used = await getUsedWikiTitles();
  const results = await Promise.allSettled(
    BLOG_FEEDS.map(async (feed) => {
      const response = await fetch(feed.url, {
        headers: {
          Accept:
            "application/rss+xml, application/atom+xml, application/xml, text/xml",
          "User-Agent": "Mozilla/5.0 ScrollFacts/1.0",
        },
        signal: AbortSignal.timeout(15_000),
      });
      if (!response.ok) return [];
      const xml = await response.text();
      return parseFeed(xml, feed);
    }),
  );

  const seen = new Set<string>();
  const byFeed = new Map<string, BlogPost>();
  for (const result of results) {
    if (result.status !== "fulfilled") continue;
    for (const post of result.value) {
      if (used.has(post.key) || seen.has(post.key)) continue;
      seen.add(post.key);
      const existing = byFeed.get(post.feed);
      if (
        !existing ||
        new Date(post.publishedAt).getTime() >
          new Date(existing.publishedAt).getTime()
      ) {
        byFeed.set(post.feed, post);
      }
    }
  }

  // Some excellent feeds only publish titles. Fetch the article page so the
  // writer still has enough evidence to work with.
  const candidates = await Promise.all(
    [...byFeed.values()].map(async (post) => {
      if (post.excerpt.length >= 120) return post;
      const excerpt = await fetchPageExcerpt(post.url);
      return excerpt ? { ...post, excerpt } : post;
    }),
  );

  return pickBlogPosts(
    candidates.filter((post) => post.excerpt.length >= 40),
    limit,
  );
}

async function callBlogModel(posts: BlogPost[]) {
  const apiKey = process.env.LLM_API_KEY;
  const baseUrl = (process.env.LLM_BASE_URL ?? "").replace(/\/$/, "");
  const model = process.env.LLM_MODEL ?? "glm-5.3-flash";
  if (!apiKey || !baseUrl) throw new Error("LLM is not configured");

  const system = `You are the developer-insights writer for SCROLL, a personal reading app.

For each blog post, write one short card:
- title: under 72 characters, specific and declarative. Never a question, never clickbait.
- summary: 20-32 words. The useful idea, change or finding from the post.
- detail: 45-70 words. Why it matters and the mechanism or concrete detail behind it. Use only the supplied excerpt.
- example: 15-30 words. A real workflow, migration or decision where a working developer would use this. If not supported, return "".
- Do not write a generic summary of the whole article. Find one sharp, transferable insight.
- If the post is a personal essay, keep the author's specific claim, number or opinion instead of sanding it into generic advice.
- If the post is from an engineering team, name the system, constraint or trade-off that made the work interesting.
- No invented benchmarks, dates, quotes or claims.
- No markdown, no bullets.

Output valid JSON only:
{"cards":[{"postIndex":0,"title":"...","summary":"...","detail":"...","example":"..."}]}
Return one card for every post, in order.`;

  const sourceBlock = posts.map((post, index) => ({
    index,
    publication: post.feed,
    kind: post.kind,
    title: post.title,
    publishedAt: post.publishedAt,
    excerpt: post.excerpt,
  }));

  const response = await fetch(`${baseUrl}/chat/completions`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
      "User-Agent": "scroll-facts/1.0",
      "x-opencode-session": `scroll-blogs-${crypto.randomUUID()}`,
    },
    body: JSON.stringify({
      model,
      messages: [
        { role: "system", content: system },
        { role: "user", content: JSON.stringify(sourceBlock, null, 2) },
      ],
      temperature: 0.6,
      max_tokens: 3500,
      response_format: { type: "json_object" },
    }),
    signal: AbortSignal.timeout(120_000),
  });

  if (!response.ok) throw new Error(`Model request failed (${response.status})`);
  const data = (await response.json()) as {
    choices?: Array<{ message?: { content?: string } }>;
  };
  const content = data.choices?.[0]?.message?.content;
  if (!content) throw new Error("Empty model reply");
  return parseJson(content) as { cards?: BlogCard[] };
}

export async function generateDeveloperBlogFacts(
  limit = 4,
): Promise<GeneratedFact[]> {
  const posts = await fetchBlogPosts(limit);
  if (!posts.length) return [];

  const parsed = await callBlogModel(posts);
  if (!Array.isArray(parsed.cards)) return [];

  const facts: GeneratedFact[] = [];
  for (const [order, card] of parsed.cards.entries()) {
    const index = Number(card.postIndex);
    const post = posts[Number.isInteger(index) ? index : order];
    if (!post) continue;
    const title = cleanText(card.title, 88);
    const summary = cleanText(card.summary, 320, 55);
    const detail = cleanText(card.detail, 760, 110);
    const example = cleanText(card.example, 360, 18);
    if (!title || !summary || !detail) continue;

    facts.push({
      slug: `${slugify(title)}-${shortHash(post.key)}`,
      category: "developer",
      title,
      summary,
      detail,
      example: example ?? null,
      sources: [
        {
          title: post.title,
          url: post.url,
          publisher: post.feed,
        },
        {
          title: `${post.feed} blog`,
          url: post.home,
          publisher: post.feed,
        },
      ],
      wikiTitle: post.key,
      createdAt: new Date(Date.now() - order * 60_000),
    });
  }
  return facts;
}

export async function topUpDeveloperDaily(total = 10) {
  let releases = 0;
  let blogs = 0;

  try {
    const releaseFacts = await generateDeveloperReleaseFacts(
      Math.min(3, total),
    );
    releases = (await insertFacts(releaseFacts)).length;
  } catch (error) {
    console.error("developer releases", error);
  }

  try {
    const blogFacts = await generateDeveloperBlogFacts(
      Math.min(7, Math.max(0, total - releases)),
    );
    blogs = (await insertFacts(blogFacts)).length;
  } catch (error) {
    console.error("developer blogs", error);
  }

  const remaining = Math.max(0, total - releases - blogs);
  let concepts = 0;
  if (remaining > 0) {
    const result = await topUpCategory({
      category: "developer",
      add: remaining,
      batchSize: 10,
    });
    concepts = result.inserted;
  }
  return {
    inserted: releases + blogs + concepts,
    releases,
    blogs,
    concepts,
  };
}

