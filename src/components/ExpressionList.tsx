import { useMemo, type ReactNode } from "react";
import type { Bottle } from "../types";
import { expressionsCarrying, shareText } from "../lib/cellarWheel";
import { phoneFacts } from "../lib/library";
import type { Wedge } from "../lib/wheelDrawing";

type Props = {
  part: Wedge | undefined;
  /** The bottles in view, and what one of them is called, such as "open Ardbeg bottle". */
  bottles: Bottle[];
  noun: string;
  /** How many bottles are on the wheel. */
  total: number;
  /** Shown between the count and the lines. */
  children?: ReactNode;
};

/** The expressions behind the chosen wedge. */
export function ExpressionList({ part, bottles, noun, total, children }: Props) {
  const expressions = useMemo(() => (part ? expressionsCarrying(part, bottles) : []), [part, bottles]);
  if (!part) return <p className="flavor-list empty">Choose a wedge to list its expressions.</p>;
  return (
    <section className="flavor-list">
      <h2>{part.name}</h2>
      <p className="count">{shareText(part, total)}</p>
      {children}
      {expressions.length === 0 ? (
        <p className="empty">
          No {noun} has {part.name}.
        </p>
      ) : (
        // Focusable, so a keyboard can scroll it. A new choice starts at the top.
        <div key={part.id} className="flavor-lines" role="region" aria-label={`Expressions with ${part.name}`} tabIndex={0}>
          <ul>
            {expressions.map((row) => (
              <li key={row.bottleKey}>
                <span className="flavor-line-name">
                  {row.distillery} <em>{row.bottling}</em>
                </span>
                <span className="flavor-line-facts">
                  {[phoneFacts(row), row.open ? "Open" : "Closed", row.locations.join(", ")].filter(Boolean).join(" · ")}
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}
