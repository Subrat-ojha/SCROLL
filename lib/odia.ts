import * as cheerio from "cheerio";
import type { GeneratedFact } from "./ai";
import { getUsedWikiTitles, insertFacts } from "./feed";
import { shortHash, slugify } from "./utils";

const WS_API = "https://or.wikisource.org/w/api.php";
const WP_API = "https://or.wikipedia.org/w/api.php";
const WS_HOME = "https://or.wikisource.org";
const UA = "Mozilla/5.0 (compatible; ScrollFacts/1.0)";
const MAX_BATCH = 10;

const POEM_TERMS = [
  "କବିତା",
  "ଓଡ଼ିଆ କବିତା",
  "କବିତା କଲ୍ଲୋଳିନୀ",
  "ଚାଟ ଇଚ୍ଛାବତୀ",
  "ରାଧାନାଥ ରାୟ",
  "ଗଙ୍ଗାଧର ମେହେର",
  "ଜଗନ୍ନାଥ ଦାସ",
];
const STORY_CATEGORIES = [
  "ଶ୍ରେଣୀ:ଓଡ଼ିଆ କ୍ଷୁଦ୍ରଗଳ୍ପ",
  "ଶ୍ରେଣୀ:ଫକୀର ମୋହନ ସେନାପତିଙ୍କ କ୍ଷୁଦ୍ରଗଳ୍ପ",
  "ଶ୍ରେଣୀ:ଓଡ଼ିଆ ଉପନ୍ୟାସ",
  "ଶ୍ରେଣୀ:ଉପନ୍ୟାସ",
];

const ODISHA_HINTS = [
  "ଓଡ଼ିଶା",
  "ଓଡିଶା",
  "ଭୁବନେଶ୍ୱର",
  "କଟକ",
  "ପୁରୀ",
  "ଗଞ୍ଜାମ",
  "ସମ୍ବଲପୁର",
  "ବାଲେଶ୍ୱର",
  "ଭଦ୍ରକ",
  "ଯାଜପୁର",
  "ଢେଙ୍କାନାଳ",
  "ଝାରସୁଗୁଡ଼ା",
  "କୋରାପୁଟ",
  "ମୟୂରଭଞ୍ଜ",
];

const ODIA_LITERATURE_URL =
  "https://or.wikipedia.org/wiki/%E0%AC%93%E0%AC%A1%E0%AC%BC%E0%AC%BF%E0%AC%86_%E0%AC%B8%E0%AC%BE%E0%AC%B9%E0%AC%BF%E0%AC%A4%E0%AD%8D%E0%AD%9F";

const FRONT_MATTER =
  /^(ପ୍ରକାଶକ|ମୁଦ୍ରଣ|ମୂଲ୍ୟ|ପ୍ରଥମ ସଂସ୍କରଣ|ପ୍ରଚ୍ଛଦପଟ୍ଟ|ଅଳଂକରଣ|ସମ୍ପାଦନା|ଗଳ୍ପ ସଂକଳନ|କବିତା ସଂକଳନ|ଗାଳ୍ପିକ|କବୀ|ଲେଖକ|ପ୍ରକାଶନ|ସତ୍ତ୍ୱାଧିକାର|ମୁଦ୍ରଣକାରୀ|ପ୍ରଥମ ପ୍ରକାଶନ)/;

function trimFrontMatter(text: string) {
  const lines = text.split("\n");
  let last = -1;
  for (let index = 0; index < Math.min(lines.length, 40); index++) {
    if (FRONT_MATTER.test(lines[index])) last = index;
  }
  if (last === -1) return text;
  return lines.slice(last + 1).join("\n").trim();
}

// The two Odia-language news desks that publish usable RSS feeds. OdishaTV is
// deliberately left out: its feed is English, which would break the full-Odia
// shape of the field.
const NEWS_FEEDS = [
  {
    name: "ଧରିତ୍ରୀ",
    url: "https://www.dharitri.com/feed/",
    home: "https://www.dharitri.com/",
  },
  {
    name: "ଓଡ଼ିଶା ଭାସ୍କର",
    url: "https://odishabhaskar.com/feed/",
    home: "https://odishabhaskar.com/",
  },
] as const;

// Public Odia literary feeds and shayari pages. Feeds carry full HTML or plain
// text; pages are scraped for Odia-script verse blocks. Romanized and
// non-Odia lines are rejected by the extractor.
const SHAYARI_FEEDS = [
  {
    name: "ଓଡ଼ିଆ ସାହିତ୍ୟ",
    url: "https://odiasahitya.com/feed/",
    home: "https://odiasahitya.com/",
  },
  {
    name: "ଆମେ ଓଡ଼ିଆ",
    url: "https://ameodia.com/feed/",
    home: "https://ameodia.com/",
  },
  {
    name: "ଶୁଭପଲ୍ଲବ",
    url: "https://radio.shubhapallaba.in/qt-series/odia-poems/feed/",
    home: "https://radio.shubhapallaba.in/",
  },
] as const;

