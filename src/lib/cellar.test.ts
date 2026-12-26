import { describe, expect, it } from "vitest";
import { RECENTLY_POURED_LIMIT, type Bottle, type BottleStatus, type Catalog } from "../types";
import { commitDram } from "./cellar";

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
