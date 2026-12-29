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
        ...on("--on-identity", "--identity"),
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
});

/** A pairing read from the rules themselves: a selector's color or border, over fills other rules set. */
const from = (theme: Theme, selector: string, property: string, ...surfaces: string[]): Pairing => [`${selector} ${property} in ${theme}`, declared(selector, property), surfaces];
const fill = (selector: string) => declared(selector, "background");

describe.each(THEMES)("contrast in %s, for the rules the app has now", (theme) => {
  it("text is at least 4.5:1", () => {
    const labels = [".eyebrow", ".section-label", ".detail-label", ".field dt", ".note-card h3", ".list-head", ".your-dram", ".card-where", ".constraint-flag", ".chipset-label", ".textish", ".stat span", ".owner-error", "a"];
    const filled = [".roll", ".filters-badge", ".stock", '.view-toggle button[aria-pressed="true"]'];
    expect(
      tooFaint(theme, TEXT, [
        ...labels.flatMap((selector) => ["var(--page)", "var(--raised)"].map((under) => from(theme, selector, "color", under))),
        ...filled.map((selector) => from(theme, selector, "color", fill(selector), "var(--page)")),
        from(theme, ".last-poured", "color", fill(".last-poured")),
        ["the main button, hovered", declared(".roll", "color"), [fill(".roll:not(:disabled):hover")]],
        from(theme, "::placeholder", "color", "var(--raised)"),
      ]),
    ).toEqual([]);
  });

  it("control edges and chart fills are at least 3:1", () => {
    const controls = [".view-toggle", ".bordered", ".library-card", ".hist-brush", ".hist-grip"];
    const fills = [".roll", ".hist-bar", ".hist-bar.on", ".bar-fill", ".swatch.peaty", ".swatch.not-peaty", ".swatch.untagged", ".seg.open", ".seg.closed"];
    expect(
      tooFaint(theme, EDGE, [
        ...controls.flatMap((selector) => ["var(--page)", "var(--raised)"].map((under) => from(theme, selector, "border", under))),
        ...fills.map((selector) => from(theme, selector, "background", "var(--raised)")),
        from(theme, ".hist-handle:focus-visible .hist-grip", "outline", "var(--raised)"),
      ]),
    ).toEqual([]);
  });
});

/** Chips as the stylesheet draws them: any chip, one with a color, and one whose count is zero. */
const CHIP = ".chip";
const COLORED = '.chip:is([class*="wheel-"], [class*="smws-theme-"]):not(.wheel-neutral, .smws-theme-other)';
const ZERO = ".chip.quiet:not(.on)";
const CHIP_COLORS = [
  ...FAMILIES.map((color) => ({ name: color, color })),
  ...PROFILES.map((profile) => ({ name: profile, color: declared(`.${profile}`, "--family-color") })),
];
/** Everything about a selected chip that a rule sets, with the chip's own color filled in. */
const selected = (color?: string): Record<"fill" | "edge" | "text", string> & { local: Record<string, string> } => {
  const own = color ? `${COLORED}.on` : `${CHIP}.on`;
  return { fill: fill(own), edge: declared(own, "--chip-ring"), text: declared(`${CHIP}.on`, "color"), local: color ? { "--family-color": color } : {} };
};

