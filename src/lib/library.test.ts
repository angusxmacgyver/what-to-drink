import { describe, expect, it } from "vitest";
import { emptyFilters, type Bottle } from "../types";
import {
  distilleryCounts,
  groupDistilleries,
  groupLibrary,
  heroBottle,
  matchesFilters,
  matchesStatus,
  optionCounts,
  originLabel,
  withoutRange,
} from "./library";

let nextId = 0;

function bottle(overrides: Partial<Bottle> = {}): Bottle {
  nextId += 1;
  return {
    id: `id-${nextId}`,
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
  };
}

describe("distilleryCounts", () => {
  it("counts physical bottles per distillery", () => {
    const bottles = [
      bottle({ distillery: "Ardbeg" }),
      bottle({ distillery: "Ardbeg" }),
      bottle({ distillery: "Lagavulin" }),
    ];
    expect(distilleryCounts(bottles)).toEqual({ Ardbeg: 2, Lagavulin: 1 });
  });
});

describe("matchesStatus", () => {
  it("keeps every bottle when no status is picked", () => {
    expect(matchesStatus(bottle({ status: "Closed" }), [])).toBe(true);
  });

  it("keeps only bottles with a picked status", () => {
    expect(matchesStatus(bottle({ status: "Open" }), ["Open"])).toBe(true);
    expect(matchesStatus(bottle({ status: "Closed" }), ["Open"])).toBe(false);
    expect(matchesStatus(bottle({ status: "Closed" }), ["Open", "Closed"])).toBe(true);
  });
});

describe("matchesFilters place", () => {
  const house = bottle({ atApartment: false });
  const apartment = bottle({ atApartment: true });

  it("keeps bottles at both places when no place is chosen", () => {
    expect(matchesFilters(house, emptyFilters())).toBe(true);
    expect(matchesFilters(apartment, emptyFilters())).toBe(true);
  });

  it("keeps only the chosen place's bottles", () => {
    const atHouse = { ...emptyFilters(), place: "house" as const };
    const atApartment = { ...emptyFilters(), place: "apartment" as const };
    expect(matchesFilters(house, atHouse)).toBe(true);
    expect(matchesFilters(apartment, atHouse)).toBe(false);
    expect(matchesFilters(house, atApartment)).toBe(false);
    expect(matchesFilters(apartment, atApartment)).toBe(true);
  });
});

describe("matchesFilters ABV", () => {
  const filters = { ...emptyFilters(), abvMin: "40", abvMax: "50" };

  it("keeps a blank ABV and the bottles on the ends of the range", () => {
    expect(matchesFilters(bottle({ abv: null }), filters)).toBe(true);
    expect(matchesFilters(bottle({ abv: 40 }), filters)).toBe(true);
    expect(matchesFilters(bottle({ abv: 50 }), filters)).toBe(true);
    expect(matchesFilters(bottle({ abv: 55.3 }), filters)).toBe(false);
  });
});

describe("matchesFilters age", () => {
  it("keeps every age when the range is unset and NAS is on", () => {
    const filters = emptyFilters();
    expect(matchesFilters(bottle({ age: "NAS" }), filters)).toBe(true);
    expect(matchesFilters(bottle({ age: null }), filters)).toBe(true);
    expect(matchesFilters(bottle({ age: 12 }), filters)).toBe(true);
  });

  it("keeps NAS and blank ages inside a narrowed range while NAS stays on", () => {
    const filters = { ...emptyFilters(), ageMin: "12", ageMax: "18" };
    expect(matchesFilters(bottle({ age: "NAS" }), filters)).toBe(true);
    expect(matchesFilters(bottle({ age: null }), filters)).toBe(true);
    expect(matchesFilters(bottle({ age: 12 }), filters)).toBe(true);
    expect(matchesFilters(bottle({ age: 18 }), filters)).toBe(true);
    expect(matchesFilters(bottle({ age: 10 }), filters)).toBe(false);
  });

  it("drops NAS and blank ages when the toggle is off, and still keeps numeric ages in range", () => {
    const narrowed = { ...emptyFilters(), ageMin: "12", ageMax: "18", includeNas: false };
    expect(matchesFilters(bottle({ age: "NAS" }), narrowed)).toBe(false);
    expect(matchesFilters(bottle({ age: null }), narrowed)).toBe(false);
    expect(matchesFilters(bottle({ age: 12 }), narrowed)).toBe(true);
    expect(matchesFilters(bottle({ age: 21 }), narrowed)).toBe(false);

    const nasOff = { ...emptyFilters(), includeNas: false };
    expect(matchesFilters(bottle({ age: "NAS" }), nasOff)).toBe(false);
    expect(matchesFilters(bottle({ age: null }), nasOff)).toBe(false);
    expect(matchesFilters(bottle({ age: 12 }), nasOff)).toBe(true);
  });
});

