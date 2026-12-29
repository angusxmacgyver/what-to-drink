import { describe, expect, it } from "vitest";
import { RECENTLY_POURED_LIMIT, type Bottle, type BottleStatus, type Catalog } from "../types";
import { editedFields, commitDram, markKillShot, revive, takeDram } from "./cellar";
import { visitBottle } from "../test/visitCatalog";

const FIRST = "2026-12-26T01:00:00.000Z";
const SECOND = "2026-12-26T02:00:00.000Z";

const bottle = (id: string, overrides: Partial<Bottle> = {}): Bottle => ({
  id,
  bottleKey: "ardbeg::10",
  distillery: "Ardbeg",
  bottling: "10",
  age: 10,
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
});

const catalog = (bottles: Bottle[], overrides: Partial<Catalog> = {}): Catalog => ({
  schemaVersion: 1,
  importedAt: "t",
  bottles,
  graveyard: [],
  recentlyPoured: [],
  wheel: [],
  ...overrides,
});

describe("commitDram", () => {
  it("records one dram on that bottle and one Recently poured line, and leaves the expression's other open bottle alone", () => {
    const other = bottle("other");
    const next = commitDram(catalog([bottle("poured"), other]), "poured", FIRST)!;
    expect(next.bottles).toEqual([bottle("poured", { drams: [FIRST], updatedAt: FIRST }), other]);
    expect(next.recentlyPoured).toEqual([{ bottleId: "poured", at: FIRST, killShot: false }]);
  });

  it("records a second dram the second time, even at the same moment, with the newest line first", () => {
    const once = commitDram(catalog([bottle("a")]), "a", FIRST)!;
    const twice = commitDram(once, "a", FIRST)!;
    expect(twice.bottles[0].drams).toEqual([FIRST, FIRST]);
    expect(twice.recentlyPoured).toHaveLength(2);
    const later = commitDram(once, "a", SECOND)!;
    expect(later.bottles[0].drams).toEqual([FIRST, SECOND]);
    expect(later.recentlyPoured.map((line) => line.at)).toEqual([SECOND, FIRST]);
  });

  it.each<BottleStatus>(["Closed", "empty", "Killed"])("refuses a bottle that is %s", (status) => {
    expect(commitDram(catalog([bottle("a", { status })]), "a", FIRST)).toBeNull();
  });

  it("refuses a Graveyard bottle and one the cellar doesn't have", () => {
    const cellar = catalog([bottle("a")], { graveyard: [bottle("dead", { status: "Killed" })] });
    expect(commitDram(cellar, "dead", FIRST)).toBeNull();
    expect(commitDram(cellar, "missing", FIRST)).toBeNull();
  });

  it("drops the oldest Recently poured line past the limit, and that line's bottle keeps its dram", () => {
    const newer = Array.from({ length: RECENTLY_POURED_LIMIT - 1 }, () => ({ bottleId: "b", at: FIRST, killShot: false }));
    const oldest = { bottleId: "a", at: "2026-12-01T01:00:00.000Z", killShot: false };
    const cellar = catalog([bottle("a", { drams: [oldest.at] }), bottle("b")], { recentlyPoured: [...newer, oldest] });
    const next = commitDram(cellar, "b", SECOND)!;
    expect(next.recentlyPoured).toEqual([{ bottleId: "b", at: SECOND, killShot: false }, ...newer]);
    expect(next.bottles[0].drams).toEqual([oldest.at]);
  });
});

