import type { Bottle, WheelFamily } from "../types";
import { pct, tally } from "./analytics";
import { groupLibrary, uniqueTags, type LibraryRow } from "./library";
import { inPictureOrder, normalize, type WheelTerms } from "./wheel";

/** A Descriptor is drawn once this many live bottles carry it. */
const BOTTLES_TO_DRAW_DESCRIPTOR = 3;

/** A term on the Cellar wheel: the bottles that carry it, and their Share of the bottles counted. */
export type WheelPart = { name: string; count: number; share: number; carriers: WheelTerms[] };
export type SubgroupPart = WheelPart & { descriptors: WheelPart[] };
export type FamilyPart = WheelPart & { color: string; subgroups: SubgroupPart[] };

/** `bottles` is how many carry any term on the Flavor Wheel. The rest are left out. */
export type CellarWheel = { bottles: number; families: FamilyPart[] };

/**
 * The Flavor Wheel counted over these bottles, in the order it is drawn. A bottle carries a Subgroup it lists
 * or has a Descriptor under, and a Family it lists or has a Subgroup under. Stray terms are ignored.
 * `live` is every live bottle. It alone decides which Descriptors are drawn, so the wedges stay put whichever bottles are counted.
 */
export function cellarWheel(wheel: WheelFamily[], bottles: WheelTerms[], live = bottles): CellarWheel {
  const terms = bottles.map((bottle) => ({
    bottle,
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

  const liveDescriptors = live.map((bottle) => new Set(bottle.wheelDescriptors.map(normalize)));
  const isDrawn = (name: string) => liveDescriptors.filter((names) => names.has(normalize(name))).length >= BOTTLES_TO_DRAW_DESCRIPTOR;

  const counted = terms.filter((bottle) => wheel.some((family) => hasFamily(bottle, family)));
  const part = (name: string, carries: (bottle: Terms) => boolean): WheelPart => {
    const carriers = counted.filter(carries).map(({ bottle }) => bottle);
    return { name, count: carriers.length, share: counted.length ? carriers.length / counted.length : 0, carriers };
  };

  const families = inPictureOrder(wheel).map((family) => ({
    ...part(family.name, (bottle) => hasFamily(bottle, family)),
    color: family.color,
    subgroups: family.subgroups.map((subgroup) => ({
      ...part(subgroup.name, (bottle) => hasSubgroup(bottle, subgroup)),
      descriptors: subgroup.descriptors.filter(isDrawn).map((name) => part(name, (bottle) => hasDescriptor(bottle, name))),
    })),
  }));
  return { bottles: counted.length, families };
}

/** A Producer can be picked once it has this many live bottles, with or without wheel terms. */
const BOTTLES_TO_PICK_PRODUCER = 3;

/** The Producers that can be picked, most live bottles first and ties by name. */
export function pickableProducers(live: Bottle[]): string[] {
  return tally(live.map(({ distillery }) => distillery).filter(Boolean))
    .filter(({ count }) => count >= BOTTLES_TO_PICK_PRODUCER)
    .map(({ label }) => label);
}

/** The two most common Families and the rarest, each with its Share. Only a Family some bottle carries is common. */
export function familySentence(families: FamilyPart[], openOnly = false): string {
  const ranked = [...families].sort((a, b) => b.count - a.count);
  const common = ranked.filter((family) => family.count > 0).slice(0, 2);
  const rarest = ranked.slice(common.length).at(-1);
  const named = (family: FamilyPart) => `${family.name} (${pct(family.share)})`;
  const most = `${common.map(named).join(" and ")} ${common.length === 1 ? "is the most common Family" : "are the most common Families"} ${openOnly ? "among open bottles" : "in the cellar"}.`;
  return rarest ? `${most} ${named(rarest)} is the rarest.` : most;
}

/** A standout is on at least this many of the bottles in view, and at least this Share of them, so one odd bottle never counts. */
const STANDOUT = { bottles: 2, share: 0.25 };
const MOST_STANDOUTS = 3;

/**
 * What a Producer has most above the cellar, one thing per Subgroup so that it doesn't say smoke three times, and the Family it is
 * furthest below on. Both wheels are drawn from the same live bottles, so they match term for term.
 */
export function producerSentence(producer: string, own: CellarWheel, cellar: CellarWheel, openOnly: boolean): string {
  const open = openOnly ? "open " : "";
  if (own.bottles === 1) return `Only one ${open}${producer} bottle is on the wheel, which is too few to compare.`;

  const compare = (part: WheelPart, other: WheelPart) => ({
    ...part,
    // Rounded far below one bottle's worth, so gaps that are equal don't differ in their last digit.
    gap: Math.round((part.share - other.share) * 1e9) / 1e9,
    text: `${part.name} (${pct(part.share)} vs ${pct(other.share)})`,
  });
  type Compared = ReturnType<typeof compare>;
  // Sorting keeps ties in order, so a Subgroup listed before its Descriptors wins one.
  const biggest = (parts: Compared[]) => [...parts].sort((a, b) => b.gap - a.gap);
  const standsOut = ({ count, share, gap }: Compared) => gap > 0 && count >= STANDOUT.bottles && share >= STANDOUT.share;

  const standouts = own.families.flatMap((family, f) =>
    family.subgroups.flatMap((subgroup, s) => {
      const other = cellar.families[f].subgroups[s];
      const parts = [compare(subgroup, other), ...subgroup.descriptors.map((descriptor, d) => compare(descriptor, other.descriptors[d]))];
      return biggest(parts.filter(standsOut)).slice(0, 1);
    }),
  );
  const more = biggest(standouts).slice(0, MOST_STANDOUTS).map(({ text }) => text);
  const furthest = biggest(own.families.map((family, f) => compare(family, cellar.families[f]))).at(-1);
  const less = furthest && furthest.gap < 0 ? `less ${furthest.text}` : "";

  const than = openOnly ? "the cellar's open bottles" : "the cellar";
  const across = `Across ${own.bottles} ${open}bottles, `;
  if (more.length === 0) return `${across}nothing about ${producer} stands out from ${than}${less && `, but it has ${less}`}.`;
  const listed = more.length === 1 ? more[0] : `${more.slice(0, -1).join(", ")} and ${more.at(-1)}`;
  return `${across}${producer} has more ${listed} than ${than}${less && `, and ${less}`}.`;
}

/** A term's count and Share, such as "87 of 92 bottles (95%). Cellar: 58%". `total` is how many bottles were counted. */
export function shareText({ count, share, cellarText }: WheelPart & { cellarText?: string }, total: number): string {
  return `${count} of ${total} ${total === 1 ? "bottle" : "bottles"} (${pct(share)})${cellarText ? `. ${cellarText}` : ""}`;
}

export type CarryingExpression = LibraryRow & { open: boolean; locations: string[] };

/**
 * The expressions with at least one bottle that carries the term, open ones first, then by Producer and name.
 * Each covers all of its bottles, because it is the same whisky, and gives an open bottle's location first.
 */
export function expressionsCarrying(part: WheelPart, bottles: Bottle[]): CarryingExpression[] {
  const carriers = new Set(part.carriers);
  const isOpen = (bottle: Bottle) => bottle.status === "Open";
  return groupLibrary(bottles)
    .filter((row) => row.bottles.some((bottle) => carriers.has(bottle)))
    .map((row) => {
      const openFirst = [...row.bottles.filter(isOpen), ...row.bottles.filter((bottle) => !isOpen(bottle))];
      return { ...row, open: row.bottles.some(isOpen), locations: uniqueTags(openFirst.map((bottle) => bottle.location.trim())) };
    })
    .sort((a, b) => Number(b.open) - Number(a.open));
}
