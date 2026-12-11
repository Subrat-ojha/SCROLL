import * as cheerio from "cheerio";

export type ResearchSource = {
  kind: "overview" | "paper" | "reference" | "book";
  title: string;
  publisher: string;
  url: string;
  excerpt: string;
};

const UA = "ScrollFacts/1.0 (personal fact-reading app)";

function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function get(url: string, timeout = 15_000) {
  return fetch(url, {
    headers: { Accept: "application/json", "User-Agent": UA },
    signal: AbortSignal.timeout(timeout),
  });
}

function cleanText(value: string, max: number) {
  return value
    .replace(/<[^>]+>/g, " ")
    .replace(/&[a-z]+;/gi, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, max);
}

function publisherFor(hostname: string) {
  const host = hostname.replace(/^www\./, "");
  if (host === "doi.org") return "Journal article";
  if (host === "books.google.com") return "Book";
  if (host === "jstor.org") return "JSTOR";
  if (host.endsWith("worldcat.org")) return "WorldCat";
  if (host.endsWith("web.archive.org")) return "Internet Archive";
  if (host.endsWith("ncbi.nlm.nih.gov")) return "PubMed";
  if (host.endsWith("nature.com")) return "Nature";
  if (host.endsWith("science.org")) return "Science";
  if (host.endsWith("sciencedirect.com")) return "ScienceDirect";
  if (host === "archive.org") return "Internet Archive";
  return host;
}

function relevanceScore(title: string, abstract: string, query: string) {
  const q = query.toLowerCase().replace(/\s+/g, " ").trim();
  const t = title.toLowerCase();
  const a = abstract.toLowerCase();
  const terms = q
    .split(/\W+/)
    .filter((term) => term.length > 3 && !["effect", "theory"].includes(term));
  let score = 0;
  if (t === q) score += 100;
  else if (t.includes(q)) score += 45;
  for (const term of terms) {
    if (t.includes(term)) score += 8;
    if (a.includes(term)) score += 1;
  }
  score += abstract.length > 120 ? 4 : 0;
  score -= Math.min(8, title.length / 40);
  return score;
}

async function wikiOverview(title: string): Promise<ResearchSource | null> {
  const url = `https://en.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(
    title.replaceAll(" ", "_"),
  )}?redirect=true`;
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const response = await get(url);
      if (response.status === 429 || response.status >= 500) {
        await sleep(700 * (attempt + 1));
        continue;
      }
      if (!response.ok) return null;
      const data = (await response.json()) as {
        title?: string;
        extract?: string;
        type?: string;
        content_urls?: { desktop?: { page?: string } };
      };
      if (!data.extract || data.extract.length < 80) return null;
      if (data.type === "disambiguation") return null;
      return {
        kind: "overview",
        title: data.title ?? title,
        publisher: "Wikipedia, The Free Encyclopedia",
        url:
          data.content_urls?.desktop?.page ??
          `https://en.wikipedia.org/wiki/${encodeURIComponent(
            title.replaceAll(" ", "_"),
          )}`,
        excerpt: data.extract.slice(0, 1600),
      };
    } catch {
      await sleep(500 * (attempt + 1));
    }
  }
  return null;
}

