import { readFileSync, readdirSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { appStyles } from "./styles";

/**
 * The stylesheet's declarations, with the selector they sit under, inside media and container queries too.
 * Not `rulesOf` from ./contrast: it drops width queries unless given a width, and splits grouped selectors.
 */
type Declaration = { selector: string; property: string; value: string };

function declarationsOf(css: string): Declaration[] {
  const found: Declaration[] = [];
  let depth = 0;
  let from = 0;
  let selector = "";
  for (let i = 0; i < css.length; i++) {
    if (css[i] === "{" && depth++ === 0) {
      selector = css.slice(from, i).trim().replace(/\s+/g, " ");
      from = i + 1;
    } else if (css[i] === "}" && --depth === 0) {
      const body = css.slice(from, i);
      if (selector.startsWith("@")) found.push(...declarationsOf(body));
      else
        for (const line of body.split(";")) {
          const colon = line.indexOf(":");
          if (colon > 0) found.push({ selector, property: line.slice(0, colon).trim(), value: line.slice(colon + 1).trim() });
        }
      from = i + 1;
    }
  }
  return found;
}

const declarations = declarationsOf(appStyles().replace(/\/\*[\s\S]*?\*\//g, ""));
const where = ({ selector, property, value }: Declaration) => `${selector} { ${property}: ${value} }`;

/** Lettering drawn inside a picture, sized in the picture's own units. DESIGN.md puts it outside the scale. */
const LETTERING = new Set([
  ".wheel-picture-label", // the Wheel's Family names
  ".donut-value", // the Peat donut's number
  ".donut-caption", // and the word under it
  ".radar-label", // the Flavor radar's axis names
]);

/** Last Poured where the label size does not fit. DESIGN.md: the words shrink until they fit, outside the scale. */
const FITS_THE_SASH = "min(var(--type-14), calc(100cqh / 7))";
const FITS_THE_CORNER = "min(var(--type-14), calc(100cqw / 8))";

const TYPE = /^var\(--type-(14|16|18|24|32|52)\)$/;
const FONT_KEYWORDS = /^(normal|italic|oblique|small-caps|bold|bolder|lighter|\d{3})$/;

/** The size a font-size or font declaration sets, or nothing when it only inherits. */
function sizeOf({ property, value }: Declaration): string | undefined {
  if (property === "font-size") return value;
  if (value === "inherit") return undefined;
  return value.split(/\s+/).find((token) => !FONT_KEYWORDS.test(token))?.split("/")[0];
}

describe("the type scale", () => {
  const sized = declarations.filter(({ property }) => property === "font-size" || property === "font");

  it("finds the sizes it checks", () => {
    // Well under today's count, so a parser that finds nothing can't pass the checks below.
    expect(sized.length).toBeGreaterThan(40);
  });

  it("sets every size in the stylesheets from the six steps, apart from lettering in a picture", () => {
    const off = sized.filter((one) => !LETTERING.has(one.selector)).filter((one) => {
      if (one.selector === ".last-poured-words" && one.value === FITS_THE_SASH) return false;
      if (one.selector === ".phone-tile .last-poured-corner .last-poured-words" && one.value === FITS_THE_CORNER) return false;
      const size = sizeOf(one);
      return size !== undefined && !TYPE.test(size);
    });
    expect(off.map(where)).toEqual([]);
  });

  it("names lettering that the stylesheets still have", () => {
    for (const selector of LETTERING) expect(sized.some((one) => one.selector === selector)).toBe(true);
  });

  it("still shrinks the Last Poured words to the sash", () => {
    expect(sized.some((one) => one.selector === ".last-poured-words" && one.value === FITS_THE_SASH)).toBe(true);
  });

  it("still shrinks the Phone tile's Last Poured words to the sash", () => {
    expect(
      sized.some((one) => one.selector === ".phone-tile .last-poured-corner .last-poured-words" && one.value === FITS_THE_CORNER),
    ).toBe(true);
  });

  /** The Cellar wheel sizes each name by its wedge. */
  const PICTURES = ["CellarWheel.tsx"];

  it("sets every inline size in the components from the six steps, apart from lettering in a picture", () => {
    const components = readdirSync("src/components").filter((file) => file.endsWith(".tsx") && !file.endsWith(".test.tsx"));
    const off = components
      .filter((file) => !PICTURES.includes(file))
      .flatMap((file) =>
        [...readFileSync(`src/components/${file}`, "utf8").matchAll(/(fontSize|font-size)\s*[:=]\s*(\{[^}]*\}|"[^"]*"|'[^']*'|`[^`]*`)/g)]
          .map(([, , value]) => value.replace(/^[{"'`]|[}"'`]$/g, "").trim().replace(/^["'`]|["'`]$/g, ""))
          .filter((value) => !TYPE.test(value))
          .map((value) => `${file} ${value}`),
      );
    expect(off).toEqual([]);
    for (const file of PICTURES) expect(readFileSync(`src/components/${file}`, "utf8")).toMatch(/fontSize/);
  });
});

/**
 * Space that DESIGN.md or the build leaves off the scale, by the selector that holds it.
 * Each names the one property it may set, and why.
 */
const OFF_SCALE: { selector: string; property: string; why: string }[] = [
  // Padding inside chips and tags stays as the prototype has it.
  { selector: ".chip", property: "padding", why: "inside a chip" },
  {
    selector: '.chip:is([class*="wheel-"], [class*="smws-theme-"]):not(.wheel-neutral, .smws-theme-other)',
    property: "padding-left",
    why: "inside a chip, past its Family color",
  },
  { selector: ".flavor-cluster-label", property: "padding", why: "inside a Characteristics tag" },
  { selector: ".flavor-cluster-label:last-child", property: "padding-right", why: "inside a Characteristics tag" },
  { selector: ".flavor-descriptors", property: "padding", why: "inside a Characteristics tag" },
  // Chart bars sit tight.
  { selector: ".hist-bars", property: "gap", why: "the drawer's Age and ABV bars, 2px apart" },
  { selector: ".stack-bar", property: "gap", why: "the segments of an Analytics stacked bar, 3px apart" },
  // An offset that cancels a border, or makes room for the focus ring.
  { selector: ".view-toggle button", property: "margin-block", why: "over the switch's border" },
  { selector: ".drawer .applied-chips", property: "margin", why: "reaches out by the focus ring" },
  { selector: ".drawer .applied-chips", property: "padding", why: "and pads back by the same" },
  { selector: ".drawer-body", property: "margin", why: "reaches out by the focus ring" },
  { selector: ".drawer-body", property: "padding", why: "and pads back by the same" },
  // A touch target trimmed to one line's height, so showing it moves nothing.
  { selector: ".chipset-clear", property: "margin-block", why: "a 44px target in a 24px line" },
  // Room, not a gap: the page's end, and the Library bar over the List.
  { selector: ".app", property: "padding-bottom", why: "room at the end of the page" },
  { selector: ".library-panel .distillery-groups", property: "padding-bottom", why: "room for the Library bar" },
  { selector: ".library-search input", property: "padding-right", why: "room for the clear button" },
  // The width of a row's Wheel, so an opened row's name and Detail hold still.
  { selector: ".row.with-wheel.open > .row-main", property: "padding-left", why: "the Wheel's room" },
  { selector: ".library-panel .row:not(.phone-row) > .detail", property: "padding-left", why: "the Wheel's room" },
];

const SPACE = /^var\(--space-(4|8|12|16|24|32)\)$/;
const SPACE_PROPERTY = /^(gap|row-gap|column-gap|(padding|margin)(-(top|right|bottom|left|block|inline)(-(start|end))?)?)$/;

/** Splits a value on its spaces, leaving anything inside brackets whole. */
function terms(value: string): string[] {
  const parts = [""];
  let depth = 0;
  for (const char of value) {
    if (char === "(") depth++;
    if (char === ")") depth--;
    if (/\s/.test(char) && depth === 0) parts.push("");
    else parts[parts.length - 1] += char;
  }
  return parts.filter(Boolean);
}

/** Whether a term is 0, auto, a step, or a calc built only from steps and plain numbers. */
function onScale(term: string): boolean {
  if (term === "0" || term === "auto" || SPACE.test(term)) return true;
  const calc = term.match(/^calc\((.*)\)$/)?.[1];
  return calc !== undefined && calc.replace(/var\(--space-(4|8|12|16|24|32)\)/g, "").replace(/[\d.\s*+/()-]/g, "") === "";
}

describe("the spacing scale", () => {
  const spaced = declarations.filter(({ property }) => SPACE_PROPERTY.test(property));
  const allowed = (one: Declaration) => OFF_SCALE.some(({ selector, property }) => selector === one.selector && property === one.property);

  it("finds the space it checks", () => {
    // Well under today's count, so a parser that finds nothing can't pass the checks below.
    expect(spaced.length).toBeGreaterThan(100);
  });

  it("spaces everything from the six steps, apart from the named exceptions", () => {
    const off = spaced.filter((one) => !allowed(one)).filter((one) => !terms(one.value.replace(/\s*!important$/, "")).every(onScale));
    expect(off.map(where)).toEqual([]);
  });

  it.each(OFF_SCALE)("$selector still sets its $property: $why", ({ selector, property }) => {
    expect(spaced.some((one) => one.selector === selector && one.property === property)).toBe(true);
  });
});
