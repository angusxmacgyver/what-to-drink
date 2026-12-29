import { act, cleanup, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import App from "./App";
import { emptyFilters } from "./types";
import { stageFancyVisit } from "./lib/fancy";
import { saveLibraryLayout } from "./lib/store";
import { visitBottle, visitCatalog } from "./test/visitCatalog";
import * as XLSX from "xlsx";

function mockDeviceStorage() {
  const local = new Map<string, string>();
  const session = new Map<string, string>();
  vi.stubGlobal("localStorage", {
    getItem: (key: string) => local.get(key) ?? null,
    setItem: (key: string, value: string) => local.set(key, value),
    removeItem: (key: string) => local.delete(key),
  });
  vi.stubGlobal("sessionStorage", {
    getItem: (key: string) => session.get(key) ?? null,
    setItem: (key: string, value: string) => session.set(key, value),
    removeItem: (key: string) => session.delete(key),
  });
}

function seedVisitCatalog() {
  localStorage.setItem("what-to-drink-catalog", JSON.stringify(visitCatalog));
}

function topNav() {
  return within(screen.getByRole("navigation"));
}

function filterDrawer() {
  return within(screen.getByRole("dialog", { name: "Filters" }));
}

async function goLibrary(user: ReturnType<typeof userEvent.setup>) {
  await user.click(topNav().getByRole("button", { name: "The Library" }));
}

async function openFilters(user: ReturnType<typeof userEvent.setup>) {
  const panel = screen.getByRole("heading", { level: 1 }).closest("section")!;
  await user.click(within(panel).getByRole("button", { name: /^Filters/ }));
}

async function pickFlavorFamily(user: ReturnType<typeof userEvent.setup>, family: string) {
  await user.click(filterDrawer().getByRole("button", { name: new RegExp(`^${family}`) }));
}

async function closeFilters(user: ReturnType<typeof userEvent.setup>) {
  await user.keyboard("{Escape}");
}

async function typeSearch(user: ReturnType<typeof userEvent.setup>, text: string) {
  await user.type(filterDrawer().getByPlaceholderText("Distillery, expression, code…"), text);
}

function filtersBadgeCount(panel: ReturnType<typeof within>) {
  const button = panel.getByRole("button", { name: /^Filters/ });
  return button.querySelector(".filters-badge")?.textContent ?? null;
}

function libraryCountsText() {
  return within(screen.getByRole("heading", { name: "The Library" }).closest("section")!).getByText(
    /\d+ expressions · \d+ bottles/,
  ).textContent;
}

function libraryPanel() {
  return within(screen.getByRole("heading", { name: "The Library" }).closest("section")!);
}

describe("the navigation", () => {
  beforeEach(() => {
    mockDeviceStorage();
    seedVisitCatalog();
    vi.stubGlobal("fetch", vi.fn(async () => new Response("no", { status: 404 })));
  });

  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
  });

  it("opens Flavor from the navigation, after Analytics", async () => {
    const user = userEvent.setup();
    render(<App />);
    expect(topNav().getAllByRole("button").map((item) => item.textContent)).toEqual(["The Library", "Graveyard", "Analytics", "Flavor"]);
    await user.click(topNav().getByRole("button", { name: "Flavor" }));
    expect(screen.getByRole("heading", { level: 1, name: "Flavor" })).toBeVisible();
    expect(topNav().getByRole("button", { name: "Flavor" })).toHaveClass("on");
  });
});

describe("Recently poured", () => {
  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
  });

  it("shows the shared cellar's latest 25 drams, newest first, and not this browser's", async () => {
    const pour = (bottleId: string, minute: number) => ({
      bottleId,
      at: new Date(Date.UTC(2026, 11, 26, 2, minute)).toISOString(),
      killShot: false,
    });
    const shared = [pour("house-sweet", 40), ...Array.from({ length: 25 }, (_, i) => pour("house-smoke", 30 - i))];
    mockDeviceStorage();
    localStorage.setItem("what-to-drink-catalog", JSON.stringify({ ...visitCatalog, recentlyPoured: [pour("apt-smoke", 50)] }));
    vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify({ ...visitCatalog, recentlyPoured: shared }))));
    const user = userEvent.setup();
    render(<App />);
    await user.click(topNav().getByRole("button", { name: "Analytics" }));
    const section = within(screen.getByRole("heading", { name: "Recently poured" }).closest("article")!);
    await waitFor(() => expect(section.getAllByRole("listitem")).toHaveLength(25));
    const lines = section.getAllByRole("listitem").map((line) => line.textContent);
    expect(lines[0]).toMatch(/^Glendronach 12 /);
    expect(lines.slice(1).every((line) => line!.startsWith("Ardbeg 10 "))).toBe(true);
    const times = section.getAllByRole("listitem").map((line) => line.querySelector("time")!.dateTime);
    expect(times).toEqual([...times].sort().reverse());
  });
});

