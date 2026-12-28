import { describe, expect, it } from "vitest";
import type { Bottle, Catalog, WheelFamily } from "../types";
import { abvBucket, ageBucket, cellarSummary, flavorRadar, parentRegion, recentLines, tally, topN } from "./analytics";

let nextId = 0;

function bottle(overrides: Partial<Bottle> = {}): Bottle {
  nextId += 1;
  return {
    id: `id-${nextId}`,
    bottleKey: `key-${nextId}`,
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

function catalog(bottles: Bottle[], graveyard: Bottle[] = [], wheel: WheelFamily[] = []): Catalog {
  return { schemaVersion: 1, importedAt: "", bottles, graveyard, recentlyPoured: [], wheel };
}

const wheel: WheelFamily[] = [
  {
    name: "Fruity",
    color: "Orange",
    subgroups: [
      { name: "Citric", descriptors: ["orange", "pear"] },
      { name: "Dried Fruit", descriptors: ["apple"] },
    ],
  },
  { name: "Peaty", color: "Green", subgroups: [{ name: "Medicinal", descriptors: ["iodine"] }] },
  { name: "Sweet", color: "Yellow", subgroups: [{ name: "Honeyed", descriptors: ["honey"] }] },
];

describe("tally", () => {
  it("counts values, most common first, ties by name", () => {
    expect(tally(["b", "a", "b", "c", "a", "b"])).toEqual([
      { label: "b", count: 3 },
      { label: "a", count: 2 },
      { label: "c", count: 1 },
    ]);
  });

  it("labels blank values", () => {
    expect(tally(["", "x", ""], "Untagged")).toEqual([
      { label: "Untagged", count: 2 },
      { label: "x", count: 1 },
    ]);
  });
});

describe("topN", () => {
  const entries = [
    { label: "a", count: 5 },
    { label: "b", count: 3 },
    { label: "c", count: 2 },
    { label: "d", count: 1 },
  ];

  it("folds the rest into Other", () => {
    expect(topN(entries, 2)).toEqual([
      { label: "a", count: 5 },
      { label: "b", count: 3 },
      { label: "Other", count: 3 },
    ]);
  });

  it("leaves short lists alone", () => {
    expect(topN(entries, 4)).toEqual(entries);
  });
});

describe("parentRegion", () => {
  it("keeps the text before the comma", () => {
    expect(parentRegion("Speyside, Lossie")).toBe("Speyside");
    expect(parentRegion("Islay")).toBe("Islay");
    expect(parentRegion("")).toBe("");
  });
});

describe("ageBucket", () => {
  it("puts ages on the right side of each boundary", () => {
    expect(ageBucket("NAS")).toBe("NAS");
    expect(ageBucket(null)).toBe("Unknown");
    expect(ageBucket(9)).toBe("Under 10");
    expect(ageBucket(10)).toBe("10-14");
    expect(ageBucket(14)).toBe("10-14");
    expect(ageBucket(15)).toBe("15-19");
    expect(ageBucket(24)).toBe("20-24");
    expect(ageBucket(25)).toBe("25+");
  });
});

describe("abvBucket", () => {
  it("puts ABV on the right side of each boundary", () => {
    expect(abvBucket(null)).toBe("Unknown");
    expect(abvBucket(40)).toBe("40-45");
    expect(abvBucket(44.9)).toBe("40-45");
    expect(abvBucket(45)).toBe("45-50");
    expect(abvBucket(55)).toBe("55-60");
    expect(abvBucket(60)).toBe("60+");
  });
});

describe("flavorRadar", () => {
  const bottles = [
    bottle({ status: "Open", wheelFamilies: ["fruity"] }),
    bottle({ status: "Closed", wheelFamilies: ["Fruity", "peaty"] }),
    bottle({ status: "Open", wheelFamilies: [] }),
    bottle({ status: "Open", wheelFamilies: ["Smoky"] }),
  ];

  it("uses each Family on the wheel as an axis, in its color", () => {
    expect(flavorRadar(wheel, bottles).map(({ label, color }) => ({ label, color }))).toEqual([
      { label: "Fruity", color: "Orange" },
      { label: "Peaty", color: "Green" },
      { label: "Sweet", color: "Yellow" },
    ]);
  });

  it("draws the spokes in picture order, with a Family the picture does not name last, in workbook order", () => {
    const workbook: WheelFamily[] = [
      { name: "Winey", color: "Red", subgroups: [] },
      { name: "Mystery", color: "Blue", subgroups: [] },
      { name: "Peaty", color: "Green", subgroups: [] },
      { name: "Fruity", color: "Orange", subgroups: [] },
    ];
    expect(flavorRadar(workbook, []).map(({ label }) => label)).toEqual(["Fruity", "Peaty", "Winey", "Mystery"]);
  });

  it("shares are among bottles that carry a Family, so an untasted bottle or a stray Family does not shrink them", () => {
    expect(flavorRadar(wheel, bottles).map(({ cellar, open }) => ({ cellar, open }))).toEqual([
      { cellar: 1, open: 1 },
      { cellar: 0.5, open: 0 },
      { cellar: 0, open: 0 },
    ]);
  });

  it("draws no axes from Flavor Families when the wheel has not been imported", () => {
    expect(flavorRadar([], [bottle({ wheelFamilies: ["Smoke"] })])).toEqual([]);
  });
});

describe("cellarSummary", () => {
  const bottles = [
    bottle({ distillery: "Ardbeg", region: "Islay", status: "Open", abv: 58, wheelFamilies: ["Peaty"] }),
    bottle({ distillery: "Ardbeg", region: "Islay", status: "Closed", abv: 46, wheelFamilies: [" peaty ", "Fruity"] }),
    bottle({ distillery: "Ardbeg", region: "Islay", status: "Closed", abv: 50, wheelFamilies: ["Fruity"] }),
    bottle({ distillery: "Glenfarclas", region: "Speyside, Spey", status: "Open", abv: 43, wheelFamilies: [] }),
  ];
  const summary = cellarSummary(catalog(bottles, [bottle()]));

  it("counts the headline numbers", () => {
    expect(summary.totals).toMatchObject({ bottles: 4, producers: 2, expressions: 4, open: 2, closed: 2, graveyard: 1 });
    expect(summary.totals.medianAbv).toBe(48);
    expect(summary.topRegion).toEqual({ label: "Islay", share: 0.75 });
  });

  it("groups sub-regions under their parent", () => {
    expect(summary.regions).toEqual([
      { label: "Islay", count: 3 },
      { label: "Speyside", count: 1 },
    ]);
  });

  it("splits peaty, not peaty, and untagged by the Peaty Family", () => {
    expect(summary.peat).toEqual({ peaty: 2, notPeaty: 1, untagged: 1 });
    expect(summary.totals.peatyShare).toBe(0.5);
    expect(summary.takeaways.peat).toBe("2 of 4 bottles carry the Peaty Family. 1 has no Families.");
  });

  it("writes plain takeaways from the numbers", () => {
    expect(summary.takeaways.producers).toBe("Ardbeg: 3 bottles, 3x the next producer (Glenfarclas, 1).");
    expect(summary.takeaways.regions).toBe("Islay: 75% of the cellar (3 bottles).");
    expect(summary.takeaways.shelf).toBe("2 open, 2 closed. 1 finished in the Graveyard.");
  });

  it("leaves the radar empty when no bottle carries a wheel term", () => {
    expect(summary.fingerprint).toEqual([]);
    expect(summary.takeaways.fingerprint).toBe("No open bottles carry a Family yet.");
  });

  it("compares open bottles to the cellar by Family", () => {
    const tasted = cellarSummary(
      catalog(
        [
          bottle({ status: "Open", wheelFamilies: ["Fruity"], wheelDescriptors: ["orange"] }),
          bottle({ status: "Closed", wheelFamilies: ["Fruity", "Peaty"], wheelDescriptors: ["pear", "iodine"] }),
          bottle({ status: "Closed", wheelFamilies: ["Peaty"], wheelDescriptors: [] }),
          bottle({ status: "Open", wheelFamilies: [], wheelDescriptors: [] }),
        ],
        [],
        wheel,
      ),
    );
    expect(tasted.fingerprint).toEqual([
      { label: "Fruity", color: "Orange", cellar: 2 / 3, open: 1 },
      { label: "Peaty", color: "Green", cellar: 2 / 3, open: 0 },
      { label: "Sweet", color: "Yellow", cellar: 0, open: 0 },
    ]);
    expect(tasted.takeaways.fingerprint).toBe("Open bottles lean Fruity: 100% vs 67% across the cellar.");
  });
});

describe("recentLines", () => {
  const pour = (bottleId: string, at: string, killShot = false) => ({ bottleId, at, killShot });

  it("tells two bottles of one expression poured the same night apart, in the order they are kept", () => {
    const house = bottle({ id: "house", bottleKey: "ardbeg::10", location: "House shelf" });
    const flat = bottle({ id: "flat", bottleKey: "ardbeg::10", location: "Apartment" });
    const recentlyPoured = [pour("flat", "2026-12-26T02:14:00.000Z"), pour("house", "2026-12-26T01:30:00.000Z")];
    expect(recentLines({ ...catalog([house, flat]), recentlyPoured })).toEqual([
      { distillery: "Ardbeg", bottling: "10", location: "Apartment", at: "2026-12-26T02:14:00.000Z", killShot: false },
      { distillery: "Ardbeg", bottling: "10", location: "House shelf", at: "2026-12-26T01:30:00.000Z", killShot: false },
    ]);
  });

  it("keeps the lines of a bottle that has gone to the Graveyard, and says which dram was its kill shot", () => {
    const finished = bottle({ id: "gone", distillery: "Lagavulin", bottling: "16", status: "Killed", location: "Bar" });
    const recentlyPoured = [pour("gone", "2026-12-26T02:14:00.000Z", true), pour("gone", "2026-12-26T01:30:00.000Z")];
    expect(recentLines({ ...catalog([], [finished]), recentlyPoured })).toEqual([
      { distillery: "Lagavulin", bottling: "16", location: "Bar", at: "2026-12-26T02:14:00.000Z", killShot: true },
      { distillery: "Lagavulin", bottling: "16", location: "Bar", at: "2026-12-26T01:30:00.000Z", killShot: false },
    ]);
  });

  it("says when a bottle's location is not tagged, and leaves out a line whose bottle is not in the catalog", () => {
    const recentlyPoured = [pour("missing", "2026-12-26T02:14:00.000Z"), pour("blank", "2026-12-26T01:30:00.000Z")];
    const lines = recentLines({ ...catalog([bottle({ id: "blank", location: "" })]), recentlyPoured });
    expect(lines.map((line) => line.location)).toEqual(["not tagged yet"]);
  });
});
