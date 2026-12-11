import { CATEGORY_BY_SLUG } from "./categories";
import { hasIndependentSources, wikiOverview } from "./research";

const UA = "scroll-facts/1.0";

function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function parse(text: string) {
  const cleaned = text
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/\s*```$/i, "")
    .trim();
  const start = cleaned.indexOf("{");
  const end = cleaned.lastIndexOf("}");
  if (start === -1 || end <= start) throw new Error("No JSON in reply");
  return JSON.parse(cleaned.slice(start, end + 1)) as { topics?: unknown };
}

export async function discoverTopics(options: {
  category: string;
  count: number;
  exclude: Set<string>;
}): Promise<string[]> {
  const category = CATEGORY_BY_SLUG.get(options.category);
  if (!category) throw new Error(`Unknown category: ${options.category}`);
  const apiKey = process.env.LLM_API_KEY;
  const baseUrl = (process.env.LLM_BASE_URL ?? "").replace(/\/$/, "");
  const model = process.env.LLM_MODEL ?? "glm-5.3-flash";
  if (!apiKey || !baseUrl) throw new Error("LLM is not configured");

  const excluded = [...options.exclude].slice(-160);
  const found: string[] = [];
  let attempts = 0;
  const special =
    options.category === "ai"
      ? "Mix foundational and historical AI topics with recent systems, papers and debates. Avoid hype and generic umbrella pages."
      : "";

  while (found.length < options.count && attempts < 3) {
    attempts++;
    const system = `You plan the reading library for SCROLL, a personal fact app. Suggest real English Wikipedia articles that would make surprising, specific, well-sourced cards.

Rules:
- Return exact Wikipedia article titles that exist, not descriptions or invented names.
- Prefer concrete phenomena, experiments, inventions, places, historical episodes, studies, mechanisms and discoveries.
- Avoid generic umbrella topics (e.g. "Psychology", "Science", "History") and list-style topics.
- Aim for curiosity and a clear factual hook.
- Do not repeat any title in the avoid list.
- Output valid JSON only: {"topics":["Title one","Title two"]}`;

    const user = `Field: ${category.name}
Aim: ${category.blurb}
${special}
Need: ${options.count - found.length} titles
Avoid these already-used titles: ${JSON.stringify(excluded)}
Return ${options.count - found.length + 6} candidates.`;

    try {
      const response = await fetch(`${baseUrl}/chat/completions`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${apiKey}`,
          "Content-Type": "application/json",
          "User-Agent": UA,
          "x-opencode-session": `scroll-topics-${crypto.randomUUID()}`,
        },
        body: JSON.stringify({
          model,
          messages: [
            { role: "system", content: system },
            { role: "user", content: user },
          ],
          temperature: 0.8,
          max_tokens: 1400,
          response_format: { type: "json_object" },
        }),
        signal: AbortSignal.timeout(60_000),
      });
      if (!response.ok) throw new Error(`Topics request ${response.status}`);
      const data = (await response.json()) as {
        choices?: Array<{ message?: { content?: string } }>;
      };
      const content = data.choices?.[0]?.message?.content;
      if (!content) throw new Error("Empty topic reply");
      const parsed = parse(content);
      const candidates = Array.isArray(parsed.topics)
        ? parsed.topics
            .filter((item): item is string => typeof item === "string")
            .map((item) =>
              item
                .replace(/^\s*\d+[.)]\s*/, "")
                .replace(/^["“]|["”]$/g, "")
                .trim(),
            )
        : [];

      for (const candidate of candidates) {
        if (found.length >= options.count) break;
        if (candidate.length < 4 || candidate.length > 100) continue;
        const key = candidate.toLowerCase();
        if (options.exclude.has(key)) continue;
        if (found.some((item) => item.toLowerCase() === key)) continue;
        const overview = await wikiOverview(candidate);
        if (!overview) {
          options.exclude.add(key);
          continue;
        }
        if (!(await hasIndependentSources(candidate))) {
          options.exclude.add(key);
          continue;
        }
        found.push(candidate);
        options.exclude.add(key);
        await sleep(120);
      }
    } catch {
      await sleep(800);
    }
  }

  return found;
}