describe("one visit: the Library filters", () => {
  beforeEach(() => {
    mockDeviceStorage();
    seedVisitCatalog();
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new TypeError("offline")));
    vi.stubGlobal(
      "matchMedia",
      vi.fn().mockImplementation(() => ({ matches: false, addEventListener: () => {}, removeEventListener: () => {} })),
    );
  });

  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
  });

  it("narrows the Library to one Place at a time, shown only in the drawer, and shows the whole cellar again when removed", async () => {
    vi.stubGlobal(
      "matchMedia",
      vi.fn().mockImplementation((query: string) => ({
        matches: query.includes("prefers-reduced-motion"),
        addEventListener: () => {},
        removeEventListener: () => {},
      })),
    );
    const user = userEvent.setup();
    render(<App />);

    await goLibrary(user);
    expect(libraryCountsText()).toBe("5 expressions · 5 bottles");

    await openFilters(user);
    await user.click(filterDrawer().getByRole("button", { name: /^House/, pressed: false }));
    expect(libraryCountsText()).toBe("4 expressions · 4 bottles");

    await user.click(filterDrawer().getByRole("button", { name: /^Apartment/, pressed: false }));
    expect(filterDrawer().getByRole("button", { name: /^House/, pressed: false })).toBeTruthy();
    expect(libraryCountsText()).toBe("1 expressions · 1 bottles");
    await closeFilters(user);
    expect(filtersBadgeCount(libraryPanel())).toBe("1");
    expect(libraryPanel().queryByRole("button", { name: "Remove Apartment" })).toBeNull();
    expect(libraryPanel().queryByRole("button", { name: "Clear all" })).toBeNull();

    await openFilters(user);
    await user.click(filterDrawer().getByRole("button", { name: "Remove Apartment" }));
    expect(libraryCountsText()).toBe("5 expressions · 5 bottles");
  });

  it("keeps Place when the Library page's Clear all clears the other filters", async () => {
    vi.stubGlobal(
      "matchMedia",
      vi.fn().mockImplementation((query: string) => ({
        matches: query.includes("prefers-reduced-motion"),
        addEventListener: () => {},
        removeEventListener: () => {},
      })),
    );
    const user = userEvent.setup();
    render(<App />);

    await goLibrary(user);
    await openFilters(user);
    await user.click(filterDrawer().getByRole("button", { name: /^House/, pressed: false }));
    await pickFlavorFamily(user, "Sweet");
    expect(libraryCountsText()).toBe("2 expressions · 2 bottles");
    await closeFilters(user);

    await user.click(libraryPanel().getByRole("button", { name: "Clear all" }));
    expect(libraryCountsText()).toBe("4 expressions · 4 bottles");
  });

  it("undoes a Place change and forgets Place on reload", async () => {
    const user = userEvent.setup();
    const mounted = render(<App />);

    await goLibrary(user);
    await openFilters(user);
    await user.click(filterDrawer().getByRole("button", { name: /^House/, pressed: false }));
    await user.click(filterDrawer().getByRole("button", { name: /^Apartment/, pressed: false }));
    await user.click(filterDrawer().getByRole("button", { name: "Undo last" }));
    expect(filterDrawer().getByRole("button", { name: /^House/, pressed: true })).toBeTruthy();
    expect(libraryCountsText()).toBe("4 expressions · 4 bottles");

    mounted.unmount();
    render(<App />);
    await goLibrary(user);
    expect(libraryCountsText()).toBe("5 expressions · 5 bottles");
  });

  it("has no Match exactly switch, so choices within a category are always alternatives", async () => {
    const user = userEvent.setup();
    render(<App />);

    await goLibrary(user);
    await openFilters(user);
    expect(filterDrawer().queryByRole("checkbox", { name: "Match exactly" })).toBeNull();

    await pickFlavorFamily(user, "Smoke");
    expect(libraryCountsText()).toBe("4 expressions · 4 bottles");
    await pickFlavorFamily(user, "Sweet");
    expect(libraryCountsText()).toBe("5 expressions · 5 bottles");
  });

  it("counts each Library drawer option, dropping as filters are added", async () => {
    const user = userEvent.setup();
    render(<App />);
    const count = (name: string) =>
      filterDrawer().getByRole("button", { name: new RegExp(`^${name}`) }).querySelector(".option-count")?.textContent;

    await goLibrary(user);
    await openFilters(user);
    expect(count("House")).toBe("4");
    expect(count("Apartment")).toBe("1");
    expect(count("Sweet")).toBe("2");

    await pickFlavorFamily(user, "Smoke");
    expect(count("House")).toBe("3");
    await user.click(filterDrawer().getByRole("button", { name: /^House/ }));
    expect(libraryCountsText()).toBe("3 expressions · 3 bottles");
    expect(count("Sweet")).toBe("2");
    expect(count("Closed")).toBe("1");
  });

  it("says when nothing matches, flags the most constraining filter, and offers Undo last on the Library page", async () => {
    vi.stubGlobal(
      "matchMedia",
      vi.fn().mockImplementation((query: string) => ({
        matches: query.includes("prefers-reduced-motion"),
        addEventListener: () => {},
        removeEventListener: () => {},
      })),
    );
    const user = userEvent.setup();
    render(<App />);

    await goLibrary(user);
    await openFilters(user);
    await user.click(filterDrawer().getByRole("button", { name: /^Closed/ }));
    await pickFlavorFamily(user, "Sweet");
    expect(filterDrawer().getByRole("button", { name: "Remove Closed" })).toHaveTextContent("Most constraining");
    await closeFilters(user);

    expect(libraryCountsText()).toBe("0 expressions · 0 bottles");
    expect(libraryPanel().getByText("No bottles match this combination.")).toBeTruthy();
    expect(libraryPanel().getByRole("button", { name: "Remove Closed" })).toHaveTextContent("Most constraining");

    await user.click(libraryPanel().getByRole("button", { name: "Undo last" }));
    expect(libraryCountsText()).toBe("1 expressions · 1 bottles");
    expect(libraryPanel().queryByText("No bottles match this combination.")).toBeNull();
  });

  it("narrows the Library when search matches a cask tag", async () => {
    const user = userEvent.setup();
    render(<App />);

    await goLibrary(user);
    await openFilters(user);
    await typeSearch(user, "oloroso");
    expect(libraryCountsText()).toBe("1 expressions · 1 bottles");
    expect(libraryPanel().getByRole("heading", { name: "Glendronach" })).toBeTruthy();
  });
});

