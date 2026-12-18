"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import type { CSSProperties } from "react";
import gsap from "gsap";
import { useRouter } from "next/navigation";
import { CATEGORIES, type Category } from "@/lib/categories";

export type CategoryCard = Category;
export type CategoryStackProps = {
  cards?: CategoryCard[];
  tagline?: [string, string];
  ctaLabel?: string;
  ctaHref?: string;
  onCta?: () => void;
  tone?: "light" | "dark";
  countLabel?: string;
  cursorLabel?: string;
  onSelect?: (card: CategoryCard, index: number) => void;
  height?: string;
  className?: string;
};

const FALL = 1.6;

export const slotOf = (k: number, roll: number, n: number) =>
  ((((k - roll + FALL) % n) + n) % n) - FALL;

export function cardPose(
  k: number,
  roll: number,
  hover: number,
  lift: number,
  n: number,
) {
  const s = slotOf(k, roll, n);
  let y: number;
  let z: number;
  let rot: number;

  if (s >= 0) {
    y = -s * 0.15 - s * s * 0.003;
    z = -s * 0.15;
    rot = Math.min(s, 1) * 12;
  } else {
    y = -s * 0.75;
    z = -s * 0.04;
    rot = 0;
  }

  if (hover >= 0 && lift > 0) {
    if (k === hover) {
      rot *= 1 - lift;
      y -= lift * 0.1;
      z += lift * 0.08;
    } else if (s < slotOf(hover, roll, n)) {
      y += lift * 0.62;
    } else {
      y -= lift * 0.05;
    }
  }

  const back = Math.min(13, n - FALL);
  const opacity =
    s < -1
      ? Math.max(0, (s + FALL) / 0.6)
      : s > back - 1.5
        ? Math.max(0, (back - s) / 1.5)
        : 1;

  return { y, z, rot, opacity, slot: s };
}

const useIsoLayoutEffect =
  typeof window === "undefined" ? useEffect : useLayoutEffect;
const reduced = () =>
  typeof window !== "undefined" &&
  window.matchMedia("(prefers-reduced-motion: reduce)").matches;

