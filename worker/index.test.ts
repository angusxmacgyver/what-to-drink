import fs from "node:fs";
import { DatabaseSync, type SQLInputValue } from "node:sqlite";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Bottle, Catalog } from "../src/types";
import worker, { type Db } from "./index";

type Statement = ReturnType<Db["prepare"]>;

function fakeD1(sqlite: DatabaseSync): Db {
  const statement = (sql: string, params: SQLInputValue[] = []): Statement & { sql: string; params: SQLInputValue[] } => ({
    sql,
    params,
    bind: (...values) => statement(sql, values as SQLInputValue[]),
    all: async <T,>() => ({ results: sqlite.prepare(sql).all(...params) as T[] }),
    first: async <T,>() => (sqlite.prepare(sql).get(...params) as T | undefined) ?? null,
    run: async () => ({ meta: { changes: Number(sqlite.prepare(sql).run(...params).changes) } }),
  });
  return {
    prepare: (sql) => statement(sql),
    batch: async (statements) => {
      sqlite.exec("BEGIN");
      try {
        const results = (statements as ReturnType<typeof statement>[]).map((s) => ({
          meta: { changes: Number(sqlite.prepare(s.sql).run(...s.params).changes) },
        }));
        sqlite.exec("COMMIT");
        return results;
      } catch (err) {
        sqlite.exec("ROLLBACK");
        throw err;
      }
    },
  };
}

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

const PIN = "cellar";

// Every write is stamped with the request's time, so each test pins the clock.
const NOW = "2026-12-01T09:00:00.000Z";
const stamped = (b: Bottle): Bottle => ({ ...b, updatedAt: NOW });
const stampedCatalog = (c: Catalog): Catalog => ({
  ...c,
  bottles: c.bottles.map(stamped),
  graveyard: c.graveyard.map(stamped),
});

let env: { DB: Db; OWNER_PIN?: string };
let sqlite: DatabaseSync;

const call = (method: string, path: string, body?: unknown, pin: string | null = PIN) =>
  worker.fetch(
    new Request(`https://example.test${path}`, {
      method,
      headers: pin === null ? undefined : { "X-Owner-Pin": pin },
      body: body === undefined ? undefined : typeof body === "string" ? body : JSON.stringify(body),
    }),
    env,
  );

const getCatalog = async () => (await (await call("GET", "/api/catalog")).json()) as Catalog;

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date(NOW));
  sqlite = new DatabaseSync(":memory:");
  sqlite.exec(fs.readFileSync("schema.sql", "utf8"));
  env = { DB: fakeD1(sqlite), OWNER_PIN: PIN };
});

afterEach(() => vi.useRealTimers());

describe("GET /api/catalog", () => {
  it("returns an empty catalog before anything is imported", async () => {
    const res = await call("GET", "/api/catalog");
    expect(res.headers.get("Content-Type")).toBe("application/json");
    expect(await res.json()).toEqual({ schemaVersion: 1, importedAt: "", bottles: [], graveyard: [], recentlyPoured: [], wheel: [] });
  });
});

