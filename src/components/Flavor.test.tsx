import { cleanup, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import seeded from "../../data/bottles.json";
import type { Bottle, Catalog, WheelFamily } from "../types";
import { applied } from "../test/cascade";
import { contrast, THEMES } from "../test/contrast";
import { visitBottle, visitCatalog } from "../test/visitCatalog";
import { Flavor } from "./Flavor";

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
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

/** The wheel's own options. The picker has some too. */
const wedges = () => within(screen.getByRole("listbox", { name: "Cellar wheel" })).getAllByRole("option");

/** Every name on the wheel is black or white, and at least 4.5:1 on its wedge. */
function expectReadableNames(theme: (typeof THEMES)[number]) {
  for (const name of screen.getByRole("listbox", { name: "Cellar wheel" }).querySelectorAll("text")) {
    const wedge = name.parentElement!.querySelector("path")!;
    const local = { "--family-color": applied(wedge, "--family-color", 1280)! };
    const color = applied(name, "fill", 1280)!.replace(/^var\((--name-\w+)\)$/, (_, own: string) => applied(name, own, 1280)!);
    expect(["#000000", "#ffffff"]).toContain(color);
    expect(contrast(theme, color, [applied(wedge, "fill", 1280)!], local)).toBeGreaterThanOrEqual(4.5);
  }
}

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
  const drawing = () => screen.getByRole("listbox", { name: "Cellar wheel" });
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
    const drawn = drawing().querySelectorAll("path").length;
    expect(names()).toContain("orange");
    cleanup();
    wide(600);
    show();
    expect(names()).not.toContain("orange");
    expect(names()).toContain("Citric");
    expect(drawing().querySelectorAll("path")).toHaveLength(drawn);
  });

  it("centers names between their ring's edges, and moves one outward only where its wedge is too narrow", () => {
    const { wheel: own, bottles } = seeded as unknown as Catalog;
    render(<Flavor catalog={catalog(bottles, { wheel: own })} />);
    const middleOf = (name: string) => {
      const text = [...drawing().querySelectorAll("text")].find((one) => one.textContent === name)!;
      expect(text).toHaveAttribute("text-anchor", "middle");
      return Math.abs(Number(text.getAttribute("x")));
    };
    // The rings run 62 to 165, 165 to 275 and 275 to 379. Fruity is on the right half of the wheel and Woody on the left.
    expect(["Fruity", "Woody", "Citric", "New Wood", "lemon", "oak"].map(middleOf)).toEqual([113.5, 113.5, 220, 220, 327, 327]);
    // One Descriptor wide: at the center it would have to be under 9px.
    expect(middleOf("Husky")).toBeGreaterThan(220);
    expect(middleOf("Husky")).toBeLessThan(275);
  });

  it.each(THEMES)("writes every name so it is readable on its wedge, in %s", (theme) => {
    document.documentElement.setAttribute("data-theme", theme);
    show();
    expectReadableNames(theme);
  });
});

