import type { Bottle, WheelFamily } from "../types";

export type WheelLevel = "family" | "subgroup" | "descriptor";

/** A bottle's term placed on the Flavor Wheel. A stray term keeps its own spelling and has no Family. */
export type PlacedTerm = { label: string; family: string | null; color: string };

export const sameTerm = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();

/** A picked wheel term matches a bottle term ignoring letter case and surrounding spaces. */
export function matchesWheelTerms(selected: string[], tags: string[]): boolean {
  if (selected.length === 0) return true;
  return selected.some((term) => tags.some((tag) => sameTerm(tag, term)));
}

/** The option list's spelling for a bottle term, when they are the same term. */
export function optionSpelling(options: readonly string[], value: string): string | undefined {
  return options.find((option) => sameTerm(option, value));
}

function termsAt(family: WheelFamily, level: WheelLevel): string[] {
  if (level === "family") return [family.name];
  if (level === "subgroup") return family.subgroups.map((s) => s.name);
  return family.subgroups.flatMap((s) => s.descriptors);
}

export function placeTerm(wheel: WheelFamily[], level: WheelLevel, term: string): PlacedTerm {
  for (const family of wheel) {
    const label = termsAt(family, level).find((name) => sameTerm(name, term));
    if (label !== undefined) return { label, family: family.name, color: family.color };
  }
  return { label: term, family: null, color: "" };
}

export function parentsOf(wheel: WheelFamily[], level: WheelLevel, term: string): string[] {
  if (level === "subgroup") {
    return wheel.filter((family) => family.subgroups.some((s) => sameTerm(s.name, term))).map((family) => family.name);
  }
  if (level === "descriptor") {
    const subgroups = wheel.flatMap((family) => family.subgroups);
    return subgroups.filter((s) => s.descriptors.some((d) => sameTerm(d, term))).map((s) => s.name);
  }
  return [];
}

/** A stray term has no Family. */
export type SubgroupCluster = { subgroup: string; family: string | null; color: string; descriptors: string[] };

export type WheelTerms = Pick<Bottle, "wheelFamilies" | "wheelSubgroups" | "wheelDescriptors">;

const OTHER = "Other";

/** A Descriptor shows under its wheel Subgroup even when the bottle does not list that Subgroup. */
export function subgroupClusters(wheel: WheelFamily[], bottles: WheelTerms[]): SubgroupCluster[] {
  const subgroups = bottles.flatMap((b) => b.wheelSubgroups);
  const descriptors = placeTerms(wheel, "descriptor", bottles.flatMap((b) => b.wheelDescriptors));
  const clusters: SubgroupCluster[] = [];
  for (const family of wheel) {
    for (const subgroup of family.subgroups) {
      const found = descriptors.filter((d) => subgroup.descriptors.includes(d.label)).map((d) => d.label);
      if (found.length || subgroups.some((term) => sameTerm(term, subgroup.name))) {
        clusters.push({ subgroup: subgroup.name, family: family.name, color: family.color, descriptors: found });
      }
    }
  }
  const straySubgroups = placeTerms(wheel, "subgroup", subgroups).filter((term) => term.family === null);
  for (const { label } of straySubgroups) {
    if (!sameTerm(label, OTHER)) clusters.push({ subgroup: label, family: null, color: "", descriptors: [] });
  }
  const strayDescriptors = descriptors.filter((d) => d.family === null).map((d) => d.label);
  if (strayDescriptors.length || straySubgroups.some(({ label }) => sameTerm(label, OTHER))) {
    clusters.push({ subgroup: OTHER, family: null, color: "", descriptors: strayDescriptors });
  }
  return clusters;
}

/** The same Subgroups in the same order, with neighbors of one Family together. */
export function byFamily(clusters: SubgroupCluster[]): SubgroupCluster[][] {
  const families: SubgroupCluster[][] = [];
  for (const cluster of clusters) {
    const last = families.at(-1);
    if (last && last[0].family === cluster.family) last.push(cluster);
    else families.push([cluster]);
  }
  return families;
}

export function termsUnder(wheel: WheelFamily[], level: "subgroup" | "descriptor", parents: string[]): string[] {
  if (parents.length === 0) return [];
  const names: string[] = [];
  const seen = new Set<string>();
  const add = (name: string) => {
    const key = name.toLowerCase();
    if (seen.has(key)) return;
    seen.add(key);
    names.push(name);
  };
  for (const family of wheel) {
    for (const subgroup of family.subgroups) {
      const parent = level === "subgroup" ? family.name : subgroup.name;
      if (!parents.some((picked) => sameTerm(picked, parent))) continue;
      if (level === "subgroup") add(subgroup.name);
      else for (const descriptor of subgroup.descriptors) add(descriptor);
    }
  }
  return names;
}

/** Families these bottles carry, in wheel order, then a stray Family as written. */
export function familyOptions(wheel: WheelFamily[], bottleTerms: string[]): string[] {
  const placed = placeTerms(wheel, "family", bottleTerms);
  const onWheel = wheel.filter((family) => placed.some((term) => sameTerm(term.label, family.name))).map((family) => family.name);
  const stray = placed.filter((term) => term.family === null).map((term) => term.label);
  return [...onWheel, ...stray];
}

