import type { FilterState, WheelFamily } from "../types";
import { appliedChips, removeChip } from "../lib/applied";

type Props = {
  shown: boolean;
  filters: FilterState;
  wheel: WheelFamily[];
  onChange: (next: FilterState) => void;
  /** Bottles the Library is showing. */
  showing: number;
  /** Bottles the Pick draws from. */
  pool: number;
  onPick: () => void;
};

/** Floats up once the Library header has scrolled away. Place stays unseen, as in the page's tray. */
export function AppliedBar({ shown, filters, wheel, onChange, showing, pool, onPick }: Props) {
  const chips = appliedChips({ ...filters, place: null }, wheel);
  return (
    <div
      className={shown ? "applied-bar on" : "applied-bar"}
      role="region"
      aria-label="Applied filters"
      aria-hidden={!shown}
      inert={!shown}
    >
      <div className="applied-bar-chips">
        {chips.length === 0 ? (
          <span className="count">All {showing} showing</span>
        ) : (
          chips.map((chip) => (
            <button
              key={chip.id}
              type="button"
              className="chip applied-chip"
              aria-label={`Remove ${chip.label}`}
              onClick={() => onChange(removeChip(filters, chip.id, wheel))}
            >
              {chip.swatch ? <span className={`family-dot ${chip.swatch}`} aria-hidden="true" /> : null}
              <span>{chip.label}</span>
              <span aria-hidden="true">×</span>
            </button>
          ))
        )}
      </div>
      <button type="button" className="roll" onClick={onPick} disabled={pool === 0}>
        {pool ? `Pick from ${pool}` : "No pours"}
      </button>
    </div>
  );
}