describe("using the Cellar wheel", () => {
  const orange = () => visitBottle({ id: `bottle-${(nextId += 1)}`, wheelDescriptors: ["orange"] });
  const start = () => {
    const shown = render(<Flavor catalog={catalog([orange(), orange(), orange(), tasting("Peaty")])} />);
    return { ...shown, user: userEvent.setup() };
  };
  const wedge = (name: string) => screen.getByRole("option", { name: new RegExp(`^${name},`) });
  const chosen = () => wedges().filter((one) => one.getAttribute("aria-selected") === "true").map((one) => one.getAttribute("aria-label")!.split(",")[0]);
  /** Past the three controls. */
  const tabToWheel = async (user: ReturnType<typeof userEvent.setup>) => {
    for (let stop = 0; stop < 4; stop += 1) await user.tab();
  };
  const HINT = "Point at a wedge, or choose one, to see its count and Share.";

  it("says each wedge's name, level, count and Share", () => {
    start();
    expect(wedges().map((one) => one.getAttribute("aria-label")).slice(0, 5)).toEqual([
      "Fruity, Family, 3 of 4 bottles, 75%",
      "Citric, Subgroup, 3 of 4 bottles, 75%",
      "orange, Descriptor, 3 of 4 bottles, 75%",
      "Peaty, Family, 1 of 4 bottles, 25%",
      "Medicinal, Subgroup, 0 of 4 bottles, 0%",
    ]);
  });

  it("starts with nothing chosen, and shows a wedge's count and Share while it is pointed at", async () => {
    const { user } = start();
    expect(chosen()).toEqual([]);
    expect(screen.getByText(HINT)).toBeVisible();
    await user.hover(wedge("Peaty"));
    expect(screen.getByText("Peaty: 1 of 4 bottles (25%)")).toBeVisible();
    await user.unhover(wedge("Peaty"));
    expect(screen.getByText(HINT)).toBeVisible();
  });

  it("keeps a chosen wedge's count shown, and clears the choice when it is chosen again", async () => {
    const { user } = start();
    await user.click(wedge("orange"));
    expect(chosen()).toEqual(["orange"]);
    await user.hover(wedge("Peaty"));
    expect(screen.getByText(/^Peaty: 1 of 4/)).toBeVisible();
    await user.unhover(wedge("Peaty"));
    expect(screen.getByText("orange: 3 of 4 bottles (75%)")).toBeVisible();
    await user.click(wedge("Peaty"));
    expect(chosen()).toEqual(["Peaty"]);
    await user.click(wedge("Peaty"));
    expect(chosen()).toEqual([]);
  });

  it("clears the choice on Escape, wherever the focus is", async () => {
    const { user } = start();
    await user.click(wedge("orange"));
    (document.activeElement as HTMLElement).blur();
    await user.keyboard("{Escape}");
    expect(chosen()).toEqual([]);
  });

  it("is one stop for Tab, and the arrows go round a ring, out to a wedge's own and back in", async () => {
    const { user } = start();
    await tabToWheel(user);
    expect(wedge("Fruity")).toHaveFocus();
    expect(screen.getByText("Fruity: 3 of 4 bottles (75%)")).toBeVisible();
    await user.keyboard("{ArrowRight}");
    expect(wedge("Peaty")).toHaveFocus();
    await user.keyboard("{ArrowLeft}{ArrowLeft}");
    expect(wedge("Winey")).toHaveFocus();
    await user.keyboard("{ArrowRight}{ArrowDown}{ArrowDown}");
    expect(wedge("orange")).toHaveFocus();
    await user.keyboard("{ArrowDown}");
    expect(wedge("orange")).toHaveFocus();
    await user.keyboard("{ArrowUp}{ArrowRight}");
    expect(wedge("Medicinal")).toHaveFocus();
    await user.tab();
    expect(document.body).toHaveFocus();
    await user.tab({ shift: true });
    expect(wedge("Medicinal")).toHaveFocus();
  });

  it("follows the keyboard past a resting pointer, until the pointer moves to another wedge", async () => {
    const { user } = start();
    await user.hover(wedge("Peaty"));
    await tabToWheel(user);
    expect(screen.getByText("Fruity: 3 of 4 bottles (75%)")).toBeVisible();
    await user.keyboard("{ArrowDown}");
    expect(screen.getByText("Citric: 3 of 4 bottles (75%)")).toBeVisible();
    await user.hover(wedge("Medicinal"));
    expect(screen.getByText("Medicinal: 0 of 4 bottles (0%)")).toBeVisible();
  });

  it("chooses the focused wedge with Enter or Space", async () => {
    const { user } = start();
    await tabToWheel(user);
    await user.keyboard("{Enter}");
    expect(chosen()).toEqual(["Fruity"]);
    await user.keyboard(" ");
    expect(chosen()).toEqual([]);
  });

  it("forgets the choice when you leave the screen", async () => {
    const { user, unmount } = start();
    await user.click(wedge("orange"));
    unmount();
    start();
    expect(chosen()).toEqual([]);
  });
});

