import { describe, expect, it } from "vitest";
import type { WheelFamily } from "../types";
import { visitBottle } from "../test/visitCatalog";
import { cellarWheel, expressionsCarrying, producerSentence } from "./cellarWheel";

const wheel: WheelFamily[] = [
  { name: "Peaty", color: "Green", subgroups: [{ name: "Medicinal", descriptors: ["iodine", "TCP"] }] },
  {
    name: "Fruity",
    color: "Orange",
    subgroups: [
      { name: "Citric", descriptors: ["orange", "lemon zest"] },
      { name: "Dried Fruit", descriptors: ["raisin"] },
    ],
  },
];

const tasted = (terms: { families?: string[]; subgroups?: string[]; descriptors?: string[] }) => ({
  wheelFamilies: terms.families ?? [],
  wheelSubgroups: terms.subgroups ?? [],
  wheelDescriptors: terms.descriptors ?? [],
});

type Bottles = Parameters<typeof cellarWheel>[1];

/** Every drawn term's count, by name. */
function counts(bottles: Bottles): Record<string, number> {
  const parts = cellarWheel(wheel, bottles).families.flatMap((family) => [
    family,
    ...family.subgroups.flatMap((subgroup) => [subgroup, ...subgroup.descriptors]),
  ]);
  return Object.fromEntries(parts.map((part) => [part.name, part.count]));
}

describe("cellarWheel", () => {
  it("counts a bottle under a term's parents on the Flavor Wheel, even when the bottle does not list them", () => {
    expect(counts([tasted({ descriptors: ["orange"] })])).toMatchObject({ Fruity: 1, Citric: 1, "Dried Fruit": 0, Peaty: 0 });
    expect(counts([tasted({ subgroups: ["Medicinal"] })])).toMatchObject({ Peaty: 1, Medicinal: 1, Fruity: 0 });
    expect(counts([tasted({ families: ["Fruity"] })])).toMatchObject({ Fruity: 1, Citric: 0, "Dried Fruit": 0 });
  });

  it("counts a bottle once per term, ignoring letter case, spaces and repeats", () => {
    const bottle = tasted({ families: [" fruity ", "Fruity"], subgroups: ["Citric"], descriptors: ["ORANGE", "orange", "lemon zest"] });
    expect(counts([bottle, bottle, bottle])).toMatchObject({ Fruity: 3, Citric: 3, orange: 3, "lemon zest": 3 });
  });

  it("draws a Descriptor once a third bottle carries it", () => {
    const orange = tasted({ descriptors: ["orange"] });
    expect(counts([orange, orange])).not.toHaveProperty("orange");
    expect(counts([orange, orange, orange])).toHaveProperty("orange", 3);
  });

  it("draws the Descriptors three live bottles carry, whichever bottles are counted", () => {
    const orange = tasted({ descriptors: ["orange"] });
    const raisin = tasted({ descriptors: ["raisin"] });
    const live = [orange, orange, orange, raisin, raisin];
    const drawn = (bottles: Bottles) =>
      cellarWheel(wheel, bottles, live).families.flatMap(({ subgroups }) => subgroups.flatMap(({ descriptors }) => descriptors.map(({ name, count }) => [name, count])));
    expect(drawn([orange])).toEqual([["orange", 1]]);
    expect(drawn([raisin])).toEqual([["orange", 0]]);
    expect(drawn([])).toEqual([["orange", 0]]);
  });

  it("takes each Share from the bottles that carry a term, leaving out untasted and stray-only bottles", () => {
    const { bottles, families } = cellarWheel(wheel, [
      tasted({ families: ["Peaty"] }),
      tasted({ families: ["Peaty", "Fruity"] }),
      tasted({ families: ["Peaty"], descriptors: ["raisins"] }),
      tasted({ subgroups: ["Medicinal"] }),
      tasted({}),
      tasted({ families: ["Smoke"], subgroups: ["Citrus"], descriptors: ["raisins"] }),
    ]);
    expect(bottles).toBe(4);
    expect(families.map(({ name, count, share }) => ({ name, count, share }))).toEqual([
      { name: "Fruity", count: 1, share: 0.25 },
      { name: "Peaty", count: 4, share: 1 },
    ]);
  });

  it("draws every Family in the Wheel picture's order and every Subgroup in the Flavor Wheel's, each with its Family's color", () => {
    const { families } = cellarWheel(wheel, [tasted({ families: ["Peaty"] })]);
    expect(families.map(({ name, color }) => [name, color])).toEqual([
      ["Fruity", "Orange"],
      ["Peaty", "Green"],
    ]);
    expect(families[0].subgroups.map(({ name }) => name)).toEqual(["Citric", "Dried Fruit"]);
  });

  it("keeps drawn Descriptors in the Flavor Wheel's order, whatever their counts", () => {
    const both = tasted({ descriptors: ["lemon zest", "orange"] });
    const { families } = cellarWheel(wheel, [both, both, both, tasted({ descriptors: ["lemon zest"] })]);
    expect(families[0].subgroups[0].descriptors.map(({ name, count, share }) => ({ name, count, share }))).toEqual([
      { name: "orange", count: 3, share: 0.75 },
      { name: "lemon zest", count: 4, share: 1 },
    ]);
  });

  it("counts nothing without a Flavor Wheel, and gives a Share of 0 when no bottle carries a term", () => {
    expect(cellarWheel([], [tasted({ families: ["Peaty"] })])).toEqual({ bottles: 0, families: [] });
    const empty = cellarWheel(wheel, [tasted({})]);
    expect(empty.bottles).toBe(0);
    expect(empty.families.map(({ share }) => share)).toEqual([0, 0]);
  });
});

