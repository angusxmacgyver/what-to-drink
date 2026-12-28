import { useMemo } from "react";
import type { Catalog } from "../types";
import { cellarSummary, pct } from "../lib/analytics";
import { BarList } from "./BarList";
import { FlavorRadar } from "./FlavorRadar";
import { PeatDonut } from "./PeatDonut";
import { RecentlyPoured } from "./RecentlyPoured";

type Props = {
  catalog: Catalog;
};

export function Analytics({ catalog }: Props) {
  const s = useMemo(() => cellarSummary(catalog), [catalog]);
  const { totals } = s;
  const shelf = [
    { key: "open", label: "Open", count: totals.open },
    { key: "closed", label: "Closed", count: totals.closed },
  ];

  const numbers = [
    { value: totals.bottles, label: "Bottles" },
    { value: totals.producers, label: "Producers" },
    { value: totals.expressions, label: "Expressions" },
    { value: pct(s.topRegion.share), label: `${s.topRegion.label || "Top region"}` },
    { value: pct(totals.peatyShare), label: "Carry peat" },
    { value: totals.medianAbv == null ? "—" : `${totals.medianAbv}%`, label: "Median ABV" },
  ];

  return (
    <section className="panel analytics">
      <header className="panel-head">
        <div>
          <h1>Analytics</h1>
        </div>
        <p className="count">Counted by physical bottle</p>
      </header>

      <div className="stat-band">
        {numbers.map((n) => (
          <div key={n.label} className="stat">
            <strong>{n.value}</strong>
            <span>{n.label}</span>
          </div>
        ))}
      </div>

      <article className="chart-card wide">
        <h2>The shelf</h2>
        <div className="stack-bar" role="img" aria-label={s.takeaways.shelf}>
          {shelf.map((part) =>
            part.count ? <span key={part.key} className={`seg ${part.key}`} style={{ flexGrow: part.count }} /> : null,
          )}
        </div>
        <ul className="legend inline">
          {shelf.map((part) => (
            <li key={part.key}>
              <span className={`swatch ${part.key}`} />
              {part.label} <em>{part.count}</em>
            </li>
          ))}
        </ul>
        <p className="takeaway">{s.takeaways.shelf}</p>
      </article>

      <div className="chart-grid">
        <BarList title="Where it's from" entries={s.regions} takeaway={s.takeaways.regions} />
        <BarList title="Top producers" entries={s.producers} takeaway={s.takeaways.producers} />
        <BarList title="Age" entries={s.ages} takeaway={s.takeaways.ages} layout="columns" />
        <BarList title="ABV" entries={s.abvs} takeaway={s.takeaways.abv} layout="columns" />
      </div>

      <div className="chart-grid flavor">
        <PeatDonut {...s.peat} takeaway={s.takeaways.peat} />
        <FlavorRadar spokes={s.fingerprint} takeaway={s.takeaways.fingerprint} />
      </div>

      <RecentlyPoured catalog={catalog} />
    </section>
  );
}
