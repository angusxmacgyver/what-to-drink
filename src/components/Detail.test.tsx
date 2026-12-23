import { cleanup, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { applied, behind } from "../test/cascade";
import { contrast, role, THEMES } from "../test/contrast";
import { visitBottle } from "../test/visitCatalog";
import type { Bottle, WheelFamily } from "../types";
import { emptyFilters } from "../types";
import { Graveyard } from "./Graveyard";
import { Library } from "./Library";

const wheel: WheelFamily[] = [
  { name: "Fruity", color: "Orange", subgroups: [{ name: "Citric", descriptors: ["orange"] }] },
  { name: "Peaty", color: "Green", subgroups: [{ name: "Medicinal", descriptors: ["iodine"] }] },
];
const society = {
  fullCode: "33.1", distilleryNo: "33", caskNo: "1", flavorProfile: "", smwsCask: "", secondaryMaturation: "",
  nameIntl: "", vintage: "2009", smwsUrl: "https://www.smws.com/33.1",
};
const full = visitBottle({
  id: "full",
  distillery: "Ardbeg",
  bottling: "Ten",
  theme: "Peated",
  primaryCask: ["Ex-bourbon"],
  secondaryCask: ["Rum"],
  wheelDescriptors: ["iodine"],
  tastingNotes: "Tar and lemon",
  notes: "A gift",
  smws: society,
  dateEmptied: "2026-11-03",
});

/** Answers the app's phone check and nothing else. */
const onPhone = (phone: boolean) =>
  vi.stubGlobal("matchMedia", (query: string) => ({
    matches: phone && query.includes("max-width: 640px"),
    addEventListener: () => {},
    removeEventListener: () => {},
  }));

type Place = "List" | "Grid" | "Graveyard";
/** Opens the expression from the List, the Grid or the Graveyard, and gives its Detail. */
async function openFrom(place: Place, bottles: Bottle[] = [full], wheelList = wheel) {
  render(
    place === "Graveyard" ? (
      <Graveyard bottles={bottles} wheel={wheelList} />
    ) : (
      <Library bottles={bottles} wheel={wheelList} filters={emptyFilters()} onFilters={() => {}} onUndo={() => {}} canUndo={false} favorLastThird={false} onFavorLastThird={() => {}} pick={null} onPick={() => {}} owner={false} />
    ),
  );
  if (place === "Grid") await userEvent.click(screen.getByRole("button", { name: "Grid" }));
  await userEvent.click(screen.getByRole("button", { name: /Ten/ }));
  return document.querySelector<HTMLElement>(".detail")!;
}

const PARTS = ["Region", "Primary cask", "Secondary cask", "Profile", "Characteristics", "Tasting notes", "Notes", "Society", "Bottles", "Date finished"];
/** The Detail's parts in the order a screen reader meets them. */
function readingOrder(detail: HTMLElement): string[] {
  const found = PARTS.flatMap((name) => within(detail).queryAllByText(name).map((element): [string, Element] => [name, element]));
  const picture = within(detail).queryByRole("img", { name: "Flavor Wheel" });
  if (picture) found.push(["Wheel", picture]);
  return found
    .sort(([, a], [, b]) => (a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1))
    .map(([name]) => name);
}

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  localStorage.clear();
});

describe("the Detail's order", () => {
  const rest = ["Tasting notes", "Notes", "Society"];

  it.each(["List", "Grid"] as const)("leads with the Wheel on a phone, right after Region, casks and Profile, from the %s", async (place) => {
    onPhone(true);
    expect(readingOrder(await openFrom(place))).toEqual([
      "Region", "Primary cask", "Secondary cask", "Profile", "Wheel", "Characteristics", ...rest, "Bottles",
    ]);
  });

  it("reads Region, casks and Characteristics before the Wheel beside them on wider screens", async () => {
    onPhone(false);
    expect(readingOrder(await openFrom("List"))).toEqual([
      "Region", "Primary cask", "Secondary cask", "Characteristics", "Wheel", ...rest, "Bottles",
    ]);
    cleanup();
    expect(readingOrder(await openFrom("Grid"))).toEqual([
      "Region", "Primary cask", "Secondary cask", "Profile", "Characteristics", "Wheel", ...rest, "Bottles",
    ]);
  });

  it("is the same in the Graveyard, with Date finished in place of Bottles", async () => {
    onPhone(true);
    expect(readingOrder(await openFrom("Graveyard"))).toEqual([
      "Region", "Primary cask", "Secondary cask", "Wheel", "Characteristics", ...rest, "Date finished",
    ]);
    cleanup();
    onPhone(false);
    expect(readingOrder(await openFrom("Graveyard"))).toEqual([
      "Region", "Primary cask", "Secondary cask", "Characteristics", "Wheel", ...rest, "Date finished",
    ]);
  });
});

