import { useMemo, useState } from "react";
import type { Catalog } from "../types";
import { CellarWheel } from "./CellarWheel";
import { ExpressionList } from "./ExpressionList";
import { cellarWheel, familySentence } from "../lib/cellarWheel";
import { wedges } from "../lib/wheelDrawing";

type Props = {
  catalog: Catalog;
};

export function Flavor({ catalog }: Props) {
  const cellar = useMemo(() => cellarWheel(catalog.wheel, catalog.bottles), [catalog]);
  const drawn = useMemo(() => wedges(cellar.families), [cellar]);
  const [chosenId, setChosenId] = useState<string | null>(null);
  const chosen = drawn.find(({ id }) => id === chosenId);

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
            <CellarWheel drawn={drawn} bottles={cellar.bottles} chosen={chosen} onChoose={setChosenId} />
            <ExpressionList key={chosenId} part={chosen} bottles={catalog.bottles} total={cellar.bottles} />
          </div>
        </>
      )}
    </section>
  );
}