async function wikiReferences(title: string): Promise<ResearchSource[]> {
  const url = `https://en.wikipedia.org/api/rest_v1/page/html/${encodeURIComponent(
    title.replaceAll(" ", "_"),
  )}`;
  try {
    const response = await get(url, 20_000);
    if (!response.ok) return [];
    const html = await response.text();
    const $ = cheerio.load(html);
    const found: ResearchSource[] = [];
    const seenHosts = new Set<string>();

    $("ol.mw-references li").each((_, element) => {
      if (found.length >= 3) return;
      const item = $(element);
      item.find("style, script").remove();
      const links = item.find("a.external, a.extiw").toArray();
      for (const link of links) {
        const href = $(link).attr("href");
        if (!href || !/^https?:\/\//i.test(href)) continue;
        const parsed = new URL(href);
        const host = parsed.hostname.replace(/^www\./, "");
        if (
          host.includes("wikipedia.org") ||
          host.includes("wikimedia.org") ||
          host.includes("wikidata.org") ||
          host.includes("google.com")
        ) {
          continue;
        }
        if (seenHosts.has(host)) continue;

        const rawLinkText = $(link).text().replace(/\s+/g, " ").trim();
        const citationText = item
          .find(".reference-text")
          .text()
          .replace(/\s+/g, " ")
          .trim();
        const title =
          rawLinkText.length > 12 && !/^10\.\d/.test(rawLinkText)
            ? rawLinkText.replace(/^["“]|["”]$/g, "")
            : citationText.slice(0, 180) || `${publisherFor(host)} source`;

        found.push({
          kind: host === "books.google.com" ? "book" : "reference",
          title: cleanText(title, 200),
          publisher: publisherFor(host),
          url: href,
          excerpt: `Further reading cited by the original article: ${cleanText(
            citationText || rawLinkText,
            260,
          )}`,
        });
        seenHosts.add(host);
        break;
      }
    });

    return found;
  } catch {
    return [];
  }
}

async function wikiExternalLinks(title: string): Promise<ResearchSource[]> {
  const url = `https://en.wikipedia.org/api/rest_v1/page/html/${encodeURIComponent(
    title.replaceAll(" ", "_"),
  )}`;
  try {
    const response = await get(url, 20_000);
    if (!response.ok) return [];
    const html = await response.text();
    const $ = cheerio.load(html);
    const found: ResearchSource[] = [];
    const seen = new Set<string>();
    $("a.external").each((_, element) => {
      if (found.length >= 2) return;
      const link = $(element);
      const href = link.attr("href");
      const text = link.text().replace(/\s+/g, " ").trim();
      if (!href || !/^https?:\/\//i.test(href) || text.length < 8) return;
      if (seen.has(href)) return;
      const host = new URL(href).hostname.replace(/^www\./, "");
      if (
        host.includes("wikipedia.org") ||
        host.includes("wikimedia.org") ||
        host.includes("wikidata.org") ||
        host.includes("google.com") ||
        host.includes("facebook.com") ||
        host.includes("twitter.com") ||
        host.includes("youtube.com")
      ) {
        return;
      }
      seen.add(href);
      found.push({
        kind: "reference",
        title: cleanText(text, 200),
        publisher: publisherFor(host),
        url: href,
        excerpt: "Further reading linked from the original article.",
      });
    });
    return found;
  } catch {
    return [];
  }
}

function reconstructAbstract(
  index: Record<string, number[]> | null | undefined,
  max = 1500,
) {
  if (!index) return "";
  const words: Array<[number, string]> = [];
  for (const [word, positions] of Object.entries(index)) {
    for (const position of positions) words.push([position, word]);
  }
  words.sort((a, b) => a[0] - b[0]);
  return words
    .map(([, word]) => word)
    .join(" ")
    .slice(0, max);
}

type OpenAlexWork = {
  id?: string;
  title?: string;
  doi?: string;
  publication_year?: number;
  abstract_inverted_index?: Record<string, number[]>;
  primary_location?: {
    landing_page_url?: string;
    source?: { display_name?: string } | null;
  };
};

async function openAlexPaper(query: string): Promise<ResearchSource | null> {
  const url = `https://api.openalex.org/works?filter=title.search:${encodeURIComponent(
    query,
  )}&per-page=6&select=id,title,doi,publication_year,abstract_inverted_index,primary_location`;
  try {
    const response = await get(url);
    if (!response.ok) return null;
    const data = (await response.json()) as { results?: OpenAlexWork[] };
    const works = data.results ?? [];
    const ranked = works
      .map((work) => {
        const abstract = reconstructAbstract(work.abstract_inverted_index);
        return {
          work,
          abstract,
          score: relevanceScore(work.title ?? "", abstract, query),
        };
      })
      .sort((a, b) => b.score - a.score);
    const best = ranked[0];
    const title = best?.work.title;
    if (!best || !title || best.score < 8) return null;
    const work = best.work;
    return {
      kind: "paper",
      title: cleanText(title, 220),
      publisher:
        work.primary_location?.source?.display_name ??
        (work.publication_year ? `OpenAlex · ${work.publication_year}` : "OpenAlex"),
      url: work.doi
        ? `https://doi.org/${work.doi.replace(/^https?:\/\/doi.org\//, "")}`
        : (work.primary_location?.landing_page_url ??
          work.id ??
          "https://openalex.org/"),
      excerpt:
        best.abstract ||
        `Academic paper indexed by OpenAlex${work.publication_year ? ` (${work.publication_year})` : ""}.`,
    };
  } catch {
    return null;
  }
}

type CrossrefWork = {
  DOI?: string;
  title?: string[];
  "container-title"?: string[];
  abstract?: string;
  issued?: { "date-parts"?: number[][] };
};

async function crossrefPaper(query: string): Promise<ResearchSource | null> {
  const url = `https://api.crossref.org/works?query.bibliographic=${encodeURIComponent(
    query,
  )}&rows=5&select=DOI,title,container-title,abstract,issued`;
  try {
    const response = await get(url);
    if (!response.ok) return null;
    const data = (await response.json()) as {
      message?: { items?: CrossrefWork[] };
    };
    const works = data.message?.items ?? [];
    const ranked = works
      .map((work) => {
        const title = work.title?.[0] ?? "";
        const abstract = cleanText(work.abstract ?? "", 1400);
        return {
          work,
          abstract,
          score: relevanceScore(title, abstract, query),
        };
      })
      .sort((a, b) => b.score - a.score);
    const best = ranked[0];
    const bestTitle = best?.work.title?.[0];
    if (!best || !best.work.DOI || !bestTitle || best.score < 8) {
      return null;
    }
    const work = best.work;
    return {
      kind: "paper",
      title: cleanText(bestTitle, 220),
      publisher:
        work["container-title"]?.[0] ??
        (work.issued?.["date-parts"]?.[0]?.[0]
          ? `Crossref · ${work.issued["date-parts"][0][0]}`
          : "Crossref"),
      url: `https://doi.org/${work.DOI}`,
      excerpt:
        best.abstract ||
        `Scholarly article registered with Crossref${
          work.issued?.["date-parts"]?.[0]?.[0]
            ? ` (${work.issued["date-parts"][0][0]})`
            : ""
        }.`,
    };
  } catch {
    return null;
  }
}

export async function gatherResearch(title: string): Promise<ResearchSource[]> {  const overview = await wikiOverview(title);
  if (!overview) return [];

  const [references, openAlex] = await Promise.all([
    wikiReferences(title),
    openAlexPaper(title),
  ]);

  let paper = openAlex;
  if (!paper) paper = await crossrefPaper(title);

  const sources = [overview, ...(paper ? [paper] : []), ...references];
  if (references.length < 2) {
    const extra = await wikiExternalLinks(title);
    sources.push(...extra);
  }
  const seen = new Set<string>();
  return sources.filter((source) => {
    if (seen.has(source.url)) return false;
    seen.add(source.url);
    return true;
  }).slice(0, 6);
}

export async function hasIndependentSources(title: string) {
  const overview = await wikiOverview(title);
  if (!overview) return false;
  const references = await wikiReferences(title);
  return references.length > 0;
}

export { wikiOverview };
