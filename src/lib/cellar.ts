import { RECENTLY_POURED_LIMIT, type Bottle, type Catalog } from "../types";
import { countryFromRegion } from "./normalize";
import { stamp } from "./rows";

/** The part of the catalog a dram changes, so the Worker can pass one bottle instead of the whole cellar. */
type Pourable = Pick<Catalog, "bottles" | "recentlyPoured">;
type Finishable = Pourable & Pick<Catalog, "graveyard">;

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
export function markKillShot<T extends Finishable>(
  catalog: T,
  id: string,
  at: string,
  finishedOn: string,
): T | null {
  const bottle = catalog.bottles.find((b) => b.id === id && b.status === "Open");
  const marked = catalog.recentlyPoured.findIndex((line) => line.bottleId === id && line.at === at);
  if (!bottle || marked === -1) return null;
  return {
    ...catalog,
    bottles: catalog.bottles.filter((b) => b.id !== id),
    graveyard: [...catalog.graveyard, stamp({ ...bottle, status: "Killed", killShot: true, dateEmptied: finishedOn }, at)],
    recentlyPoured: catalog.recentlyPoured.map((line, i) => (i === marked ? { ...line, killShot: true } : line)),
  };
}

/** Records a confirmed dram, for the app and the Worker alike. A day finished makes it the kill shot. Null refuses it. */
export function takeDram<T extends Finishable>(catalog: T, id: string, at: string, finishedOn?: string): T | null {
  const poured = commitDram(catalog, id, at);
  return poured && finishedOn !== undefined ? markKillShot(poured, id, at, finishedOn) : poured;
}

/** Fields that would contradict each other if one came from this device and another from elsewhere. */
const TOGETHER: (keyof Bottle)[][] = [
  ["location", "atApartment"],
  ["wheelFamilies", "wheelSubgroups", "wheelDescriptors"],
  ["region", "country"],
];

/** Puts what the owner changed, since the form opened on `opened`, onto the bottle as it is now (ADR 0005). */
export function applyEdit(now: Bottle, opened: Bottle, edited: Bottle): Bottle {
  const changed = (field: keyof Bottle) => JSON.stringify(edited[field]) !== JSON.stringify(opened[field]);
  // The form fills in a missing country by itself, so a country alone is not the owner's change.
  const fields = (Object.keys(edited) as (keyof Bottle)[]).filter((field) => field !== "country" && changed(field));
  const saved = fields.flatMap((field) => TOGETHER.find((set) => set.includes(field)) ?? [field]);
  const next = { ...now, ...Object.fromEntries(saved.map((field) => [field, edited[field]])) };
  return { ...next, country: next.country || countryFromRegion(next.region) };
}