describe("Pick from the Library drawer", () => {
  beforeEach(() => {
    mockDeviceStorage();
    seedVisitCatalog();
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new TypeError("offline")));
    vi.stubGlobal(
      "matchMedia",
      vi.fn().mockImplementation((query: string) => ({
        matches: query.includes("prefers-reduced-motion"),
        addEventListener: () => {},
        removeEventListener: () => {},
      })),
    );
    vi.spyOn(Math, "random").mockReturnValue(0);
  });

  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  async function pickFromDrawer(user: ReturnType<typeof userEvent.setup>) {
    await openFilters(user);
    await user.click(filterDrawer().getByRole("button", { name: /^Pick from/ }));
  }

  function pickedRow() {
    return libraryPanel().getByText(/^Your dram · Bottle is at:/).closest("article");
  }

  it("picks a House bottle, closes the drawer, expands and marks it, and re-spins to another", async () => {
    const user = userEvent.setup();
    render(<App />);

    await goLibrary(user);
    await openFilters(user);
    expect(filterDrawer().getByRole("button", { name: "Pick from 4" })).toBeEnabled();
    await user.click(filterDrawer().getByRole("button", { name: "Pick from 4" }));

    expect(screen.queryByRole("dialog", { name: "Filters" })).toBeNull();
    expect(screen.getByText("Your dram: Ardbeg 10. Bottle is at: House shelf.")).toBeTruthy();
    expect(pickedRow()).toHaveClass("open");
    expect(pickedRow()).toHaveTextContent("Your dram · Bottle is at: House shelf");
    expect(libraryCountsText()).toBe("5 expressions · 5 bottles");

    await pickFromDrawer(user);
    expect(screen.getByText("Your dram: Glendronach 12. Bottle is at: House shelf.")).toBeTruthy();
    expect(libraryPanel().getAllByText(/^Your dram · Bottle is at:/)).toHaveLength(1);
  });

  it("marks and expands the Pick in Grid", async () => {
    saveLibraryLayout("grid");
    const user = userEvent.setup();
    render(<App />);

    await goLibrary(user);
    await pickFromDrawer(user);
    const card = libraryPanel().getByRole("button", { name: "Ardbeg 10. Your dram. Bottle is at: House shelf." });
    expect(card).toHaveAttribute("aria-expanded", "true");
  });

  it("picks at the Apartment only when Place is Apartment, and has no pours when nothing at the House is showing", async () => {
    const user = userEvent.setup();
    render(<App />);

    await goLibrary(user);
    await openFilters(user);
    await typeSearch(user, "Apartment");
    expect(libraryCountsText()).toBe("1 expressions · 1 bottles");
    expect(filterDrawer().getByRole("button", { name: "No pours available" })).toBeDisabled();

    await user.click(filterDrawer().getByRole("button", { name: /^Apartment/ }));
    await user.click(filterDrawer().getByRole("button", { name: "Pick from 1" }));
    expect(screen.getByText("Your dram: Apartment Smoke Flat. Bottle is at: Apartment.")).toBeTruthy();
  });

  it("can pick a closed bottle that is showing, and leads an expression to its opened bottle", async () => {
    localStorage.setItem(
      "what-to-drink-catalog",
      JSON.stringify({
        ...visitCatalog,
        bottles: [
          ...visitCatalog.bottles,
          visitBottle({ id: "pair-closed", bottleKey: "pair::12", distillery: "Pair", bottling: "12", status: "Closed", location: "Crate" }),
          visitBottle({ id: "pair-open", bottleKey: "pair::12", distillery: "Pair", bottling: "12", location: "Bar" }),
        ],
      }),
    );
    const user = userEvent.setup();
    render(<App />);

    await goLibrary(user);
    await openFilters(user);
    await typeSearch(user, "Pair");
    await user.click(filterDrawer().getByRole("button", { name: "Pick from 2" }));
    expect(screen.getByText("Your dram: Pair 12. Bottle is at: Bar.")).toBeTruthy();

    await openFilters(user);
    await user.clear(filterDrawer().getByPlaceholderText("Distillery, expression, code…"));
    await typeSearch(user, "Closed Backup");
    await user.click(filterDrawer().getByRole("button", { name: "Pick from 1" }));
    expect(screen.getByText("Your dram: Closed Backup Backup. Bottle is at: House shelf.")).toBeTruthy();
  });

  it("says a blank location is not tagged yet, and keeps the mark when another row is opened", async () => {
    localStorage.setItem(
      "what-to-drink-catalog",
      JSON.stringify({
        ...visitCatalog,
        bottles: [
          visitBottle({ id: "untagged", bottleKey: "aaa::untagged", distillery: "Aaa", bottling: "Untagged", location: "" }),
          ...visitCatalog.bottles,
        ],
      }),
    );
    const user = userEvent.setup();
    render(<App />);

    await goLibrary(user);
    await pickFromDrawer(user);
    expect(pickedRow()).toHaveTextContent("Your dram · Bottle is at: not tagged yet");

    const ardbeg = within(screen.getByRole("heading", { name: "Ardbeg" }).closest("section")!);
    await user.click(ardbeg.getByRole("button", { expanded: false }));
    expect(ardbeg.getByRole("button", { expanded: true })).toBeTruthy();
    expect(pickedRow()).toHaveTextContent("Your dram · Bottle is at: not tagged yet");
    expect(pickedRow()).not.toHaveClass("open");
  });

  it("clears the Pick when a filter hides it and keeps the filters after picking", async () => {
    const user = userEvent.setup();
    render(<App />);

    await goLibrary(user);
    await openFilters(user);
    await pickFlavorFamily(user, "Smoke");
    await user.click(filterDrawer().getByRole("button", { name: "Pick from 3" }));
    expect(libraryPanel().getByRole("button", { name: "Remove Smoke" })).toBeTruthy();
    expect(pickedRow()).toHaveTextContent("Your dram");

    await user.click(libraryPanel().getByRole("button", { name: "Remove Smoke" }));
    expect(pickedRow()).toHaveTextContent("Your dram");

    await openFilters(user);
    await pickFlavorFamily(user, "Sweet");
    expect(libraryPanel().queryByText(/^Your dram · Bottle is at:/)).toBeNull();
    await user.click(filterDrawer().getByRole("button", { name: "Remove Sweet" }));
    expect(libraryPanel().queryByText(/^Your dram · Bottle is at:/)).toBeNull();
  });

  it("with motion, scrolls to the Pick and pulses it before expanding and marking it", async () => {
    vi.stubGlobal(
      "matchMedia",
      vi.fn().mockImplementation(() => ({ matches: false, addEventListener: () => {}, removeEventListener: () => {} })),
    );
    const user = userEvent.setup();
    render(<App />);

    await goLibrary(user);
    await pickFromDrawer(user);
    const ardbeg = screen.getByRole("heading", { name: "Ardbeg" }).closest("section")!.querySelector("article")!;
    expect(screen.queryByRole("dialog", { name: "Filters" })).toBeNull();
    expect(ardbeg).not.toHaveClass("open");

    await waitFor(() => expect(ardbeg).toHaveClass("pick-pulse"), { timeout: 1500 });
    expect(ardbeg).not.toHaveClass("open");
    expect(libraryPanel().queryByText(/^Your dram · Bottle is at:/)).toBeNull();

    await waitFor(() => expect(ardbeg).toHaveClass("open"), { timeout: 1500 });
    expect(ardbeg).not.toHaveClass("pick-pulse");
    expect(ardbeg).toHaveTextContent("Your dram · Bottle is at: House shelf");
    expect(screen.getByText("Your dram: Ardbeg 10. Bottle is at: House shelf.")).toBeTruthy();
  });

  describe("a Pick lasts for the visit", () => {
    it("is still marked and expanded after going to the Graveyard and Analytics and back", async () => {
      const user = userEvent.setup();
      render(<App />);

      await goLibrary(user);
      await pickFromDrawer(user);
      await user.click(topNav().getByRole("button", { name: "Graveyard" }));
      await user.click(topNav().getByRole("button", { name: "Analytics" }));
      await goLibrary(user);

      expect(pickedRow()).toHaveClass("open");
      expect(pickedRow()).toHaveTextContent("Your dram · Bottle is at: House shelf");
      expect(screen.getByRole("heading", { name: "Ardbeg" }).closest("section")).toContainElement(pickedRow());
    });

    it("stays marked and expanded when switching to Grid", async () => {
      const user = userEvent.setup();
      render(<App />);

      await goLibrary(user);
      await pickFromDrawer(user);
      await user.click(libraryPanel().getByRole("button", { name: "Grid" }));

      const card = libraryPanel().getByRole("button", { name: "Ardbeg 10. Your dram. Bottle is at: House shelf." });
      expect(card).toHaveAttribute("aria-expanded", "true");
    });

    it("stays marked after the picked bottle is collapsed", async () => {
      const user = userEvent.setup();
      render(<App />);

      await goLibrary(user);
      await pickFromDrawer(user);
      await user.click(within(pickedRow()!).getByRole("button", { expanded: true }));

      expect(pickedRow()).not.toHaveClass("open");
      expect(pickedRow()).toHaveTextContent("Your dram · Bottle is at: House shelf");
    });

    it("is gone after a reload", async () => {
      const user = userEvent.setup();
      const first = render(<App />);

      await goLibrary(user);
      await pickFromDrawer(user);
      first.unmount();
      render(<App />);
      await goLibrary(user);

      expect(libraryPanel().queryByText(/^Your dram · Bottle is at:/)).toBeNull();
    });

    it("with motion, returning scrolls straight to the Pick without replaying the pulse", async () => {
      vi.stubGlobal(
        "matchMedia",
        vi.fn().mockImplementation(() => ({ matches: false, addEventListener: () => {}, removeEventListener: () => {} })),
      );
      const user = userEvent.setup();
      render(<App />);

      await goLibrary(user);
      await pickFromDrawer(user);
      await waitFor(() => expect(pickedRow()).toHaveClass("open"), { timeout: 2500 });

      await user.click(topNav().getByRole("button", { name: "Graveyard" }));
      const scroll = vi.spyOn(Element.prototype, "scrollIntoView");
      await goLibrary(user);

      expect(pickedRow()).toHaveClass("open");
      expect(pickedRow()).not.toHaveClass("pick-pulse");
      expect(scroll.mock.contexts).toContain(pickedRow());
      expect(scroll).toHaveBeenCalledWith({ block: "center" });
    });
  });

  describe("Favor last third", () => {
    it("sits in its own Pick modifiers section, off by default, and changes no counts", async () => {
      const user = userEvent.setup();
      render(<App />);

      await openFilters(user);
      const modifiers = within(filterDrawer().getByRole("group", { name: "Pick modifiers" }));
      const favor = modifiers.getByRole("checkbox", { name: "Favor last third" });
      expect(favor).not.toBeChecked();
      const before = [libraryCountsText(), filterDrawer().getByText(/available$/).textContent];

      await user.click(favor);

      expect(favor).toBeChecked();
      expect([libraryCountsText(), filterDrawer().getByText(/available$/).textContent]).toEqual(before);
    });

    it("stays on across Picks and goes to the wheel with I feel fancy, which clears", async () => {
      vi.spyOn(window.location, "assign").mockImplementation(() => {});
      const user = userEvent.setup();
      render(<App />);

      await openFilters(user);
      await user.click(filterDrawer().getByRole("checkbox", { name: "Favor last third" }));
      await user.click(filterDrawer().getByRole("button", { name: /^Pick from/ }));
      await openFilters(user);
      expect(filterDrawer().getByRole("checkbox", { name: "Favor last third" })).toBeChecked();

      await user.click(filterDrawer().getByRole("checkbox", { name: "I feel fancy" }));
      await user.click(filterDrawer().getByRole("button", { name: /^Pick from/ }));

      expect(JSON.parse(sessionStorage.getItem("what-to-drink-fancy-pool")!).favorLastThird).toBe(true);
      expect(JSON.parse(sessionStorage.getItem("what-to-drink-fancy-visit")!).favorLastThird).toBe(true);
      expect(filterDrawer().getByRole("checkbox", { name: "I feel fancy" })).not.toBeChecked();
      expect(filterDrawer().getByRole("checkbox", { name: "Favor last third" })).toBeChecked();
    });
  });

  describe("the Pick's own bottle line (#37)", () => {
    /** Two Open bottles. The Pick, "behind", is not the Hero bottle, so it waits behind the caret. */
    const pair = [
      visitBottle({ id: "behind", bottleKey: "pair::12", distillery: "Pair", bottling: "12", location: "Bar", updatedAt: "2026-12-01T00:00:00.000Z" }),
      visitBottle({ id: "hero", bottleKey: "pair::12", distillery: "Pair", bottling: "12", location: "Cabinet", updatedAt: "2026-12-02T00:00:00.000Z" }),
    ];
    beforeEach(() => {
      localStorage.setItem("what-to-drink-catalog", JSON.stringify({ ...visitCatalog, bottles: pair }));
      sessionStorage.setItem("what-to-drink-owner-pin", "made-up");
    });
    const lines = () => within(pickedRow() as HTMLElement).getAllByRole("listitem");
    const marked = () => lines().filter((line) => within(line).queryByText("Your dram")).map((line) => line.firstElementChild!.textContent);
    const saved = () => JSON.parse(localStorage.getItem("what-to-drink-catalog")!);
    const writes = () => vi.mocked(fetch).mock.calls.filter(([, init]) => init?.method);

    it("marks only the bottle the Pick chose, and a Pick records no dram", async () => {
      const user = userEvent.setup();
      render(<App />);
      await pickFromDrawer(user);
      expect(lines()).toHaveLength(2);
      expect(marked()).toEqual(["Open · Bar"]);
      expect(saved().bottles).toEqual(pair);
      expect(writes()).toEqual([]);
    });

    it("keeps the Pick and its mark after an ordinary dram from its bottle", async () => {
      const user = userEvent.setup();
      render(<App />);
      await pickFromDrawer(user);
      const line = lines().find((item) => within(item).queryByText("Your dram"))!;
      await user.click(within(line).getByRole("button", { name: "Pour This Dram" }));
      await user.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Pour This Dram" }));
      expect(saved().bottles.map((b: { drams: string[] }) => b.drams.length)).toEqual([1, 0]);
      expect(marked()).toEqual(["Open · Bar"]);
      expect(pickedRow()).toHaveTextContent("Your dram · Bottle is at: Bar");
    });

    it("clears the Pick after a kill shot from its bottle, and leaves the expression's other bottle unmarked", async () => {
      const user = userEvent.setup();
      render(<App />);
      await pickFromDrawer(user);
      const line = lines().find((item) => within(item).queryByText("Your dram"))!;
      await user.click(within(line).getByRole("button", { name: "Pour This Dram" }));
      const dialog = within(screen.getByRole("dialog"));
      await user.click(dialog.getByRole("checkbox", { name: "Kill shot" }));
      await user.click(dialog.getByRole("button", { name: "Pour This Dram" }));
      expect(saved().bottles).toHaveLength(1);
      expect(screen.queryByText(/Your dram/)).toBeNull();
    });

    it("marks the bottle the fancy wheel landed on, which offers Pour This Dram, and the wheel records no dram", async () => {
      stageFancyVisit({ filters: { ...emptyFilters(), search: "Pair" }, favorLastThird: false });
      sessionStorage.setItem("what-to-drink-fancy-result", JSON.stringify({ version: 1, bottleId: "behind" }));
      render(<App />);
      await screen.findByText("Your dram: Pair 12. Bottle is at: Bar.");
      expect(marked()).toEqual(["Open · Bar"]);
      expect(lines().map((line) => within(line).queryAllByRole("button", { name: "Pour This Dram" }).length)).toEqual([1, 1]);
      expect(saved().bottles).toEqual(pair);
      expect(writes()).toEqual([]);
    });
  });

  describe("the fancy wheel round trip", () => {
    it("with I feel fancy, Pick stages its own pool and the visit, then opens the wheel", async () => {
      const assign = vi.spyOn(window.location, "assign").mockImplementation(() => {});
      const user = userEvent.setup();
      render(<App />);

      await openFilters(user);
      await pickFlavorFamily(user, "Smoke");
      await user.click(filterDrawer().getByRole("checkbox", { name: "I feel fancy" }));
      await user.click(filterDrawer().getByRole("button", { name: "Pick from 3" }));

      expect(assign).toHaveBeenCalledWith("/fancy/index.html");
      const pool = JSON.parse(sessionStorage.getItem("what-to-drink-fancy-pool")!);
      expect(pool.bottles.map((b: { id: string }) => b.id)).toEqual(["house-smoke", "house-both", "house-closed"]);
      const visit = JSON.parse(sessionStorage.getItem("what-to-drink-fancy-visit")!);
      expect(visit.filters.families).toEqual(["Smoke"]);
      expect(visit).not.toHaveProperty("exact");
      expect(libraryPanel().queryByText(/^Your dram · Bottle is at:/)).toBeNull();
    });

    function returnFromWheel(landedId: string | null) {
      // Staged as an older build did, with the retired Match exactly switch on.
      sessionStorage.setItem(
        "what-to-drink-fancy-visit",
        JSON.stringify({ version: 1, filters: { ...emptyFilters(), place: "apartment", families: ["Smoke"] }, exact: true, favorLastThird: false }),
      );
      if (landedId) sessionStorage.setItem("what-to-drink-fancy-result", JSON.stringify({ version: 1, bottleId: landedId }));
    }

    it("comes back to the same visit with the landed bottle revealed as the Pick", async () => {
      returnFromWheel("apt-smoke");
      const user = userEvent.setup();
      render(<App />);

      expect(await screen.findByText("Your dram: Apartment Smoke Flat. Bottle is at: Apartment.")).toBeTruthy();
      expect(pickedRow()).toHaveClass("open");
      expect(libraryPanel().getByRole("button", { name: "Remove Smoke" })).toBeTruthy();
      await openFilters(user);
      expect(filterDrawer().getByRole("button", { name: /^Apartment/, pressed: true })).toBeTruthy();
      expect(filterDrawer().queryByRole("checkbox", { name: "Match exactly" })).toBeNull();
    });

    it("leads a landed closed bottle to the opened bottle of the same expression", async () => {
      localStorage.setItem(
        "what-to-drink-catalog",
        JSON.stringify({
          ...visitCatalog,
          bottles: [
            ...visitCatalog.bottles,
            visitBottle({ id: "pair-closed", bottleKey: "pair::12", distillery: "Pair", bottling: "12", status: "Closed", location: "Crate" }),
            visitBottle({ id: "pair-open", bottleKey: "pair::12", distillery: "Pair", bottling: "12", location: "Bar" }),
          ],
        }),
      );
      stageFancyVisit({ filters: { ...emptyFilters(), search: "Pair" }, favorLastThird: false });
      sessionStorage.setItem("what-to-drink-fancy-result", JSON.stringify({ version: 1, bottleId: "pair-closed" }));
      render(<App />);

      expect(await screen.findByText("Your dram: Pair 12. Bottle is at: Bar.")).toBeTruthy();
    });

    it("comes back to the same visit with no new Pick when the wheel was left before it landed", async () => {
      returnFromWheel(null);
      render(<App />);

      expect(await libraryPanel().findByRole("button", { name: "Remove Smoke" })).toBeTruthy();
      expect(libraryCountsText()).toBe("1 expressions · 1 bottles");
      expect(libraryPanel().queryByText(/^Your dram · Bottle is at:/)).toBeNull();
    });

    it("does not reveal the result again on a later load", async () => {
      returnFromWheel("apt-smoke");
      const first = render(<App />);
      await screen.findByText("Your dram: Apartment Smoke Flat. Bottle is at: Apartment.");
      first.unmount();
      render(<App />);

      expect(libraryPanel().queryByText(/^Your dram · Bottle is at:/)).toBeNull();
      expect(libraryCountsText()).toBe("5 expressions · 5 bottles");
    });
  });

  it("is the only place to pick: a fresh load opens the Library and nothing else offers a Pick", () => {
    render(<App />);

    expect(screen.getByRole("heading", { level: 1, name: "The Library" })).toBeTruthy();
    expect(screen.queryByRole("button", { name: /pick a dram/i })).toBeNull();
  });

  it("returns to the Library from the brand button", async () => {
    const user = userEvent.setup();
    render(<App />);

    await user.click(topNav().getByRole("button", { name: "Graveyard" }));
    await user.click(screen.getByRole("button", { name: "What To Drink" }));

    expect(screen.getByRole("heading", { level: 1, name: "The Library" })).toBeTruthy();
  });
});

