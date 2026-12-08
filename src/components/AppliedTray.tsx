import type { ReactNode } from "react";
import { emptyFilters, type FilterState, type WheelFamily } from "../types";
import { appliedChips, removeChip, type AppliedChip as Chip } from "../lib/applied";

/** One removable applied filter, shared by the Applied tray and the floating Applied bar. */
export function AppliedChip({ chip, onRemove, children }: { chip: Chip; onRemove: () => void; children?: ReactNode }) {
  return (
    <button type="button" className="chip applied-chip" aria-label={`Remove ${chip.label}`} onClick={onRemove}>
      {chip.swatch ? <span className={`family-dot ${chip.swatch}`} aria-hidden="true" /> : null}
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
  return (
    <div className="applied-tray">
      {title ? <p className="applied-title">{title}</p> : null}
      {chips.length === 0 ? (
        <p className="applied-empty">Nothing applied yet — everything's on the table.</p>
      ) : (
        <>
          <div className="applied-chips">
            {chips.map((chip) => (
              <AppliedChip key={chip.id} chip={chip} onRemove={() => onChange(removeChip(filters, chip.id, wheel))}>
                {chip.id === flagId ? <span className="constraint-flag">Most constraining</span> : null}
              </AppliedChip>
            ))}
          </div>
          <button type="button" className="chipset-clear" onClick={() => onChange(cleared)}>
            Clear all
          </button>
        </>
      )}
    </div>
  );
}
