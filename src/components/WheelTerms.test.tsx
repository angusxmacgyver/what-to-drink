import { cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { applied, behind } from "../test/cascade";
import { contrast, THEMES } from "../test/contrast";
import { visitBottle } from "../test/visitCatalog";
import type { WheelFamily } from "../types";
import { WheelClusters } from "./WheelTerms";

const wheel: WheelFamily[] = [
  {
    name: "Fruity",
    color: "Orange",
    subgroups: [
      { name: "Citric", descriptors: ["orange", "lemon zest"] },
      { name: "Dried Fruit", descriptors: ["raisin"] },
    ],
  },
  { name: "Peaty", color: "Green", subgroups: [{ name: "Medicinal", descriptors: ["iodine"] }] },
];
const bottle = (wheelSubgroups: string[], wheelDescriptors: string[] = []) =>
  visitBottle({ id: "b", distillery: "Ardbeg", bottling: "10", wheelSubgroups, wheelDescriptors });

const IPAD = 1024;
const LAPTOP = 1240;
const subgroups = () => screen.getAllByRole("group");
/** The pieces drawn with their own colored edge, as the words inside each. */
const edged = (width: number) =>
  [...document.querySelectorAll("div, span")]
    .filter((element) => parseFloat(applied(element, "border-left", width) ?? "0") > 0)
    .map((element) => element.textContent);

afterEach(cleanup);

describe("Characteristics", () => {
  it("name each Subgroup for a screen reader, in wheel order with strays last, and list its Descriptors", () => {
    render(<WheelClusters wheel={wheel} bottles={[bottle(["Medicinal", "Citrus"], ["raisin", "lemon zest", "orange", "tar"])]} />);
    expect(subgroups().map((group) => group.getAttribute("aria-label"))).toEqual(["Citric", "Dried Fruit", "Medicinal", "Citrus", "Other"]);
    expect(within(screen.getByRole("group", { name: "Citric" })).getByText("lemon zest, orange")).toBeInTheDocument();
    expect(within(screen.getByRole("group", { name: "Other" })).getByText("tar")).toBeInTheDocument();
  });

  it("show only the name of a Subgroup with no Descriptors, with no divider after it", () => {
    render(<WheelClusters wheel={wheel} bottles={[bottle(["Dried Fruit"], ["iodine"])]} />);
    const divider = (name: string) => parseFloat(applied(screen.getByText(name), "border-right", IPAD) ?? "0");
    expect(screen.getByRole("group", { name: "Dried Fruit" }).children).toHaveLength(1);
    expect(screen.getByRole("group", { name: "Dried Fruit" })).toHaveTextContent(/^Dried Fruit$/);
    expect(divider("Dried Fruit")).toBe(0);
    expect(divider("Medicinal")).toBe(1);
  });

  const mixed = [bottle(["Medicinal", "Citrus"], ["raisin", "orange", "tar"])];

  it("draw one tag per Subgroup in a row at every width, and in the Detail on iPad and phone", () => {
    const tags = ["Citricorange", "Dried Fruitraisin", "Medicinal", "Citrus", "Othertar"];
    render(<WheelClusters wheel={wheel} bottles={mixed} />);
    for (const width of [768, IPAD, LAPTOP, 1440]) expect(edged(width)).toEqual(tags);
    cleanup();
    render(<div className="detail"><WheelClusters wheel={wheel} bottles={mixed} /></div>);
    for (const width of [375, 768, LAPTOP - 1]) expect(edged(width)).toEqual(tags);
  });

  it("draw one block per Family in the Detail from 1240px, with stray terms in a block of their own", () => {
    render(<div className="detail"><WheelClusters wheel={wheel} bottles={mixed} /></div>);
    expect(edged(LAPTOP)).toEqual(["CitricorangeDried Fruitraisin", "Medicinal", "CitrusOthertar"]);
  });

  it("keep two neighboring Families apart when they share a color", () => {
    const twins = wheel.map((family) => ({ ...family, color: "Orange" }));
    render(<div className="detail"><WheelClusters wheel={twins} bottles={[bottle(["Citric", "Medicinal"])]} /></div>);
    expect(edged(LAPTOP)).toEqual(["Citric", "Medicinal"]);
  });

  it("give a stray term no Family's color", () => {
    render(<WheelClusters wheel={wheel} bottles={mixed} />);
    const color = (name: string) => applied(screen.getByRole("group", { name }), "--family-color", IPAD);
    expect(color("Citric")).toBe("var(--wheel-orange)");
    expect(color("Citrus")).not.toContain("--wheel-");
    expect(color("Other")).not.toContain("--wheel-");
  });
});

/** One Family per wheel color, each with a Subgroup of its own name, plus a stray term. */
const COLORS = ["Yellow", "Orange", "Violet", "Green", "Blue", "Grey", "Brown", "Red"];
const everyColor: WheelFamily[] = COLORS.map((color) => ({ name: color, color, subgroups: [{ name: color, descriptors: [`${color} note`] }] }));
const everyTerm = bottle(["Stray"], [...COLORS.map((color) => `${color} note`), "stray note"]);
const SURFACES = ["var(--page)", "var(--raised)", "var(--row-hover)"];

describe.each(THEMES)("Characteristics' colors in %s", (theme) => {
  const layouts = [
    { where: "a tag", detail: false, width: IPAD, name: 26, descriptors: 11 },
    { where: "a Family block", detail: true, width: LAPTOP, name: 26, descriptors: 13 },
  ];

  it.each(layouts)("are readable on $where, whatever surface is behind it", ({ detail, width }) => {
    render(<div className={detail ? "detail" : ""}><WheelClusters wheel={everyColor} bottles={[everyTerm]} /></div>);
    const texts = subgroups().flatMap((group) => [...group.children]);
    expect(texts).toHaveLength(19);
    const faint = texts.flatMap((text) =>
      SURFACES.map((surface) => {
        const local = { "--family-color": applied(text, "--family-color", width)! };
        return { what: `${text.textContent} over ${surface}`, ratio: contrast(theme, applied(text, "color", width)!, behind(text, surface, width), local) };
      }).filter(({ ratio }) => ratio < 4.5),
    );
    expect(faint).toEqual([]);
  });

  it.each(layouts)("are DESIGN.md's shares of the Family's color on $where, mixed into the surface behind it", ({ detail, width, name, descriptors }) => {
    render(<div className={detail ? "detail" : ""}><WheelClusters wheel={everyColor} bottles={[everyTerm]} /></div>);
    for (const color of COLORS) {
      const family = `var(--wheel-${color.toLowerCase()})`;
      const parts = [...screen.getByRole("group", { name: color }).children];
      // The Detail fills its own surface, Raised, so nothing under it shows through.
      for (const surface of detail ? ["var(--raised)"] : SURFACES) {
        [name, descriptors].forEach((share, i) => {
          const difference = contrast(theme, `color-mix(in srgb, ${family} ${share}%, ${surface})`, behind(parts[i], surface, width), { "--family-color": family });
          expect(difference).toBeLessThan(1.005);
        });
      }
    }
  });
});
