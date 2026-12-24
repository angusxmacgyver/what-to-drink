import { readFileSync, readdirSync } from "node:fs";
import { describe, expect, it } from "vitest";

/** Each stylesheet's declarations, with the selector they sit under, inside media and container queries too. */
type Declaration = { file: string; selector: string; property: string; value: string };

function declarationsOf(file: string, css: string): Declaration[] {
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
      if (selector.startsWith("@")) found.push(...declarationsOf(file, body));
      else
        for (const line of body.split(";")) {
          const colon = line.indexOf(":");
          if (colon > 0) found.push({ file, selector, property: line.slice(0, colon).trim(), value: line.slice(colon + 1).trim() });
        }
      from = i + 1;
    }
  }
  return found;
}

const sheets = readdirSync("src/styles").filter((file) => file.endsWith(".css"));
const declarations = sheets.flatMap((file) =>
  declarationsOf(file, readFileSync(`src/styles/${file}`, "utf8").replace(/\/\*[\s\S]*?\*\//g, "")),
);
const where = ({ file, selector, property, value }: Declaration) => `${file} ${selector} { ${property}: ${value} }`;

/** Lettering drawn inside a picture, sized in the picture's own units. DESIGN.md puts it outside the scale. */
const LETTERING = new Set([
  ".wheel-picture-label", // the Wheel's Family names
  ".donut-value", // the Peat donut's number
  ".donut-caption", // and the word under it
  ".radar-label", // the Flavor radar's axis names
]);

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
    expect(sized.length).toBeGreaterThan(40);
  });

  it("sets every size in the stylesheets from the six steps, apart from lettering in a picture", () => {
    const off = sized.filter((one) => !LETTERING.has(one.selector)).filter((one) => {
      const size = sizeOf(one);
      return size !== undefined && !TYPE.test(size);
    });
    expect(off.map(where)).toEqual([]);
  });

  it("names lettering that the stylesheets still have", () => {
    for (const selector of LETTERING) expect(sized.some((one) => one.selector === selector)).toBe(true);
  });

  /** The Palate cloud sizes each word by how often it appears. */
  const CLOUD = "PalateCloud.tsx";

  it("sets every inline size in the components from the six steps, apart from the Palate cloud", () => {
    const components = readdirSync("src/components").filter((file) => file.endsWith(".tsx") && !file.endsWith(".test.tsx"));
    const off = components
      .filter((file) => file !== CLOUD)
      .flatMap((file) =>
        [...readFileSync(`src/components/${file}`, "utf8").matchAll(/(fontSize|font-size)\s*[:=]\s*(\{[^}]*\}|"[^"]*"|'[^']*'|`[^`]*`)/g)]
          .map(([, , value]) => value.replace(/^[{"'`]|[}"'`]$/g, "").trim().replace(/^["'`]|["'`]$/g, ""))
          .filter((value) => !TYPE.test(value))
          .map((value) => `${file} ${value}`),
      );
    expect(off).toEqual([]);
    expect(readFileSync(`src/components/${CLOUD}`, "utf8")).toMatch(/fontSize/);
  });
});