describe("PUT /api/catalog", () => {
  it("replaces every bottle and the import time", async () => {
    await call("PUT", "/api/catalog", { schemaVersion: 1, importedAt: "old", bottles: [bottle()], graveyard: [] });
    const next: Catalog = {
      schemaVersion: 1,
      importedAt: "2026-10-02T18:00:10.484Z",
      bottles: [bottle(), bottle({ status: "Closed" })],
      graveyard: [bottle({ status: "Killed" })],
      recentlyPoured: [],
      wheel: [],
    };
    expect((await call("PUT", "/api/catalog", next)).status).toBe(204);
    expect(await getCatalog()).toEqual(stampedCatalog(next));
  });

  it("round-trips the real cellar, every bottle stamped with the replace's time", async () => {
    const real = JSON.parse(fs.readFileSync("data/bottles.json", "utf8")) as Catalog;
    await call("PUT", "/api/catalog", real);
    expect(await getCatalog()).toEqual({
      ...stampedCatalog(real),
      recentlyPoured: real.recentlyPoured ?? [],
      wheel: real.wheel ?? [],
    });
  });

  it("stores drams, last third, kill shot, and Recently poured so another device reads them", async () => {
    const poured = bottle({ drams: ["2026-11-02T21:30:00.000Z"], lastThird: true });
    const finished = bottle({ status: "Killed", dateEmptied: "2026-11-03", killShot: true });
    const next: Catalog = {
      schemaVersion: 1,
      importedAt: "t",
      bottles: [poured],
      graveyard: [finished],
      recentlyPoured: [
        { bottleId: finished.id, at: "2026-11-03T22:00:00.000Z", killShot: true },
        { bottleId: poured.id, at: "2026-11-02T21:30:00.000Z", killShot: false },
      ],
      wheel: [],
    };
    expect((await call("PUT", "/api/catalog", next)).status).toBe(204);
    expect(await getCatalog()).toEqual(stampedCatalog(next));
  });

  it("clears Recently poured when the replacing catalog has none", async () => {
    const b = bottle();
    await call("PUT", "/api/catalog", {
      schemaVersion: 1,
      importedAt: "t",
      bottles: [b],
      graveyard: [],
      recentlyPoured: [{ bottleId: b.id, at: "2026-11-02T21:30:00.000Z", killShot: false }],
    });
    await call("PUT", "/api/catalog", { schemaVersion: 1, importedAt: "t", bottles: [b], graveyard: [] });
    expect((await getCatalog()).recentlyPoured).toEqual([]);
  });

  it("stores the Flavor Wheel so every device and guest reads it", async () => {
    const wheel = [
      { name: "Peaty", color: "Green", subgroups: [{ name: "Medicinal", descriptors: ["iodine", "TCP"] }] },
    ];
    const next: Catalog = { schemaVersion: 1, importedAt: "t", bottles: [bottle()], graveyard: [], recentlyPoured: [], wheel };
    expect((await call("PUT", "/api/catalog", next)).status).toBe(204);
    expect((await call("GET", "/api/catalog", undefined, null)).status).toBe(200);
    expect(await getCatalog()).toEqual(stampedCatalog(next));
  });

  it("clears the wheel when the replacing catalog has none", async () => {
    const wheel = [{ name: "Peaty", color: "Green", subgroups: [] }];
    await call("PUT", "/api/catalog", { schemaVersion: 1, importedAt: "t", bottles: [bottle()], graveyard: [], wheel });
    await call("PUT", "/api/catalog", { schemaVersion: 1, importedAt: "t", bottles: [bottle()], graveyard: [] });
    expect((await getCatalog()).wheel).toEqual([]);
  });

  it("rejects a wheel that is not Families of Subgroups", async () => {
    const body = { schemaVersion: 1, importedAt: "t", bottles: [bottle()], graveyard: [], wheel: [{ name: "Peaty" }] };
    expect((await call("PUT", "/api/catalog", body)).status).toBe(400);
    expect((await getCatalog()).bottles).toEqual([]);
  });

  it("rejects Recently poured lines that are not lines", async () => {
    const body = { schemaVersion: 1, importedAt: "t", bottles: [bottle()], graveyard: [], recentlyPoured: [{ at: 1 }] };
    expect((await call("PUT", "/api/catalog", body)).status).toBe(400);
    expect((await getCatalog()).bottles).toEqual([]);
  });

  it("rejects a body without bottle lists and leaves the data alone", async () => {
    const kept = bottle();
    await call("PUT", "/api/catalog", { schemaVersion: 1, importedAt: "t", bottles: [kept], graveyard: [] });
    expect((await call("PUT", "/api/catalog", { bottles: "nope" })).status).toBe(400);
    expect((await getCatalog()).bottles).toEqual([stamped(kept)]);
  });
});