const PLACES: Place[] = ["List", "Grid", "Graveyard"];
const PHONE = 375;
const WIDTHS = [PHONE, 641, 768, 820, 1024, 1280];
/** A spacing or type step from the stylesheet, in pixels. */
const px = (value: string | undefined) => parseFloat(value?.startsWith("var(") ? role("dark", value.slice(4, -1)) : (value ?? "0"));

describe("a Detail with something missing", () => {
  const none = { smws: null, primaryCask: [], secondaryCask: [], tastingNotes: "", notes: "", wheelDescriptors: [] };
  const cases: { missing: string; bottle: Partial<Bottle>; gone: string[]; wheelList?: WheelFamily[] }[] = [
    { missing: "casks", bottle: { primaryCask: [], secondaryCask: [] }, gone: ["Primary cask", "Secondary cask"] },
    { missing: "Tasting notes", bottle: { tastingNotes: "" }, gone: ["Tasting notes"] },
    { missing: "Notes", bottle: { notes: "" }, gone: ["Notes"] },
    { missing: "wheel terms", bottle: { wheelDescriptors: [] }, gone: ["Characteristics"] },
    { missing: "a Society record", bottle: { smws: null }, gone: ["Society"] },
    { missing: "a Flavor Wheel", bottle: { wheelDescriptors: [] }, gone: ["Characteristics", "Wheel"], wheelList: [] },
    { missing: "all of them", bottle: none, gone: ["Primary cask", "Secondary cask", "Characteristics", "Tasting notes", "Notes", "Society"] },
    {
      missing: "all of them, its Region, Profile and the Flavor Wheel",
      bottle: { ...none, region: "", theme: "" },
      gone: PARTS.filter((part) => part !== "Bottles").concat("Wheel"),
      wheelList: [],
    },
  ];
  /** Boxes with nothing in them that still take a place, and so a gap. */
  const emptyBoxes = (detail: HTMLElement, width: number) =>
    [...detail.querySelectorAll("*")].filter((element) => {
      if (element.closest("svg") || element.querySelector("svg") || element.textContent) return false;
      for (let at: Element | null = element; at && at !== detail; at = at.parentElement) if (applied(at, "display", width) === "none") return false;
      return true;
    });

  it.each(cases)("leaves out $missing and keeps no empty place for it", async ({ bottle, gone, wheelList }) => {
    for (const phone of [true, false]) {
      onPhone(phone);
      const before = readingOrder(await openFrom("Grid"));
      cleanup();
      localStorage.clear();
      const detail = await openFrom("Grid", [{ ...full, ...bottle }], wheelList);
      expect(readingOrder(detail)).toEqual(before.filter((part) => !gone.includes(part)));
      expect(emptyBoxes(detail, phone ? PHONE : 1280)).toEqual([]);
      cleanup();
      localStorage.clear();
    }
  });
});

