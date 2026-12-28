import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Bottle, Catalog } from "../types";
import {
  addBottles,
  carriesDramHistory,
  catalogDocument,
  catalogFromDocument,
  fetchRemoteCatalog,
  isOwner,
  killBottle,
  loadLibraryLayout,
  loadStoredCatalog,
  replaceCatalog,
  saveBottle,
  saveChanges,
  saveCatalog,
  saveDram,
  saveLibraryLayout,
  setOwner,
  unlockOwner,
  upsertBottle,
} from "./store";

const bottle = (id: string): Bottle => ({
  id,
  bottleKey: `key-${id}`,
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
});

const catalog = (bottles: Bottle[]): Catalog => ({
  schemaVersion: 1,
  importedAt: "t",
  bottles,
  graveyard: [],
  recentlyPoured: [],
  wheel: [],
});

let fetchMock: ReturnType<typeof vi.fn>;
const respondWith = (status: number, body: unknown = null) =>
  fetchMock.mockResolvedValue(new Response(body === null ? null : JSON.stringify(body), { status }));
const lastRequest = () => {
  const [path, init] = fetchMock.mock.calls.at(-1) as [string, RequestInit];
  return { path, method: init?.method ?? "GET", body: init?.body ? JSON.parse(init.body as string) : undefined };
};

beforeEach(() => {
  const store = new Map<string, string>();
  const session = new Map<string, string>();
  vi.stubGlobal("localStorage", {
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => store.set(k, v),
    removeItem: (k: string) => store.delete(k),
  });
  vi.stubGlobal("sessionStorage", {
    getItem: (k: string) => session.get(k) ?? null,
    setItem: (k: string, v: string) => session.set(k, v),
    removeItem: (k: string) => session.delete(k),
  });
  fetchMock = vi.fn();
  vi.stubGlobal("fetch", fetchMock);
});

afterEach(() => vi.unstubAllGlobals());

describe("library layout", () => {
  it("defaults to the list", () => {
    expect(loadLibraryLayout()).toBe("list");
  });

  it("remembers a grid choice and ignores anything else", () => {
    saveLibraryLayout("grid");
    expect(loadLibraryLayout()).toBe("grid");
    localStorage.setItem("what-to-drink-library-layout", "cards");
    expect(loadLibraryLayout()).toBe("list");
  });
});

describe("fetchRemoteCatalog", () => {
  it("returns the server catalog and leaves this device's copy to the caller", async () => {
    const remote = catalog([bottle("a")]);
    respondWith(200, remote);
    expect(await fetchRemoteCatalog()).toEqual(remote);
    expect(loadStoredCatalog()).toBeNull();
  });

  it("returns null and keeps the cache when the server has no bottles", async () => {
    respondWith(200, catalog([]));
    expect(await fetchRemoteCatalog()).toBeNull();
    expect(loadStoredCatalog()).toBeNull();
  });

  it("returns null when the server errors or is unreachable", async () => {
    respondWith(500);
    expect(await fetchRemoteCatalog()).toBeNull();
    fetchMock.mockRejectedValue(new TypeError("offline"));
    expect(await fetchRemoteCatalog()).toBeNull();
  });
});

describe("bottles saved before casks", () => {
  const { primaryCask: _p, secondaryCask: _s, ...older } = bottle("old");
  const olderCatalog = { schemaVersion: 1, importedAt: "t", bottles: [older], graveyard: [{ ...older, id: "dead", status: "Killed" }] };
  const casksOf = (b: Bottle) => ({ primaryCask: b.primaryCask, secondaryCask: b.secondaryCask });

  it("read as having no casks when they come from the server", async () => {
    respondWith(200, olderCatalog);
    const remote = await fetchRemoteCatalog();
    expect([...remote!.bottles, ...remote!.graveyard].map(casksOf)).toEqual([
      { primaryCask: [], secondaryCask: [] },
      { primaryCask: [], secondaryCask: [] },
    ]);
  });

  it("read as having no casks when they come from this device", () => {
    localStorage.setItem("what-to-drink-catalog", JSON.stringify(olderCatalog));
    const local = loadStoredCatalog();
    expect([...local!.bottles, ...local!.graveyard].map(casksOf)).toEqual([
      { primaryCask: [], secondaryCask: [] },
      { primaryCask: [], secondaryCask: [] },
    ]);
  });

  it("keep casks they already have", async () => {
    const tagged = { ...bottle("tagged"), primaryCask: ["Ex-bourbon"], secondaryCask: ["Rum"] };
    respondWith(200, catalog([tagged]));
    expect((await fetchRemoteCatalog())!.bottles).toEqual([tagged]);
  });
});