describe("PUT /api/bottles/:id", () => {
  it("adds a new bottle, then updates it in place", async () => {
    const b = bottle();
    expect((await call("PUT", `/api/bottles/${b.id}`, b)).status).toBe(204);
    const edited = { ...b, location: "Shelf 2" };
    await call("PUT", `/api/bottles/${b.id}`, edited);
    expect((await getCatalog()).bottles).toEqual([stamped(edited)]);
  });

  it("moves a bottle to the graveyard when it is saved as Killed", async () => {
    const b = bottle();
    await call("PUT", `/api/bottles/${b.id}`, b);
    const killed = { ...b, status: "Killed" as const, dateEmptied: "2026-10-05" };
    await call("PUT", `/api/bottles/${b.id}`, killed);
    const catalog = await getCatalog();
    expect(catalog.bottles).toEqual([]);
    expect(catalog.graveyard).toEqual([stamped(killed)]);
  });

  it("keeps the stored drams when a device with an older copy edits or kills the bottle", async () => {
    const at = "2026-12-01T08:00:00.000Z";
    const older = bottle();
    await call("PUT", `/api/bottles/${older.id}`, older);
    await call("POST", `/api/bottles/${older.id}/drams`, { at });
    const edited = { ...older, location: "Shelf 2" };
    await call("PUT", `/api/bottles/${older.id}`, edited);
    expect((await getCatalog()).bottles).toEqual([stamped({ ...edited, drams: [at] })]);
    const killed = { ...older, status: "Killed" as const };
    await call("PUT", `/api/bottles/${older.id}`, killed);
    expect((await getCatalog()).graveyard).toEqual([stamped({ ...killed, drams: [at] })]);
  });

  it("rejects a body whose id does not match the path", async () => {
    expect((await call("PUT", "/api/bottles/other", bottle())).status).toBe(400);
  });
});

describe("PATCH /api/bottles/:id", () => {
  const AT = "2026-12-01T08:00:00.000Z";
  const patch = (id: string, changes: unknown, pin?: null) => call("PATCH", `/api/bottles/${encodeURIComponent(id)}`, changes, pin);
  let stored: Bottle;
  beforeEach(async () => {
    stored = bottle({ id: "smws/1.1", status: "Closed", notes: "Peaty", drams: [AT], smws: null });
    await call("POST", "/api/bottles", [stored]);
  });

  it.each([
    ["an Edit", { location: "Bar", atApartment: true, age: null, primaryCask: ["Rum"] }],
    ["Mark open", { status: "Open" as const }],
  ])("%s from an older copy changes only its own fields", async (_name, changes) => {
    expect((await patch(stored.id, changes)).status).toBe(204);
    expect((await getCatalog()).bottles).toEqual([stamped({ ...stored, ...changes })]);
  });

  it("Kill moves the bottle to the Graveyard as it is stored, and nothing changes it after that", async () => {
    const kill = { status: "Killed" as const, dateEmptied: "2026-11-30" };
    expect((await patch(stored.id, kill)).status).toBe(204);
    const finished = await getCatalog();
    expect([finished.bottles, finished.graveyard]).toEqual([[], [stamped({ ...stored, ...kill })]]);
    for (const late of [{ ...kill, dateEmptied: "2026-12-01" }, { notes: "" }, { status: "Open" }]) {
      expect((await patch(stored.id, late)).status).toBe(409);
    }
    expect(await getCatalog()).toEqual(finished);
  });

  it("keeps both of two saves made at once, and the last one where they changed the same field", async () => {
    await Promise.all([patch(stored.id, { notes: "Smoky", age: 12 }), patch(stored.id, { notes: "Sweet", location: "Bar" })]);
    expect((await getCatalog()).bottles).toEqual([stamped({ ...stored, notes: "Sweet", age: 12, location: "Bar" })]);
  });

  it("refuses a field the owner can't edit, a bottle it doesn't have, and a missing PIN", async () => {
    for (const body of ["{", [], null, { drams: [] }, { killShot: true }, { id: "x" }, { status: 5 }, { status: "Killed" }, { status: "Killed", dateEmptied: "today" }]) {
      expect((await patch(stored.id, body)).status).toBe(400);
    }
    expect((await patch("missing", { notes: "" })).status).toBe(404);
    expect((await patch(stored.id, { notes: "" }, null)).status).toBe(401);
    expect((await getCatalog()).bottles).toEqual([stamped(stored)]);
  });
});