const SHAYARI_PAGES = [
  {
    name: "ଓଡ଼ିଆ ଶାୟରୀ",
    url: "https://abcjournel.com/sad-odia-shayari/",
    home: "https://abcjournel.com/",
  },
  {
    name: "ଓଡ଼ିଆ ଶାୟରୀ",
    url: "https://classyshayari.com/odia-love",
    home: "https://classyshayari.com/",
  },
  {
    name: "ଓଡ଼ିଆ ଶାୟରୀ",
    url: "https://loveshayarian.com/odia-love-shayari/",
    home: "https://loveshayarian.com/",
  },
  {
    name: "ଓଡ଼ିଆ ଶାୟରୀ",
    url: "https://www.odiasayari.com/odia-love-shayari/",
    home: "https://www.odiasayari.com/",
  },
  {
    name: "ଓଡ଼ିଆ ଶାୟରୀ",
    url: "https://www.odiasayari.com/odia-sad-shayari/",
    home: "https://www.odiasayari.com/",
  },
  {
    name: "ଓଡ଼ିଆ ଶାୟରୀ",
    url: "https://www.odiasayari.com/odia-emotional-shayari",
    home: "https://www.odiasayari.com/",
  },
  {
    name: "ଓଡ଼ିଆ ଶାୟରୀ",
    url: "https://www.odiasayari.com/odia-attitude-shayari",
    home: "https://www.odiasayari.com/",
  },
  {
    name: "ଓଡ଼ିଆ ଶାୟରୀ",
    url: "https://www.odiasayari.com/odia-life-shayari/",
    home: "https://www.odiasayari.com/",
  },
  {
    name: "ଓଡ଼ିଆ ଶାୟରୀ",
    url: "https://nijuktiodisha.in/category/odia-shayari",
    home: "https://nijuktiodisha.in/",
  },
] as const;

export type OdiaKind = "poem" | "story" | "news" | "shayari";

type Source = { title: string; url: string; publisher: string };

type WsResult = {
  pageid: number;
  title: string;
};

type OdiaItem = {
  kind: OdiaKind;
  title: string;
  author: string | null;
  outlet: string | null;
  url: string;
  key: string;
  text: string;
  context: string;
  sources: Source[];
  publishedAt?: string;
};

type OdiaCard = {
  itemIndex: number | string;
  title: string;
  summary: string;
  detail: string;
  example?: string;
};

export type OdiaFact = GeneratedFact & { odiaKind?: OdiaKind };

function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function hasOdia(value: string) {
  return /[\u0B00-\u0B7F]/.test(value);
}

function isFullOdia(value: string) {
  return (
    hasOdia(value) &&
    !/[A-Za-z\u0900-\u0963\u0966-\u097F]/.test(value)
  );
}

function cleanText(value: unknown, max: number, min = 15) {
  if (typeof value !== "string") return null;
  const text = value
    .replace(/<[^>]+>/g, " ")
    .replace(/&[a-z#0-9]+;/gi, " ")
    .replace(/\s+/g, " ")
    .trim();
  if (text.length < min) return null;
  return text.length <= max ? text : `${text.slice(0, max).trim()}…`;
}

function cleanVerse(value: string, max = 600, min = 12) {
  const lines = value
    .replace(/\r\n?/g, "\n")
    .split("\n")
    .map((line) => line.replace(/\s+/g, " ").trim())
    .filter(Boolean);
  if (lines.length < 2 || lines.length > 10) return null;
  if (lines.some((line) => line.length > 120)) return null;
  const text = lines.join("\n");
  if (text.length < min || text.length > max) return null;
  return text;
}

function extractOdiaVerses(html: string, limit = 80) {
  if (!html.trim()) return [];
  const removable =
    "script, style, noscript, nav, header, footer, aside, form, button, figure, iframe, audio, video, .sharedaddy, .jp-relatedposts, .wpcnt, .comments, #comments, .comment-list, .sidebar";
  const $ = cheerio.load(html);
  $(removable).remove();
  const verses: string[] = [];
  const seen = new Set<string>();
  const push = (value: string) => {
    const verse = cleanVerse(value);
    if (!verse || !isFullOdia(verse) || seen.has(verse)) return false;
    if (verse.split("\n").some((line) => line.length < 2)) return false;
    seen.add(verse);
    verses.push(verse);
    return verses.length >= limit;
  };
  let full = false;
  $("p, blockquote, pre, li").each((_, element) => {
    if (full) return;
    const node = $(element).clone();
    node.find("br").replaceWith("\n");
    if (push(node.text())) full = true;
  });
  if (!full) {
    const $raw = cheerio.load(html);
    $raw(removable).remove();
    $raw("p, blockquote, pre, li, h1, h2, h3, h4, h5, h6").remove();
    $raw("br").replaceWith("\n");
    const raw = ($raw("body").text() || $raw.root().text()).replace(
      /\r\n?/g,
      "\n",
    );
    for (const group of raw.split(/\n\s*\n+/)) {
      if (push(group)) break;
    }
  }
  return verses;
}

function cleanOdiaText(value: string, max: number) {
  return value
    .replace(/\r/g, "")
    .split("\n")
    .map((line) => line.replace(/[ \t]+/g, " ").trim())
    .filter(Boolean)
    .join("\n")
    .replace(/\n{3,}/g, "\n\n")
    .slice(0, max)
    .trim();
}

function safeSlug(title: string, kind: OdiaKind, key: string) {
  const base = slugify(title) || `odia-${kind}`;
  return `${base}-${shortHash(key)}`;
}

let lastWikimediaAt = 0;

async function throttleWikimedia(url: string) {
  try {
    const host = new URL(url).hostname;
    if (!host.endsWith("wikipedia.org") && !host.endsWith("wikisource.org")) {
      return;
    }
    const wait = 220 - (Date.now() - lastWikimediaAt);
    if (wait > 0) await sleep(wait);
    lastWikimediaAt = Date.now();
  } catch {
    // A malformed URL will fail at fetch instead.
  }
}

async function getJson(url: string, timeout = 15_000): Promise<unknown> {
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      await throttleWikimedia(url);
      const response = await fetch(url, {
        headers: { Accept: "application/json", "User-Agent": UA },
        signal: AbortSignal.timeout(timeout),
      });
      if (response.status === 429 || response.status >= 500) {
        await sleep(700 * (attempt + 1));
        continue;
      }
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      return await response.json();
    } catch (error) {
      if (attempt === 2) throw error;
      await sleep(500 * (attempt + 1));
    }
  }
  throw new Error("Request failed");
}

