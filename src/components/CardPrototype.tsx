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
// Round 2: variant c won. A second axis, ?stock=, compares where the ×N count sits on it:
//   wrap   in the facts line, wrapping to its own row when it does not fit (what shipped in the prototype).
//   under  centered under the wheel, in the right column.
//   badge  a pill overlapping the wheel's bottom-right corner.
//   title  at the top-right, on the title's line.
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
export const STOCK_PLACES = ["wrap", "under", "badge", "title"] as const;
export type StockPlace = (typeof STOCK_PLACES)[number];
export const CARD_WIDTHS = ["auto", "220", "260", "300", "330"] as const;
export type CardWidth = (typeof CARD_WIDTHS)[number];

const NAMES: Record<CardVariant, string> = {
  current: "Shipped card, Family dots",
  a: "Min width 260px",
  b: "Min 220px, facts wrap",
  c: "Min 220px, wheel shrinks",
  d: "Min 220px, facts drop under",
};

type State = { variant: CardVariant; width: CardWidth; stock: StockPlace };

function readUrl(): State {
  if (typeof window === "undefined") return { variant: "current", width: "auto", stock: "title" };
  const params = new URLSearchParams(window.location.search);
  const variant = (params.get("card") ?? "current") as CardVariant;
  const width = (params.get("cardw") ?? "auto") as CardWidth;
  const stock = (params.get("stock") ?? "title") as StockPlace;
  return {
    variant: CARD_VARIANTS.includes(variant) ? variant : "current",
    width: CARD_WIDTHS.includes(width) ? width : "auto",
    stock: STOCK_PLACES.includes(stock) ? stock : "title",
  };
}

let state: State = readUrl();
const listeners = new Set<() => void>();

function apply() {
  document.documentElement.dataset.card = state.variant;
  document.documentElement.dataset.cardw = state.width;
  document.documentElement.dataset.stock = state.stock;
}

function set(next: Partial<State>) {
  state = { ...state, ...next };
  const params = new URLSearchParams(window.location.search);
  params.set("card", state.variant);
  params.set("cardw", state.width);
  params.set("stock", state.stock);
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
  const { variant, width, stock } = useCardVariant();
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
      <span className="card-proto-sep" />
      <span className="card-proto-widths">
        ×N
        {STOCK_PLACES.map((place) => (
          <button key={place} type="button" aria-pressed={stock === place} onClick={() => set({ stock: place })}>
            {place}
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
  const { variant, stock } = useCardVariant();
  const shown = detailBottle(row.bottles);
  const origin = originLabel(shown.region, shown.country);
  const name = `${row.distillery} ${row.bottling}`;
  const place = where || "not tagged yet";
  const classes = ["library-card", "pcard", `pcard-${variant}`, `pcard-stock-${stock}`, expanded ? "open" : "", picked ? "picked" : "", pulsing ? "pick-pulse" : ""]
    .filter(Boolean)
    .join(" ");
  // Under and badge need a wheel to sit against; with none, the count falls back to the facts line.
  const countAt: StockPlace = row.stock > 1 && (stock === "under" || stock === "badge") && !wheel.length ? "wrap" : stock;
  const count = row.stock > 1 ? <span className="stock">×{row.stock}</span> : null;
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
      {countAt === "title" && count ? (
        <span className="pcard-titlerow">
          <em className="card-expression">{row.bottling}</em>
          {count}
        </span>
      ) : (
        <em className="card-expression">{row.bottling}</em>
      )}
      {picked ? <span className="card-where">Bottle is at: {place}</span> : null}
      <span className="pcard-body">
        {origin ? <span className="card-origin pcard-origin">{origin}</span> : null}
        <span className="card-facts pcard-facts">
          <span className="pcard-nowrap">{age} |</span>
          <span className="pcard-nowrap">{abv}</span>
          {countAt === "wrap" ? count : null}
        </span>
        {wheel.length ? (
          <span className="pcard-wheel">
            <WheelPicture wheel={wheel} bottle={shown} size="small" />
            {countAt === "under" || countAt === "badge" ? count : null}
          </span>
        ) : null}
      </span>
    </button>
  );
}
