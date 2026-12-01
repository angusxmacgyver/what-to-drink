// PROTOTYPE, throwaway. Never merge. Branch: prototype/card-wheel.
//
// Question: how should a Library grid card hold the small Wheel picture and its facts when the card is
// narrow (a small laptop window, a tablet, a phone)? The wheel replaces the Family dots.
//
// Variants, on the existing Library grid, switched with ?card= and a floating bar (also ← / →):
//   current  the shipped card, Family dots, no wheel (baseline).
//   a        minimum card width raised to 260px so the facts fit beside the wheel.
//   b        minimum stays 220px; the Age/ABV line and ×N wrap.
//   c        minimum stays 220px; the wheel shrinks to 56px on narrow cards, facts wrap.
//   d        minimum stays 220px; on narrow cards the facts drop to a full-width row under the wheel.
// The bar's card-width control forces the grid's column width (220/260/300/330) so a phone or tablet
// case can be judged without resizing the window. ?cardw= keeps it in the URL.
//
// Layout in every variant (per the grill): the title spans the full width; below it the origin sits top-left
// and Age/ABV (with ×N) bottom-left, with the 76px wheel on the right spanning both. A picked card puts
// "Your dram" above the title and "Bottle is at" under it, full width.
import { useEffect, useSyncExternalStore } from "react";
import type { WheelFamily } from "../types";
import { detailBottle, originLabel, type LibraryRow } from "../lib/library";
import { WheelPicture } from "./WheelPicture";
import "./CardPrototype.css";

export const CARD_VARIANTS = ["current", "a", "b", "c", "d"] as const;
export type CardVariant = (typeof CARD_VARIANTS)[number];
export const CARD_WIDTHS = ["auto", "220", "260", "300", "330"] as const;
export type CardWidth = (typeof CARD_WIDTHS)[number];

const NAMES: Record<CardVariant, string> = {
  current: "Shipped card, Family dots",
  a: "Min width 260px",
  b: "Min 220px, facts wrap",
  c: "Min 220px, wheel shrinks",
  d: "Min 220px, facts drop under",
};

type State = { variant: CardVariant; width: CardWidth };

function readUrl(): State {
  if (typeof window === "undefined") return { variant: "current", width: "auto" };
  const params = new URLSearchParams(window.location.search);
  const variant = (params.get("card") ?? "current") as CardVariant;
  const width = (params.get("cardw") ?? "auto") as CardWidth;
  return {
    variant: CARD_VARIANTS.includes(variant) ? variant : "current",
    width: CARD_WIDTHS.includes(width) ? width : "auto",
  };
}

let state: State = readUrl();
const listeners = new Set<() => void>();

function apply() {
  document.documentElement.dataset.card = state.variant;
  document.documentElement.dataset.cardw = state.width;
}

function set(next: Partial<State>) {
  state = { ...state, ...next };
  const params = new URLSearchParams(window.location.search);
  params.set("card", state.variant);
  params.set("cardw", state.width);
  window.history.replaceState(null, "", `${window.location.pathname}?${params}${window.location.hash}`);
  apply();
  listeners.forEach((fn) => fn());
}

const subscribe = (fn: () => void) => {
  listeners.add(fn);
  return () => listeners.delete(fn);
};

export function useCardVariant(): State {
  return useSyncExternalStore(subscribe, () => state, () => state);
}

/** True when the URL asks for the prototype, so the app can open on the grid. */
export const cardPrototypeRequested = () =>
  typeof window !== "undefined" && new URLSearchParams(window.location.search).has("card");

export function CardPrototypeBar() {
  const { variant, width } = useCardVariant();
  useEffect(() => {
    apply();
    const onKey = (event: KeyboardEvent) => {
      const el = document.activeElement as HTMLElement | null;
      if (el && (el.tagName === "INPUT" || el.tagName === "TEXTAREA" || el.isContentEditable)) return;
      const i = CARD_VARIANTS.indexOf(state.variant);
      if (event.key === "ArrowRight") set({ variant: CARD_VARIANTS[(i + 1) % CARD_VARIANTS.length] });
      if (event.key === "ArrowLeft") set({ variant: CARD_VARIANTS[(i - 1 + CARD_VARIANTS.length) % CARD_VARIANTS.length] });
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);
  const step = (by: number) =>
    set({ variant: CARD_VARIANTS[(CARD_VARIANTS.indexOf(variant) + by + CARD_VARIANTS.length) % CARD_VARIANTS.length] });
  return (
    <div className="card-proto-bar" role="group" aria-label="Card prototype">
      <button type="button" onClick={() => step(-1)} aria-label="Previous variant">
        ←
      </button>
      <span className="card-proto-label">
        <strong>{variant.toUpperCase()}</strong> {NAMES[variant]}
      </span>
      <button type="button" onClick={() => step(1)} aria-label="Next variant">
        →
      </button>
      <span className="card-proto-sep" />
      <span className="card-proto-widths">
        card width
        {CARD_WIDTHS.map((w) => (
          <button key={w} type="button" aria-pressed={width === w} onClick={() => set({ width: w })}>
            {w === "auto" ? "auto" : `${w}`}
          </button>
        ))}
      </span>
    </div>
  );
}

/** The prototype card for variants a to d. Same props as LibraryCard. */
export function ProtoCard({
  row,
  wheel,
  expanded,
  onToggle,
  picked,
  pulsing,
  where,
  cardId,
}: {
  row: LibraryRow;
  wheel: WheelFamily[];
  expanded: boolean;
  onToggle: () => void;
  picked: boolean;
  pulsing: boolean;
  where?: string;
  cardId?: string;
}) {
  const { variant } = useCardVariant();
  const shown = detailBottle(row.bottles);
  const origin = originLabel(shown.region, shown.country);
  const name = `${row.distillery} ${row.bottling}`;
  const place = where || "not tagged yet";
  const classes = ["library-card", "pcard", `pcard-${variant}`, expanded ? "open" : "", picked ? "picked" : "", pulsing ? "pick-pulse" : ""]
    .filter(Boolean)
    .join(" ");
  const [age, abv] = [`Age: ${row.ageLabel}`, `ABV: ${row.abvLabel}`];
  return (
    <button
      type="button"
      id={cardId}
      className={classes}
      aria-expanded={expanded}
      aria-label={picked ? `${name}. Your dram. Bottle is at: ${place}.` : name}
      title={name}
      onClick={onToggle}
    >
      {picked ? <span className="your-dram">Your dram</span> : null}
      <em className="card-expression">{row.bottling}</em>
      {picked ? <span className="card-where">Bottle is at: {place}</span> : null}
      <span className="pcard-body">
        {origin ? <span className="card-origin pcard-origin">{origin}</span> : null}
        <span className="card-facts pcard-facts">
          <span className="pcard-nowrap">{age} |</span>
          <span className="pcard-nowrap">{abv}</span>
          {row.stock > 1 ? <span className="stock">×{row.stock}</span> : null}
        </span>
        {wheel.length ? (
          <span className="pcard-wheel">
            <WheelPicture wheel={wheel} bottle={shown} size="small" />
          </span>
        ) : null}
      </span>
    </button>
  );
}
