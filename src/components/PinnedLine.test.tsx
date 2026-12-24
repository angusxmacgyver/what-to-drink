import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { applied } from "../test/cascade";
import type { Bottle, WheelFamily } from "../types";
import { emptyFilters } from "../types";
import { Library } from "./Library";

const wheel: WheelFamily[] = [{ name: "Peaty", color: "Green", subgroups: [{ name: "Medicinal", descriptors: ["iodine"] }] }];

const bottle = (overrides: Partial<Bottle>): Bottle => ({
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
  theme: "Peated",
  wheelFamilies: ["Peaty"],
  wheelSubgroups: ["Medicinal"],
  wheelDescriptors: ["IODINE"],
  primaryCask: [],
  secondaryCask: [],
  atApartment: false,
  country: "Scotland",
  dateEmptied: "",
  smws: { smwsUrl: "https://example.com/ten" } as Bottle["smws"],
  drams: [],
  lastThird: false,
  killShot: false,
  ...overrides,
});

const ten = bottle({});
const caol = bottle({ id: "caol", bottleKey: "caol-ila::twelve", distillery: "Caol Ila", bottling: "Twelve" });
const beastie = bottle({ id: "beastie", bottleKey: "ardbeg::beastie", bottling: "Wee Beastie", age: "NAS", abv: 47.4 });

type Layout = "List" | "Grid";
const LAYOUTS: Layout[] = ["List", "Grid"];

const viewport = (phone: boolean) =>
  vi.stubGlobal("matchMedia", (query: string) => ({ matches: phone && query.includes("max-width: 640px"), addEventListener: () => {}, removeEventListener: () => {} }));

const library = (pick: Bottle | null = null, landedId: string | null = null) => (
  <Library bottles={[ten, beastie, caol]} wheel={wheel} filters={emptyFilters()} onFilters={() => {}} onUndo={() => {}} canUndo favorLastThird={false} onFavorLastThird={() => {}} pick={pick} onPick={() => {}} landedId={landedId} owner={false} />
);

async function show(layout: Layout) {
  render(library());
  await userEvent.click(screen.getByRole("button", { name: layout }));
}

/** What opens an expression: its row's line in the List, its tile in the Grid. */
const opener = (name = "Ardbeg Ten Years Old") => screen.getByRole("button", { name });
/** The line of the open expression. The List's opener is that line; the Grid's Detail has one of its own. */
const line = (layout: Layout, name = "Ardbeg Ten Years Old") => (layout === "List" ? opener(name) : screen.getByRole("button", { name: `Close ${name}` }));
const banner = (distillery = "Ardbeg") => screen.getByRole("heading", { name: distillery }).parentElement!;
const detailText = () => screen.queryByText("Region");

/** A stand-in for ResizeObserver that lets the test say when an element has changed size. */
const watcher = (watching: Map<Element, () => void>) =>
  class {
    callback: (entries: unknown[]) => void;
    constructor(callback: (entries: unknown[]) => void) {
      this.callback = callback;
    }
    observe(target: Element) {
      watching.set(target, () => this.callback([{ target, borderBoxSize: [{ blockSize: 0, inlineSize: 0 }] }]));
    }
    disconnect() {}
  };

const PHONES = [320, 375, 640, 812];