describe("the catalog document", () => {
  const history: Catalog = {
    schemaVersion: 1,
    importedAt: "t",
    bottles: [
      { ...bottle("poured"), drams: ["2026-11-01T20:00:00.000Z", "2026-11-02T21:30:00.000Z"], lastThird: true },
      bottle("untouched"),
    ],
    graveyard: [
      {
        ...bottle("finished"),
        status: "Killed",
        dateEmptied: "2026-11-03",
        drams: ["2026-10-30T19:00:00.000Z", "2026-11-03T22:00:00.000Z"],
        lastThird: true,
        killShot: true,
      },
    ],
    recentlyPoured: [
      { bottleId: "finished", at: "2026-11-03T22:00:00.000Z", killShot: true },
      { bottleId: "poured", at: "2026-11-02T21:30:00.000Z", killShot: false },
      { bottleId: "poured", at: "2026-11-01T20:00:00.000Z", killShot: false },
    ],
    wheel: [],
  };

  it("restores drams, last third, kill shot, graveyard drams, and Recently poured onto the same bottle ids", () => {
    expect(catalogFromDocument(catalogDocument(history))).toEqual(history);
  });

  it("reads a document that omits them as no drams, no last third, no kill shots, and nothing Recently poured", () => {
    const { primaryCask: _p, secondaryCask: _s, drams: _d, lastThird: _l, killShot: _k, ...older } = bottle("old");
    const document = JSON.stringify({
      schemaVersion: 1,
      importedAt: "t",
      bottles: [older],
      graveyard: [{ ...older, id: "dead", status: "Killed" }],
    });
    const read = catalogFromDocument(document);
    expect(read.recentlyPoured).toEqual([]);
    expect([...read.bottles, ...read.graveyard].map((b) => [b.id, b.drams, b.lastThird, b.killShot])).toEqual([
      ["old", [], false, false],
      ["dead", [], false, false],
    ]);
    expect(catalogFromDocument(catalogDocument(read))).toEqual(read);
  });

  it("keeps at most 25 Recently poured lines, newest first", () => {
    const lines = Array.from({ length: 30 }, (_, i) => ({ bottleId: "poured", at: `line-${i}`, killShot: false }));
    const read = catalogFromDocument(JSON.stringify({ ...history, recentlyPoured: lines }));
    expect(read.recentlyPoured.map((line) => line.at)).toEqual(lines.slice(0, 25).map((line) => line.at));
  });

  it("reads a graveyard bottle without drams as having none, and round-trips it", () => {
    const { drams: _d, ...noDrams } = history.graveyard[0];
    const read = catalogFromDocument(JSON.stringify({ ...history, graveyard: [noDrams] }));
    expect(read.graveyard[0].drams).toEqual([]);
    expect(catalogFromDocument(catalogDocument(read))).toEqual(read);
  });

  it("still carries the dram history when graveyard bottles have no drams", () => {
    const { drams: _d, ...noDrams } = history.graveyard[0];
    expect(carriesDramHistory(JSON.stringify({ ...history, graveyard: [noDrams] }))).toBe(true);
  });

  it("carries the dram history when every bottle has its drams and last third, every graveyard bottle its kill shot, and Recently poured is present", () => {
    expect(carriesDramHistory(catalogDocument(history))).toBe(true);
    expect(carriesDramHistory(catalogDocument({ ...history, recentlyPoured: [] }))).toBe(true);
  });

  it("does not carry the dram history when any of those facts is missing", () => {
    const { recentlyPoured: _r, ...noLines } = history;
    const { drams: _d, ...noDrams } = history.bottles[0];
    const { lastThird: _l, ...noLastThird } = history.bottles[0];
    const { killShot: _k, ...noKillShot } = history.graveyard[0];
    expect(carriesDramHistory(JSON.stringify(noLines))).toBe(false);
    expect(carriesDramHistory(JSON.stringify({ ...history, bottles: [noDrams] }))).toBe(false);
    expect(carriesDramHistory(JSON.stringify({ ...history, bottles: [noLastThird] }))).toBe(false);
    expect(carriesDramHistory(JSON.stringify({ ...history, graveyard: [noKillShot] }))).toBe(false);
    expect(carriesDramHistory("not json{")).toBe(false);
  });

  it("restores the Flavor Wheel", () => {
    const wheel = [
      { name: "Fruity", color: "Orange", subgroups: [{ name: "Citric", descriptors: ["orange", "lemon zest"] }] },
    ];
    expect(catalogFromDocument(catalogDocument({ ...history, wheel })).wheel).toEqual(wheel);
  });

  it("reads a document from before the wheel as having no wheel, with no new replace warning", () => {
    const { wheel: _w, ...older } = history;
    const document = JSON.stringify(older);
    expect(catalogFromDocument(document).wheel).toEqual([]);
    expect(carriesDramHistory(document)).toBe(true);
  });

  it("restores each bottle's wheel terms, and reads a document from before them as none", () => {
    const tasted = { ...bottle("tasted"), wheelFamilies: ["Fruity"], wheelSubgroups: ["Citric"], wheelDescriptors: ["orangey"] };
    const { wheelFamilies: _f, wheelSubgroups: _s, wheelDescriptors: _d, ...older } = bottle("old");
    const read = catalogFromDocument(JSON.stringify({ ...history, bottles: [tasted, older], graveyard: [] }));
    expect(read.bottles.map((b) => [b.wheelFamilies, b.wheelSubgroups, b.wheelDescriptors])).toEqual([
      [["Fruity"], ["Citric"], ["orangey"]],
      [[], [], []],
    ]);
  });

  it("drops Flavor Families and Sub-Characteristics from a document saved before they were removed", () => {
    const older = { ...bottle("old"), flavorFamilies: ["Smoke"], subCharacteristics: ["Honey"] };
    const read = catalogFromDocument(
      JSON.stringify({ ...history, bottles: [older], graveyard: [{ ...older, id: "dead", status: "Killed" }] }),
    );
    for (const b of [...read.bottles, ...read.graveyard]) {
      expect(b).not.toHaveProperty("flavorFamilies");
      expect(b).not.toHaveProperty("subCharacteristics");
    }
    expect(catalogDocument(read)).not.toMatch(/flavorFamilies|subCharacteristics/);
  });

  it("refuses a file that is not a catalog", () => {
    expect(() => catalogFromDocument("not json{")).toThrow();
    expect(() => catalogFromDocument(JSON.stringify({ bottles: "nope" }))).toThrow();
  });
});

