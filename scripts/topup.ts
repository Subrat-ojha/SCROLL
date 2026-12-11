import "dotenv/config";
import dotenv from "dotenv";
dotenv.config({ path: ".env.local" });

import { CATEGORIES } from "../lib/categories";
import { topUpCategory } from "../lib/topup";

function arg(name: string) {
  const prefix = `--${name}=`;
  const match = process.argv.find((value) => value.startsWith(prefix));
  return match ? match.slice(prefix.length) : undefined;
}

async function main() {
  const target = arg("target") ? Number(arg("target")) : undefined;
  const add = arg("add") ? Number(arg("add")) : undefined;
  const batchSize = arg("batch") ? Number(arg("batch")) : 10;
  const category = arg("category");
  const categoryList = arg("categories")?.split(",").filter(Boolean);

  if (target === undefined && add === undefined) {
    throw new Error("Pass --target=20 or --add=20");
  }

  const selected = category
    ? CATEGORIES.filter((item) => item.slug === category)
    : categoryList?.length
      ? CATEGORIES.filter((item) => categoryList.includes(item.slug))
      : CATEGORIES;

  if (!selected.length) throw new Error("No matching category");

  let total = 0;
  for (const item of selected) {
    const result = await topUpCategory({
      category: item.slug,
      target,
      add,
      batchSize,
    });
    total += result.inserted;
    console.log(
      `${item.name}: ${result.before} → ${result.after} (+${result.inserted})${
        result.error ? ` — ${result.error}` : ""
      }`,
    );
    await new Promise((resolve) => setTimeout(resolve, 800));
  }
  console.log(`\nInserted ${total} facts.`);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
