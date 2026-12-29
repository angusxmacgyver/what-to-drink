import type { Bottle, FilterState, RecentPour } from "../types";
import { matchesAbvRange, matchesAgeRange } from "./histogram";
import { matchesWheelTerms, optionSpelling } from "./wheel";

export type LibraryRow = {
  bottleKey: string;
  bottles: Bottle[];
  distillery: string;
  bottling: string;
  ageLabel: string;
  abvLabel: string;
  theme: string;
  stock: number;
};

export type DistilleryGroup = {
  distillery: string;
  rows: LibraryRow[];
  expressionCount: number;
  bottleCount: number;
};

function ageLabel(bottles: Bottle[]): string {
  const values = [...new Set(bottles.map((b) => (b.age == null ? "" : String(b.age))))];
  if (values.length === 1) return values[0] || "—";
  return "mixed";
}

/** A phone's one-line row: "10y · 46%", "NAS · 47.4%", or "mixed ages · 57%". */
export function phoneFacts(row: Pick<LibraryRow, "ageLabel" | "abvLabel">): string {
  const age = /^\d+(\.\d+)?$/.test(row.ageLabel)
    ? `${row.ageLabel}y`
    : row.ageLabel === "mixed"
      ? "mixed ages"
      : "NAS";
  return `${age} · ${row.abvLabel}`;
}

export function uniqueTags(values: string[]): string[] {
  return [...new Set(values.filter(Boolean))];
}

export function distilleryCounts(bottles: Bottle[]): Record<string, number> {
  const counts: Record<string, number> = {};
  for (const bottle of bottles) {
    counts[bottle.distillery] = (counts[bottle.distillery] ?? 0) + 1;
  }
  return counts;
}

function abvLabel(bottles: Bottle[]): string {
  const values = [...new Set(bottles.map((b) => (b.abv == null ? "" : `${b.abv}%`)))];
  if (values.length === 1) return values[0] || "—";
  return "mixed";
}

const statusRank = (bottle: Bottle) => (bottle.status === "Open" ? 2 : bottle.status === "Closed" ? 1 : 0);

/**
 * The one bottle that stands for its expression: Open before Closed, then the most recently changed.
 * One with no known time ranks below any with a time, and a tie goes to cellar order.
 */
export function heroBottle(bottles: Bottle[]): Bottle {
  return bottles.reduce((hero, bottle) => {
    const byStatus = statusRank(bottle) - statusRank(hero);
    const later = (bottle.updatedAt ?? "") > (hero.updatedAt ?? "");
    return byStatus > 0 || (byStatus === 0 && later) ? bottle : hero;
  });
}

/** Region and country, shown once when they are the same. */
export function originLabel(region: string, country: string): string {
  const place = region.trim();
  const land = country.trim();
  if (place && land && place !== land) return `${place} · ${land}`;
  return place || land;
}

/**
 * The expression that gave the newest dram, while any of its bottles remain in the Library.
 * The newest Recently poured line is the first. A kill shot is named from the Graveyard,
 * and the mark stays only when a bottle of that expression is still in the Library.
 * Nothing is stored on the bottle.
 */
export function lastPouredKey(bottles: Bottle[], graveyard: Bottle[], recentlyPoured: RecentPour[]): string | null {
  const newest = recentlyPoured[0];
  if (!newest) return null;
  const poured = [...bottles, ...graveyard].find((bottle) => bottle.id === newest.bottleId);
  if (!poured || !bottles.some((bottle) => bottle.bottleKey === poured.bottleKey)) return null;
  return poured.bottleKey;
}

export function groupLibrary(bottles: Bottle[]): LibraryRow[] {
  const map = new Map<string, Bottle[]>();
  for (const bottle of bottles) {
    const list = map.get(bottle.bottleKey) ?? [];
    list.push(bottle);
    map.set(bottle.bottleKey, list);
  }
  const rows: LibraryRow[] = [];
  for (const [bottleKey, group] of map) {
    const first = group[0];
    rows.push({
      bottleKey,
      bottles: group,
      distillery: first.distillery,
      bottling: first.bottling,
      ageLabel: ageLabel(group),
      abvLabel: abvLabel(group),
      theme: group.find((b) => b.theme)?.theme || first.theme || "—",
      stock: group.length,
    });
  }
  rows.sort((a, b) => {
    const d = a.distillery.localeCompare(b.distillery);
    return d !== 0 ? d : a.bottling.localeCompare(b.bottling);
  });
  return rows;
}

export function groupDistilleries(rows: LibraryRow[]): DistilleryGroup[] {
  const groups: DistilleryGroup[] = [];
  for (const row of rows) {
    const current = groups.at(-1);
    if (current?.distillery === row.distillery) {
      current.rows.push(row);
      current.expressionCount += 1;
      current.bottleCount += row.stock;
    } else {
      groups.push({
        distillery: row.distillery,
        rows: [row],
        expressionCount: 1,
        bottleCount: row.stock,
      });
    }
  }
  return groups;
}