describe("a bottle's last-changed time", () => {
  const T1 = "2026-12-01T10:00:00.000Z";
  const T2 = "2026-12-02T11:30:00.000Z";
  const timed = (id: string, updatedAt = T1): Bottle => ({ ...bottle(id), updatedAt });
  const dated = catalog([timed("a"), timed("b", T2)]);

  it("is kept in the downloaded bottles.json and read back from it", () => {
    const document = catalogDocument(dated);
    expect(document).toContain(`"updatedAt": "${T1}"`);
    expect(catalogFromDocument(document)).toEqual(dated);
  });

  it("is kept when the catalog comes from the server or this device", async () => {
    respondWith(200, dated);
    expect(await fetchRemoteCatalog()).toEqual(dated);
    saveCatalog(dated);
    expect(loadStoredCatalog()).toEqual(dated);
  });

  it("reads as no known time when a catalog from the server, this device, or a file has none", async () => {
    const untimed = catalog([bottle("a")]);
    respondWith(200, untimed);
    expect((await fetchRemoteCatalog())!.bottles[0]).not.toHaveProperty("updatedAt");
    localStorage.setItem("what-to-drink-catalog", JSON.stringify(untimed));
    expect(loadStoredCatalog()!.bottles[0]).not.toHaveProperty("updatedAt");
    expect(catalogFromDocument(JSON.stringify(untimed)).bottles[0]).not.toHaveProperty("updatedAt");
  });

  it("reads as no known time when the stored value is not a time", () => {
    const garbled = { ...catalog([bottle("a")]), bottles: [{ ...bottle("a"), updatedAt: 12 }] };
    expect(catalogFromDocument(JSON.stringify(garbled)).bottles[0]).not.toHaveProperty("updatedAt");
  });

  describe("on this device's copy", () => {
    beforeEach(() => {
      vi.useFakeTimers({ toFake: ["Date"] });
      vi.setSystemTime(new Date(T2));
    });
    afterEach(() => vi.useRealTimers());

    it("is fresh on a bottle the app saves, whether edited or new, and untouched on the others", () => {
      const edited = { ...bottle("a"), location: "Shelf 2" };
      const saved = upsertBottle(catalog([timed("a"), timed("b")]), edited);
      expect(saved.bottles.map((b) => [b.id, b.updatedAt])).toEqual([
        ["a", T2],
        ["b", T1],
      ]);
      const other = upsertBottle(catalog([timed("a")]), bottle("new"));
      expect(other.bottles.map((b) => [b.id, b.updatedAt])).toEqual([
        ["a", T1],
        ["new", T2],
      ]);
    });

    it("is fresh on a bottle the app kills, on its Graveyard entry", () => {
      const next = killBottle(catalog([timed("a"), timed("b")]), "a");
      expect(next.bottles.map((b) => [b.id, b.updatedAt])).toEqual([["b", T1]]);
      expect(next.graveyard.map((b) => [b.id, b.updatedAt])).toEqual([["a", T2]]);
    });
  });
});

