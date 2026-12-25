import { useState } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import type { Bottle, FilterState } from "../types";
import { emptyFilters } from "../types";
import { Library } from "./Library";

const bottle = (distillery: string, bottling: string): Bottle => ({
  id: `${distillery}-${bottling}`,
  bottleKey: `${distillery}::${bottling}`.toLowerCase(),
  distillery, bottling, age: 10, abv: 46, status: "Open", notes: "", tastingNotes: "", location: "Bar", region: "Islay", theme: "Peated",
  wheelFamilies: [], wheelSubgroups: [], wheelDescriptors: [], primaryCask: [], secondaryCask: [],
  atApartment: false, country: "Scotland", dateEmptied: "", smws: null, drams: [], lastThird: false, killShot: false,
});
// Twenty each, named so the odd and even ones alternate.
const bottles = ["Ardbeg", "Lagavulin", "Talisker"].flatMap((distillery) =>
  Array.from({ length: 20 }, (_, n) => bottle(distillery, `${String.fromCharCode(65 + n)} ${n % 2 ? "odd" : "even"}`)),
);
const row = (name: string) => document.getElementById(`library-${name}`)!;
const detail = () => document.querySelector<HTMLElement>(".distillery-groups .detail")!;

const HEAD = 53, TRAY = 80, BANNER = 58, ROW = 64, DETAIL = 900, SCREEN = 700, BAR = 600;
/** Where a pinned banner ends. */
const FOOT = HEAD + BANNER;

/** A page with real positions: a sticky header, the Applied tray, then each distillery's sticky banner, rows and open Detail. */
function layOut() {
  let y = 0;
  const scrolls: ScrollToOptions[] = [];
  const measure = () => {
    const boxes = new Map<Element, [number, number]>();
    let end = HEAD + (document.querySelector(".library-applied") ? TRAY : 0);
    for (const group of document.querySelectorAll(".distillery-group")) {
      boxes.set(group.querySelector(".distillery-head")!, [end, BANNER]);
      end += BANNER;
      for (const el of group.querySelectorAll("[id^='library-'], .detail")) {
        const height = el.matches(".detail") ? DETAIL : ROW;
        boxes.set(el, [end, height]);
        end += height;
      }
    }
    // A page that gets shorter than where it was scrolled to moves back up.
    y = Math.min(Math.max(0, y), Math.max(0, end - SCREEN));
    return boxes;
  };
  vi.spyOn(Element.prototype, "getBoundingClientRect").mockImplementation(function (this: Element) {
    if (this.matches(".library-head-shown")) return new DOMRect(0, 0, 300, HEAD);
    if (this.matches(".library-bar")) return new DOMRect(0, BAR, 300, 65);
    const [top, height] = measure().get(this) ?? [0, 0];
    return new DOMRect(0, this.matches(".distillery-head") ? Math.max(top - y, HEAD) : top - y, 300, height);
  });
  vi.stubGlobal("innerHeight", SCREEN);
  vi.stubGlobal("scrollBy", (options: ScrollToOptions) => {
    scrolls.push(options);
    y += options.top!;
    measure();
  });
  return { scrolls, scrollTo: (to: number) => void (y = to) };
}
const top = (el: Element) => el.getBoundingClientRect().top;

function Visit({ start }: { start: FilterState }) {
  const [filters, setFilters] = useState(start);
  return <Library bottles={bottles} wheel={[]} filters={filters} onFilters={setFilters} onUndo={() => {}} canUndo={false} favorLastThird={false} onFavorLastThird={() => {}} pick={null} onPick={() => {}} owner={false} />;
}

type Layout = "List" | "Grid";
function show(start: Partial<FilterState>, layout: Layout = "List") {
  render(<Visit start={{ ...emptyFilters(), ...start }} />);
  fireEvent.click(screen.getByRole("button", { name: layout }));
  return layOut();
}
const open = (name: string) => fireEvent.click(row(name).matches("button") ? row(name) : row(name).querySelector("button")!);
const click = (name: string, within_: HTMLElement = document.body) => fireEvent.click(within(within_).getByRole("button", { name, hidden: true }));
const type = (value: string) => fireEvent.change(screen.getByRole("textbox", { name: "Search the Library", hidden: true }), { target: { value } });
const page = () => document.querySelector<HTMLElement>(".library-applied")!;
const drawer = () => {
  fireEvent.click(screen.getByRole("button", { name: /^Filters/ }));
  return screen.getByRole("dialog", { name: "Filters" });
};

