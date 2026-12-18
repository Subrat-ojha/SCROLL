"use client";

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type MouseEvent,
  type ReactNode,
} from "react";
import Link from "next/link";
import { useVirtualizer } from "@tanstack/react-virtual";
import {
  Bookmark,
  BookmarkCheck,
  LayoutGrid,
  Library,
  Loader2,
  Maximize2,
  Minimize2,
  RotateCw,
  Share2,
  Sparkles,
} from "lucide-react";
import { preloadAsciiEngine } from "@/components/feed/ascii-art-field";
import { FactScreen } from "@/components/feed/fact-screen";
import { FieldPicker } from "@/components/ui/field-picker";
import { SourcesSheet } from "@/components/sources-sheet";
import { withBasePath } from "@/lib/base-path";
import { apiGet, apiPost } from "@/lib/client-api";
import { CATEGORY_BY_SLUG, type Category } from "@/lib/categories";
import { shareFact } from "@/lib/share";
import { cn } from "@/lib/utils";
import type { Fact, FeedPage } from "@/lib/types";

const PAGE_SIZE = 8;

const DARK = {
  background: "#0b0b0c",
  foreground: "#f5f0e6",
  accent: "#e9c46a",
};

type Palette = { background: string; foreground: string; accent: string };

function LoadingScreen({ category }: { category?: Category }) {
  const palette = category ?? DARK;
  const odia = category?.slug === "odia";
  return (
    <section
      className="app-screen flex flex-col items-center justify-center"
      style={{ background: palette.background, color: palette.foreground }}
    >
      <span className="font-mono text-[11px] uppercase tracking-[0.34em] opacity-80">
        SCROLL
      </span>
      <span
        className="mt-5 block h-[2px] w-24 overflow-hidden rounded-full"
        style={{ background: "color-mix(in srgb, currentColor 18%, transparent)" }}
      >
        <span className="loader-line block h-full w-full bg-current" />
      </span>
      <span
        className={`mt-5 text-[9px] opacity-40 ${
          odia
            ? "font-odia tracking-[0.04em]"
            : "font-mono uppercase tracking-[0.18em]"
        }`}
      >
        {odia ? "ଷ୍ଟାକ୍ ଖୋଲୁଛି" : "opening the stack"}
      </span>
    </section>
  );
}

function MiniButton({
  icon,
  label,
  onClick,
  disabled,
  active,
}: {
  icon: ReactNode;
  label: string;
  onClick: () => void;
  disabled?: boolean;
  active?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={(event) => {
        event.stopPropagation();
        onClick();
      }}
      disabled={disabled}
      aria-label={label}
      title={label}
      data-active={active ? "true" : "false"}
      className={cn(
        "flex h-8 w-8 items-center justify-center rounded-full text-[#f5f0e6] transition active:scale-95 disabled:opacity-20",
        active ? "opacity-100" : "opacity-45 hover:opacity-90",
      )}
    >
      {icon}
    </button>
  );
}