function apiUrl(base: string, params: Record<string, string>) {
  const url = new URL(base);
  for (const [key, value] of Object.entries(params)) {
    url.searchParams.set(key, value);
  }
  return url.toString();
}

async function wsSearch(term: string, limit: number): Promise<WsResult[]> {
  const data = (await getJson(
    apiUrl(WS_API, {
      action: "query",
      list: "search",
      srsearch: term,
      srnamespace: "0",
      srlimit: String(limit),
      srsort: "random",
      format: "json",
    }),
  )) as {
    query?: { search?: Array<{ pageid?: number; title?: string }> };
  };
  return (data.query?.search ?? [])
    .filter(
      (item): item is { pageid: number; title: string } =>
        Number.isInteger(item.pageid) && typeof item.title === "string",
    )
    .map((item) => ({ pageid: item.pageid, title: item.title }))
    .filter(
      (item) =>
        !item.title.includes(":") &&
        item.title !== "ପ୍ରଧାନ ପୃଷ୍ଠା" &&
        item.title.length > 2,
    );
}

function extractPage(html: string) {
  const $ = cheerio.load(html);
  const author = $(".headerRaw #header_author_text")
    .text()
    .replace(/\s+/g, " ")
    .trim();
  const sectionTitle = $(".headerRaw #header_section_text")
    .text()
    .replace(/\s+/g, " ")
    .trim();
  const bookTitle = $(".headerRaw #header_title_text")
    .text()
    .replace(/\s+/g, " ")
    .trim();

  $(
    ".headerRaw, .ws-noexport, table, style, script, sup.reference, .mw-editsection, .catlinks, .printfooter, .noprint, .navbox, .metadata",
  ).remove();

  const root = $(".mw-parser-output").first().length
    ? $(".mw-parser-output").first()
    : $("body");

  root.find("br").replaceWith("\n");
  root.find("p, li, div.poem, div.prp, h1, h2, h3, h4, blockquote").each(
    (_, element) => {
      $(element).append("\n");
    },
  );

  const text = trimFrontMatter(cleanOdiaText(root.text(), 5_000));
  return {
    text,
    author: author || null,
    displayTitle: sectionTitle || bookTitle || null,
  };
}

async function wsPage(result: WsResult, kind: OdiaKind) {
  try {
    const data = (await getJson(
      apiUrl(WS_API, {
        action: "parse",
        pageid: String(result.pageid),
        prop: "text",
        format: "json",
      }),
      20_000,
    )) as {
      parse?: {
        title?: string;
        text?: { "*"?: string };
      };
    };
    const html = data.parse?.text?.["*"];
    if (!html) return null;
    const extracted = extractPage(html);
    if (extracted.text.length < 80) return null;
    if (kind === "poem") {
      // Anonymous Wikisource pages are often essays, obituaries or collection
      // front matter rather than poems. Keep authored verse only.
      if (!extracted.author) return null;
      const verseLines = extracted.text
        .split("\n")
        .map((line) => line.trim())
        .filter((line) => /[।॥]$/.test(line));
      const shortVerseLines = verseLines.filter(
        (line) => line.length <= 64,
      ).length;
      if (shortVerseLines < 2) return null;
    }

    const pageTitle = data.parse?.title ?? result.title;
    const title =
      extracted.displayTitle?.trim() ||
      pageTitle.split("/").pop()?.trim() ||
      result.title;
    const url = `${WS_HOME}/wiki/${encodeURIComponent(
      pageTitle.replaceAll(" ", "_"),
    )}`;

    return {
      kind,
      title,
      author: extracted.author,
      outlet: null,
      url,
      key: `orws:${kind}:${result.pageid}`,
      text: extracted.text,
      context: "",
      sources: [
        {
          title: `ଓଡ଼ିଆ ଉଇକିସ୍ରୋତ: ${pageTitle}`,
          url,
          publisher: "ଓଡ଼ିଆ ଉଇକିସ୍ରୋତ",
        },
        {
          title: "ଓଡ଼ିଆ ସାହିତ୍ୟ (ଓଡ଼ିଆ ଉଇକିପିଡ଼ିଆ)",
          url: ODIA_LITERATURE_URL,
          publisher: "ଓଡ଼ିଆ ଉଇକିପିଡ଼ିଆ",
        },
      ],
    } satisfies OdiaItem;
  } catch {
    return null;
  }
}