describe("replacing the cellar", () => {
  const clearing = /Dram counts are cleared unless the file itself contains the drams, last third, kill shots, and Recently poured lines/;

  beforeEach(() => {
    mockDeviceStorage();
    seedVisitCatalog();
    sessionStorage.setItem("what-to-drink-owner-pin", "cellar");
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new TypeError("offline")));
    vi.stubGlobal(
      "matchMedia",
      vi.fn().mockImplementation(() => ({ matches: false, addEventListener: () => {}, removeEventListener: () => {} })),
    );
    vi.stubGlobal("URL", Object.assign(URL, { createObjectURL: () => "blob:catalog", revokeObjectURL: () => {} }));
  });

  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
  });

  async function replaceFrom(user: ReturnType<typeof userEvent.setup>, file: File) {
    render(<App />);
    await user.click(screen.getByRole("button", { name: "Owner tools" }));
    await user.click(screen.getByRole("button", { name: "Bottle Management" }));
    const input = screen.getByRole("heading", { name: "Replace the cellar" }).closest("section")!.querySelector("input")!;
    await user.upload(input, file);
  }

  const jsonFile = (catalog: unknown) => new File([JSON.stringify(catalog)], "bottles.json", { type: "application/json" });

  function workbookFile() {
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(
      workbook,
      XLSX.utils.json_to_sheet([{ "Distillery / Producer": "Lagavulin", Bottling: "16", Status: "Open" }]),
      "Open Bottles",
    );
    return new File([XLSX.write(workbook, { type: "array", bookType: "xlsx" })], "cellar.xlsx");
  }

  function withoutDramHistory() {
    const { recentlyPoured: _r, ...rest } = visitCatalog;
    return { ...rest, bottles: rest.bottles.map(({ drams: _d, lastThird: _l, ...bottle }) => bottle) };
  }

  const replaceWrites = () =>
    vi.mocked(fetch).mock.calls.filter(([path, init]) => path === "/api/catalog" && init?.method === "PUT");

  const storedCatalog = () => localStorage.getItem("what-to-drink-catalog");

  async function confirmDialog(user: ReturnType<typeof userEvent.setup>, label: string) {
    await user.click(within(await screen.findByRole("dialog")).getByRole("button", { name: label }));
  }

  it("warns twice before a workbook replace, and both warnings say dram counts are cleared", async () => {
    const user = userEvent.setup();
    await replaceFrom(user, workbookFile());

    expect((await screen.findByRole("dialog")).textContent).toMatch(clearing);
    await confirmDialog(user, "Continue");
    expect(screen.getByRole("dialog").textContent).toMatch(clearing);
    await confirmDialog(user, "Clear dram counts and replace");

    expect(screen.queryByRole("dialog")).toBeNull();
    expect(replaceWrites()).toHaveLength(1);
  });

  it("warns twice before a bottles.json replace that lacks the dram history, and the second Cancel leaves the cellar unchanged", async () => {
    const user = userEvent.setup();
    const before = storedCatalog();
    await replaceFrom(user, jsonFile(withoutDramHistory()));

    expect((await screen.findByRole("dialog")).textContent).toMatch(clearing);
    await confirmDialog(user, "Continue");
    expect(screen.getByRole("dialog").textContent).toMatch(clearing);
    await confirmDialog(user, "Cancel");

    expect(screen.queryByRole("dialog")).toBeNull();
    expect(replaceWrites()).toHaveLength(0);
    expect(storedCatalog()).toBe(before);
  });

  it("leaves the cellar unchanged when the first warning is canceled", async () => {
    const user = userEvent.setup();
    const before = storedCatalog();
    await replaceFrom(user, workbookFile());

    await confirmDialog(user, "Cancel");

    expect(screen.queryByRole("dialog")).toBeNull();
    expect(replaceWrites()).toHaveLength(0);
    expect(storedCatalog()).toBe(before);
  });

  it("asks once, without the clearing warning, for a bottles.json that carries the dram history", async () => {
    const user = userEvent.setup();
    await replaceFrom(user, jsonFile(visitCatalog));

    const dialog = await screen.findByRole("dialog");
    expect(dialog.textContent).not.toMatch(/Dram counts/);
    await confirmDialog(user, "Replace");

    expect(screen.queryByRole("dialog")).toBeNull();
    expect(replaceWrites()).toHaveLength(1);
  });
});

