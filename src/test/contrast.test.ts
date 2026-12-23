import { describe, expect, it } from "vitest";
import { appStyles } from "./styles";
import { contrast, declared, THEMES, type Theme } from "./contrast";

const TEXT = 4.5;
const EDGE = 3;

const family = (color: string) => `var(--wheel-${color})`;
const FAMILIES = ["yellow", "orange", "violet", "green", "blue", "grey", "brown", "red"].map(family);
const PROFILES = [...appStyles().matchAll(/\.(smws-theme-(?!other)[\w-]+) \{/g)].map((match) => match[1]);
/** A tint as DESIGN.md writes it: this much of a color, over the surface behind it. */
const tint = (color: string, percent: number) => `color-mix(in srgb, ${color} ${percent}%, transparent)`;

type Pairing = [what: string, color: string, surfaces: string[], local?: Record<string, string>];

/** Names every pairing under the ratio, so a failure lists them all with their numbers. */
function tooFaint(theme: Theme, least: number, pairings: Pairing[]): string[] {
  return pairings
    .map(([what, color, surfaces, local]) => ({ what, ratio: contrast(theme, color, surfaces, local) }))
    .filter(({ ratio }) => ratio < least)
    .map(({ what, ratio }) => `${what}: ${ratio.toFixed(2)}`);
}

const on = (color: string, ...surfaces: string[]): Pairing[] =>
  surfaces.map((surface) => [`${color} on ${surface}`, `var(${color})`, [`var(${surface})`]]);

describe("the contrast calculation", () => {
  it("agrees with known WCAG ratios, and shows what is behind a tint", () => {
    expect(contrast("dark", "#000", ["#fff"])).toBeCloseTo(21, 5);
    expect(contrast("dark", "#767676", ["#ffffff"])).toBeCloseTo(4.54, 2);
    expect(contrast("dark", "#fff", [tint("#000", 50), "#fff"])).toBeCloseTo(3.98, 1);
    expect(contrast("dark", "#fff", ["color-mix(in srgb, #000 50%, #fff)"])).toBeCloseTo(3.98, 1);
  });
});

describe.each(THEMES)("contrast in %s, for the roles in DESIGN.md", (theme) => {
  it("text is at least 4.5:1", () => {
    expect(
      tooFaint(theme, TEXT, [
        ...on("--text", "--page", "--raised", "--hover", "--row-hover"),
        ...on("--text-muted", "--page", "--raised", "--hover", "--row-hover"),
        ...on("--text-quiet", "--page", "--raised"),
        ...on("--identity", "--page", "--raised", "--hover", "--row-hover"),
        ...on("--danger-text", "--page", "--raised"),
        ...on("--banner-name", "--banner"),
        ...on("--banner-count", "--banner"),
        ...on("--on-action", "--action", "--action-hover"),
        ...on("--on-selected", "--selected"),
      ]),
    ).toEqual([]);
  });

  it("control edges and fills are at least 3:1", () => {
    expect(
      tooFaint(theme, EDGE, [
        ...on("--control-edge", "--page", "--raised"),
        ...on("--identity", "--page", "--raised"),
        ...on("--action", "--page", "--raised"),
        ...on("--action-hover", "--page", "--raised"),
        ...on("--selected", "--page", "--raised"),
        ...on("--danger-edge", "--page", "--raised"),
        ...on("--focus", "--page", "--raised"),
      ]),
    ).toEqual([]);
  });

  it("Family colors are readable as lettering, and visible as edges, on every surface they sit on", () => {
    const pairings = FAMILIES.flatMap((color) => ["--page", "--raised"].map((under): Pairing => [`${color} on ${under}`, color, [`var(${under})`]]));
    expect(tooFaint(theme, TEXT, pairings)).toEqual([]);
  });

  // The rules for these arrive with #126 and #127. Until then the shares are DESIGN.md's, over the real colors.
  it("Characteristics are readable on their Family's tints", () => {
    const pairings = FAMILIES.flatMap((color) =>
      [26, 11, 13].flatMap((share) =>
        ["--page", "--raised", "--row-hover"].map((under): Pairing => [`text on ${share}% ${color} over ${under}`, "var(--text)", [tint(color, share), `var(${under})`]]),
      ),
    );
    expect(tooFaint(theme, TEXT, pairings)).toEqual([]);
  });

  it("Family names are readable on lit and unlit Wheel bands", () => {
    const lettering = theme === "dark" ? "#111814" : "#ffffff";
    const pairings = FAMILIES.flatMap((color): Pairing[] => [
      [`name on lit ${color}`, lettering, [color]],
      ...["--page", "--raised"].map((under): Pairing => [`name on unlit ${color} over ${under}`, "var(--text)", [tint(color, 26), `var(${under})`]]),
    ]);
    expect(tooFaint(theme, TEXT, pairings)).toEqual([]);
  });

  it("selected chips with no color are readable and edged", () => {
    const [edge, fill] = theme === "dark" ? ["#8a6a2c", "#f2f1ee"] : ["#0b4a2f", "#bfd8c8"];
    expect(contrast(theme, "var(--chip-on-text)", [fill])).toBeGreaterThanOrEqual(TEXT);
    expect(contrast(theme, edge, [fill])).toBeGreaterThanOrEqual(EDGE);
  });
});

/** A selected chip's fill: 35% of its color, mixed into the chip role. */
const chipFill = (color: string) => `color-mix(in srgb, ${color} 35%, var(--chip-on))`;

describe.each(THEMES)("selected chips with a color, in %s", (theme) => {
  const profiles = PROFILES.map((profile) => ({ profile, color: declared(`.${profile}`, "--family-color") }));

  it("are readable", () => {
    const pairings = [...FAMILIES, ...profiles.map(({ color }) => color)].map((color): Pairing => [color, "var(--chip-on-text)", [chipFill(color)]]);
    expect(pairings).toHaveLength(28);
    expect(tooFaint(theme, TEXT, pairings)).toEqual([]);
  });

  it("stand out from the drawer: by their fill in dark, and by the Control edge line outside it in light", () => {
    const line = (color: string) => (theme === "dark" ? chipFill(color) : "var(--control-edge)");
    const pairings = [...FAMILIES, ...profiles.map(({ color }) => color)].flatMap((color) => ["--page", "--raised"].map((under): Pairing => [`${color} on ${under}`, line(color), [`var(${under})`]]));
    expect(tooFaint(theme, EDGE, pairings)).toEqual([]);
  });
});

describe("the one accepted exception", () => {
  it("is the light Profile chips' on-border: 14 of 20 are under 3:1 against their own fill, and no Family's is", () => {
    const profiles = PROFILES.map((profile): Pairing => [profile, declared(`.${profile}`, "--family-color"), [chipFill(declared(`.${profile}`, "--family-color"))]]);
    expect(profiles).toHaveLength(20);
    expect(tooFaint("light", EDGE, profiles)).toHaveLength(14);
    expect(tooFaint("light", EDGE, FAMILIES.map((color): Pairing => [color, color, [chipFill(color)]]))).toEqual([]);
  });
});

/** A pairing read from the rules themselves: a selector's color or border, over fills other rules set. */
const from = (theme: Theme, selector: string, property: string, ...surfaces: string[]): Pairing => [`${selector} ${property} in ${theme}`, declared(selector, property), surfaces];
const fill = (selector: string) => declared(selector, "background");

describe.each(THEMES)("contrast in %s, for the rules the app has now", (theme) => {
  it("text is at least 4.5:1", () => {
    const labels = [".eyebrow", ".section-label", ".detail-label", ".field dt", ".note-card h3", ".list-head", ".your-dram", ".card-where", ".constraint-flag", ".chipset-label", ".chipset-clear", ".textish", ".stat span", ".lock-error", "a"];
    const filled = ["nav button.on", ".roll", ".chip.on", ".chip.wheel-neutral.on", ".filters-pill.active", ".filters-badge", ".filters-pill.active .filters-badge", ".stock", '.view-toggle button[aria-pressed="true"]', ".stack-bar .seg.open", ".stack-bar .seg.closed"];
    expect(
      tooFaint(theme, TEXT, [
        ...labels.flatMap((selector) => ["var(--page)", "var(--raised)"].map((under) => from(theme, selector, "color", under))),
        ...filled.map((selector) => from(theme, selector, "color", fill(selector), "var(--page)")),
        ["the main button, hovered", declared(".roll", "color"), [fill(".roll:not(:disabled):hover")]],
        from(theme, ".chip.quiet:not(.on)", "color", fill(".chip.quiet:not(.on)")),
        from(theme, ".recovery > button", "color", fill(".recovery > button")),
        from(theme, "::placeholder", "color", "var(--raised)"),
        ...[...FAMILIES, ...PROFILES.map((profile) => declared(`.${profile}`, "--family-color"))].flatMap((color): Pairing[] => {
          const local = { "--family-color": color };
          return ['.chip[class*="wheel-"]:not(.wheel-neutral)', '.chip[class*="smws-theme-"]'].flatMap((chip): Pairing[] => [
            [`off ${chip} in ${color}`, declared(".chip", "color"), [fill(chip)], local],
            [`selected ${chip} in ${color}`, declared(`${chip}.on`, "color"), [fill(`${chip}.on`)], local],
          ]);
        }),
      ]),
    ).toEqual([]);
  });

  it("control edges and chart fills are at least 3:1", () => {
    const controls = ["nav button", ".chip", ".theme-toggle", ".drawer-close", ".back-to-top", ".view-toggle", ".filters-pill", ".filters select", ".owner-form input", ".library-card", ".hist-brush", ".hist-grip", ".danger"];
    const fills = [".roll", ".hist-bar", ".hist-bar.on", ".bar-track .bar-fill", ".swatch.peaty", ".swatch.not-peaty"];
    expect(
      tooFaint(theme, EDGE, [
        ...controls.flatMap((selector) => ["var(--page)", "var(--raised)"].map((under) => from(theme, selector, selector === ".danger" ? "border-color" : "border", under))),
        ...fills.map((selector) => from(theme, selector, "background", "var(--raised)")),
        from(theme, ".filters-pill:focus-visible", "outline", "var(--page)"),
        from(theme, ".hist-handle:focus-visible .hist-grip", "outline", "var(--raised)"),
      ]),
    ).toEqual([]);
  });
});
