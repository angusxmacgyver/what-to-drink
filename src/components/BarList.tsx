import type { CSSProperties } from "react";
import type { Entry } from "../lib/analytics";

type Props = {
  title: string;
  entries: Entry[];
  takeaway?: string;
  layout?: "rows" | "columns";
};

export function BarList({ title, entries, takeaway, layout = "rows" }: Props) {
  const max = Math.max(1, ...entries.map((e) => e.count));

  const bar = (e: Entry) =>
    e.count ? <span className="bar-fill" style={{ "--share": `${(e.count / max) * 100}%` } as CSSProperties} /> : null;

  return (
    <article className="chart-card">
      <h2>{title}</h2>
      {layout === "rows" ? (
        <ul className="bar-rows">
          {entries.map((e) => (
            <li key={e.label}>
              <span className="bar-label">{e.label}</span>
              <span className="bar-track">
                {bar(e)}
              </span>
              <span className="bar-count">{e.count}</span>
            </li>
          ))}
        </ul>
      ) : (
        <ul className={`bar-columns${entries.some((e) => e.label === "Unknown") ? " with-unknown" : ""}`}>
          {entries.map((e) => (
            <li key={e.label}>
              <span className="bar-count">{e.count}</span>
              <span className="bar-column">
                {bar(e)}
              </span>
              <span className="bar-label">{e.label}</span>
            </li>
          ))}
        </ul>
      )}
      {takeaway ? <p className="takeaway">{takeaway}</p> : null}
    </article>
  );
}