describe("POST /api/bottles/:id/drams", () => {
  const AT = "2026-12-01T08:59:58.000Z";
  const pour = (id: string, body: unknown = { at: AT }) => call("POST", `/api/bottles/${encodeURIComponent(id)}/drams`, body);

  it("adds the dram to the stored bottle and its line to Recently poured, for every device", async () => {
    const earlier = "2026-11-20T01:00:00.000Z";
    const line = { bottleId: "smws/1.1", at: earlier, killShot: false };
    const poured = bottle({ id: "smws/1.1", drams: [earlier] });
    const other = bottle();
    await call("PUT", "/api/catalog", { schemaVersion: 1, importedAt: "x", bottles: [poured, other], graveyard: [], recentlyPoured: [line] });
    expect((await pour(poured.id)).status).toBe(204);
    const catalog = await getCatalog();
    expect(catalog.bottles).toEqual([stamped({ ...poured, drams: [earlier, AT] }), stamped(other)]);
    expect(catalog.recentlyPoured).toEqual([{ bottleId: poured.id, at: AT, killShot: false }, line]);
  });

  /** Runs `meanwhile` after a dram's reads and before its save, as another device's request could. */
  const overlap = (meanwhile: () => Promise<unknown>, times = 1) => {
    const db = env.DB;
    let left = times;
    env = { ...env, DB: { ...db, batch: async (statements) => {
      if (left-- > 0) await meanwhile();
      return db.batch(statements);
    } } };
  };
  const LATER = "2026-12-01T08:59:59.000Z";

  it("keeps both drams and both lines when two are recorded at once, on one bottle or on two", async () => {
    const [a, b] = [bottle(), bottle()];
    await call("POST", "/api/bottles", [a, b]);
    overlap(() => pour(a.id));
    expect((await pour(a.id, { at: LATER })).status).toBe(204);
    overlap(() => pour(b.id));
    expect((await pour(a.id, { at: LATER })).status).toBe(204);
    const catalog = await getCatalog();
    expect(catalog.bottles.map((stored) => stored.drams)).toEqual([[AT, LATER, LATER], [AT]]);
    expect(catalog.recentlyPoured.map((line) => [line.bottleId, line.at])).toEqual([[a.id, LATER], [b.id, AT], [a.id, LATER], [a.id, AT]]);
  });

  it("refuses the dram and leaves the Graveyard entry whole when the bottle is killed meanwhile", async () => {
    const open = bottle();
    await call("PUT", `/api/bottles/${open.id}`, open);
    const killed = { ...open, status: "Killed" as const, dateEmptied: "2026-12-01" };
    overlap(() => call("PUT", `/api/bottles/${open.id}`, killed));
    expect((await pour(open.id)).status).toBe(409);
    const catalog = await getCatalog();
    expect(catalog.graveyard).toEqual([stamped(killed)]);
    expect(catalog.recentlyPoured).toEqual([]);
  });

  const DAY = "2026-11-30";
  const finish = (id: string, finishedOn: unknown = DAY) => pour(id, { at: AT, finishedOn });

  it("records a kill shot: the dram, its marked line, and the bottle in the Graveyard on the day the device sent", async () => {
    const earlier = "2026-11-20T01:00:00.000Z";
    const line = { bottleId: "smws/1.1", at: earlier, killShot: false };
    const last = bottle({ id: "smws/1.1", drams: [earlier], lastThird: true, location: "Shelf 2" });
    const other = bottle();
    await call("PUT", "/api/catalog", { schemaVersion: 1, importedAt: "x", bottles: [last, other], graveyard: [], recentlyPoured: [line] });
    expect((await finish(last.id)).status).toBe(204);
    const catalog = await getCatalog();
    expect(catalog.bottles).toEqual([stamped(other)]);
    expect(catalog.graveyard).toEqual([
      stamped({ ...last, status: "Killed", drams: [earlier, AT], killShot: true, dateEmptied: DAY }),
    ]);
    expect(catalog.recentlyPoured).toEqual([{ bottleId: last.id, at: AT, killShot: true }, line]);
    expect((await finish(last.id)).status).toBe(409);
    expect(await getCatalog()).toEqual(catalog);
  });

  it("keeps a dram recorded on the bottle while its kill shot is being saved", async () => {
    const open = bottle();
    await call("PUT", `/api/bottles/${open.id}`, open);
    overlap(() => pour(open.id, { at: "2026-12-01T08:00:00.000Z" }));
    expect((await finish(open.id)).status).toBe(204);
    const catalog = await getCatalog();
    expect(catalog.graveyard.map((b) => b.drams)).toEqual([["2026-12-01T08:00:00.000Z", AT]]);
    expect(catalog.recentlyPoured.map((line) => [line.at, line.killShot])).toEqual([[AT, true], ["2026-12-01T08:00:00.000Z", false]]);
  });

  it("saves none of a kill shot when the bottle never stops changing, or when one of its writes fails", async () => {
    const open = bottle();
    await call("PUT", `/api/bottles/${open.id}`, open);
    const before = await getCatalog();
    sqlite.exec("CREATE TRIGGER broken BEFORE INSERT ON meta BEGIN SELECT RAISE(ABORT, 'broken'); END");
    await expect(finish(open.id)).rejects.toThrow("broken");
    expect(await getCatalog()).toEqual(before);
    sqlite.exec("DROP TRIGGER broken");
    let shelf = 0;
    overlap(() => call("PUT", `/api/bottles/${open.id}`, { ...open, location: `Shelf ${++shelf}` }), Infinity);
    expect((await finish(open.id)).status).toBe(503);
    const after = await getCatalog();
    expect(after.bottles).toEqual([stamped({ ...open, location: `Shelf ${shelf}` })]);
    expect([after.graveyard, after.recentlyPoured]).toEqual([[], []]);
  });

  it("refuses an Edit or a Kill from an older copy of a finished bottle, which stays as it was finished", async () => {
    const [shot, killed] = [bottle(), bottle()];
    await call("POST", "/api/bottles", [shot, killed]);
    await finish(shot.id);
    await call("PUT", `/api/bottles/${killed.id}`, { ...killed, status: "Killed", dateEmptied: DAY });
    const before = await getCatalog();
    expect(before.graveyard).toHaveLength(2);
    for (const older of [shot, killed]) {
      expect((await call("PUT", `/api/bottles/${older.id}`, { ...older, location: "Shelf 2" })).status).toBe(409);
      const again = { ...older, status: "Killed", dateEmptied: "2026-12-01" };
      expect((await call("PUT", `/api/bottles/${older.id}`, again)).status).toBe(409);
    }
    expect(await getCatalog()).toEqual(before);
  });

  it("refuses a kill shot whose day isn't a calendar day, and records nothing", async () => {
    const open = bottle();
    await call("PUT", `/api/bottles/${open.id}`, open);
    for (const day of ["", "today", "2026-02-30", "2026-11-30T00:00:00.000Z", 5, null, true]) {
      expect((await finish(open.id, day)).status).toBe(400);
    }
    const catalog = await getCatalog();
    expect([catalog.bottles, catalog.graveyard, catalog.recentlyPoured]).toEqual([[stamped(open)], [], []]);
  });

  it("gives up, recording nothing, when the bottle never stops changing", async () => {
    const busy = bottle();
    await call("PUT", `/api/bottles/${busy.id}`, busy);
    let shelf = 0;
    overlap(() => call("PUT", `/api/bottles/${busy.id}`, { ...busy, location: `Shelf ${++shelf}` }), Infinity);
    expect((await pour(busy.id)).status).toBe(503);
    const catalog = await getCatalog();
    expect(catalog.bottles[0].drams).toEqual([]);
    expect(catalog.recentlyPoured).toEqual([]);
  });

  it("records a first dram on a bottle stored before bottles had drams", async () => {
    const { drams: _none, ...older } = bottle();
    await call("PUT", `/api/bottles/${older.id}`, older);
    expect((await pour(older.id)).status).toBe(204);
    expect((await getCatalog()).bottles[0].drams).toEqual([AT]);
  });

  it("refuses a bottle that isn't Open, one it doesn't have, a bad time, and a missing PIN, and records nothing", async () => {
    const open = bottle();
    const closed = bottle({ status: "Closed" });
    await call("POST", "/api/bottles", [open, closed]);
    expect((await pour(closed.id)).status).toBe(409);
    expect((await pour("missing")).status).toBe(404);
    for (const body of ["{", {}, { at: 5 }, { at: "yesterday" }, { at: "2026-12-01" }]) {
      expect((await pour(open.id, body)).status).toBe(400);
    }
    expect((await call("POST", `/api/bottles/${open.id}/drams`, { at: AT }, null)).status).toBe(401);
    const catalog = await getCatalog();
    expect(catalog.bottles).toEqual([stamped(open), stamped(closed)]);
    expect(catalog.recentlyPoured).toEqual([]);
  });
});

