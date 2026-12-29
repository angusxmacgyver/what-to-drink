import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { Bottle, FilterState, RecentPour } from "../types";
import { emptyFilters } from "../types";
import { Library } from "./Library";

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
const beastie = bottle({ id: "beastie", bottleKey: "ardbeg::beastie", bottling: "Wee Beastie", age: "NAS", abv: 47.4 });

const pour = (bottleId: string, at: string, killShot = false): RecentPour => ({ bottleId, at, killShot });

const phone = () =>
  vi.stubGlobal("matchMedia", (query: string) => ({
    matches: query.includes("max-width: 640px"),
    addEventListener: () => {},
    removeEventListener: () => {},
  }));

type Shown = {
  bottles?: Bottle[];
  recentlyPoured?: RecentPour[];
  graveyard?: Bottle[];
  filters?: FilterState;
  pick?: Bottle | null;
};

const library = ({
  bottles = [ten, beastie],
  recentlyPoured = [],
  graveyard = [],
  filters = emptyFilters(),
  pick = null,
}: Shown = {}) => (
  <Library
    bottles={bottles}
    graveyard={graveyard}
    wheel={[]}
    filters={filters}
    onFilters={() => {}}
    onUndo={() => {}}
    canUndo={false}
    favorLastThird={false}
    onFavorLastThird={() => {}}
    pick={pick}
    onPick={() => {}}
    owner={false}
    recentlyPoured={recentlyPoured}
  />
);

const show = (options?: Shown) => render(library(options));

const showGrid = async (options?: Shown) => {
  show(options);
  await userEvent.click(screen.getByRole("button", { name: "Grid" }));
};

const row = (name: RegExp) => screen.getByRole("button", { name });

