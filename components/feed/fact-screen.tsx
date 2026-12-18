"use client";

import { ArrowUpRight } from "lucide-react";
import type { Fact } from "@/lib/types";
import { CATEGORY_BY_SLUG } from "@/lib/categories";
import { AsciiArtField } from "@/components/feed/ascii-art-field";

type FactScreenProps = {
  fact: Fact;
  index: number;
  saved?: boolean;
  chrome?: "minimal" | "full";
  onOpenSources: () => void;
  onRemove?: () => void;
  active?: boolean;
};

export function FactScreen({
  fact,
  index,
  saved,
  chrome = "full",
  onOpenSources,
  onRemove,
  active = true,
}: FactScreenProps) {
  const category = CATEGORY_BY_SLUG.get(fact.category);
  const isOdia = fact.category === "odia";
  const isAscii = fact.category === "ascii-art";
  const asciiImage = isAscii
    ? (fact.references.find((ref) => /\/media\/(full|thumb)\//.test(ref.url))
        ?.url ??
      fact.references.find((ref) =>
        /\.(jpe?g|png|webp)(\?|$)/i.test(ref.url),
      )?.url)
    : undefined;
  const asciiSource = asciiImage?.replace("/media/full/", "/media/thumb/");
  const words = `${fact.summary} ${fact.detail ?? ""} ${fact.example ?? ""}`.split(
    /\s+/,
  ).length;
  const minutes = Math.max(1, Math.round(words / 200));
  const ordinal = String(index + 1).padStart(2, "0");

  return (
    <section
      className="app-screen relative flex w-full flex-col overflow-hidden"
      style={{
        background: category?.background ?? "#0b0b0c",
        color: category?.foreground ?? "#f5f0e6",
      }}
    >
      <span
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-[8vw] -right-[4vw] select-none font-display text-[40vw] leading-none tracking-[-0.08em] opacity-[0.055] sm:text-[26rem]"
      >
        {ordinal}
      </span>

      <div
        className={`relative z-10 mx-auto flex h-full w-full max-w-3xl flex-col px-6 sm:px-10 ${
          chrome === "minimal"
            ? "pb-[calc(env(safe-area-inset-bottom)+60px)] pt-[calc(env(safe-area-inset-top)+18px)]"
            : "pb-[calc(env(safe-area-inset-bottom)+92px)] pt-[calc(env(safe-area-inset-top)+80px)]"
        }`}
      >
        <div className="flex shrink-0 items-center justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <i
              aria-hidden="true"
              className="h-1.5 w-1.5 rounded-full"
              style={{ background: category?.accent ?? "currentColor" }}
            />
            <span
              className={`text-[10px] opacity-60 ${
                isOdia
                  ? "font-odia tracking-[0.06em]"
                  : "font-mono uppercase tracking-[0.22em]"
              }`}
            >
              {category?.name ?? fact.category}
            </span>
          </div>
          <span className="font-mono text-[10px] tabular-nums tracking-[0.18em] opacity-40">
            {ordinal}
          </span>
        </div>

        <div className="no-scrollbar flex min-h-0 flex-1 flex-col justify-center overflow-y-auto py-4">
          <p
            className={`text-[9px] uppercase tracking-[0.24em] opacity-40 ${
              isOdia ? "font-odia tracking-[0.08em]" : "font-mono"
            }`}
          >
            {category?.tagline}
          </p>

          {isAscii ? (
            <>
              <h1 className="mt-3 max-w-[34ch] font-display text-[clamp(1.35rem,2.6vw,2rem)] leading-[1.12] tracking-[-0.03em] text-balance">
                {fact.title}
              </h1>
              <p className="mt-2 font-mono text-[9px] uppercase tracking-[0.16em] opacity-40">
                {fact.summary}
              </p>
              {fact.example && asciiSource ? (
                <AsciiArtField
                  source={asciiSource}
                  label={fact.title}
                  fallback={fact.example}
                  active={active}
                />
              ) : (
                fact.example && (
                  <pre
                    className="ascii-art"
                    style={{ color: category?.accent ?? "currentColor" }}
                    role="img"
                    aria-label={`ASCII art of ${fact.title}`}
                  >
                    {fact.example}
                  </pre>
                )
              )}
            </>
          ) : (
            <>
              <h1
                className={`mt-3 max-w-[24ch] text-[clamp(1.7rem,5.8vw,3.3rem)] leading-[1.02] tracking-[-0.035em] text-balance ${
                  isOdia ? "font-odia" : "font-display"
                }`}
              >
                {fact.title}
              </h1>

              <p
                className={`mt-4 max-w-[40rem] text-[clamp(0.98rem,1.35vw,1.1rem)] opacity-90 text-pretty ${
                  isOdia ? "font-odia leading-[1.75]" : "leading-[1.55]"
                }`}
              >
                {fact.summary}
              </p>

              {fact.detail && (
                <p
                  className={`mt-4 max-w-[40rem] text-[clamp(0.88rem,1.15vw,0.98rem)] opacity-70 text-pretty ${
                    isOdia ? "font-odia leading-[1.85]" : "leading-[1.65]"
                  }`}
                >
                  {fact.detail}
                </p>
              )}

              {fact.example && (
                <div
                  className="mt-5 max-w-[40rem] border-l-2 pl-4"
                  style={{
                    borderColor:
                      "color-mix(in srgb, currentColor 22%, transparent)",
                  }}
                >
                  <p
                    className={`text-[8px] uppercase tracking-[0.2em] opacity-40 ${
                      isOdia ? "font-odia tracking-[0.06em]" : "font-mono"
                    }`}
                  >
                    {category?.exampleLabel ?? "In real life"}
                  </p>
                  <p
                    className={`mt-1.5 text-[clamp(0.85rem,1.1vw,0.95rem)] leading-[1.6] opacity-75 ${
                      isOdia
                        ? "font-odia whitespace-pre-line text-pretty"
                        : "text-pretty"
                    }`}
                  >
                    {fact.example}
                  </p>
                </div>
              )}
            </>
          )}
        </div>

        <div
          className="flex shrink-0 items-center justify-between gap-4 border-t pt-4"
          style={{
            borderColor: "color-mix(in srgb, currentColor 18%, transparent)",
          }}
        >
          <button
            type="button"
            onClick={onOpenSources}
            className="group flex min-h-10 items-center gap-2 text-left text-[11px] font-medium tracking-[0.01em] opacity-70 transition hover:opacity-100"
          >
            <span className={isOdia ? "font-odia" : ""}>
              {isOdia ? "ସ୍ରୋତ ଓ ପ୍ରସଙ୍ଗ" : "Sources & context"}
              <span className="ml-1.5 opacity-50">
                ({fact.references.length})
              </span>
            </span>
            <ArrowUpRight
              size={14}
              className="transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5"
            />
          </button>
          <div className="flex items-center gap-3">
            <span
              className={`text-[9px] opacity-40 ${
                isOdia
                  ? "font-odia tracking-[0.04em]"
                  : "font-mono uppercase tracking-[0.16em]"
              }`}
            >
              {minutes} {isOdia ? "ମିନିଟ୍" : "min"}
            </span>
            {saved && (
              <span
                className={`text-[9px] opacity-50 ${
                  isOdia
                    ? "font-odia tracking-[0.04em]"
                    : "font-mono uppercase tracking-[0.16em]"
                }`}
              >
                {isOdia ? "ସଞ୍ଚିତ" : "saved"}
              </span>
            )}
            {onRemove && (
              <button
                type="button"
                onClick={onRemove}
                className={`text-[9px] underline decoration-current/30 underline-offset-4 opacity-55 transition hover:opacity-100 ${
                  isOdia
                    ? "font-odia tracking-[0.04em]"
                    : "font-mono uppercase tracking-[0.16em]"
                }`}
              >
                {isOdia ? "ହଟାନ୍ତୁ" : "remove"}
              </button>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