async function fetchWsItems(
  terms: string[],
  kind: OdiaKind,
  wanted: number,
  used: Set<string>,
): Promise<OdiaItem[]> {
  const found: OdiaItem[] = [];
  const seen = new Set<string>();
  let fetched = 0;
  const maxPages = Math.min(30, wanted * 4);

  for (const term of terms) {
    if (found.length >= wanted || fetched >= maxPages) break;
    let results: WsResult[] = [];
    try {
      results = await wsSearch(term, Math.min(25, wanted * 4 + 6));
    } catch {
      continue;
    }

    for (let index = 0; index < results.length; index += 3) {
      if (found.length >= wanted || fetched >= maxPages) break;
      const batch = results.slice(index, index + 3);
      fetched += batch.length;
      const pages = await Promise.all(
        batch.map((result) => wsPage(result, kind)),
      );
      for (const page of pages) {
        if (!page) continue;
        if (used.has(page.key) || seen.has(page.key)) continue;
        seen.add(page.key);
        found.push(page);
        if (found.length >= wanted) break;
      }
      await sleep(320);
    }
  }

  return found;
}

async function wpCategoryMembers(category: string, limit = 100) {
  try {
    const data = (await getJson(
      apiUrl(WP_API, {
        action: "query",
        list: "categorymembers",
        cmtitle: category,
        cmnamespace: "0",
        cmlimit: String(limit),
        format: "json",
      }),
    )) as {
      query?: {
        categorymembers?: Array<{ pageid?: number; title?: string }>;
      };
    };
    return (data.query?.categorymembers ?? []).filter(
      (item): item is { pageid: number; title: string } =>
        Number.isInteger(item.pageid) &&
        typeof item.title === "string" &&
        !item.title.includes(":") &&
        item.title.length > 2,
    );
  } catch {
    return [];
  }
}

async function wpPage(result: WsResult, kind: OdiaKind) {
  try {
    const data = (await getJson(
      apiUrl(WP_API, {
        action: "parse",
        pageid: String(result.pageid),
        prop: "text",
        format: "json",
      }),
      20_000,
    )) as {
      parse?: { title?: string; text?: { "*"?: string } };
    };
    const html = data.parse?.text?.["*"];
    if (!html) return null;
    const extracted = extractPage(html);
    if (extracted.text.length < 420) return null;
    if (
      !/(ଗଳ୍ପ|ଉପନ୍ୟାସ|କାହାଣୀ|ଲେଖକ|ରଚନା|ଚରିତ୍ର)/.test(
        extracted.text.slice(0, 2_500),
      )
    ) {
      return null;
    }

    const pageTitle = data.parse?.title ?? result.title;
    const url = `https://or.wikipedia.org/wiki/${encodeURIComponent(
      pageTitle.replaceAll(" ", "_"),
    )}`;
    return {
      kind,
      title: pageTitle,
      author: null,
      outlet: null,
      url,
      key: `orwp:story:${result.pageid}`,
      text: extracted.text,
      context: "",
      sources: [
        {
          title: `ଓଡ଼ିଆ ଉଇକିପିଡ଼ିଆ: ${pageTitle}`,
          url,
          publisher: "ଓଡ଼ିଆ ଉଇକିପିଡ଼ିଆ",
        },
        {
          title: "ଓଡ଼ିଆ ସାହିତ୍ୟ (ଓଡ଼ିଆ ଉଇକିପିଡ଼ିଆ)",
          url: ODIA_LITERATURE_URL,
          publisher: "ଓଡ଼ିଆ ଉଇକିପିଡ଼ିଆ",
        },
      ],
    } satisfies OdiaItem;
  } catch {
    return null;
  }
}

async function fetchOdiaStories(wanted: number, used: Set<string>) {
  const found: OdiaItem[] = [];
  const seen = new Set<string>();
  const candidates: WsResult[] = [];

  for (const category of STORY_CATEGORIES) {
    const members = await wpCategoryMembers(category);
    for (const member of members) {
      if (seen.has(String(member.pageid))) continue;
      seen.add(String(member.pageid));
      candidates.push(member);
    }
    await sleep(250);
  }

  candidates.sort(() => Math.random() - 0.5);
  const maxPages = Math.min(24, wanted * 4);
  for (let index = 0; index < candidates.length && index < maxPages; index += 3) {
    if (found.length >= wanted) break;
    const batch = candidates.slice(index, index + 3);
    const pages = await Promise.all(
      batch.map((candidate) => wpPage(candidate, "story")),
    );
    for (const page of pages) {
      if (!page) continue;
      if (used.has(page.key) || found.some((item) => item.key === page.key)) {
        continue;
      }
      found.push(page);
      if (found.length >= wanted) break;
    }
    await sleep(320);
  }

  return found;
}

type WpSummary = {
  title?: string;
  extract?: string;
  content_urls?: { desktop?: { page?: string } };
};

