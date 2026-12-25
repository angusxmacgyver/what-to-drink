import { useMemo } from "react";
import type { Catalog } from "../types";
import { CellarWheel } from "./CellarWheel";
import { cellarWheel, familySentence } from "../lib/cellarWheel";

type Props = {
  catalog: Catalog;
};

export function Flavor({ catalog }: Props) {
  const cellar = useMemo(() => cellarWheel(catalog.wheel, catalog.bottles), [catalog]);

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
          <CellarWheel families={cellar.families} bottles={cellar.bottles} />
        </>
      )}
    </section>
  );
}
