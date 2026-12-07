import { describe, expect, it } from "vitest";
import {
  compareSmwsThemes,
  smwsThemeClass,
  splitBalancedRow,
  wheelColorClass,
} from "./colors";

describe("wheelColorClass", () => {
  it("maps each of the 8 Wheel Glossary color names to its own class, ignoring case and spaces", () => {
    const names = ["Yellow", "Orange", "Violet", "Green", "Blue", "Grey", "Brown", "Red"];
    expect(names.map(wheelColorClass)).toEqual([
      "wheel-yellow",
      "wheel-orange",
      "wheel-violet",
      "wheel-green",
      "wheel-blue",
      "wheel-grey",
      "wheel-brown",
      "wheel-red",
    ]);
    expect(wheelColorClass(" green ")).toBe("wheel-green");
  });

  it("shows a blank or unknown color name neutral", () => {
    expect(wheelColorClass("")).toBe("wheel-neutral");
    expect(wheelColorClass("Teal")).toBe("wheel-neutral");
    expect(wheelColorClass("Gray")).toBe("wheel-neutral");
  });
});

describe("smwsThemeClass", () => {
  it("keeps legacy and refined profile names on distinct palette classes", () => {
    expect(smwsThemeClass("Juicy, Oak & Vanilla")).toBe("smws-theme-juicy-oak-vanilla");
    expect(smwsThemeClass("Toasted Oak & Vanilla")).toBe("smws-theme-toasted-oak-vanilla");
    expect(smwsThemeClass("Heavily Peated")).toBe("smws-theme-heavily-peated");
    expect(smwsThemeClass("Bold & Peaty")).toBe("smws-theme-bold-peaty");
  });

  it("falls back to a neutral profile class", () => {
    expect(smwsThemeClass("House style")).toBe("smws-theme-other");
    expect(smwsThemeClass("")).toBe("smws-theme-other");
  });

  it("orders profiles from purple through green and keeps unknown names last", () => {
    const themes = ["Woodland", "Heavily Peated", "Young & Spritely", "Sweet & Zesty", "Oily & Coastal"];
    expect([...themes].sort(compareSmwsThemes)).toEqual([
      "Young & Spritely",
      "Sweet & Zesty",
      "Oily & Coastal",
      "Heavily Peated",
      "Woodland",
    ]);
  });
});

describe("splitBalancedRow", () => {
  it("keeps at least three items on the second row", () => {
    const [head, tail] = splitBalancedRow(["a", "b", "c", "d", "e", "f", "g", "h", "i", "j", "k"], 3);
    expect(head).toHaveLength(8);
    expect(tail).toEqual(["i", "j", "k"]);
  });

  it("stays on one row when a second row could not hold three", () => {
    expect(splitBalancedRow(["a", "b", "c", "d"], 3)).toEqual([["a", "b", "c", "d"], []]);
  });
});
