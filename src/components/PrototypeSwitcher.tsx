// PROTOTYPE (mobile Library layouts). Throwaway: lives only on the prototype/mobile-library branch.
// Plan: variants of the phone Library, switched by ?variant= (plus ?collapse=1 and ?oneline=1), on the existing Library screen.
import { useEffect, useState } from "react";

export const VARIANTS = [
  { key: "current", name: "Current" },
  { key: "rows", name: "One-line rows" },
  { key: "mini", name: "Mini cards" },
  { key: "mosaic", name: "Wheel mosaic" },
] as const;

export type VariantKey = (typeof VARIANTS)[number]["key"];

export type ProtoParams = { variant: VariantKey; collapse: boolean; oneLine: boolean; three: boolean };

function readParams(): ProtoParams {
  const params = new URLSearchParams(window.location.search);
  const raw = params.get("variant");
  const variant = VARIANTS.find((v) => v.key === raw)?.key ?? VARIANTS[0].key;
  return { variant, collapse: params.get("collapse") === "1", oneLine: params.get("oneline") === "1", three: params.get("three") === "1" };
}

function writeParams(next: ProtoParams) {
  const params = new URLSearchParams(window.location.search);
  params.set("variant", next.variant);
  if (next.collapse) params.set("collapse", "1");
  else params.delete("collapse");
  if (next.oneLine) params.set("oneline", "1");
  else params.delete("oneline");
  if (next.three) params.set("three", "1");
  else params.delete("three");
  window.history.replaceState(null, "", `${window.location.pathname}?${params}`);
}

export function usePrototypeParams() {
  const [state, setState] = useState(readParams);
  const update = (next: ProtoParams) => {
    writeParams(next);
    setState(next);
  };
  return [state, update] as const;
}

/** Rows fully and partly visible between the sticky Library header and the Pick bar (or the screen bottom). */
function countVisible() {
  const headBottom = document.querySelector(".library-head")?.getBoundingClientRect().bottom ?? 0;
  const bar = document.querySelector(".applied-bar.on")?.getBoundingClientRect();
  const bottom = bar ? bar.top : window.innerHeight;
  let full = 0;
  let partial = 0;
  let heads = 0;
  for (const el of document.querySelectorAll("[data-proto-head]")) {
    const r = el.getBoundingClientRect();
    if (r.top >= headBottom && r.bottom <= bottom) heads += 1;
  }
  for (const el of document.querySelectorAll("[data-proto-bottle]")) {
    const r = el.getBoundingClientRect();
    if (r.bottom <= headBottom || r.top >= bottom || r.height === 0) continue;
    if (r.top >= headBottom && r.bottom <= bottom) full += 1;
    else partial += 1;
  }
  return { full, partial, heads };
}

export function PrototypeSwitcher({ params, onChange }: { params: ProtoParams; onChange: (next: ProtoParams) => void }) {
  const { variant, collapse, oneLine, three } = params;
  const [visible, setVisible] = useState({ full: 0, partial: 0, heads: 0 });
  const index = VARIANTS.findIndex((v) => v.key === variant);
  const step = (by: number) => {
    const next = VARIANTS[(index + by + VARIANTS.length) % VARIANTS.length];
    onChange({ ...params, variant: next.key });
  };

  useEffect(() => {
    let frame = 0;
    const measure = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => setVisible(countVisible()));
    };
    measure();
    window.addEventListener("scroll", measure, { passive: true });
    window.addEventListener("resize", measure);
    const timer = window.setInterval(measure, 500);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", measure);
      window.removeEventListener("resize", measure);
      window.clearInterval(timer);
    };
  }, [variant, collapse, oneLine, three]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      if (target?.closest("input, textarea, [contenteditable]")) return;
      if (event.key === "ArrowLeft") step(-1);
      if (event.key === "ArrowRight") step(1);
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  });

  return (
    <div className="proto-switcher" role="group" aria-label="Prototype variant">
      <button type="button" aria-label="Previous variant" onClick={() => step(-1)}>
        ‹
      </button>
      <span>
        {index + 1}/{VARIANTS.length} {VARIANTS[index].name}
      </span>
      <button type="button" aria-label="Next variant" onClick={() => step(1)}>
        ›
      </button>
      <label>
        <input
          type="checkbox"
          checked={collapse}
          onChange={(event) => onChange({ ...params, collapse: event.currentTarget.checked })}
        />
        A–Z
      </label>
      {variant === "mini" ? (
        <label>
          <input
            type="checkbox"
            checked={oneLine}
            onChange={(event) => onChange({ ...params, oneLine: event.currentTarget.checked })}
          />
          1-line
        </label>
      ) : null}
      {variant === "mosaic" ? (
        <label>
          <input
            type="checkbox"
            checked={three}
            onChange={(event) => onChange({ ...params, three: event.currentTarget.checked })}
          />
          3-up
        </label>
      ) : null}
      <span className="proto-count" title="Rows fully visible + partly visible (· distillery headers fully visible)">
        {visible.full}+{visible.partial}
        {collapse && variant === "mini" ? ` · ${visible.heads}d` : ""}
      </span>
    </div>
  );
}
