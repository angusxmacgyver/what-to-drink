import { useLayoutEffect, useRef, type FocusEvent, type ReactNode } from "react";
import { emptyFilters, type FilterState, type WheelFamily } from "../types";
import { appliedChips, removeChip, type AppliedChip as Chip } from "../lib/applied";
import { useMoreSides } from "../lib/useMoreSides";

/**
 * Browsers can leave a half-hidden filter where it is when focus reaches it. Only for the keyboard:
 * a tap must not move what it is on.
 */
export function showFocused(event: FocusEvent) {
  if (event.target.matches(":focus-visible")) event.target.scrollIntoView({ block: "nearest", inline: "nearest" });
}

/** How far a filter stops from the line's edge, clear of the fade: the line's scroll-padding. */
const CLEAR_OF_FADE = 24;

/** One removable applied filter, shared by the Applied tray and the floating Applied bar. */
export function AppliedChip({ chip, onRemove, children }: { chip: Chip; onRemove: () => void; children?: ReactNode }) {
  return (
    <button type="button" className={["chip applied-chip", chip.swatch].filter(Boolean).join(" ")} aria-label={`Remove ${chip.label}`} onClick={onRemove}>
      <span>{chip.label}</span>
      {children}
    </button>
  );
}

type Props = {
  filters: FilterState;
  wheel?: WheelFamily[];
  onChange: (next: FilterState) => void;
  title?: string;
  flagId?: string | null;
  /** Place stays set, unseen, and Clear all leaves it alone. */
  hidePlace?: boolean;
};

export function AppliedTray({ filters, wheel = [], onChange, title, flagId = null, hidePlace = false }: Props) {
  const shown = hidePlace ? { ...filters, place: null } : filters;
  const chips = appliedChips(shown, wheel);
  const cleared = hidePlace ? { ...emptyFilters(), place: filters.place } : emptyFilters();
  const [line, more] = useMoreSides<HTMLDivElement>();
  const empty = useRef<HTMLParagraphElement>(null);
  /** Where a filter was that its own button, now gone, removed. */
  const removedAt = useRef<number | null>(null);
  const change = (next: FilterState, at: number) => {
    removedAt.current = at;
    onChange(next);
  };

  // Removing a filter also removes the button that had focus, so focus moves to the one now in its place.
  useLayoutEffect(() => {
    const at = removedAt.current;
    if (at === null) return;
    removedAt.current = null;
    const left = [...(line.current?.querySelectorAll("button") ?? [])];
    (left[Math.min(at, left.length - 1)] ?? empty.current)?.focus({ preventScroll: true });
  }, [filters]);

  // The flag may land on a filter past the line's edge. Only the line scrolls.
  useLayoutEffect(() => {
    const el = line.current;
    const flagged = el?.querySelector(".constraint-flag")?.closest("button");
    if (!el || !flagged) return;
    const [box, chip] = [el.getBoundingClientRect(), flagged.getBoundingClientRect()];
    if (chip.right > box.right - CLEAR_OF_FADE) el.scrollLeft += chip.right - box.right + CLEAR_OF_FADE;
    else if (chip.left < box.left + CLEAR_OF_FADE) el.scrollLeft += chip.left - box.left - CLEAR_OF_FADE;
  }, [flagId]);

  return (
    <div className="applied-tray">
      {title ? <p className="applied-title">{title}</p> : null}
      {/* One line, there with or without filters, so what listens to its scrolling always has it. */}
      <div ref={line} className="applied-chips" data-more={more} onFocus={showFocused}>
        {chips.length === 0 ? (
          <p ref={empty} className="applied-empty" tabIndex={-1}>Nothing applied yet — everything's on the table.</p>
        ) : (
          chips.map((chip, at) => (
            <AppliedChip key={chip.id} chip={chip} onRemove={() => change(removeChip(filters, chip.id, wheel), at)}>
              {chip.id === flagId ? <span className="constraint-flag">Most constraining</span> : null}
            </AppliedChip>
          ))
        )}
      </div>
      {chips.length ? (
        <button type="button" className="textish" onClick={() => change(cleared, 0)}>
          Clear all
        </button>
      ) : null}
    </div>
  );
}
