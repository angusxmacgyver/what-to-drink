import { cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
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
/** The room between each slice and the next, all the way round. The ring is 100 long and starts at the top. */
const gapsBetween = (title: string) => {
  const placed = [...chart(title).querySelectorAll("[stroke-dasharray]")].map((slice, i) => {
    const start = 25 - Number(slice.getAttribute("stroke-dashoffset"));
    return { start, end: start + slices(title)[i] };
  });
  return placed.map(({ end }, i) => (placed[i + 1]?.start ?? placed[0].start + 100) - end);
};
/** A length a rule gives, in px, with a step of a scale followed to its value. */
const lengthOf = (element: Element, property: string, width = 1280) =>
  parseFloat(applied(element, property, width)!.replace(/var\((--[\w-]+)\)/g, (_, step: string) => applied(element, step, width)!));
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
    expect(colorOf(chart("Peat").querySelector("circle")!, "stroke")).toBe("var(--page)");
  });

  it.each([
    ["even shares", [6, 3, 1]],
    ["one bottle among hundreds", [400, 0, 1]],
    ["two single bottles among hundreds", [400, 1, 1]],
  ])("leaves the same gap after every slice, right round the ring, with %s", (_, [peat, notPeaty, untagged]) => {
    render(<Analytics catalog={catalog(bottles(peat, peaty), bottles(notPeaty, fruity), bottles(untagged))} />);
    const gaps = gapsBetween("Peat");
    expect(gaps).toHaveLength([peat, notPeaty, untagged].filter(Boolean).length);
    for (const gap of gaps) expect(gap).toBeCloseTo(gaps[0], 5);
    // At the drawing's size, 1 is a little over 4px.
    expect(gaps[0]).toBeGreaterThan(0.5);
    expect(gaps[0]).toBeLessThan(2);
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

describe("the smallest counts", () => {
  it("still show, as a bar or a part of the shelf at least 4px long, with a gap in the page color beside it", () => {
    render(<Analytics catalog={catalog(bottles(1, { distillery: "Ardbeg", age: 20 }), bottles(400, { status: "Closed", distillery: "Laphroaig", age: 12 }))} />);
    const smallest = (title: string) => [...card(title).querySelectorAll('[style*="%"]')].at(-1)!;
    expect(lengthOf(smallest("Top producers"), "min-width")).toBeGreaterThanOrEqual(4);
    expect(lengthOf(smallest("Age"), "min-height")).toBeGreaterThanOrEqual(4);
    const shelf = chart("The shelf");
    const [, , basis] = colorOf(shelf.children[0], "flex")!.split(" ");
    expect(parseFloat(basis.startsWith("var(") ? colorOf(shelf, basis.slice(4, -1))! : basis)).toBeGreaterThanOrEqual(4);
    expect(lengthOf(shelf, "gap")).toBeGreaterThanOrEqual(2);
    expect(colorOf(shelf, "background")).toBe("var(--page)");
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

describe("the flavor radar", () => {
  /** How far a line reaches along each Family's spoke, from 0 at the center to 1 at the rim. */
  const reach = (line: Element) => {
    const drawing = chart("Flavor fingerprint");
    const spokes = [...drawing.querySelectorAll("line")].map((spoke) => ["x1", "y1", "x2", "y2"].map((end) => Number(spoke.getAttribute(end))));
    const names = [...drawing.querySelectorAll("text")].map((name) => name.textContent!);
    const points = line.getAttribute("points")!.split(" ").map((point) => point.split(",").map(Number));
    return Object.fromEntries(
      points.map(([x, y], i) => {
        const [cx, cy, rimX, rimY] = spokes[i];
        return [names[i], Number((Math.hypot(x - cx, y - cy) / Math.hypot(rimX - cx, rimY - cy)).toFixed(3))];
      }),
    );
  };

  it("draws Open bottles from the open ones alone, and Whole cellar from them all", () => {
    render(<Analytics catalog={catalog(bottles(1, peaty), bottles(3, { ...fruity, status: "Closed" }))} />);
    const [cellar, open] = [...chart("Flavor fingerprint").querySelectorAll("polygon")].slice(-2);
    expect(reach(open)).toEqual({ Peaty: 1, Fruity: 0, Sweet: 0 });
    expect(reach(cellar)).toEqual({ Peaty: 0.25, Fruity: 0.75, Sweet: 0 });
  });
});

describe("the charts", () => {
  it("are counts, the Peat chart and the flavor radar, with no Descriptors, and Recently poured comes last", () => {
    render(<Analytics catalog={catalog(bottles(3, peaty), bottles(2, fruity))} />);
    const titles = screen.getAllByRole("heading", { level: 2 }).map((title) => title.textContent);
    expect(titles).toEqual(["The shelf", "Where it's from", "Top producers", "Age", "ABV", "Peat", "Flavor fingerprint", "Recently poured"]);
    for (const word of ["iodine", "orange"]) expect(screen.queryByText(word)).toBeNull();
  });
});

describe("Recently poured", () => {
  afterEach(() => vi.unstubAllEnvs());

  const poured = (at: string): Catalog => ({
    ...catalog(bottles(1, { id: "ardbeg", distillery: "Ardbeg", bottling: "Uigeadail", location: "House shelf" })),
    recentlyPoured: [{ bottleId: "ardbeg", at, killShot: false }],
  });

  it.each([
    ["winter", "2026-12-26T02:14:00.000Z", /\b25\b.*\b(18|6):14/],
    ["summer", "2026-07-26T02:14:00.000Z", /\b25\b.*\b(19|7):14/],
  ])("shows the bottle, where it sits, and the time on this device, in %s", (_, at, local) => {
    vi.stubEnv("TZ", "America/Los_Angeles");
    render(<Analytics catalog={poured(at)} />);
    const [line, ...others] = legend("Recently poured");
    expect(others).toEqual([]);
    expect(line).toMatch(/^Ardbeg Uigeadail House shelf · /);
    expect(line).toMatch(local);
    expect(card("Recently poured")).not.toHaveTextContent("Last poured");
  });

  it("says so when no drams are recorded, with no empty list", () => {
    render(<Analytics catalog={catalog(bottles(1))} />);
    expect(within(card("Recently poured")).getByText("No drams recorded yet.")).toBeVisible();
    expect(within(card("Recently poured")).queryByRole("list")).toBeNull();
  });

  it("sets the expression in 18px serif italic and the facts in 14px", () => {
    render(<Analytics catalog={poured("2026-12-26T02:14:00.000Z")} />);
    const name = within(card("Recently poured")).getByText("Uigeadail");
    expect([colorOf(name, "font-family"), colorOf(name, "font-style"), lengthOf(name, "font-size")]).toEqual(["var(--font-serif)", "italic", 18]);
    expect(lengthOf(within(card("Recently poured")).getByText(/House shelf/), "font-size")).toBe(14);
  });

  describe("a kill shot", () => {
    const show = () => {
      const [finished] = bottles(1, { id: "lagavulin", distillery: "Lagavulin", bottling: "16", status: "Killed", killShot: true });
      const pour = (at: string, killShot: boolean) => ({ bottleId: finished.id, at, killShot });
      const recentlyPoured = [pour("2026-12-26T02:14:00.000Z", true), pour("2026-12-26T01:30:00.000Z", false)];
      render(<Analytics catalog={{ ...catalog(bottles(1)), graveyard: [finished], recentlyPoured }} />);
      return within(card("Recently poured")).getAllByRole("listitem");
    };
    const burst = () => within(card("Recently poured")).getByRole("img", { name: "Kill shot" });

    it("has the burst right after the expression name, and the bottle's earlier dram has none", () => {
      const [last, earlier] = show();
      expect(within(last).getByText("16").nextElementSibling).toBe(burst());
      expect(within(earlier).queryByRole("img")).toBeNull();
    });

    it("says Kill shot when a pointer rests on the burst, and has no words beside it", () => {
      const [last] = show();
      const title = burst().querySelector(":scope > title")!;
      expect(title).toHaveTextContent("Kill shot");
      title.remove();
      expect(last).not.toHaveTextContent(/kill shot/i);
    });

    it.each(WIDTHS)("draws the burst 32px square at %ipx", (width) => {
      show();
      expect(["width", "height"].map((side) => lengthOf(burst(), side, width))).toEqual([32, 32]);
    });

    it("draws the accent in Danger edge and the bottle in Text, each at 3:1 or better on the card", () => {
      show();
      const paint = (part: string, property: string) => colorOf(burst().querySelector(part)!, property);
      expect([paint(".burst-aim path", "stroke"), paint(".burst-drops circle", "fill"), paint(".burst-cork", "fill")]).toEqual(Array(3).fill("var(--danger-edge)"));
      expect([paint(".burst-bottle path", "stroke"), paint(".burst-shards", "fill")]).toEqual(Array(2).fill("var(--text)"));
      const drawn = [...burst().querySelectorAll("path, rect, circle")].flatMap((part) => [colorOf(part, "stroke"), colorOf(part, "fill")]);
      const colors = new Set(drawn.filter((color) => color && color !== "none"));
      expect([...colors].sort()).toEqual(["var(--danger-edge)", "var(--text)"]);
      for (const color of colors) for (const theme of THEMES) expect(contrast(theme, color!, ["var(--raised)"])).toBeGreaterThanOrEqual(3);
    });
  });
});

describe("corners", () => {
  it("are 4px on every card and bar", () => {
    render(<Analytics catalog={catalog(bottles(3, peaty))} />);
    const figures = ["Bottles", "Producers", "Median ABV"].map((label) => screen.getByText(label).parentElement!);
    const cards = screen.getAllByRole("article");
    const bars = ["Where it's from", "Top producers", "Age", "ABV"].map((title) => card(title).querySelector('[style*="%"]')!);
    const rounded = [...figures, ...cards, ...bars, ...bars.map((bar) => bar.parentElement!), chart("The shelf").children[0]];
    expect(rounded).toHaveLength(3 + 8 + 4 + 4 + 1);
    for (const element of rounded) expect([element.className, lengthOf(element, "border-radius")]).toEqual([element.className, 4]);
  });

  it("are 4px at the two ends of the shelf, and square at the gap", () => {
    render(<Analytics catalog={catalog(bottles(3), bottles(2, { status: "Closed" }))} />);
    const [open, closed] = [...chart("The shelf").children].map((part) => colorOf(part, "border-radius"));
    expect(open).toBe("var(--corner) 0 0 var(--corner)");
    expect(closed).toBe("0 var(--corner) var(--corner) 0");
    expect(colorOf(chart("The shelf"), "--corner")).toBe("4px");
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
    expect(colorOf(untagged, "stroke")).toBe("var(--text)");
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

  it("keep each Family's own color in the radar, readable on the card", () => {
    render(<Analytics catalog={mixed()} />);
    const lettering = [
      ["Fruity", "orange", within(card("Flavor fingerprint")).getByText("Fruity"), "fill"],
      ["Peaty", "green", within(card("Flavor fingerprint")).getByText("Peaty"), "fill"],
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

  it("is 32px for headline figures and 14px for labels", () => {
    show();
    const figure = screen.getByText("Producers").previousElementSibling!;
    expect(px(figure)).toBe(32);
    const named = (title: string) => [...card(title).querySelectorAll("li span")].filter((element) => element.textContent);
    const labels = [screen.getByText("Producers"), ...named("Age"), ...named("Top producers"), ...within(card("Peat")).getAllByRole("listitem")];
    expect(labels.length).toBeGreaterThan(20);
    for (const label of labels) expect([label.textContent, px(label)]).toEqual([label.textContent, 14]);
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
