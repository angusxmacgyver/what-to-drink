import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { applied } from "../test/cascade";
import { contrast, THEMES, rulesOf } from "../test/contrast";
import type { Bottle, WheelFamily } from "../types";
import { appStyles } from "../test/styles";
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
    theme: "Peated",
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

const phone = () =>
  vi.stubGlobal("matchMedia", (query: string) => ({ matches: query.includes("max-width: 640px"), addEventListener: () => {}, removeEventListener: () => {} }));

/** The Grid with nothing open. A Pick opens by itself, so it is closed again. */
async function showGrid({ pick }: { pick?: Bottle } = {}) {
  render(
    <Library bottles={[ten, backup, beastie]} wheel={wheel} filters={emptyFilters()} onFilters={() => {}} onUndo={() => {}} canUndo favorLastThird={false} onFavorLastThird={() => {}} pick={pick ?? null} onPick={() => {}} owner={false} />,
  );
  await userEvent.click(screen.getByRole("button", { name: "Grid" }));
  if (pick) await userEvent.click(one());
}

const one = () => screen.getByRole("button", { name: /^Ardbeg Ten Years Old/ });
const other = () => screen.getByRole("button", { name: /^Ardbeg Wee Beastie/ });

/** Answers for an element as if the pointer were on it, or a tap had just left it hovered. */
function hovered<T>(element: Element, ask: () => T): T {
  const plain = element.matches.bind(element);
  element.matches = (selector: string) => plain(selector.replace(/:hover/g, ""));
  try {
    return ask();
  } finally {
    delete (element as Partial<Element>).matches;
  }
}

/** Asks the same thing closed, closed and hovered, open, and open and hovered. */
async function inEveryState<T>(element: () => Element, ask: () => T): Promise<Record<"closed" | "closedHovered" | "open" | "openHovered", T>> {
  expect(element()).toHaveAttribute("aria-expanded", "false");
  const closed = [ask(), hovered(element(), ask)];
  await userEvent.click(element());
  expect(element()).toHaveAttribute("aria-expanded", "true");
  const open = [ask(), hovered(element(), ask)];
  await userEvent.click(element());
  return { closed: closed[0], closedHovered: closed[1], open: open[0], openHovered: open[1] };
}

const edgeColor = (element: Element, width: number) => applied(element, "border-color", width) ?? applied(element, "border", width)!.replace(/^1px solid /, "");
const shadows = (element: Element, width: number) => applied(element, "box-shadow", width)?.split(/,\s*(?![^(]*\))/) ?? [];

/** Nothing between a name and its card or tile may shorten it. */
function expectWhole(name: Element, card: Element, width: number) {
  for (let at: Element | null = name; at && at !== card.parentElement; at = at.parentElement) {
    expect(applied(at, "white-space", width) ?? "normal").toBe("normal");
    expect(applied(at, "overflow", width) ?? "visible").toBe("visible");
    expect(applied(at, "-webkit-line-clamp", width)).toBeUndefined();
    expect(applied(at, "line-clamp", width)).toBeUndefined();
  }
}