describe("producerSentence", () => {
  type Part = { name: string; count: number; share: number; carriers: never[] };
  /** A term on `count` of 100 bottles. */
  const part = (name: string, count: number): Part => ({ name, count, share: count / 100, carriers: [] });
  type Shares = { families?: [string, number][]; subgroups?: [string, number, [string, number][]?][] };
  /** Every Subgroup sits in the first Family. */
  const counted = ({ families = [["Peaty", 50]], subgroups = [] }: Shares, bottles = 100) => ({
    bottles,
    families: families.map(([name, count], i) => ({
      ...part(name, count),
      color: "Green",
      subgroups: i ? [] : subgroups.map(([sub, n, descriptors = []]) => ({ ...part(sub, n), descriptors: descriptors.map(([d, m]) => part(d, m)) })),
    })),
  });
  const sentence = (own: Shares, cellar: Shares, openOnly = false) => producerSentence("Ardbeg", counted(own), counted(cellar), openOnly);

  it("names the three biggest gaps above the cellar, and the Family furthest below", () => {
    const own: Shares = { families: [["Peaty", 95], ["Feinty", 22], ["Floral", 30]], subgroups: [["Smokey", 95], ["Medicinal", 40, [["tar", 35]]], ["Maritime", 50], ["Mossy", 30]] };
    const cellar: Shares = { families: [["Peaty", 60], ["Feinty", 47], ["Floral", 40]], subgroups: [["Smokey", 58], ["Medicinal", 30, [["tar", 12]]], ["Maritime", 40], ["Mossy", 25]] };
    expect(sentence(own, cellar)).toBe(
      "Across 100 bottles, Ardbeg has more Smokey (95% vs 58%), tar (35% vs 12%) and Maritime (50% vs 40%) than the cellar, and less Feinty (22% vs 47%).",
    );
    expect(sentence(own, cellar, true)).toBe(
      "Across 100 open bottles, Ardbeg has more Smokey (95% vs 58%), tar (35% vs 12%) and Maritime (50% vs 40%) than the cellar's open bottles, and less Feinty (22% vs 47%).",
    );
  });

  it("names one thing per Subgroup: the bigger gap, or the Subgroup on a tie", () => {
    const smoke = (sub: number, wood: number, peat: number): Shares => ({ subgroups: [["Smokey", sub, [["wood smoke", wood], ["peat smoke", peat]]]] });
    expect(sentence(smoke(90, 80, 70), smoke(50, 45, 40))).toBe("Across 100 bottles, Ardbeg has more Smokey (90% vs 50%) than the cellar.");
    expect(sentence(smoke(90, 80, 70), smoke(60, 45, 40))).toBe("Across 100 bottles, Ardbeg has more wood smoke (80% vs 45%) than the cellar.");
    expect(sentence(smoke(80, 80, 0), smoke(40, 40, 0))).toBe("Across 100 bottles, Ardbeg has more Smokey (80% vs 40%) than the cellar.");
    // Both gaps are 20 points, though 0.75 - 0.55 comes out a hair under 0.5 - 0.3.
    expect(sentence(smoke(75, 50, 0), smoke(55, 30, 0))).toBe("Across 100 bottles, Ardbeg has more Smokey (75% vs 55%) than the cellar.");
  });

  it("calls nothing a standout under 25% of the bottles, or at or below the cellar", () => {
    expect(sentence({ subgroups: [["Smokey", 24]] }, { subgroups: [["Smokey", 1]] })).toBe("Across 100 bottles, nothing about Ardbeg stands out from the cellar.");
    expect(sentence({ subgroups: [["Smokey", 25]] }, { subgroups: [["Smokey", 1]] })).toContain("more Smokey (25% vs 1%)");
    expect(sentence({ subgroups: [["Smokey", 50]] }, { subgroups: [["Smokey", 50]] })).toContain("nothing about Ardbeg stands out");
  });

  it("never calls one odd bottle a standout, and still names the Family furthest below", () => {
    const own = [tasted({ descriptors: ["iodine"] }), tasted({ families: ["Peaty"] }), tasted({ families: ["Peaty"] })];
    const live = [...own, tasted({ descriptors: ["orange"] })];
    const compare = (openOnly: boolean) => producerSentence("Ardbeg", cellarWheel(wheel, own, live), cellarWheel(wheel, live), openOnly);
    expect(compare(false)).toBe("Across 3 bottles, nothing about Ardbeg stands out from the cellar, but it has less Fruity (0% vs 25%).");
    expect(compare(true)).toBe("Across 3 open bottles, nothing about Ardbeg stands out from the cellar's open bottles, but it has less Fruity (0% vs 25%).");
  });

  it("says one bottle is too few to compare, and names nothing", () => {
    const one = [tasted({ descriptors: ["iodine"] })];
    const live = [...one, tasted({ descriptors: ["orange"] })];
    const compare = (openOnly: boolean) => producerSentence("Ardbeg", cellarWheel(wheel, one, live), cellarWheel(wheel, live), openOnly);
    expect(compare(false)).toBe("Only one Ardbeg bottle is on the wheel, which is too few to compare.");
    expect(compare(true)).toBe("Only one open Ardbeg bottle is on the wheel, which is too few to compare.");
  });
});

