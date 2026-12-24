import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { applied } from "../test/cascade";
import { contrast, THEMES } from "../test/contrast";
import type { Bottle, FilterState, WheelFamily } from "../types";
import { emptyFilters } from "../types";
import { Library } from "./Library";

const wheel: WheelFamily[] = [
  { name: "Peaty", color: "Green", subgroups: [{ name: "Medicinal", descriptors: ["iodine"] }] },
  { name: "Fruity", color: "Orange", subgroups: [{ name: "Citric", descriptors: ["orange"] }] },
];

function bottle(overrides: Partial<Bottle>): Bottle {
  return {
    id: "ten",
    bottleKey: "ardbeg::ten",
    distillery: "Ardbeg",
    bottling: "Ten Years Old",
    age: 10,
    abv: 46,
    status: "Open",
    notes: "",
    tastingNotes: "",
    location: "Bar",
    region: "Islay",
    theme: "Deep, Rich & Dried Fruits",
    wheelFamilies: ["Peaty"],
    wheelSubgroups: ["Medicinal"],
    wheelDescriptors: ["IODINE"],
    primaryCask: [],
    secondaryCask: [],
    atApartment: false,
    country: "Scotland",
    dateEmptied: "",
    smws: null,
    drams: [],
    lastThird: false,
    killShot: false,
    ...overrides,
  };
}

const ten = bottle({});
const backup = bottle({ id: "backup", status: "Closed", location: "Crate" });
const beastie = bottle({ id: "beastie", bottleKey: "ardbeg::beastie", bottling: "Wee Beastie", age: "NAS", abv: 47.4 });

const showLibrary = (options: { pick?: Bottle; filters?: FilterState; bottles?: Bottle[] } = {}) =>
  render(
    <Library bottles={options.bottles ?? [ten, backup, beastie]} wheel={wheel} filters={options.filters ?? emptyFilters()} onFilters={() => {}} onUndo={() => {}} canUndo favorLastThird={false} onFavorLastThird={() => {}} pick={options.pick ?? null} onPick={() => {}} owner={false} />,
  );

const phone = () =>
  vi.stubGlobal("matchMedia", (query: string) => ({ matches: query.includes("max-width: 640px"), addEventListener: () => {}, removeEventListener: () => {} }));

const WIDTHS = [375, 641, 768, 960, 961, 1280];

