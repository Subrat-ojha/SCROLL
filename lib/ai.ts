import { CATEGORY_BY_SLUG } from "./categories";
import { gatherResearch, type ResearchSource } from "./research";
import { shortHash, slugify } from "./utils";

type GeneratedCard = {
  topicIndex: number | string;
  title: string;
  summary: string;
  detail: string;
  example?: string;
  sourceIndexes?: Array<number | string>;
  sourceIndex?: number | string;
};

export type GeneratedFact = {
  slug: string;
  category: string;
  title: string;
  summary: string;
  detail: string;
  example: string | null;
  sources: Array<{ title: string; url: string; publisher: string }>;
  wikiTitle: string;
  createdAt: Date;
};

type TopicBundle = {
  topic: string;
  sources: ResearchSource[];
  globalStart: number;
};

function parseJsonObject(text: string): unknown {
  const cleaned = text
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/\s*```$/i, "")
    .trim();
  const start = cleaned.indexOf("{");
  const end = cleaned.lastIndexOf("}");
  if (start === -1 || end <= start) throw new Error("No JSON object in reply");
  return JSON.parse(cleaned.slice(start, end + 1));
}

async function callModel(bundles: TopicBundle[], categoryName: string) {
  const apiKey = process.env.LLM_API_KEY;
  const baseUrl = (process.env.LLM_BASE_URL ?? "").replace(/\/$/, "");
  const model = process.env.LLM_MODEL ?? "glm-5.3-flash";
  if (!apiKey || !baseUrl) {
    throw new Error("LLM_API_KEY / LLM_BASE_URL are not configured");
  }

  let cursor = 0;
  const groups = bundles.map((bundle, topicIndex) => ({
    topicIndex,
    topic: bundle.topic,
    sources: bundle.sources.map((source) => {
      const index = cursor++;
      return {
        index,
        kind: source.kind,
        title: source.title,
        publisher: source.publisher,
        excerpt: source.excerpt.slice(0, 1100),
      };
    }),
  }));

  const system = `You are the writer-researcher behind SCROLL, a personal reading app for curious people. Turn the supplied research into short cards people actually want to read.

Voice: smart magazine explainer. Concrete, warm, quietly witty. Never a textbook, never a listicle, never "did you know".

For each group, write exactly one card:
- title: under 72 characters, specific and declarative. Never a question. No "the surprising", "the weird", "you won't believe" clichés.
- summary: 20-32 words. One sharp fact, tension or consequence. Do not start with a definition and do not repeat the title.
- detail: 45-70 words. Explain the mechanism, context or twist. 2-4 sentences. Include a concrete number, date or detail when the sources support it.
- example: 15-30 words. A real-life example or implication. If the sources do not support one, return "".
- Use only the sources listed under the same group as evidence for that card. Well-established background is fine, but never invent studies, numbers, dates or quotes.
- sourceIndexes: 2-4 source indexes from that group that you actually used. Prefer a mix of the overview, academic papers and independent references.
- Total card length should be around 100-130 words. No markdown, no bullets, no headings inside the text.

The output must be valid JSON:
{"cards":[{"topicIndex":0,"title":"...","summary":"...","detail":"...","example":"...","sourceIndexes":[0,2]},{"topicIndex":1,"title":"...","summary":"...","detail":"...","example":"...","sourceIndexes":[4,5]}]}

Return exactly one card per group, in order. Never cite a source index from another group.`;

  const user = `Field: ${categoryName}\n\nResearch groups:\n${JSON.stringify(
    groups,
    null,
    2,
  )}`;

  const response = await fetch(`${baseUrl}/chat/completions`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
      "User-Agent": "scroll-facts/1.0",
      "x-opencode-session": `scroll-facts-${crypto.randomUUID()}`,
    },
    body: JSON.stringify({
      model,
      messages: [
        { role: "system", content: system },
        { role: "user", content: user },
      ],
      temperature: 0.68,
      max_tokens: 5000,
      response_format: { type: "json_object" },
    }),
    signal: AbortSignal.timeout(120_000),
  });

  if (!response.ok) {
    const body = await response.text();
    throw new Error(
      `Model request failed (${response.status}): ${body.slice(0, 300)}`,
    );
  }
  const data = (await response.json()) as {
    choices?: Array<{ message?: { content?: string } }>;
  };
  const content = data.choices?.[0]?.message?.content;
  if (!content) throw new Error("Model returned an empty reply");
  return parseJsonObject(content) as { cards?: GeneratedCard[] };
}

function cleanText(value: unknown, max: number, min = 20) {
  if (typeof value !== "string") return null;
  const text = value.replace(/\s+/g, " ").trim();
  if (text.length < min || text.length > max) return null;
  return text;
}

function referencesFor(
  card: GeneratedCard,
  bundle: TopicBundle,
): Array<{ title: string; url: string; publisher: string; index: number }> {
  const allowed = bundle.sources.map((_, index) => bundle.globalStart + index);
  const raw = Array.isArray(card.sourceIndexes)
    ? card.sourceIndexes
    : [card.sourceIndex ?? bundle.globalStart];
  const picked = raw
    .map((value) => Number(value))
    .filter((value) => allowed.includes(value));
  const unique = [...new Set([bundle.globalStart, ...picked])].slice(0, 4);
  if (unique.length === 1) {
    const other = bundle.sources.findIndex((source) => source.kind !== "overview");
    if (other > 0) unique.push(bundle.globalStart + other);
  }
  return unique
    .map((index) => {
      const source = bundle.sources[index - bundle.globalStart];
      if (!source) return null;
      return {
        index,
        title: source.title,
        url: source.url,
        publisher: source.publisher,
      };
    })
    .filter(
      (
        reference,
      ): reference is {
        index: number;
        title: string;
        url: string;
        publisher: string;
      } => Boolean(reference),
    );
}

function generateCards(
  bundles: TopicBundle[],
  parsed: { cards?: GeneratedCard[] },
  category: string,
): GeneratedFact[] {
  if (!Array.isArray(parsed.cards) || !parsed.cards.length) {
    throw new Error("Model returned no cards");
  }

  const facts: GeneratedFact[] = [];
  for (const [order, card] of parsed.cards.entries()) {
    const topicIndex = Number(card.topicIndex);
    const bundle =
      bundles[Number.isInteger(topicIndex) && bundles[topicIndex]
        ? topicIndex
        : order] ?? bundles[order];
    if (!bundle) continue;

    const title = cleanText(card.title, 88);
    const summary = cleanText(card.summary, 320, 55);
    const detail = cleanText(card.detail, 760, 110);
    const example = cleanText(card.example, 360, 18);

    const references = referencesFor(card, bundle);
    const seen = new Set<string>();
    const deduped = references
      .filter((reference) => {
        if (seen.has(reference.url)) return false;
        seen.add(reference.url);
        return true;
      })
      .map(({ title: refTitle, url, publisher }) => ({
        title: refTitle,
        url,
        publisher,
      }));

    const independent = deduped.filter(
      (reference) => !reference.publisher.startsWith("Wikipedia"),
    );
    if (
      !title ||
      !summary ||
      !detail ||
      deduped.length < 2 ||
      independent.length === 0
    ) {
      continue;
    }

    facts.push({
      slug: `${slugify(title)}-${shortHash(bundle.topic)}`,
      category,
      title,
      summary,
      detail,
      example: example ?? null,
      sources: deduped,
      wikiTitle: bundle.topic,
      createdAt: new Date(Date.now() - order * 45_000),
    });
  }
  return facts;
}

export async function generateFacts(options: {
  category: string;
  topics: string[];
  count?: number;
}): Promise<GeneratedFact[]> {
  const category = CATEGORY_BY_SLUG.get(options.category);
  if (!category) throw new Error(`Unknown category: ${options.category}`);

  const picked = options.topics.slice(0, options.count ?? 4);
  const bundles: TopicBundle[] = [];
  let cursor = 0;
  for (const topic of picked) {
    const sources = await gatherResearch(topic);
    if (!sources.length) continue;
    bundles.push({ topic, sources, globalStart: cursor });
    cursor += sources.length;
    await new Promise((resolve) => setTimeout(resolve, 250));
  }
  if (!bundles.length) throw new Error("No usable research sources found");

  let parsed: { cards?: GeneratedCard[] } | null = null;
  let lastError: unknown;
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      parsed = await callModel(bundles, category.name);
      if (Array.isArray(parsed.cards) && parsed.cards.length) break;
      lastError = new Error("Model returned no cards");
    } catch (error) {
      lastError = error;
    }
  }
  if (!parsed) {
    throw lastError instanceof Error
      ? lastError
      : new Error("Could not generate facts");
  }

  const facts = generateCards(bundles, parsed, category.slug);
  if (!facts.length) throw new Error("Generated cards failed validation");
  return facts;
}
