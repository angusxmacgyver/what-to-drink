import { useState, type ReactNode } from "react";
import type { Bottle, WheelFamily } from "../types";
import { usePhone } from "../lib/usePhone";
import { BottleFields, DateFinished } from "./BottleFields";
import { KillShotMark } from "./KillShotBurst";

function formatFinished(value: string): string {
  if (!value || /unknown/i.test(value)) return "Unknown";
  return value;
}

// The label is drawn on a phone, where no column head says what the fact is, and only heard on wider screens.
function Fact({ label, value }: { label: string; value: ReactNode }) {
  return (
    <span>
      <span className="fact-label">{label}:</span> {value}
    </span>
  );
}

export function Graveyard({
  bottles,
  wheel,
  owner = false,
  onRevive,
}: {
  bottles: Bottle[];
  wheel: WheelFamily[];
  owner?: boolean;
  onRevive?: (id: string) => void;
}) {
  const phone = usePhone();
  const [open, setOpen] = useState<string | null>(null);
  const sorted = [...bottles].sort((a, b) => a.distillery.localeCompare(b.distillery));

  return (
    <section className={phone ? "panel graveyard on-phone" : "panel graveyard"}>
      <header className="panel-head">
        <div>
          <p className="eyebrow">Finished bottles</p>
          <h1>Graveyard</h1>
        </div>
        <p className="count">{sorted.length} fallen</p>
      </header>
      <div className="list">
        {phone ? null : (
          <div className="list-head row-main grave" role="row">
            <span>Bottle</span>
            <span>Age</span>
            <span>ABV</span>
            <span>Date finished</span>
          </div>
        )}
        {sorted.map((bottle) => {
          const expanded = open === bottle.id;
          return (
            <article key={bottle.id} className={expanded ? "row open" : "row"}>
              <button
                type="button"
                className="row-main grave"
                onClick={() => setOpen(expanded ? null : bottle.id)}
              >
                <span className="who">
                  <strong>{bottle.distillery}</strong>{" "}
                  <span className="grave-name">
                    <em>{bottle.bottling}</em> {bottle.killShot ? <KillShotMark /> : null}
                  </span>
                </span>{" "}
                <span className="grave-facts">
                  <Fact label="Age" value={bottle.age == null ? "—" : bottle.age} />{" "}
                  <Fact label="ABV" value={bottle.abv == null ? "—" : `${bottle.abv}%`} />{" "}
                  <Fact label="Date finished" value={formatFinished(bottle.dateEmptied)} />
                </span>
              </button>
              {expanded ? (
                <div className="detail">
                  <BottleFields bottle={bottle} wheel={wheel}>
                    {bottle.killShot ? (
                      <div className="grave-finish">
                        <KillShotMark />
                        <DateFinished bottle={bottle} />
                      </div>
                    ) : (
                      <DateFinished bottle={bottle} />
                    )}
                  </BottleFields>
                  {owner && onRevive ? (
                    <div className="owner-actions">
                      <button type="button" className="bordered" onClick={() => onRevive(bottle.id)}>
                        Revive this bottle
                      </button>
                    </div>
                  ) : null}
                </div>
              ) : null}
            </article>
          );
        })}
      </div>
    </section>
  );
}
