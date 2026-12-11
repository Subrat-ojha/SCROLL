import type { Fact } from "./types";

export async function shareFact(fact: Fact): Promise<"shared" | "copied" | "dismissed"> {
  const text = `${fact.title} — ${fact.summary}`;
  const url = typeof window === "undefined" ? "" : window.location.href;
  try {
    if (typeof navigator !== "undefined" && navigator.share) {
      await navigator.share({ title: "SCROLL", text, url });
      return "shared";
    }
    if (typeof navigator !== "undefined" && navigator.clipboard) {
      await navigator.clipboard.writeText(`${text}\n${url}`);
      return "copied";
    }
  } catch {
    return "dismissed";
  }
  return "dismissed";
}