describe("upsertBottle", () => {
  it("keeps the drams recorded since an edit began, as the server does", () => {
    const drams = ["2026-12-26T02:00:00.000Z"];
    const edited = { ...bottle("a"), location: "Shelf 2" };
    const [saved] = upsertBottle(catalog([{ ...bottle("a"), drams }]), edited).bottles;
    expect(saved).toMatchObject({ location: "Shelf 2", drams });
  });
});

describe("upsertBottle on a finished bottle", () => {
  it("leaves it in the Graveyard and out of the Library", () => {
    const cellar = { ...catalog([bottle("other")]), graveyard: [{ ...bottle("a"), status: "Killed" as const, killShot: true }] };
    expect(upsertBottle(cellar, bottle("a"))).toBe(cellar);
  });
});

describe("killBottle", () => {
  it("keeps the bottle's drams on its graveyard entry", () => {
    const poured = { ...bottle("poured"), drams: ["2026-11-01T20:00:00.000Z", "2026-11-02T21:30:00.000Z"] };
    const next = killBottle(catalog([poured, bottle("other")]), "poured");
    expect(next.bottles.map((b) => b.id)).toEqual(["other"]);
    expect(next.graveyard).toEqual([expect.objectContaining({ id: "poured", status: "Killed", drams: poured.drams })]);
  });

  it("keeps the bottle's other details, leaves kill shot off, and adds no Recently poured line", () => {
    const at = "2026-11-01T20:00:00.000Z";
    const poured = { ...bottle("poured"), drams: [at], lastThird: true, location: "Shelf 2", notes: "A gift" };
    const lines = [{ bottleId: "poured", at, killShot: false }];
    const next = killBottle({ ...catalog([poured]), recentlyPoured: lines }, "poured");
    expect(next.recentlyPoured).toEqual(lines);
    expect(next.graveyard).toEqual([
      { ...poured, status: "Killed", killShot: false, dateEmptied: expect.any(String), updatedAt: expect.any(String) },
    ]);
  });

  describe("on a device in Los Angeles", () => {
    beforeEach(() => {
      vi.stubEnv("TZ", "America/Los_Angeles");
      vi.useFakeTimers({ toFake: ["Date"] });
    });
    afterEach(() => {
      vi.useRealTimers();
      vi.unstubAllEnvs();
    });

    it.each([
      ["winter", "2026-12-26T07:30:00.000Z", "2026-12-25", 8],
      ["summer", "2026-07-05T06:30:00.000Z", "2026-07-04", 7],
    ])("dates an 11:30 PM Kill in %s that same day, and stamps it in UTC", (_season, now, day, hoursBehindUtc) => {
      vi.setSystemTime(new Date(now));
      expect(new Date().getTimezoneOffset()).toBe(hoursBehindUtc * 60);
      const [killed] = killBottle(catalog([bottle("a")]), "a").graveyard;
      expect(killed).toMatchObject({ dateEmptied: day, updatedAt: now });
    });

    it("leaves the dates already in the Graveyard as they are", () => {
      const buried = [
        { ...bottle("old"), dateEmptied: "2026-11-02" },
        { ...bottle("unknown"), dateEmptied: "Unknown" },
      ];
      const next = killBottle({ ...catalog([bottle("a")]), graveyard: buried }, "a");
      expect(next.graveyard.slice(0, 2)).toEqual(buried);
    });
  });
});

