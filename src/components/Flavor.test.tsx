import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { Bottle, Catalog, WheelFamily } from "../types";
import { applied } from "../test/cascade";
import { contrast, THEMES } from "../test/contrast";
import { visitBottle, visitCatalog } from "../test/visitCatalog";
import { Flavor } from "./Flavor";

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  document.documentElement.removeAttribute("data-theme");
});

const wheel: WheelFamily[] = [
  { name: "Fruity", color: "Orange", subgroups: [{ name: "Citric", descriptors: ["orange"] }] },
  { name: "Peaty", color: "Green", subgroups: [{ name: "Medicinal", descriptors: ["iodine"] }] },
  { name: "Woody", color: "Brown", subgroups: [{ name: "Vanilla", descriptors: ["vanilla"] }] },
  { name: "Winey", color: "Red", subgroups: [{ name: "Sherried", descriptors: ["sherry"] }] },
];

let nextId = 0;
const tasting = (...wheelFamilies: string[]) => visitBottle({ id: `bottle-${(nextId += 1)}`, wheelFamilies });
const catalog = (bottles: Bottle[], overrides: Partial<Catalog> = {}): Catalog => ({ ...visitCatalog, wheel, bottles, ...overrides });

describe("the Flavor screen", () => {
  it("opens with a sentence naming the two most common Families and the rarest, each with its Share", () => {
    render(
      <Flavor
        catalog={catalog([
          tasting("Fruity", "Peaty", "Woody"),
          tasting("Fruity", "Peaty", "Winey"),
          tasting("Fruity", "Peaty", "Winey"),
          tasting("Fruity"),
        ])}
      />,
    );
    expect(screen.getByRole("heading", { level: 1, name: "Flavor" })).toBeVisible();
    expect(screen.getByText("Fruity (100%) and Peaty (75%) are the most common Families in the cellar. Woody (25%) is the rarest.")).toBeVisible();
  });

  it("counts open and closed bottles, and never the Graveyard", () => {
    const closed = { ...tasting("Peaty"), status: "Closed" as const };
    const killed = { ...tasting("Winey"), status: "Killed" as const };
    render(<Flavor catalog={catalog([tasting("Fruity"), tasting("Fruity"), tasting("Fruity"), closed], { graveyard: [killed, killed] })} />);
    expect(screen.getByText(/^Fruity \(75%\) and Peaty \(25%\) are the most common/)).toBeVisible();
  });

  it("calls only a Family that some bottle carries common", () => {
    render(<Flavor catalog={catalog([tasting("Peaty")])} />);
    expect(screen.getByText(/^Peaty \(100%\) is the most common Family in the cellar\./)).toBeVisible();
  });

  it("names no rarest Family when every Family is already named", () => {
    render(<Flavor catalog={catalog([tasting("Fruity", "Peaty")], { wheel: wheel.slice(0, 2) })} />);
    expect(screen.getByText("Fruity (100%) and Peaty (100%) are the most common Families in the cellar.")).toBeVisible();
  });
});

describe("the Cellar wheel", () => {
  const drawing = () => screen.getByRole("img", { name: "Cellar wheel" });
  const names = () => [...drawing().querySelectorAll("text")].map((name) => name.textContent);
  const orange = () => visitBottle({ id: `bottle-${(nextId += 1)}`, wheelDescriptors: ["orange"] });
  const show = () => render(<Flavor catalog={catalog([orange(), orange(), orange(), tasting("Peaty")])} />);

  it("names every Family and Subgroup, and each Descriptor that three bottles carry", () => {
    show();
    expect(names()).toEqual(["Fruity", "Citric", "orange", "Peaty", "Medicinal", "Woody", "Vanilla", "Winey", "Sherried"]);
  });

  it("hides Descriptor names where they would be under 9px, and keeps their wedges", () => {
    const wide = (width: number) => vi.spyOn(Element.prototype, "getBoundingClientRect").mockReturnValue({ width } as DOMRect);
    wide(760);
    show();
    const wedges = drawing().querySelectorAll("path").length;
    expect(names()).toContain("orange");
    cleanup();
    wide(600);
    show();
    expect(names()).not.toContain("orange");
    expect(names()).toContain("Citric");
    expect(drawing().querySelectorAll("path")).toHaveLength(wedges);
  });

  it.each(THEMES)("writes every name so it is readable on its wedge, in %s", (theme) => {
    document.documentElement.setAttribute("data-theme", theme);
    show();
    for (const name of drawing().querySelectorAll("text")) {
      const wedge = name.parentElement!.querySelector("path")!;
      const local = { "--family-color": applied(wedge, "--family-color", 1280)! };
      const color = applied(name, "fill", 1280)!.replace(/^var\((--name-\w+)\)$/, (_, own: string) => applied(name, own, 1280)!);
      expect(["#000000", "#ffffff"]).toContain(color);
      expect(contrast(theme, color, [applied(wedge, "fill", 1280)!], local)).toBeGreaterThanOrEqual(4.5);
    }
  });
});

describe("an empty Flavor screen", () => {
  it("says the cellar has no Flavor Wheel", () => {
    render(<Flavor catalog={catalog([tasting("Peaty")], { wheel: [] })} />);
    expect(screen.getByText("This cellar has no Flavor Wheel yet, so there is nothing to draw.")).toBeVisible();
    expect(screen.queryByText(/most common/)).toBeNull();
    expect(screen.queryByRole("img")).toBeNull();
  });

  it.each([
    ["is empty", []],
    ["is untasted", [tasting()]],
    ["has only stray terms", [tasting("Smoke")]],
  ])("says no bottle carries a term when the cellar %s", (_, bottles) => {
    render(<Flavor catalog={catalog(bottles)} />);
    expect(screen.getByText("No bottle in the cellar has a term on the Flavor Wheel yet, so there is nothing to draw.")).toBeVisible();
    expect(screen.queryByText(/most common/)).toBeNull();
    expect(screen.queryByRole("img")).toBeNull();
  });
});