describe.each(THEMES)("the shared controls, in %s", (theme) => {
  const SURFACES = ["var(--page)", "var(--raised)"];

  it("buttons, navigation and inputs are readable, also when hovered or disabled", () => {
    expect(
      tooFaint(theme, TEXT, [
        ...["nav button", ".brand", ".bordered", ".danger", ".textish", ".textish:not(:disabled):hover", "button:disabled"].flatMap((selector) => SURFACES.map((under) => from(theme, selector, "color", under))),
        ...[".bordered", ".danger"].map((selector) => from(theme, selector, "color", fill(".bordered:not(:disabled):hover"))),
        from(theme, "select", "color", fill("select")),
      ]),
    ).toEqual([]);
  });

  it("every edge, and the mark on the current screen, is at least 3:1", () => {
    expect(
      tooFaint(theme, EDGE, [
        ...[".bordered", ".icon-button", "select", '[type="checkbox"]', CHIP].flatMap((selector) => SURFACES.map((under) => from(theme, selector, "border", under))),
        ...SURFACES.map((under) => from(theme, ".danger", "border-color", under)),
        ...SURFACES.map((under) => from(theme, '[type="checkbox"]:checked', "background", under)),
        from(theme, '[type="checkbox"]:checked::before', "background", fill('[type="checkbox"]:checked')),
        from(theme, "nav button.on", "text-decoration-color", "var(--page)"),
      ]),
    ).toEqual([]);
  });

  it("the focus ring is at least 3:1 on every surface", () => {
    expect(tooFaint(theme, EDGE, [...SURFACES, "var(--hover)", "var(--row-hover)"].map((under) => from(theme, ":focus-visible", "outline", under)))).toEqual([]);
  });

  it("chips that are off are readable, with a count or at zero, also when hovered", () => {
    const fills = [fill(CHIP), fill(`${CHIP}:not(.on):hover`)];
    expect(tooFaint(theme, TEXT, fills.flatMap((under) => [from(theme, CHIP, "color", under), from(theme, ZERO, "color", under)]))).toEqual([]);
  });

  it("selected chips are readable in every color, and with none", () => {
    const pairings = [{ name: "no color", color: undefined }, ...CHIP_COLORS].map(({ name, color }): Pairing => {
      const { fill, text, local } = selected(color);
      return [name, text, [fill], local];
    });
    expect(pairings).toHaveLength(29);
    expect(tooFaint(theme, TEXT, pairings)).toEqual([]);
  });

  it("selected chips stand out from the drawer: by their fill in dark, and by their outer line in light", () => {
    const pairings = [undefined, ...CHIP_COLORS.map(({ color }) => color)].flatMap((color) => {
      const { fill, edge, local } = selected(color);
      const outer = color ? declared(`[data-theme="light"] ${COLORED}.on`, "border-color") : edge;
      return SURFACES.map((under): Pairing => [`${color} on ${under}`, theme === "dark" ? fill : outer, [under], local]);
    });
    expect(tooFaint(theme, EDGE, pairings)).toEqual([]);
  });

  it("a selected chip with no color has a border at least 3:1 against its own fill", () => {
    const { fill, edge } = selected();
    expect(contrast(theme, edge, [fill])).toBeGreaterThanOrEqual(EDGE);
  });
});

// In dark a selected chip stands out by its pale fill, so its border is asked for nothing more.
describe("a selected chip's border against its own fill, in light", () => {
  const faint = (colors: typeof CHIP_COLORS) =>
    colors.filter(({ color }) => contrast("light", selected(color).edge, [selected(color).fill], { "--family-color": color }) < EDGE).map(({ name }) => name);

  it("is at least 3:1 in every Family's color", () => {
    expect(faint(CHIP_COLORS.filter(({ name }) => FAMILIES.includes(name)))).toEqual([]);
  });

  it("has one accepted exception, from DESIGN.md: 14 of the 20 Profiles, which the outer line carries", () => {
    expect(faint(CHIP_COLORS)).toHaveLength(14);
  });
});

describe.each(THEMES)("the filter drawer, in %s", (theme) => {
  const RAISED = "var(--raised)";
  it("labels, readings, hints and the most constraining flag are readable", () => {
    const onRaised = [".hist-head", ".hist-readout", ".hist-unit", ".hist-axis", ".constraint-flag"];
    const onPage = [".applied-title", ".applied-empty", ".chipset-label", ".chipset-hint", ".filters label"];
    expect(
      tooFaint(theme, TEXT, [
        ...onRaised.map((selector) => from(theme, selector, "color", RAISED)),
        from(theme, ".constraint-flag", "color", fill(".chip:not(.on):hover")),
        ...onPage.map((selector) => from(theme, selector, "color", "var(--page)")),
        from(theme, ".filters label", "color", RAISED),
      ]),
    ).toEqual([]);
  });

  it("the sliders' box, frame, bars, handles and the lines on them are at least 3:1", () => {
    expect(
      tooFaint(theme, EDGE, [
        from(theme, ".hist", "border", "var(--page)"),
        from(theme, ".hist-brush", "border", RAISED),
        from(theme, ".hist-grip", "border", RAISED),
        from(theme, ".hist-grip::before", "background", fill(".hist-grip")),
        from(theme, ".hist-bar.on", "background", fill(".hist-shade"), RAISED),
        from(theme, ".hist-bar", "background", RAISED),
        from(theme, "input:not([type=\"checkbox\"], [type=\"range\"], [type=\"file\"])", "border", RAISED),
      ]),
    ).toEqual([]);
  });
});
