import { describe, expect, it } from "vitest";
import type { WheelFamily } from "../types";
import { cellarWheel } from "./cellarWheel";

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
    expect(families[0].subgroups[0].descriptors).toEqual([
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
