import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import type { Bottle, Catalog, WheelFamily } from "../types";
import { visitBottle, visitCatalog } from "../test/visitCatalog";
import { Flavor } from "./Flavor";

afterEach(cleanup);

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

describe("an empty Flavor screen", () => {
  it("says the cellar has no Flavor Wheel", () => {
    render(<Flavor catalog={catalog([tasting("Peaty")], { wheel: [] })} />);
    expect(screen.getByText("This cellar has no Flavor Wheel yet, so there is nothing to draw.")).toBeVisible();
    expect(screen.queryByText(/most common/)).toBeNull();
  });

  it.each([
    ["is empty", []],
    ["is untasted", [tasting()]],
    ["has only stray terms", [tasting("Smoke")]],
  ])("says no bottle carries a term when the cellar %s", (_, bottles) => {
    render(<Flavor catalog={catalog(bottles)} />);
    expect(screen.getByText("No bottle in the cellar has a term on the Flavor Wheel yet, so there is nothing to draw.")).toBeVisible();
    expect(screen.queryByText(/most common/)).toBeNull();
  });
});