beforeEach(() => {
  const store = new Map<string, string>();
  vi.stubGlobal("localStorage", { getItem: (key: string) => store.get(key) ?? null, setItem: (key: string, value: string) => store.set(key, value), removeItem: (key: string) => store.delete(key) });
  Element.prototype.scrollIntoView ??= () => {};
  viewport(true);
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe.each(LAYOUTS)("the pinned line in a phone's %s", (layout) => {
  it("shows the expression's name and facts, and says which expression it closes and that it is expanded", async () => {
    await show(layout);
    await userEvent.click(opener());
    const pinned = line(layout);
    expect(within(pinned).getByText("Ten Years Old")).toBeTruthy();
    expect(within(pinned).getByText("10y · 46%")).toBeTruthy();
    expect(pinned).toHaveAttribute("aria-expanded", "true");
    expect(pinned).toHaveAccessibleName(/Ardbeg Ten Years Old$/);
    expect(opener()).toHaveAttribute("aria-expanded", "true");
  });

  it("stays under the banner, below the Library header, only while the Detail is open", async () => {
    await show(layout);
    for (const width of PHONES) expect(applied(opener(), "position", width)).not.toBe("sticky");
    await userEvent.click(opener());
    for (const width of PHONES) {
      expect(applied(line(layout), "position", width)).toBe("sticky");
      expect(applied(line(layout), "top", width)).toBe("calc(var(--library-head-h, 0px) + var(--banner-h, 0px))");
    }
    // The banner is at the side here, so only the Library header is above the line.
    expect(applied(line(layout), "top", 961)).toBe("var(--library-head-h, 0px)");
    // Nothing between the line and the page may scroll by itself, or the line would stay with that instead.
    for (let at = line(layout).parentElement; at; at = at.parentElement) expect(applied(at, "overflow", 375) ?? "visible").toMatch(/^(visible|clip)$/);
  });

  it("follows the banner's measured height as it changes, and another distillery's when its expression opens", async () => {
    const watching = new Map<Element, () => void>();
    vi.stubGlobal("ResizeObserver", watcher(watching));
    const heights = { Ardbeg: 34.8, "Caol Ila": 80.4 };
    vi.spyOn(Element.prototype, "getBoundingClientRect").mockImplementation(function (this: Element) {
      const name = this.querySelector(":scope > h2")?.textContent as keyof typeof heights;
      return new DOMRect(0, 0, 375, heights[name] ?? 0);
    });
    await show(layout);
    await userEvent.click(opener());
    expect(applied(line(layout), "--banner-h", 375)).toBe("34.8px");
    heights.Ardbeg = 57.6;
    act(() => watching.get(banner())!());
    expect(applied(line(layout), "--banner-h", 375)).toBe("57.6px");
    await userEvent.click(opener("Caol Ila Twelve"));
    expect(applied(line(layout, "Caol Ila Twelve"), "--banner-h", 375)).toBe("80.4px");
  });

  it("covers the Detail with a solid fill and lies under the banner", async () => {
    await show(layout);
    await userEvent.click(opener());
    const level = (element: Element, pseudo: "" | "::after" = "") => Number(applied(element, "z-index", 375, pseudo) ?? 0);
    expect(applied(line(layout), "background", 375)).toBe("var(--raised)");
    expect(level(line(layout))).toBeGreaterThan(0);
    expect(level(line(layout))).toBeLessThan(level(banner()));
  });

  it("runs past the text on both sides, to the edges of the opened row or Detail", async () => {
    await show(layout);
    await userEvent.click(opener());
    const px = (value?: string) => Number(value?.match(/--space-(\d+)/)?.[1] ?? NaN);
    for (const width of PHONES) {
      const box = applied(line(layout).parentElement!, layout === "List" ? "padding-inline" : "padding", width)!;
      const inset = Number(box.match(/--space-(\d+)/)![1]);
      const margin = applied(line(layout), layout === "List" ? "margin-inline" : "margin", width)!;
      expect(margin).toContain(`calc(-1 * var(--space-${inset}))`);
      expect(applied(line(layout), "width", width)).toBe(`calc(100% + 2 * var(--space-${inset}))`);
      expect(px(applied(line(layout), "padding-inline", width))).toBe(inset);
    }
  });

  it("draws its focus ring inside itself, and keeps what the keyboard reaches in the Detail clear of it", async () => {
    await show(layout);
    await userEvent.click(opener());
    act(() => line(layout).focus());
    expect(applied(line(layout), "outline-offset", 375)).toBe("-3px");
    const link = screen.getByRole("link", { name: "Society listing" });
    act(() => link.focus());
    const margin = applied(link, "scroll-margin-top", 375)!;
    expect(margin).toContain("var(--library-head-h, 0px) + var(--banner-h, 0px)");
    // A name on three lines, its facts, the line's padding, and the ring's 5px.
    expect(Number(margin.match(/(\d+)px\)$/)![1])).toBeGreaterThanOrEqual(3 * 18 * 1.2 + 14 * 1.45 + 8 + 5);
  });

  it("takes no fill from a hover, which a touch screen would leave after the tap that opened it", async () => {
    await show(layout);
    await userEvent.click(opener());
    const plain = line(layout).matches.bind(line(layout));
    line(layout).matches = (selector: string) => plain(selector.replace(/:hover/g, ""));
    expect(applied(line(layout), "background", 375)).toBe("var(--raised)");
  });

  it("leaves with the Detail: it belongs to the opened expression alone", async () => {
    await show(layout);
    await userEvent.click(opener());
    const box = line(layout).parentElement!;
    expect(box).toContainElement(detailText());
    expect(box).not.toContainElement(opener("Ardbeg Wee Beastie"));
  });
});

it.each(LAYOUTS)("has no pinned line on wider screens, in the %s", async (layout) => {
  viewport(false);
  await show(layout);
  const name = /Ten Years Old/;
  await userEvent.click(screen.getByRole("button", { name }));
  expect(detailText()).toBeTruthy();
  expect(screen.getAllByRole("button", { name })).toHaveLength(1);
  const buttons = screen.getAllByRole("button");
  for (const width of [641, 768, 1280]) for (const button of buttons) expect(applied(button, "position", width)).not.toBe("sticky");
});

/**
 * A page with real positions: a 53px Library header at the top of a 700px screen, then one distillery whose banner
 * wraps to 58px, 8px of room, its two expressions, and an opened Detail 900px tall. Sticky parts stick, and the page can't scroll
 * past its end.
 */
function layOut({ after = 2000, side = false } = {}) {
  const HEAD = 53, BANNER = 58, GROUP = 300, ROW = 64, SCREEN = 700;
  let y = 0;
  const scrolls: ScrollToOptions[] = [];
  const open = () => document.querySelector("[aria-expanded='true']");
  const detail = () => (detailText() ? 900 : 0);
  const first = (side ? GROUP : GROUP + BANNER) + 8;
  const end = () => first + 2 * ROW + detail();
  const at = () => Math.min(y, Math.max(0, end() + after - SCREEN));
  const place = (top: number, height: number, left = 0) => new DOMRect(left, top - at(), 300, height);
  vi.spyOn(Element.prototype, "getBoundingClientRect").mockImplementation(function (this: Element) {
    if (this === banner()) return new DOMRect(0, Math.min(Math.max(GROUP - at(), HEAD), end() - at() - BANNER), 206, BANNER);
    if (this.contains(screen.getByRole("heading", { name: "The Library" })) && !this.contains(banner())) return new DOMRect(0, 0, 300, HEAD);
    const left = side ? 206 : 0;
    if (this.id === "library-ardbeg::ten") return place(first, ROW + (this.tagName === "ARTICLE" ? detail() : 0), left);
    if (this.id === "library-ardbeg::beastie") {
      const opened = open()?.closest("[id]")?.id === "library-ardbeg::beastie";
      return place(first + ROW + (opened ? 0 : detail()), ROW, left);
    }
    return new DOMRect();
  });
  const move = (to: number) => (y = Math.max(0, to));
  vi.spyOn(Element.prototype, "scrollIntoView").mockImplementation(function (this: Element) {
    const { top, height } = this.getBoundingClientRect();
    move(at() + top + height / 2 - SCREEN / 2);
  });
  vi.stubGlobal("scrollBy", (options: ScrollToOptions) => {
    scrolls.push(options);
    move(at() + options.top!);
  });
  return {
    scrolls,
    scrollTo: move,
    screen: SCREEN,
    end,
    first,
    top: (name?: string) => document.getElementById(name ?? "library-ardbeg::ten")!.getBoundingClientRect().top,
    underBanner: side ? HEAD : HEAD + BANNER,
  };
}

/** Every way to close a Detail from inside it, or from the keyboard. */
const CLOSES: [string, Layout, () => Promise<unknown>][] = [
  ["a tap on the line", "List", () => userEvent.click(line("List"))],
  ["a tap on the line", "Grid", () => userEvent.click(line("Grid"))],
  ["Escape", "List", () => userEvent.keyboard("{Escape}")],
  ["Escape", "Grid", () => userEvent.keyboard("{Escape}")],
  ["a tap on the Characteristics", "List", () => userEvent.click(screen.getByText("Characteristics"))],
];

describe.each(CLOSES)("closing with %s in a phone's %s", (_, layout, close) => {
  // The List's line holds still as it closes. A tile stops clear of the banner, which would cut its ring.
  const clear = layout === "Grid" ? 8 : 0;

  it("brings the expression back to just below the banner when it had scrolled under it, at once", async () => {
    await show(layout);
    await userEvent.click(opener());
    const page = layOut();
    page.scrollTo(800);
    await close();
    expect(detailText()).toBeNull();
    expect(page.top()).toBe(page.underBanner + clear);
    expect(banner().getBoundingClientRect().bottom).toBe(page.underBanner);
    expect(page.scrolls.map((scroll) => scroll.behavior)).toEqual(["instant"]);
  });

  it("brings it back when only its edge had slipped under", async () => {
    await show(layout);
    await userEvent.click(opener());
    const page = layOut();
    page.scrollTo(page.first - page.underBanner + 5);
    await close();
    expect(page.top()).toBe(page.underBanner + clear);
  });

  it("brings it back from the very end of the Detail, where the next distillery is pushing the banner out", async () => {
    await show(layout);
    await userEvent.click(opener("Ardbeg Ten Years Old"));
    const page = layOut();
    page.scrollTo(page.end() - 80);
    expect(banner().getBoundingClientRect().bottom).toBeLessThan(page.underBanner);
    await close();
    expect(page.top()).toBe(page.underBanner + clear);
  });

  it("doesn't scroll when the expression was in view", async () => {
    await show(layout);
    await userEvent.click(opener());
    const page = layOut();
    for (const scrolled of [0, 100, page.first - page.underBanner]) {
      if (!detailText()) await userEvent.click(opener());
      page.scrollTo(scrolled);
      const before = page.top();
      await close();
      expect(detailText()).toBeNull();
      expect(page.top()).toBe(before);
    }
    expect(page.scrolls).toEqual([]);
  });

  it("lands under the Library header alone where the banner is at the side", async () => {
    await show(layout);
    await userEvent.click(opener());
    const page = layOut({ side: true });
    page.scrollTo(800);
    await close();
    expect(page.top()).toBe(page.underBanner + clear);
  });
});

describe.each(LAYOUTS)("focus after closing, in a phone's %s", (layout) => {
  const focused = async (press: () => Promise<void>) => {
    await show(layout);
    await userEvent.click(opener());
    opener().blur();
    const focus = vi.spyOn(HTMLElement.prototype, "focus");
    await press();
    expect(detailText()).toBeNull();
    expect(opener()).toHaveFocus();
    expect(opener()).toHaveAttribute("aria-expanded", "false");
    return focus.mock.calls;
  };

  it("is on the row or tile after its line is pressed, without scrolling the page", async () => {
    const calls = await focused(async () => {
      line(layout).focus({ preventScroll: true });
      await userEvent.keyboard("{Enter}");
    });
    for (const [options] of calls) expect(options).toEqual({ preventScroll: true });
  });

  it("is on the row or tile after Escape is pressed inside the Detail, without scrolling the page", async () => {
    const calls = await focused(async () => {
      screen.getByRole("link", { name: "Society listing" }).focus({ preventScroll: true });
      await userEvent.keyboard("{Escape}");
    });
    for (const [options] of calls) expect(options).toEqual({ preventScroll: true });
  });

  it("is on the row or tile after a tap that focused nothing, as in Safari", async () => {
    await focused(async () => {
      fireEvent.click(line(layout));
    });
  });

  it("stays where it was when it was outside the Detail", async () => {
    await show(layout);
    await userEvent.click(opener());
    opener("Ardbeg Wee Beastie").focus();
    await userEvent.keyboard("{Escape}");
    expect(detailText()).toBeNull();
    expect(opener("Ardbeg Wee Beastie")).toHaveFocus();
  });
});

it.each(LAYOUTS)("opens one expression at a time, with one pinned line, in a phone's %s", async (layout) => {
  await show(layout);
  await userEvent.click(opener());
  await userEvent.click(opener("Ardbeg Wee Beastie"));
  expect(screen.getAllByText("Region")).toHaveLength(1);
  expect(opener()).toHaveAttribute("aria-expanded", "false");
  expect(line(layout, "Ardbeg Wee Beastie")).toHaveAttribute("aria-expanded", "true");
  expect(screen.getAllByRole("button").filter((button) => applied(button, "position", 375) === "sticky")).toEqual([line(layout, "Ardbeg Wee Beastie")]);
});

describe.each(LAYOUTS)("opening an expression below an open one, in a phone's %s", (layout) => {
  it("holds the one that was tapped still, though the Detail above it goes", async () => {
    await show(layout);
    await userEvent.click(opener());
    const page = layOut();
    page.scrollTo(1000);
    const before = page.top("library-ardbeg::beastie");
    await userEvent.click(opener("Ardbeg Wee Beastie"));
    expect(line(layout, "Ardbeg Wee Beastie")).toHaveAttribute("aria-expanded", "true");
    expect(page.top("library-ardbeg::beastie")).toBe(before);
    expect(page.scrolls.map((scroll) => scroll.behavior)).toEqual(["instant"]);
  });

  it("doesn't scroll when nothing was open", async () => {
    await show(layout);
    const page = layOut();
    await userEvent.click(opener("Ardbeg Wee Beastie"));
    expect(page.scrolls).toEqual([]);
  });
});

it("covers the page's margins beside the Library header and the banner, where an opened row's fill would show", async () => {
  await show("List");
  await userEvent.click(opener());
  const head = screen.getByRole("heading", { name: "The Library" }).closest("header")!.firstElementChild!;
  for (const width of [320, 375, 640, 812]) {
    // As wide as the opened row reaches past the page's margin.
    expect(applied(opener().parentElement!, "margin-inline", width)).toBe("calc(-1 * var(--space-24))");
    for (const element of [head, banner()]) {
      expect(applied(element, "box-shadow", width)).toBe("calc(-1 * var(--space-24)) 0 var(--page), var(--space-24) 0 var(--page)");
    }
  }
});

it("marks the Pick on the pinned line in a phone's Grid, once its tile has scrolled away, and on no other line", async () => {
  localStorage.setItem("what-to-drink-library-layout", "grid");
  render(library(ten));
  expect(applied(line("Grid"), "box-shadow", 375)).toBe("inset 3px 0 0 var(--identity), 0 1px 0 var(--hairline)");
  await userEvent.click(opener("Ardbeg Wee Beastie"));
  expect(applied(line("Grid", "Ardbeg Wee Beastie"), "box-shadow", 375)).toBe("0 1px 0 var(--hairline)");
});

it("doesn't scroll on closing on a wider screen, as before", async () => {
  viewport(false);
  await show("List");
  const row = () => screen.getByRole("button", { name: /Ten Years Old/ });
  await userEvent.click(row());
  const page = layOut();
  page.scrollTo(800);
  await userEvent.keyboard("{Escape}");
  expect(detailText()).toBeNull();
  expect(page.scrolls).toEqual([]);
});

describe.each(LAYOUTS)("a Pick in a phone's %s, with its long Detail open", (layout) => {
  beforeEach(() => {
    localStorage.setItem("what-to-drink-library-layout", layout.toLowerCase());
    // With reduced motion the Detail opens first and the page scrolls after.
    vi.stubGlobal("matchMedia", (query: string) => ({ matches: /reduced-motion|max-width: 640px/.test(query), addEventListener: () => {}, removeEventListener: () => {} }));
  });

  const inView = (page: ReturnType<typeof layOut>) => {
    expect(line(layout)).toHaveAttribute("aria-expanded", "true");
    expect(page.top()).toBeGreaterThanOrEqual(page.underBanner);
    expect(page.top()).toBeLessThan(page.screen / 2);
  };

  it("shows from its row or tile when it is revealed", async () => {
    const page = layOut();
    const { rerender } = render(library());
    rerender(library(null, "ten"));
    await vi.waitFor(() => expect(page.top()).not.toBe(page.first));
    inView(page);
  });

  it("shows from its row or tile when the guest comes back to the Library", () => {
    const page = layOut();
    render(library(ten));
    inView(page);
  });
});