async function wpSummary(title: string): Promise<WpSummary | null> {
  try {
    const data = (await getJson(
      `https://or.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(
        title.replaceAll(" ", "_"),
      )}?redirect=true`,
    )) as WpSummary;
    if (!data.extract || data.extract.length < 40) return null;
    return data;
  } catch {
    return null;
  }
}

const authorCache = new Map<
  string,
  { context: string; sources: Source[] }
>();

async function authorContext(author: string | null) {
  if (!author) return { context: "", sources: [] as Source[] };
  const name = author
    .replace(/^(ଲେଖକ|ଲେଖିକା|କବି)\s*[:：]\s*/, "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 80);
  if (!name) return { context: "", sources: [] as Source[] };

  const cached = authorCache.get(name);
  if (cached) return cached;

  const summary = await wpSummary(name);
  const sources: Source[] = [];
  const context: string[] = [];

  if (summary?.extract) {
    context.push(summary.extract);
    if (summary.content_urls?.desktop?.page) {
      sources.push({
        title: `${summary.title ?? name} (ଓଡ଼ିଆ ଉଇକିପିଡ଼ିଆ)`,
        url: summary.content_urls.desktop.page,
        publisher: "ଓଡ଼ିଆ ଉଇକିପିଡ଼ିଆ",
      });
    }
  }

  const result = {
    context: context.join("\n\n").slice(0, 1_500),
    sources,
  };
  authorCache.set(name, result);
  return result;
}

type NewsItem = {
  title: string;
  link: string;
  publishedAt: Date | null;
  text: string;
};

function parseFeed(xml: string) {
  const $ = cheerio.load(xml, { xmlMode: true });
  const items: NewsItem[] = [];
  $("item").each((_, element) => {
    const item = $(element);
    const title = cleanText(item.find("title").first().text(), 240, 6);
    const link = item.find("link").first().text().trim();
    const rawDate = item.find("pubDate").first().text().trim();
    const rawText =
      item.find("content\\:encoded").first().text() ||
      item.find("description").first().text();
    const text = cleanText(rawText, 2_600, 80);
    if (!title || !link || !text) return;
    const published = rawDate ? new Date(rawDate) : null;
    items.push({
      title,
      link,
      publishedAt:
        published && !Number.isNaN(published.getTime()) ? published : null,
      text,
    });
  });
  return items;
}

async function fetchNewsItem(
  item: NewsItem,
  feed: (typeof NEWS_FEEDS)[number],
): Promise<OdiaItem | null> {
  if (!hasOdia(item.title)) return null;
  if (!/^https?:\/\//i.test(item.link)) return null;
  if (
    item.publishedAt &&
    Date.now() - item.publishedAt.getTime() > 72 * 60 * 60 * 1_000
  ) {
    return null;
  }

  return {
    kind: "news",
    title: item.title,
    author: null,
    outlet: feed.name,
    url: item.link,
    key: `odia-news:${item.link}`,
    text: item.text,
    context: [
      `${feed.name} ପ୍ରକାଶିତ`,
      item.publishedAt
        ? `ତାରିଖ ${item.publishedAt.toISOString().slice(0, 10)}`
        : "ଆଜି",
    ].join(" "),
    sources: [
      {
        title: item.title,
        url: item.link,
        publisher: feed.name,
      },
      {
        title: `${feed.name} ମୁଖ୍ୟପୃଷ୍ଠା`,
        url: feed.home,
        publisher: feed.name,
      },
    ],
    publishedAt: item.publishedAt?.toISOString(),
  };
}

async function fetchOdiaNews(wanted: number, used: Set<string>) {
  const found: OdiaItem[] = [];
  const seen = new Set<string>();

  const results = await Promise.allSettled(
    NEWS_FEEDS.map(async (feed) => {
      const response = await fetch(feed.url, {
        headers: {
          Accept:
            "application/rss+xml, application/atom+xml, application/xml, text/xml",
          "User-Agent": UA,
        },
        signal: AbortSignal.timeout(18_000),
      });
      if (!response.ok) return [];
      return parseFeed(await response.text()).map((item) => ({ item, feed }));
    }),
  );

  const candidates: Array<{
    item: NewsItem;
    feed: (typeof NEWS_FEEDS)[number];
  }> = [];
  for (const result of results) {
    if (result.status === "fulfilled") candidates.push(...result.value);
  }

  const local = (item: NewsItem) => {
    const haystack = `${item.title} ${item.text}`;
    return ODISHA_HINTS.some((hint) => haystack.includes(hint)) ? 1 : 0;
  };
  candidates.sort((a, b) => {
    const localDifference = local(b.item) - local(a.item);
    if (localDifference !== 0) return localDifference;
    return (
      (b.item.publishedAt?.getTime() ?? 0) -
      (a.item.publishedAt?.getTime() ?? 0)
    );
  });

  for (const { item, feed } of candidates) {
    if (found.length >= wanted) break;
    const key = `odia-news:${item.link}`;
    if (used.has(key) || seen.has(key)) continue;
    const news = await fetchNewsItem(item, feed);
    if (!news) continue;
    seen.add(key);
    found.push(news);
  }

  return found;
}

async function fetchText(url: string, timeout = 18_000) {
  const response = await fetch(url, {
    headers: {
      Accept:
        "text/html,application/xhtml+xml,application/xml,text/xml,application/rss+xml,application/atom+xml",
      "User-Agent": UA,
    },
    signal: AbortSignal.timeout(timeout),
  });
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  return response.text();
}

function shayariKey(verse: string) {
  return `odia-shayari:${shortHash(verse.replace(/\s+/g, " ").trim())}`;
}

function makeShayariItem(options: {
  verse: string;
  articleTitle: string;
  articleUrl: string;
  sourceName: string;
  sourceHome: string;
  publishedAt?: string;
}): OdiaItem {
  const { verse } = options;
  const firstLine = verse.split("\n")[0].slice(0, 90);
  const pageTitle = options.articleTitle && isFullOdia(options.articleTitle)
    ? options.articleTitle.slice(0, 140)
    : firstLine;
  return {
    kind: "shayari",
    title: pageTitle,
    author: null,
    outlet: options.sourceName,
    url: options.articleUrl,
    key: shayariKey(verse),
    text: verse,
    context: pageTitle,
    sources: [
      {
        title: pageTitle,
        url: options.articleUrl,
        publisher: options.sourceName,
      },
      {
        title: options.sourceName,
        url: options.sourceHome,
        publisher: options.sourceName,
      },
    ],
    publishedAt: options.publishedAt,
  };
}

async function fetchShayariFeed(feed: (typeof SHAYARI_FEEDS)[number]) {
  const xml = await fetchText(feed.url);
  const $ = cheerio.load(xml, { xmlMode: true });
  const nodes = $("item").length
    ? $("item").toArray()
    : $("entry").toArray();
  const items: OdiaItem[] = [];
  for (const node of nodes.slice(0, 15)) {
    const element = $(node);
    const articleTitle = element.find("title").first().text().trim();
    const linkElement = element.find("link").first();
    const articleUrl = (
      linkElement.attr("href") ?? linkElement.text()
    ).trim();
    if (!articleUrl) continue;
    const content =
      element.find("content\\:encoded").first().text() ||
      element.find("content").first().text() ||
      element.find("description").first().text() ||
      element.find("summary").first().text();
    if (!content) continue;
    const rawDate =
      element.find("pubDate").first().text() ||
      element.find("published").first().text() ||
      element.find("updated").first().text();
    const published = rawDate ? new Date(rawDate) : null;
    const publishedAt =
      published && !Number.isNaN(published.getTime())
        ? published.toISOString()
        : undefined;
    for (const verse of extractOdiaVerses(content)) {
      items.push(
        makeShayariItem({
          verse,
          articleTitle,
          articleUrl,
          sourceName: feed.name,
          sourceHome: feed.home,
          publishedAt,
        }),
      );
    }
  }
  return items;
}

async function fetchShayariPage(page: (typeof SHAYARI_PAGES)[number]) {
  const html = await fetchText(page.url);
  const $ = cheerio.load(html);
  const articleTitle =
    $("title").first().text().trim() || $("h1").first().text().trim();
  return extractOdiaVerses(html).map((verse) =>
    makeShayariItem({
      verse,
      articleTitle,
      articleUrl: page.url,
      sourceName: page.name,
      sourceHome: page.home,
    }),
  );
}

async function fetchOdiaShayariSources(
  wanted: number,
  used: Set<string>,
): Promise<OdiaItem[]> {
  if (wanted <= 0) return [];
  const [pageResults, feedResults] = await Promise.all([
    Promise.allSettled(
      SHAYARI_PAGES.map((page) => fetchShayariPage(page)),
    ),
    Promise.allSettled(SHAYARI_FEEDS.map((feed) => fetchShayariFeed(feed))),
  ]);
  const lists: OdiaItem[][] = [];
  for (const result of pageResults) {
    if (result.status === "fulfilled" && result.value.length) {
      lists.push(result.value);
    }
  }
  for (const result of feedResults) {
    if (result.status === "fulfilled" && result.value.length) {
      lists.push(result.value);
    }
  }

  const picked: OdiaItem[] = [];
  const seen = new Set(used);
  for (let index = 0; picked.length < wanted; index++) {
    let progressed = false;
    for (const list of lists) {
      if (index >= list.length) continue;
      progressed = true;
      const item = list[index];
      if (seen.has(item.key)) continue;
      seen.add(item.key);
      picked.push(item);
      if (picked.length >= wanted) break;
    }
    if (!progressed) break;
  }
  return picked;
}

function splitQuotas(total: number) {
  return { shayari: Math.max(0, total), poem: 0, story: 0, news: 0 };
}

function parseModelJson(text: string) {
  const cleaned = text
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/\s*```$/i, "")
    .trim();
  const start = cleaned.indexOf("{");
  const end = cleaned.lastIndexOf("}");
  if (start === -1 || end <= start) throw new Error("No JSON in reply");
  return JSON.parse(cleaned.slice(start, end + 1)) as { cards?: OdiaCard[] };
}

async function callOdiaModel(items: OdiaItem[], startIndex = 0) {
  const apiKey = process.env.LLM_API_KEY;
  const baseUrl = (process.env.LLM_BASE_URL ?? "").replace(/\/$/, "");
  const model = process.env.LLM_MODEL ?? "glm-5.3-flash";
  if (!apiKey || !baseUrl) throw new Error("LLM is not configured");

  const system = `You are the Odia desk writer for SCROLL, a personal reading app. Turn Odia poems, short stories and current news into short cards written completely in Odia.

Write every output value entirely in Odia script (ଓଡ଼ିଆ). Do not use English anywhere in the card text: no English words, no English translations, no glosses, no Latin letters at all in title, summary, detail or example.

For each item:
- title: the Odia title or headline only. Keep poems and stories under 90 characters; keep news headlines under 150. Never put an English title or translation.
- summary: 20-32 Odia words. One concrete image, turn, fact or consequence. Do not start with a definition and do not repeat the title.
- detail: 45-70 Odia words. For poems, name the poet and explain one image or formal move. For stories, explain the turn, theme or voice. For news, say what happened and why it matters in Odisha. For shayari, explain the mood, image or turn without inventing a poet or attribution.
- example: copy the most vivid Odia line or sentence from the supplied text (10-170 characters). Do not translate it and do not add any English. For news, use a key quoted Odia sentence if one is present; otherwise copy the Odia headline. For shayari, the supplied verse is attached as the example unchanged; return any line of it here.
- If the source contains an English acronym, name or number word, write it in Odia script instead. Do not use Latin letters anywhere in the output values.
- Use only the supplied text and context. Never invent dates, names, numbers or quotes.
- Keep the Odia script exactly as supplied. No markdown, no bullets, no headings.

Output valid JSON only:
{"cards":[{"itemIndex":0,"title":"...","summary":"...","detail":"...","example":"..."}]}
Return exactly one card per item, in order.`;

  const sourceBlock = items.map((item, index) => ({
    index: startIndex + index,
    kind: item.kind,
    title: item.title,
    author: item.author,
    outlet: item.outlet,
    source: item.url,
    context: item.context.slice(0, 1_200),
    text: item.text.slice(0, 1_800),
  }));

  let lastError: unknown;
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const response = await fetch(`${baseUrl}/chat/completions`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${apiKey}`,
          "Content-Type": "application/json",
          "User-Agent": "scroll-facts/1.0",
          "x-opencode-session": `scroll-odia-${crypto.randomUUID()}`,
        },
        body: JSON.stringify({
          model,
          messages: [
            { role: "system", content: system },
            { role: "user", content: JSON.stringify(sourceBlock, null, 2) },
          ],
          temperature: 0.62,
          max_tokens: 6_500,
          response_format: { type: "json_object" },
        }),
        signal: AbortSignal.timeout(180_000),
      });
      if (!response.ok) {
        throw new Error(`Model request failed (${response.status})`);
      }
      const data = (await response.json()) as {
        choices?: Array<{ message?: { content?: string } }>;
      };
      const content = data.choices?.[0]?.message?.content;
      if (!content) throw new Error("Empty model reply");
      const parsed = parseModelJson(content);
      if (Array.isArray(parsed.cards) && parsed.cards.length) return parsed;
      throw new Error("Model returned no cards");
    } catch (error) {
      lastError = error;
      await sleep(900);
    }
  }
  throw lastError instanceof Error ? lastError : new Error("No Odia cards");
}

