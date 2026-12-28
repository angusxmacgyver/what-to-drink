import { useMemo } from "react";
import type { Catalog } from "../types";
import { recentLines } from "../lib/analytics";
import { localTime } from "../lib/localDay";
import { KillShotBurst } from "./KillShotPrototype";

export function RecentlyPoured({ catalog }: { catalog: Catalog }) {
  const lines = useMemo(() => recentLines(catalog), [catalog]);
  return (
    <article className="chart-card">
      <h2>Recently poured</h2>
      {lines.length === 0 ? (
        <p className="empty">No drams recorded yet.</p>
      ) : (
        <ul className="recent-lines">
          {lines.map((line, i) => (
            <li key={i}>
              <span className="recent-name">
                {line.distillery} <em>{line.bottling}</em>
                {line.killShot ? <KillShotBurst /> : null}
              </span>{" "}
              <span className="recent-facts">
                {line.location} · <time dateTime={line.at}>{localTime(line.at)}</time>
              </span>
            </li>
          ))}
        </ul>
      )}
    </article>
  );
}
