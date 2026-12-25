import type { WheelFamily } from "../types";
import { pct } from "./analytics";
import { inPictureOrder, normalize, type WheelTerms } from "./wheel";

/** A Descriptor is drawn once this many bottles carry it. */
const BOTTLES_TO_DRAW_DESCRIPTOR = 3;

/** A term on the Cellar wheel: the bottles that carry it, and their Share of the bottles counted. */
export type WheelPart = { name: string; count: number; share: number };
export type SubgroupPart = WheelPart & { descriptors: WheelPart[] };
export type FamilyPart = WheelPart & { color: string; subgroups: SubgroupPart[] };

/** `bottles` is how many carry any term on the Flavor Wheel. The rest are left out. */
export type CellarWheel = { bottles: number; families: FamilyPart[] };

/**
 * The Flavor Wheel counted over these bottles, in the order it is drawn. A bottle carries a Subgroup it lists
 * or has a Descriptor under, and a Family it lists or has a Subgroup under. Stray terms are ignored.
 */
export function cellarWheel(wheel: WheelFamily[], bottles: WheelTerms[]): CellarWheel {
  const terms = bottles.map((bottle) => ({
    families: new Set(bottle.wheelFamilies.map(normalize)),
    subgroups: new Set(bottle.wheelSubgroups.map(normalize)),
    descriptors: new Set(bottle.wheelDescriptors.map(normalize)),
  }));
  type Terms = (typeof terms)[number];
  type Subgroup = WheelFamily["subgroups"][number];

  const hasDescriptor = (bottle: Terms, name: string) => bottle.descriptors.has(normalize(name));
  const hasSubgroup = (bottle: Terms, subgroup: Subgroup) =>
    bottle.subgroups.has(normalize(subgroup.name)) || subgroup.descriptors.some((name) => hasDescriptor(bottle, name));
  const hasFamily = (bottle: Terms, family: WheelFamily) =>
    bottle.families.has(normalize(family.name)) || family.subgroups.some((subgroup) => hasSubgroup(bottle, subgroup));

  const counted = terms.filter((bottle) => wheel.some((family) => hasFamily(bottle, family)));
  const part = (name: string, carries: (bottle: Terms) => boolean): WheelPart => {
    const count = counted.filter(carries).length;
    return { name, count, share: counted.length ? count / counted.length : 0 };
  };

  const families = inPictureOrder(wheel).map((family) => ({
    ...part(family.name, (bottle) => hasFamily(bottle, family)),
    color: family.color,
    subgroups: family.subgroups.map((subgroup) => ({
      ...part(subgroup.name, (bottle) => hasSubgroup(bottle, subgroup)),
      descriptors: subgroup.descriptors
        .map((name) => part(name, (bottle) => hasDescriptor(bottle, name)))
        .filter(({ count }) => count >= BOTTLES_TO_DRAW_DESCRIPTOR),
    })),
  }));
  return { bottles: counted.length, families };
}

/** The two most common Families and the rarest, each with its Share. Only a Family some bottle carries is common. */
export function familySentence(families: FamilyPart[]): string {
  const ranked = [...families].sort((a, b) => b.count - a.count);
  const common = ranked.filter((family) => family.count > 0).slice(0, 2);
  const rarest = ranked.slice(common.length).at(-1);
  const named = (family: FamilyPart) => `${family.name} (${pct(family.share)})`;
  const most = `${common.map(named).join(" and ")} ${common.length === 1 ? "is the most common Family" : "are the most common Families"} in the cellar.`;
  return rarest ? `${most} ${named(rarest)} is the rarest.` : most;
}