async function writeOdiaCards(items: OdiaItem[]) {
  // Odia tokenises heavily, so a 10-card JSON reply overflows the output cap.
  // Write in small batches, two calls at a time, and keep their global indexes.
  const batchSize = 3;
  const batches: Array<{ items: OdiaItem[]; start: number }> = [];
  for (let start = 0; start < items.length; start += batchSize) {
    batches.push({ items: items.slice(start, start + batchSize), start });
  }

  const cards: OdiaCard[] = [];
  let cursor = 0;
  const workers = Array.from(
    { length: Math.min(2, batches.length) },
    async () => {
      while (cursor < batches.length) {
        const batch = batches[cursor++];
        try {
          const parsed = await callOdiaModel(batch.items, batch.start);
          for (const [order, card] of (parsed.cards ?? []).entries()) {
            const itemIndex = Number(card.itemIndex);
            cards.push({
              ...card,
              itemIndex: Number.isInteger(itemIndex)
                ? itemIndex
                : batch.start + order,
            });
          }
        } catch (error) {
          console.error("odia batch", error);
        }
      }
    },
  );
  await Promise.all(workers);
  return { cards };
}

function cardsToFacts(parsed: { cards?: OdiaCard[] }, items: OdiaItem[]) {
  const facts: OdiaFact[] = [];
  for (const [order, card] of (parsed.cards ?? []).entries()) {
    const itemIndex = Number(card.itemIndex);
    const item =
      items[Number.isInteger(itemIndex) && items[itemIndex]
        ? itemIndex
        : order] ?? items[order];
    if (!item) continue;

    const title = cleanText(card.title, 190, 6);
    const summary = cleanText(card.summary, 320, 55);
    const detail = cleanText(card.detail, 760, 110);
    const example =
      item.kind === "shayari"
        ? cleanVerse(item.text)
        : cleanText(card.example, 460, 10);

    if (!title || !summary || !detail || !example) continue;
    if (![title, summary, detail, example].every(isFullOdia)) continue;

    const seen = new Set<string>();
    const sources = item.sources
      .filter((source) => {
        if (!source.url || seen.has(source.url)) return false;
        seen.add(source.url);
        return true;
      })
      .slice(0, 4)
      .map((source) => ({
        ...source,
        title: /[A-Za-z]/.test(source.title) ? title : source.title,
        publisher: /[A-Za-z]/.test(source.publisher)
          ? "ଓଡ଼ିଆ ସ୍ରୋତ"
          : source.publisher,
      }));
    if (sources.length < 2) continue;

    facts.push({
      slug: safeSlug(title, item.kind, item.key),
      category: "odia",
      title,
      summary,
      detail,
      example,
      sources,
      wikiTitle: item.key,
      createdAt: new Date(Date.now() - order * 45_000),
      odiaKind: item.kind,
    });
  }
  return facts;
}

