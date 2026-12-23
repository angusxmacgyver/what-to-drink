import { cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import type { Bottle, Catalog, WheelFamily } from "../types";
import { applied } from "../test/cascade";
import { contrast, THEMES } from "../test/contrast";
import { visitBottle, visitCatalog } from "../test/visitCatalog";
import { Analytics } from "./Analytics";

afterEach(cleanup);

const WIDTHS = [375, 768, 1280];

const wheel: WheelFamily[] = [
  { name: "Fruity", color: "Orange", subgroups: [{ name: "Citric", descriptors: ["orange", "lime"] }] },
  { name: "Peaty", color: "Green", subgroups: [{ name: "Medicinal", descriptors: ["iodine"] }] },
  { name: "Sweet", color: "Yellow", subgroups: [{ name: "Honeyed", descriptors: ["honey"] }] },
];

const bottles = (count: number, overrides: Partial<Bottle> = {}): Bottle[] =>
  Array.from({ length: count }, (_, i) => visitBottle({ id: `${JSON.stringify(overrides)}-${i}`, ...overrides }));

const catalog = (...groups: Bottle[][]): Catalog => ({ ...visitCatalog, wheel, bottles: groups.flat() });

/** The card a person finds by its heading. */
const card = (title: string) => screen.getByRole("heading", { name: title }).closest("article")!;
const chart = (title: string) => within(card(title)).getByRole("img");
const legend = (title: string) => within(card(title)).getAllByRole("listitem").map((item) => item.textContent!.trim());
/** Each part a chart draws, as its share of the whole. */
const slices = (title: string) => [...chart(title).querySelectorAll("[stroke-dasharray]")].map((slice) => parseFloat(slice.getAttribute("stroke-dasharray")!));
const colorOf = (element: Element, property: string) => applied(element, property, 1280);
const swatch = (title: string, name: string) => {
  const item = within(card(title)).getAllByRole("listitem").find((one) => one.textContent!.includes(name))!;
  return item.querySelector("span")!;
};

const peaty = { wheelFamilies: ["Peaty"], wheelDescriptors: ["iodine"] };
const fruity = { wheelFamilies: ["Fruity"], wheelDescriptors: ["orange"] };

describe("the Peat chart", () => {
  it("draws a gap in the page color between slices, and names and counts each one", () => {
    render(<Analytics catalog={catalog(bottles(6, peaty), bottles(3, fruity), bottles(1))} />);
    expect(legend("Peat")).toEqual(["Peaty 6", "Not peaty 3", "Untagged 1"]);
    const drawn = slices("Peat");
    expect(drawn).toHaveLength(3);
    expect(drawn[0]).toBeGreaterThan(drawn[1]);
    expect(drawn[1]).toBeGreaterThan(drawn[2]);
    // The ring is 100 long. What the slices leave is the gaps, and the ring behind them shows there.
    const gaps = 100 - drawn.reduce((sum, length) => sum + length, 0);
    expect(gaps).toBeGreaterThan(1);
    expect(gaps).toBeLessThan(5);
    expect(colorOf(chart("Peat").querySelector("circle")!, "stroke")).toBe("var(--page)");
  });

  it("draws one kind as a whole ring, and nothing for a kind with no bottles", () => {
    render(<Analytics catalog={catalog(bottles(4, peaty))} />);
    expect(slices("Peat")).toEqual([100]);
    expect(legend("Peat")).toEqual(["Peaty 4", "Not peaty 0", "Untagged 0"]);
  });

  it("still shows one bottle among hundreds", () => {
    render(<Analytics catalog={catalog(bottles(400, peaty), bottles(1))} />);
    expect(Math.min(...slices("Peat"))).toBeGreaterThanOrEqual(1);
  });

  it("draws no slice for an empty cellar", () => {
    render(<Analytics catalog={catalog()} />);
    expect(slices("Peat")).toEqual([]);
    expect(legend("Peat")).toEqual(["Peaty 0", "Not peaty 0", "Untagged 0"]);
  });
});

describe("the shelf", () => {
  const drawn = () => [...chart("The shelf").children].map((part) => Number((part as HTMLElement).style.flexGrow));

  it("names and counts open and closed bottles outside the bar, so a small share cuts nothing off", () => {
    render(<Analytics catalog={catalog(bottles(1), bottles(20, { status: "Closed" }))} />);
    expect(legend("The shelf")).toEqual(["Open 1", "Closed 20"]);
    expect(chart("The shelf").textContent).toBe("");
    expect(chart("The shelf")).toHaveAccessibleName("1 open, 20 closed. 0 finished in the Graveyard.");
    expect(drawn()).toEqual([1, 20]);
  });

  it("draws no part for a status with no bottles", () => {
    render(<Analytics catalog={catalog(bottles(3))} />);
    expect(drawn()).toEqual([3]);
    expect(legend("The shelf")).toEqual(["Open 3", "Closed 0"]);
  });
});

describe("the bar charts", () => {
  const bars = (title: string) => within(card(title)).getAllByRole("listitem").map((item) => item.querySelectorAll('[style*="%"]').length);

  it("draw a bar for every count but zero", () => {
    render(<Analytics catalog={catalog(bottles(2, { age: 12 }))} />);
    expect(bars("Age")).toEqual([0, 0, 1, 0, 0, 0]);
    expect(bars("Top producers")).toEqual([1]);
  });

  it("draw each bar at its count's share of the largest, on its side or upright", () => {
    render(<Analytics catalog={catalog(bottles(4, { distillery: "Ardbeg", age: 12 }), bottles(1, { distillery: "Laphroaig", age: 20 }))} />);
    const drawn = (title: string, side: string) =>
      [...card(title).querySelectorAll('[style*="%"]')].map((bar) => (colorOf(bar, side) === "var(--share)" ? colorOf(bar, "--share") : colorOf(bar, side)));
    expect(drawn("Top producers", "width")).toEqual(["100%", "25%"]);
    expect(drawn("Age", "height")).toEqual(["100%", "25%"]);
  });
});

describe("the charts' colors", () => {
  const mixed = () => catalog(bottles(6, { ...peaty, status: "Closed" }), bottles(3, fruity), bottles(1));
  const RAISED = ["var(--raised)"];

  it("draw each chart's main value in the Identity color, and the rest in quieter ones", () => {
    render(<Analytics catalog={mixed()} />);
    const [open, closed] = chart("The shelf").children;
    expect(colorOf(open, "background")).toBe("var(--identity)");
    expect(colorOf(closed, "background")).toBe("var(--control-edge)");
    for (const title of ["Where it's from", "Top producers", "Age", "ABV"]) {
      expect(colorOf(card(title).querySelector('[style*="%"]')!, "background")).toBe("var(--identity)");
    }
    const [peat, notPeaty, untagged] = chart("Peat").querySelectorAll("[stroke-dasharray]");
    expect(colorOf(peat, "stroke")).toBe("var(--identity)");
    expect(colorOf(notPeaty, "stroke")).toBe("var(--control-edge)");
    expect(colorOf(untagged, "stroke")).toBe("var(--text-quiet)");
    const [cellar, openLine] = [...chart("Flavor fingerprint").querySelectorAll("polygon")].slice(-2);
    expect(colorOf(cellar, "stroke")).toBe("var(--identity)");
    expect(colorOf(openLine, "stroke")).toBe("var(--text)");
  });

  it("give each legend a swatch in the color of what it names, at 3:1 or better on its card", () => {
    render(<Analytics catalog={mixed()} />);
    const [peat, notPeaty, untagged] = chart("Peat").querySelectorAll("[stroke-dasharray]");
    const [open, closed] = chart("The shelf").children;
    const [cellar, openLine] = [...chart("Flavor fingerprint").querySelectorAll("polygon")].slice(-2);
    const fills: [Element, string | undefined][] = [
      [swatch("Peat", "Peaty"), colorOf(peat, "stroke")],
      [swatch("Peat", "Not peaty"), colorOf(notPeaty, "stroke")],
      [swatch("Peat", "Untagged"), colorOf(untagged, "stroke")],
      [swatch("The shelf", "Open"), colorOf(open, "background")],
      [swatch("The shelf", "Closed"), colorOf(closed, "background")],
    ];
    const edges: [Element, string, string | undefined][] = [
      [swatch("Flavor fingerprint", "Whole cellar"), "border", colorOf(cellar, "stroke")],
      [swatch("Flavor fingerprint", "Open bottles"), "border-top", colorOf(openLine, "stroke")],
    ];
    expect(colorOf(card("Peat"), "background")).toBe(RAISED[0]);
    for (const [mark, color] of fills) expect(colorOf(mark, "background")).toBe(color);
    for (const [mark, side, color] of edges) expect(colorOf(mark, side)).toMatch(new RegExp(` ${color!.replace(/[()]/g, "\\$&")}$`));
    for (const color of [...fills.map(([, color]) => color!), ...edges.map(([, , color]) => color!)]) {
      for (const theme of THEMES) expect(contrast(theme, color, RAISED)).toBeGreaterThanOrEqual(3);
    }
  });

  it("keep each Family's own color in the radar and the palate cloud, readable on the card", () => {
    render(<Analytics catalog={mixed()} />);
    const lettering = [
      ["Fruity", "orange", within(card("Flavor fingerprint")).getByText("Fruity"), "fill"],
      ["Peaty", "green", within(card("Flavor fingerprint")).getByText("Peaty"), "fill"],
      ["Peaty", "green", within(card("Palate")).getByText("Peaty"), "color"],
      ["iodine", "green", within(card("Palate")).getByText("iodine"), "color"],
      ["orange", "orange", within(card("Palate")).getByText("orange"), "color"],
    ] as const;
    for (const [, color, element, property] of lettering) {
      expect(colorOf(element, property)).toMatch(/^var\(--family-color/);
      const family = colorOf(element, "--family-color")!;
      expect(family).toBe(`var(--wheel-${color})`);
      for (const theme of THEMES) expect(contrast(theme, family, RAISED)).toBeGreaterThanOrEqual(4.5);
    }
  });
});

describe.each(WIDTHS)("lettering at %ipx", (width) => {
  const sizeOf = (element: Element): string => applied(element, "font-size", width) ?? sizeOf(element.parentElement!);
  const px = (element: Element) => {
    const size = sizeOf(element);
    return parseFloat(size.startsWith("var(") ? applied(document.documentElement, size.slice(4, -1), width)! : size);
  };
  const long = "The Extraordinarily Long Named Distillery Company of Campbeltown";
  const show = () => render(<Analytics catalog={catalog(bottles(40, peaty), bottles(1, { ...fruity, distillery: long, region: long, age: null, abv: null }))} />);

  it("is 32px for headline figures and 14px for labels, and no Descriptor is smaller", () => {
    show();
    const figure = screen.getByText("Producers").previousElementSibling!;
    expect(px(figure)).toBe(32);
    const named = (title: string) => [...card(title).querySelectorAll("li span")].filter((element) => element.textContent);
    const labels = [screen.getByText("Producers"), ...named("Age"), ...named("Top producers"), ...within(card("Peat")).getAllByRole("listitem"), within(card("Palate")).getByText("Peaty")];
    expect(labels.length).toBeGreaterThan(20);
    for (const label of labels) expect([label.textContent, px(label)]).toEqual([label.textContent, 14]);
    for (const word of ["iodine", "orange"]) expect(px(within(card("Palate")).getByText(word))).toBeGreaterThanOrEqual(14);
  });

  it("is never cut short, however long a name is", () => {
    show();
    const cut = [...card("Age").closest("section")!.querySelectorAll("*")]
      .filter((element) => element.textContent)
      .filter((element) => applied(element, "overflow", width) || applied(element, "text-overflow", width) || applied(element, "white-space", width) === "nowrap")
      .map((element) => element.className);
    expect(cut).toEqual([]);
    expect(applied(within(card("Top producers")).getByText(long), "overflow-wrap", width)).toBe("anywhere");
  });

  it("in the radar is at least 11px once the drawing is fitted to a phone's card", () => {
    show();
    const drawing = chart("Flavor fingerprint");
    const units = Number(drawing.getAttribute("viewBox")!.split(" ")[2]);
    const phoneCard = 375 - 2 * 24 - 2 * 16 - 2;
    expect((px(within(card("Flavor fingerprint")).getByText("Fruity")) * phoneCard) / units).toBeGreaterThanOrEqual(11);
  });
});