describe("owner form offers the stored Flavor Wheel", () => {
  const wheel = [
    { name: "Smoky", color: "Red", subgroups: [{ name: "Ashy", descriptors: ["ash"] }] },
  ];

  beforeEach(() => {
    mockDeviceStorage();
    localStorage.setItem("what-to-drink-catalog", JSON.stringify({ ...visitCatalog, wheel }));
    sessionStorage.setItem("what-to-drink-owner-pin", "cellar");
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new TypeError("offline")));
    vi.stubGlobal(
      "matchMedia",
      vi.fn().mockImplementation(() => ({ matches: false, addEventListener: () => {}, removeEventListener: () => {} })),
    );
  });

  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
  });

  it("offers the cellar's Families, then their Subgroups and Descriptors, in the owner form", async () => {
    const user = userEvent.setup();
    render(<App />);
    await user.click(screen.getByRole("button", { name: "Owner tools" }));
    await user.click(screen.getByRole("button", { name: "Bottle Management" }));
    await user.click(screen.getByRole("button", { name: "Add bottle" }));

    const chipset = (label: string) =>
      screen.getByText(label, { selector: ".chipset-label" }).closest(".chipset") as HTMLElement;
    await user.click(within(chipset("Family")).getByRole("button", { name: "Smoky" }));
    await user.click(within(chipset("Subgroup")).getByRole("button", { name: "Ashy" }));

    expect(within(chipset("Descriptor")).getByRole("button", { name: "ash" })).toBeTruthy();
  });
});

