import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { applied } from "../test/cascade";
import { contrast, THEMES } from "../test/contrast";
import { visitBottle } from "../test/visitCatalog";
import type { WheelFamily } from "../types";
import { WheelPicture } from "./WheelPicture";

const COLORS = ["Yellow", "Orange", "Violet", "Green", "Blue", "Grey", "Brown", "Red"];
const wheel: WheelFamily[] = COLORS.map((color) => ({ name: color, color, subgroups: [{ name: `${color} notes`, descriptors: [] }] }));
const WIDTH = 1280;

/** Each Family's lettering, and the shape painted last beneath it: its band. */
function families(lit: string[]) {
  render(<WheelPicture wheel={wheel} bottle={visitBottle({ id: "b", distillery: "Ardbeg", bottling: "10", wheelFamilies: lit })} size="large" />);
  return COLORS.map((color) => {
    const lettering = screen.getByText(color).closest("text")!;
    const band = [...lettering.parentElement!.querySelectorAll("path")].filter((path) => applied(path, "fill", WIDTH) !== "none").at(-1)!;
    return {
      color,
      lettering: applied(lettering, "fill", WIDTH)!,
      band: applied(band, "fill", WIDTH)!,
      strength: Number(applied(band, "opacity", WIDTH) ?? 1),
      local: { "--family-color": applied(band, "--family-color", WIDTH)! },
    };
  });
}

afterEach(cleanup);

describe("the Wheel picture's bands", () => {
  it("are solid for a Family the bottle carries, and at 26% for one it lacks", () => {
    const strengths = families(["Yellow", "Red"]).map(({ color, strength }) => [color, strength]);
    expect(strengths).toEqual(COLORS.map((color) => [color, color === "Yellow" || color === "Red" ? 1 : 0.26]));
  });

  describe.each(THEMES)("in %s", (theme) => {
    it.each([
      ["lit", COLORS],
      ["unlit", []],
    ])("carry readable Family names when %s", (_, lit) => {
      const faint = families(lit).flatMap(({ color, lettering, band, strength, local }) =>
        ["var(--page)", "var(--raised)"]
          .map((surface) => ({
            what: `${color} over ${surface}`,
            ratio: contrast(theme, lettering, [`color-mix(in srgb, ${band} ${strength * 100}%, transparent)`, surface], local),
          }))
          .filter(({ ratio }) => ratio < 4.5),
      );
      expect(faint).toEqual([]);
    });
  });
});