async function hydrate(items: OdiaItem[]) {
  return Promise.all(
    items.map(async (item) => {
      if (item.kind !== "poem") return item;
      const author = await authorContext(item.author);
      return {
        ...item,
        context: [item.context, author.context].filter(Boolean).join("\n\n"),
        sources: [...item.sources, ...author.sources],
      };
    }),
  );
}

async function fallbackFacts(_limit: number): Promise<OdiaFact[]> {
  // The Odia field never falls back to English filler. If the live Odia
  // sources or the writer fail, it is better to file fewer cards.
  return [];
}

export async function previewOdiaSources(limit = MAX_BATCH) {
  const total = Math.min(MAX_BATCH, Math.max(0, Math.floor(Number(limit) || 0)));
  if (!total) return [];
  const quotas = splitQuotas(total);
  const used = new Set<string>();
  const [shayari, poems, stories, news] = await Promise.all([
    quotas.shayari
      ? fetchOdiaShayariSources(quotas.shayari, used).catch(() => [])
      : Promise.resolve([]),
    quotas.poem
      ? fetchWsItems(POEM_TERMS, "poem", quotas.poem, used).catch(() => [])
      : Promise.resolve([]),
    quotas.story
      ? fetchOdiaStories(quotas.story, used).catch(() => [])
      : Promise.resolve([]),
    quotas.news
      ? fetchOdiaNews(quotas.news, used).catch(() => [])
      : Promise.resolve([]),
  ]);
  return [...shayari, ...poems, ...stories, ...news].map((item) => ({
    kind: item.kind,
    title: item.title,
    author: item.author,
    outlet: item.outlet,
    url: item.url,
    text: item.text.slice(0, 240),
  }));
}