describe("groupLibrary", () => {
  it("groups bottles sharing a bottleKey into one row with stock", () => {
    const bottles = Array.from({ length: 5 }, () => bottle({ bottleKey: "ardbeg::cask-strength-10" }));
    const rows = groupLibrary(bottles);
    expect(rows).toHaveLength(1);
    expect(rows[0].stock).toBe(5);
  });

  it("sorts rows by distillery, then bottling", () => {
    const rows = groupLibrary([
      bottle({ bottleKey: "lagavulin::16", distillery: "Lagavulin", bottling: "16" }),
      bottle({ bottleKey: "ardbeg::uigeadail", distillery: "Ardbeg", bottling: "Uigeadail" }),
      bottle({ bottleKey: "ardbeg::10", distillery: "Ardbeg", bottling: "10" }),
    ]);
    expect(rows.map((r) => r.bottleKey)).toEqual(["ardbeg::10", "ardbeg::uigeadail", "lagavulin::16"]);
  });

  it("labels age and ABV as mixed when bottles in a row differ", () => {
    const [row] = groupLibrary([bottle({ age: 10, abv: 46 }), bottle({ age: 12, abv: 57.1 })]);
    expect(row.ageLabel).toBe("mixed");
    expect(row.abvLabel).toBe("mixed");
  });
});

describe("groupDistilleries", () => {
  it("keeps row order and reports expression and bottle counts", () => {
    const rows = groupLibrary([
      bottle({ id: "ardbeg-open", bottleKey: "ardbeg::10", distillery: "Ardbeg", bottling: "10" }),
      bottle({ id: "ardbeg-closed", bottleKey: "ardbeg::10", distillery: "Ardbeg", bottling: "10" }),
      bottle({ id: "ardbeg-oogie", bottleKey: "ardbeg::oogie", distillery: "Ardbeg", bottling: "Uigeadail" }),
      bottle({ id: "lagavulin", bottleKey: "lagavulin::16", distillery: "Lagavulin", bottling: "16" }),
    ]);

    const groups = groupDistilleries(rows);

    expect(groups.map((group) => group.distillery)).toEqual(["Ardbeg", "Lagavulin"]);
    expect(groups[0].rows.map((row) => row.bottling)).toEqual(["10", "Uigeadail"]);
    expect(groups[0].expressionCount).toBe(2);
    expect(groups[0].bottleCount).toBe(3);
    expect(groups[1].expressionCount).toBe(1);
    expect(groups[1].bottleCount).toBe(1);
  });
});

describe("originLabel", () => {
  it("shows region and country once when they are the same", () => {
    expect(originLabel("Japan", "Japan")).toBe("Japan");
  });

  it("shows both when they differ", () => {
    expect(originLabel("Islay", "Scotland")).toBe("Islay · Scotland");
  });

  it("shows whichever side is present", () => {
    expect(originLabel("Islay", " ")).toBe("Islay");
    expect(originLabel("", "USA")).toBe("USA");
  });
});

function lastThirdCellar() {
  const islayLow = bottle({ region: "Islay", lastThird: true });
  const islayFull = bottle({ region: "Islay" });
  const speysideLow = bottle({ region: "Speyside", lastThird: true });
  return { islayLow, speysideLow, all: [islayLow, islayFull, speysideLow] };
}