describe("a first load that answers late (#158)", () => {
  /** Requests the shared cellar has not answered yet, oldest first. */
  let loads: ((response: Response) => void)[];
  let writes: ((response: Response) => void)[];

  beforeEach(() => {
    mockDeviceStorage();
    seedVisitCatalog();
    sessionStorage.setItem("what-to-drink-owner-pin", "made-up");
    loads = [];
    writes = [];
    vi.stubGlobal(
      "fetch",
      vi.fn((_path: string, init?: RequestInit) => new Promise<Response>((resolve) => (init?.method ? writes : loads).push(resolve))),
    );
    vi.stubGlobal(
      "matchMedia",
      vi.fn().mockImplementation(() => ({ matches: false, addEventListener: () => {}, removeEventListener: () => {} })),
    );
  });

  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
  });

  const respond = (waiting: ((response: Response) => void)[], body: unknown, status = 200) =>
    act(async () => {
      await vi.waitFor(() => expect(waiting).not.toHaveLength(0));
      waiting.shift()!(new Response(JSON.stringify(body), { status }));
      await new Promise((resolve) => setTimeout(resolve));
    });
  const answer = (remote: unknown) => respond(loads, remote);

  const ardbeg = () => libraryPanel().queryByRole("heading", { name: "Ardbeg" });
  const openArdbeg = (user: ReturnType<typeof userEvent.setup>) =>
    user.click(within(ardbeg()!.closest("section")!).getByRole("button", { expanded: false }));
  const saved = () => JSON.parse(localStorage.getItem("what-to-drink-catalog")!);
  const savedArdbeg = () => saved().bottles.find((b: { id: string }) => b.id === "house-smoke");

  async function pour(user: ReturnType<typeof userEvent.setup>, killShot: boolean) {
    await openArdbeg(user);
    await user.click(libraryPanel().getByRole("button", { name: "Pour This Dram" }));
    const dialog = within(screen.getByRole("dialog"));
    if (killShot) await user.click(dialog.getByRole("checkbox", { name: "Kill shot" }));
    await user.click(dialog.getByRole("button", { name: "Pour This Dram" }));
  }

  it("keeps a kill shot's bottle in the Graveyard and out of the Library", async () => {
    const user = userEvent.setup();
    render(<App />);
    await pour(user, true);
    await answer(visitCatalog);

    expect(ardbeg()).toBeNull();
    expect(savedArdbeg()).toBeUndefined();
    expect(saved().graveyard.map((b: { id: string }) => b.id)).toEqual(["house-smoke"]);
    await user.click(topNav().getByRole("button", { name: "Graveyard" }));
    expect(screen.getByText("Ardbeg")).toBeVisible();
  });

  it("keeps an ordinary dram", async () => {
    const user = userEvent.setup();
    render(<App />);
    await pour(user, false);
    await answer(visitCatalog);

    expect(libraryPanel().getByText("1 dram")).toBeVisible();
    expect(savedArdbeg().drams).toHaveLength(1);
  });

  it("keeps an Edit", async () => {
    const user = userEvent.setup();
    render(<App />);
    await openArdbeg(user);
    await user.click(libraryPanel().getByRole("button", { name: "Edit" }));
    const place = screen.getByLabelText("Location");
    await user.clear(place);
    await user.type(place, "Cabinet");
    await user.click(screen.getByRole("button", { name: "Save" }));
    await user.click(screen.getByRole("button", { name: "Save changes" }));
    await answer(visitCatalog);

    await openArdbeg(user);
    expect(libraryPanel().getByText(/Cabinet/)).toBeVisible();
    expect(savedArdbeg().location).toBe("Cabinet");
  });

  it("loads again once the change is saved, so a change from another device still shows", async () => {
    const user = userEvent.setup();
    render(<App />);
    await pour(user, true);
    await answer(visitCatalog);
    expect(loads).toHaveLength(0);

    await respond(writes, {});
    expect(loads).toHaveLength(1);
    const shared = { ...visitCatalog, bottles: [visitBottle({ id: "elsewhere", distillery: "Lagavulin", bottling: "16" })] };
    await answer(shared);
    expect(libraryPanel().getByRole("heading", { name: "Lagavulin" })).toBeVisible();
    expect(saved().bottles).toEqual(shared.bottles);
  });

  it("keeps a change the shared cellar refused, and does not load over it", async () => {
    const user = userEvent.setup();
    render(<App />);
    await pour(user, true);
    await respond(writes, {}, 500);
    await answer(visitCatalog);

    expect(loads).toHaveLength(0);
    expect(ardbeg()).toBeNull();
    expect(screen.getByText(/^Saved on this device only/)).toBeVisible();
  });

  it("still replaces this device's copy when nothing changed while it loaded", async () => {
    render(<App />);
    const remote = { ...visitCatalog, bottles: [visitBottle({ id: "elsewhere", distillery: "Lagavulin", bottling: "16" })] };
    await answer(remote);

    expect(ardbeg()).toBeNull();
    expect(libraryCountsText()).toBe("1 expressions · 1 bottles");
    expect(saved().bottles).toEqual(remote.bottles);
  });

  describe("while a dialog or the owner form is open (#161)", () => {
    const press = (user: ReturnType<typeof userEvent.setup>, name: string) =>
      user.click(within(screen.getByRole("dialog")).getByRole("button", { name }));
    /** The cellar another device left: this one's, with Ardbeg changed and a bottle this device has not seen. */
    const newer = (ardbeg: object) => ({
      ...visitCatalog,
      bottles: [...visitCatalog.bottles.map((b) => (b.id === "house-smoke" ? { ...b, ...ardbeg } : b)), visitBottle({ id: "elsewhere" })],
    });
    const finished = { ...visitCatalog, bottles: visitCatalog.bottles.slice(1), graveyard: [visitBottle({ id: "house-smoke", distillery: "Ardbeg", bottling: "10", status: "Killed", dateEmptied: "2026-12-01", killShot: true })] };
    const sent = () => vi.mocked(fetch).mock.calls.filter(([, init]) => init?.method).map(([, init]) => JSON.parse(init!.body as string));

    async function startEdit(user: ReturnType<typeof userEvent.setup>, location: string) {
      await openArdbeg(user);
      await user.click(within(ardbeg()!.closest("section")!).getByRole("button", { name: "Edit" }));
      await user.clear(screen.getByLabelText("Location"));
      await user.type(screen.getByLabelText("Location"), location);
    }

    async function saveEdit(user: ReturnType<typeof userEvent.setup>, location: string) {
      await startEdit(user, location);
      await user.click(screen.getByRole("button", { name: "Save" }));
      await press(user, "Save changes");
    }
    async function kill(user: ReturnType<typeof userEvent.setup>) {
      await openArdbeg(user);
      await user.click(libraryPanel().getByRole("button", { name: /^Kill/ }));
      await press(user, "Kill");
    }
    async function markOpen(user: ReturnType<typeof userEvent.setup>) {
      const row = libraryPanel().getByRole("heading", { name: "Closed Backup" }).closest("section")!;
      await user.click(within(row).getByRole("button", { expanded: false }));
      await user.click(libraryPanel().getByRole("button", { name: "Mark open" }));
    }

    it("kills the bottle as another device left it, and keeps the rest of the newer cellar", async () => {
      const user = userEvent.setup();
      render(<App />);
      await openArdbeg(user);
      await user.click(libraryPanel().getByRole("button", { name: /^Kill/ }));
      await answer(newer({ notes: "Peaty" }));
      await press(user, "Kill");

      expect(saved().graveyard).toMatchObject([{ id: "house-smoke", notes: "Peaty", status: "Killed" }]);
      expect(saved().bottles.map((b: { id: string }) => b.id)).toContain("elsewhere");
      expect(sent()).toEqual([{ status: "Killed", dateEmptied: saved().graveyard[0].dateEmptied }]);
    });

    it("saves only what the owner changed, and the owner's value where both changed it", async () => {
      const user = userEvent.setup();
      render(<App />);
      await startEdit(user, "Bar");
      await answer(newer({ notes: "Peaty", location: "Cabinet 2" }));
      await user.click(screen.getByRole("button", { name: "Save" }));
      expect(screen.getByRole("dialog")).toHaveTextContent("Save your changes to Ardbeg 10?");
      await press(user, "Save changes");

      expect(savedArdbeg()).toMatchObject({ notes: "Peaty", location: "Bar" });
      expect(saved().bottles.map((b: { id: string }) => b.id)).toContain("elsewhere");
      expect(sent()).toEqual([{ location: "Bar", atApartment: false }]);
    });

    it("leaves a bottle finished on another device as it was, and says so", async () => {
      const user = userEvent.setup();
      render(<App />);
      await openArdbeg(user);
      await user.click(libraryPanel().getByRole("button", { name: /^Kill/ }));
      await answer(finished);
      await press(user, "Kill");

      expect(screen.getByText("Ardbeg 10 is in the Graveyard, so the Kill was not saved.")).toBeVisible();
      expect(saved().graveyard).toEqual(finished.graveyard);
      expect(sent()).toEqual([]);
    });

    it("loads again after a save that nothing overlapped (#163)", async () => {
      const user = userEvent.setup();
      render(<App />);
      await answer(visitCatalog);
      await markOpen(user);
      expect(sent()).toEqual([{ status: "Open" }]);
      expect(loads).toHaveLength(0);
      await respond(writes, {});
      await answer(newer({ location: "Cabinet 2" }));

      expect(savedArdbeg().location).toBe("Cabinet 2");
      expect(loads).toHaveLength(0);
    });

    it("sends changes that failed to save with the bottle's next save, and loads only once nothing is unsaved (#163)", async () => {
      const user = userEvent.setup();
      render(<App />);
      await answer(visitCatalog);
      await saveEdit(user, "Bar");
      await saveEdit(user, "Shelf");
      await respond(writes, {});
      await respond(writes, {}, 500);
      await markOpen(user);
      await respond(writes, {});
      expect(loads).toHaveLength(0);

      await saveEdit(user, "Shelf");
      expect(sent().at(-1)).toEqual({ location: "Shelf", atApartment: false });
      await respond(writes, {});
      expect(loads).toHaveLength(1);
    });

    it("forgets a Kill that failed to save once the cellar is replaced (#163)", async () => {
      vi.stubGlobal("URL", Object.assign(URL, { createObjectURL: () => "blob:catalog", revokeObjectURL: () => {} }));
      const user = userEvent.setup();
      render(<App />);
      await answer(visitCatalog);
      await kill(user);
      await respond(writes, {}, 500);
      await user.click(screen.getByRole("button", { name: "Owner tools" }));
      await user.click(screen.getByRole("button", { name: "Bottle Management" }));
      const file = new File([JSON.stringify(visitCatalog)], "bottles.json", { type: "application/json" });
      await user.upload(screen.getByRole("heading", { name: "Replace the cellar" }).closest("section")!.querySelector("input")!, file);
      await screen.findByRole("dialog");
      await press(user, "Replace");
      await respond(writes, {});
      await answer(visitCatalog);

      await saveEdit(user, "Bar");
      expect(sent().at(-1)).toEqual({ location: "Bar", atApartment: false });
    });

    it("does not say an Edit was lost when a Kill made after it saved both (#163)", async () => {
      const user = userEvent.setup();
      render(<App />);
      await answer(visitCatalog);
      await saveEdit(user, "Bar");
      await kill(user);
      writes.reverse();
      await respond(writes, {});
      await respond(writes, {}, 409);
      expect(screen.queryByText(/nothing was saved/)).toBeNull();
    });

    it("says nothing was saved when the shared cellar has the bottle in the Graveyard, and shows it there (#163)", async () => {
      const user = userEvent.setup();
      render(<App />);
      await answer(visitCatalog);
      await kill(user);
      await respond(writes, {}, 409);
      expect(screen.getByText("Ardbeg 10 is in the Graveyard, so nothing was saved.")).toBeVisible();
      await answer(finished);

      expect(saved().graveyard).toEqual(finished.graveyard);
      expect(ardbeg()).toBeNull();
    });

    it.each([
      ["Replace the cellar", "Replace", "what-to-drink-catalog-backup"],
      ["Add bottles from a workbook", "Add", "what-to-drink-catalog"],
    ])("%s: %s uses the cellar that arrived", async (section, label, key) => {
      vi.stubGlobal("URL", Object.assign(URL, { createObjectURL: () => "blob:catalog", revokeObjectURL: () => {} }));
      const user = userEvent.setup();
      render(<App />);
      await user.click(screen.getByRole("button", { name: "Owner tools" }));
      await user.click(screen.getByRole("button", { name: "Bottle Management" }));
      const book = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(book, XLSX.utils.json_to_sheet([{ Distillery: "Made Up", Bottling: "One" }]), "Open Bottles");
      const file =
        label === "Add"
          ? new File([XLSX.write(book, { type: "array", bookType: "xlsx" })], "cellar.xlsx")
          : new File([JSON.stringify(visitCatalog)], "bottles.json", { type: "application/json" });
      await user.upload(screen.getByRole("heading", { name: section }).closest("section")!.querySelector("input")!, file);
      if (label === "Add") await user.click(await screen.findByRole("button", { name: "Add 1 bottle" }));
      await screen.findByRole("dialog");
      await answer(newer({}));
      await press(user, label);

      expect(JSON.parse(localStorage.getItem(key)!).bottles.map((b: { id: string }) => b.id)).toContain("elsewhere");
    });
  });
});