describe("POST /api/bottles/:id/revive", () => {
  const revive = (id: string, pin: string | null = PIN) => call("POST", `/api/bottles/${encodeURIComponent(id)}/revive`, undefined, pin);
  const AT = "2026-11-20T01:00:00.000Z";
  const shot = bottle({ drams: ["2026-11-01T01:00:00.000Z", AT], lastThird: true, status: "Killed", killShot: true, dateEmptied: "2026-11-20" });
  const backup = bottle({ status: "Killed", dateEmptied: "2026-10-05", drams: [] });
  const lines = [
    { bottleId: shot.id, at: AT, killShot: true },
    { bottleId: "someone-else", at: "2026-11-10T01:00:00.000Z", killShot: true },
    { bottleId: shot.id, at: "2026-11-01T01:00:00.000Z", killShot: false },
  ];
  const seed = (live: Bottle[] = []) =>
    call("PUT", "/api/catalog", { schemaVersion: 1, importedAt: "x", bottles: live, graveyard: [shot, backup], recentlyPoured: lines });

  it("returns a kill-shot bottle to the Library as Open with its drams, and its line stays as an ordinary dram", async () => {
    const other = bottle();
    await seed([other]);
    expect((await revive(shot.id)).status).toBe(204);
    const catalog = await getCatalog();
    expect(catalog.bottles).toEqual([stamped(other), stamped({ ...shot, status: "Open", killShot: false, dateEmptied: "" })]);
    expect(catalog.graveyard).toEqual([stamped(backup)]);
    expect(catalog.recentlyPoured).toEqual([{ ...lines[0], killShot: false }, lines[1], lines[2]]);
  });

  it("returns a manually killed backup as Open, and the bottle can be edited again", async () => {
    await seed();
    expect((await revive(backup.id)).status).toBe(204);
    expect((await getCatalog()).bottles).toEqual([stamped({ ...backup, status: "Open", dateEmptied: "" })]);
    expect((await call("PATCH", `/api/bottles/${backup.id}`, { location: "Shelf 2" })).status).toBe(204);
    expect((await getCatalog()).bottles[0]).toMatchObject({ location: "Shelf 2", status: "Open" });
  });

  it("refuses a bottle that is in the Library, one it doesn't have, and a missing PIN, and changes nothing", async () => {
    const live = bottle();
    await seed([live]);
    const before = await getCatalog();
    expect((await revive(live.id)).status).toBe(409);
    expect((await revive("missing")).status).toBe(404);
    expect((await revive(shot.id, null)).status).toBe(401);
    expect(await getCatalog()).toEqual(before);
    expect((await revive(shot.id)).status).toBe(204);
    expect((await revive(shot.id)).status).toBe(409);
  });

  it("revives nothing when one of its writes fails", async () => {
    await seed();
    const before = await getCatalog();
    sqlite.exec("CREATE TRIGGER broken BEFORE INSERT ON meta BEGIN SELECT RAISE(ABORT, 'broken'); END");
    await expect(revive(shot.id)).rejects.toThrow("broken");
    expect(await getCatalog()).toEqual(before);
  });
});

