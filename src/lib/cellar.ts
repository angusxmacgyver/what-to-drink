import { RECENTLY_POURED_LIMIT, type Catalog } from "../types";
import { stamp } from "./rows";

/** The part of the catalog a dram changes, so the Worker can pass one bottle instead of the whole cellar. */
type Pourable = Pick<Catalog, "bottles" | "recentlyPoured">;

/** Records one dram, taken at this UTC time. Null refuses it: only an Open bottle in the Library can be poured. */
export function commitDram<T extends Pourable>(catalog: T, id: string, at: string): T | null {
  if (!catalog.bottles.some((b) => b.id === id && b.status === "Open")) return null;
  return {
    ...catalog,
    bottles: catalog.bottles.map((b) => (b.id === id ? stamp({ ...b, drams: [...b.drams, at] }, at) : b)),
    recentlyPoured: [{ bottleId: id, at, killShot: false }, ...catalog.recentlyPoured].slice(0, RECENTLY_POURED_LIMIT),
  };
}

/**
 * Makes the dram recorded at this UTC time the kill shot: its bottle goes to the Graveyard, finished on this local day.
 * Null refuses it: the bottle must be Open in the Library, with that dram's line in Recently poured.
 */
export function markKillShot<T extends Pourable & Pick<Catalog, "graveyard">>(
  catalog: T,
  id: string,
  at: string,
  day: string,
): T | null {
  const bottle = catalog.bottles.find((b) => b.id === id && b.status === "Open");
  const marked = catalog.recentlyPoured.findIndex((line) => line.bottleId === id && line.at === at);
  if (!bottle || marked === -1) return null;
  return {
    ...catalog,
    bottles: catalog.bottles.filter((b) => b.id !== id),
    graveyard: [...catalog.graveyard, stamp({ ...bottle, status: "Killed", killShot: true, dateEmptied: day }, at)],
    recentlyPoured: catalog.recentlyPoured.map((line, i) => (i === marked ? { ...line, killShot: true } : line)),
  };
}