describe("the list behind a wedge", () => {
  const orange = (overrides: Partial<Bottle>) => visitBottle({ id: `bottle-${(nextId += 1)}`, wheelDescriptors: ["orange"], ...overrides });
  const wedge = (name: string) => screen.getByRole("option", { name: new RegExp(`^${name},`) });
  const lines = () => screen.queryAllByRole("listitem").map((line) => [...line.children].map((part) => part.textContent));
  const show = () => {
    render(
      <Flavor
        catalog={catalog([
          orange({ distillery: "Talisker", bottling: "Storm", bottleKey: "storm", age: "NAS", abv: 45.8, status: "Closed", location: "" }),
          orange({ distillery: "Ardbeg", bottling: "10", bottleKey: "ten", age: 10, abv: 46, status: "Closed", location: "Bar" }),
          visitBottle({ id: "ten-open", distillery: "Ardbeg", bottling: "10", bottleKey: "ten", age: 10, abv: 46, location: "Office", wheelFamilies: ["Peaty"] }),
          orange({ distillery: "Oban", bottling: "14", bottleKey: "oban", age: 14, abv: 43, location: "Rack" }),
        ])}
      />,
    );
    return userEvent.setup();
  };

  it("asks for a wedge until one is chosen, and again once it is cleared", async () => {
    const user = show();
    expect(screen.getByText("Choose a wedge to list its expressions.")).toBeVisible();
    expect(lines()).toEqual([]);
    await user.click(wedge("Fruity"));
    expect(screen.queryByText("Choose a wedge to list its expressions.")).toBeNull();
    await user.keyboard("{Escape}");
    expect(screen.getByText("Choose a wedge to list its expressions.")).toBeVisible();
    expect(lines()).toEqual([]);
  });

  it("writes counts and facts at 14px, and every number in even-width digits", async () => {
    const user = show();
    await user.click(wedge("orange"));
    const reading = screen.getByText(/^orange: /);
    const count = screen.getByText("3 of 4 bottles (75%)");
    const facts = screen.getAllByRole("listitem")[0].lastElementChild!;
    for (const text of [reading, count, facts]) expect(applied(text, "font-variant-numeric", 1280)).toBe("tabular-nums");
    for (const text of [count, facts]) expect(applied(text, "font-size", 1280)).toBe("var(--type-14)");
  });

  it("gives each expression one line with its facts and where it sits, under a count in bottles", async () => {
    const user = show();
    await user.click(wedge("orange"));
    expect(screen.getByRole("heading", { level: 2, name: "orange" })).toBeVisible();
    expect(screen.getByText("3 of 4 bottles (75%)")).toBeVisible();
    expect(lines()).toEqual([
      ["Ardbeg 10", "10y · 46% · Open · Office, Bar"],
      ["Oban 14", "14y · 43% · Open · Rack"],
      ["Talisker Storm", "NAS · 45.8% · Closed"],
    ]);
    await user.click(wedge("Peaty"));
    expect(lines().map(([name]) => name)).toEqual(["Ardbeg 10"]);
  });

  it("opens nothing from a line", async () => {
    const user = show();
    await user.click(wedge("orange"));
    const list = within(screen.getByRole("region", { name: "Expressions with orange" }));
    expect(list.queryAllByRole("button")).toEqual([]);
    expect(list.queryAllByRole("link")).toEqual([]);
  });

  it("scrolls in its own box beside the wheel from 961px up, and runs down the page below that", async () => {
    const user = show();
    await user.click(wedge("orange"));
    const box = screen.getByRole("region", { name: "Expressions with orange" });
    const beside = (width: number) => [applied(box.closest(".flavor-parts")!, "display", width), applied(box, "overflow-y", width)];
    expect(beside(961)).toEqual(["grid", "auto"]);
    expect(beside(960)).toEqual([undefined, undefined]);
  });
});