function inList(selected: string[], value: string): boolean {
  return selected.length === 0 || selected.includes(value);
}

export function matchesStatus(bottle: Bottle, statuses: string[]): boolean {
  return inList(statuses, bottle.status);
}

function matchesAge(bottle: Bottle, filters: FilterState): boolean {
  const from = filters.ageMin === "" ? Number.NEGATIVE_INFINITY : Number(filters.ageMin);
  const to = filters.ageMax === "" ? Number.POSITIVE_INFINITY : Number(filters.ageMax);
  return matchesAgeRange(bottle.age, from, to, filters.includeNas);
}

export function matchesFilters(bottle: Bottle, filters: FilterState): boolean {
  if (filters.place === "apartment" && !bottle.atApartment) return false;
  if (filters.place === "house" && bottle.atApartment) return false;
  if (!matchesStatus(bottle, filters.statuses)) return false;
  if (filters.lastThird && !bottle.lastThird) return false;
  if (!inList(filters.distilleries, bottle.distillery)) return false;
  if (!inList(filters.themes, bottle.theme)) return false;
  if (!inList(filters.regions, bottle.region)) return false;
  if (!matchesAge(bottle, filters)) return false;

  if (filters.abvMin || filters.abvMax) {
    const from = filters.abvMin === "" ? Number.NEGATIVE_INFINITY : Number(filters.abvMin);
    const to = filters.abvMax === "" ? Number.POSITIVE_INFINITY : Number(filters.abvMax);
    if (!matchesAbvRange(bottle.abv, from, to)) return false;
  }

  if (!matchesWheelTerms(filters.families, bottle.wheelFamilies)) return false;
  if (!matchesWheelTerms(filters.subs, bottle.wheelSubgroups)) return false;
  if (!matchesWheelTerms(filters.descriptors ?? [], bottle.wheelDescriptors)) return false;

  if (filters.search.trim()) {
    const q = filters.search.trim().toLowerCase();
    const hay = [
      bottle.distillery,
      bottle.bottling,
      bottle.smws?.fullCode ?? "",
      bottle.smws?.nameIntl ?? "",
      ...bottle.primaryCask,
      ...bottle.secondaryCask,
      ...bottle.wheelDescriptors,
    ]
      .join(" ")
      .toLowerCase();
    if (!hay.includes(q)) return false;
  }

  return true;
}

/** The filters with one range axis lifted, so its histogram shows what every other filter leaves. */
export function withoutRange(filters: FilterState, axis: "age" | "abv"): FilterState {
  if (axis === "age") return { ...filters, ageMin: "", ageMax: "", includeNas: true };
  return { ...filters, abvMin: "", abvMax: "" };
}

export type CountFacet =
  | "place"
  | "status"
  | "lastThird"
  | "distillery"
  | "theme"
  | "family"
  | "sub"
  | "descriptor"
  | "region";

export const LAST_THIRD = "Last third";

function withoutFacet(filters: FilterState, facet: CountFacet): FilterState {
  if (facet === "place") return { ...filters, place: null };
  if (facet === "status") return { ...filters, statuses: [] };
  if (facet === "lastThird") return { ...filters, lastThird: false };
  if (facet === "distillery") return { ...filters, distilleries: [] };
  if (facet === "theme") return { ...filters, themes: [] };
  if (facet === "family") return { ...filters, families: [] };
  if (facet === "sub") return { ...filters, subs: [] };
  if (facet === "descriptor") return { ...filters, descriptors: [] };
  return { ...filters, regions: [] };
}

function valuesForFacet(bottle: Bottle, facet: CountFacet): string[] {
  if (facet === "place") return [bottle.atApartment ? "apartment" : "house"];
  if (facet === "status") return [bottle.status];
  if (facet === "lastThird") return bottle.lastThird ? [LAST_THIRD] : [];
  if (facet === "distillery") return [bottle.distillery];
  if (facet === "theme") return [bottle.theme];
  if (facet === "family") return bottle.wheelFamilies;
  if (facet === "sub") return bottle.wheelSubgroups;
  if (facet === "descriptor") return bottle.wheelDescriptors;
  return [bottle.region];
}

/**
 * How many of the given bottles would show each option if that option were the facet's only pick.
 */
export function optionCounts(
  candidates: Bottle[],
  filters: FilterState,
  facet: CountFacet,
  options: readonly string[],
): Record<string, number> {
  const counts: Record<string, number> = {};
  for (const option of options) counts[option] = 0;
  const wanted = new Set(options);
  const wheelFacet = facet === "family" || facet === "sub" || facet === "descriptor";
  const narrowed = withoutFacet(filters, facet);
  for (const bottle of candidates) {
    if (!matchesFilters(bottle, narrowed)) continue;
    for (const value of valuesForFacet(bottle, facet)) {
      const option = wheelFacet ? optionSpelling(options, value) : wanted.has(value) ? value : undefined;
      if (option !== undefined) counts[option] += 1;
    }
  }
  return counts;
}
