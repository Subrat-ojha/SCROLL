"use client";

import { useEffect, useRef, useState, type CSSProperties } from "react";

type AsciiArtFieldProps = {
  source: string;
  label: string;
  fallback: string;
  active: boolean;
};

const COLUMNS = 72;
const TEXT_CELL_ASPECT = 2.4;

let fieldModule: Promise<typeof import("asciify-engine/field")> | null = null;

function loadFieldModule() {
  if (!fieldModule) {
    fieldModule = import("asciify-engine/field").catch((error) => {
      fieldModule = null;
      throw error;
    });
  }
  return fieldModule;
}

export function preloadAsciiEngine() {
  if (typeof window === "undefined") return;
  void loadFieldModule().catch(() => {});
}

export function AsciiArtField({
  source,
  label,
  fallback,
  active,
}: AsciiArtFieldProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [started, setStarted] = useState(active);
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);

  const lines = Math.max(1, fallback.split("\n").length);
  const ratio = COLUMNS / (lines * TEXT_CELL_ASPECT);
  const frameStyle = {
    "--ascii-ratio": ratio,
    "--ascii-max-w": `min(100%, ${(ratio * 56).toFixed(2)}vh)`,
  } as CSSProperties;

  useEffect(() => {
    if (active) setStarted(true);
  }, [active]);

  useEffect(() => {
    if (!started) return;
    let cancelled = false;
    let destroy: (() => void) | null = null;

    setReady(false);
    setFailed(false);

    void (async () => {
      try {
        const mod = await loadFieldModule();
        const canvas = canvasRef.current;
        if (cancelled) return;
        if (!canvas || !mod.isGlyphFieldSupported()) {
          setFailed(true);
          return;
        }

        const field = mod.mountGlyphField(canvas, {
          context: "shared",
          source,
          fit: "cover",
          focus: { x: 0.5, y: 0.4 },
          mark: "glyph",
          charset: mod.FIELD_PHOTO_CHARSET,
          sample: "shape",
          cellSize: window.matchMedia("(max-width: 699px)").matches ? 4 : 7,
          cellAspect: 0.72,
          glyphScale: 0.98,
          color: "source",
          background: "#09090c",
          contrast: 1.28,
          brightness: 0.04,
          levels: "auto",
          hover: "fluid",
          fluid: {
            radius: 0.14,
            force: 1.4,
            dissipation: 0.94,
            refraction: 0.036,
            glow: 0.65,
            resolution: 96,
            curl: 18,
          },
          tap: "surface",
          post: { bloom: 0.28, bloomRadius: 1.4, vignette: 0.18 },
          maxPixelRatio: 2,
          interactionTarget: canvas,
          label: `Live GPU ASCII rendering of ${label}`,
        });
        destroy = () => field.destroy();

        if (cancelled) {
          field.destroy();
          destroy = null;
          return;
        }

        await field.ready;
        if (!cancelled) setReady(true);
      } catch (error) {
        if (!cancelled) {
          console.error("ascii field", error);
          setFailed(true);
        }
      }
    })();

    return () => {
      cancelled = true;
      destroy?.();
    };
  }, [started, source, label]);

  return (
    <div
      className="ascii-field-frame"
      data-ready={ready ? "true" : undefined}
      style={frameStyle}
    >
      {!started ? (
        <div className="ascii-field-placeholder" aria-hidden="true">
          ASCII
        </div>
      ) : failed ? (
        <pre
          className="ascii-field-fallback"
          style={{ color: "#9cff57" }}
          role="img"
          aria-label={`ASCII art of ${label}`}
        >
          {fallback}
        </pre>
      ) : (
        <>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            className="ascii-field-poster"
            src={source}
            alt=""
            aria-hidden="true"
          />
          <canvas
            ref={canvasRef}
            className="ascii-field-canvas"
            role="img"
            aria-label={`ASCII art of ${label}`}
          />
          {!ready && (
            <span className="ascii-field-loading" aria-hidden="true">
              drawing in characters…
            </span>
          )}
        </>
      )}
    </div>
  );
}