describe("writes", () => {
  it("saveBottle PUTs one bottle to its own path", async () => {
    respondWith(204);
    const b = bottle("smws/1.246");
    expect(await saveBottle(b)).toBe(true);
    expect(lastRequest()).toEqual({ path: "/api/bottles/smws%2F1.246", method: "PUT", body: b });
  });

  it("saveChanges PATCHes only the changes, and says when the bottle is already in the Graveyard", async () => {
    respondWith(204);
    const b = bottle("smws/1.246");
    expect(await saveChanges(b, { location: "Bar" })).toBe(true);
    expect(lastRequest()).toEqual({ path: "/api/bottles/smws%2F1.246", method: "PATCH", body: { location: "Bar" } });
    respondWith(409);
    expect(await saveChanges(b, { location: "Bar" })).toBe("finished");
    respondWith(400);
    expect(await saveChanges(b, { location: "Bar" })).toBe(false);
  });

  it("saveChanges adds the whole bottle when the shared cellar never received it", async () => {
    fetchMock.mockResolvedValueOnce(new Response(null, { status: 404 })).mockResolvedValueOnce(new Response(null, { status: 204 }));
    const b = bottle("a");
    expect(await saveChanges(b, { location: "Bar" })).toBe(true);
    expect(lastRequest()).toEqual({ path: "/api/bottles/a", method: "PUT", body: b });
  });

  it("saveDram POSTs the time to the bottle's drams, not the whole bottle", async () => {
    respondWith(204);
    const at = "2026-12-26T02:00:00.000Z";
    expect(await saveDram("smws/1.246", at)).toBe(true);
    expect(lastRequest()).toEqual({ path: "/api/bottles/smws%2F1.246/drams", method: "POST", body: { at } });
  });

  it("saveDram also sends the day finished for a kill shot", async () => {
    respondWith(204);
    const at = "2026-12-26T02:00:00.000Z";
    expect(await saveDram("a", at, "2026-12-25")).toBe(true);
    expect(lastRequest()).toEqual({ path: "/api/bottles/a/drams", method: "POST", body: { at, finishedOn: "2026-12-25" } });
  });

  it("addBottles POSTs the list, without a wheel so the cellar keeps its own", async () => {
    respondWith(204);
    const list = [bottle("a"), bottle("b")];
    expect(await addBottles(list)).toBe(true);
    expect(lastRequest()).toEqual({ path: "/api/bottles", method: "POST", body: { bottles: list } });
  });

  it("addBottles sends the workbook's wheel beside the list", async () => {
    respondWith(204);
    const list = [bottle("a")];
    const wheel = [{ name: "Fruity", color: "Orange", subgroups: [{ name: "Citric", descriptors: ["orange"] }] }];
    expect(await addBottles(list, wheel)).toBe(true);
    expect(lastRequest()).toEqual({ path: "/api/bottles", method: "POST", body: { bottles: list, wheel } });
  });

  it("replaceCatalog PUTs the whole catalog", async () => {
    respondWith(204);
    const next = catalog([bottle("a")]);
    expect(await replaceCatalog(next)).toBe(true);
    expect(lastRequest()).toEqual({ path: "/api/catalog", method: "PUT", body: next });
  });

  it("report false when the server rejects or is unreachable", async () => {
    respondWith(400);
    expect(await saveBottle(bottle("a"))).toBe(false);
    fetchMock.mockRejectedValue(new TypeError("offline"));
    expect(await addBottles([bottle("a")])).toBe(false);
  });

  it("sends the PIN on later writes after the server accepts it", async () => {
    respondWith(204);
    expect(await unlockOwner("cellar")).toBe(true);
    expect(isOwner()).toBe(true);
    respondWith(204);
    expect(await saveBottle(bottle("a"))).toBe(true);
    const [, init] = fetchMock.mock.calls.at(-1) as [string, RequestInit];
    expect(new Headers(init.headers).get("X-Owner-Pin")).toBe("cellar");
  });
});

describe("unlockOwner", () => {
  it("forgets the PIN on logout", async () => {
    respondWith(204);
    expect(await unlockOwner("cellar")).toBe(true);
    setOwner(false);
    expect(isOwner()).toBe(false);
  });

  it("stays locked when the server rejects the PIN or cannot be reached", async () => {
    respondWith(401);
    expect(await unlockOwner("nope")).toBe(false);
    expect(isOwner()).toBe(false);
    fetchMock.mockRejectedValue(new TypeError("offline"));
    expect(await unlockOwner("cellar")).toBe(false);
    expect(isOwner()).toBe(false);
  });
});