function Art({ face, slug }: { face: Category["face"]; slug: string }) {
  switch (face) {
    case "editorial":
      return (
        <div className="cat-art cat-art-editorial">
          <span className="cat-big-number">01</span>
          <span className="cat-sun" />
          <span className="cat-rule cat-rule-a" />
          <span className="cat-rule cat-rule-b" />
          <span className="cat-small-note">mind / behaviour / bias</span>
        </div>
      );
    case "orbit":
      return (
        <div className="cat-art cat-art-orbit">
          <svg viewBox="0 0 460 460" fill="none" aria-hidden="true">
            <ellipse cx="230" cy="230" rx="190" ry="68" stroke="currentColor" strokeOpacity=".35" />
            <ellipse cx="230" cy="230" rx="190" ry="68" stroke="currentColor" strokeOpacity=".35" transform="rotate(60 230 230)" />
            <ellipse cx="230" cy="230" rx="190" ry="68" stroke="currentColor" strokeOpacity=".35" transform="rotate(120 230 230)" />
            <circle cx="230" cy="230" r="46" fill="currentColor" />
            <circle cx="403" cy="168" r="10" fill="currentColor" />
            <circle cx="117" cy="343" r="7" fill="currentColor" />
          </svg>
        </div>
      );
    case "index":
      return (
        <div className="cat-art cat-art-index">
          <div className="cat-index-row">
            <span>1919</span>
            <span>molasses / boston</span>
          </div>
          <div className="cat-index-row">
            <span>1518</span>
            <span>dancing / strasbourg</span>
          </div>
          <div className="cat-index-row">
            <span>1901</span>
            <span>antikythera / aegean</span>
          </div>
          <div className="cat-index-row">
            <span>1932</span>
            <span>emu / australia</span>
          </div>
          <span className="cat-index-stamp">filed</span>
        </div>
      );
    case "quote":
      return (
        <div className="cat-art cat-art-quote">
          <span className="cat-quote-mark">“</span>
          <span className="cat-quote-line" />
          <span className="cat-quote-note">the unexamined card is not worth reading</span>
        </div>
      );
    case "terminal":
      return (
        <div className="cat-art cat-art-terminal">
          <div className="cat-terminal-bar">
            <i />
            <i />
            <i />
            <span>scroll://{slug}</span>
          </div>
          <div className="cat-terminal-body">
            <p><em>$</em> read --daily</p>
            <p className="cat-dim">resolving sources…</p>
            <p>tools ⇢ culture ⇢ us</p>
            <p><span className="cat-caret" /> <span className="cat-dim">ready</span></p>
          </div>
        </div>
      );
    case "starmap":
      return (
        <div className="cat-art cat-art-starmap">
          <svg viewBox="0 0 460 460" fill="none" aria-hidden="true">
            <circle cx="230" cy="230" r="196" stroke="currentColor" strokeOpacity=".22" />
            <circle cx="230" cy="230" r="136" stroke="currentColor" strokeOpacity=".16" />
            <circle cx="230" cy="230" r="54" fill="currentColor" fillOpacity=".9" />
            <path d="M54 303 150 218l64 18 59-98 94 43" stroke="currentColor" strokeOpacity=".45" strokeDasharray="2 7" />
            <circle cx="54" cy="303" r="4.5" fill="currentColor" />
            <circle cx="150" cy="218" r="3.5" fill="currentColor" />
            <circle cx="214" cy="236" r="5" fill="currentColor" />
            <circle cx="273" cy="138" r="3" fill="currentColor" />
            <circle cx="367" cy="181" r="4" fill="currentColor" />
          </svg>
          <span className="cat-star-note">13.8 billion years / no rush</span>
        </div>
      );
    case "specimen":
      return (
        <div className="cat-art cat-art-specimen">
          <span className="cat-blob cat-blob-a" />
          <span className="cat-blob cat-blob-b" />
          <span className="cat-blob cat-blob-c" />
          <span className="cat-specimen-ring" />
          <span className="cat-specimen-note">specimen no. 08</span>
        </div>
      );
    case "network":
      return (
        <div className="cat-art cat-art-network">
          <svg viewBox="0 0 460 460" fill="none" aria-hidden="true">
            <g stroke="currentColor" strokeOpacity=".38">
              <path d="M90 160 230 92l142 76-54 160-180 42-48-210Z" />
              <path d="M90 160l140 96 142-88M230 92v164l88 72M230 256l-142 114M372 168l-54 160M90 160l-48 210" />
            </g>
            <g fill="currentColor">
              <circle cx="230" cy="92" r="9" />
              <circle cx="372" cy="168" r="7" />
              <circle cx="318" cy="328" r="8" />
              <circle cx="138" cy="370" r="6" />
              <circle cx="90" cy="160" r="10" />
              <circle cx="230" cy="256" r="12" />
            </g>
          </svg>
          <span className="cat-network-note">signal / self / signal</span>
        </div>
      );
    case "crowd":
      return (
        <div className="cat-art cat-art-crowd">
          {Array.from({ length: 36 }).map((_, index) => (
            <i key={index} style={{ animationDelay: `${index * 90}ms` }} />
          ))}
          <span className="cat-crowd-note">we are the pattern</span>
        </div>
      );
    case "bars":
      return (
        <div className="cat-art cat-art-bars">
          <div className="cat-bars">
            {[38, 62, 44, 78, 56, 92, 70, 48, 84, 66, 98, 58].map(
              (height, index) => (
                <i key={index} style={{ height: `${height}%` }} />
              ),
            )}
          </div>
          <span className="cat-bars-line" />
          <span className="cat-bars-note">price / incentive / outcome</span>
        </div>
      );
    case "contour":
      return (
        <div className="cat-art cat-art-contour">
          <svg viewBox="0 0 460 460" fill="none" aria-hidden="true">
            {Array.from({ length: 9 }).map((_, index) => (
              <path
                key={index}
                d={`M${20 + index * 12} 360C${90 - index * 4} ${260 - index * 14} ${180 + index * 8} ${300 - index * 9} ${250 + index * 4} ${190 - index * 7}S${380 + index * 5} ${120 - index * 4} ${440 - index * 9} ${60 + index * 6}`}
                stroke="currentColor"
                strokeOpacity={0.16 + index * 0.055}
              />
            ))}
          </svg>
          <span className="cat-contour-dot" />
          <span className="cat-contour-note">51°S 123°W / nowhere, precisely</span>
        </div>
      );
    case "eclipse":
      return (
        <div className="cat-art cat-art-eclipse">
          <span className="cat-eclipse-ring" />
          <span className="cat-eclipse-core" />
          <span className="cat-eclipse-spark" />
          <span className="cat-eclipse-note">unresolved / keep looking</span>
        </div>
      );
    case "script":
      return (
        <div className="cat-art cat-art-script">
          <span className="cat-script-mark" aria-hidden="true">
            ଓ
          </span>
          <span className="cat-script-rule cat-script-rule-a" />
          <span className="cat-script-rule cat-script-rule-b" />
          <span className="cat-script-rule cat-script-rule-c" />
          <span className="cat-script-note">ଓଡ଼ିଆ · କବିତା ଓ ଗଳ୍ପ</span>
        </div>
      );
  }
}