describe("expressionsCarrying", () => {
  const orange = { wheelDescriptors: ["orange"] };
  /** The lines behind Fruity, for these bottles. */
  const fruity = (...bottles: Parameters<typeof visitBottle>[0][]) => {
    const cellar = bottles.map(visitBottle);
    return expressionsCarrying(cellarWheel(wheel, cellar).families[0], cellar);
  };

  it("lists an expression when any of its bottles carries the term, and covers all of its bottles", () => {
    const lines = fruity(
      { id: "a", bottleKey: "one", location: "Bar", status: "Closed", age: 10, ...orange },
      { id: "b", bottleKey: "one", location: "Office", status: "Open", age: 12 },
      { id: "c", bottleKey: "two", wheelDescriptors: ["iodine"] },
    );
    expect(lines).toHaveLength(1);
    expect(lines[0]).toMatchObject({ bottleKey: "one", ageLabel: "mixed", open: true, locations: ["Office", "Bar"] });
  });

  it("names each location once, and leaves out a missing one", () => {
    expect(
      fruity({ id: "a", bottleKey: "one", location: "Bar", ...orange }, { id: "b", bottleKey: "one", location: "Bar" }, { id: "c", bottleKey: "one", location: " " })[0].locations,
    ).toEqual(["Bar"]);
  });

  it("puts open expressions first, then goes by Producer and name", () => {
    const lines = fruity(
      { id: "a", distillery: "Ardbeg", bottling: "Uigeadail", status: "Closed", ...orange },
      { id: "b", distillery: "Talisker", bottling: "10", status: "Open", ...orange },
      { id: "c", distillery: "Ardbeg", bottling: "10", status: "Closed", ...orange },
      { id: "d", distillery: "Oban", bottling: "14", status: "Open", ...orange },
    );
    expect(lines.map(({ distillery, bottling }) => `${distillery} ${bottling}`)).toEqual(["Oban 14", "Talisker 10", "Ardbeg 10", "Ardbeg Uigeadail"]);
  });
});
