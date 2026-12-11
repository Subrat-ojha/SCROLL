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

const BLOG_FEEDS = [
  {
    name: "Y Combinator",
    url: "https://www.ycombinator.com/blog/rss.xml",
    home: "https://www.ycombinator.com/blog",
  },
  {
    name: "Vercel",
    url: "https://vercel.com/atom",
    home: "https://vercel.com/blog",
  },
  {
    name: "Next.js",
    url: "https://nextjs.org/feed.xml",
    home: "https://nextjs.org/blog",
  },
  {
    name: "React",
    url: "https://react.dev/rss.xml",
    home: "https://react.dev/blog",
  },
  {
    name: "The GitHub Blog",
    url: "https://github.blog/feed/",
    home: "https://github.blog/",
  },
  {
    name: "Cloudflare",
    url: "https://blog.cloudflare.com/rss/",
    home: "https://blog.cloudflare.com/",
  },
  {
    name: "Stripe",
    url: "https://stripe.com/blog/feed.rss",
    home: "https://stripe.com/blog",
  },
  {
    name: "Netflix Tech Blog",
    url: "https://netflixtechblog.com/feed",
    home: "https://netflixtechblog.com/",
  },
  {
    name: "Spotify Engineering",
    url: "https://engineering.atspotify.com/feed/",
    home: "https://engineering.atspotify.com/",
  },
  {
    name: "Meta Engineering",
    url: "https://engineering.fb.com/feed/",
    home: "https://engineering.fb.com/",
  },
  {
    name: "Fly.io",
    url: "https://fly.io/blog/feed.xml",
    home: "https://fly.io/blog/",
  },
  {
    name: "Supabase",
    url: "https://supabase.com/blog/rss.xml",
    home: "https://supabase.com/blog",
  },
  {
    name: "Simon Willison",
    url: "https://simonwillison.net/atom/everything/",
    home: "https://simonwillison.net/",
  },
  {
    name: "The Pragmatic Engineer",
    url: "https://blog.pragmaticengineer.com/rss/",
    home: "https://blog.pragmaticengineer.com/",
  },
  {
    name: "Julia Evans",
    url: "https://jvns.ca/atom.xml",
    home: "https://jvns.ca/",
  },
] as const;

type BlogPost = {
  feed: string;
  home: string;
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
    const excerpt = cleanText(rawContent, 1800, 40);
    if (!excerpt) continue;
    posts.push({
      feed: feed.name,
      home: feed.home,
      title,
      url,
      publishedAt: published.toISOString(),
      excerpt,
      key: `blog:${url}`,
    });
  }
  return posts;
}

async function fetchBlogPosts(limit: number): Promise<BlogPost[]> {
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

  return [...byFeed.values()]
    .sort((a, b) => {
      // Keep YC in the mix when it has an unused post, then favour recency.
      if (a.feed === "Y Combinator" && b.feed !== "Y Combinator") return -1;
      if (b.feed === "Y Combinator" && a.feed !== "Y Combinator") return 1;
      return (
        new Date(b.publishedAt).getTime() - new Date(a.publishedAt).getTime()
      );
    })
    .slice(0, limit);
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
- No invented benchmarks, dates, quotes or claims.
- No markdown, no bullets.

Output valid JSON only:
{"cards":[{"postIndex":0,"title":"...","summary":"...","detail":"...","example":"..."}]}
Return one card for every post, in order.`;

  const sourceBlock = posts.map((post, index) => ({
    index,
    publication: post.feed,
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