beforeEach(() => {
  const store = new Map<string, string>();
  vi.stubGlobal("localStorage", {
    getItem: (key: string) => store.get(key) ?? null,
    setItem: (key: string, value: string) => store.set(key, value),
    removeItem: (key: string) => store.delete(key),
  });
  Element.prototype.scrollIntoView ??= () => {};
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("Last Poured on the List", () => {
  it("shows the words on the expression that gave the newest dram, and on no other", () => {
    show({
      recentlyPoured: [pour("ten", "2026-12-28T20:00:00.000Z"), pour("beastie", "2026-12-27T20:00:00.000Z")],
    });
    expect(within(row(/Ten Years Old/)).getByText("Last poured")).toBeTruthy();
    expect(within(row(/Wee Beastie/)).queryByText("Last poured")).toBeNull();
  });

  it("keeps Last poured when every remaining bottle of that expression is closed", () => {
    const killed = bottle({ id: "killed", status: "Killed", killShot: true, dateEmptied: "2026-12-28" });
    const closed = bottle({ id: "backup", status: "Closed", location: "Crate" });
    show({
      bottles: [closed, beastie],
      graveyard: [killed],
      recentlyPoured: [pour("killed", "2026-12-28T20:00:00.000Z", true)],
    });
    expect(within(row(/Ten Years Old/)).getByText("Last poured")).toBeTruthy();
    expect(within(row(/Wee Beastie/)).queryByText("Last poured")).toBeNull();
  });

  it("keeps Last poured on a closed bottle that is still in the Library", () => {
    show({
      bottles: [bottle({ status: "Closed" }), beastie],
      recentlyPoured: [pour("ten", "2026-12-28T20:00:00.000Z")],
    });
    expect(within(row(/Ten Years Old/)).getByText("Last poured")).toBeTruthy();
  });

  it("moves Last poured to the expression just poured", () => {
    const first = [pour("ten", "2026-12-27T20:00:00.000Z")];
    const { rerender } = show({ recentlyPoured: first });
    expect(within(row(/Ten Years Old/)).getByText("Last poured")).toBeTruthy();
    rerender(library({ recentlyPoured: [pour("beastie", "2026-12-28T20:00:00.000Z"), ...first] }));
    expect(within(row(/Wee Beastie/)).getByText("Last poured")).toBeTruthy();
    expect(within(row(/Ten Years Old/)).queryByText("Last poured")).toBeNull();
  });

  it("shows no Last poured when no dram has been recorded", () => {
    show();
    expect(screen.queryByText("Last poured")).toBeNull();
  });

  it("shows no Last poured when the newest dram's expression has left the Library", () => {
    const killed = bottle({
      id: "killed",
      bottleKey: "lagavulin::16",
      distillery: "Lagavulin",
      bottling: "16",
      status: "Killed",
      killShot: true,
    });
    show({
      graveyard: [killed],
      recentlyPoured: [pour("killed", "2026-12-28T20:00:00.000Z", true), pour("ten", "2026-12-27T20:00:00.000Z")],
    });
    expect(screen.queryByText("Last poured")).toBeNull();
  });

  it("takes Last poured with an expression a search hides", () => {
    show({
      recentlyPoured: [pour("ten", "2026-12-28T20:00:00.000Z")],
      filters: { ...emptyFilters(), search: "Wee Beastie" },
    });
    const list = document.querySelector(".list");
    if (!(list instanceof HTMLElement)) throw new Error("the List is missing");
    expect(within(list).getByRole("button", { name: /Wee Beastie/ })).toBeTruthy();
    expect(within(list).queryByRole("button", { name: /Ten Years Old/ })).toBeNull();
    expect(screen.queryByText("Last poured")).toBeNull();
  });

  it("takes Last poured with an expression a filter hides", () => {
    const sixteen = bottle({ id: "sixteen", bottleKey: "lagavulin::16", distillery: "Lagavulin", bottling: "16", status: "Closed" });
    show({
      bottles: [ten, sixteen],
      recentlyPoured: [pour("ten", "2026-12-28T20:00:00.000Z")],
      filters: { ...emptyFilters(), statuses: ["Closed"] },
    });
    expect(screen.getByRole("button", { name: /16/ })).toBeTruthy();
    expect(screen.queryByText("Last poured")).toBeNull();
  });

  it("keeps Last poured on the header of an opened row, and off the Detail's bottle lines", async () => {
    const backup = bottle({ id: "backup", status: "Closed", location: "Crate" });
    show({ bottles: [ten, backup], recentlyPoured: [pour("ten", "2026-12-28T20:00:00.000Z")] });
    await userEvent.click(row(/Ten Years Old/));
    expect(within(row(/Ten Years Old/)).getByText("Last poured")).toBeTruthy();
    const lines = document.querySelectorAll(".bottle-splits li");
    expect(lines.length).toBeGreaterThan(0);
    for (const line of lines) expect(line).not.toHaveTextContent("Last poured");
  });

  it("still shows the stock count and Your dram on a marked row", () => {
    const backup = bottle({ id: "backup", status: "Closed", location: "Crate" });
    show({
      bottles: [ten, backup],
      pick: ten,
      recentlyPoured: [pour("ten", "2026-12-28T20:00:00.000Z")],
    });
    const header = row(/Ten Years Old/);
    expect(within(header).getByText("×2")).toBeTruthy();
    expect(within(header).getByText(/Your dram/)).toBeTruthy();
    expect(within(header).getByText("Last poured")).toBeTruthy();
  });

  it("includes Last poured in a marked row's accessible name", () => {
    show({ recentlyPoured: [pour("ten", "2026-12-28T20:00:00.000Z")] });
    expect(row(/Ten Years Old/)).toHaveAccessibleName(/Last poured/);
    expect(row(/Wee Beastie/)).not.toHaveAccessibleName(/Last poured/);
  });

  it("shows Last poured on that expression's phone List row, and in its accessible name", () => {
    phone();
    show({ recentlyPoured: [pour("ten", "2026-12-28T20:00:00.000Z")] });
    const line = screen.getByRole("button", { name: /Ten Years Old/ });
    expect(within(line).getByText("Last poured")).toBeTruthy();
    expect(line).toHaveAccessibleName(/Last poured/);
    expect(screen.getByRole("button", { name: /Wee Beastie/ })).not.toHaveAccessibleName(/Last poured/);
  });
});

describe("Last Poured on the Grid", () => {
  it("shows the words on the card for the expression that gave the newest dram, and on no other", async () => {
    await showGrid({
      recentlyPoured: [pour("ten", "2026-12-28T20:00:00.000Z"), pour("beastie", "2026-12-27T20:00:00.000Z")],
    });
    expect(within(row(/Ten Years Old/)).getByText("Last poured")).toBeTruthy();
    expect(within(row(/Wee Beastie/)).queryByText("Last poured")).toBeNull();
  });

  it("shows the words on that expression's phone tile, and on no other", async () => {
    phone();
    await showGrid({
      recentlyPoured: [pour("ten", "2026-12-28T20:00:00.000Z"), pour("beastie", "2026-12-27T20:00:00.000Z")],
    });
    expect(within(row(/Ten Years Old/)).getByText("Last poured")).toBeTruthy();
    expect(within(row(/Wee Beastie/)).queryByText("Last poured")).toBeNull();
  });

  it("keeps Last poured on an opened card, and off the Detail's bottle lines", async () => {
    const backup = bottle({ id: "backup", status: "Closed", location: "Crate" });
    await showGrid({ bottles: [ten, backup], recentlyPoured: [pour("ten", "2026-12-28T20:00:00.000Z")] });
    await userEvent.click(row(/Ten Years Old/));
    expect(within(row(/Ten Years Old/)).getByText("Last poured")).toBeTruthy();
    const lines = document.querySelectorAll(".bottle-splits li");
    expect(lines.length).toBeGreaterThan(0);
    for (const line of lines) expect(line).not.toHaveTextContent("Last poured");
  });

  it("still shows Your dram at the top of a marked card", async () => {
    await showGrid({ pick: ten, recentlyPoured: [pour("ten", "2026-12-28T20:00:00.000Z")] });
    const card = row(/Ten Years Old/);
    const dram = within(card).getByText("Your dram");
    expect(dram.compareDocumentPosition(within(card).getByText("Ten Years Old")) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(within(card).getByText("Last poured")).toBeTruthy();
  });

  it("still shows the stock count on a marked card, with and without Your dram", async () => {
    const backup = bottle({ id: "backup", status: "Closed", location: "Crate" });
    const poured = [pour("ten", "2026-12-28T20:00:00.000Z")];
    await showGrid({ bottles: [ten, backup], recentlyPoured: poured });
    expect(within(row(/Ten Years Old/)).getByText("×2")).toBeTruthy();
    cleanup();
    await showGrid({ bottles: [ten, backup], pick: ten, recentlyPoured: poured });
    const card = row(/Ten Years Old/);
    expect(within(card).getByText("×2")).toBeTruthy();
    expect(within(card).getByText("Your dram")).toBeTruthy();
  });

  it("includes Last poured in a marked card's accessible name", async () => {
    await showGrid({ recentlyPoured: [pour("ten", "2026-12-28T20:00:00.000Z")] });
    expect(row(/Ten Years Old/)).toHaveAccessibleName(/Last poured/);
    expect(row(/Wee Beastie/)).not.toHaveAccessibleName(/Last poured/);
  });

  it("includes Last poured in a marked phone tile's accessible name", async () => {
    phone();
    await showGrid({ recentlyPoured: [pour("ten", "2026-12-28T20:00:00.000Z")] });
    expect(row(/Ten Years Old/)).toHaveAccessibleName(/Last poured/);
    expect(row(/Wee Beastie/)).not.toHaveAccessibleName(/Last poured/);
  });
});