describe("markKillShot", () => {
  const DAY = "2026-12-25";
  const pour = (cellar: Catalog, id: string, at: string) => commitDram(cellar, id, at)!;

  it("finishes the bottle with the dram just recorded, adding no second one, and keeps its other details", () => {
    const finished = bottle("a", { drams: [FIRST], lastThird: true, location: "Shelf 2", notes: "A gift" });
    const other = bottle("other");
    const buried = bottle("old", { status: "Killed", dateEmptied: "2026-11-02" });
    const next = markKillShot(pour(catalog([finished, other], { graveyard: [buried] }), "a", SECOND), "a", SECOND, DAY)!;
    expect(next.bottles).toEqual([other]);
    expect(next.graveyard).toEqual([
      buried,
      { ...finished, status: "Killed", drams: [FIRST, SECOND], killShot: true, dateEmptied: DAY, updatedAt: SECOND },
    ]);
    expect(next.recentlyPoured).toEqual([{ bottleId: "a", at: SECOND, killShot: true }]);
  });

  it("marks only that dram's line, not the bottle's earlier one or another bottle's at the same moment", () => {
    const poured = pour(pour(pour(catalog([bottle("a"), bottle("b")]), "a", FIRST), "a", SECOND), "b", SECOND);
    const lines = markKillShot(poured, "a", SECOND, DAY)!.recentlyPoured;
    expect(lines.map((line) => [line.bottleId, line.at, line.killShot])).toEqual([
      ["b", SECOND, false],
      ["a", SECOND, true],
      ["a", FIRST, false],
    ]);
  });

  it("marks one line when the bottle gave two drams at the same moment", () => {
    const twice = pour(pour(catalog([bottle("a")]), "a", FIRST), "a", FIRST);
    expect(markKillShot(twice, "a", FIRST, DAY)!.recentlyPoured.map((line) => line.killShot)).toEqual([true, false]);
  });

  it("refuses a bottle that isn't Open in the Library, and a dram that wasn't recorded", () => {
    const line = { bottleId: "a", at: FIRST, killShot: false };
    const closed = catalog([bottle("a", { status: "Closed", drams: [FIRST] })], { recentlyPoured: [line] });
    expect(markKillShot(closed, "a", FIRST, DAY)).toBeNull();
    const killed = markKillShot(pour(catalog([bottle("a")]), "a", FIRST), "a", FIRST, DAY)!;
    expect(markKillShot(killed, "a", FIRST, DAY)).toBeNull();
    expect(markKillShot(pour(catalog([bottle("a")]), "a", FIRST), "a", SECOND, DAY)).toBeNull();
  });

  it("keeps a killed bottle's line until newer drams push it past the limit, and the bottle keeps its dram", () => {
    let cellar = markKillShot(pour(catalog([bottle("a"), bottle("b")]), "a", FIRST), "a", FIRST, DAY)!;
    for (let i = 1; i < RECENTLY_POURED_LIMIT; i += 1) cellar = pour(cellar, "b", SECOND);
    expect(cellar.recentlyPoured.at(-1)).toEqual({ bottleId: "a", at: FIRST, killShot: true });
    cellar = pour(cellar, "b", SECOND);
    expect(cellar.recentlyPoured).toHaveLength(RECENTLY_POURED_LIMIT);
    expect(cellar.recentlyPoured.some((line) => line.bottleId === "a")).toBe(false);
    expect(cellar.graveyard[0]).toMatchObject({ drams: [FIRST], killShot: true });
  });
});

describe("takeDram", () => {
  const cellar = catalog([bottle("a"), bottle("sealed", { status: "Closed" })]);

  it("records an ordinary dram without a day finished, and a kill shot with one", () => {
    expect(takeDram(cellar, "a", FIRST)).toEqual(commitDram(cellar, "a", FIRST));
    expect(takeDram(cellar, "a", FIRST, "2026-12-25")).toEqual(
      markKillShot(commitDram(cellar, "a", FIRST)!, "a", FIRST, "2026-12-25"),
    );
  });

  it("refuses a bottle that can't be poured, either way", () => {
    expect(takeDram(cellar, "sealed", FIRST)).toBeNull();
    expect(takeDram(cellar, "sealed", FIRST, "2026-12-25")).toBeNull();
  });
});

