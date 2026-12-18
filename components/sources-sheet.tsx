"use client";

import { useEffect } from "react";
import {
  Bookmark,
  BookmarkCheck,
  ExternalLink,
  Share2,
  X,
} from "lucide-react";
import type { Fact } from "@/lib/types";
import { CATEGORY_BY_SLUG } from "@/lib/categories";
import { referenceHost } from "@/lib/utils";

type SourcesSheetProps = {
  fact: Fact | null;
  saved: boolean;
  onClose: () => void;
  onToggleSave: () => void;
  onShare: () => void;
  saveLabel?: string;
};

export function SourcesSheet({
  fact,
  saved,
  onClose,
  onToggleSave,
  onShare,
  saveLabel,
}: SourcesSheetProps) {
  useEffect(() => {
    if (!fact) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [fact, onClose]);

  if (!fact) return null;
  const category = CATEGORY_BY_SLUG.get(fact.category);
  const isOdia = fact.category === "odia";

  return (
    <div className="fixed inset-0 z-[80] flex items-end justify-center">
      <button
        type="button"
        aria-label="Close sources"
        onClick={onClose}
        className="absolute inset-0 bg-black/60 backdrop-blur-[2px]"
      />
      <div
        role="dialog"
        aria-modal="true"
        aria-label={`Context and sources for ${fact.title}`}
        className="sheet-panel relative z-10 max-h-[82dvh] w-full max-w-2xl overflow-y-auto overscroll-contain rounded-t-[1.75rem] px-5 pb-[calc(env(safe-area-inset-bottom)+24px)] pt-3 sm:px-8"
      >
        <div className="mx-auto mb-4 h-1 w-10 rounded-full bg-white/20" />
        <div className="flex items-start justify-between gap-4">
          <div
            className={`flex items-center gap-2 text-[10px] text-white/50 ${
              isOdia
                ? "font-odia tracking-[0.06em]"
                : "font-mono uppercase tracking-[0.18em]"
            }`}
          >
            <i
              className="h-1.5 w-1.5 rounded-full"
              style={{ background: category?.accent ?? "#e9c46a" }}
            />
            {category?.name} · {isOdia ? "ସ୍ରୋତ" : "sources"}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="flex h-8 w-8 items-center justify-center rounded-full border border-white/15 text-white/70 transition hover:bg-white/10"
          >
            <X size={15} />
          </button>
        </div>

        <h2
          className={`mt-4 text-[1.65rem] tracking-[-0.02em] text-[#f7f2e7] ${
            isOdia ? "font-odia leading-[1.55]" : "font-display leading-[1.08]"
          }`}
        >
          {fact.title}
        </h2>

        <div className="mt-6">
          <p
            className={`text-[9px] text-white/40 ${
              isOdia
                ? "font-odia tracking-[0.04em]"
                : "font-mono uppercase tracking-[0.18em]"
            }`}
          >
            {isOdia ? "ମୂଳ ସ୍ରୋତକୁ ଯାଆନ୍ତୁ" : "Go to the source"}
          </p>
          <ul className="mt-2 divide-y divide-white/10">
            {fact.references.map((reference) => (
              <li key={reference.url}>
                <a
                  href={reference.url}
                  target="_blank"
                  rel="noreferrer noopener"
                  className="flex items-start justify-between gap-4 py-3 text-sm text-white/75 transition hover:text-white"
                >
                  <span>
                    <span className={`block ${isOdia ? "font-odia" : ""}`}>
                      {reference.title}
                    </span>
                    <span
                      className={`mt-0.5 block text-[9px] text-white/35 ${
                        isOdia
                          ? "font-odia tracking-[0.04em]"
                          : "font-mono uppercase tracking-[0.12em]"
                      }`}
                    >
                      {reference.publisher ?? referenceHost(reference.url)}
                    </span>
                  </span>
                  <ExternalLink
                    size={13}
                    className="mt-1 shrink-0 text-white/40"
                  />
                </a>
              </li>
            ))}
          </ul>
        </div>

        <div className="mt-6 flex items-center gap-2">
          <button
            type="button"
            onClick={onToggleSave}
            className={`flex flex-1 items-center justify-center gap-2 rounded-full border border-white/15 px-4 py-3 text-sm text-white/85 transition hover:bg-white/5 ${
              isOdia ? "font-odia" : ""
            }`}
          >
            {saved ? <BookmarkCheck size={16} /> : <Bookmark size={16} />}
            {saveLabel ??
              (isOdia
                ? saved
                  ? "ସଞ୍ଚିତ"
                  : "ଏହା ସଞ୍ଚୟ କରନ୍ତୁ"
                : saved
                  ? "Saved"
                  : "Save this fact")}
          </button>
          <button
            type="button"
            onClick={onShare}
            className={`flex items-center justify-center gap-2 rounded-full border border-white/15 px-4 py-3 text-sm text-white/85 transition hover:bg-white/5 ${
              isOdia ? "font-odia" : ""
            }`}
          >
            <Share2 size={16} /> {isOdia ? "ସେୟାର କରନ୍ତୁ" : "Share"}
          </button>
        </div>
      </div>
    </div>
  );
}
