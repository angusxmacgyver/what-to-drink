import { useMemo, useState } from "react";
import type { Catalog } from "../types";
import { CellarWheel } from "./CellarWheel";
import { ChipSelect } from "./ChipSelect";
import { ExpressionList } from "./ExpressionList";
import { cellarWheel, familySentence, pickableProducers } from "../lib/cellarWheel";
import { usePhone } from "../lib/usePhone";
import { wedges } from "../lib/wheelDrawing";

type Props = {
  catalog: Catalog;
};

export function Flavor({ catalog }: Props) {
  /** Empty for the whole cellar. */
  const [producer, setProducer] = useState("");
  const [openOnly, setOpenOnly] = useState(false);
  const producers = useMemo(() => pickableProducers(catalog.bottles), [catalog]);
  if (producer && !producers.includes(producer)) setProducer("");
  const inView = useMemo(
    () => catalog.bottles.filter((bottle) => (!producer || bottle.distillery === producer) && (!openOnly || bottle.status === "Open")),
    [catalog, producer, openOnly],
  );
  const cellar = useMemo(() => cellarWheel(catalog.wheel, inView, catalog.bottles), [catalog, inView]);
  const phone = usePhone();
  const all = useMemo(() => wedges(cellar.families), [cellar]);
  const drawn = useMemo(() => wedges(cellar.families, phone), [cellar, phone]);
  const [chosenId, setChosenId] = useState<string | null>(null);
  const chosen = all.find(({ id }) => id === chosenId);
  // A Phone draws no Descriptors: they are chosen under the wheel, which marks the Subgroup they belong to.
  const markedId = phone && chosen?.level === "descriptor" ? chosen.parent : chosenId;
  const marked = drawn.find(({ id }) => id === markedId);
  const descriptors = phone && marked?.level === "subgroup" ? all.filter(({ parent }) => parent === marked.id) : [];
  const noun = [openOnly && "open", producer, "bottle"].filter(Boolean).join(" ");

  return (
    <section className="panel">
      <header className="panel-head">
        <div>
          <h1>Flavor</h1>
        </div>
      </header>
      {catalog.wheel.length > 0 ? (
        <div className="flavor-controls">
          <label>
            Producer
            <select value={producer} onChange={(event) => setProducer(event.target.value)}>
              <option value="">Whole cellar</option>
              {producers.map((name) => (
                <option key={name}>{name}</option>
              ))}
            </select>
          </label>
          <div className="view-toggle" role="group" aria-label="Bottles">
            <button type="button" aria-pressed={!openOnly} onClick={() => setOpenOnly(false)}>
              All bottles
            </button>
            <button type="button" aria-pressed={openOnly} onClick={() => setOpenOnly(true)}>
              Open only
            </button>
          </div>
        </div>
      ) : null}
      {catalog.wheel.length === 0 ? (
        <p className="empty">This cellar has no Flavor Wheel yet, so there is nothing to draw.</p>
      ) : openOnly && inView.length === 0 ? (
        <p className="empty">{producer || "The cellar"} has no open bottles, so there is nothing to draw.</p>
      ) : cellar.bottles === 0 ? (
        <p className="empty">
          No {noun} {producer ? "" : "in the cellar "}has a term on the Flavor Wheel yet, so there is nothing to draw.
        </p>
      ) : (
        <>
          <p className="lede">
            {producer
              ? `${cellar.bottles} ${noun}${cellar.bottles === 1 ? " is" : "s are"} on the wheel.`
              : familySentence(cellar.families, openOnly)}
          </p>
          <div className="flavor-parts">
            <CellarWheel drawn={drawn} phone={phone} bottles={cellar.bottles} chosen={marked} onChoose={setChosenId} />
            <ExpressionList part={chosen} bottles={inView} noun={noun} total={cellar.bottles}>
              {marked && descriptors.length ? (
                <ChipSelect
                  label={`Descriptors in ${marked.name}`}
                  options={descriptors.map(({ name }) => name)}
                  value={chosen?.level === "descriptor" ? [chosen.name] : []}
                  counts={Object.fromEntries(descriptors.map(({ name, count }) => [name, count]))}
                  colorFor={() => marked.colorClass}
                  // One at a time: the newest pick wins, and none goes back to the Subgroup.
                  onChange={(next) => setChosenId(descriptors.find(({ name }) => name === next.at(-1))?.id ?? marked.id)}
                />
              ) : null}
            </ExpressionList>
          </div>
        </>
      )}
    </section>
  );
}