describe("revive", () => {
  const DAY = "2026-12-25";
  const THIRD = "2026-12-26T03:00:00.000Z";

  it("returns a kill-shot bottle to the Library as Open, with its drams and last third, and its line stays as an ordinary dram", () => {
    const finished = bottle("a", { drams: [FIRST], lastThird: true, location: "Shelf 2", notes: "A gift" });
    const other = bottle("other");
    const shot = takeDram(catalog([finished, other]), "a", SECOND, DAY)!;
    expect(shot.graveyard[0]).toMatchObject({ killShot: true, dateEmptied: DAY });
    const next = revive(shot, "a", THIRD)!;
    expect(next.graveyard).toEqual([]);
    expect(next.bottles).toEqual([
      other,
      { ...finished, drams: [FIRST, SECOND], status: "Open", killShot: false, dateEmptied: "", updatedAt: THIRD },
    ]);
    expect(next.recentlyPoured).toEqual([{ bottleId: "a", at: SECOND, killShot: false }]);
  });

  it("returns a manually killed backup as Open, even though it was sealed when it was killed", () => {
    const backup = bottle("backup", { status: "Killed", dateEmptied: "2026-12-01", drams: [FIRST] });
    const next = revive(catalog([bottle("a")], { graveyard: [backup] }), "backup", THIRD)!;
    expect(next.graveyard).toEqual([]);
    expect(next.bottles[1]).toEqual({ ...backup, status: "Open", dateEmptied: "", killShot: false, updatedAt: THIRD });
  });

  it("unmarks only that bottle's kill-shot line, and leaves another killed bottle's alone", () => {
    const both = takeDram(takeDram(catalog([bottle("a"), bottle("b")]), "a", FIRST, DAY)!, "b", SECOND, DAY)!;
    const lines = revive(both, "a", THIRD)!.recentlyPoured;
    expect(lines.map((line) => [line.bottleId, line.killShot])).toEqual([["b", true], ["a", false]]);
    expect(revive(both, "a", THIRD)!.graveyard.map((b) => b.id)).toEqual(["b"]);
  });

  it("refuses a bottle that is still in the Library, and one the cellar doesn't have", () => {
    const cellar = catalog([bottle("live")], { graveyard: [bottle("dead", { status: "Killed" })] });
    expect(revive(cellar, "live", THIRD)).toBeNull();
    expect(revive(cellar, "missing", THIRD)).toBeNull();
  });
});

describe("editedFields", () => {
  const applyEdit = (now: Bottle, before: Bottle, edited: Bottle) => ({ ...now, ...editedFields(before, edited) });
  const opened = visitBottle({ id: "a", location: "Cabinet", region: "Islay", wheelFamilies: ["Smoke"], wheelSubgroups: ["Ashy"], primaryCask: ["Rum"] });

  it("changes only what the owner changed, on the bottle as it is now", () => {
    const now = { ...opened, status: "Closed" as const, notes: "Peaty", drams: ["2026-12-01T00:00:00.000Z"], updatedAt: "2026-12-01T00:00:00.000Z" };
    expect(applyEdit(now, opened, { ...opened, age: 16, primaryCask: ["PX"] })).toEqual({ ...now, age: 16, primaryCask: ["PX"] });
  });

  it.each([
    ["Location with the Apartment checkbox", { location: "Shelf 2" }, { atApartment: true, location: "Bar" }, { atApartment: false, location: "Shelf 2" }],
    [
      "Family with Subgroup and Descriptor",
      { wheelSubgroups: [] },
      { wheelFamilies: ["Fruity"], wheelDescriptors: ["orange"] },
      { wheelFamilies: ["Smoke"], wheelSubgroups: [], wheelDescriptors: [] },
    ],
    ["Region with its country", { region: "Speyside" }, { region: "Hokkaido", country: "Japan" }, { region: "Speyside", country: "Scotland" }],
  ])("saves %s as one", (_name, edit, elsewhere, saved) => {
    expect(applyEdit({ ...opened, ...elsewhere }, opened, { ...opened, ...edit })).toEqual({ ...opened, ...saved });
  });

  it("does not count a country the form filled in as a change to the region", () => {
    const blank = { ...opened, country: "" };
    const now = { ...blank, region: "Hokkaido", country: "Japan" };
    expect(applyEdit(now, blank, { ...blank, country: "Scotland", notes: "Peaty" })).toEqual({ ...now, notes: "Peaty" });
  });
});