beforeEach(() => {
  const store = new Map<string, string>();
  vi.stubGlobal("localStorage", { getItem: (key: string) => store.get(key) ?? null, setItem: (key: string, value: string) => store.set(key, value), removeItem: (key: string) => store.delete(key) });
  Element.prototype.scrollIntoView ??= () => {};
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("distillery banner", () => {
  const banner = () => screen.getByRole("heading", { name: "Ardbeg" }).parentElement!;

  it.each(WIDTHS)("is filled at %i and stays under the Library header, at the header's measured height", (width) => {
    showLibrary();
    expect(applied(banner(), "background", width)).toBe("var(--banner)");
    expect(applied(banner(), "position", width)).toBe("sticky");
    expect(applied(banner(), "top", width)).toBe("var(--library-head-h, 0px)");
  });

  it.each(["List", "Grid"])("carries its double rule along its foot up to 960, and down the left of the bottles above that, in the %s", async (layout) => {
    showLibrary();
    await userEvent.click(screen.getByRole("button", { name: layout }));
    const bottles = banner().nextElementSibling!;
    expect(applied(banner(), "border-bottom", 960)).toBe("4px double var(--identity)");
    expect(applied(bottles, "border-left", 960)).toBeUndefined();
    expect(applied(banner(), "border-bottom", 961)).toBeUndefined();
    expect(applied(bottles, "border-left", 961)).toBe("4px double var(--identity)");
  });

  it.each(THEMES)("can be read in %s: the name and the counts", (theme) => {
    showLibrary();
    const counts = within(banner()).getByText("2 expressions · 3 bottles");
    for (const text of [screen.getByRole("heading", { name: "Ardbeg" }), counts]) {
      expect(contrast(theme, applied(text, "color", 1280)!, [applied(banner(), "background", 1280)!])).toBeGreaterThanOrEqual(4.5);
    }
  });
});

describe("List rows", () => {
  const row = () => screen.getByRole("button", { name: /Ten Years Old/ });
  const isHeardOnly = (element: Element, width: number) =>
    applied(element, "position", width) === "absolute" && applied(element, "width", width) === "1px" && applied(element, "display", width) !== "none";

  it("reads as the name, Profile, Age, ABV and stock, in the order they are drawn", () => {
    showLibrary();
    expect(row()).toHaveAccessibleName(/^Ten Years Old\s*Deep, Rich & Dried Fruits\s*Age: 10 \| ABV: 46%\s*×2$/);
  });

  it("gives Age and ABV each a part of its own, with the bar between them drawn only where they read as a phrase", () => {
    showLibrary();
    const facts = within(row());
    const bar = facts.getByText("|");
    expect(facts.getByText("Age:").parentElement).toHaveTextContent(/^Age: 10$/);
    expect(facts.getByText("ABV:").parentElement).toHaveTextContent(/^ABV: 46%$/);
    expect([641, 740, 741, 1280].map((width) => isHeardOnly(bar, width))).toEqual([false, false, true, true]);
  });

  it.each([741, 1280])("keeps the numbers in line down the List at %i", (width) => {
    showLibrary();
    expect(applied(row(), "font-variant-numeric", width)).toBe("tabular-nums");
  });

  it.each([641, 768, 1024, 1280])("makes the line button at least 44px high at %i", (width) => {
    showLibrary();
    expect(applied(row(), "min-height", width)).toBe("44px");
  });

  it.each(WIDTHS)("never cuts off a name or a Profile at %i", (width) => {
    const whole = (element: Element) => {
      for (let at: Element | null = element; at && !at.classList.contains("distillery-group"); at = at.parentElement) {
        expect(applied(at, "white-space", width) ?? "normal").toBe("normal");
        expect(applied(at, "overflow", width) ?? "visible").toBe("visible");
        expect(applied(at, "-webkit-line-clamp", width)).toBeUndefined();
      }
    };
    if (width === 375) phone();
    showLibrary();
    whole(screen.getByText("Ten Years Old"));
    whole(screen.getByRole("heading", { name: "Ardbeg" }));
    if (width !== 375) screen.getAllByText("Deep, Rich & Dried Fruits").forEach(whole);
  });

  const tracks = (element: Element, width: number) => applied(element, "grid-template-columns", width)!.match(/[^\s(]+(\([^)]*\))?/g)!;

  it.each([741, 960, 961, 1280])("puts the name, Profile, Age, ABV and stock on one line at %i, and only the name's column gives way", (width) => {
    showLibrary();
    const parts = [...row().children];
    const columns = tracks(row(), width);
    expect(columns).toHaveLength(parts.length);
    for (const column of columns.slice(1)) expect(column).toMatch(/^\d+px$/);
    for (const part of parts.slice(0, 3)) expect(applied(part, "grid-column", width)).toBeUndefined();
    expect(applied(parts[3], "grid-column", width)).toBe("4");
    for (const part of parts) expect(applied(part, "grid-row", width)).toBeUndefined();
    const facts = parts[2];
    expect(applied(facts, "display", width)).toBe("grid");
    expect(tracks(facts, width)[0]).toMatch(/^\d+px$/);
    expect(tracks(facts, width)).toHaveLength(2);
  });

  it.each([[768, "68px"], [960, "68px"], [961, "72px"], [1280, "72px"]])("leads with a Wheel at %i, %s across", (width, size) => {
    showLibrary({ bottles: [ten] });
    const picture = screen.getByRole("img", { name: "Flavor Wheel" });
    expect([applied(picture, "width", width), applied(picture, "height", width)]).toEqual([size, size]);
    expect(applied(picture.parentElement!, "grid-column", width)).toBe("1");
    expect(applied(row(), "grid-column", width)).toBe("2");
  });

  it.each(WIDTHS.slice(1))("marks the Profile at %i with a 4px bar of its own color", (width) => {
    showLibrary({ bottles: [ten, bottle({ id: "none", bottleKey: "ardbeg::none", bottling: "None", theme: "" })] });
    const bar = (name: string) => {
      const profile = screen.getByText(name);
      return [applied(profile, "border-left", width), applied(profile, "--family-color", width)];
    };
    expect(bar("Deep, Rich & Dried Fruits")).toEqual(["4px solid var(--family-color)", "#ec7d2e"]);
    expect(bar("—")[1]).not.toBe("#ec7d2e");
  });

  it("gives a Wheel's spare height to the space under the Characteristics, so their gap to the line holds", () => {
    showLibrary({ bottles: [ten] });
    expect(applied(row().closest("article")!, "grid-template-rows", 1280)).toBe("auto 1fr");
  });

  it("holds the name in place when the row opens", async () => {
    showLibrary();
    const layout = (width: number) => ["display", "grid-template-columns", "gap"].map((property) => applied(row(), property, width));
    const closed = WIDTHS.map(layout);
    await userEvent.click(row());
    expect(row()).toHaveAttribute("aria-expanded", "true");
    expect(WIDTHS.map(layout)).toEqual(closed);
  });

  it("says Characteristics to a screen reader and does not draw it, until the row opens", async () => {
    showLibrary({ bottles: [ten] });
    expect(WIDTHS.map((width) => isHeardOnly(screen.getByText("Characteristics"), width))).not.toContain(false);
    await userEvent.click(row());
    expect(WIDTHS.map((width) => isHeardOnly(screen.getByText("Characteristics"), width))).not.toContain(true);
  });

  it("stops once per row for the keyboard, so a leading Wheel adds no stop", async () => {
    showLibrary();
    screen.getByRole("button", { name: "Grid" }).focus();
    await userEvent.tab();
    expect(row()).toHaveFocus();
    await userEvent.tab();
    expect(screen.getByRole("button", { name: /Wee Beastie/ })).toHaveFocus();
  });

  it("closes an opened row from its line, and shows the Pick's place whether it is open or closed", async () => {
    showLibrary({ pick: ten });
    expect(row()).toHaveAttribute("aria-expanded", "true");
    expect(within(row()).getByText("Your dram · Bottle is at: Bar")).toBeTruthy();
    await userEvent.click(row());
    expect(row()).toHaveAttribute("aria-expanded", "false");
    expect(within(row()).getByText("Your dram · Bottle is at: Bar")).toBeTruthy();
  });

  const inkOf = (element: Element) => applied(element, "color", 1280)!.replace("inherit", "var(--text)");

  it.each(THEMES)("can be read in %s when it is plain, hovered, open, and open and hovered", async (theme) => {
    showLibrary({ pick: ten });
    const article = row().closest("article")!;
    const open = applied(article, "background", 1280)!;
    const texts = [within(row()).getByText(/Your dram/), screen.getByText("Ten Years Old"), within(row()).getByText("Age:"), within(row()).getByText("Deep, Rich & Dried Fruits")];
    expect(open).toBe("var(--raised)");
    for (const under of ["var(--page)", "var(--row-hover)", open, "var(--hover)"]) {
      for (const text of texts) expect(contrast(theme, inkOf(text), [under])).toBeGreaterThanOrEqual(4.5);
    }
  });
});

describe("a phone's List rows", () => {
  it("leads with the Wheel, then the name with its facts", () => {
    phone();
    showLibrary();
    const line = screen.getByRole("button", { name: "Ardbeg Ten Years Old" });
    const picture = within(line).getByRole("img", { name: "Flavor Wheel" });
    expect(picture.compareDocumentPosition(within(line).getByText("Ten Years Old"))).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
    expect(within(line).getByText("10y · 46%")).toBeTruthy();
  });

  it("marks the Pick with an edge that no other row has, over anything the row holds and under the banner", async () => {
    phone();
    showLibrary({ pick: ten });
    const line = screen.getByRole("button", { name: "Ardbeg Ten Years Old" });
    const edge = (row: Element, property: string) => applied(row, property, 375, "::after");
    const picked = line.closest("article")!;
    const expectEdgeOnTop = () => {
      expect(edge(picked, "border-left")).toBe("3px solid var(--identity)");
      expect([applied(picked, "position", 375), edge(picked, "position")]).toEqual(["relative", "absolute"]);
      expect(edge(picked, "pointer-events")).toBe("none");
      const level = Number(edge(picked, "z-index"));
      for (const inside of picked.querySelectorAll("*")) expect(level).toBeGreaterThan(Number(applied(inside, "z-index", 375) ?? 0));
      expect(level).toBeLessThan(Number(applied(screen.getByRole("heading", { name: "Ardbeg" }).parentElement!, "z-index", 375)));
    };
    expectEdgeOnTop();
    await userEvent.click(line);
    expect(line).toHaveAttribute("aria-expanded", "false");
    expectEdgeOnTop();
    expect(edge(screen.getByRole("button", { name: "Ardbeg Wee Beastie" }).closest("article")!, "border-left")).toBeUndefined();
  });

  it("is at least 56px tall, with a 38px Wheel", () => {
    phone();
    showLibrary();
    const line = screen.getByRole("button", { name: "Ardbeg Ten Years Old" });
    const picture = within(line).getByRole("img", { name: "Flavor Wheel" });
    expect(applied(line, "min-height", 375)).toBe("56px");
    expect([applied(picture, "width", 375), applied(picture, "height", 375)]).toEqual(["38px", "38px"]);
  });
});
