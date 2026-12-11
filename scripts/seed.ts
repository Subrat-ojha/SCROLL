import "dotenv/config";
import dotenv from "dotenv";
dotenv.config({ path: ".env.local" });

import { CATEGORIES } from "../lib/categories";
import { generateFacts, type GeneratedFact } from "../lib/ai";
import { getUsedWikiTitles, insertFacts } from "../lib/feed";
import { WIKI_TOPICS } from "../lib/topics";

function arg(name: string) {
  const prefix = `--${name}=`;
  const match = process.argv.find((value) => value.startsWith(prefix));
  return match ? match.slice(prefix.length) : undefined;
}

async function main() {
  const only = arg("category");
  const count = Number(arg("count") ?? 4);
  const categories = only
    ? CATEGORIES.filter((category) => category.slug === only)
    : CATEGORIES;
  if (!categories.length) {
    throw new Error(`Unknown category: ${only}`);
  }

  const used = await getUsedWikiTitles();
  let total = 0;

  for (const category of categories) {
    const available = WIKI_TOPICS.filter(
      (topic) => topic.category === category.slug && !used.has(topic.title),
    ).map((topic) => topic.title);
    if (!available.length) {
      console.log(`· ${category.name}: no unused topics, skipping`);
      continue;
    }

    try {
      const facts: GeneratedFact[] = await generateFacts({
        category: category.slug,
        topics: available,
        count,
      });
      const stamped = facts.map((fact, index) => ({
        ...fact,
        createdAt: new Date(Date.now() - index * 7 * 60_000),
      }));
      const inserted = await insertFacts(stamped);
      total += inserted.length;
      for (const fact of inserted) {
        console.log(`  + ${category.name}: ${fact.title}`);
      }
      if (inserted.length < facts.length) {
        console.log(
          `  · ${facts.length - inserted.length} duplicate slug(s) skipped`,
        );
      }
    } catch (error) {
      console.error(
        `  ! ${category.name}: ${error instanceof Error ? error.message : error}`,
      );
    }
    await new Promise((resolve) => setTimeout(resolve, 600));
  }

  console.log(`\nInserted ${total} facts.`);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