describe("matchesFilters last third", () => {
  const { islayLow, speysideLow, all } = lastThirdCellar();

  it("keeps every bottle while Last third is off", () => {
    expect(all.filter((b) => matchesFilters(b, emptyFilters()))).toEqual(all);
  });

  it("keeps only bottles whose last-third flag is on", () => {
    const filters = { ...emptyFilters(), lastThird: true };
    expect(all.filter((b) => matchesFilters(b, filters))).toEqual([islayLow, speysideLow]);
  });

  it("combines with another filter, so Islay plus Last third is last-third Islay bottles", () => {
    const filters = { ...emptyFilters(), regions: ["Islay"], lastThird: true };
    expect(all.filter((b) => matchesFilters(b, filters))).toEqual([islayLow]);
  });

  it("narrows a picked status instead of standing in for one", () => {
    const closed = bottle({ status: "Closed" });
    const open = { ...emptyFilters(), statuses: ["Open"], lastThird: true };
    expect([...all, closed].filter((b) => matchesFilters(b, open))).toEqual([islayLow, speysideLow]);
    expect([...all, closed].filter((b) => matchesFilters(b, { ...open, statuses: ["Closed"] }))).toEqual([]);
  });
});

describe("matchesFilters alternatives", () => {
  const smoky = bottle({ distillery: "Ardbeg", abv: 55, wheelFamilies: ["Smoke"] });
  const fruity = bottle({ distillery: "Ardbeg", abv: 55, wheelFamilies: ["Fruit (Fresh)"] });
  const both = bottle({ distillery: "Ardbeg", abv: 46, wheelFamilies: ["Smoke", "Fruit (Fresh)"] });
  const other = bottle({ distillery: "Lagavulin", abv: 55, wheelFamilies: ["Smoke"] });

  it("treats choices within a category as alternatives", () => {
    const filters = { ...emptyFilters(), families: ["Smoke", "Fruit (Fresh)"], distilleries: ["Ardbeg", "Lagavulin"] };
    expect([smoky, fruity, both, other].filter((b) => matchesFilters(b, filters))).toEqual([
      smoky,
      fruity,
      both,
      other,
    ]);
  });
});

describe("optionCounts", () => {
  it("returns zero for an option no bottle has", () => {
    expect(optionCounts([bottle({ distillery: "Ardbeg" })], emptyFilters(), "distillery", ["Bowmore"])).toEqual({
      Bowmore: 0,
    });
  });

  it("counts a few thousand bottles inside the time budget", () => {
    const bottles = Array.from({ length: 2000 }, (_, index) =>
      bottle({
        distillery: index % 2 === 0 ? "Ardbeg" : "Lagavulin",
        region: "Islay",
      }),
    );
    const started = performance.now();
    const counts = optionCounts(bottles, emptyFilters(), "distillery", ["Ardbeg", "Lagavulin", "Bowmore"]);
    expect(performance.now() - started).toBeLessThan(100);
    expect(counts).toEqual({ Ardbeg: 1000, Lagavulin: 1000, Bowmore: 0 });
  });

  it("counts any bottles it is given, whatever their place or status", () => {
    const house = bottle({ distillery: "Ardbeg", region: "Islay", theme: "Peated" });
    const apartment = bottle({ distillery: "Lagavulin", region: "Islay", theme: "Peated", atApartment: true });
    const closed = bottle({ distillery: "Bowmore", region: "Islay", theme: "Peated", status: "Closed" });
    const killed = bottle({ distillery: "Laphroaig", region: "Islay", theme: "Peated", status: "Killed" });
    const sweet = bottle({ distillery: "Glenfiddich", region: "Speyside", theme: "Sweet" });
    const filters = { ...emptyFilters(), regions: ["Speyside"], themes: ["Peated"] };
    expect(
      optionCounts([house, apartment, closed, killed, sweet], filters, "region", ["Islay", "Speyside"]),
    ).toEqual({ Islay: 4, Speyside: 0 });
  });

  it("counts Descriptors from the bottles", () => {
    const orange = bottle({ wheelDescriptors: ["orange"] });
    const both = bottle({ wheelDescriptors: ["orange", "iodine"] });
    const iodine = bottle({ wheelDescriptors: ["iodine"] });
    const picked = { ...emptyFilters(), descriptors: ["orange"] };
    const all = [orange, both, iodine];
    expect(optionCounts(all, picked, "descriptor", ["orange", "iodine"])).toEqual({ orange: 2, iodine: 2 });
    expect(optionCounts([bottle({ wheelFamilies: ["peaty"] })], emptyFilters(), "family", ["Peaty"])).toEqual({ Peaty: 1 });
  });

  it("counts within the chosen Place, and counts each Place as a replacement", () => {
    const house = bottle({ region: "Islay" });
    const apartment = bottle({ region: "Islay", atApartment: true });
    const atHouse = { ...emptyFilters(), place: "house" as const };
    expect(optionCounts([house, apartment], atHouse, "region", ["Islay"])).toEqual({ Islay: 1 });
    expect(optionCounts([house, apartment], atHouse, "place", ["house", "apartment"])).toEqual({
      house: 1,
      apartment: 1,
    });
  });

  it("counts the last-third bottles the other filters leave, whether or not Last third is on", () => {
    const { all } = lastThirdCellar();
    const islay = { ...emptyFilters(), regions: ["Islay"] };
    expect(optionCounts(all, islay, "lastThird", ["Last third"])).toEqual({ "Last third": 1 });
    expect(optionCounts(all, { ...islay, lastThird: true }, "lastThird", ["Last third"])).toEqual({ "Last third": 1 });
    expect(optionCounts(all, emptyFilters(), "lastThird", ["Last third"])).toEqual({ "Last third": 2 });
  });

  it("counts statuses, which a bottle has only one of", () => {
    const open = bottle({ status: "Open" });
    const closed = bottle({ status: "Closed" });
    const onlyOpen = { ...emptyFilters(), statuses: ["Open"] };
    expect(optionCounts([open, closed], onlyOpen, "status", ["Open", "Closed"])).toEqual({ Open: 1, Closed: 1 });
  });
});

