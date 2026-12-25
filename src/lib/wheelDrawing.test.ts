import { describe, expect, it } from "vitest";
import { contrast, role, THEMES } from "../test/contrast";
import { cellarWheel } from "./cellarWheel";
import { nameColor, setAgainstCellar, wedges, WHEEL_COLORS } from "./wheelDrawing";

const carrying = (...wheelDescriptors: string[]) => ({ wheelFamilies: [], wheelSubgroups: [], wheelDescriptors });

describe("wedges", () => {
  const wheel = [
    { name: "Peaty", color: "Green", subgroups: [{ name: "Medicinal", descriptors: ["iodine", "TCP"] }] },
    {
      name: "Fruity",
      color: "Orange",
      subgroups: [
        { name: "Citric", descriptors: ["orange", "lemon", "lime"] },
        { name: "Solvent", descriptors: ["soda"] },
      ],
    },
  ];
  const all = carrying("orange", "lemon", "lime", "iodine");
  const drawn = wedges(cellarWheel(wheel, [all, all, all]).families);
  const spans = Object.fromEntries(drawn.map(({ name, start, end }) => [name, [start, end]]));

  it("gives every drawn Descriptor one width, and a Subgroup with none the same width with nothing outside it", () => {
    // Five equal widths of 72 degrees: orange, lemon, lime, Solvent and iodine.
    expect(spans).toEqual({
      Fruity: [0, 288],
      Citric: [0, 216],
      orange: [0, 72],
      lemon: [72, 144],
      lime: [144, 216],
      Solvent: [216, 288],
      Peaty: [288, 360],
      Medicinal: [288, 360],
      iodine: [288, 360],
    });
  });

  it("gives a Phone every Subgroup at one width, and no Descriptors", () => {
    const phone = wedges(cellarWheel(wheel, [all, all, all]).families, true);
    expect(phone.map(({ name, start, end }) => [name, start, end])).toEqual([
      ["Fruity", 0, 240],
      ["Citric", 0, 120],
      ["Solvent", 120, 240],
      ["Peaty", 240, 360],
      ["Medicinal", 240, 360],
    ]);
  });

  it("draws a Family some bottle carries in full color, and reaches it at a Share of 65% for a Subgroup and 45% for a Descriptor", () => {
    const part = (share: number) => ({ count: 1, share, carriers: [] });
    const strengths = (family: number, subgroup: number, descriptor: number) =>
      wedges([
        { name: "F", color: "Red", ...part(family), subgroups: [{ name: "S", ...part(subgroup), descriptors: [{ name: "D", ...part(descriptor) }] }] },
      ]).map(({ strength }) => strength);
    expect(strengths(0, 0, 0)).toEqual([0, 0, 0]);
    expect(strengths(0.01, 0.325, 0.225)).toEqual([1, 0.5, 0.5]);
    expect(strengths(1, 0.65, 0.45)).toEqual([1, 1, 1]);
    expect(strengths(1, 1, 1)).toEqual([1, 1, 1]);
  });
});

describe("setAgainstCellar", () => {
  /** One Family, Subgroup and Descriptor, all at one Share. */
  const at = (share: number) => {
    const part = { count: 1, share, carriers: [] };
    return wedges([{ name: "F", color: "Red", ...part, subgroups: [{ name: "S", ...part, descriptors: [{ name: "D", ...part }] }] }]);
  };
  const strengths = (own: number, cellar: number) => setAgainstCellar(at(own), at(cellar), { vsCellar: true, openOnly: false }).map(({ strength }) => strength);

  it("fills every ring by its gap above the cellar, from blank to full color at 40 points", () => {
    expect(strengths(0.25, 0.5)).toEqual([0, 0, 0]);
    expect(strengths(0.5, 0.5)).toEqual([0, 0, 0]);
    for (const strength of strengths(0.7, 0.5)) expect(strength).toBeCloseTo(0.5);
    for (const strength of strengths(0.9, 0.5)) expect(strength).toBeCloseTo(1);
    expect(strengths(1, 0.25)).toEqual([1, 1, 1]);
  });

  it("works from exact Shares, not the rounded ones", () => {
    for (const strength of strengths(0.584, 0.576)) expect(strength).toBeCloseTo(0.02);
  });

  it("leaves the colors alone in Share, and gives the cellar's Share either way", () => {
    const own = at(0.95);
    const inShare = setAgainstCellar(own, at(0.58), { vsCellar: false, openOnly: false });
    expect(inShare.map(({ strength }) => strength)).toEqual(own.map(({ strength }) => strength));
    expect(inShare.map(({ cellarText }) => cellarText)).toEqual(Array(3).fill("Cellar: 58%"));
    expect(setAgainstCellar(own, at(0.6), { vsCellar: true, openOnly: true })[0].cellarText).toBe("Open bottles in the cellar: 60%");
  });
});

describe.each(THEMES)("nameColor in %s", (theme) => {
  const colors = Object.keys(WHEEL_COLORS[theme].wedge);

  it("works from the stylesheet's own colors", () => {
    expect(WHEEL_COLORS[theme].page).toBe(role(theme, "--page"));
    for (const name of colors) expect(WHEEL_COLORS[theme].wedge[name]).toBe(role(theme, name === "wheel-neutral" ? "--text-muted" : `--${name}`));
  });

  it("is black or white, and readable at every strength of every Family's color", () => {
    const faint = colors.flatMap((name) =>
      Array.from({ length: 1001 }, (_, i) => i / 1000).filter((strength) => {
        const fill = `color-mix(in srgb, ${WHEEL_COLORS[theme].wedge[name]} ${strength * 100}%, var(--page))`;
        return contrast(theme, nameColor(theme, name, strength), [fill]) < 4.5;
      }),
    );
    expect(colors).toHaveLength(9);
    expect(faint).toEqual([]);
  });
});
