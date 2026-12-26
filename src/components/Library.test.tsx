import { useState } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { applied } from "../test/cascade";
import type { Bottle, Catalog, FilterState, WheelFamily } from "../types";
import { emptyFilters } from "../types";
import { groupLibrary, heroBottle } from "../lib/library";
import { killBottle, upsertBottle } from "../lib/store";
import { BottleFields } from "./BottleFields";
import { Graveyard } from "./Graveyard";
import { ExpressionDetail, Library, LibraryCard } from "./Library";
import { WheelPicture } from "./WheelPicture";

/** The color a piece of the Flavor Wheel takes from the real stylesheet. */
const familyColor = (element: Element) => applied(element, "--family-color", 1280);

function bottle(overrides: Partial<Bottle>): Bottle {
  return {
    id: "id",
    bottleKey: "ardbeg::spectacular",
    distillery: "Ardbeg",
    bottling: "Spectacular",
    age: "NAS",
    abv: 46,
    status: "Open",
    notes: "",
    tastingNotes: "",
    location: "",
    region: "Islay",
    theme: "",
    wheelFamilies: [],
    wheelSubgroups: [],
    wheelDescriptors: [],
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

const openBottle = bottle({
  id: "open",
  status: "Open",
  location: "Bar",
  theme: "Sweet & Zesty",
  notes: "OPEN-NOTE",
  tastingNotes: "OPEN-TASTE",
});
const closedBottle = bottle({
  id: "closed",
  status: "Closed",
  location: "Crate",
  notes: "CLOSED-NOTE",
  tastingNotes: "CLOSED-TASTE",
});
const hakushu = bottle({
  id: "hakushu",
  bottleKey: "hakushu::12",
  distillery: "Hakushu",
  bottling: "12 Year",
  region: "Japan",
  country: "Japan",
});
const bottles = [closedBottle, openBottle, hakushu];

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

beforeEach(() => {
  const store = new Map<string, string>();
  vi.stubGlobal("localStorage", {
    getItem: (key: string) => store.get(key) ?? null,
    setItem: (key: string, value: string) => store.set(key, value),
    removeItem: (key: string) => store.delete(key),
  });
});

describe("Library layout", () => {
  it("defaults to a list grouped by distillery with section counts", () => {
    const html = renderToStaticMarkup(
      <Library bottles={bottles} wheel={[]} filters={emptyFilters()} onFilters={() => {}} onUndo={() => {}} canUndo={false} favorLastThird={false} onFavorLastThird={() => {}} pick={null} onPick={() => {}} owner={false} />,
    );
    expect(html).toContain('aria-pressed="true">List');
    expect(html).toContain('aria-pressed="false">Grid');
    expect(html).toContain(">Filters<");
    expect(html).not.toContain("SMWS Theme");
    expect(html).not.toContain('role="dialog"');
    expect(html).not.toContain("library-card");
    const headings = [...html.matchAll(/<h2>([^<]+)<\/h2>/g)].map((match) => match[1]);
    const expressions = [...html.matchAll(/<em>([^<]+)<\/em>/g)].map((match) => match[1]);
    expect(headings).toEqual(["Ardbeg", "Hakushu"]);
    expect(expressions).toEqual(["Spectacular", "12 Year"]);
    const text = html.replaceAll("\u00a0", " ");
    expect(text).toContain("1 expression · 2 bottles");
    expect(text).toContain("1 expression · 1 bottle");
    expect(html).not.toContain("<strong>Ardbeg</strong>");
    expect(html).toContain("<strong><em>Spectacular</em></strong>");
    expect(html.replace(/<[^>]+>/g, "")).toContain("Age: NAS | ABV: 46%");
    expect(html).toContain('class="theme smws-theme-sweet-zesty"');
  });

  it("shows a shared filter on the page and keeps the controls in the drawer", () => {
    const html = renderToStaticMarkup(
      <Library bottles={bottles} wheel={[]} filters={{ ...emptyFilters(), regions: ["Japan"] }} onFilters={() => {}} onUndo={() => {}} canUndo={false} favorLastThird={false} onFavorLastThird={() => {}} pick={null} onPick={() => {}} owner={false} />,
    );
    expect(html).toContain(">1<");
    expect(html).toContain('aria-label="Remove Japan"');
    expect(html).toContain(">Clear all<");
    expect(html).not.toContain(">Region<");
    expect(html).not.toContain('role="dialog"');
  });

  it("opens a grouped grid with full accessible names and no repeated maker labels", () => {
    localStorage.setItem("what-to-drink-library-layout", "grid");
    const html = renderToStaticMarkup(
      <Library bottles={bottles} wheel={[]} filters={emptyFilters()} onFilters={() => {}} onUndo={() => {}} canUndo={false} favorLastThird={false} onFavorLastThird={() => {}} pick={null} onPick={() => {}} owner={false} />,
    );
    expect(html).toContain('aria-pressed="true">Grid');
    expect(html).not.toContain('class="list"');
    const headings = [...html.matchAll(/<h2>([^<]+)<\/h2>/g)].map((match) => match[1]);
    const labels = [...html.matchAll(/aria-label="([^"]+)"/g)].map((match) => match[1]);
    expect(headings).toEqual(["Ardbeg", "Hakushu"]);
    expect(labels).toContain("Ardbeg Spectacular");
    expect(labels).toContain("Hakushu 12 Year");
    expect(labels.indexOf("Ardbeg Spectacular")).toBeLessThan(labels.indexOf("Hakushu 12 Year"));
    expect(html).not.toContain("card-distillery");
    expect(html).toContain("Islay · Scotland");
    expect(html).toContain(">Japan<");
    expect(html).not.toContain("Japan · Japan");
    expect(html).toContain(">×2<");
    expect(html).not.toContain("Full code");
    expect(html).not.toContain("CLOSED-NOTE");
  });
});

describe("expression detail", () => {
  const actions = { onEdit: () => {}, onKill: () => {}, onOpen: () => {} };

  it("shows the open bottle once and lists the others as status and location", async () => {
    const { container } = render(<ExpressionDetail bottles={[closedBottle, openBottle]} wheel={[]} owner={false} />);
    await userEvent.click(screen.getByRole("button", { name: /more bottle/ }));
    const html = container.innerHTML;
    expect(html.match(/bottle-fields/g)).toHaveLength(1);
    expect(html).toContain("OPEN-NOTE");
    expect(html).toContain("OPEN-TASTE");
    expect(html).not.toContain("CLOSED-NOTE");
    expect(html).not.toContain("CLOSED-TASTE");
    expect(html).toContain("Open · Bar");
    expect(html).toContain("Closed · Crate");
    expect(html).not.toContain("Mark open");
    expect(html).not.toContain(">Characteristics<");
  });

  it("groups grid characteristics by Subgroup, in the Family's color", () => {
    render(<ExpressionDetail bottles={[tasted]} wheel={wheel} owner={false} />);
    expect(screen.getByText("Characteristics")).toBeTruthy();
    const medicinal = screen.getByRole("group", { name: "Medicinal" });
    expect(within(medicinal).getByText("Medicinal")).toBeTruthy();
    expect(within(medicinal).getByText("iodine")).toBeTruthy();
    expect(familyColor(medicinal)).toBe("var(--wheel-green)");
  });

  it("shows primary cask and secondary cask on the Detail's line", () => {
    const drum = bottle({ primaryCask: ["Ex-bourbon", "Oloroso sherry"], secondaryCask: ["Rum"] });
    const html = renderToStaticMarkup(<ExpressionDetail bottles={[drum]} wheel={[]} owner={false} />);
    expect(html).toContain("Primary cask");
    expect(html).toContain("Ex-bourbon · Oloroso sherry");
    expect(html).toContain("Secondary cask");
    expect(html).toContain("Rum");
  });

  it("leaves out cask fields for a bottle with no casks recorded", () => {
    const html = renderToStaticMarkup(<ExpressionDetail bottles={[openBottle]} wheel={[]} owner={false} />);
    expect(html).not.toContain("Primary cask");
    expect(html).not.toContain("Secondary cask");
  });

  it("puts Mark open, Edit, and Kill on each physical bottle", async () => {
    render(<ExpressionDetail bottles={[closedBottle, openBottle]} wheel={[]} owner {...actions} />);
    await userEvent.click(screen.getByRole("button", { name: /more bottle/ }));
    const lines = screen.getAllByRole("listitem").map((line) => line.innerHTML);
    const open = lines.find((line) => line.includes("Open · Bar"));
    const closed = lines.find((line) => line.includes("Closed · Crate"));
    expect(open).toContain("Edit");
    expect(open).toContain("Kill → Graveyard");
    expect(open).not.toContain("Mark open");
    expect(closed).toContain("Mark open");
    expect(closed).toContain("Edit");
    expect(closed).toContain("Kill → Graveyard");
  });
});

describe("graveyard bottle fields", () => {
  it("shows a Society bottle's casks, and not the Society's own descriptions", () => {
    const society = bottle({
      status: "Killed",
      primaryCask: ["Refill ex-bourbon"],
      secondaryCask: ["PX sherry"],
      smws: {
        fullCode: "33.1",
        distilleryNo: "33",
        caskNo: "1",
        flavorProfile: "",
        smwsCask: "Second-fill barrel",
        secondaryMaturation: "Pedro Ximénez hogshead",
        nameIntl: "",
        vintage: "",
        smwsUrl: "",
      },
    });
    const html = renderToStaticMarkup(<BottleFields bottle={society} />);
    expect(html).toContain("Refill ex-bourbon");
    expect(html).toContain("PX sherry");
    expect(html).not.toContain("Second-fill barrel");
    expect(html).not.toContain("Pedro Ximénez hogshead");
  });
});

const wheel: WheelFamily[] = [
  { name: "Fruity", color: "Orange", subgroups: [{ name: "Citric", descriptors: ["orange"] }] },
  { name: "Peaty", color: "Green", subgroups: [{ name: "Medicinal", descriptors: ["iodine"] }] },
];
const tasted = bottle({
  id: "tasted",
  wheelFamilies: ["peaty"],
  wheelSubgroups: ["Medicinal"],
  wheelDescriptors: ["IODINE", "raisins"],
});

describe("Flavor Wheel terms", () => {
  it("lists Subgroups and Descriptors in their Family's color, as the Wheel Glossary writes them, with no Families chips", () => {
    const html = renderToStaticMarkup(<ExpressionDetail bottles={[tasted]} wheel={wheel} owner={false} />);
    expect(html).not.toContain(">Families<");
    expect(html).toContain(">Medicinal</span>");
    expect(html).toContain(">iodine</span>");
    expect(html).not.toContain("IODINE");
  });

  it("shows Subgroups and Descriptors only in the characteristics, not again in their own lanes", () => {
    const html = renderToStaticMarkup(<ExpressionDetail bottles={[tasted]} wheel={wheel} owner={false} />);
    expect(html).not.toContain(">Subgroups<");
    expect(html).not.toContain(">Descriptors<");
    expect(html.match(/>iodine</g)).toHaveLength(1);
  });

  it("gathers the terms of every bottle of the expression", () => {
    const backup = { ...closedBottle, wheelFamilies: ["Fruity"], wheelDescriptors: ["orange"] };
    render(<ExpressionDetail bottles={[backup, tasted]} wheel={wheel} owner={false} />);
    expect(within(screen.getByRole("group", { name: "Citric" })).getByText("orange")).toBeTruthy();
    expect(within(screen.getByRole("group", { name: "Medicinal" })).getByText("iodine")).toBeTruthy();
  });

  it("puts an opened list row's details between its title and its characteristics, shown once", () => {
    const html = renderToStaticMarkup(
      <Library bottles={[tasted]} wheel={wheel} filters={emptyFilters()} onFilters={() => {}} onUndo={() => {}} canUndo={false} favorLastThird={false} onFavorLastThird={() => {}} pick={tasted} onPick={() => {}} owner={false} />,
    );
    const title = html.indexOf("<strong><em>Spectacular</em></strong>");
    expect(title).toBeGreaterThan(-1);
    expect(html.indexOf("bottle-fields")).toBeGreaterThan(title);
    expect(html.indexOf(">Characteristics<")).toBeGreaterThan(html.indexOf("bottle-fields"));
    expect(html.match(/>Characteristics</g)).toHaveLength(1);
  });

  it("puts an opened list row's owner actions after its characteristics", () => {
    const html = renderToStaticMarkup(
      <Library bottles={[tasted]} wheel={wheel} filters={emptyFilters()} onFilters={() => {}} onUndo={() => {}} canUndo={false} favorLastThird={false} onFavorLastThird={() => {}} pick={tasted} onPick={() => {}} owner onEdit={() => {}} />,
    );
    expect(html.indexOf(">Edit<")).toBeGreaterThan(html.indexOf(">Characteristics<"));
  });

  it("opens and closes a list row from its characteristics", async () => {
    render(
      <Library bottles={[tasted]} wheel={wheel} filters={emptyFilters()} onFilters={() => {}} onUndo={() => {}} canUndo={false} favorLastThird={false} onFavorLastThird={() => {}} pick={null} onPick={() => {}} owner={false} />,
    );
    const row = screen.getByRole("button", { name: /Spectacular/ });
    await userEvent.click(screen.getByText("iodine"));
    expect(row.getAttribute("aria-expanded")).toBe("true");
    await userEvent.click(screen.getByText("iodine"));
    expect(row.getAttribute("aria-expanded")).toBe("false");
  });

  it("shows nothing for a bottle not tasted for the wheel yet", () => {
    const html = renderToStaticMarkup(<ExpressionDetail bottles={[openBottle]} wheel={wheel} owner={false} />);
    expect(html).not.toContain(">Characteristics<");
  });

  it("shows each list row's Subgroups with their Descriptors in the Family's color, strays last and neutral", () => {
    render(
      <Library bottles={[tasted]} wheel={wheel} filters={emptyFilters()} onFilters={() => {}} onUndo={() => {}} canUndo={false} favorLastThird={false} onFavorLastThird={() => {}} pick={null} onPick={() => {}} owner={false} />,
    );
    const groups = ["Medicinal", "Other"].map((name) => screen.getByRole("group", { name }));
    expect(groups[0].compareDocumentPosition(groups[1])).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
    expect(groups.map(familyColor)).toEqual(["var(--wheel-green)", "var(--text-muted)"]);
    expect(within(groups[1]).getByText("raisins")).toBeTruthy();
  });

  it("shows a Graveyard bottle's Characteristics and large Flavor Wheel when it is opened, with no Families chips", async () => {
    render(<Graveyard bottles={[{ ...tasted, status: "Killed" }]} wheel={wheel} />);
    await userEvent.click(screen.getByRole("button", { name: /Ardbeg/ }));
    expect(screen.getByRole("img", { name: "Flavor Wheel" })).toBeTruthy();
    const medicinal = screen.getByRole("group", { name: "Medicinal" });
    expect(within(medicinal).getByText("iodine")).toBeTruthy();
    expect(familyColor(medicinal)).toBe("var(--wheel-green)");
    expect(screen.queryByText("Families")).toBeNull();
    expect(screen.queryByText("Subgroups")).toBeNull();
    expect(screen.queryByText("Flavor families")).toBeNull();
  });

  it("names every Family on the Graveyard bottle's wheel", async () => {
    render(<Graveyard bottles={[{ ...tasted, status: "Killed" }]} wheel={wheel} />);
    await userEvent.click(screen.getByRole("button", { name: /Ardbeg/ }));
    expect(screen.getByText("Peaty", { selector: "textPath" })).toBeTruthy();
    expect(screen.getByText("Fruity", { selector: "textPath" })).toBeTruthy();
  });

  it("shows a Graveyard bottle with no wheel terms a wheel with no Family lit", async () => {
    render(<Graveyard bottles={[{ ...openBottle, status: "Killed" }]} wheel={wheel} />);
    await userEvent.click(screen.getByRole("button", { name: /Ardbeg/ }));
    expect(screen.getByRole("img", { name: "Flavor Wheel" })).toBeTruthy();
  });

  it("shows no wheel for a Graveyard bottle when no Flavor Wheel has been imported", async () => {
    render(<Graveyard bottles={[{ ...tasted, status: "Killed" }]} wheel={[]} />);
    await userEvent.click(screen.getByRole("button", { name: /Ardbeg/ }));
    expect(screen.queryByRole("img", { name: "Flavor Wheel" })).toBeNull();
  });
});

describe("opened detail's large Flavor Wheel", () => {
  const library = (bottleList: Bottle[], pick: Bottle | null = null) => (
    <Library bottles={bottleList} wheel={wheel} filters={emptyFilters()} onFilters={() => {}} onUndo={() => {}} canUndo={false} favorLastThird={false} onFavorLastThird={() => {}} pick={pick} onPick={() => {}} owner={false} />
  );

  it("shows the wheel to the right of the Characteristics, and no Families chips", () => {
    const html = renderToStaticMarkup(<ExpressionDetail bottles={[tasted]} wheel={wheel} owner={false} />);
    expect(html).toContain('aria-label="Flavor Wheel"');
    expect(html.indexOf(">Characteristics<")).toBeLessThan(html.indexOf('aria-label="Flavor Wheel"'));
    expect(html).not.toContain(">Families<");
  });

  it("names every Family around the wheel's edge, and only in the opened detail", () => {
    const detail = renderToStaticMarkup(<ExpressionDetail bottles={[tasted]} wheel={wheel} owner={false} />);
    expect(detail).toContain(">Fruity</textPath>");
    expect(detail).toContain(">Peaty</textPath>");
    expect(renderToStaticMarkup(library([tasted]))).not.toContain("textPath");
  });

  it("draws one wheel for an expression with several bottles", () => {
    const html = renderToStaticMarkup(<ExpressionDetail bottles={[tasted, closedBottle]} wheel={wheel} owner={false} />);
    expect(html.match(/aria-label="Flavor Wheel"/g)).toHaveLength(1);
  });

  it("shows no wheel when no Flavor Wheel has been imported", () => {
    const html = renderToStaticMarkup(<ExpressionDetail bottles={[tasted]} wheel={[]} owner={false} />);
    expect(html).not.toContain("Flavor Wheel");
  });

  it("shows the same wheel for the Pick's opened bottle", () => {
    const html = renderToStaticMarkup(library([tasted], tasted));
    expect(html.match(/aria-label="Flavor Wheel"/g)).toHaveLength(1);
    expect(html).not.toContain(">Families<");
  });

  it("keeps a grid card's small wheel when it is opened, and adds the large one", async () => {
    render(library([tasted]));
    await userEvent.click(screen.getByRole("button", { name: "Grid" }));
    expect(screen.getAllByRole("img", { name: "Flavor Wheel" })).toHaveLength(1);
    await userEvent.click(screen.getByRole("button", { name: /Spectacular/ }));
    expect(screen.getAllByRole("img", { name: "Flavor Wheel" })).toHaveLength(2);
  });
});

describe("Wheel picture on a collapsed list row", () => {
  const library = (bottleList: Bottle[], wheelList: WheelFamily[] = wheel) => (
    <Library bottles={bottleList} wheel={wheelList} filters={emptyFilters()} onFilters={() => {}} onUndo={() => {}} canUndo={false} favorLastThird={false} onFavorLastThird={() => {}} pick={null} onPick={() => {}} owner={false} />
  );
  const pictures = (html: string) => html.match(/aria-label="Flavor Wheel"/g) ?? [];

  it("shows the wheel after the row's Characteristics", () => {
    const html = renderToStaticMarkup(library([tasted]));
    expect(html.indexOf('aria-label="Flavor Wheel"')).toBeGreaterThan(html.indexOf(">Characteristics<"));
  });

  it("shows one wheel for an expression with several bottles", () => {
    expect(pictures(renderToStaticMarkup(library([tasted, closedBottle])))).toHaveLength(1);
  });

  it("shows a wheel for a bottle with no wheel terms", () => {
    expect(pictures(renderToStaticMarkup(library([openBottle])))).toHaveLength(1);
  });

  it("shows no wheel when no Flavor Wheel has been imported", () => {
    expect(pictures(renderToStaticMarkup(library([tasted], [])))).toHaveLength(0);
  });

  it("opens the row when the wheel is clicked", async () => {
    render(library([tasted]));
    const row = screen.getByRole("button", { name: /Spectacular/ });
    await userEvent.click(screen.getByRole("img", { name: "Flavor Wheel" }));
    expect(row.getAttribute("aria-expanded")).toBe("true");
  });

});

describe("Wheel picture on a grid card", () => {
  const card = (bottleList: Bottle[], wheelList: WheelFamily[] = wheel, picked = false) => {
    const [row] = groupLibrary(bottleList);
    return renderToStaticMarkup(
      <LibraryCard row={row} wheel={wheelList} expanded={false} onToggle={() => {}} picked={picked} where="Bar" showDistillery={false} />,
    );
  };
  const pictures = (html: string) => html.match(/aria-label="Flavor Wheel"/g) ?? [];
  const library = (bottleList: Bottle[]) => (
    <Library bottles={bottleList} wheel={wheel} filters={emptyFilters()} onFilters={() => {}} onUndo={() => {}} canUndo={false} favorLastThird={false} onFavorLastThird={() => {}} pick={null} onPick={() => {}} owner={false} />
  );

  it("shows the wheel where the Family dots were, and no Family dots", () => {
    const html = card([tasted]);
    expect(pictures(html)).toHaveLength(1);
    expect(html).not.toContain("family-dot");
    expect(html).not.toContain("card-swatches");
  });

  it("draws the wheel from the bottle the card shows, the open one", () => {
    const closedWithTerms = { ...closedBottle, wheelFamilies: ["Fruity"] };
    const html = card([closedWithTerms, tasted]);
    expect(heroBottle([closedWithTerms, tasted])).toBe(tasted);
    expect(html).toContain(renderToStaticMarkup(<WheelPicture wheel={wheel} bottle={tasted} size="small" />));
    expect(html).not.toContain(renderToStaticMarkup(<WheelPicture wheel={wheel} bottle={closedWithTerms} size="small" />));
  });

  it("shows one wheel for an expression with several bottles", () => {
    expect(pictures(card([tasted, closedBottle]))).toHaveLength(1);
  });

  it("shows a faded wheel for a bottle with no wheel terms", () => {
    expect(pictures(card([openBottle]))).toHaveLength(1);
  });

  it("shows no wheel and no gap when no Flavor Wheel has been imported", () => {
    const html = card([tasted], []);
    expect(pictures(html)).toHaveLength(0);
    expect(html).not.toContain("card-wheel");
  });

  it("puts ×N on the title's line, with a wheel", () => {
    const html = card([openBottle, closedBottle]);
    expect(html).toContain('<span class="card-titlerow"><em class="card-expression">Spectacular</em><span class="stock">×2</span></span>');
  });

  it("puts ×N on the title's line, with no wheel", () => {
    const html = card([openBottle, closedBottle], []);
    expect(html).toContain('<span class="card-titlerow"><em class="card-expression">Spectacular</em><span class="stock">×2</span></span>');
  });

  it("gives a picked card 'Your dram' above the title and 'Bottle is at' below it", () => {
    const html = card([tasted], wheel, true);
    const dram = html.indexOf('<span class="your-dram">Your dram</span>');
    const title = html.indexOf('<em class="card-expression">');
    const where = html.indexOf('<span class="card-where">Bottle is at: Bar</span>');
    expect(dram).toBeGreaterThan(-1);
    expect(title).toBeGreaterThan(dram);
    expect(where).toBeGreaterThan(title);
  });

  it("opens the card when its wheel is clicked", async () => {
    render(library([tasted]));
    await userEvent.click(screen.getByRole("button", { name: "Grid" }));
    const cardButton = screen.getByRole("button", { name: /Spectacular/ });
    await userEvent.click(screen.getByRole("img", { name: "Flavor Wheel" }));
    expect(cardButton.getAttribute("aria-expanded")).toBe("true");
  });

  it("shows the grid card's wheel with no Family dots in the grid", async () => {
    render(library([tasted]));
    await userEvent.click(screen.getByRole("button", { name: "Grid" }));
    expect(screen.getAllByRole("img", { name: "Flavor Wheel" })).toHaveLength(1);
    expect(document.querySelector(".family-dot")).toBeNull();
  });
});

describe("library card", () => {
  it("keeps the full name on the card", () => {
    const [row] = groupLibrary([openBottle, closedBottle]);
    const html = renderToStaticMarkup(<LibraryCard row={row} wheel={[]} expanded={false} onToggle={() => {}} />);
    expect(html).toContain('aria-label="Ardbeg Spectacular"');
    expect(html).toContain('title="Ardbeg Spectacular"');
    expect(html).toContain(">×2<");
    expect(html).toContain("Age: NAS");
    expect(html).toContain("ABV: 46%");
  });

  it("draws no Family swatches, only the Wheel picture", () => {
    const [row] = groupLibrary([tasted, { ...closedBottle, wheelFamilies: ["Fruity", "Peaty"] }]);
    const html = renderToStaticMarkup(<LibraryCard row={row} wheel={wheel} expanded={false} onToggle={() => {}} />);
    expect(html).not.toContain("family-dot");
    expect(html).toContain('aria-label="Flavor Wheel"');
  });
});

describe("sticky header and Library bar", () => {
  type Seen = { target: Element; isIntersecting: boolean; boundingClientRect: { top: number } };
  let fire: (entries: Seen[]) => void = () => {};
  let watched: Element[] = [];
  beforeEach(() => {
    watched = [];
    vi.stubGlobal(
      "IntersectionObserver",
      class {
        constructor(callback: (entries: Seen[]) => void) {
          fire = callback;
        }
        observe(el: Element) {
          watched.push(el);
        }
        disconnect() {}
      },
    );
  });
  const scrollPast = (which: "top" | "end") =>
    act(() => fire([{ target: watched[which === "top" ? 0 : 1], isIntersecting: false, boundingClientRect: { top: -10 } }]));
  const library = (filters = emptyFilters(), onFilters = vi.fn(), onPick = vi.fn()) => (
    <Library bottles={bottles} wheel={[]} filters={filters} onFilters={onFilters} onUndo={() => {}} canUndo={false} favorLastThird={false} onFavorLastThird={() => {}} pick={null} onPick={onPick} owner={false} />
  );

  it("pins distillery headings to the header's full height, padding and border included", () => {
    type Sized = { target: Element; contentRect: { height: number }; borderBoxSize: { blockSize: number }[] };
    let resize: (entries: Sized[]) => void = () => {};
    let box: string | undefined;
    vi.stubGlobal(
      "ResizeObserver",
      class {
        constructor(callback: (entries: Sized[]) => void) {
          resize = callback;
        }
        observe(_el: Element, options?: { box?: string }) {
          box = options?.box;
        }
        disconnect() {}
      },
    );
    const { container } = render(library());
    const head = container.querySelector(".library-head")!;
    act(() => resize([{ target: head, contentRect: { height: 55 }, borderBoxSize: [{ blockSize: 68 }] }]));
    expect(box).toBe("border-box");
    expect(container.querySelector<HTMLElement>(".library-panel")!.style.getPropertyValue("--library-head-h")).toBe("68px");
  });

  it("shrinks the header once you scroll", () => {
    const { container } = render(library());
    const head = container.querySelector(".library-head");
    expect(head).not.toHaveClass("compact");
    scrollPast("top");
    expect(head).toHaveClass("compact");
  });

  it("raises the Library bar only once the header has scrolled away, with no Filters button", () => {
    render(library());
    expect(screen.queryByRole("region", { name: "Library bar" })).toBeNull();
    scrollPast("end");
    const bar = screen.getByRole("region", { name: "Library bar" });
    expect(within(bar).getByRole("textbox", { name: "Search the Library" })).toHaveValue("");
    expect(within(bar).queryByRole("button", { name: /Filters/ })).toBeNull();
    expect(within(bar).getByRole("button", { name: "Pick from 3" })).toBeEnabled();
  });

  it("says No pours available on the bar, as the drawer does, when the Place has nothing to Pick", () => {
    render(library({ ...emptyFilters(), place: "apartment" }));
    scrollPast("end");
    const bar = screen.getByRole("region", { name: "Library bar" });
    expect(within(bar).getByRole("button", { name: "No pours available" })).toBeDisabled();
  });

  it("shows no filter chips, showing count or Undo", () => {
    render(library({ ...emptyFilters(), regions: ["Islay"] }));
    scrollPast("end");
    const bar = screen.getByRole("region", { name: "Library bar" });
    expect(within(bar).getAllByRole("button")).toEqual([within(bar).getByRole("button", { name: /^Pick from/ })]);
    expect(bar).not.toHaveTextContent(/showing|Islay/);
  });

  it("picks from the bar", async () => {
    vi.stubGlobal("matchMedia", () => ({ matches: true }));
    const onPick = vi.fn();
    render(library(emptyFilters(), vi.fn(), onPick));
    scrollPast("end");
    await userEvent.click(screen.getByRole("button", { name: "Pick from 3" }));
    expect(onPick).toHaveBeenCalledWith(expect.objectContaining({ distillery: expect.any(String) }));
  });
});

describe("opened list row header (#96)", () => {
  const library = (pick: Bottle | null) => (
    <Library bottles={[tasted]} wheel={wheel} filters={emptyFilters()} onFilters={() => {}} onUndo={() => {}} canUndo={false} favorLastThird={false} onFavorLastThird={() => {}} pick={pick} onPick={() => {}} owner={false} />
  );

  it("marks an opened list row's header, and leaves a collapsed one's as it was", () => {
    expect(renderToStaticMarkup(library(tasted))).toContain('class="row-main open"');
    const collapsed = renderToStaticMarkup(library(null));
    expect(collapsed).toContain('class="row-main"');
    expect(collapsed).not.toContain("row-main open");
  });
});

describe("Bottles section (#96)", () => {
  const actions = { onEdit: () => {}, onKill: () => {}, onOpen: () => {} };

  it("lists a single bottle in the Bottles section, with its status and location", () => {
    const html = renderToStaticMarkup(<ExpressionDetail bottles={[openBottle]} wheel={[]} owner={false} />);
    expect(html.match(/class="bottle-splits"/g)).toHaveLength(1);
    expect(html).toContain(">Bottles<");
    expect(html).toContain("Open · Bar");
  });

  it("says not tagged yet for a bottle with no location", () => {
    const unplaced = bottle({ id: "unplaced", status: "Closed", location: "" });
    const html = renderToStaticMarkup(<ExpressionDetail bottles={[unplaced]} wheel={[]} owner={false} />);
    expect(html).toContain("Closed · not tagged yet");
  });

  it("shows a guest no action on a single bottle's line", () => {
    const html = renderToStaticMarkup(<ExpressionDetail bottles={[openBottle]} wheel={[]} owner={false} {...actions} />);
    expect(html).not.toContain("owner-actions");
    expect(html).not.toContain(">Edit<");
  });

  it("gives the owner the same actions on a single bottle's line as on each of several", () => {
    const html = renderToStaticMarkup(<ExpressionDetail bottles={[openBottle]} wheel={[]} owner {...actions} />);
    const [line] = [...html.matchAll(/<li>([\s\S]*?)<\/li>/g)].map((match) => match[1]);
    expect(line).toContain("Edit");
    expect(line).toContain("Kill → Graveyard");
    expect(line).not.toContain("Mark open");
  });
});

describe("Hero bottle and the caret (#98)", () => {
  const EARLY = "2026-12-01T20:00:00.000Z";
  const LATE = "2026-12-20T20:00:00.000Z";
  const older = bottle({ id: "older", location: "Bar", notes: "OLDER-NOTE", wheelFamilies: ["Fruity"], updatedAt: EARLY });
  const hero = bottle({
    id: "hero",
    location: "Cabinet",
    notes: "HERO-NOTE",
    tastingNotes: "HERO-TASTE",
    region: "Highland",
    theme: "Peated",
    primaryCask: ["Rum"],
    wheelFamilies: tasted.wheelFamilies,
    wheelSubgroups: tasted.wheelSubgroups,
    wheelDescriptors: tasted.wheelDescriptors,
    updatedAt: LATE,
  });
  const backup = bottle({ id: "backup", status: "Closed", location: "", notes: "BACKUP-NOTE" });
  const several = [older, backup, hero];

  type Shown = { pick?: Bottle | null; owner?: boolean };
  /** Holds the cellar the way the App does, and changes it with the same rules. */
  function Cellar({ start, pick = null, owner = false }: Shown & { start: Bottle[] }) {
    const [catalog, setCatalog] = useState<Catalog>({ schemaVersion: 1, importedAt: EARLY, bottles: start, graveyard: [], recentlyPoured: [], wheel });
    return (
      <Library
        bottles={catalog.bottles} wheel={wheel} filters={emptyFilters()} onFilters={() => {}} onUndo={() => {}} canUndo={false} favorLastThird={false} onFavorLastThird={() => {}} pick={pick} onPick={() => {}} owner={owner}
        onEdit={(b) => setCatalog(upsertBottle(catalog, { ...b, notes: `EDITED ${b.id}` }))}
        onOpen={(id) => setCatalog(upsertBottle(catalog, { ...catalog.bottles.find((b) => b.id === id)!, status: "Open" }))}
        onKill={(id) => setCatalog(killBottle(catalog, id))}
      />
    );
  }
  /** The Hero bottle's Wheel, written the way the page writes it. */
  const heroWheel = (size: "small" | "large") => {
    const page = document.createElement("div");
    page.innerHTML = renderToStaticMarkup(<WheelPicture wheel={wheel} bottle={hero} size={size} />);
    return page.querySelector("svg")!.textContent + [...page.querySelectorAll("path")].map((path) => path.getAttribute("d")).join();
  };
  const wheelIn = (selector: string) => {
    const svg = document.querySelector(`${selector} .wheel-picture`)!;
    return svg.textContent + [...svg.querySelectorAll("path")].map((path) => path.getAttribute("d")).join();
  };
  const detail = () => document.querySelector<HTMLElement>(".detail")!;
  const lines = () => within(detail()).getAllByRole("listitem").map((line) => line.firstElementChild!.textContent);
  const caret = () => within(detail()).getByRole("button", { name: /more bottle/ });
  const openDetail = async (start: Bottle[], shown: Shown = {}) => {
    render(<Cellar start={start} {...shown} />);
    if (!shown.pick) await userEvent.click(screen.getByRole("button", { name: /Spectacular/ }));
  };
  /** The action on the line that reads `line`. */
  const act = async (line: string, name: string) => {
    const item = within(detail()).getAllByRole("listitem").find((li) => li.firstElementChild!.textContent === line)!;
    await userEvent.click(within(item).getByRole("button", { name }));
  };

  beforeEach(() => {
    Element.prototype.scrollIntoView ??= () => {};
  });

  it("takes the Detail's fields and its Wheel from the Hero bottle", async () => {
    await openDetail(several);
    for (const text of ["HERO-NOTE", "HERO-TASTE", "Highland", "Rum"]) expect(detail()).toHaveTextContent(text);
    expect(detail()).not.toHaveTextContent("OLDER-NOTE");
    expect(detail()).not.toHaveTextContent("BACKUP-NOTE");
    expect(wheelIn(".detail")).toBe(heroWheel("large"));
  });

  it("draws the Hero bottle's Wheel on a collapsed row and on a card", async () => {
    render(<Cellar start={several} />);
    expect(wheelIn(".row")).toBe(heroWheel("small"));
    await userEvent.click(screen.getByRole("button", { name: "Grid" }));
    expect(wheelIn(".library-card")).toBe(heroWheel("small"));
  });

  it("shows only the Hero bottle's line, over a closed caret that counts the others", async () => {
    await openDetail(several);
    expect(lines()).toEqual(["Open · Cabinet"]);
    expect(caret()).toHaveAccessibleName("2 more bottles · 1 Open, 1 Closed");
    expect(caret()).toHaveAttribute("aria-expanded", "false");
  });

  it("shows no caret for an expression with one bottle", async () => {
    await openDetail([hero]);
    expect(lines()).toEqual(["Open · Cabinet"]);
    expect(within(detail()).queryByRole("button", { name: /more bottle/ })).toBeNull();
  });

  it("leaves a status with none out of the caret's label", async () => {
    await openDetail([hero, backup]);
    expect(caret()).toHaveAccessibleName("1 more bottle · 1 Closed");
  });

  it("lists every other bottle in cellar order when opened, and hides them again when closed", async () => {
    await openDetail([backup, older, hero]);
    await userEvent.click(caret());
    expect(caret()).toHaveAttribute("aria-expanded", "true");
    expect(lines()).toEqual(["Open · Cabinet", "Closed · not tagged yet", "Open · Bar"]);
    await userEvent.click(caret());
    expect(caret()).toHaveAttribute("aria-expanded", "false");
    expect(lines()).toEqual(["Open · Cabinet"]);
  });

  it("gives the owner actions on every line, and a guest none", async () => {
    await openDetail(several, { owner: true });
    await userEvent.click(caret());
    const buttons = within(detail()).getAllByRole("listitem").map((li) => within(li).getAllByRole("button").map((b) => b.textContent));
    expect(buttons).toEqual([["Edit", "Kill → Graveyard"], ["Edit", "Kill → Graveyard"], ["Mark open", "Edit", "Kill → Graveyard"]]);
    cleanup();
    await openDetail(several);
    await userEvent.click(caret());
    expect(detail().querySelector(".owner-actions")).toBeNull();
  });

  it("opens the caret for a Pick behind it, and leaves the Hero bottle as it was", () => {
    render(<Cellar start={several} pick={older} />);
    expect(caret()).toHaveAttribute("aria-expanded", "true");
    expect(lines()).toEqual(["Open · Cabinet", "Open · Bar", "Closed · not tagged yet"]);
    expect(detail()).toHaveTextContent("HERO-NOTE");
  });

  it("leaves the caret closed for a Pick on the Hero bottle", () => {
    render(<Cellar start={several} pick={hero} />);
    expect(caret()).toHaveAttribute("aria-expanded", "false");
  });

  it("opens the caret for a new Pick when the Detail is already open", async () => {
    const { rerender } = render(<Cellar start={several} pick={hero} />);
    rerender(<Cellar start={several} pick={older} />);
    expect(caret()).toHaveAttribute("aria-expanded", "true");
    await userEvent.click(caret());
    expect(caret()).toHaveAttribute("aria-expanded", "false");
  });

  it("moves to the next Hero bottle as the owner edits, kills, and opens bottles", async () => {
    await openDetail(several, { owner: true });
    await userEvent.click(caret());
    await act("Open · Bar", "Edit");
    expect(lines()[0]).toBe("Open · Bar");
    expect(detail()).toHaveTextContent("EDITED older");
    await act("Open · Bar", "Kill → Graveyard");
    expect(lines()).toEqual(["Open · Cabinet", "Closed · not tagged yet"]);
    expect(detail()).toHaveTextContent("HERO-NOTE");
    await act("Closed · not tagged yet", "Mark open");
    expect(lines()[0]).toBe("Open · not tagged yet");
    expect(detail()).toHaveTextContent("BACKUP-NOTE");
  });
});

describe("Pour This Dram (#37)", () => {
  const AT = "2026-12-26T02:00:00.000Z";
  const poured = bottle({ id: "poured", location: "Bar", drams: [AT, AT, AT], updatedAt: AT });
  const cellar = [
    poured,
    bottle({ id: "once", location: "Cabinet", drams: [AT] }),
    bottle({ id: "never", location: "Shelf" }),
    bottle({ id: "sealed", status: "Closed", location: "Crate" }),
    bottle({ id: "drained", status: "empty", location: "Bin", drams: [AT] }),
  ];
  const openLines = async (owner: boolean, onPour = () => {}) => {
    render(<ExpressionDetail bottles={cellar} wheel={[]} owner={owner} onPour={onPour} />);
    await userEvent.click(screen.getByRole("button", { name: /more bottles/ }));
    return screen.getAllByRole("listitem");
  };

  it("shows everyone each Open bottle's own dram count, and none on a bottle that isn't Open", async () => {
    const lines = await openLines(false);
    expect(lines.map((line) => [...line.children].map((part) => part.textContent!.replace("\u00a0", " ")))).toEqual([
      ["Open · Bar", "3 drams"],
      ["Open · Cabinet", "1 dram"],
      ["Open · Shelf", "0 drams"],
      ["Closed · Crate"],
      ["empty · Bin"],
    ]);
  });

  it("sets the dram count at 14px, as DESIGN.md does every count", async () => {
    const [line] = await openLines(false);
    expect(applied(within(line).getByText(/drams$/), "font-size", 1280)).toBe("var(--type-14)");
  });

  it("offers Pour This Dram on each Open bottle's line only, once the owner lock is open", async () => {
    const onPour = vi.fn();
    const lines = await openLines(true, onPour);
    const pours = lines.map((line) => within(line).queryByRole("button", { name: "Pour This Dram" }));
    expect(pours.map(Boolean)).toEqual([true, true, true, false, false]);
    await userEvent.click(pours[1]!);
    expect(onPour.mock.calls).toEqual([["once"]]);
  });

  it("leaves Pour This Dram out of the page while the owner lock is closed", async () => {
    await openLines(false);
    expect(screen.queryByText("Pour This Dram")).toBeNull();
  });

  it("shows no dram count on the expression's collapsed row", () => {
    render(<Library bottles={cellar} wheel={[]} filters={emptyFilters()} onFilters={() => {}} onUndo={() => {}} canUndo={false} favorLastThird={false} onFavorLastThird={() => {}} pick={null} onPick={() => {}} owner />);
    expect(document.querySelector(".row")).not.toHaveTextContent(/\bdrams?\b/);
  });
});

describe("detail reorder (#96)", () => {
  const detailLine = (html: string) => html.match(/<p class="detail-line">([\s\S]*?)<\/p>/)?.[1] ?? "";
  const libraryWith = (bottleList: Bottle[], wheelList: WheelFamily[] = []) => (
    <Library bottles={bottleList} wheel={wheelList} filters={emptyFilters()} onFilters={() => {}} onUndo={() => {}} canUndo={false} favorLastThird={false} onFavorLastThird={() => {}} pick={null} onPick={() => {}} owner={false} />
  );
  const inOrder = (html: string, markers: string[]) => {
    const at = markers.map((marker) => html.indexOf(marker));
    markers.forEach((marker, i) => expect(at[i], marker).toBeGreaterThan(-1));
    expect(at).toEqual([...at].sort((a, b) => a - b));
  };
  const society = bottle({
    id: "society",
    bottling: "Spectacular",
    notes: "SOC-NOTE",
    tastingNotes: "SOC-TASTE",
    theme: "Spicy & Sweet",
    primaryCask: ["Refill ex-bourbon"],
    secondaryCask: ["PX sherry"],
    smws: {
      fullCode: "33.1",
      distilleryNo: "33",
      caskNo: "1",
      flavorProfile: "Fruity",
      smwsCask: "Second-fill barrel",
      secondaryMaturation: "PX hogshead",
      nameIntl: "Smoky Dream",
      vintage: "2009",
      smwsUrl: "https://www.smws.com/33.1",
    },
  });
  const full = {
    ...society,
    id: "full",
    wheelFamilies: tasted.wheelFamilies,
    wheelSubgroups: tasted.wheelSubgroups,
    wheelDescriptors: tasted.wheelDescriptors,
  };

  it("drops the fields the list row already shows", () => {
    const html = renderToStaticMarkup(<ExpressionDetail bottles={[full]} wheel={wheel} owner={false} />);
    expect(html).not.toMatch(/<dt>(Distillery \/ Producer|Bottling|Age|ABV %|Status|Location)<\/dt>/);
  });

  it("shows Region and the casks on one line under the header, and leaves out an empty one", () => {
    const html = renderToStaticMarkup(<ExpressionDetail bottles={[society]} wheel={[]} owner={false} />);
    const line = detailLine(html);
    expect(line).toContain("Region");
    expect(line).toContain("Islay");
    expect(line).toContain("Refill ex-bourbon");
    expect(line).toContain("PX sherry");
    expect(html.indexOf('class="detail-line"')).toBeLessThan(html.indexOf("SOC-NOTE"));
    const bare = bottle({ id: "bare", region: "", primaryCask: [], secondaryCask: [] });
    expect(renderToStaticMarkup(<ExpressionDetail bottles={[bare]} wheel={[]} owner={false} />)).not.toContain(
      'class="detail-line"',
    );
  });

  it("shows the Profile on a grid card's Detail line, and not on a list row's", async () => {
    const onGrid = renderToStaticMarkup(<ExpressionDetail bottles={[society]} wheel={[]} owner={false} showProfile />);
    expect(detailLine(onGrid)).toContain("Spicy &amp; Sweet");
    const onList = renderToStaticMarkup(<ExpressionDetail bottles={[society]} wheel={[]} owner={false} />);
    expect(detailLine(onList)).not.toContain("Spicy");

    localStorage.setItem("what-to-drink-library-layout", "grid");
    render(libraryWith([society]));
    await userEvent.click(screen.getByRole("button", { name: /Spectacular/ }));
    expect(document.querySelector(".detail-line")!.textContent).toContain("Spicy & Sweet");
  });

  it("reads the line, the flavor, Tasting notes, Notes, Society, then Bottles", () => {
    const html = renderToStaticMarkup(<ExpressionDetail bottles={[full]} wheel={wheel} owner={false} />);
    inOrder(html, ["Refill ex-bourbon", ">Characteristics<", "SOC-TASTE", "SOC-NOTE", "Society listing", ">Bottles<"]);
  });

  it("shows a Society bottle's vintage and listing link after Notes, and none of its other descriptions", () => {
    const html = renderToStaticMarkup(<ExpressionDetail bottles={[society]} wheel={[]} owner={false} />);
    expect(html).toContain("<dt>Vintage</dt><dd>2009</dd>");
    expect(html).toContain('href="https://www.smws.com/33.1"');
    expect(html.indexOf("Society listing")).toBeGreaterThan(html.indexOf("SOC-NOTE"));
    for (const hidden of ["Full code", "Distillery no.", "Cask no.", "Flavor profile", "Fruity", "SMWS cask", "Second-fill barrel", "Secondary maturation", "PX hogshead", "Name (intl)", "Smoky Dream"]) {
      expect(html).not.toContain(hidden);
    }
  });

  it("shows no Society section for a Society bottle with no vintage or link, nor for a bottle with no Society record", () => {
    const bare = bottle({ smws: { ...society.smws!, vintage: "", smwsUrl: "" } });
    expect(renderToStaticMarkup(<ExpressionDetail bottles={[bare]} wheel={[]} owner={false} />)).not.toContain('class="society"');
    expect(renderToStaticMarkup(<ExpressionDetail bottles={[openBottle]} wheel={[]} owner={false} />)).not.toContain('class="society"');
  });

  it("lists the Bottles section once even for one bottle, each line with its status and location", () => {
    const html = renderToStaticMarkup(<ExpressionDetail bottles={[openBottle]} wheel={[]} owner={false} />);
    expect(html.match(/class="bottle-splits"/g)).toHaveLength(1);
    expect(html).toContain("Open · Bar");
    const unplaced = bottle({ id: "unplaced", status: "Closed", location: "" });
    expect(renderToStaticMarkup(<ExpressionDetail bottles={[unplaced]} wheel={[]} owner={false} />)).toContain(
      "Closed · not tagged yet",
    );
  });

  it("shows a guest no action on the Bottles line", () => {
    const html = renderToStaticMarkup(<ExpressionDetail bottles={[openBottle]} wheel={[]} owner={false} onEdit={() => {}} />);
    expect(html).not.toContain("owner-actions");
    expect(html).not.toContain(">Edit<");
  });

  it("still finds a Society bottle by its Society code or name", () => {
    const bySearch = (search: string) =>
      renderToStaticMarkup(
        <Library bottles={[society, hakushu]} wheel={[]} filters={{ ...emptyFilters(), search }} onFilters={() => {}} onUndo={() => {}} canUndo={false} favorLastThird={false} onFavorLastThird={() => {}} pick={null} onPick={() => {}} owner={false} />,
      );
    expect(bySearch("33.1")).toContain("Spectacular");
    expect(bySearch("smoky dream")).toContain("Spectacular");
    expect(bySearch("33.1")).not.toContain("12 Year");
  });

  it("follows the same order in a Graveyard Detail, with Date finished in place of Bottles and no actions", async () => {
    render(<Graveyard bottles={[{ ...full, status: "Killed", dateEmptied: "2026-11-03" }]} wheel={wheel} />);
    await userEvent.click(screen.getByRole("button", { name: /Ardbeg/ }));
    const detail = document.querySelector(".detail") as HTMLElement;
    const html = detail.innerHTML;
    inOrder(html, ["Refill ex-bourbon", ">Characteristics<", "SOC-TASTE", "SOC-NOTE", "Society listing", "2026-11-03"]);
    expect(within(detail).getByText("Date finished")).toBeTruthy();
    expect(detail.querySelector(".bottles-section")).toBeNull();
    expect(detail.querySelector(".owner-actions")).toBeNull();
    expect(detail.textContent).not.toContain("Bottles");
  });
});

describe("phone List (#107)", () => {
  // Answers the phone check and nothing else; the width itself is the browser's business.
  const viewport = (phone: boolean) =>
    vi.stubGlobal("matchMedia", (query: string) => ({
      matches: phone && query.includes("max-width: 640px"),
      addEventListener: () => {},
      removeEventListener: () => {},
    }));
  const ten = bottle({ id: "ten", bottleKey: "ardbeg::ten", bottling: "Ten Years Old", age: 10, abv: 46, theme: "Smoky", wheelFamilies: ["peaty"] });
  const nas = bottle({ id: "nas", bottleKey: "ardbeg::wee-beastie", bottling: "Wee Beastie", age: "NAS", abv: 47.4 });
  const mixed = [
    bottle({ id: "m1", bottleKey: "ardbeg::corryvreckan", bottling: "Corryvreckan", age: 12, abv: 57 }),
    bottle({ id: "m2", bottleKey: "ardbeg::corryvreckan", bottling: "Corryvreckan", age: 15, abv: 57 }),
  ];
  const library = (list: Bottle[], wheelList: WheelFamily[] = wheel) => (
    <Library bottles={list} wheel={wheelList} filters={emptyFilters()} onFilters={() => {}} onUndo={() => {}} canUndo={false} favorLastThird={false} onFavorLastThird={() => {}} pick={null} onPick={() => {}} owner={false} />
  );

  it("shows one line per expression, named by its distillery and expression", () => {
    viewport(true);
    render(library([ten, nas, ...mixed]));
    expect(screen.getAllByRole("button", { name: /^Ardbeg / }).map((b) => b.getAttribute("aria-label"))).toEqual([
      "Ardbeg Corryvreckan",
      "Ardbeg Ten Years Old",
      "Ardbeg Wee Beastie",
    ]);
  });

  it.each([
    ["Ardbeg Ten Years Old", "10y · 46%"],
    ["Ardbeg Wee Beastie", "NAS · 47.4%"],
    ["Ardbeg Corryvreckan", "mixed ages · 57%"],
  ])("reads %s as %s", (name, facts) => {
    viewport(true);
    render(library([ten, nas, ...mixed]));
    expect(within(screen.getByRole("button", { name })).getByText(facts)).toBeTruthy();
  });

  it("gives the name in italics and a Wheel picture, and drops the characteristics and Profile from the line", () => {
    viewport(true);
    render(library([ten]));
    const line = screen.getByRole("button", { name: "Ardbeg Ten Years Old" });
    expect(line.querySelector("em")?.textContent).toBe("Ten Years Old");
    expect(within(line).getByRole("img", { name: "Flavor Wheel" })).toBeTruthy();
    expect(screen.queryByText("Smoky")).toBeNull();
    expect(screen.queryByText("Medicinal")).toBeNull();
  });

  it("shows ×N only when the cellar holds more than one bottle of the expression", () => {
    viewport(true);
    render(library([ten, { ...mixed[0], id: "a" }, { ...mixed[0], id: "b" }]));
    expect(within(screen.getByRole("button", { name: "Ardbeg Corryvreckan" })).getByText("×2")).toBeTruthy();
    expect(within(screen.getByRole("button", { name: "Ardbeg Ten Years Old" })).queryByText(/×/)).toBeNull();
  });

  it("opens the Detail in place with its Profile on a tap, and closes it on a second", async () => {
    viewport(true);
    render(library([ten]));
    const line = screen.getByRole("button", { name: "Ardbeg Ten Years Old" });
    await userEvent.click(line);
    expect(line.getAttribute("aria-expanded")).toBe("true");
    const detail = document.querySelector(".detail") as HTMLElement;
    expect(within(detail).getByText("Profile")).toBeTruthy();
    expect(within(detail).getByText("Smoky")).toBeTruthy();
    await userEvent.click(line);
    expect(document.querySelector(".detail")).toBeNull();
  });

  it("keeps the desktop list when the screen is not a phone", () => {
    viewport(false);
    render(library([ten]));
    expect(screen.getByRole("button", { name: /Age: 10 \| ABV: 46%/ })).toBeTruthy();
    expect(screen.queryByText("10y · 46%")).toBeNull();
  });

  it("shows one tile per expression on a phone's Grid, with its Wheel picture and name", async () => {
    viewport(true);
    render(library([ten, nas, ...mixed]));
    await userEvent.click(screen.getByRole("button", { name: "Grid" }));
    const tiles = screen.getAllByRole("button", { name: /^Ardbeg / });
    expect(tiles.map((t) => t.getAttribute("aria-label"))).toEqual([
      "Ardbeg Corryvreckan",
      "Ardbeg Ten Years Old",
      "Ardbeg Wee Beastie",
    ]);
    const tile = screen.getByRole("button", { name: "Ardbeg Ten Years Old" });
    expect(within(tile).getByRole("img", { name: "Flavor Wheel" })).toBeTruthy();
    expect(within(tile).getByText("Ten Years Old")).toBeTruthy();
  });

  it("shows no age, ABV or stock on a phone's Grid tile", async () => {
    viewport(true);
    render(library([ten, ...mixed]));
    await userEvent.click(screen.getByRole("button", { name: "Grid" }));
    const tile = screen.getByRole("button", { name: "Ardbeg Corryvreckan" });
    expect(tile.textContent).not.toMatch(/mixed|NAS|\d+y|%|×/);
  });

  it("opens a phone's Grid tile's Detail across the row, with its Profile, and closes it on a second tap", async () => {
    viewport(true);
    render(library([ten]));
    await userEvent.click(screen.getByRole("button", { name: "Grid" }));
    const tile = screen.getByRole("button", { name: "Ardbeg Ten Years Old" });
    await userEvent.click(tile);
    expect(tile.getAttribute("aria-expanded")).toBe("true");
    const detail = document.querySelector(".detail") as HTMLElement;
    expect(within(detail).getByText("Profile")).toBeTruthy();
    expect(within(detail).getByText("Smoky")).toBeTruthy();
    await userEvent.click(tile);
    expect(document.querySelector(".detail")).toBeNull();
  });

  describe("crossing the phone breakpoint (#107)", () => {
    // A stand-in for the phone check that can fire its change event, as a window crossing it would.
    function crossable(start: boolean) {
      let phone = start;
      let listeners: (() => void)[] = [];
      vi.stubGlobal("matchMedia", (query: string) => ({
        get matches() {
          return query.includes("max-width: 640px") ? phone : false;
        },
        addEventListener: (_type: string, fn: () => void) => {
          listeners.push(fn);
        },
        removeEventListener: (_type: string, fn: () => void) => {
          listeners = listeners.filter((l) => l !== fn);
        },
      }));
      if (!Element.prototype.scrollIntoView) Element.prototype.scrollIntoView = () => {};
      return {
        cross(next: boolean) {
          phone = next;
          act(() => listeners.forEach((l) => l()));
        },
      };
    }
    const crossLibrary = () => (
      <Library bottles={[ten, nas]} wheel={wheel} filters={emptyFilters()} onFilters={() => {}} onUndo={() => {}} canUndo={false} favorLastThird={false} onFavorLastThird={() => {}} pick={null} onPick={() => {}} owner={false} />
    );

    it("keeps an opened expression open in the other layout, both ways", async () => {
      const screenWidth = crossable(false);
      render(crossLibrary());
      await userEvent.click(screen.getByText("Ten Years Old"));
      expect(document.querySelector(".detail")).not.toBeNull();
      screenWidth.cross(true);
      expect(document.querySelector(".detail")).not.toBeNull();
      expect(within(document.querySelector(".detail") as HTMLElement).getByText("Profile")).toBeTruthy();
      screenWidth.cross(false);
      expect(document.querySelector(".detail")).not.toBeNull();
    });

    it("scrolls the opened expression back into view after the switch", async () => {
      const scrolled: string[] = [];
      Element.prototype.scrollIntoView = function (this: Element) {
        scrolled.push(this.id);
      };
      const screenWidth = crossable(false);
      render(crossLibrary());
      await userEvent.click(screen.getByText("Ten Years Old"));
      scrolled.length = 0;
      screenWidth.cross(true);
      expect(scrolled).toContain("library-ardbeg::ten");
    });

    it("with nothing opened, scrolls back to the first row still in view", () => {
      // Only Wee Beastie sits on screen; the row above it has scrolled past.
      const scrolled: string[] = [];
      Element.prototype.scrollIntoView = function (this: Element) {
        scrolled.push(this.id);
      };
      const original = Element.prototype.getBoundingClientRect;
      Element.prototype.getBoundingClientRect = function (this: Element) {
        const bottom = this.id === "library-ardbeg::wee-beastie" ? 300 : -40;
        return { top: bottom - 60, bottom, left: 0, right: 0, width: 0, height: 60, x: 0, y: bottom - 60, toJSON: () => ({}) } as DOMRect;
      };
      try {
        const screenWidth = crossable(false);
        render(crossLibrary());
        scrolled.length = 0;
        screenWidth.cross(true);
        expect(scrolled).toEqual(["library-ardbeg::wee-beastie"]);
      } finally {
        Element.prototype.getBoundingClientRect = original;
      }
    });

    it("keeps the saved List or Grid choice when the screen crosses", async () => {
      const screenWidth = crossable(false);
      render(crossLibrary());
      await userEvent.click(screen.getByRole("button", { name: "Grid" }));
      screenWidth.cross(true);
      expect(screen.getByRole("button", { name: "Grid" }).getAttribute("aria-pressed")).toBe("true");
      screenWidth.cross(false);
      expect(screen.getByRole("button", { name: "Grid" }).getAttribute("aria-pressed")).toBe("true");
    });
  });

  describe("a Pick on a phone (#107)", () => {
    // Holds the Pick the way the App does, and lands `landOn` when the test asks.
    function Harness({ landOn }: { landOn: string }) {
      const [pick, setPick] = useState<Bottle | null>(null);
      const [landed, setLanded] = useState<string | null>(null);
      return (
        <>
          <button type="button" onClick={() => setLanded(landOn)}>
            Land
          </button>
          <Library
            bottles={[ten, nas]}
            wheel={wheel}
            filters={emptyFilters()}
            onFilters={() => {}}
            onUndo={() => {}}
            canUndo={false}
            favorLastThird={false}
            onFavorLastThird={() => {}}
            pick={pick}
            onPick={setPick}
            landedId={landed}
            onLanded={() => setLanded(null)}
            owner={false}
          />
        </>
      );
    }
    const pickOnPhone = () => {
      // No motion, so the reveal lands at once; the phone check holds too.
      vi.stubGlobal("matchMedia", (query: string) => ({
        matches: query.includes("reduced-motion") || query.includes("max-width: 640px"),
        addEventListener: () => {},
        removeEventListener: () => {},
      }));
      if (!Element.prototype.scrollIntoView) Element.prototype.scrollIntoView = () => {};
    };

    it("opens the Pick's line with its Detail and where the bottle is, and says it is your dram", async () => {
      pickOnPhone();
      render(<Harness landOn="ten" />);
      await userEvent.click(screen.getByRole("button", { name: "Land" }));
      const line = await screen.findByRole("button", { name: "Ardbeg Ten Years Old" });
      expect(line.getAttribute("aria-expanded")).toBe("true");
      const detail = document.querySelector(".detail") as HTMLElement;
      expect(within(detail).getByText("Profile")).toBeTruthy();
      expect(screen.getByText("Your dram: Ardbeg Ten Years Old. Bottle is at: not tagged yet.")).toBeTruthy();
    });

    it("opens the Pick's tile with its Detail on a phone's Grid", async () => {
      pickOnPhone();
      render(<Harness landOn="ten" />);
      await userEvent.click(screen.getByRole("button", { name: "Grid" }));
      await userEvent.click(screen.getByRole("button", { name: "Land" }));
      const tile = await screen.findByRole("button", { name: "Ardbeg Ten Years Old" });
      expect(tile.getAttribute("aria-expanded")).toBe("true");
      expect(within(document.querySelector(".detail") as HTMLElement).getByText("Smoky")).toBeTruthy();
    });
  });
});

describe("the Library header and Library bar, reskinned (#132)", () => {
  type Seen = { target: Element; isIntersecting: boolean; boundingClientRect: { top: number } };
  let fire: (entries: Seen[]) => void = () => {};
  let watched: Element[] = [];
  beforeEach(() => {
    watched = [];
    vi.stubGlobal(
      "IntersectionObserver",
      class {
        constructor(callback: (entries: Seen[]) => void) {
          fire = callback;
        }
        observe(el: Element) {
          watched.push(el);
        }
        disconnect() {}
      },
    );
  });
  afterEach(() => vi.restoreAllMocks());
  const scrolled = () => act(() => fire(watched.map((target) => ({ target, isIntersecting: false, boundingClientRect: { top: -10 } }))));
  function Visit({ start }: { start: FilterState }) {
    const [filters, setFilters] = useState(start);
    return <Library bottles={bottles} wheel={[]} filters={filters} onFilters={setFilters} onUndo={() => {}} canUndo={false} favorLastThird={false} onFavorLastThird={() => {}} pick={null} onPick={() => {}} owner={false} />;
  }
  const some = { ...emptyFilters(), regions: ["Islay", "Japan"] };
  const filtersButton = () => screen.getByRole("button", { name: /^Filters/ });

  it("puts the count in the funnel's place, and the funnel back when the filters are cleared", async () => {
    render(<Visit start={some} />);
    expect(filtersButton()).toHaveAccessibleName("Filters 2");
    expect(filtersButton().querySelector("svg")).toBeNull();
    await userEvent.click(screen.getByRole("button", { name: "Clear all" }));
    expect(filtersButton()).toHaveAccessibleName("Filters");
    expect(filtersButton().querySelector("svg")).toBeInTheDocument();
  });

  it("keeps the changing counts out of the controls' own box, on a line that cannot wrap", () => {
    render(<Visit start={some} />);
    const counts = screen.getByText(/\d+ expressions · \d+ bottles/);
    const controls = filtersButton().parentElement!;
    expect(controls).toContainElement(screen.getByRole("button", { name: "Grid" }));
    expect(controls).not.toContainElement(counts);
    for (const width of [320, 375, 641, 820, 1280]) {
      expect(applied(counts, "white-space", width)).toBe("nowrap");
      expect(applied(controls, "flex", width)).toBe("none");
    }
  });

  it("keeps The Library on one line, before and after the header shrinks", () => {
    render(<Visit start={some} />);
    const title = screen.getByRole("heading", { name: "The Library" });
    const oneLine = () => [320, 375, 641, 1280].map((width) => applied(title, "white-space", width));
    expect(new Set(oneLine())).toEqual(new Set(["nowrap"]));
    scrolled();
    expect(new Set(oneLine())).toEqual(new Set(["nowrap"]));
    expect(applied(title, "font-size", 375)).toBe("var(--type-18)");
    expect(applied(title, "font-size", 1280)).toBe("var(--type-24)");
  });

  it("keeps the room it gives up when it shrinks, so the page below holds still", () => {
    let resize: (width: number, height: number) => void = () => {};
    vi.stubGlobal(
      "ResizeObserver",
      class {
        constructor(callback: (entries: unknown[]) => void) {
          resize = (inlineSize, blockSize) => act(() => callback([{ borderBoxSize: [{ inlineSize, blockSize }] }]));
        }
        observe() {}
        disconnect() {}
      },
    );
    const { container } = render(<Visit start={some} />);
    const head = container.querySelector("header")!;
    const room = () => applied(head, "min-height", 375);
    resize(327, 131);
    expect(room()).toBe("131px");
    scrolled();
    for (const height of [90, 53]) {
      resize(327, height);
      expect(room()).toBe("131px");
    }
    // Back at the top it grows again, a step at a time.
    act(() => fire(watched.map((target) => ({ target, isIntersecting: true, boundingClientRect: { top: 0 } }))));
    for (const height of [100, 131]) {
      resize(327, height);
      expect(room()).toBe("131px");
    }
    // A wider window needs a shorter header, and leaves no gap behind.
    resize(1152, 73);
    expect(room()).toBe("73px");
  });

  it("draws the Library bar square, on Raised, under the double rule, with Pick on one line", () => {
    render(<Visit start={some} />);
    scrolled();
    const bar = screen.getByRole("region", { name: "Library bar" });
    const pick = within(bar).getByRole("button", { name: /^Pick from|^No pours/ });
    for (const width of [375, 1280]) {
      expect(applied(bar, "border-top", width)).toBe("4px double var(--identity)");
      expect(applied(bar, "background", width)).toBe("var(--raised)");
      expect(applied(bar, "border-radius", width) ?? "0").toBe("0");
      expect(applied(pick, "white-space", width)).toBe("nowrap");
      expect(applied(pick, "flex", width)).toBe("none");
    }
  });

  describe("search in the bar (#139)", () => {
    const back = () => act(() => fire(watched.map((target) => ({ target, isIntersecting: true, boundingClientRect: { top: 0 } }))));
    const bar = () => screen.queryByRole("region", { name: "Library bar" });
    const box = () => screen.getByRole("textbox", { name: "Search the Library" });
    const clear = () => screen.queryByRole("button", { name: "Clear search" });
    const pick = () => within(bar()!).getByRole("button", { name: /^Pick from|^No pours/ });
    const firstRow = () => screen.getAllByRole("button", { expanded: false }).find((el) => el.matches(".row-main"))!;
    /** Safari leaves focus in the box when a button is tapped, as this does. */
    const tap = (el: Element) => {
      fireEvent.pointerDown(el);
      fireEvent.pointerUp(el);
      fireEvent.click(el);
    };

    it("narrows the Library and the Pick as you type, within the filters already on", async () => {
      render(<Visit start={some} />);
      scrolled();
      expect(pick()).toHaveAccessibleName("Pick from 3");
      await userEvent.type(box(), "ardbeg");
      expect(pick()).toHaveAccessibleName("Pick from 2");
      expect(screen.getByText("1 expressions · 2 bottles")).toBeInTheDocument();
      expect(filtersButton()).toHaveAccessibleName("Filters 3");
    });

    it("shows the drawer's search text, and the drawer shows its own", async () => {
      render(<Visit start={emptyFilters()} />);
      scrolled();
      const drawer = () => within(screen.getByRole("dialog", { name: "Filters" })).getByRole("textbox", { name: "Search" });
      await userEvent.type(box(), "ard");
      await userEvent.click(filtersButton());
      expect(drawer()).toHaveValue("ard");
      await userEvent.type(drawer(), "beg");
      expect(box()).toHaveValue("ardbeg");
    });

    it("clears the search only, and keeps the cursor in the box", async () => {
      render(<Visit start={some} />);
      scrolled();
      expect(clear()).toBeNull();
      await userEvent.type(box(), "ardbeg");
      await userEvent.click(clear()!);
      expect(box()).toHaveValue("");
      expect(box()).toHaveFocus();
      expect(clear()).toBeNull();
      expect(filtersButton()).toHaveAccessibleName("Filters 2");
    });

    it("stays up while the box has focus or holds text, even once the header is back", async () => {
      render(<Visit start={emptyFilters()} />);
      scrolled();
      await userEvent.type(box(), "ardbeg");
      back();
      act(() => box().blur());
      expect(bar()).toBeInTheDocument();
      await userEvent.click(clear()!);
      expect(bar()).toBeInTheDocument();
      act(() => box().blur());
      expect(bar()).toBeNull();
    });

    it("does not rise for a search made at the top of the page", () => {
      render(<Visit start={{ ...emptyFilters(), search: "ardbeg" }} />);
      expect(bar()).toBeNull();
    });

    it("stays up while focus moves to its own Pick button", async () => {
      render(<Visit start={emptyFilters()} />);
      scrolled();
      await userEvent.click(box());
      back();
      await userEvent.tab();
      expect(pick()).toHaveFocus();
      expect(bar()).toBeInTheDocument();
    });

    it("goes when the header is back after a Pick, though the Pick button still has focus", async () => {
      render(<Visit start={emptyFilters()} />);
      scrolled();
      await userEvent.click(pick());
      expect(bar()).toBeInTheDocument();
      back();
      expect(bar()).toBeNull();
    });

    it("leaves an open Detail open when Escape is pressed in the box", async () => {
      render(<Visit start={emptyFilters()} />);
      scrolled();
      const row = firstRow();
      await userEvent.click(row);
      await userEvent.click(box());
      await userEvent.keyboard("{Escape}");
      expect(row).toHaveAttribute("aria-expanded", "true");
      act(() => box().blur());
      await userEvent.keyboard("{Escape}");
      expect(row).toHaveAttribute("aria-expanded", "false");
    });

    describe("puts a phone's keyboard away, and keeps the search", () => {
      const typed = async () => {
        render(<Visit start={emptyFilters()} />);
        scrolled();
        await userEvent.type(box(), "ardbeg");
        expect(box()).toHaveFocus();
      };
      const away = () => {
        expect(box()).not.toHaveFocus();
        expect(box()).toHaveValue("ardbeg");
        expect(bar()).toBeInTheDocument();
      };

      it("on Return, which the keyboard labels search", async () => {
        await typed();
        expect(box()).toHaveAttribute("enterkeyhint", "search");
        await userEvent.keyboard("{Enter}");
        away();
      });

      it("on a tap outside the bar, which still does its own job", async () => {
        await typed();
        const row = firstRow();
        tap(row);
        expect(row).toHaveAttribute("aria-expanded", "true");
        away();
      });

      it("on a tap in the blank page below a short list, but not on a scroll there", async () => {
        await typed();
        fireEvent.pointerDown(document.body);
        fireEvent.pointerCancel(document.body);
        expect(box()).toHaveFocus();
        fireEvent.pointerUp(document.body);
        away();
      });

      it("on a Pick", async () => {
        await typed();
        tap(pick());
        away();
      });

      it("but not on a tap in the bar, or on the x", async () => {
        await typed();
        tap(bar()!);
        expect(box()).toHaveFocus();
        const blurred = vi.fn();
        box().addEventListener("blur", blurred);
        tap(clear()!);
        expect(box()).toHaveFocus();
        expect(blurred).not.toHaveBeenCalled();
      });

      it("but not when a drag that selects the search text ends outside the bar", async () => {
        await typed();
        for (const end of [document.body, screen.getByRole("heading", { name: "The Library" })]) {
          fireEvent.pointerDown(box());
          fireEvent.pointerUp(end);
          fireEvent.click(end);
          expect(box()).toHaveFocus();
        }
      });
    });

    // Safari on an iPhone measures from the part of the page in view. Other browsers measure from the page's own window.
    it.each([
      ["Safari", true],
      ["other browsers", false],
    ])("lifts clear of a phone's keyboard while in use, and settles back after, in %s", async (_, fromView) => {
      const view = Object.assign(new EventTarget(), { height: 800, offsetTop: 0, pageTop: 0 });
      vi.stubGlobal("visualViewport", view);
      /** The keyboard leaves this height, and a drag slides the page up this far. */
      const leaves = (height: number, slid = 0) => act(() => {
        Object.assign(view, { height, offsetTop: slid, pageTop: slid });
        view.dispatchEvent(new Event("resize"));
      });
      const slide = () => (fromView ? view.offsetTop : 0);
      render(<Visit start={emptyFilters()} />);
      scrolled();
      const el = bar()!;
      const lift = () => parseFloat(el.style.getPropertyValue("--keyboard-lift") || "0");
      // At rest its foot is at 788 on an 800px screen, and a lift raises it.
      vi.spyOn(el, "getBoundingClientRect").mockImplementation(() => new DOMRect(8, 723 - lift() - slide(), 359, 65) as DOMRect);
      vi.spyOn(document.documentElement, "getBoundingClientRect").mockImplementation(() => new DOMRect(0, -slide(), 375, 800) as DOMRect);
      const footOnScreen = () => 788 - lift() - view.offsetTop;
      await userEvent.click(box());
      expect(footOnScreen()).toBe(788);
      leaves(450);
      expect(footOnScreen()).toBe(442);
      leaves(450, 100);
      expect(footOnScreen()).toBe(442);
      // Moving to Pick must not move the bar from under the tap.
      await userEvent.tab();
      expect(footOnScreen()).toBe(442);
      leaves(800);
      expect(footOnScreen()).toBe(788);
      leaves(450);
      act(() => (document.activeElement as HTMLElement).blur());
      expect(footOnScreen()).toBe(788);
      for (const width of [375, 1280]) expect(applied(el, "bottom", width)).toContain("var(--keyboard-lift, 0px)");
    });

    it("settles in its place when the box takes focus while the bar is still sliding up", async () => {
      vi.stubGlobal("visualViewport", Object.assign(new EventTarget(), { height: 800, offsetTop: 0, pageTop: 0 }));
      render(<Visit start={emptyFilters()} />);
      scrolled();
      const el = bar()!;
      const lift = () => parseFloat(el.style.getPropertyValue("--keyboard-lift") || "0");
      let toGo = 90;
      vi.spyOn(el, "getBoundingClientRect").mockImplementation(() => new DOMRect(8, 723 + toGo - lift(), 359, 65) as DOMRect);
      await userEvent.click(box());
      toGo = 0;
      fireEvent.transitionEnd(el);
      expect(lift()).toBe(0);
    });

    it("gives the x a 44px target, in room the text never enters", () => {
      render(<Visit start={{ ...emptyFilters(), search: "ardbeg" }} />);
      scrolled();
      for (const width of [375, 1280]) {
        expect(applied(clear()!, "width", width)).toBe("44px");
        expect(applied(clear()!, "height", width)).toBe("44px");
        expect(applied(box(), "padding-right", width)).toBe("44px");
        // Under 16px, an iPhone zooms the page when the box takes focus.
        expect(applied(box(), "font-size", width)).toBe("var(--type-16)");
      }
    });
  });
});

describe("the filter drawer, reskinned (#133)", () => {
  afterEach(() => vi.restoreAllMocks());
  const cellar = [
    bottle({ id: "a", age: 10, abv: 46, region: "Islay", status: "Open" }),
    bottle({ id: "b", bottleKey: "hakushu::12", distillery: "Hakushu", age: 24, abv: 58, region: "Japan", status: "Closed" }),
  ];
  function Visit({ start = emptyFilters(), stock = cellar }: { start?: FilterState; stock?: Bottle[] }) {
    const [filters, setFilters] = useState(start);
    return <Library bottles={stock} wheel={[]} filters={filters} onFilters={setFilters} onUndo={() => {}} canUndo={false} favorLastThird={false} onFavorLastThird={() => {}} pick={null} onPick={() => {}} owner={false} />;
  }
  const visit = async (start?: FilterState, stock?: Bottle[]) => {
    render(<Visit start={start} stock={stock} />);
    await userEvent.click(screen.getByRole("button", { name: /^Filters/ }));
    return within(screen.getByRole("dialog", { name: "Filters" }));
  };
  const NARROW_TO_WIDE = [320, 375, 641, 820, 1280];
  const twelve = {
    ...emptyFilters(),
    regions: ["Islay", "Japan", "Speyside", "Highland", "Lowland", "Campbeltown", "Kentucky", "Ireland", "Taiwan", "India"],
    statuses: ["Open", "Closed"],
  };

  it("keeps the Age and ABV ranges, with nothing in them, when nothing matches", async () => {
    const drawer = await visit();
    const ranges = () => drawer.getAllByRole("spinbutton").map((field) => [field.getAttribute("aria-label"), (field as HTMLInputElement).value]);
    await userEvent.click(drawer.getByRole("button", { name: /^Islay/ }));
    await userEvent.click(drawer.getByRole("button", { name: /^Closed/ }));
    expect(drawer.getByText("0 available")).toBeInTheDocument();
    expect(ranges()).toEqual([
      ["Age from", "10"],
      ["Age to", "24"],
      ["ABV from", "46"],
      ["ABV to", "58"],
    ]);
    const bars = [...screen.getByRole("dialog").querySelectorAll<HTMLElement>(".hist-bar")];
    expect(bars.length).toBeGreaterThan(0);
    expect(new Set(bars.map((bar) => bar.style.height))).toEqual(new Set(["0%"]));
  });

  // Left on, the browser scrolls the choices to follow a Subgroup list that a Family tap reveals.
  it("lets no tap scroll the choices by itself", async () => {
    const drawer = await visit();
    const scroller = drawer.getByPlaceholderText("Distillery, expression, code…").closest(".drawer-body")!;
    expect(applied(scroller, "overflow", 375)).toBe("auto");
    expect(applied(scroller, "overflow-anchor", 375)).toBe("none");
  });

  // With both units it ran past its box when the range was narrow and at one end.
  it("reads a narrow range with its unit once", async () => {
    await visit();
    const readings = [...screen.getByRole("dialog").querySelectorAll(".hist-readout.pair")].map((reading) => reading.textContent);
    expect(readings).toEqual(["10–24yr", "46–58%"]);
  });

  it("shows no Age range for a cellar with no ages", async () => {
    const drawer = await visit(emptyFilters(), [bottle({ id: "a", age: "NAS" })]);
    expect(drawer.queryByRole("spinbutton", { name: "Age from" })).toBeNull();
    expect(drawer.getByRole("spinbutton", { name: "ABV from" })).toBeInTheDocument();
  });

  it("keeps the applied filters' room the same with none, one or twelve, on one line that scrolls", async () => {
    const rooms = [];
    for (const start of [emptyFilters(), { ...emptyFilters(), regions: ["Islay"] }, twelve]) {
      const drawer = await visit(start);
      const tray = drawer.getByText("Applied").parentElement!;
      rooms.push(NARROW_TO_WIDE.map((width) => applied(tray, "grid-template-rows", width)));
      const chips = drawer.queryAllByRole("button", { name: /^Remove / });
      expect(chips).toHaveLength(start === twelve ? 12 : start.regions.length);
      for (const chip of chips) expect(applied(chip, "white-space", 375)).toBe("nowrap");
      if (chips.length) {
        expect(applied(chips[0].parentElement!, "flex-wrap", 375)).toBe("nowrap");
        expect(applied(chips[0].parentElement!, "overflow-x", 375)).toBe("auto");
      }
      cleanup();
    }
    expect(rooms[0][0]).toMatch(/^\d+px \d+px$/);
    expect(new Set(rooms.flat()).size).toBe(1);
  });

  it("holds the Pick button to one line and one width, whatever it says", async () => {
    const widths = new Set<string | undefined>();
    for (const start of [emptyFilters(), { ...emptyFilters(), search: "no such bottle" }]) {
      const pick = (await visit(start)).getByRole("button", { name: /^Pick from|^No pours/ });
      for (const width of NARROW_TO_WIDE) {
        widths.add(applied(pick, "width", width));
        expect(applied(pick, "flex", width)).toBe("none");
        expect(applied(pick, "white-space", width)).toBe("nowrap");
        expect(applied(pick, "min-height", width)).toBe("44px");
      }
      cleanup();
    }
    expect(widths.size).toBe(1);
    expect([...widths][0]).toMatch(/^\d+px$/);
  });

  it("is at most 460px wide, under a 32px heading", async () => {
    const drawer = await visit();
    expect(applied(screen.getByRole("dialog"), "width", 1280)).toBe("min(460px, 100%)");
    expect(applied(drawer.getByRole("heading", { name: "Filters" }), "font-size", 375)).toBe("var(--type-32)");
  });
});
