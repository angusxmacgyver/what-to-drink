import { cleanup, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { applied } from "../test/cascade";
import { contrast, role, rulesOf, THEMES } from "../test/contrast";
import { appStyles } from "../test/styles";
import { visitBottle } from "../test/visitCatalog";
import type { Bottle } from "../types";
import { Graveyard } from "./Graveyard";

const lagavulin = visitBottle({ id: "lag", distillery: "Lagavulin", bottling: "16 Year", age: 16, abv: 43, dateEmptied: "8/9/2026" });
const ardbeg = visitBottle({ id: "ard", distillery: "Ardbeg", bottling: "Uigeadail", age: "NAS", abv: 54.2, dateEmptied: "Date Unknown" });
const bare = visitBottle({ id: "bare", distillery: "Clynelish", bottling: "Bare", age: null, abv: null, dateEmptied: "" });

/** Shows the Graveyard as the app's phone check would have it. A phone held sideways is a phone at 812px. */
function show({ phone = false, bottles = [lagavulin, ardbeg, bare] }: { phone?: boolean; bottles?: Bottle[] } = {}) {
  vi.stubGlobal("matchMedia", () => ({ matches: phone, addEventListener: () => {}, removeEventListener: () => {} }));
  render(<Graveyard bottles={bottles} wheel={[]} />);
}
const row = (name: RegExp) => screen.getByRole("button", { name });
const PHONES = [375, 812];
const WIDE = [641, 768, 820, 960, 961, 1024, 1280];
const isHeardOnly = (element: Element, width: number) =>
  applied(element, "position", width) === "absolute" && applied(element, "width", width) === "1px" && applied(element, "display", width) !== "none";
/** A length from the stylesheet in pixels, following a spacing or type step. */
const px = (value: string | undefined) => parseFloat(value?.startsWith("var(") ? role("dark", value.slice(4, -1)) : (value ?? "0"));
const tracks = (element: Element, width: number) => applied(element, "grid-template-columns", width)!.match(/[^\s(]+(\([^)]*\))?/g)!;

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("a Graveyard bottle's facts", () => {
  it.each([true, false])("are each named, in the same order, by distillery (phone: %s)", (phone) => {
    show({ phone });
    expect(screen.getAllByRole("button").map((button) => button.textContent!.replace(/\s+/g, " "))).toEqual([
      "Ardbeg Uigeadail Age: NAS ABV: 54.2% Date finished: Unknown",
      "Clynelish Bare Age: — ABV: — Date finished: Unknown",
      "Lagavulin 16 Year Age: 16 ABV: 43% Date finished: 8/9/2026",
    ]);
  });

  it("sit under the name on a phone, each with a label to see, and without column heads", () => {
    show({ phone: true });
    expect(screen.queryByText("Bottle")).toBeNull();
    const line = row(/Lagavulin/);
    for (const width of PHONES) {
      expect(applied(line, "grid-template-columns", width)).toBe("minmax(0, 1fr)");
      for (const label of ["Age:", "ABV:", "Date finished:"]) {
        const shown = within(line).getByText(label);
        expect(isHeardOnly(shown, width)).toBe(false);
        expect(applied(shown.parentElement!.parentElement!, "flex-wrap", width)).toBe("wrap");
        expect(px(applied(shown.parentElement!.parentElement!, "font-size", width))).toBe(14);
      }
      expect(px(applied(line, "min-height", width))).toBeGreaterThanOrEqual(56);
    }
  });

  it("sit in columns on wider screens, under sentence-case heads, with the labels only heard", () => {
    show();
    const head = screen.getByText("Bottle").parentElement!;
    expect([...head.children].map((label) => label.textContent)).toEqual(["Bottle", "Age", "ABV", "Date finished"]);
    const line = row(/Lagavulin/);
    for (const width of WIDE) {
      expect(applied(head, "text-transform", width)).toBeUndefined();
      expect(applied(head, "color", width)).toBe("var(--identity)");
      // The facts' own box steps aside, so each fact takes a column of the row.
      expect(applied(within(line).getByText("Age:").parentElement!.parentElement!, "display", width)).toBe("contents");
      const columns = tracks(line, width);
      expect(columns).toHaveLength(4);
      expect(["grid-template-columns", "gap", "padding"].map((property) => applied(head, property, width))).toEqual(
        ["grid-template-columns", "gap", "padding"].map((property) => applied(line, property, width)),
      );
      // Only the bottle's column gives way, and at 641px (593px inside the page's margins) it still has half the line.
      expect(columns[0]).toBe("minmax(0, 1fr)");
      const fixed = columns.slice(1).reduce((sum, column) => sum + px(column), 0) + 3 * px(applied(line, "gap", width));
      expect(593 - fixed).toBeGreaterThan(593 / 2);
      expect(applied(line, "font-variant-numeric", width)).toBe("tabular-nums");
      for (const label of ["Age:", "ABV:", "Date finished:"]) expect(isHeardOnly(within(line).getByText(label), width)).toBe(true);
    }
  });
});

describe("a Graveyard bottle's name", () => {
  it.each([true, false])("is the distillery in stencil over the expression in serif italic, and wraps whole (phone: %s)", (phone) => {
    show({ phone });
    const distillery = screen.getByText("Lagavulin");
    const expression = screen.getByText("16 Year");
    for (const width of phone ? PHONES : WIDE) {
      expect(applied(distillery, "font-family", width)).toBe("var(--font-stencil)");
      expect([applied(distillery, "font-weight", width), applied(distillery, "line-height", width)]).toEqual(["800", "0.95"]);
      expect(px(applied(distillery, "font-size", width))).toBe(24);
      expect([applied(expression, "font-family", width), applied(expression, "font-style", width)]).toEqual(["var(--font-serif)", "italic"]);
      expect(px(applied(expression, "font-size", width))).toBe(18);
      expect(applied(distillery.parentElement!, "overflow-wrap", width)).toBe("anywhere");
      expect(applied(distillery.parentElement!, "min-width", width)).toBe("0");
    }
  });
});

describe("an opened Graveyard bottle", () => {
  it.each(["mouse", "keyboard"])("opens and closes from its row by %s, one at a time", async (by) => {
    show();
    const press = async (name: RegExp) => {
      if (by === "mouse") return userEvent.click(row(name));
      row(name).focus();
      await userEvent.keyboard("{Enter}");
    };
    const opened = () => [...document.querySelectorAll(".detail")].map((detail) => detail.closest("article")!.querySelector("strong")!.textContent);
    await press(/Ardbeg/);
    expect(opened()).toEqual(["Ardbeg"]);
    await press(/Lagavulin/);
    expect(opened()).toEqual(["Lagavulin"]);
    await press(/Lagavulin/);
    expect(opened()).toEqual([]);
  });

  it.each([true, false])("sits on Raised with its row, and its text lines up with the name, which holds still (phone: %s)", async (phone) => {
    show({ phone });
    const line = row(/Lagavulin/);
    const article = line.closest("article")!;
    const sides = (element: Element, width: number) => {
      const steps = (applied(element, "padding-inline", width) ?? applied(element, "padding", width) ?? "0").split(" ");
      return px(steps[1] ?? steps[0]);
    };
    const nameAt = (width: number) => {
      const out = applied(article, "margin-inline", width);
      return (out ? -px(out.replace("calc(-1 * ", "").slice(0, -1)) : 0) + sides(article, width) + sides(line, width);
    };
    const widths = phone ? PHONES : WIDE;
    const closed = widths.map(nameAt);
    await userEvent.click(line);
    expect(widths.map(nameAt)).toEqual(closed);
    const detail = document.querySelector(".detail")!;
    for (const width of widths) {
      expect(sides(detail, width)).toBe(sides(line, width));
      expect([applied(article, "background", width), applied(line, "--surface", width)]).toEqual(["var(--raised)", "var(--raised)"]);
      // A phone's Raised runs to the screen's edges.
      if (phone) expect(sides(article, width)).toBe(24);
    }
  });

  /** What the stylesheet gives an element in a state this environment cannot put it in, such as under the pointer. */
  const inState = (element: Element, state: ":hover" | ":focus-visible", property: string) =>
    rulesOf(appStyles(), 1280)
      .filter((rule) => rule.selectors.some((one) => one.endsWith(state) && element.matches(one.slice(0, -state.length) || "*")))
      .flatMap((rule) => rule.declarations.get(property) ?? [])
      .at(-1);

  it("shows the pointer on a row, and on an opened one, whose own fill hides the usual one, but not on the heads", async () => {
    show();
    expect(inState(row(/Lagavulin/), ":hover", "background")).toBe("var(--row-hover)");
    expect(inState(screen.getByText("Bottle").parentElement!, ":hover", "background")).toBe("none");
    await userEvent.click(row(/Lagavulin/));
    expect(inState(row(/Lagavulin/), ":hover", "background")).toBe("var(--hover)");
  });

  it("runs an opened row's hover to the screen's edges on a phone, as far as its own fill", async () => {
    show({ phone: true });
    await userEvent.click(row(/Lagavulin/));
    expect(inState(row(/Lagavulin/), ":hover", "box-shadow")).toBe("calc(-1 * var(--space-24)) 0 var(--hover), var(--space-24) 0 var(--hover)");
    for (const width of PHONES) expect(applied(row(/Lagavulin/).closest("article")!, "margin-inline", width)).toBe("calc(-1 * var(--space-24))");
    cleanup();
    show();
    await userEvent.click(row(/Lagavulin/));
    expect(inState(row(/Lagavulin/), ":hover", "box-shadow")).toBeUndefined();
  });

  it("keeps its focus ring whole over a neighbor under the pointer", () => {
    show();
    expect(inState(row(/Lagavulin/), ":focus-visible", "outline")).toBe("3px solid var(--focus)");
    expect(inState(row(/Lagavulin/), ":focus-visible", "position")).toBe("relative");
    expect(Number(inState(row(/Lagavulin/), ":focus-visible", "z-index"))).toBeGreaterThan(0);
  });
});

describe("a bottle finished by a kill shot", () => {
  const shot = { ...lagavulin, killShot: true };
  const spoken = (element: Element) => element.textContent!.replace(/\s+/g, " ").trim();
  const marks = (place: Element) => [...place.querySelectorAll(".kill-mark")];
  const open = async (bottle: Bottle, phone = false) => {
    show({ phone, bottles: [bottle] });
    await userEvent.click(screen.getByRole("button"));
    return document.querySelector<HTMLElement>(".detail")!;
  };

  it.each([true, false])("says so once on its row, after the expression, and a manual Kill does not (phone: %s)", (phone) => {
    show({ phone, bottles: [shot, ardbeg] });
    const [manual, killed] = screen.getAllByRole("button");
    expect(spoken(killed)).toBe("Lagavulin 16 Year Kill shot Age: 16 ABV: 43% Date finished: 8/9/2026");
    expect(killed).toHaveAccessibleName(spoken(killed));
    expect(spoken(manual)).toBe("Ardbeg Uigeadail Age: NAS ABV: 54.2% Date finished: Unknown");
    expect(manual.querySelector("svg")).toBeNull();
  });

  it("says so once in its Detail, before the date finished", async () => {
    const detail = await open(shot);
    expect(spoken(detail)).toMatch(/Kill shot ?Date finished ?8\/9\/2026$/);
    expect(within(detail).getAllByText("Kill shot")).toHaveLength(1);
  });

  it("still says so in its Detail with no date finished", async () => {
    const detail = await open({ ...shot, dateEmptied: "" });
    expect(within(detail).getByText("Kill shot")).toBeVisible();
    expect(within(detail).queryByText("Date finished")).toBeNull();
  });

  it("leaves a manually killed bottle's date finished where it was", async () => {
    const detail = await open(lagavulin);
    expect(within(detail).queryByText("Kill shot")).toBeNull();
    expect(within(detail).getByText("Date finished").closest("dl")!.parentElement).toBe(detail.firstElementChild);
  });

  it.each([true, false])("has its burst beside the words, hidden from screen readers, 32px on the row and 72px in the Detail (phone: %s)", async (phone) => {
    const detail = await open(shot, phone);
    for (const [place, size] of [[screen.getByRole("button"), 32], [detail, 72]] as const) {
      const [mark, ...others] = marks(place);
      expect(others).toEqual([]);
      const burst = mark.querySelector("svg")!;
      expect(burst).toHaveAttribute("aria-hidden", "true");
      for (const width of phone ? [320, ...PHONES] : WIDE) {
        expect(["width", "height"].map((side) => px(applied(burst, side, width)))).toEqual([size, size]);
        expect([applied(mark, "display", width), applied(mark, "white-space", width)]).toEqual(["inline-flex", "nowrap"]);
      }
    }
  });

  it("drops the mark whole under a long name on its row, and keeps it on one line with the date in the Detail", async () => {
    const detail = await open(shot);
    for (const width of [320, ...PHONES, ...WIDE]) {
      const name = marks(screen.getByRole("button"))[0].parentElement!;
      expect([applied(name, "display", width), applied(name, "flex-wrap", width)]).toEqual(["flex", "wrap"]);
      const finish = marks(detail)[0].parentElement!;
      expect([applied(finish, "display", width), applied(finish, "flex-wrap", width)]).toEqual(["flex", undefined]);
      expect(finish).toContainElement(within(detail).getByText("Date finished"));
    }
  });

  it("has its words in Danger text, 14px on the row and 16px in the Detail, and is clear on every fill it sits on", async () => {
    const detail = await open(shot);
    for (const [place, size] of [[screen.getByRole("button"), 14], [detail, 16]] as const) {
      const [mark] = marks(place);
      expect([applied(mark, "color", 1280), applied(mark, "font-weight", 1280), px(applied(mark, "font-size", 1280))]).toEqual(["var(--danger-text)", "600", size]);
    }
    for (const theme of THEMES)
      for (const surface of ["var(--page)", "var(--row-hover)", "var(--raised)", "var(--hover)"]) {
        expect(contrast(theme, "var(--danger-text)", [surface, "var(--page)"])).toBeGreaterThanOrEqual(4.5);
        for (const line of ["var(--danger-edge)", "var(--text)"]) expect(contrast(theme, line, [surface, "var(--page)"])).toBeGreaterThanOrEqual(3);
      }
  });
});

it("says so when no bottle has been finished", () => {
  show({ bottles: [] });
  expect(screen.getByText("0 fallen")).toBeTruthy();
  expect(screen.queryAllByRole("button")).toEqual([]);
});

describe("reviving a Graveyard bottle (#51)", () => {
  const openRow = async (bottle: Bottle, owner: boolean, onRevive = vi.fn()) => {
    render(<Graveyard bottles={[bottle]} wheel={[]} owner={owner} onRevive={onRevive} />);
    await userEvent.click(screen.getByRole("button"));
    return { onRevive, detail: document.querySelector<HTMLElement>(".detail")! };
  };

  it.each([
    ["a manual Kill", lagavulin],
    ["a kill shot", { ...lagavulin, killShot: true }],
  ])("offers the owner Revive this bottle in the opened entry of %s", async (_, bottle) => {
    const { detail, onRevive } = await openRow(bottle, true);
    const revive = within(detail).getByRole("button", { name: "Revive this bottle" });
    expect(revive).toHaveClass("bordered");
    await userEvent.click(revive);
    expect(onRevive).toHaveBeenCalledWith("lag");
  });

  it("leaves Revive out of the markup for a guest", async () => {
    const { detail } = await openRow(lagavulin, false);
    expect(within(detail).queryByRole("button", { name: "Revive this bottle" })).toBeNull();
    expect(document.body.innerHTML).not.toContain("Revive");
  });
});
