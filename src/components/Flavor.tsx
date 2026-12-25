import { useEffect, useMemo, useState } from "react";
import type { Catalog } from "../types";
import { CellarWheel } from "./CellarWheel";
import { ChipSelect } from "./ChipSelect";
import { ExpressionList } from "./ExpressionList";
import { cellarWheel, familySentence, pickableProducers, producerSentence } from "../lib/cellarWheel";
import { usePhone } from "../lib/usePhone";
import { setAgainstCellar, wedges } from "../lib/wheelDrawing";

type Props = {
  catalog: Catalog;
};

/** Two choices side by side, in the style of the Library's List/Grid switch. `on` is the second one. */
function Switch({ label, choices, on, onChange }: { label: string; choices: [string, string]; on: boolean; onChange: (on: boolean) => void }) {
  return (
    <div className="view-toggle" role="group" aria-label={label}>
      {choices.map((choice, i) => (
        <button key={choice} type="button" aria-pressed={on === (i === 1)} onClick={() => onChange(i === 1)}>
          {choice}
        </button>
      ))}
    </div>
  );
}

export function Flavor({ catalog }: Props) {
  /** Empty for the whole cellar. */
  const [producer, setProducer] = useState("");
  const [openOnly, setOpenOnly] = useState(false);
  const [vsCellar, setVsCellar] = useState(false);
  const pick = (name: string) => {
    setProducer(name);
    if (!name) setVsCellar(false);
  };
  const producers = useMemo(() => pickableProducers(catalog.bottles), [catalog]);
  if (producer && !producers.includes(producer)) pick("");
  const counted = useMemo(() => catalog.bottles.filter(({ status }) => !openOnly || status === "Open"), [catalog, openOnly]);
  const inView = useMemo(() => counted.filter(({ distillery }) => !producer || distillery === producer), [counted, producer]);
  /** The wheel of the bottles in view: the picked Producer's, or the whole cellar's. */
  const own = useMemo(() => cellarWheel(catalog.wheel, inView, catalog.bottles), [catalog, inView]);
  const phone = usePhone();
  /** With a Producer picked, the cellar it is compared with. */
  const cellar = useMemo(() => (producer ? cellarWheel(catalog.wheel, counted, catalog.bottles) : null), [catalog, counted, producer]);
  const [all, drawn] = useMemo(
    () =>
      [false, phone].map((onPhone) => {
        const ownWedges = wedges(own.families, onPhone);
        return cellar ? setAgainstCellar(ownWedges, wedges(cellar.families, onPhone), { vsCellar, openOnly }) : ownWedges;
      }),
    [own, cellar, phone, vsCellar, openOnly],
  );
  const [chosenId, setChosenId] = useState<string | null>(null);
  const chosen = all.find(({ id }) => id === chosenId);
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setChosenId(null);
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, []);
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
            <select value={producer} onChange={(event) => pick(event.target.value)}>
              <option value="">Whole cellar</option>
              {producers.map((name) => (
                <option key={name}>{name}</option>
              ))}
            </select>
          </label>
          <Switch label="Bottles" choices={["All bottles", "Open only"]} on={openOnly} onChange={setOpenOnly} />
          {producer ? <Switch label="Color by" choices={["Share", "Vs cellar"]} on={vsCellar} onChange={setVsCellar} /> : null}
        </div>
      ) : null}
      {catalog.wheel.length === 0 ? (
        <p className="empty">This cellar has no Flavor Wheel yet, so there is nothing to draw.</p>
      ) : openOnly && inView.length === 0 ? (
        <p className="empty">{producer || "The cellar"} has no open bottles, so there is nothing to draw.</p>
      ) : own.bottles === 0 ? (
        <p className="empty">
          No {noun} {producer ? "" : "in the cellar "}has a term on the Flavor Wheel yet, so there is nothing to draw.
        </p>
      ) : (
        <>
          <p className="lede">
            {cellar ? producerSentence(producer, own, cellar, openOnly) : familySentence(own.families, openOnly)}
          </p>
          <div className="flavor-parts">
            <CellarWheel drawn={drawn} phone={phone} bottles={own.bottles} chosen={marked} onChoose={setChosenId} />
            <ExpressionList part={chosen} bottles={inView} noun={noun} total={own.bottles}>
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