describe("POST /api/bottles", () => {
  it("adds bottles without touching existing ones", async () => {
    const existing = bottle();
    await call("PUT", `/api/bottles/${existing.id}`, existing);
    const added = [bottle(), bottle()];
    expect((await call("POST", "/api/bottles", added)).status).toBe(204);
    expect((await getCatalog()).bottles).toEqual([existing, ...added].map(stamped));
  });

  it("rejects anything that is not a list of bottles", async () => {
    expect((await call("POST", "/api/bottles", [{ id: 1 }])).status).toBe(400);
    expect((await call("POST", "/api/bottles", "not json{")).status).toBe(400);
    expect((await call("POST", "/api/bottles", { bottles: "nope" })).status).toBe(400);
  });

  const peaty = [{ name: "Peaty", color: "Green", subgroups: [{ name: "Medicinal", descriptors: ["iodine"] }] }];
  const fruity = [{ name: "Fruity", color: "Orange", subgroups: [{ name: "Citric", descriptors: ["orange"] }] }];
  const storeWheel = (wheel: unknown) =>
    call("PUT", "/api/catalog", { schemaVersion: 1, importedAt: "t", bottles: [], graveyard: [], wheel });

  it("replaces the Flavor Wheel with the one sent beside the bottles, for every device", async () => {
    await storeWheel(peaty);
    const added = [bottle()];
    expect((await call("POST", "/api/bottles", { bottles: added, wheel: fruity })).status).toBe(204);
    const catalog = await getCatalog();
    expect(catalog.bottles).toEqual(added.map(stamped));
    expect(catalog.wheel).toEqual(fruity);
  });

  it("keeps the Flavor Wheel when none is sent", async () => {
    await storeWheel(peaty);
    await call("POST", "/api/bottles", { bottles: [bottle()] });
    await call("POST", "/api/bottles", [bottle()]);
    expect((await getCatalog()).wheel).toEqual(peaty);
  });

  it("rejects a wheel that is not Families of Subgroups and adds no bottles", async () => {
    await storeWheel(peaty);
    expect((await call("POST", "/api/bottles", { bottles: [bottle()], wheel: [{ name: "Fruity" }] })).status).toBe(400);
    const catalog = await getCatalog();
    expect(catalog.bottles).toEqual([]);
    expect(catalog.wheel).toEqual(peaty);
  });
});