export function Feed({ initialCategory = "" }: { initialCategory?: string }) {
  const [category, setCategory] = useState(initialCategory);
  const categoryRef = useRef(category);
  categoryRef.current = category;

  const [facts, setFacts] = useState<Fact[]>([]);
  const factsRef = useRef<Fact[]>([]);
  factsRef.current = facts;

  const [savedIds, setSavedIds] = useState<Set<string>>(new Set());
  const savedIdsRef = useRef(savedIds);
  savedIdsRef.current = savedIds;

  const [remaining, setRemaining] = useState<number | null>(null);
  const [hasMore, setHasMore] = useState(true);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [activeIndex, setActiveIndex] = useState(0);
  const activeIndexRef = useRef(0);
  const [viewport, setViewport] = useState(0);
  const [fieldsOpen, setFieldsOpen] = useState(false);
  const [sheetFact, setSheetFact] = useState<Fact | null>(null);
  const [generating, setGenerating] = useState(false);
  const [generateError, setGenerateError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [controlsVisible, setControlsVisible] = useState(true);
  const [isFullscreen, setIsFullscreen] = useState(false);

  const scrollRef = useRef<HTMLDivElement>(null);
  const cursorRef = useRef<string | null>(null);
  const hasMoreRef = useRef(true);
  const loadingMoreRef = useRef(false);
  const requestRef = useRef(0);
  const initialRemainingRef = useRef<number | null>(null);
  const readIdsRef = useRef(new Set<string>());
  const readQueueRef = useRef(new Set<string>());
  const readTimerRef = useRef<number | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  const showToast = useCallback((message: string) => {
    setToast(message);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToast(null), 1800);
  }, []);

  const odiaChrome = () => categoryRef.current === "odia";

  const flushReads = useCallback(() => {
    if (readTimerRef.current) {
      window.clearTimeout(readTimerRef.current);
      readTimerRef.current = null;
    }
    const ids = [...readQueueRef.current];
    readQueueRef.current.clear();
    if (!ids.length) return;
    void apiPost("/api/read", { ids }, true).catch(() => {
      /* progress is best-effort */
    });
  }, []);

  const handleRead = useCallback(
    (id: string) => {
      if (readIdsRef.current.has(id)) return;
      readIdsRef.current.add(id);
      readQueueRef.current.add(id);
      setRemaining((current) =>
        current === null ? current : Math.max(0, current - 1),
      );
      if (!readTimerRef.current) {
        readTimerRef.current = window.setTimeout(() => {
          readTimerRef.current = null;
          flushReads();
        }, 1200);
      }
    },
    [flushReads],
  );

  useEffect(() => () => flushReads(), [flushReads]);

  const mergeSaved = useCallback((pageFacts: Fact[], replace: boolean) => {
    setSavedIds((current) => {
      const next = replace ? new Set<string>() : new Set(current);
      for (const fact of pageFacts) {
        if (fact.bookmarked) next.add(fact.id);
        else next.delete(fact.id);
      }
      return next;
    });
  }, []);

  const loadPage = useCallback(
    async (replace: boolean) => {
      if (!replace && (loadingMoreRef.current || !hasMoreRef.current)) return;
      if (!replace) {
        loadingMoreRef.current = true;
        setLoadingMore(true);
      }
      setError(null);
      const requestId = replace ? ++requestRef.current : requestRef.current;
      const activeCategory = categoryRef.current;
      try {
        const params = new URLSearchParams({ limit: String(PAGE_SIZE) });
        if (activeCategory) params.set("category", activeCategory);
        if (!replace && cursorRef.current) {
          params.set("cursor", cursorRef.current);
        }
        const page = await apiGet<FeedPage>(`/api/feed?${params.toString()}`);
        if (requestId !== requestRef.current) return;
        setFacts((current) => {
          if (replace) return page.facts;
          const seen = new Set(current.map((fact) => fact.id));
          return [...current, ...page.facts.filter((fact) => !seen.has(fact.id))];
        });
        mergeSaved(page.facts, replace);
        cursorRef.current = page.nextCursor;
        hasMoreRef.current = Boolean(page.nextCursor);
        setHasMore(Boolean(page.nextCursor));
        setRemaining(page.remaining);
        if (replace) initialRemainingRef.current = page.remaining;
        if (page.facts.length === 0) hasMoreRef.current = false;
      } catch (loadError) {
        if (requestId === requestRef.current) {
          setError(
            loadError instanceof Error
              ? loadError.message
              : "Could not open the stack",
          );
        }
      } finally {
        if (requestId === requestRef.current) {
          setLoading(false);
          if (!replace) {
            loadingMoreRef.current = false;
            setLoadingMore(false);
          }
        }
      }
    },
    [mergeSaved],
  );

  useEffect(() => {
    if (category === "ascii-art") preloadAsciiEngine();
  }, [category]);

  useEffect(() => {
    cursorRef.current = null;
    hasMoreRef.current = true;
    loadingMoreRef.current = false;
    activeIndexRef.current = 0;
    initialRemainingRef.current = null;
    setFacts([]);
    setSavedIds(new Set());
    setRemaining(null);
    setHasMore(true);
    setLoading(true);
    setLoadingMore(false);
    setError(null);
    setGenerateError(null);
    setActiveIndex(0);
    setSheetFact(null);
    setGenerating(false);
    scrollRef.current?.scrollTo({ top: 0 });
    void loadPage(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [category, loadPage]);

  useEffect(() => {
    const element = scrollRef.current;
    if (!element) return;
    const update = () => {
      const height = element.clientHeight;
      if (height > 0) setViewport(height);
    };
    update();
    const observer = new ResizeObserver(update);
    observer.observe(element);
    window.addEventListener("resize", update);
    return () => {
      observer.disconnect();
      window.removeEventListener("resize", update);
    };
  }, []);

  const count = facts.length ? facts.length + 1 : 0;
  const rowVirtualizer = useVirtualizer({
    count,
    getScrollElement: () => scrollRef.current,
    estimateSize: () => viewport || 800,
    overscan: 2,
  });

  useEffect(() => {
    rowVirtualizer.measure();
  }, [viewport, rowVirtualizer]);

  useEffect(() => {
    const element = scrollRef.current;
    if (!element) return;
    let frame = 0;
    const onScroll = () => {
      if (frame) return;
      frame = window.requestAnimationFrame(() => {
        frame = 0;
        const height = element.clientHeight;
        if (!height) return;
        const next = Math.min(
          factsRef.current.length,
          Math.max(0, Math.round(element.scrollTop / height)),
        );
        if (next !== activeIndexRef.current) {
          activeIndexRef.current = next;
          setActiveIndex(next);
        }
      });
    };
    element.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      element.removeEventListener("scroll", onScroll);
      if (frame) window.cancelAnimationFrame(frame);
    };
  }, []);

  useEffect(() => {
    if (loading || facts.length === 0) return;
    if (!hasMoreRef.current || loadingMoreRef.current) return;
    if (activeIndex >= facts.length - 3) {
      void loadPage(false);
    }
  }, [activeIndex, facts.length, loading, loadPage]);

  useEffect(() => {
    const fact = facts[activeIndex];
    if (!fact) return;
    const timer = window.setTimeout(() => handleRead(fact.id), 1000);
    return () => window.clearTimeout(timer);
  }, [activeIndex, facts, handleRead]);

  useEffect(() => {
    const onChange = () =>
      setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener("fullscreenchange", onChange);
    return () => document.removeEventListener("fullscreenchange", onChange);
  }, []);

  useEffect(() => {
    if (!fieldsOpen) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setFieldsOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [fieldsOpen]);

  const changeCategory = useCallback((slug: string) => {
    setFieldsOpen(false);
    if (slug === categoryRef.current) return;
    setCategory(slug);
    window.history.replaceState(
      null,
      "",
      withBasePath(slug ? `/feed?category=${slug}` : "/feed"),
    );
  }, []);

  const activeFact = facts[activeIndex];
  const activeCategory = activeFact
    ? CATEGORY_BY_SLUG.get(activeFact.category)
    : category
      ? CATEGORY_BY_SLUG.get(category)
      : undefined;
  const palette: Palette = activeCategory ?? DARK;
  const activeSaved = activeFact ? savedIds.has(activeFact.id) : false;
  const filteredCategory = category ? CATEGORY_BY_SLUG.get(category) : undefined;
  const odiaUI = filteredCategory?.slug === "odia";
  const endPalette: Palette = filteredCategory ?? DARK;

  const progress =
    initialRemainingRef.current && remaining !== null
      ? Math.min(
          100,
          Math.max(
            0,
            ((initialRemainingRef.current - remaining) /
              initialRemainingRef.current) *
              100,
          ),
        )
      : 0;

  const toggleSave = useCallback(
    async (fact?: Fact) => {
      if (!fact) return;
      const wasSaved = savedIdsRef.current.has(fact.id);
      setSavedIds((current) => {
        const next = new Set(current);
        if (wasSaved) next.delete(fact.id);
        else next.add(fact.id);
        return next;
      });
      try {
        await apiPost("/api/bookmarks", {
          factId: fact.id,
          bookmarked: !wasSaved,
        });
        showToast(
          odiaChrome()
            ? wasSaved
              ? "ପାଠାଗାରରୁ ହଟାଗଲା"
              : "ପାଠାଗାରରେ ସଞ୍ଚିତ ହେଲା"
            : wasSaved
              ? "Removed from library"
              : "Saved to library",
        );
      } catch {
        setSavedIds((current) => {
          const next = new Set(current);
          if (wasSaved) next.add(fact.id);
          else next.delete(fact.id);
          return next;
        });
        showToast(
          odiaChrome()
            ? "ପାଠାଗାର ଅପଡେଟ୍ ହେଲା ନାହିଁ"
            : "Could not update the library",
        );
      }
    },
    [showToast],
  );

  const share = useCallback(
    async (fact?: Fact) => {
      if (!fact) return;
      const result = await shareFact(fact);
      if (result === "copied") {
        showToast(odiaChrome() ? "ଲିଙ୍କ୍ କପି ହେଲା" : "Link copied");
      }
    },
    [showToast],
  );

  const generateMore = async () => {
    if (generating) return;
    setGenerating(true);
    setGenerateError(null);
    try {
      const result = await apiPost<{ category: string; facts: Fact[] }>(
        "/api/generate",
        category ? { category } : {},
      );
      const known = new Set(factsRef.current.map((fact) => fact.id));
      const fresh = result.facts.filter((fact) => !known.has(fact.id));
      if (!fresh.length) {
        setGenerateError(
          odiaChrome()
            ? "ନୂଆ କାର୍ଡ ଆସିଲା ନାହିଁ। ଅନ୍ୟ ଫିଲ୍ଡ ଚେଷ୍ଟା କରନ୍ତୁ।"
            : "No new cards came back. Try another field.",
        );
        return;
      }
      setFacts((current) => [...current, ...fresh]);
      setRemaining((current) => (current ?? 0) + fresh.length);
      initialRemainingRef.current =
        (initialRemainingRef.current ?? 0) + fresh.length;
      hasMoreRef.current = false;
      setHasMore(false);
      showToast(
        odiaChrome()
          ? `${fresh.length}ଟି ନୂଆ କାର୍ଡ ଯୋଡ଼ାଗଲା`
          : `${fresh.length} new cards added`,
      );
    } catch (generationError) {
      setGenerateError(
        generationError instanceof Error
          ? generationError.message
          : odiaChrome()
            ? "ଖୋଜକ ବ୍ୟସ୍ତ ଅଛନ୍ତି। ପୁଣି ଚେଷ୍ଟା କରନ୍ତୁ।"
            : "The researcher is busy. Try again.",
      );
    } finally {
      setGenerating(false);
    }
  };

  const retryInitial = () => {
    setLoading(true);
    setError(null);
    void loadPage(true);
  };

  const virtualItems = rowVirtualizer.getVirtualItems();
  const loadingInitial = loading && facts.length === 0;

  const toggleFullscreen = async () => {
    try {
      if (document.fullscreenElement) {
        await document.exitFullscreen();
        return;
      }
      if (typeof document.documentElement.requestFullscreen !== "function") {
        showToast(
          odiaChrome()
            ? "ଆଇଫୋନରେ ସେୟାର → ହୋମ୍ ସ୍କ୍ରିନରେ ଯୋଡ଼ନ୍ତୁ"
            : "On iPhone, use Share → Add to Home Screen for full screen",
        );
        return;
      }
      await document.documentElement.requestFullscreen({ navigationUI: "hide" });
    } catch {
      showToast(
        odiaChrome()
          ? "ଏହି ବ୍ରାଉଜରରେ ଫୁଲ୍ ସ୍କ୍ରିନ୍ ଉପଲବ୍ଧ ନାହିଁ"
          : "Full screen is not available in this browser",
      );
    }
  };

  const handleSurfaceClick = (event: MouseEvent<HTMLDivElement>) => {
    const target = event.target as HTMLElement | null;
    if (
      target?.closest(
        "button, a, summary, details, input, textarea, select, label",
      )
    ) {
      return;
    }
    setControlsVisible((visible) => !visible);
  };

  return (
    <div className="relative h-[100dvh] w-full overflow-hidden bg-[#0b0b0c]">
      <div
        ref={scrollRef}
        onClick={handleSurfaceClick}
        className="app-scroll h-full w-full overflow-y-auto"
        aria-live="polite"
      >
        {loadingInitial ? (
          <LoadingScreen category={filteredCategory} />
        ) : error && facts.length === 0 ? (
          <section
            className="app-screen flex flex-col items-center justify-center px-8 text-center"
            style={{ background: endPalette.background, color: endPalette.foreground }}
          >
            <span
              className={`text-[10px] opacity-50 ${
                odiaUI
                  ? "font-odia tracking-[0.04em]"
                  : "font-mono uppercase tracking-[0.22em]"
              }`}
            >
              {odiaUI ? "ଟିକେ ଅସୁବିଧା" : "a small snag"}
            </span>
            <h1
              className={`mt-4 text-4xl tracking-[-0.03em] ${
                odiaUI ? "font-odia leading-[1.3]" : "font-display"
              }`}
            >
              {odiaUI ? "ଷ୍ଟାକ୍ ଅଟକି ଯାଇଛି।" : "The stack is stuck."}
            </h1>
            <p
              className={`mt-3 max-w-sm text-sm leading-relaxed opacity-65 ${
                odiaUI ? "font-odia leading-[1.7]" : ""
              }`}
            >
              {error}
            </p>
            <button
              type="button"
              onClick={retryInitial}
              className={`mt-7 flex items-center gap-2 rounded-full border border-current/25 px-5 py-3 text-sm ${
                odiaUI ? "font-odia" : ""
              }`}
            >
              <RotateCw size={15} /> {odiaUI ? "ପୁଣି ଚେଷ୍ଟା କରନ୍ତୁ" : "Try again"}
            </button>
          </section>
        ) : facts.length === 0 ? (
          <section
            className="app-screen flex flex-col items-center justify-center px-8 text-center"
            style={{ background: endPalette.background, color: endPalette.foreground }}
          >
            <span
              className={`text-[10px] opacity-50 ${
                odiaUI
                  ? "font-odia tracking-[0.04em]"
                  : "font-mono uppercase tracking-[0.22em]"
              }`}
            >
              {odiaUI ? "ଡ୍ରୟର ଖାଲି" : "drawer empty"}
            </span>
            <h1
              className={`mt-4 max-w-md text-[2.5rem] tracking-[-0.04em] ${
                odiaUI ? "font-odia leading-[1.35]" : "font-display leading-[1.02]"
              }`}
            >
              {odiaUI
                ? "ଏହି ଫିଲ୍ଡ ଆପଣ ପୂରା ପଢ଼ି ସାରିଛନ୍ତି।"
                : "You have read this one clean."}
            </h1>
            <p
              className={`mt-4 max-w-sm text-sm leading-relaxed opacity-65 ${
                odiaUI ? "font-odia leading-[1.75]" : ""
              }`}
            >
              {odiaUI
                ? "ଏଠାରେ ସବୁ କାର୍ଡ ପଛରେ ରହିଗଲା। ଚାରିଟି ନୂଆ ସ୍ରୋତଯୁକ୍ତ କାର୍ଡ ମାଗନ୍ତୁ କିମ୍ବା ଅନ୍ୟ ଫିଲ୍ଡ ଖୋଲନ୍ତୁ।"
                : "Every card here is behind you. Ask the researcher for four fresh sourced facts, or open another field."}
            </p>
            <div className="mt-7 flex flex-wrap items-center justify-center gap-2">
              <button
                type="button"
                onClick={generateMore}
                disabled={generating}
                className="flex items-center gap-2 rounded-full bg-[#f5f0e6] px-5 py-3 text-sm font-medium text-[#111] disabled:opacity-50"
              >
                {generating ? (
                  <Loader2 size={15} className="animate-spin" />
                ) : (
                  <Sparkles size={15} />
                )}
                {generating
                  ? odiaUI
                    ? "ଖୋଜୁଛି…"
                    : "Researching…"
                  : odiaUI
                    ? "ଆଉ ଚାରିଟି ମାଗନ୍ତୁ"
                    : "Ask for four more"}
              </button>
              <button
                type="button"
                onClick={() => setFieldsOpen(true)}
                className={`flex items-center gap-2 rounded-full border border-current/25 px-5 py-3 text-sm ${
                  odiaUI ? "font-odia" : ""
                }`}
              >
                <LayoutGrid size={14} /> {odiaUI ? "ଫିଲ୍ଡ ଖୋଲନ୍ତୁ" : "Open a field"}
              </button>
            </div>
            {generateError && (
              <p
                className={`mt-4 max-w-sm text-xs opacity-60 ${
                  odiaUI ? "font-odia" : ""
                }`}
              >
                {generateError}
              </p>
            )}
          </section>
        ) : (
          <div
            style={{
              height: `${rowVirtualizer.getTotalSize()}px`,
              position: "relative",
              width: "100%",
            }}
          >
            {virtualItems.map((virtualItem) => {
              const fact = facts[virtualItem.index];
              return (
                <div
                  key={fact?.id ?? "the-end"}
                  className="app-screen"
                  style={{
                    position: "absolute",
                    top: 0,
                    left: 0,
                    width: "100%",
                    height: viewport || undefined,
                    transform: `translateY(${virtualItem.start}px)`,
                  }}
                >
                  {fact ? (
                    <FactScreen
                      fact={fact}
                      index={virtualItem.index}
                      saved={savedIds.has(fact.id)}
                      chrome="minimal"
                      active={virtualItem.index === activeIndex}
                      onOpenSources={() => setSheetFact(fact)}
                    />
                  ) : (
                    <section
                      className="app-screen flex w-full flex-col items-center justify-center px-7 pb-[calc(env(safe-area-inset-bottom)+96px)] pt-[calc(env(safe-area-inset-top)+84px)] text-center"
                      style={{
                        background: endPalette.background,
                        color: endPalette.foreground,
                      }}
                    >
                      {loadingMore ? (
                        <>
                          <Loader2 size={18} className="animate-spin opacity-45" />
                          <p
                            className={`mt-5 text-[9px] opacity-45 ${
                              odiaUI
                                ? "font-odia tracking-[0.04em]"
                                : "font-mono uppercase tracking-[0.2em]"
                            }`}
                          >
                            {odiaUI
                              ? "ପରବର୍ତ୍ତୀ କାର୍ଡ ଆଣୁଛି"
                              : "pulling the next cards"}
                          </p>
                        </>
                      ) : error ? (
                        <>
                          <p
                            className={`text-[9px] opacity-45 ${
                              odiaUI
                                ? "font-odia tracking-[0.04em]"
                                : "font-mono uppercase tracking-[0.2em]"
                            }`}
                          >
                            {odiaUI ? "ଟିକେ ଅସୁବିଧା" : "a small snag"}
                          </p>
                          <h2
                            className={`mt-3 text-3xl tracking-[-0.03em] ${
                              odiaUI
                                ? "font-odia leading-[1.35]"
                                : "font-display"
                            }`}
                          >
                            {odiaUI
                              ? "ଆଉ କାର୍ଡ ଆଣିପାରିଲୁ ନାହିଁ।"
                              : "Could not fetch more."}
                          </h2>
                          <button
                            type="button"
                            onClick={() => void loadPage(false)}
                            className={`mt-5 flex items-center gap-2 rounded-full border border-current/25 px-4 py-2.5 text-sm ${
                              odiaUI ? "font-odia" : ""
                            }`}
                          >
                            <RotateCw size={14} /> {odiaUI ? "ପୁଣି ଚେଷ୍ଟା" : "Retry"}
                          </button>
                        </>
                      ) : generating ? (
                        <>
                          <Loader2 size={18} className="animate-spin opacity-45" />
                          <p
                            className={`mt-5 text-[9px] opacity-45 ${
                              odiaUI
                                ? "font-odia tracking-[0.04em]"
                                : "font-mono uppercase tracking-[0.2em]"
                            }`}
                          >
                            {odiaUI
                              ? "ଖୋଜକ ପଢ଼ୁଛନ୍ତି"
                              : "the researcher is reading"}
                          </p>
                        </>
                      ) : hasMore ? (
                        <>
                          <Loader2 size={18} className="animate-spin opacity-45" />
                          <p
                            className={`mt-5 text-[9px] opacity-45 ${
                              odiaUI
                                ? "font-odia tracking-[0.04em]"
                                : "font-mono uppercase tracking-[0.2em]"
                            }`}
                          >
                            {odiaUI
                              ? "ଅନ୍ୟ ଏକ କାର୍ଡ ଖୋଜୁଛି"
                              : "finding another card"}
                          </p>
                        </>
                      ) : (
                        <>
                          <span
                            className={`text-[9px] opacity-45 ${
                              odiaUI
                                ? "font-odia tracking-[0.04em]"
                                : "font-mono uppercase tracking-[0.22em]"
                            }`}
                          >
                            {odiaUI ? "ଷ୍ଟାକର ଶେଷ" : "end of the stack"}
                          </span>
                          <h2
                            className={`mt-4 max-w-md text-[2.4rem] tracking-[-0.04em] ${
                              odiaUI
                                ? "font-odia leading-[1.35]"
                                : "font-display leading-[1.02]"
                            }`}
                          >
                            {odiaUI
                              ? "ସ୍କ୍ରୋଲର ଶାନ୍ତ ଶେଷ।"
                              : "A quiet end to the scroll."}
                          </h2>
                          <p
                            className={`mt-3 max-w-sm text-sm leading-relaxed opacity-60 ${
                              odiaUI ? "font-odia leading-[1.75]" : ""
                            }`}
                          >
                            {odiaUI
                              ? "ଏଠାରେ କିଛି ଫେରିପାଏ ନାହିଁ। ଖୋଜକ ଏହି ଫିଲ୍ଡକୁ ଆଉ ଚାରିଟି ସ୍ରୋତଯୁକ୍ତ କାର୍ଡ ଆଣିପାରିବେ।"
                              : "Nothing repeats here. The researcher can pull four more sourced facts into this field."}
                          </p>
                          <div className="mt-6 flex flex-wrap items-center justify-center gap-2">
                            <button
                              type="button"
                              onClick={generateMore}
                              disabled={generating}
                              className="flex items-center gap-2 rounded-full bg-[#f5f0e6] px-5 py-3 text-sm font-medium text-[#111] disabled:opacity-50"
                            >
                              {generating ? (
                                <Loader2 size={15} className="animate-spin" />
                              ) : (
                                <Sparkles size={15} />
                              )}
                              {generating
                                ? odiaUI
                                  ? "ଖୋଜୁଛି…"
                                  : "Researching…"
                                : odiaUI
                                  ? "ଆଉ ଚାରିଟି ମାଗନ୍ତୁ"
                                  : "Ask for four more"}
                            </button>
                            <Link
                              href="/bookmarks"
                              className={`flex items-center gap-2 rounded-full border border-current/25 px-5 py-3 text-sm ${
                                odiaUI ? "font-odia" : ""
                              }`}
                            >
                              <Library size={14} /> {odiaUI ? "ପାଠାଗାର" : "Library"}
                            </Link>
                          </div>
                          {generateError && (
                            <p
                              className={`mt-4 max-w-sm text-xs opacity-60 ${
                                odiaUI ? "font-odia" : ""
                              }`}
                            >
                              {generateError}
                            </p>
                          )}
                        </>
                      )}
                    </section>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      <div
        className={cn(
          "pointer-events-none fixed inset-x-0 top-0 z-40 h-[2px] bg-white/[0.06] transition-opacity duration-300",
          controlsVisible ? "opacity-100" : "opacity-0",
        )}
      >
        <div
          className="h-full transition-[width] duration-300 ease-out"
          style={{
            width: `${progress}%`,
            background: palette.accent,
            opacity: 0.8,
          }}
        />
      </div>

      <div
        className={cn(
          "fixed bottom-[calc(env(safe-area-inset-bottom)+10px)] left-1/2 z-40 -translate-x-1/2 transition-all duration-300",
          controlsVisible
            ? "translate-y-0 opacity-100"
            : "pointer-events-none translate-y-2 opacity-0",
        )}
      >
        <div className="flex items-center gap-0.5 rounded-full border border-white/10 bg-black/40 px-1 py-1 shadow-[0_10px_40px_-12px_rgba(0,0,0,.8)] backdrop-blur-lg">
          <MiniButton
            icon={<LayoutGrid size={15} strokeWidth={1.6} />}
            label="Fields"
            onClick={() => setFieldsOpen(true)}
          />
          <MiniButton
            icon={
              activeSaved ? (
                <BookmarkCheck size={15} strokeWidth={1.7} />
              ) : (
                <Bookmark size={15} strokeWidth={1.6} />
              )
            }
            label={activeSaved ? "Remove from library" : "Save"}
            onClick={() => void toggleSave(activeFact)}
            disabled={!activeFact}
            active={activeSaved}
          />
          <Link
            href="/bookmarks"
            aria-label="Library"
            title="Library"
            onClick={(event) => event.stopPropagation()}
            className="flex h-8 w-8 items-center justify-center rounded-full text-[#f5f0e6] opacity-45 transition hover:opacity-90 active:scale-95"
          >
            <Library size={15} strokeWidth={1.6} />
          </Link>
          <MiniButton
            icon={<Share2 size={15} strokeWidth={1.6} />}
            label="Share"
            onClick={() => void share(activeFact)}
            disabled={!activeFact}
          />
          <span aria-hidden="true" className="mx-0.5 h-4 w-px bg-white/10" />
          <MiniButton
            icon={
              isFullscreen ? (
                <Minimize2 size={14} strokeWidth={1.6} />
              ) : (
                <Maximize2 size={14} strokeWidth={1.6} />
              )
            }
            label={isFullscreen ? "Exit full screen" : "Full screen"}
            onClick={() => void toggleFullscreen()}
          />
        </div>
      </div>

      {!controlsVisible && (
        <button
          type="button"
          onClick={() => setControlsVisible(true)}
          aria-label="Show controls"
          className="fixed bottom-[calc(env(safe-area-inset-bottom)+8px)] left-1/2 z-40 h-1.5 w-8 -translate-x-1/2 rounded-full bg-white/25 backdrop-blur-md"
        />
      )}

      {toast && (
        <div
          className={`pointer-events-none fixed bottom-[calc(env(safe-area-inset-bottom)+62px)] left-1/2 z-50 -translate-x-1/2 whitespace-nowrap rounded-full bg-[#f5f0e6] px-4 py-2 text-[11px] font-medium text-[#14110a] shadow-2xl ${
            odiaChrome() ? "font-odia" : ""
          }`}
        >
          {toast}
        </div>
      )}

      <SourcesSheet
        fact={sheetFact}
        saved={sheetFact ? savedIds.has(sheetFact.id) : false}
        onClose={() => setSheetFact(null)}
        onToggleSave={() => void toggleSave(sheetFact ?? undefined)}
        onShare={() => void share(sheetFact ?? undefined)}
      />

      {fieldsOpen && (
        <FieldPicker
          current={category}
          onClose={() => setFieldsOpen(false)}
          onSelect={(slug) => {
            setFieldsOpen(false);
            changeCategory(slug);
          }}
        />
      )}
    </div>
  );
}