describe("reviving a Graveyard bottle (#51)", () => {
  const killed = visitBottle({ id: "house-smoke", distillery: "Ardbeg", bottling: "10", status: "Killed", dateEmptied: "2026-12-01", killShot: true, drams: ["2026-11-30T20:00:00.000Z"] });
  const cellar = { ...visitCatalog, bottles: visitCatalog.bottles.filter((b) => b.id !== "house-smoke"), graveyard: [killed] };
  const revives = () => vi.mocked(fetch).mock.calls.filter(([path]) => String(path).endsWith("/revive"));
  const stored = () => JSON.parse(localStorage.getItem("what-to-drink-catalog")!);
  let reviveStatus = 204;

  beforeEach(() => {
    mockDeviceStorage();
    localStorage.setItem("what-to-drink-catalog", JSON.stringify(cellar));
    sessionStorage.setItem("what-to-drink-owner-pin", "cellar");
    reviveStatus = 204;
    // The shared cellar, as the server would answer: a revive that succeeds moves the bottle back to the Library.
    let shared = cellar;
    vi.stubGlobal(
      "fetch",
      vi.fn(async (path: string) => {
        if (!String(path).endsWith("/revive")) return new Response(JSON.stringify(shared));
        if (reviveStatus === 204) {
          const back = { ...killed, status: "Open" as const, killShot: false, dateEmptied: "" };
          shared = { ...shared, bottles: [...shared.bottles, back], graveyard: [] };
        }
        return new Response(null, { status: reviveStatus });
      }),
    );
  });

  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
  });

  async function openRevive(user: ReturnType<typeof userEvent.setup>) {
    render(<App />);
    await user.click(topNav().getByRole("button", { name: "Graveyard" }));
    await user.click(screen.getByRole("button", { name: /Ardbeg/ }));
    await user.click(screen.getByRole("button", { name: "Revive this bottle" }));
  }

  it("asks first, then sends one revive for the bottle and moves it back to The Library as Open", async () => {
    const user = userEvent.setup();
    await openRevive(user);
    expect(revives()).toEqual([]);
    await user.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Revive" }));
    await waitFor(() => expect(revives()).toHaveLength(1));
    expect(revives()[0][0]).toBe("/api/bottles/house-smoke/revive");
    expect(revives()[0][1]).toMatchObject({ method: "POST" });
    expect(stored().graveyard).toEqual([]);
    expect(stored().bottles.find((b: { id: string }) => b.id === "house-smoke")).toMatchObject({ status: "Open", killShot: false, dateEmptied: "" });
    await user.click(topNav().getByRole("button", { name: "The Library" }));
    expect(libraryPanel().getByRole("heading", { name: "Ardbeg" })).toBeVisible();
  });

  it("sends nothing when the owner cancels the question", async () => {
    const user = userEvent.setup();
    await openRevive(user);
    await user.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Cancel" }));
    expect(revives()).toEqual([]);
    expect(stored().graveyard).toHaveLength(1);
  });

  it("says the bottle is not in the Graveyard when the shared cellar already moved it, and keeps the shared copy", async () => {
    reviveStatus = 409;
    const user = userEvent.setup();
    await openRevive(user);
    await user.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Revive" }));
    expect(await screen.findByText("Ardbeg 10 is not in the Graveyard, so nothing was saved.")).toBeVisible();
    expect(screen.queryByText(/Saved on this device only/)).toBeNull();
    await waitFor(() => expect(stored().graveyard).toHaveLength(1));
  });
});
