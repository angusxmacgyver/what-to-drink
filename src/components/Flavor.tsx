import { useMemo, useState } from "react";
import type { Catalog } from "../types";
import { CellarWheel } from "./CellarWheel";
import { ChipSelect } from "./ChipSelect";
import { ExpressionList } from "./ExpressionList";
import { cellarWheel, familySentence } from "../lib/cellarWheel";
import { usePhone } from "../lib/usePhone";
import { wedges } from "../lib/wheelDrawing";

type Props = {
  catalog: Catalog;
};

export function Flavor({ catalog }: Props) {
  const cellar = useMemo(() => cellarWheel(catalog.wheel, catalog.bottles), [catalog]);
  const phone = usePhone();
  const all = useMemo(() => wedges(cellar.families), [cellar]);
  const drawn = useMemo(() => wedges(cellar.families, phone), [cellar, phone]);
  const [chosenId, setChosenId] = useState<string | null>(null);
  const chosen = all.find(({ id }) => id === chosenId);
  // A Phone draws no Descriptors: they are chosen under the wheel, which marks the Subgroup they belong to.
  const markedId = phone && chosen?.level === "descriptor" ? chosen.parent : chosenId;
  const marked = drawn.find(({ id }) => id === markedId);
  const descriptors = phone && marked?.level === "subgroup" ? all.filter(({ parent }) => parent === marked.id) : [];

  return (
    <section className="panel">
      <header className="panel-head">
        <div>
          <h1>Flavor</h1>
        </div>
      </header>
      {cellar.families.length === 0 ? (
        <p className="empty">This cellar has no Flavor Wheel yet, so there is nothing to draw.</p>
      ) : cellar.bottles === 0 ? (
        <p className="empty">No bottle in the cellar has a term on the Flavor Wheel yet, so there is nothing to draw.</p>
      ) : (
        <>
          <p className="lede">{familySentence(cellar.families)}</p>
          <div className="flavor-parts">
            <CellarWheel drawn={drawn} phone={phone} bottles={cellar.bottles} chosen={marked} onChoose={setChosenId} />
            <ExpressionList part={chosen} bottles={catalog.bottles} total={cellar.bottles}>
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