describe("updatedAt", () => {
  const T1 = "2026-12-01T10:00:00.000Z";
  const T2 = "2026-12-02T11:30:00.000Z";
  const clock = (time: string) => vi.setSystemTime(new Date(time));
  const everyBottle = async () => {
    const { bottles, graveyard } = await getCatalog();
    return [...bottles, ...graveyard];
  };

  it("stamps a bottle saved live and a bottle saved to the Graveyard", async () => {
    const live = bottle();
    const killed = bottle({ status: "Killed" });
    clock(T1);
    await call("PUT", `/api/bottles/${live.id}`, live);
    await call("PUT", `/api/bottles/${killed.id}`, killed);
    const catalog = await getCatalog();
    expect(catalog.bottles.map((b) => b.updatedAt)).toEqual([T1]);
    expect(catalog.graveyard.map((b) => b.updatedAt)).toEqual([T1]);
  });

  it("restamps a bottle each time it is saved and ignores a time the client sends", async () => {
    const b = bottle();
    clock(T1);
    await call("PUT", `/api/bottles/${b.id}`, b);
    clock(T2);
    await call("PUT", `/api/bottles/${b.id}`, { ...b, updatedAt: "1999-01-01T00:00:00.000Z" });
    expect((await everyBottle()).map((x) => x.updatedAt)).toEqual([T2]);
  });

  it("gives every bottle a merge-import adds the request's time and leaves the others' times alone", async () => {
    const existing = bottle();
    clock(T1);
    await call("PUT", `/api/bottles/${existing.id}`, existing);
    clock(T2);
    await call("POST", "/api/bottles", { bottles: [bottle(), bottle({ status: "Killed" })] });
    const catalog = await getCatalog();
    expect(catalog.bottles.map((b) => b.updatedAt)).toEqual([T1, T2]);
    expect(catalog.graveyard.map((b) => b.updatedAt)).toEqual([T2]);
  });

  it("gives every bottle a replace writes the request's time, live and Graveyard", async () => {
    clock(T1);
    await call("PUT", "/api/catalog", { schemaVersion: 1, importedAt: "t", bottles: [bottle()], graveyard: [] });
    clock(T2);
    const next = { schemaVersion: 1, importedAt: "t", bottles: [bottle(), bottle()], graveyard: [bottle({ status: "Killed" })] };
    await call("PUT", "/api/catalog", next);
    expect((await everyBottle()).map((b) => b.updatedAt)).toEqual([T2, T2, T2]);
  });

  it("stamps a replace from a file that already carries times, as any replace does", async () => {
    clock(T2);
    await call("PUT", "/api/catalog", {
      schemaVersion: 1,
      importedAt: "t",
      bottles: [bottle({ updatedAt: T1 })],
      graveyard: [],
    });
    expect((await everyBottle()).map((b) => b.updatedAt)).toEqual([T2]);
  });

  it("serves a stored bottle as it was stored, with no time for one stored before stamping", async () => {
    sqlite.exec(`INSERT INTO bottles (id, bottle_key, status, data, updated_at)
      VALUES ('old', 'k', 'Open', '{"id":"old",  "bottleKey":"k","status":"Open"}', 'x')`);
    const text = await (await call("GET", "/api/catalog")).text();
    expect(text).toContain('{"id":"old",  "bottleKey":"k","status":"Open"}');
    expect((await everyBottle()).map((b) => b.updatedAt)).toEqual([undefined]);
  });
});