describe("withoutRange", () => {
  const smoky12 = bottle({ age: 12, abv: 46, wheelFamilies: ["Smoke"] });
  const smoky25 = bottle({ age: 25, abv: 58, wheelFamilies: ["Smoke"] });
  const smokyNas = bottle({ age: "NAS", abv: 50, wheelFamilies: ["Smoke"] });
  const sweet18 = bottle({ age: 18, abv: 43, wheelFamilies: ["Sweet"] });
  const all = [smoky12, smoky25, smokyNas, sweet18];
  const filters = {
    ...emptyFilters(),
    families: ["Smoke"],
    ageMin: "10",
    ageMax: "14",
    includeNas: false,
    abvMin: "44",
    abvMax: "48",
  };

  it("keeps bottles outside the age brush and NAS, and drops what another facet excludes", () => {
    const pool = all.filter((b) => matchesFilters(b, withoutRange(filters, "age")));
    expect(pool).toEqual([smoky12]);
    const loose = { ...filters, abvMin: "", abvMax: "" };
    expect(all.filter((b) => matchesFilters(b, withoutRange(loose, "age")))).toEqual([smoky12, smoky25, smokyNas]);
  });

  it("lifts only the ABV range for the ABV histogram", () => {
    const pool = all.filter((b) => matchesFilters(b, withoutRange(filters, "abv")));
    expect(pool).toEqual([smoky12]);
    const anyAge = { ...filters, ageMin: "", ageMax: "", includeNas: true };
    expect(all.filter((b) => matchesFilters(b, withoutRange(anyAge, "abv")))).toEqual([smoky12, smoky25, smokyNas]);
  });
});

describe("matchesFilters wheel", () => {
  const fruity = bottle({ wheelFamilies: ["Fruity"], wheelSubgroups: ["Citric"], wheelDescriptors: ["orange"] });
  const peaty = bottle({ wheelFamilies: ["Peaty"], wheelSubgroups: ["Medicinal"], wheelDescriptors: ["iodine"] });
  const both = bottle({
    wheelFamilies: ["Fruity", "Peaty"],
    wheelSubgroups: ["Citric", "Medicinal"],
    wheelDescriptors: ["orange", "iodine"],
  });
  const all = [fruity, peaty, both];

  it("matches a Family, Subgroup, or Descriptor as alternatives", () => {
    const families = { ...emptyFilters(), families: ["Fruity", "Peaty"] };
    expect(all.filter((b) => matchesFilters(b, families))).toEqual(all);
    expect(all.filter((b) => matchesFilters(b, { ...emptyFilters(), subs: ["Citric"] }))).toEqual([fruity, both]);
    expect(all.filter((b) => matchesFilters(b, { ...emptyFilters(), descriptors: ["iodine"] }))).toEqual([peaty, both]);
    expect(matchesFilters(bottle({ wheelFamilies: ["peaty"] }), { ...emptyFilters(), families: ["Peaty"] })).toBe(true);
  });

  it("finds a bottle by one of its Descriptors, and not by that word in notes", () => {
    expect(matchesFilters(bottle({ wheelDescriptors: ["orange"] }), { ...emptyFilters(), search: "orange" })).toBe(true);
    expect(matchesFilters(bottle({ notes: "orange peel" }), { ...emptyFilters(), search: "orange" })).toBe(false);
  });
});