describe("the Flavor screen on a Phone", () => {
  const setPhone = (phone: boolean) =>
    vi.stubGlobal("matchMedia", (query: string) => ({ matches: phone && query.includes("max-width: 640px"), addEventListener: () => {}, removeEventListener: () => {} }));
  const named = (role: string, name: string) => screen.getByRole(role, { name: new RegExp(`^${name}`) });
  const lines = () => screen.queryAllByRole("listitem").map((line) => line.firstElementChild!.textContent);
  const chips = () => [...document.querySelectorAll(".chip")].map((chip) => chip.textContent);
  const orange = (distillery: string, ...more: string[]) =>
    visitBottle({ id: distillery, distillery, bottling: "10", wheelDescriptors: ["orange", ...more] });
  const citrus: WheelFamily[] = [{ name: "Fruity", color: "Orange", subgroups: [{ name: "Citric", descriptors: ["orange", "lemon", "lime"] }] }, wheel[1]];
  const show = () => {
    const bottles = [orange("Ardbeg", "lemon"), orange("Bowmore", "lemon"), orange("Caol Ila", "lemon", "lime"), orange("Dalmore")];
    render(<Flavor catalog={catalog(bottles, { wheel: citrus })} />);
    return userEvent.setup();
  };

  it("draws two rings, Families and Subgroups, and no Descriptors", () => {
    setPhone(true);
    show();
    expect(wedges().map((one) => one.getAttribute("aria-label")!.split(",")[0])).toEqual(["Fruity", "Citric", "Peaty", "Medicinal"]);
  });

  it("keeps every Family and Subgroup name on a 320px screen, for the cellar's own Flavor Wheel", () => {
    setPhone(true);
    // The page keeps a 24px margin each side.
    vi.spyOn(Element.prototype, "getBoundingClientRect").mockReturnValue({ width: 272 } as DOMRect);
    const { wheel: own, bottles } = seeded as unknown as Catalog;
    render(<Flavor catalog={catalog(bottles, { wheel: own })} />);
    const names = [...screen.getByRole("listbox").querySelectorAll("text")].map((name) => name.textContent);
    expect(names.sort()).toEqual(own.flatMap((family) => [family.name, ...family.subgroups.map(({ name }) => name)]).sort());
  });

  it("lists a chosen Subgroup's drawn Descriptors with their counts, and one of them narrows the list", async () => {
    setPhone(true);
    const user = show();
    await user.click(named("option", "Citric"));
    expect(screen.getByText("Descriptors in Citric")).toBeVisible();
    // Only one bottle carries lime, so it isn't drawn.
    expect(chips()).toEqual(["orange4", "lemon3"]);
    expect(lines()).toHaveLength(4);

    await user.click(named("button", "lemon"));
    expect(named("button", "lemon")).toHaveAttribute("aria-pressed", "true");
    expect(named("button", "lemon")).toHaveFocus();
    expect(screen.getByRole("heading", { level: 2, name: "lemon" })).toBeVisible();
    expect(lines()).toEqual(["Ardbeg 10", "Bowmore 10", "Caol Ila 10"]);
    expect(named("option", "Citric")).toHaveAttribute("aria-selected", "true");

    await user.click(named("button", "orange"));
    expect(lines()).toHaveLength(4);
    expect(named("button", "lemon")).toHaveAttribute("aria-pressed", "false");
    await user.click(named("button", "orange"));
    expect(screen.getByRole("heading", { level: 2, name: "Citric" })).toBeVisible();
  });

  it("keeps a chosen Subgroup's Descriptors for every Producer, counted over its bottles", async () => {
    setPhone(true);
    const bottles = ["Ardbeg", "Ardbeg", "Ardbeg", "Oban", "Oban", "Oban"].map((distillery, i) => ({
      ...orange(distillery, ...(distillery === "Oban" ? ["lemon"] : [])),
      id: `bottle-${i}`,
    }));
    render(<Flavor catalog={catalog(bottles, { wheel: citrus })} />);
    const user = userEvent.setup();
    await user.click(named("option", "Citric"));
    expect(chips()).toEqual(["orange6", "lemon3"]);
    await user.selectOptions(screen.getByLabelText("Producer"), "Ardbeg");
    expect(chips()).toEqual(["orange3", "lemon0"]);
  });

  it("sets a Producer against the cellar, with the cellar's Share on a chosen Subgroup and its Descriptor", async () => {
    setPhone(true);
    const peaty = (distillery: string, id: string) => visitBottle({ id, distillery, wheelFamilies: ["Peaty"] });
    const bottles = [
      ...["a", "b", "c"].map((id) => ({ ...orange("Oban", "lemon"), id })),
      ...["d", "e", "f"].map((id) => peaty("Ardbeg", id)),
    ];
    render(<Flavor catalog={catalog(bottles, { wheel: citrus })} />);
    const user = userEvent.setup();
    await user.selectOptions(screen.getByLabelText("Producer"), "Oban");
    await user.click(named("button", "Vs cellar"));
    expect(wedges().map((one) => one.getAttribute("aria-label")!.split(",")[0])).toEqual(["Fruity", "Citric", "Peaty", "Medicinal"]);
    // Oban is 50 points above the cellar on Citric, and below it on Peaty.
    const fill = (name: string) => named("option", name).querySelector("path")!.style.fill;
    expect(fill("Citric")).toContain("var(--family-color) 100%");
    expect(fill("Peaty")).toContain("var(--family-color) 0%");
    await user.click(named("option", "Citric"));
    expect(screen.getByText("Citric: 3 of 3 bottles (100%). Cellar: 50%")).toBeVisible();
    await user.click(named("button", "lemon"));
    expect(screen.getByRole("heading", { level: 2, name: "lemon" })).toBeVisible();
    expect(screen.getByText("3 of 3 bottles (100%). Cellar: 50%")).toBeVisible();
  });

  it("lists a chosen Family's expressions, with no Descriptors to choose", async () => {
    setPhone(true);
    const user = show();
    await user.click(named("option", "Fruity"));
    expect(lines()).toHaveLength(4);
    expect(chips()).toEqual([]);
  });

  it("offers no Descriptor chips on a wider screen, where they are wedges", async () => {
    setPhone(false);
    const user = show();
    await user.click(named("option", "Citric"));
    expect(chips()).toEqual([]);
    expect(named("option", "lemon")).toBeVisible();
  });
});

