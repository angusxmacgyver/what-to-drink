import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { declared, role } from "./contrast";

const design = readFileSync("DESIGN.md", "utf8");
/** A row of a color table in DESIGN.md, as its dark and light values. */
const approved = (name: string) => {
  const row = design.split("\n").find((line) => line.startsWith(`| ${name} |`));
  const [dark, light] = [...(row ?? "").matchAll(/`(#[0-9a-f]{6})`/g)].map((match) => match[1]);
  return { dark, light };
};
const inStyles = (name: string) => ({ dark: role("dark", name), light: role("light", name) });

describe("the color roles, against DESIGN.md", () => {
  it.each([
    ["Page", "--page"],
    ["Raised", "--raised"],
    ["Hover", "--hover"],
    ["Row hover", "--row-hover"],
    ["Text", "--text"],
    ["Muted text", "--text-muted"],
    ["Quiet text: placeholders, disabled", "--text-quiet"],
    ["Identity, labels and the brand", "--identity"],
    ["Hairlines", "--hairline"],
    ["Control edges", "--control-edge"],
    ["Distillery banner", "--banner"],
    ["Distillery name", "--banner-name"],
    ["Banner counts", "--banner-count"],
    ["Main button", "--action"],
    ["Main button, hover", "--action-hover"],
    ["Text on it", "--on-action"],
    ["Selected", "--selected"],
    ["Text on Selected", "--on-selected"],
    ["Danger edge", "--danger-edge"],
    ["Danger text", "--danger-text"],
    ["Focus ring", "--focus"],
  ])("%s", (name, token) => {
    expect(inStyles(token)).toEqual(approved(name));
  });

  it.each(["Yellow", "Orange", "Violet", "Green", "Blue", "Grey", "Brown", "Red"])("%s Families", (name) => {
    expect(inStyles(`--wheel-${name.toLowerCase()}`)).toEqual(approved(name));
  });
});

describe("a selected chip with no color, against DESIGN.md", () => {
  it("has its own border and fill in each theme", () => {
    expect(inStyles("--chip-on-plain-edge")).toEqual({ dark: "#8a6a2c", light: "#0b4a2f" });
    expect(inStyles("--chip-on-plain")).toEqual({ dark: "#f2f1ee", light: "#bfd8c8" });
  });
});

describe("the scales", () => {
  it.each([
    ["--type", ["14px", "16px", "18px", "24px", "32px", "52px"]],
    ["--space", ["4px", "8px", "12px", "16px", "24px", "32px"]],
  ])("%s has DESIGN.md's six steps", (scale, steps) => {
    for (const step of steps) expect(role("dark", `${scale}-${parseInt(step)}`)).toBe(step);
  });

  it("has a corner for controls and cards, and a smaller one for tags", () => {
    expect(role("dark", "--corner")).toBe("4px");
    expect(role("dark", "--corner-tag")).toBe("2px");
  });
});

describe("Profile colors", () => {
  // The values the app had before the reskin (#125). They are the same in both themes.
  it.each([
    ["young-spritely", "#c58bc1"],
    ["sweet-fruity-mellow", "#a65eac"],
    ["spicy-sweet", "#743b88"],
    ["spicy-dry", "#f7aa55"],
    ["deep-rich-dried-fruits", "#ec7d2e"],
    ["old-dignified", "#bd3c40"],
    ["light-delicate", "#75c6d3"],
    ["juicy-oak-vanilla", "#58a8ce"],
    ["oily-coastal", "#2876a1"],
    ["lightly-peated", "#acd48c"],
    ["peated", "#70b74b"],
    ["heavily-peated", "#2c7b3c"],
    ["fragrant-floral", "#ed788b"],
    ["toasted-oak-vanilla", "#f5a139"],
    ["sweet-zesty", "#f26a0e"],
    ["dried-fruits-spices", "#df1018"],
    ["ripe-fruits-honey", "#98217f"],
    ["coastal-maritime", "#0e7498"],
    ["bold-peaty", "#078648"],
    ["smoky-fruity", "#78bb43"],
  ])("%s is as it was", (profile, color) => {
    expect(declared(`.smws-theme-${profile}`, "--family-color")).toBe(color);
  });
});