describe("the Detail's look", () => {
  it.each(PLACES)("keeps every block clear of the one above it, from the %s", async (place) => {
    for (const phone of [true, false]) {
      onPhone(phone);
      const detail = await openFrom(place);
      const notes = within(detail).getByText("Notes").parentElement!;
      const stack = notes.parentElement!;
      expect(stack).toContainElement(within(detail).getByText("Tasting notes"));
      for (const last of ["Bottles", "Date finished"].flatMap((name) => within(detail).queryAllByText(name))) expect(stack).toContainElement(last);
      for (const width of phone ? [PHONE] : WIDTHS.slice(1)) {
        expect(applied(stack, "flex-direction", width)).toBe("column");
        expect(px(applied(stack, "gap", width))).toBeGreaterThanOrEqual(16);
      }
      cleanup();
      localStorage.clear();
    }
  });

  it.each(PLACES)("sits on Raised with a Wheel to match, from the %s", async (place) => {
    const detail = await openFrom(place);
    const hub = detail.querySelector("svg > circle")!;
    for (const width of WIDTHS) {
      expect(applied(detail, "background", width)).toBe("var(--raised)");
      expect(applied(hub, "--surface", width)).toBe("var(--raised)");
    }
  });

  it.each(THEMES)("is readable in every part in %s", async (theme) => {
    const detail = await openFrom("List");
    const texts = [...detail.querySelectorAll("*")].filter((e) => !e.closest("svg") && [...e.childNodes].some((n) => n.nodeType === Node.TEXT_NODE && n.textContent!.trim()));
    expect(texts.length).toBeGreaterThan(12);
    const faint = texts.filter((text) => {
      const local = { "--family-color": applied(text, "--family-color", 1280) ?? "" };
      return contrast(theme, applied(text, "color", 1280) ?? "var(--text)", behind(text, "var(--page)", 1280), local) < 4.5;
    });
    expect(faint.map((text) => text.textContent)).toEqual([]);
  });

  it("gives the Wheel 280px on a laptop, 230px on an iPad and up to 240px on a phone", async () => {
    onPhone(false);
    const wide = within(await openFrom("List")).getByRole("img", { name: "Flavor Wheel" }).parentElement!;
    expect([641, 768, 960].map((width) => applied(wide, "width", width))).toEqual(["230px", "230px", "230px"]);
    expect([961, 1024, 1280].map((width) => applied(wide, "width", width))).toEqual(["280px", "280px", "280px"]);
    cleanup();
    onPhone(true);
    const narrow = within(await openFrom("List")).getByRole("img", { name: "Flavor Wheel" }).parentElement!;
    // A phone held sideways is wider than 640px and keeps the phone's Wheel.
    for (const width of [PHONE, 812]) expect(applied(narrow, "width", width)).toBe("min(100%, 240px)");
  });

  it("sets Tasting notes and Notes in 18px serif at line height 1.5, at most 76 characters a line", async () => {
    const detail = await openFrom("List");
    for (const words of ["Tar and lemon", "A gift"]) {
      const note = within(detail).getByText(words);
      expect(px(applied(note, "font-size", 1280))).toBe(18);
      expect(applied(note, "font-family", 1280)).toBe("var(--font-serif)");
      expect(applied(note, "line-height", 1280)).toBe("1.5");
      // Measured in a browser over every note in the catalog: 61ch is the widest that never passes 76 characters.
      expect(applied(note, "max-width", 1280)).toMatch(/^\d+ch$/);
      expect(parseFloat(applied(note, "max-width", 1280)!)).toBeLessThanOrEqual(61);
    }
  });
});

describe("the owner's actions in the Detail", () => {
  it("act on the bottle they sit beside, and only Kill looks dangerous", async () => {
    const onEdit = vi.fn();
    const onKill = vi.fn();
    const onOpen = vi.fn();
    const backup = { ...full, id: "backup", status: "Closed" as const, location: "Crate" };
    render(
      <Library bottles={[full, backup]} wheel={wheel} filters={emptyFilters()} onFilters={() => {}} onUndo={() => {}} canUndo={false} favorLastThird={false} onFavorLastThird={() => {}} pick={null} onPick={() => {}} owner onEdit={onEdit} onKill={onKill} onOpen={onOpen} />,
    );
    await userEvent.click(screen.getByRole("button", { name: /Ten/ }));
    const [open, closed] = screen.getAllByRole("listitem").map((line) => within(line));
    expect(open.getByText("Open · House shelf")).toBeInTheDocument();
    expect(open.queryByRole("button", { name: "Mark open" })).toBeNull();
    await userEvent.click(open.getByRole("button", { name: /Kill/ }));
    await userEvent.click(closed.getByRole("button", { name: "Mark open" }));
    await userEvent.click(closed.getByRole("button", { name: "Edit" }));
    expect(onKill.mock.calls).toEqual([["full"]]);
    expect(onOpen.mock.calls).toEqual([["backup"]]);
    expect(onEdit.mock.calls).toEqual([[backup]]);
    const red = screen.getAllByRole("button").filter((button) => applied(button, "color", 1280) === "var(--danger-text)");
    expect(red.map((button) => button.textContent)).toEqual(["Kill → Graveyard", "Kill → Graveyard"]);
  });
});
