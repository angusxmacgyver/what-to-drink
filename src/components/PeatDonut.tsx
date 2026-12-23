import { pct } from "../lib/analytics";

type Props = {
  peaty: number;
  notPeaty: number;
  untagged: number;
  takeaway: string;
};

/** Makes the ring 100 long, so a share is a length. */
const RADIUS = 15.9155;
const GAP = 0.8;
/** The least a kind with any bottles is drawn, so that one bottle among hundreds can be seen. */
const SLIVER = 1.2;

/** Each kind's length on the ring. Gaps come out of the whole, and slivers out of the largest. */
function lengths(counts: number[]): number[] {
  const total = counts.reduce((sum, count) => sum + count, 0);
  const kinds = counts.filter(Boolean).length;
  const room = kinds > 1 ? 100 - kinds * GAP : 100;
  const drawn = counts.map((count) => (count ? Math.max(SLIVER, (count / total) * room) : 0));
  const over = drawn.reduce((sum, length) => sum + length, 0) - room;
  const largest = drawn.indexOf(Math.max(...drawn));
  return drawn.map((length, i) => (total && i === largest ? length - over : length));
}

export function PeatDonut({ peaty, notPeaty, untagged, takeaway }: Props) {
  const total = peaty + notPeaty + untagged || 1;
  const segments = [
    { key: "peaty", label: "Peaty", count: peaty },
    { key: "not-peaty", label: "Not peaty", count: notPeaty },
    { key: "untagged", label: "Untagged", count: untagged },
  ];
  const drawn = lengths(segments.map((seg) => seg.count));
  let offset = GAP / 2;

  return (
    <article className="chart-card">
      <h2>Peat</h2>
      <div className="donut-wrap">
        <svg viewBox="0 0 42 42" className="donut" role="img" aria-label={takeaway}>
          <circle className="donut-hole" cx="21" cy="21" r={RADIUS} />
          {segments.map((seg, i) => {
            const length = drawn[i];
            if (!length) return null;
            const circle = (
              <circle
                key={seg.key}
                className={`donut-seg ${seg.key}`}
                cx="21"
                cy="21"
                r={RADIUS}
                strokeDasharray={`${length} ${100 - length}`}
                strokeDashoffset={25 - offset}
              />
            );
            offset += length + GAP;
            return circle;
          })}
          <text x="21" y="21" className="donut-value">
            {pct(peaty / total)}
          </text>
          <text x="21" y="26.5" className="donut-caption">
            peaty
          </text>
        </svg>
        <ul className="legend">
          {segments.map((seg) => (
            <li key={seg.key}>
              <span className={`swatch ${seg.key}`} />
              {seg.label} <em>{seg.count}</em>
            </li>
          ))}
        </ul>
      </div>
      <p className="takeaway">{takeaway}</p>
    </article>
  );
}