describe("an empty Flavor screen", () => {
  it("says the cellar has no Flavor Wheel", () => {
    render(<Flavor catalog={catalog([tasting("Peaty")], { wheel: [] })} />);
    expect(screen.getByText("This cellar has no Flavor Wheel yet, so there is nothing to draw.")).toBeVisible();
    expect(screen.queryByText(/most common/)).toBeNull();
    expect(screen.queryByRole("listbox")).toBeNull();
  });

  it.each([
    ["is empty", []],
    ["is untasted", [tasting()]],
    ["has only stray terms", [tasting("Smoke")]],
  ])("says no bottle carries a term when the cellar %s", (_, bottles) => {
    render(<Flavor catalog={catalog(bottles)} />);
    expect(screen.getByText("No bottle in the cellar has a term on the Flavor Wheel yet, so there is nothing to draw.")).toBeVisible();
    expect(screen.queryByText(/most common/)).toBeNull();
    expect(screen.queryByRole("listbox")).toBeNull();
  });
});

describe("the Flavor screen's controls", () => {
  const bottle = (distillery: string, overrides: Partial<Bottle> = {}) =>
    visitBottle({ id: `bottle-${(nextId += 1)}`, distillery, bottling: "10", bottleKey: distillery, wheelFamilies: ["Peaty"], ...overrides });
  const closed = { status: "Closed" as const };
  const orange = { wheelFamilies: [], wheelDescriptors: ["orange"] };
  /** Ardbeg: 2 open, 2 closed. Oban: 3 closed, one untasted. Bowmore: 3 open. Talisker: 2, too few to pick. */
  const cellar = () => [
    bottle("Oban", { ...closed, ...orange }),
    bottle("Oban", { ...closed, ...orange }),
    bottle("Oban", { ...closed, wheelFamilies: [] }),
    bottle("Bowmore", orange),
    bottle("Bowmore"),
    bottle("Bowmore"),
    bottle("Ardbeg", { location: "Office" }),
    bottle("Ardbeg", { location: "Bar", bottling: "Corryvreckan", bottleKey: "corry" }),
    bottle("Ardbeg", { ...closed, location: "Rack" }),
    bottle("Ardbeg", { ...closed, location: "Rack", bottling: "Uigeadail", bottleKey: "oogy" }),
    bottle("Talisker"),
    bottle("Talisker"),
  ];
  const show = (bottles = cellar()) => ({ ...render(<Flavor catalog={catalog(bottles)} />), user: userEvent.setup() });
  const picker = () => screen.getByLabelText<HTMLSelectElement>("Producer");
  const button = (name: string) => within(screen.getByRole("group", { name: "Bottles" })).getByRole("button", { name });
  const wedge = (name: string) => screen.getByRole("option", { name: new RegExp(`^${name}, (Family|Subgroup|Descriptor)`) });
  const label = (name: string) => wedge(name).getAttribute("aria-label");
  const lines = () => screen.queryAllByRole("listitem").map((line) => [...line.children].map((part) => part.textContent));

  it("opens on the whole cellar and all bottles, and forgets both controls when you leave", async () => {
    const { user, unmount } = show();
    const opening = () => {
      expect(picker()).toHaveDisplayValue("Whole cellar");
      expect(button("All bottles")).toHaveAttribute("aria-pressed", "true");
      expect(button("Open only")).toHaveAttribute("aria-pressed", "false");
      expect(label("Peaty")).toBe("Peaty, Family, 8 of 11 bottles, 73%");
    };
    opening();
    await user.selectOptions(picker(), "Ardbeg");
    await user.click(button("Open only"));
    unmount();
    show();
    opening();
  });

  it("lists each Producer with three or more live bottles, most first and ties by name, whatever Open only says", async () => {
    const { user } = show();
    const options = () => [...picker().options].map((option) => option.textContent);
    expect(options()).toEqual(["Whole cellar", "Ardbeg", "Bowmore", "Oban"]);
    await user.click(button("Open only"));
    expect(options()).toEqual(["Whole cellar", "Ardbeg", "Bowmore", "Oban"]);
  });

  it("counts the picked Producer's bottles, or only its open ones", async () => {
    const { user } = show();
    await user.selectOptions(picker(), "Ardbeg");
    expect(label("Peaty")).toBe("Peaty, Family, 4 of 4 bottles, 100%. Cellar: 73%");
    expect(screen.getByText("Across 4 bottles, nothing about Ardbeg stands out from the cellar, but it has less Fruity (0% vs 27%).")).toBeVisible();
    await user.click(button("Open only"));
    expect(button("Open only")).toHaveAttribute("aria-pressed", "true");
    expect(label("Peaty")).toBe("Peaty, Family, 2 of 2 bottles, 100%. Open bottles in the cellar: 86%");
    expect(
      screen.getByText("Across 2 open bottles, nothing about Ardbeg stands out from the cellar's open bottles, but it has less Fruity (0% vs 14%)."),
    ).toBeVisible();
  });

  it("counts open bottles for the whole cellar, and the sentence says so", async () => {
    const { user } = show();
    await user.click(button("Open only"));
    expect(label("Peaty")).toBe("Peaty, Family, 6 of 7 bottles, 86%");
    expect(screen.getByText(/^Peaty \(86%\) and Fruity \(14%\) are the most common Families among open bottles\./)).toBeVisible();
  });

  it("never moves a wedge", async () => {
    const { user } = show();
    const layout = () => wedges().map((one) => one.querySelector("path")!.getAttribute("d"));
    const before = layout();
    expect(wedge("orange")).toBeVisible();
    for (const producer of ["Ardbeg", "Bowmore"]) {
      await user.selectOptions(picker(), producer);
      expect(layout()).toEqual(before);
      await user.click(screen.getByRole("button", { name: "Vs cellar" }));
      expect(layout()).toEqual(before);
      await user.click(button("Open only"));
      expect(layout()).toEqual(before);
      await user.click(button("All bottles"));
    }
  });

  it("lists only the bottles in view, and only where the open ones sit", async () => {
    const { user } = show();
    await user.click(wedge("Peaty"));
    await user.selectOptions(picker(), "Ardbeg");
    expect(lines()).toEqual([
      ["Ardbeg 10", "12y · 46% · Open · Office, Rack"],
      ["Ardbeg Corryvreckan", "12y · 46% · Open · Bar"],
      ["Ardbeg Uigeadail", "12y · 46% · Closed · Rack"],
    ]);
    await user.click(button("Open only"));
    expect(lines()).toEqual([
      ["Ardbeg 10", "12y · 46% · Open · Office"],
      ["Ardbeg Corryvreckan", "12y · 46% · Open · Bar"],
    ]);
  });

  it("keeps the chosen wedge when a control changes, and says when no bottle in view carries it", async () => {
    const { user } = show();
    await user.click(wedge("orange"));
    const chosen = () => wedge("orange").getAttribute("aria-selected");
    await user.selectOptions(picker(), "Ardbeg");
    expect(chosen()).toBe("true");
    expect(screen.getByText("No Ardbeg bottle has orange.")).toBeVisible();
    expect(screen.queryByRole("region", { name: "Expressions with orange" })).toBeNull();
    await user.click(button("Open only"));
    expect(screen.getByText("No open Ardbeg bottle has orange.")).toBeVisible();
    await user.selectOptions(picker(), "Bowmore");
    expect(chosen()).toBe("true");
    expect(lines()).toHaveLength(1);
    await user.keyboard("{Escape}");
    expect(chosen()).toBe("false");
    expect(picker()).toHaveDisplayValue("Bowmore");
    expect(button("Open only")).toHaveAttribute("aria-pressed", "true");
  });

  it("says when a Producer has nothing open, keeps the controls, and keeps the choice for the way back", async () => {
    const { user } = show();
    await user.click(wedge("orange"));
    await user.click(button("Open only"));
    await user.selectOptions(picker(), "Oban");
    expect(screen.getByText("Oban has no open bottles, so there is nothing to draw.")).toBeVisible();
    expect(screen.queryByRole("listbox", { name: "Cellar wheel" })).toBeNull();
    expect(screen.queryByText("Choose a wedge to list its expressions.")).toBeNull();
    await user.click(button("All bottles"));
    expect(label("orange")).toBe("orange, Descriptor, 2 of 2 bottles, 100%. Cellar: 27%");
    expect(wedge("orange")).toHaveAttribute("aria-selected", "true");
  });

  it("clears the choice on Escape even while there is nothing to draw", async () => {
    const { user } = show();
    await user.click(wedge("orange"));
    await user.click(button("Open only"));
    await user.selectOptions(picker(), "Oban");
    await user.keyboard("{Escape}");
    await user.click(button("All bottles"));
    expect(wedge("orange")).toHaveAttribute("aria-selected", "false");
    expect(picker()).toHaveDisplayValue("Oban");
  });

  it("tells bottles with no wheel terms apart from having nothing open", async () => {
    const untasted = () => bottle("Oban", { wheelFamilies: [] });
    const { user } = show([untasted(), untasted(), untasted(), bottle("Ardbeg", closed)]);
    await user.selectOptions(picker(), "Oban");
    expect(screen.getByText("No Oban bottle has a term on the Flavor Wheel yet, so there is nothing to draw.")).toBeVisible();
    await user.click(button("Open only"));
    expect(screen.getByText("No open Oban bottle has a term on the Flavor Wheel yet, so there is nothing to draw.")).toBeVisible();
    await user.selectOptions(picker(), "Whole cellar");
    expect(screen.getByText("No open bottle in the cellar has a term on the Flavor Wheel yet, so there is nothing to draw.")).toBeVisible();
  });

  it("says when the whole cellar has nothing open", async () => {
    const { user } = show([bottle("Oban", closed)]);
    await user.click(button("Open only"));
    expect(screen.getByText("The cellar has no open bottles, so there is nothing to draw.")).toBeVisible();
    expect(picker()).toBeVisible();
  });

  it("goes back to the whole cellar for good when the picked Producer drops below three live bottles", async () => {
    const bottles = cellar();
    const { user, rerender } = show(bottles);
    await user.selectOptions(picker(), "Bowmore");
    rerender(<Flavor catalog={catalog(bottles.filter((one) => one !== bottles[3]))} />);
    expect(picker()).toHaveDisplayValue("Whole cellar");
    expect(label("Peaty")).toBe("Peaty, Family, 8 of 10 bottles, 80%");
    rerender(<Flavor catalog={catalog(bottles)} />);
    expect(picker()).toHaveDisplayValue("Whole cellar");
  });

  const colorBy = () => screen.queryByRole("group", { name: "Color by" });
  const colorButton = (name: string) => within(colorBy()!).getByRole("button", { name });
  /** How much of its Family's color a wedge has, in percent. */
  const filled = (name: string) => Number(/var\(--family-color\) ([\d.]+)%/.exec(wedge(name).querySelector("path")!.style.fill)![1]);

  it("offers Share or Vs cellar only with a Producer picked, and returns to Share with the whole cellar", async () => {
    const { user } = show();
    expect(colorBy()).toBeNull();
    await user.selectOptions(picker(), "Ardbeg");
    expect(colorButton("Share")).toHaveAttribute("aria-pressed", "true");
    await user.click(colorButton("Vs cellar"));
    expect(colorButton("Vs cellar")).toHaveAttribute("aria-pressed", "true");
    await user.selectOptions(picker(), "Bowmore");
    expect(colorButton("Vs cellar")).toHaveAttribute("aria-pressed", "true");
    await user.selectOptions(picker(), "Whole cellar");
    expect(colorBy()).toBeNull();
    expect(filled("Peaty")).toBe(100);
    await user.selectOptions(picker(), "Ardbeg");
    expect(colorButton("Share")).toHaveAttribute("aria-pressed", "true");
  });

  it("returns to Share when the picked Producer drops out of the picker", async () => {
    const bottles = cellar();
    const { user, rerender } = show(bottles);
    await user.selectOptions(picker(), "Bowmore");
    await user.click(colorButton("Vs cellar"));
    rerender(<Flavor catalog={catalog(bottles.filter((one) => one !== bottles[3]))} />);
    expect(colorBy()).toBeNull();
    await user.selectOptions(picker(), "Ardbeg");
    expect(colorButton("Share")).toHaveAttribute("aria-pressed", "true");
  });

  it("fills only what the Producer has more of in Vs cellar, against every live bottle or every open one", async () => {
    const { user } = show();
    await user.selectOptions(picker(), "Bowmore");
    expect([filled("Fruity"), filled("Peaty")]).toEqual([100, 100]);
    await user.click(colorButton("Vs cellar"));
    // Bowmore against the cellar: Fruity 1 of 3 and 3 of 11, Peaty 2 of 3 and 8 of 11.
    expect(filled("Fruity")).toBeCloseTo(((1 / 3 - 3 / 11) / 0.4) * 100);
    expect(filled("orange")).toBeCloseTo(filled("Fruity"));
    expect(filled("Peaty")).toBe(0);
    expect(label("Fruity")).toBe("Fruity, Family, 1 of 3 bottles, 33%. Cellar: 27%");
    await user.click(button("Open only"));
    // Among open bottles the cellar has Fruity on 1 of 7.
    expect(filled("Fruity")).toBeCloseTo(((1 / 3 - 1 / 7) / 0.4) * 100);
    expect(label("Fruity")).toBe("Fruity, Family, 1 of 3 bottles, 33%. Open bottles in the cellar: 14%");
  });

  it("gives the cellar's Share above the wheel and above the list, in Share and in Vs cellar", async () => {
    const { user } = show();
    await user.click(wedge("Peaty"));
    expect(screen.getByText("Peaty: 8 of 11 bottles (73%)")).toBeVisible();
    await user.selectOptions(picker(), "Ardbeg");
    for (const name of ["Share", "Vs cellar"]) {
      await user.click(colorButton(name));
      expect(screen.getByText("Peaty: 4 of 4 bottles (100%). Cellar: 73%")).toBeVisible();
      expect(screen.getByText("4 of 4 bottles (100%). Cellar: 73%")).toBeVisible();
    }
    await user.click(button("Open only"));
    expect(screen.getByText("Peaty: 2 of 2 bottles (100%). Open bottles in the cellar: 86%")).toBeVisible();
  });

  it("says the same of a Producer in Share and in Vs cellar", async () => {
    const { user } = show();
    await user.selectOptions(picker(), "Oban");
    const sentence = "Across 2 bottles, Oban has more Citric (100% vs 27%) than the cellar, and less Peaty (0% vs 73%).";
    expect(screen.getByText(sentence)).toBeVisible();
    await user.click(colorButton("Vs cellar"));
    expect(screen.getByText(sentence)).toBeVisible();
  });

  it("lets a blank wedge be pointed at, focused and chosen", async () => {
    const { user } = show();
    await user.selectOptions(picker(), "Ardbeg");
    await user.click(colorButton("Vs cellar"));
    expect(filled("Fruity")).toBe(0);
    await user.hover(wedge("Fruity"));
    expect(screen.getByText("Fruity: 0 of 4 bottles (0%). Cellar: 27%")).toBeVisible();
    await user.click(wedge("Fruity"));
    expect(wedge("Fruity")).toHaveAttribute("aria-selected", "true");
    wedge("Medicinal").focus();
    expect(wedge("Medicinal")).toHaveFocus();
  });

  it.each(THEMES)("writes every name so it is readable in Vs cellar, blank or filled, in %s", async (theme) => {
    document.documentElement.setAttribute("data-theme", theme);
    const { user } = show();
    await user.selectOptions(picker(), "Bowmore");
    await user.click(colorButton("Vs cellar"));
    expect(new Set(["Fruity", "Peaty"].map((name) => filled(name) > 0))).toEqual(new Set([true, false]));
    expectReadableNames(theme);
  });

  it("works by keyboard, in order, before the wheel", async () => {
    const { user } = show();
    await user.tab();
    expect(picker()).toHaveFocus();
    await user.tab();
    expect(button("All bottles")).toHaveFocus();
    await user.tab();
    await user.keyboard("{Enter}");
    expect(button("Open only")).toHaveFocus();
    expect(button("Open only")).toHaveAttribute("aria-pressed", "true");
    await user.selectOptions(picker(), "Ardbeg");
    button("Open only").focus();
    await user.tab();
    expect(colorButton("Share")).toHaveFocus();
    await user.tab();
    await user.keyboard(" ");
    expect(colorButton("Vs cellar")).toHaveFocus();
    expect(colorButton("Vs cellar")).toHaveAttribute("aria-pressed", "true");
  });

  it("gives the picker a Phone's full width, and every control 44px", async () => {
    const { user } = show();
    await user.selectOptions(picker(), "Ardbeg");
    const field = picker().closest("label")!;
    expect(applied(field, "width", 640)).toBe("100%");
    expect(applied(field, "width", 641)).toBeUndefined();
    for (const control of [picker(), button("All bottles"), button("Open only"), colorButton("Share"), colorButton("Vs cellar")])
      expect(applied(control, "min-height", 320)).toBe("44px");
    expect(applied(field, "color", 320)).toBe("var(--identity)");
  });
});