beforeEach(() => {
  const store = new Map<string, string>();
  vi.stubGlobal("localStorage", { getItem: (key: string) => store.get(key) ?? null, setItem: (key: string, value: string) => store.set(key, value), removeItem: (key: string) => store.delete(key) });
  Element.prototype.scrollIntoView ??= () => {};
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe.each([641, 768, 1280])("a card in the Grid at %i", (width) => {
  it("has a Control edge border, 12px padding and 4px corners, and an Identity border while it is open", async () => {
    await showGrid();
    expect(applied(one(), "padding", width)).toBe("var(--space-12)");
    expect(applied(one(), "border-radius", width)).toBe("var(--corner)");
    const edges = await inEveryState(one, () => edgeColor(one(), width));
    expect(edges.closed).toBe("var(--control-edge)");
    expect([edges.open, edges.openHovered]).toEqual(["var(--identity)", "var(--identity)"]);
    expect(edges.closedHovered).not.toBe("var(--identity)");
  });

  it("keeps its own border width, padding and gaps when it is opened, hovered or picked", async () => {
    const size = () => ["border", "border-width", "padding", "gap"].map((property) => applied(one(), property, width));
    await showGrid();
    const { closed, ...others } = await inEveryState(one, size);
    expect(closed[0]).toMatch(/^1px solid/);
    for (const state of Object.values(others)) expect(state).toEqual(closed);
    cleanup();
    await showGrid({ pick: ten });
    for (const state of Object.values(await inEveryState(one, size))) expect(state).toEqual(closed);
  });

  it("rings the Pick outside its border in every state, and rings no other card", async () => {
    const ring = "0 0 0 3px var(--identity)";
    await showGrid({ pick: ten });
    const picked = await inEveryState(one, () => shadows(one(), width));
    const plain = await inEveryState(other, () => shadows(other(), width));
    for (const state of Object.values(picked)) expect(state).toContain(ring);
    for (const shadow of Object.values(plain).flat()) expect(shadow).toMatch(/^inset /);
    // An open Pick keeps the open card's own mark beside its ring.
    expect(plain.open).toHaveLength(1);
    for (const state of [picked.open, picked.openHovered]) expect(state).toEqual([...plain.open, ring]);
  });

  it("gives the Wheel's hub and spokes the color the card is filled with, in every state", async () => {
    await showGrid();
    const picture = () => within(one()).getByRole("img", { name: "Flavor Wheel" });
    const fills = await inEveryState(one, () => [applied(one(), "background", width), applied(picture(), "--surface", width)]);
    for (const [fill, surface] of Object.values(fills)) expect(surface).toBe(fill);
    expect(fills.closed[0]).toBe("var(--raised)");
    expect(fills.closedHovered[0]).toBe("var(--hover)");
  });

  it("centers the Wheel and the details on each other at the foot of the card, in room for three lines of details", async () => {
    await showGrid();
    const wheelPart = within(one()).getByRole("img", { name: "Flavor Wheel" }).parentElement!;
    const details = within(one()).getByText("Age: 10").parentElement!.parentElement!;
    const body = wheelPart.parentElement!;
    expect([...body.children]).toEqual([wheelPart, details]);
    expect(applied(body, "align-items", width)).toBe("center");
    for (const part of [wheelPart, details]) expect(applied(part, "align-self", width) ?? "center").toBe("center");
    expect(one().lastElementChild).toBe(body);
    expect(applied(body, "margin-top", width)).toBe("auto");
    // Three lines of 14px text at 1.45, and the gaps between them.
    expect(parseFloat(applied(body, "min-height", width)!)).toBeGreaterThanOrEqual(3 * 14 * 1.45 + 2 * 2);
  });

  it("shows the whole name", async () => {
    await showGrid();
    expectWhole(within(one()).getByText("Ten Years Old"), one(), width);
  });

  it("opens its Detail across the full row", async () => {
    await showGrid();
    await userEvent.click(one());
    expect(one().nextElementSibling).toHaveClass("detail");
    expect(applied(one().nextElementSibling!, "grid-column", width)).toBe("1 / -1");
  });
});

describe("a card in the Grid", () => {
  it.each([[250, "56px"], [251, "76px"]])("%ipx wide has a Wheel %s across", async (cardWidth, across) => {
    await showGrid();
    const picture = within(one()).getByRole("img", { name: "Flavor Wheel" });
    // A container query measures inside the card's 12px padding and 1px border.
    const inside = cardWidth - 2 * (12 + 1);
    expect([applied(picture, "width", 1280, "", inside), applied(picture, "height", 1280, "", inside)]).toEqual([across, across]);
  });

  it.each(THEMES)("can be read in %s, plain and hovered", async (theme) => {
    await showGrid({ pick: ten });
    const card = within(one());
    const texts = ["Your dram", "Bottle is at: Bar", "Ten Years Old", "Islay · Scotland", "Age: 10"].map((text) => card.getByText(text));
    for (const under of ["var(--raised)", "var(--hover)"]) {
      for (const text of texts) expect(contrast(theme, applied(text, "color", 1280)!.replace("inherit", "var(--text)"), [under])).toBeGreaterThanOrEqual(4.5);
      expect(contrast(theme, "var(--control-edge)", [under])).toBeGreaterThanOrEqual(3);
    }
  });
});

describe.each([320, 375, 812])("a tile in a phone's Grid at %i", (width) => {
  beforeEach(phone);

  it("sits three across with 8px gaps", async () => {
    await showGrid();
    expect(applied(one().parentElement!, "grid-template-columns", width)).toBe("repeat(3, minmax(0, 1fr))");
    expect(applied(one().parentElement!, "gap", width)).toBe("var(--space-8)");
  });

  it("has a 72px Wheel, with the whole name under it at 14px", async () => {
    await showGrid();
    const picture = within(one()).getByRole("img", { name: "Flavor Wheel" });
    const name = within(one()).getByText("Ten Years Old");
    expect(applied(picture, "width", width)).toBe("72px");
    expect(picture.nextElementSibling).toBe(name);
    expect(applied(one(), "flex-direction", width)).toBe("column");
    expect(applied(name, "font-family", width)).toBe("var(--font-serif)");
    expect(applied(name, "font-size", width)).toBe("var(--type-14)");
    expectWhole(name, one(), width);
    expect(applied(name, "overflow-wrap", width)).toBe("anywhere");
  });

  it("has an Identity border while it is open, with the same border width and padding", async () => {
    await showGrid();
    const edges = await inEveryState(one, () => ({ color: edgeColor(one(), width), size: [applied(one(), "border", width), applied(one(), "border-width", width), applied(one(), "padding", width)] }));
    expect(edges.closed.color).toBe("transparent");
    expect([edges.open.color, edges.openHovered.color]).toEqual(["var(--identity)", "var(--identity)"]);
    for (const state of Object.values(edges)) expect(state.size).toEqual(edges.closed.size);
  });

  it("rings the Pick outside its border in every state, and rings no other tile", async () => {
    await showGrid({ pick: ten });
    for (const state of Object.values(await inEveryState(one, () => shadows(one(), width)))) expect(state).toEqual(["0 0 0 2px var(--identity)"]);
    for (const state of Object.values(await inEveryState(other, () => shadows(other(), width)))) expect(state).toEqual([]);
  });

  it("gives the Wheel's hub and spokes the page's color, which shows through the tile in every state", async () => {
    await showGrid();
    const picture = within(one()).getByRole("img", { name: "Flavor Wheel" });
    for (const [fill, surface] of Object.values(await inEveryState(one, () => [applied(one(), "background", width), applied(picture, "--surface", width)]))) {
      expect([fill, surface ?? "var(--page)"]).toEqual(["none", "var(--page)"]);
    }
  });

  it("opens its Detail across the full row", async () => {
    await showGrid();
    await userEvent.click(one());
    expect(one().nextElementSibling).toHaveClass("detail");
    expect(applied(one().nextElementSibling!, "grid-column", width)).toBe("1 / -1");
  });
});

describe("a phone tile that was tapped closed", () => {
  // A touch screen keeps an element hovered after a tap, so a hover border would still mark the tile as open.
  it("takes no border from a hover, except where there is a pointer that hovers", () => {
    const hovered = rulesOf(appStyles(), 375).filter((rule) => rule.selectors.some((selector) => selector.includes(".phone-tile:hover")));
    expect(hovered).toEqual([]);
  });
});
