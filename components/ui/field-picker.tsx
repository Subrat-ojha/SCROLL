"use client";

import { useEffect, useRef, type CSSProperties } from "react";
import { X } from "lucide-react";
import { CATEGORIES, type Category } from "@/lib/categories";

type FieldPickerProps = {
  current?: string;
  onClose: () => void;
  onSelect: (slug: string) => void;
};

function coverArt(card: Category, index: number) {
  if (card.slug === "odia") return "ଓ";
  if (card.slug === "ascii-art") return "@#";
  if (card.slug === "developer") return ">_";
  if (card.slug === "ycombinator") return "Y";
  if (card.slug === "ai") return "AI";
  return String(index + 1).padStart(2, "0");
}

export function FieldPicker({ current, onClose, onSelect }: FieldPickerProps) {
  const closeRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    closeRef.current?.focus();
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (
    <div
      className="fp-overlay"
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <section
        className="fp-panel"
        role="dialog"
        aria-modal="true"
        aria-labelledby="fields-title"
      >
        <header className="fp-head">
          <div>
            <p className="fp-eyebrow">Fields</p>
            <h2 id="fields-title">Choose your next read</h2>
          </div>
          <button
            ref={closeRef}
            type="button"
            onClick={onClose}
            aria-label="Close fields"
            className="fp-close"
          >
            <X size={16} strokeWidth={1.8} />
          </button>
        </header>

        <div className="fp-grid">
          {CATEGORIES.map((card, index) => (
            <button
              key={card.slug}
              type="button"
              className="fp-cover"
              data-cover={card.slug}
              aria-current={current === card.slug ? "true" : undefined}
              style={
                {
                  background: card.background,
                  color: card.foreground,
                  "--cover-accent": card.accent,
                } as CSSProperties
              }
              onClick={() => onSelect(card.slug)}
            >
              <span className="fp-cover-top">
                <span>
                  {String(index + 1).padStart(2, "0")} /{" "}
                  {String(CATEGORIES.length).padStart(2, "0")}
                </span>
                <i />
              </span>
              <span className="fp-cover-rule" aria-hidden="true" />
              <span className="fp-cover-art" aria-hidden="true">
                {coverArt(card, index)}
              </span>
              <span className="fp-cover-name">{card.name}</span>
              <span className="fp-cover-kicker">{card.kicker}</span>
            </button>
          ))}
        </div>

        <footer className="fp-foot">
          <button type="button" className="fp-all" onClick={() => onSelect("")}>
            All fields <span aria-hidden="true">↗</span>
          </button>
          <span>Tap a field to open</span>
        </footer>
      </section>
    </div>
  );
}