/**
 * Wheel terms at this level that sit under a picked parent and that these bottles carry,
 * then stray terms, which stay listed whatever is picked. Glossary spelling, wheel order.
 * A picked parent of none leaves only the stray terms.
 */
export function scopedOptions(
  wheel: WheelFamily[],
  level: "subgroup" | "descriptor",
  parents: string[],
  bottleTerms: string[],
): string[] {
  const placed = placeTerms(wheel, level, bottleTerms);
  const stray = placed.filter((term) => term.family === null).map((term) => term.label);
  const present = new Set(placed.map((term) => term.label.toLowerCase()));
  const under = termsUnder(wheel, level, parents).filter((name) => present.has(name.toLowerCase()));
  return [...under, ...stray];
}

/**
 * The options an owner's wheel field offers: the wheel terms at this level under the picked parents,
 * then any picked term the wheel does not offer there, so a stray or misplaced term stays until removed.
 */
export function ownerOptions(wheel: WheelFamily[], level: WheelLevel, parents: string[], picked: string[]): string[] {
  const offered = level === "family" ? wheel.map((family) => family.name) : termsUnder(wheel, level, parents);
  const listed = new Set(offered.map((term) => term.trim().toLowerCase()));
  const extra = picked.filter((term) => {
    const key = term.trim().toLowerCase();
    if (listed.has(key)) return false;
    listed.add(key);
    return true;
  });
  return [...offered, ...extra];
}

/** Drops picks whose every wheel parent was removed. A pick under no wheel parent, or with a parent still standing, stays. */
export function dropUnder(
  wheel: WheelFamily[],
  level: "subgroup" | "descriptor",
  removed: string[],
  picked: string[],
): string[] {
  return picked.filter((term) => {
    const parents = parentsOf(wheel, level, term);
    return parents.length === 0 || !parents.every((parent) => removed.some((r) => sameTerm(r, parent)));
  });
}

/** Picks still under a remaining parent. A stray pick has no parent, so it stays. */
export function keptUnder(
  wheel: WheelFamily[],
  level: "subgroup" | "descriptor",
  parents: string[],
  picked: string[],
): string[] {
  const allowed = new Set(termsUnder(wheel, level, parents).map((name) => name.toLowerCase()));
  return picked.filter((term) => {
    const placed = placeTerm(wheel, level, term);
    return placed.family === null || allowed.has(placed.label.toLowerCase());
  });
}

export function placeTerms(wheel: WheelFamily[], level: WheelLevel, terms: string[]): PlacedTerm[] {
  const placed = new Map<string, PlacedTerm>();
  for (const term of terms) {
    const place = placeTerm(wheel, level, term);
    const key = place.label.trim().toLowerCase();
    if (!placed.has(key)) placed.set(key, place);
  }
  return [...placed.values()];
}

/** The Families in the reference picture, clockwise from 12 o'clock. A Family it does not name comes after. */
const PICTURE_ORDER = ["Cereal", "Fruity", "Floral", "Peaty", "Feinty", "Sulphury", "Woody", "Winey"];

/** A Subgroup the bottle lists, or lights through a Descriptor, weighs this much before its Descriptors. Tuning knob. */
const SUBGROUP_BASE_WEIGHT = 0.5;
/** Lit Descriptors under a Subgroup add to its weight, reaching the full weight at this many. Tuning knob. */
const DESCRIPTORS_FOR_FULL_WEIGHT = 3;
/** A lit Family is never weaker than this, so a Family with no Subgroups still shows. */
const MIN_FAMILY_STRENGTH = 0.1;

export type FamilyStrength = { name: string; color: string; lit: boolean; strength: number };

export const normalize = (term: string) => term.trim().toLowerCase();

/** The wheel's Families in picture order. A Family the picture does not name comes last, in workbook order. */
export function inPictureOrder(wheel: WheelFamily[]): WheelFamily[] {
  const rank = (name: string) => {
    const i = PICTURE_ORDER.findIndex((known) => sameTerm(known, name));
    return i === -1 ? PICTURE_ORDER.length : i;
  };
  return [...wheel].sort((a, b) => rank(a.name) - rank(b.name));
}

/** Every Family on the wheel, in picture order, with how much of it the bottle carries. Stray terms are ignored. */
export function familyStrengths(wheel: WheelFamily[], bottle: WheelTerms): FamilyStrength[] {
  const families = new Set(bottle.wheelFamilies.map(normalize));
  const subgroups = new Set(bottle.wheelSubgroups.map(normalize));
  const descriptors = new Set(bottle.wheelDescriptors.map(normalize));
  return inPictureOrder(wheel).map((family) => {
    const weights = family.subgroups.map((subgroup) => {
      const litDescriptors = subgroup.descriptors.filter((d) => descriptors.has(normalize(d))).length;
      if (litDescriptors === 0 && !subgroups.has(normalize(subgroup.name))) return 0;
      return SUBGROUP_BASE_WEIGHT * (1 + Math.min(litDescriptors / DESCRIPTORS_FOR_FULL_WEIGHT, 1));
    });
    const lit = families.has(normalize(family.name)) || weights.some((w) => w > 0);
    const average = family.subgroups.length ? weights.reduce((sum, w) => sum + w, 0) / family.subgroups.length : 0;
    return {
      name: family.name,
      color: family.color,
      lit,
      strength: lit ? Math.max(MIN_FAMILY_STRENGTH, average) : 0,
    };
  });
}