describe("matchesFilters search", () => {
  it('matches a bottle whose primary cask includes the search term', () => {
    const sherry = bottle({ primaryCask: ["Oloroso sherry"] });
    const filters = { ...emptyFilters(), search: "oloroso" };
    expect(matchesFilters(sherry, filters)).toBe(true);
  });

  it('matches a bottle whose secondary cask includes the search term', () => {
    const finished = bottle({ secondaryCask: ["Oloroso sherry"] });
    const filters = { ...emptyFilters(), search: "oloroso" };
    expect(matchesFilters(finished, filters)).toBe(true);
  });

  it('does not match a bottle that mentions the cask only in notes', () => {
    const notesOnly = bottle({ notes: "Finished in Oloroso" });
    const filters = { ...emptyFilters(), search: "oloroso" };
    expect(matchesFilters(notesOnly, filters)).toBe(false);
  });

  it('still matches distillery, bottling, and SMWS fields', () => {
    const byDistillery = bottle({ distillery: "Glenmorangie", bottling: "Original" });
    const byBottling = bottle({ distillery: "Macallan", bottling: "Sherry Oak" });
    const byCode = bottle({
      distillery: "SMWS",
      bottling: "Cask Strength",
      smws: {
        fullCode: "53.123",
        nameIntl: "Fruity punch",
        distilleryNo: "",
        caskNo: "",
        flavorProfile: "",
        smwsCask: "",
        secondaryMaturation: "",
        vintage: "",
        smwsUrl: "",
      },
    });
    const bySmwsName = bottle({
      distillery: "SMWS",
      bottling: "Batch",
      smws: {
        fullCode: "99.1",
        nameIntl: "Oloroso elegance",
        distilleryNo: "",
        caskNo: "",
        flavorProfile: "",
        smwsCask: "",
        secondaryMaturation: "",
        vintage: "",
        smwsUrl: "",
      },
    });
    expect(matchesFilters(byDistillery, { ...emptyFilters(), search: "glenmorangie" })).toBe(true);
    expect(matchesFilters(byBottling, { ...emptyFilters(), search: "sherry oak" })).toBe(true);
    expect(matchesFilters(byCode, { ...emptyFilters(), search: "53.123" })).toBe(true);
    expect(matchesFilters(bySmwsName, { ...emptyFilters(), search: "oloroso" })).toBe(true);
  });
});

describe("heroBottle", () => {
  const EARLY = "2026-12-01T20:00:00.000Z";
  const LATE = "2026-12-20T20:00:00.000Z";
  const open = (id: string, updatedAt?: string) => bottle({ id, status: "Open", updatedAt });
  const closed = (id: string, updatedAt?: string) => bottle({ id, status: "Closed", updatedAt });
  const hero = (...bottles: Bottle[]) => heroBottle(bottles).id;

  it("is the only bottle, whatever its status", () => {
    expect(hero(open("one"))).toBe("one");
    expect(hero(closed("one"))).toBe("one");
  });

  it("is the lone Open bottle, even when a Closed one changed later", () => {
    expect(hero(closed("backup", LATE), open("open", EARLY))).toBe("open");
    expect(hero(closed("backup", LATE), open("open"))).toBe("open");
  });

  it("is the most recently changed of several Open bottles", () => {
    expect(hero(open("early", EARLY), closed("backup"), open("late", LATE))).toBe("late");
    expect(hero(open("late", LATE), open("early", EARLY))).toBe("late");
  });

  it("is the most recently changed Closed bottle when none is Open", () => {
    expect(hero(closed("early", EARLY), closed("late", LATE))).toBe("late");
  });

  it("ranks a bottle with no known time below one that has a time", () => {
    expect(hero(open("unknown"), open("known", EARLY))).toBe("known");
    expect(hero(closed("unknown"), closed("known", EARLY))).toBe("known");
  });

  it("gives a tie to cellar order", () => {
    expect(hero(open("first", LATE), open("second", LATE))).toBe("first");
    expect(hero(open("first"), open("second"))).toBe("first");
    expect(hero(closed("first"), closed("second"))).toBe("first");
  });
});
