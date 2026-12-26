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