beforeEach(() => {
  const store = new Map<string, string>();
  vi.stubGlobal("localStorage", { getItem: (key: string) => store.get(key) ?? null, setItem: (key: string, value: string) => store.set(key, value), removeItem: (key: string) => store.delete(key) });
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

const lagavulin = { search: "lagavulin" };
const CLEARS: [string, Partial<FilterState>, () => void][] = [
  ["the bar's x", lagavulin, () => click("Clear search")],
  ["the page's Clear all, which keeps Place", { ...lagavulin, place: "house" }, () => click("Clear all", page())],
  ["the page's last filter", { distilleries: ["Lagavulin"], place: "house" }, () => click("Remove Lagavulin", page())],
  ["the drawer's Clear all", lagavulin, () => click("Clear all", drawer())],
  ["the drawer's search", lagavulin, () => fireEvent.change(within(drawer()).getByRole("textbox", { name: "Search" }), { target: { value: "" } })],
];

describe.each([["List", false], ["Grid", false], ["List", true], ["Grid", true]] as [Layout, boolean][])("holding your place in the %s (phone: %s)", (layout, phone) => {
  beforeEach(() => {
    vi.stubGlobal("matchMedia", (query: string) => ({ matches: phone && query.includes("max-width: 640px"), addEventListener: () => {}, removeEventListener: () => {} }));
  });

  it.each(CLEARS)("keeps the first expression clear of the banner where it was: %s", (_, start, clear) => {
    const at = show(start, layout);
    at.scrollTo(100);
    const held = row("lagavulin::b odd");
    const before = top(held);
    expect(top(row("lagavulin::a even"))).toBeLessThan(FOOT);
    clear();
    expect(row("ardbeg::a even")).toBeTruthy();
    expect(top(held)).toBe(before);
    expect(at.scrolls.map((scroll) => scroll.behavior)).toEqual(["instant"]);
  });

  it("keeps an open Detail where it was, even with its name scrolled away", () => {
    const at = show(lagavulin, layout);
    open("lagavulin::a even");
    at.scrollTo(500);
    const before = top(detail());
    expect(before).toBeLessThan(0);
    click("Clear search");
    expect(top(detail())).toBe(before);
  });

  it("keeps the expression in view instead when the open Detail is off the screen", () => {
    const at = show({ search: "odd" }, layout);
    open("ardbeg::b odd");
    at.scrollTo(1200);
    const held = [...document.querySelectorAll("[id^='library-']")].find((el) => top(el) >= FOOT)!;
    const before = top(held);
    expect(detail().getBoundingClientRect().bottom).toBeLessThan(FOOT);
    click("Clear search");
    expect(top(held)).toBe(before);
  });
});

it("holds the expression clear of the banner, not the one half under it, when others come back between them", () => {
  const at = show({ search: "odd" });
  at.scrollTo(100);
  const before = top(row("ardbeg::d odd"));
  expect(row("ardbeg::b odd").getBoundingClientRect().bottom).toBeGreaterThan(FOOT);
  click("Clear search");
  expect(top(row("ardbeg::d odd"))).toBe(before);
});

it("holds while the search is deleted a letter at a time", () => {
  const at = show({ search: "even" });
  at.scrollTo(100);
  const before = top(row("ardbeg::c even"));
  type("e");
  expect(row("ardbeg::b odd")).toBeTruthy();
  expect(top(row("ardbeg::c even"))).toBe(before);
});

it("holds when a space takes the search's place", () => {
  const at = show({ ...lagavulin, statuses: ["Open"] });
  at.scrollTo(100);
  const before = top(row("lagavulin::b odd"));
  type(" ");
  expect(row("ardbeg::a even")).toBeTruthy();
  expect(top(row("lagavulin::b odd"))).toBe(before);
});

it("doesn't count an open Detail behind the Library bar as on the screen", () => {
  let scrolledPast = () => {};
  vi.stubGlobal("IntersectionObserver", class {
    targets: Element[] = [];
    constructor(callback: (entries: unknown[]) => void) {
      scrolledPast = () => callback(this.targets.map((target) => ({ target, isIntersecting: false, boundingClientRect: { top: -10 } })));
    }
    observe(target: Element) {
      this.targets.push(target);
    }
    disconnect() {}
  });
  const at = show({ search: "odd" });
  act(() => scrolledPast());
  open("ardbeg::t odd");
  at.scrollTo(200);
  expect(top(detail())).toBeGreaterThan(BAR);
  expect(top(detail())).toBeLessThan(SCREEN);
  const held = [...document.querySelectorAll("[id^='library-']")].find((el) => top(el) >= FOOT)!;
  const before = top(held);
  click("Clear search");
  expect(top(held)).toBe(before);
});

it("holds from the top of the page, where Chrome doesn't", () => {
  show(lagavulin);
  const before = top(row("lagavulin::a even"));
  click("Clear search");
  expect(top(row("lagavulin::a even"))).toBe(before);
});

it.each<[string, Partial<FilterState>, () => void]>([
  ["nothing matched", { search: "zzz" }, () => click("Clear search")],
  ["the search gets longer", { search: "l" }, () => type("lagavulin")],
  ["one filter of several goes", { distilleries: ["Lagavulin"], statuses: ["Open"] }, () => click("Remove Lagavulin", page())],
])("leaves the page alone when %s", (_, start, change) => {
  const at = show(start);
  at.scrollTo(100);
  change();
  expect(at.scrolls).toEqual([]);
});