it("returns 404 for unknown API routes", async () => {
  expect((await call("GET", "/api/nope")).status).toBe(404);
  expect((await call("DELETE", "/api/catalog")).status).toBe(404);
});

describe("owner PIN", () => {
  it("checks the PIN without writing", async () => {
    expect((await call("POST", "/api/owner")).status).toBe(204);
    expect((await call("POST", "/api/owner", undefined, null)).status).toBe(401);
    expect((await call("POST", "/api/owner", undefined, "wrong")).status).toBe(401);
    expect(await getCatalog()).toEqual({ schemaVersion: 1, importedAt: "", bottles: [], graveyard: [], recentlyPoured: [], wheel: [] });
  });

  it("rejects owner writes that omit or miss the PIN and leaves the catalog unchanged", async () => {
    const kept = bottle();
    await call("PUT", `/api/bottles/${kept.id}`, kept);
    const edited = { ...kept, location: "nope" };
    expect((await call("PUT", `/api/bottles/${kept.id}`, edited, null)).status).toBe(401);
    expect((await call("PUT", `/api/bottles/${kept.id}`, edited, "wrong")).status).toBe(401);
    expect((await call("POST", "/api/bottles", [bottle()], null)).status).toBe(401);
    expect(
      (await call("PUT", "/api/catalog", { schemaVersion: 1, importedAt: "x", bottles: [], graveyard: [] }, null))
        .status,
    ).toBe(401);
    expect((await getCatalog()).bottles).toEqual([stamped(kept)]);
  });

  it("rejects owner requests when the server has no PIN configured", async () => {
    env = { ...env, OWNER_PIN: undefined };
    expect((await call("POST", "/api/owner")).status).toBe(401);
    expect((await call("POST", "/api/bottles", [bottle()])).status).toBe(401);
  });

  it("still serves the catalog to guests who send no PIN", async () => {
    expect((await call("GET", "/api/catalog", undefined, null)).status).toBe(200);
  });
});