function CategoryFace({
  card,
  index,
  total,
}: {
  card: CategoryCard;
  index: number;
  total: number;
}) {
  return (
    <div
      className={`cat-face cat-face-${card.face}`}
      style={
        {
          background: card.background,
          color: card.foreground,
          "--cat-accent": card.accent,
        } as CSSProperties
      }
    >
      <div className="cat-nav">
        <span className="cat-wordmark">SCROLL</span>
        <span className="cat-nav-mid">field notes / {String(index + 1).padStart(2, "0")}</span>
        <span className="cat-nav-end">a daily reading room</span>
      </div>

      <Art face={card.face} slug={card.slug} />

      <div className="cat-main">
        <p className="cat-kicker">{card.kicker}</p>
        <h3 className={`cat-name${card.name.length > 11 ? " cat-name-long" : ""}`}>
          {card.name}
        </h3>
        <p className="cat-blurb">{card.blurb}</p>
      </div>

      <div className="cat-foot">
        <span>{String(index + 1).padStart(2, "0")} / {String(total).padStart(2, "0")}</span>
        <span>{card.tagline}</span>
        <span>open drawer ↳</span>
      </div>
    </div>
  );
}

export default function CategoryStack({
  cards = CATEGORIES,
  tagline = ["Filed by curiosity.", "Read without repeats."],
  ctaLabel = "Read the feed",
  ctaHref = "/feed",
  onCta,
  tone = "dark",
  countLabel = "drawers",
  cursorLabel = "Open drawer",
  onSelect,
  height = "100svh",
  className = "",
}: CategoryStackProps) {
  const router = useRouter();
  const rootRef = useRef<HTMLDivElement>(null);
  const cardRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const cursorRef = useRef<HTMLDivElement>(null);
  const state = useRef({
    roll: 0,
    target: 0,
    hover: -1,
    lifts: [] as number[],
    ch: 300,
    cw: 480,
    front: 0,
  });
  const [front, setFront] = useState(0);
  const [hover, setHover] = useState(-1);
  const n = cards.length;

  const open = (card: CategoryCard) => {
    if (onSelect) {
      onSelect(card, cards.indexOf(card));
      return;
    }
    router.push(`/feed?category=${card.slug}`);
  };

  useIsoLayoutEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    const st = state.current;
    st.lifts = cards.map((_, i) => st.lifts[i] ?? 0);

    const size = () => {
      const width = root.clientWidth;
      const height = root.clientHeight;
      const narrow = width < 720;
      st.cw = Math.min(
        narrow ? width * 0.86 : width * 0.46,
        (height * 0.6 * 1280) / 800,
      );
      st.ch = (st.cw * 800) / 1280;
      root.style.setProperty("--cat-cw", `${st.cw}px`);
      root.style.setProperty("--cat-ch", `${st.ch}px`);
      root.style.setProperty("--cat-k", String(st.cw / 1280));
    };

    const place = () => {
      for (let k = 0; k < n; k++) {
        const el = cardRefs.current[k];
        if (!el) continue;
        const pose = cardPose(
          k,
          st.roll,
          st.hover,
          st.hover >= 0 ? st.lifts[st.hover] : 0,
          n,
        );
        el.style.transform = `translate3d(-50%, ${(pose.y * st.ch).toFixed(
          2,
        )}px, ${(pose.z * st.ch).toFixed(2)}px) rotateX(${(-pose.rot).toFixed(
          2,
        )}deg)`;
        el.style.opacity = pose.opacity.toFixed(3);
        el.style.zIndex = String(Math.round(1000 - pose.slot * 10));
        el.style.visibility = pose.opacity <= 0 ? "hidden" : "visible";
        el.style.setProperty(
          "--cat-shade",
          Math.min(0.2, Math.max(0, (pose.slot - 3) * 0.025)).toFixed(3),
        );
      }
    };

    const tick = () => {
      const ease = reduced() ? 1 : 0.085;
      st.roll += (st.target - st.roll) * ease;
      if (Math.abs(st.target - st.roll) < 0.0005) st.roll = st.target;
      for (let k = 0; k < n; k++) {
        const goal = k === st.hover ? 1 : 0;
        st.lifts[k] += (goal - st.lifts[k]) * (reduced() ? 1 : 0.12);
      }
      const next = ((Math.round(st.roll) % n) + n) % n;
      if (next !== st.front) {
        st.front = next;
        setFront(next);
      }
      place();
    };

    size();
    place();
    const observer = new ResizeObserver(() => {
      size();
      place();
    });
    observer.observe(root);
    gsap.ticker.add(tick);
    return () => {
      observer.disconnect();
      gsap.ticker.remove(tick);
    };
  }, [n, cards]);

  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    const st = state.current;

    let snap = 0;
    const onWheel = (event: WheelEvent) => {
      const delta =
        Math.abs(event.deltaY) > Math.abs(event.deltaX)
          ? event.deltaY
          : event.deltaX;
      event.preventDefault();
      const pixels = event.deltaMode === 1 ? delta * 32 : delta;
      st.target += pixels / 420;
      clearTimeout(snap);
      snap = window.setTimeout(() => {
        st.target = Math.round(st.target);
      }, 160);
    };

    let drag: { id: number; y: number; target: number; moved: boolean } | null =
      null;
    const onDown = (event: PointerEvent) => {
      if (event.pointerType === "mouse" && event.button !== 0) return;
      drag = {
        id: event.pointerId,
        y: event.clientY,
        target: st.target,
        moved: false,
      };
    };
    const onMove = (event: PointerEvent) => {
      if (!drag || drag.id !== event.pointerId) return;
      const delta = drag.y - event.clientY;
      if (!drag.moved && Math.abs(delta) > 6) {
        drag.moved = true;
        root.setPointerCapture(event.pointerId);
      }
      if (drag.moved) st.target = drag.target + delta / (st.ch * 0.42);
    };
    const onUp = (event: PointerEvent) => {
      if (!drag || drag.id !== event.pointerId) return;
      if (drag.moved) {
        st.target = Math.round(st.target);
        root.addEventListener(
          "click",
          (clickEvent) => clickEvent.stopPropagation(),
          { capture: true, once: true },
        );
      }
      drag = null;
    };

    root.addEventListener("wheel", onWheel, { passive: false });
    root.addEventListener("pointerdown", onDown);
    root.addEventListener("pointermove", onMove);
    root.addEventListener("pointerup", onUp);
    root.addEventListener("pointercancel", onUp);
    return () => {
      root.removeEventListener("wheel", onWheel);
      root.removeEventListener("pointerdown", onDown);
      root.removeEventListener("pointermove", onMove);
      root.removeEventListener("pointerup", onUp);
      root.removeEventListener("pointercancel", onUp);
      clearTimeout(snap);
    };
  }, [n]);

  useEffect(() => {
    const root = rootRef.current;
    const cursor = cursorRef.current;
    if (!root || !cursor) return;
    const x = gsap.quickTo(cursor, "x", {
      duration: reduced() ? 0 : 0.35,
      ease: "power3.out",
    });
    const y = gsap.quickTo(cursor, "y", {
      duration: reduced() ? 0 : 0.35,
      ease: "power3.out",
    });
    const onMove = (event: PointerEvent) => {
      if (event.pointerType !== "mouse") return;
      const rect = root.getBoundingClientRect();
      x(event.clientX - rect.left);
      y(event.clientY - rect.top);
    };
    root.addEventListener("pointermove", onMove);
    return () => root.removeEventListener("pointermove", onMove);
  }, []);

  const setLift = (index: number) => {
    state.current.hover = index;
    setHover(index);
  };

  const go = (delta: number) => {
    const st = state.current;
    st.target = Math.round(st.target) + delta;
  };

  const shown = hover >= 0 ? hover : front;
  const card = cards[shown];

  return (
    <div
      ref={rootRef}
      className={`cat-root cat-tone-${tone}${hover >= 0 ? " cat-lifting" : ""}${
        className ? ` ${className}` : ""
      }`}
      style={{ "--cat-h": height } as CSSProperties}
      onKeyDown={(event) => {
        if (event.key === "ArrowDown" || event.key === "PageDown") {
          event.preventDefault();
          go(1);
        } else if (event.key === "ArrowUp" || event.key === "PageUp") {
          event.preventDefault();
          go(-1);
        }
      }}
    >
      <style>{CSS}</style>

      <div className="cat-stage">
        {cards.map((item, index) => (
          <button
            key={item.slug}
            ref={(element) => {
              cardRefs.current[index] = element;
            }}
            type="button"
            className={`cat-card${index === hover ? " cat-on" : ""}`}
            aria-label={`${item.name}, drawer ${index + 1} of ${n}`}
            tabIndex={index === front ? 0 : -1}
            onPointerEnter={(event) => {
              if (event.pointerType === "mouse") setLift(index);
            }}
            onPointerLeave={(event) => {
              if (
                event.pointerType === "mouse" &&
                state.current.hover === index
              ) {
                setLift(-1);
              }
            }}
            onFocus={() => setLift(index)}
            onBlur={() => setLift(-1)}
            onClick={() => {
              if (hover !== index) {
                setLift(index);
                return;
              }
              open(item);
            }}
          >
            <span className="cat-card-in">
              <CategoryFace card={item} index={index} total={n} />
            </span>
          </button>
        ))}
      </div>

      <div className="cat-label cat-left" aria-live="polite">
        <span className="cat-mono">
          {hover >= 0
            ? `drawer ${String(shown + 1).padStart(2, "0")}`
            : `${String(shown + 1).padStart(2, "0")} \\ ${n}`}
        </span>
        <span className="cat-big">{hover >= 0 ? card?.name : "Choose a drawer"}</span>
      </div>
      <div className="cat-label cat-right">
        <span className="cat-big">
          {n} {countLabel}
        </span>
      </div>
      <div className="cat-mono cat-tag">
        {tagline[0]}
        <br />
        {tagline[1]}
      </div>
      {onCta ? (
        <button type="button" className="cat-mono cat-cta" onClick={onCta}>
          <span aria-hidden="true">↳</span> {ctaLabel}
        </button>
      ) : (
        <a className="cat-mono cat-cta" href={ctaHref}>
          <span aria-hidden="true">↳</span> {ctaLabel}
        </a>
      )}

      <div ref={cursorRef} className="cat-cursor" aria-hidden="true">
        <span>
          {cursorLabel}
          <svg viewBox="0 0 12 12" width="12" height="12">
            <path d="M2 1l9 5-4 1-2 4z" fill="currentColor" />
          </svg>
        </span>
      </div>
    </div>
  );
}

