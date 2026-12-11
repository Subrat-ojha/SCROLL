"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  Bookmark,
  Loader2,
  RotateCw,
  Undo2,
} from "lucide-react";
import { FactScreen } from "@/components/feed/fact-screen";
import { SourcesSheet } from "@/components/sources-sheet";
import { apiGet, apiPost } from "@/lib/client-api";
import { shareFact } from "@/lib/share";
import type { Fact } from "@/lib/types";

export function Bookmarks() {
  const [facts, setFacts] = useState<Fact[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [sheetFact, setSheetFact] = useState<Fact | null>(null);
  const [undo, setUndo] = useState<{ fact: Fact; index: number } | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const toastTimer = useRef<number | null>(null);
  const undoTimer = useRef<number | null>(null);

  const showToast = useCallback((message: string) => {
    setToast(message);
    if (toastTimer.current) window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToast(null), 2200);
  }, []);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const result = await apiGet<{ facts: Fact[] }>("/api/bookmarks");
      setFacts(result.facts);
    } catch (loadError) {
      setError(
        loadError instanceof Error
          ? loadError.message
          : "Could not open the library",
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(
    () => () => {
      if (toastTimer.current) window.clearTimeout(toastTimer.current);
      if (undoTimer.current) window.clearTimeout(undoTimer.current);
    },
    [],
  );

  const remove = (fact: Fact) => {
    const index = facts.findIndex((item) => item.id === fact.id);
    setFacts((current) => current.filter((item) => item.id !== fact.id));
    setUndo({ fact, index });
    if (undoTimer.current) window.clearTimeout(undoTimer.current);
    undoTimer.current = window.setTimeout(() => setUndo(null), 6000);
    void apiPost("/api/bookmarks", {
      factId: fact.id,
      bookmarked: false,
    }).catch(() => {
      setFacts((current) =>
        current.some((item) => item.id === fact.id) ? current : [fact, ...current],
      );
      showToast("Could not remove that card");
    });
  };

  const putBack = async () => {
    if (!undo) return;
    const { fact, index } = undo;
    setUndo(null);
    setFacts((current) => {
      if (current.some((item) => item.id === fact.id)) return current;
      const next = [...current];
      next.splice(Math.min(index, next.length), 0, fact);
      return next;
    });
    try {
      await apiPost("/api/bookmarks", { factId: fact.id, bookmarked: true });
      showToast("Back in the library");
    } catch {
      setFacts((current) => current.filter((item) => item.id !== fact.id));
      showToast("Could not put that card back");
    }
  };

  const share = async (fact: Fact | null) => {
    if (!fact) return;
    const result = await shareFact(fact);
    if (result === "copied") showToast("Link copied");
  };

  return (
    <div className="relative h-[100dvh] w-full overflow-hidden bg-[#0b0b0c]">
      <header className="app-chrome fixed inset-x-0 top-0 z-40 border-b">
        <div className="safe-top">
          <div className="mx-auto flex h-14 w-full max-w-5xl items-center justify-between px-4">
            <Link
              href="/feed"
              className="flex h-9 items-center gap-2 rounded-full pr-2 text-[#f5f0e6]"
              aria-label="Back to reading"
            >
              <ArrowLeft size={18} strokeWidth={1.8} />
              <span className="font-mono text-[10px] uppercase tracking-[0.18em] opacity-60">
                Read
              </span>
            </Link>
            <div className="flex items-center gap-2">
              <Bookmark size={13} className="text-[#e9c46a]" />
              <span className="font-mono text-[10px] uppercase tracking-[0.18em] opacity-60">
                {loading ? "—" : facts.length} saved
              </span>
            </div>
          </div>
        </div>
      </header>

      <div className="app-scroll h-full w-full overflow-y-auto">
        {loading ? (
          <section className="app-screen flex flex-col items-center justify-center bg-[#0b0b0c] text-[#f5f0e6]">
            <span className="font-mono text-[11px] uppercase tracking-[0.34em] opacity-70">
              SCROLL
            </span>
            <span className="mt-5 block h-[2px] w-24 overflow-hidden rounded-full bg-white/10">
              <span className="loader-line block h-full w-full bg-current" />
            </span>
          </section>
        ) : error ? (
          <section className="app-screen flex flex-col items-center justify-center bg-[#0b0b0c] px-8 text-center text-[#f5f0e6]">
            <span className="font-mono text-[10px] uppercase tracking-[0.22em] opacity-45">
              a small snag
            </span>
            <h1 className="mt-4 font-display text-4xl tracking-[-0.03em]">
              The library is stuck.
            </h1>
            <p className="mt-3 max-w-sm text-sm leading-relaxed opacity-60">
              {error}
            </p>
            <button
              type="button"
              onClick={() => void load()}
              className="mt-7 flex items-center gap-2 rounded-full border border-white/20 px-5 py-3 text-sm"
            >
              <RotateCw size={15} /> Try again
            </button>
          </section>
        ) : facts.length === 0 ? (
          <section className="app-screen flex flex-col items-center justify-center bg-[#0b0b0c] px-8 text-center text-[#f5f0e6]">
            <span className="mb-6 flex h-16 w-16 items-center justify-center rounded-full border border-white/15">
              <Bookmark size={22} strokeWidth={1.4} className="text-[#e9c46a]" />
            </span>
            <h1 className="max-w-sm font-display text-[2.6rem] leading-[1.02] tracking-[-0.04em]">
              Nothing pinned yet.
            </h1>
            <p className="mt-4 max-w-xs text-sm leading-relaxed opacity-60">
              Tap save on a card and it will wait here. Your library lives on
              this device, quietly.
            </p>
            <Link
              href="/feed"
              className="mt-7 rounded-full bg-[#f5f0e6] px-5 py-3 text-sm font-medium text-[#111]"
            >
              Find something good
            </Link>
          </section>
        ) : (
          <>
            {facts.map((fact, index) => (
              <FactScreen
                key={fact.id}
                fact={fact}
                index={index}
                saved
                onOpenSources={() => setSheetFact(fact)}
                onRemove={() => remove(fact)}
              />
            ))}
            <section className="app-screen flex flex-col items-center justify-center bg-[#0b0b0c] px-8 text-center text-[#f5f0e6]">
              <span className="font-mono text-[9px] uppercase tracking-[0.22em] opacity-40">
                end of library
              </span>
              <h2 className="mt-4 font-display text-4xl tracking-[-0.04em]">
                Keep what sticks.
              </h2>
              <Link
                href="/feed"
                className="mt-6 rounded-full border border-white/20 px-5 py-3 text-sm"
              >
                Back to the stack
              </Link>
            </section>
          </>
        )}
      </div>

      <SourcesSheet
        fact={sheetFact}
        saved
        saveLabel="Remove from library"
        onClose={() => setSheetFact(null)}
        onToggleSave={() => {
          if (sheetFact) remove(sheetFact);
          setSheetFact(null);
        }}
        onShare={() => void share(sheetFact)}
      />

      {toast && (
        <div className="pointer-events-none fixed bottom-8 left-1/2 z-50 -translate-x-1/2 whitespace-nowrap rounded-full bg-[#f5f0e6] px-4 py-2 text-[11px] font-medium text-[#14110a] shadow-2xl">
          {toast}
        </div>
      )}

      {undo && (
        <div className="fixed inset-x-0 bottom-0 z-50 flex justify-center p-4">
          <button
            type="button"
            onClick={() => void putBack()}
            className="flex items-center gap-2 rounded-full border border-white/15 bg-[#161617] px-4 py-2.5 text-xs text-[#f5f0e6] shadow-2xl"
          >
            <Undo2 size={14} /> Removed from saved · Undo
          </button>
        </div>
      )}
    </div>
  );
}
