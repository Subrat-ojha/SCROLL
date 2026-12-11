import type { Metadata } from "next";
import { Bookmarks } from "@/components/bookmarks/bookmarks";

export const metadata: Metadata = {
  title: "Saved",
  description: "The facts you wanted to keep.",
};

export default function BookmarksPage() {
  return <Bookmarks />;
}