export async function generateOdiaFacts(
  limit = MAX_BATCH,
): Promise<OdiaFact[]> {
  const total = Math.min(MAX_BATCH, Math.max(0, Math.floor(Number(limit) || 0)));
  if (!total) return [];

  const quotas = splitQuotas(total);
  const used = await getUsedWikiTitles();

  const [shayari, poems, stories, news] = await Promise.all([
    quotas.shayari
      ? fetchOdiaShayariSources(quotas.shayari + 4, used).catch(() => [])
      : Promise.resolve([]),
    quotas.poem
      ? fetchWsItems(POEM_TERMS, "poem", quotas.poem + 4, used).catch(
          () => [],
        )
      : Promise.resolve([]),
    quotas.story
      ? fetchOdiaStories(quotas.story + 4, used).catch(() => [])
      : Promise.resolve([]),
    quotas.news
      ? fetchOdiaNews(quotas.news + 4, used).catch(() => [])
      : Promise.resolve([]),
  ]);

  const picked: OdiaItem[] = [
    ...shayari.slice(0, quotas.shayari),
    ...poems.slice(0, quotas.poem),
    ...stories.slice(0, quotas.story),
    ...news.slice(0, quotas.news),
  ];
  const leftovers: OdiaItem[] = [
    ...shayari.slice(quotas.shayari),
    ...poems.slice(quotas.poem),
    ...stories.slice(quotas.story),
    ...news.slice(quotas.news),
  ];
  while (picked.length < total && leftovers.length) {
    picked.push(leftovers.shift()!);
  }

  if (!picked.length) {
    return fallbackFacts(total);
  }

  const hydrated = await hydrate(picked);
  try {
    const parsed = await writeOdiaCards(hydrated);
    const facts = cardsToFacts(parsed, hydrated);
    return facts.length ? facts : fallbackFacts(total);
  } catch (error) {
    console.error("odia cards", error);
    return fallbackFacts(total);
  }
}

export async function topUpOdiaDaily(total = MAX_BATCH) {
  try {
    const facts = await generateOdiaFacts(total);
    const inserted = await insertFacts(facts);
    return {
      inserted: inserted.length,
      titles: inserted.map((fact) => fact.title),
      shayari: facts.filter((fact) => fact.odiaKind === "shayari").length,
      poems: facts.filter((fact) => fact.odiaKind === "poem").length,
      stories: facts.filter((fact) => fact.odiaKind === "story").length,
      news: facts.filter((fact) => fact.odiaKind === "news").length,
      fallback: facts.filter((fact) => !fact.odiaKind).length,
    };
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    console.error("odia topup", message);
    return {
      inserted: 0,
      titles: [] as string[],
      shayari: 0,
      poems: 0,
      stories: 0,
      news: 0,
      fallback: 0,
      error: message,
    };
  }
}
