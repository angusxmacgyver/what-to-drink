import type { FilterState, WheelFamily } from "../types";
import { appliedChips, removeChip } from "../lib/applied";
import { useMoreSides } from "../lib/useMoreSides";
import { AppliedChip } from "./AppliedTray";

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
  const [line, more] = useMoreSides<HTMLDivElement>();
  return (
    <div
      className={shown ? "applied-bar on" : "applied-bar"}
      role="region"
      aria-label="Applied filters"
      aria-hidden={!shown}
      inert={!shown}
    >
      <div
        ref={line}
        className="applied-bar-chips"
        data-more={more}
        // Browsers can leave a half-hidden chip where it is. Only for the keyboard: a tap must not move what it is on.
        onFocus={(event) => {
          if (event.target.matches(":focus-visible")) event.target.scrollIntoView({ block: "nearest", inline: "nearest" });
        }}
      >
        {chips.length === 0 ? (
          <span className="count">All {showing} showing</span>
        ) : (
          chips.map((chip) => (
            <AppliedChip key={chip.id} chip={chip} onRemove={() => onChange(removeChip(filters, chip.id, wheel))}>
              <span aria-hidden="true">×</span>
            </AppliedChip>
          ))
        )}
      </div>
      <button type="button" className="roll" onClick={onPick} disabled={pool === 0}>
        {pool ? `Pick from ${pool}` : "No pours available"}
      </button>
    </div>
  );
}