const CSS = `
.cat-root{position:relative;height:var(--cat-h);min-height:440px;width:100%;overflow:hidden;background:transparent;color:var(--ink);font-family:var(--font-sans),ui-sans-serif,system-ui,sans-serif;container:cat/inline-size;user-select:none;-webkit-user-select:none}
.cat-stage{position:absolute;inset:0;perspective:1100px;perspective-origin:50% 0%;touch-action:pan-x}
.cat-card{position:absolute;left:50%;top:86%;width:var(--cat-cw);height:var(--cat-ch);margin-top:calc(var(--cat-ch) / -2);padding:0;border:1px solid rgba(255,255,255,.14);border-radius:3px;background:#171410;cursor:pointer;transform-origin:50% 50%;backface-visibility:hidden;will-change:transform;outline:none;box-shadow:0 -1px 0 rgba(0,0,0,.08),0 28px 60px -30px rgba(36,31,24,.45)}
.cat-card::after{content:"";position:absolute;inset:0;background:#000;opacity:var(--cat-shade,0);pointer-events:none;transition:opacity .2s;border-radius:2px}
.cat-card:focus-visible{outline:2px solid var(--clay);outline-offset:4px}
.cat-card-in{position:absolute;inset:0;overflow:hidden;display:block;border-radius:2px}
.cat-root.cat-lifting .cat-card.cat-on{cursor:none}
.cat-label{position:absolute;top:50%;transform:translateY(-50%);display:flex;flex-direction:column;gap:.35rem;pointer-events:none;z-index:20}
.cat-left{left:clamp(16px,2.4cqw,36px)}
.cat-right{right:clamp(16px,2.4cqw,36px);text-align:right}
.cat-big{font-family:var(--font-display),Georgia,serif;font-size:clamp(16px,1.5cqw,24px);font-weight:400;letter-spacing:-.01em;line-height:1.1}
.cat-mono{font-family:var(--font-mono),ui-monospace,monospace;font-size:clamp(9px,.68cqw,11px);letter-spacing:.08em;text-transform:uppercase;line-height:1.45}
.cat-tag{position:absolute;left:clamp(16px,2.4cqw,36px);bottom:clamp(16px,2.6cqw,34px);z-index:20;pointer-events:none;color:var(--ink-faint)}
.cat-cta{position:absolute;right:clamp(16px,2.4cqw,36px);bottom:clamp(14px,2.4cqw,30px);z-index:20;color:var(--ink);text-decoration:none;padding:.55em .9em;background:rgba(36,31,24,.055);border:0;font:inherit;cursor:pointer;border-radius:3px;transition:background-color .2s}
.cat-cta:hover{background:rgba(36,31,24,.11)}
.cat-tone-dark{color:#f6f1e7}
.cat-tone-dark .cat-tag{color:rgba(246,241,231,.55)}
.cat-tone-dark .cat-cta{color:#f6f1e7;background:rgba(246,241,231,.09)}
.cat-tone-dark .cat-cta:hover{background:rgba(246,241,231,.16)}
.cat-tone-dark .cat-cursor span{background:#e9c46a;color:#17130a;box-shadow:0 10px 30px -10px rgba(233,196,106,.6)}
.cat-cursor{position:absolute;left:0;top:0;z-index:30;pointer-events:none;width:0;height:0}
.cat-cursor span{position:absolute;left:-40px;top:-40px;width:80px;height:80px;border-radius:50%;background:var(--clay);color:#fff7ea;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:4px;font-family:var(--font-mono),monospace;font-size:9px;letter-spacing:.07em;text-transform:uppercase;text-align:center;line-height:1.25;padding:0 14px;transform:scale(0);transition:transform .35s cubic-bezier(.2,.8,.2,1);box-shadow:0 10px 30px -10px rgba(180,85,45,.7)}
.cat-root.cat-lifting .cat-cursor span{transform:scale(1)}
@media (hover:none){.cat-cursor{display:none}}

.cat-face{position:absolute;left:0;top:0;width:1280px;height:800px;transform:scale(var(--cat-k,.4));transform-origin:0 0;overflow:hidden;text-align:left;font-family:var(--font-sans),ui-sans-serif,system-ui,sans-serif}
.cat-nav{position:absolute;left:0;right:0;top:0;height:64px;display:flex;align-items:center;justify-content:space-between;padding:0 44px;border-bottom:1px solid currentColor;border-bottom-color:color-mix(in srgb,currentColor 16%,transparent);font-family:var(--font-mono),monospace;font-size:11px;letter-spacing:.14em;text-transform:uppercase;z-index:5}
.cat-wordmark{font-weight:600;letter-spacing:.3em}
.cat-nav-mid{opacity:.55}
.cat-nav-end{opacity:.55}
.cat-main{position:absolute;left:64px;top:160px;width:660px;z-index:3}
.cat-kicker{font-family:var(--font-mono),monospace;font-size:14px;letter-spacing:.12em;text-transform:uppercase;opacity:.62;margin:0 0 26px}
.cat-name{font-family:var(--font-display),Georgia,serif;font-size:112px;font-weight:400;font-variation-settings:"opsz" 120,"SOFT" 40,"WONK" 1;line-height:.88;letter-spacing:-.045em;margin:0;max-width:660px}
.cat-name-long{font-size:94px}
.cat-blurb{font-size:21px;line-height:1.45;max-width:440px;margin:34px 0 0;opacity:.76;letter-spacing:-.01em}
.cat-foot{position:absolute;left:64px;right:64px;bottom:38px;display:flex;justify-content:space-between;align-items:center;border-top:1px solid currentColor;border-top-color:color-mix(in srgb,currentColor 16%,transparent);padding-top:18px;font-family:var(--font-mono),monospace;font-size:11px;letter-spacing:.1em;text-transform:uppercase;opacity:.62;z-index:4}
.cat-art{position:absolute;right:34px;top:104px;width:470px;height:600px;z-index:1;color:var(--cat-accent)}
.cat-art svg{width:100%;height:100%}

.cat-art-editorial .cat-big-number{position:absolute;right:-12px;bottom:-88px;font-family:var(--font-display),Georgia,serif;font-size:500px;line-height:1;color:currentColor;opacity:.1;letter-spacing:-.08em}
.cat-sun{position:absolute;right:64px;top:82px;width:280px;height:280px;border-radius:50%;background:currentColor;opacity:.9}
.cat-sun::after{content:"";position:absolute;left:140px;top:-80px;width:1px;height:440px;background:currentColor;opacity:.45}
.cat-rule{position:absolute;left:0;right:0;height:1px;background:currentColor;opacity:.38}
.cat-rule-a{top:38px}
.cat-rule-b{top:430px}
.cat-small-note{position:absolute;right:0;top:452px;font-family:var(--font-mono),monospace;font-size:11px;letter-spacing:.12em;text-transform:uppercase;opacity:.7}

.cat-art-index{border-left:1px solid currentColor;border-color:color-mix(in srgb,currentColor 28%,transparent);padding-left:26px}
.cat-index-row{display:flex;align-items:baseline;gap:20px;border-bottom:1px solid currentColor;border-color:color-mix(in srgb,currentColor 18%,transparent);padding:16px 0;font-family:var(--font-mono),monospace;text-transform:uppercase;letter-spacing:.06em}
.cat-index-row span:first-child{font-family:var(--font-display),Georgia,serif;font-size:40px;letter-spacing:-.02em}
.cat-index-row span:last-child{font-size:11px;opacity:.62}
.cat-index-stamp{position:absolute;right:0;bottom:0;border:2px solid currentColor;border-radius:50%;width:108px;height:108px;display:flex;align-items:center;justify-content:center;font-family:var(--font-mono),monospace;font-size:11px;letter-spacing:.16em;text-transform:uppercase;transform:rotate(-12deg);opacity:.55}

.cat-art-quote .cat-quote-mark{position:absolute;right:-30px;top:-120px;font-family:var(--font-display),Georgia,serif;font-size:560px;line-height:1;color:currentColor;opacity:.18}
.cat-quote-line{position:absolute;left:0;right:0;top:300px;height:1px;background:currentColor;opacity:.4}
.cat-quote-note{position:absolute;left:0;right:60px;top:324px;font-family:var(--font-mono),monospace;font-size:12px;line-height:1.6;letter-spacing:.08em;text-transform:uppercase;opacity:.65}

.cat-art-terminal{background:color-mix(in srgb,currentColor 9%,transparent);border:1px solid color-mix(in srgb,currentColor 26%,transparent);border-radius:5px;overflow:hidden;font-family:var(--font-mono),monospace}
.cat-terminal-bar{height:42px;display:flex;align-items:center;gap:8px;padding:0 18px;border-bottom:1px solid color-mix(in srgb,currentColor 20%,transparent);font-size:10px;letter-spacing:.08em;text-transform:uppercase}
.cat-terminal-bar i{width:8px;height:8px;border-radius:50%;background:currentColor;opacity:.3}
.cat-terminal-bar span{margin-left:12px;opacity:.55}
.cat-terminal-body{padding:32px 28px;font-size:19px;line-height:2.1}
.cat-terminal-body p{margin:0}
.cat-terminal-body em{font-style:normal;color:currentColor;opacity:.5;margin-right:10px}
.cat-dim{opacity:.46}
.cat-caret{display:inline-block;width:11px;height:21px;background:currentColor;vertical-align:-3px;animation:cat-blink 1.1s steps(1) infinite}
@keyframes cat-blink{50%{opacity:0}}

.cat-art-starmap .cat-star-note{position:absolute;right:0;bottom:0;font-family:var(--font-mono),monospace;font-size:10px;letter-spacing:.12em;text-transform:uppercase;opacity:.6}

.cat-art-specimen .cat-blob{position:absolute;border-radius:52% 48% 62% 38%/45% 55% 45% 55%;background:currentColor;opacity:.33}
.cat-blob-a{right:30px;top:40px;width:320px;height:300px;transform:rotate(12deg)}
.cat-blob-b{right:160px;top:190px;width:220px;height:250px;background:currentColor;opacity:.18;transform:rotate(-24deg)}
.cat-blob-c{right:10px;top:270px;width:140px;height:140px;border-radius:50%;opacity:.5}
.cat-specimen-ring{position:absolute;right:90px;top:120px;width:190px;height:190px;border-radius:50%;border:1px solid currentColor;opacity:.4}
.cat-specimen-note{position:absolute;right:0;bottom:0;font-family:var(--font-mono),monospace;font-size:10px;letter-spacing:.12em;text-transform:uppercase;opacity:.6}

.cat-art-network .cat-network-note{position:absolute;right:0;bottom:0;font-family:var(--font-mono),monospace;font-size:10px;letter-spacing:.12em;text-transform:uppercase;opacity:.6}

.cat-art-crowd{display:grid;grid-template-columns:repeat(6,1fr);gap:24px;align-content:center;padding:40px 20px}
.cat-art-crowd i{width:34px;height:34px;border-radius:50%;background:currentColor;opacity:.55;justify-self:center;animation:cat-pulse 4s ease-in-out infinite}
@keyframes cat-pulse{0%,100%{transform:scale(.72);opacity:.28}50%{transform:scale(1);opacity:.7}}
.cat-crowd-note{grid-column:1/-1;text-align:right;font-family:var(--font-mono),monospace;font-size:10px;letter-spacing:.12em;text-transform:uppercase;opacity:.6;margin-top:12px}

.cat-art-bars{display:flex;align-items:flex-end;padding:70px 10px 70px}
.cat-bars{display:flex;align-items:flex-end;gap:13px;width:100%;height:380px;border-bottom:1px solid currentColor;border-bottom-color:color-mix(in srgb,currentColor 30%,transparent)}
.cat-bars i{flex:1;background:currentColor;opacity:.4;border-radius:1px 1px 0 0}
.cat-bars i:nth-child(3n){opacity:.76}
.cat-bars-line{position:absolute;left:18px;right:18px;top:188px;height:1px;background:currentColor;opacity:.35;transform:rotate(-7deg)}
.cat-bars-note{position:absolute;right:0;bottom:0;font-family:var(--font-mono),monospace;font-size:10px;letter-spacing:.12em;text-transform:uppercase;opacity:.6}

.cat-art-contour .cat-contour-dot{position:absolute;left:250px;top:175px;width:14px;height:14px;border-radius:50%;background:currentColor;box-shadow:0 0 0 10px color-mix(in srgb,currentColor 14%,transparent)}
.cat-contour-note{position:absolute;right:0;bottom:0;font-family:var(--font-mono),monospace;font-size:10px;letter-spacing:.12em;text-transform:uppercase;opacity:.6}

.cat-face-script .cat-name{font-family:var(--font-odia),Georgia,serif;font-size:104px;line-height:1.12;letter-spacing:0}
.cat-face-script .cat-kicker,.cat-face-script .cat-foot{font-family:var(--font-odia),Georgia,serif;letter-spacing:.03em;text-transform:none}
.cat-art-script .cat-script-mark{position:absolute;right:-10px;top:-96px;font-family:var(--font-odia),Georgia,serif;font-size:520px;line-height:1;color:currentColor;opacity:.14}
.cat-script-rule{position:absolute;left:0;height:1px;background:currentColor;opacity:.32}
.cat-script-rule-a{right:0;top:96px}
.cat-script-rule-b{right:110px;top:232px}
.cat-script-rule-c{right:0;top:368px}
.cat-script-note{position:absolute;left:0;bottom:0;font-family:var(--font-odia),Georgia,serif;font-size:18px;letter-spacing:.04em;opacity:.66}

.cat-art-eclipse .cat-eclipse-ring{position:absolute;right:24px;top:56px;width:330px;height:330px;border-radius:50%;border:1px solid currentColor;opacity:.45}
.cat-eclipse-core{position:absolute;right:104px;top:136px;width:170px;height:170px;border-radius:50%;background:currentColor}
.cat-eclipse-spark{position:absolute;right:6px;top:38px;width:10px;height:10px;border-radius:50%;background:currentColor;box-shadow:0 0 24px 4px currentColor}
.cat-eclipse-note{position:absolute;right:0;bottom:0;font-family:var(--font-mono),monospace;font-size:10px;letter-spacing:.12em;text-transform:uppercase;opacity:.6}

@container cat (max-width:720px){
  .cat-stage{top:56px;bottom:76px;overflow:hidden}
  .cat-card{top:80%}
  .cat-label{top:clamp(16px,4cqw,28px);transform:none}
  .cat-big{font-size:15px}
  .cat-right{display:none}
}
@media (prefers-reduced-motion:reduce){
  .cat-cursor span,.cat-card::after,.cat-cta{transition:none}
  .cat-art-crowd i,.cat-caret{animation:none}
}
`;

export { CategoryStack };
export type { Category };
