import type { Metadata } from "next";
import { CATEGORY_BY_SLUG } from "@/lib/categories";
import { Feed } from "@/components/feed/feed";

export const metadata: Metadata = {
  title: "Read",
  description:
    "A quiet feed of sourced facts. Read a card once and it leaves the stack.",
};

export default async function FeedPage({
  searchParams,
}: {
  searchParams: Promise<{ category?: string }>;
}) {
  const params = await searchParams;
  const category =
    params.category && CATEGORY_BY_SLUG.has(params.category)
      ? params.category
      : "";

  return <Feed key={category} initialCategory={category} />;
}
