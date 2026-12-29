import { isRecentPour, isWheelFamily, type Bottle, type RecentPour, type WheelFamily } from "../src/types";
import { revive, takeDram } from "../src/lib/cellar";
import { catalogJson, chunk, stamp, toRow, type BottleRow } from "../src/lib/rows";

type Statement = {
  bind(...values: unknown[]): Statement;
  all<T>(): Promise<{ results: T[] }>;
  first<T>(): Promise<T | null>;
  run(): Promise<{ meta: { changes: number } }>;
};

export type Db = {
  prepare(sql: string): Statement;
  batch(statements: Statement[]): Promise<{ meta: { changes: number } }[]>;
};

type Env = { DB: Db; OWNER_PIN?: string };

// PUT carries the whole bottle, but only Pour This Dram or a full replace changes its drams. The stored
// list stays, so a device with an older copy can't erase one. A bottle in the Graveyard is left as it was finished.
const UPSERT = `INSERT INTO bottles (id, bottle_key, status, data, updated_at) VALUES (?, ?, ?, ?, ?)
  ON CONFLICT (id) DO UPDATE SET bottle_key = excluded.bottle_key, status = excluded.status,
  data = CASE WHEN json_type(bottles.data, '$.drams') = 'array'
    THEN json_set(excluded.data, '$.drams', json(json_extract(bottles.data, '$.drams')))
    ELSE excluded.data END,
  updated_at = excluded.updated_at
  WHERE bottles.status <> 'Killed'`;

// One bound JSON array per statement: D1 allows 100 bound parameters per statement and
// 50 queries per request on the free plan. 500 bottles is about 0.6 MB, under the 2 MB value cap.
const INSERT_MANY = `INSERT INTO bottles (id, bottle_key, status, data, updated_at)
  SELECT json_extract(value, '$.id'), json_extract(value, '$.bottleKey'), json_extract(value, '$.status'), value, ?
  FROM json_each(?)`;
const INSERT_CHUNK = 500;

const SET_META = `INSERT INTO meta (key, value) VALUES (?, ?)
  ON CONFLICT (key) DO UPDATE SET value = excluded.value`;

const respond = (body: string | null, status: number) =>
  new Response(body, { status, headers: body === null ? {} : { "Content-Type": "application/json" } });
const fail = (status: number, error: string) => respond(JSON.stringify({ error }), status);

// Fail closed: a missing secret rejects every owner request, including a blank PIN.
const ownerAuthed = (request: Request, env: Env) => {
  const expected = env.OWNER_PIN;
  return Boolean(expected) && request.headers.get("X-Owner-Pin") === expected;
};

const isBottle = (value: unknown): value is Bottle => {
  const b = value as Bottle | null;
  return typeof b === "object" && b !== null && [b.id, b.bottleKey, b.status].every((v) => typeof v === "string");
};
const isBottleList = (value: unknown): value is Bottle[] => Array.isArray(value) && value.every(isBottle);
const isWheel = (value: unknown): value is WheelFamily[] => Array.isArray(value) && value.every(isWheelFamily);
const BAD_WHEEL = "expected a Flavor Wheel of Families, each with a color and Subgroups of Descriptors";
const setWheel = (db: Db, wheel: WheelFamily[]) => db.prepare(SET_META).bind("wheel", JSON.stringify(wheel));

async function readBody(request: Request): Promise<unknown> {
  try {
    return await request.json();
  } catch {
    return undefined;
  }
}

const insertMany = (db: Db, bottles: Bottle[], now: string) =>
  chunk(bottles, INSERT_CHUNK).map((group) =>
    db.prepare(INSERT_MANY).bind(now, JSON.stringify(group.map((b) => stamp(b, now)))),
  );

async function getCatalog(db: Db): Promise<Response> {
  const { results } = await db
    .prepare("SELECT status, data FROM bottles ORDER BY rowid")
    .all<Pick<BottleRow, "status" | "data">>();
  const { results: meta } = await db.prepare("SELECT key, value FROM meta").all<{ key: string; value: string }>();
  const value = (key: string) => meta.find((row) => row.key === key)?.value;
  return respond(catalogJson(results, value("importedAt") ?? "", value("recentlyPoured"), value("wheel")), 200);
}

async function replaceCatalog(db: Db, request: Request): Promise<Response> {
  const body = (await readBody(request)) as
    | { importedAt?: unknown; bottles?: unknown; graveyard?: unknown; recentlyPoured?: unknown; wheel?: unknown }
    | undefined;
  if (!body || typeof body.importedAt !== "string" || !isBottleList(body.bottles) || !isBottleList(body.graveyard)) {
    return fail(400, "expected a catalog with bottles and graveyard lists");
  }
  const recentlyPoured = body.recentlyPoured ?? [];
  if (!Array.isArray(recentlyPoured) || !recentlyPoured.every(isRecentPour)) {
    return fail(400, "expected Recently poured lines with a bottle id, a time, and a kill-shot fact");
  }
  const wheel = body.wheel ?? [];
  if (!isWheel(wheel)) return fail(400, BAD_WHEEL);
  const now = new Date().toISOString();
  await db.batch([
    db.prepare("DELETE FROM bottles"),
    ...insertMany(db, [...body.bottles, ...body.graveyard], now),
    db.prepare(SET_META).bind("importedAt", body.importedAt),
    db.prepare(SET_META).bind("recentlyPoured", JSON.stringify(recentlyPoured)),
    setWheel(db, wheel),
  ]);
  return respond(null, 204);
}

// A bare list is the body from before the merge carried the Flavor Wheel.
async function addBottles(db: Db, request: Request): Promise<Response> {
  const raw = await readBody(request);
  const body = (Array.isArray(raw) ? { bottles: raw } : raw) as { bottles?: unknown; wheel?: unknown } | undefined;
  if (!body || !isBottleList(body.bottles)) return fail(400, "expected a list of bottles");
  const { wheel } = body;
  if (wheel !== undefined && !isWheel(wheel)) return fail(400, BAD_WHEEL);
  await db.batch([
    ...insertMany(db, body.bottles, new Date().toISOString()),
    ...(wheel === undefined ? [] : [setWheel(db, wheel)]),
  ]);
  return respond(null, 204);
}

async function saveBottle(db: Db, request: Request, id: string): Promise<Response> {
  const body = await readBody(request);
  if (!isBottle(body) || body.id !== id) return fail(400, "expected a bottle whose id matches the path");
  const row = toRow(body, new Date().toISOString());
  const saved = await db.prepare(UPSERT).bind(row.id, row.bottle_key, row.status, row.data, row.updated_at).run();
  if (saved.meta.changes === 0) return fail(409, "the bottle is in the Graveyard");
  return respond(null, 204);
}

/** What PATCH can change on a stored bottle. A new field in the owner form must be added here. */
const EDITABLE: ReadonlySet<string> = new Set<keyof Bottle>([
  "bottleKey", "distillery", "bottling", "age", "abv", "status", "notes", "tastingNotes", "location", "atApartment", "region",
  "country", "theme", "wheelFamilies", "wheelSubgroups", "wheelDescriptors", "primaryCask", "secondaryCask", "dateEmptied",
]);
const isStatusChange = ({ status, dateEmptied }: Partial<Bottle>) =>
  status === "Killed" ? isDay(dateEmptied) : status === undefined || status === "Open" || status === "Closed";
const isChanges = (value: unknown): value is Partial<Bottle> =>
  typeof value === "object" && value !== null && !Array.isArray(value) && Object.keys(value).every((field) => EDITABLE.has(field)) &&
  isStatusChange(value);

// Sets the changed fields inside the stored bottle in one statement, so a save made at the same moment is never lost (ADR 0005).
async function changeBottle(db: Db, request: Request, id: string): Promise<Response> {
  const changes = await readBody(request);
  if (!isChanges(changes)) return fail(400, "expected only details the owner can change");
  const now = new Date().toISOString();
  const fields = Object.entries({ ...changes, updatedAt: now });
  const sql = `UPDATE bottles SET data = json_set(data${", ?, json(?)".repeat(fields.length)}),
    status = coalesce(?, status), bottle_key = coalesce(?, bottle_key), updated_at = ? WHERE id = ? AND status <> 'Killed'`;
  const values = fields.flatMap(([field, value]) => [`$.${field}`, JSON.stringify(value)]);
  const saved = await db.prepare(sql).bind(...values, changes.status ?? null, changes.bottleKey ?? null, now, id).run();
  if (saved.meta.changes > 0) return respond(null, 204);
  const stored = await db.prepare("SELECT id FROM bottles WHERE id = ?").bind(id).first();
  return stored ? fail(409, "the bottle is in the Graveyard") : fail(404, "no such bottle");
}

const isUtcTime = (value: unknown): value is string =>
  typeof value === "string" && !Number.isNaN(Date.parse(value)) && new Date(value).toISOString() === value;
const isDay = (value: unknown): value is string => typeof value === "string" && isUtcTime(`${value}T00:00:00.000Z`);

// Both save only if neither the bottle nor Recently poured has changed since they were read, so a
// Kill, an edit or another dram in between is never overwritten.
const LINES = "(SELECT value FROM meta WHERE key = 'recentlyPoured')";
const SAVE_DRAM = `UPDATE bottles SET status = ?, data = ?, updated_at = ? WHERE id = ? AND data = ? AND ${LINES} IS ?`;
const SAVE_LINES = `INSERT INTO meta (key, value) SELECT 'recentlyPoured', ?
  WHERE ${LINES} IS ? AND EXISTS (SELECT 1 FROM bottles WHERE id = ? AND data = ?)
  ON CONFLICT (key) DO UPDATE SET value = excluded.value`;
const DRAM_TRIES = 5;

type Cellar = { bottles: Bottle[]; graveyard: Bottle[]; recentlyPoured: RecentPour[] };

// Reads the stored bottle, so a device with an older copy changes the bottle as it is here. `step` is a
// cellar transition of that bottle and Recently poured alone, and null refuses it. Both are saved in one write.
async function changeCellar(
  db: Db,
  id: string,
  step: (cellar: Cellar) => Cellar | null,
  say: { refused: string; busy: string },
): Promise<Response> {
  for (let tries = 0; tries < DRAM_TRIES; tries += 1) {
    const stored = await db.prepare("SELECT data FROM bottles WHERE id = ?").bind(id).first<{ data: string }>();
    if (!stored) return fail(404, "no such bottle");
    const lines = (await db.prepare(`SELECT ${LINES} AS value`).first<{ value: string | null }>())?.value ?? null;
    // A bottle stored before bottles had drams has none.
    const bottle: Bottle = { drams: [], ...JSON.parse(stored.data) };
    const alone = bottle.status === "Killed" ? { bottles: [], graveyard: [bottle] } : { bottles: [bottle], graveyard: [] };
    const next = step({ ...alone, recentlyPoured: JSON.parse(lines ?? "[]") });
    if (!next) return fail(409, say.refused);
    const row = toRow([...next.bottles, ...next.graveyard][0], new Date().toISOString());
    const [saved] = await db.batch([
      db.prepare(SAVE_DRAM).bind(row.status, row.data, row.updated_at, id, stored.data, lines),
      db.prepare(SAVE_LINES).bind(JSON.stringify(next.recentlyPoured), lines, id, row.data),
    ]);
    if (saved.meta.changes > 0) return respond(null, 204);
  }
  return fail(503, say.busy);
}

// A day finished makes the dram the kill shot, saved in the same write.
async function recordDram(db: Db, request: Request, id: string): Promise<Response> {
  const body = (await readBody(request)) as { at?: unknown; finishedOn?: unknown } | undefined;
  if (!isUtcTime(body?.at)) return fail(400, "expected the UTC time the dram was poured");
  const { at, finishedOn } = body;
  if (finishedOn !== undefined && !isDay(finishedOn)) return fail(400, "expected the day the kill shot finished the bottle");
  return changeCellar(db, id, (cellar) => takeDram(cellar, id, at, finishedOn), {
    refused: "only an Open bottle can be poured",
    busy: "the bottle kept changing, so the dram was not recorded",
  });
}

// Returns the bottle to Open and unmarks its kill-shot line in one write, or does neither.
const reviveBottle = (db: Db, id: string) =>
  changeCellar(db, id, (cellar) => revive(cellar, id, new Date().toISOString()), {
    refused: "only a bottle in the Graveyard can be revived",
    busy: "the bottle kept changing, so it was not revived",
  });

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const { pathname } = new URL(request.url);
    const { method } = request;
    if (pathname === "/api/catalog" && method === "GET") return getCatalog(env.DB);

    const match = pathname.match(/^\/api\/bottles\/([^/]+)$/);
    const dramsMatch = pathname.match(/^\/api\/bottles\/([^/]+)\/drams$/);
    const reviveMatch = pathname.match(/^\/api\/bottles\/([^/]+)\/revive$/);
    const ownerRoute =
      (pathname === "/api/owner" && method === "POST") ||
      (pathname === "/api/catalog" && method === "PUT") ||
      (pathname === "/api/bottles" && method === "POST") ||
      Boolean(match && (method === "PUT" || method === "PATCH")) ||
      Boolean((dramsMatch || reviveMatch) && method === "POST");
    if (!ownerRoute) return fail(404, "not found");
    if (!ownerAuthed(request, env)) return fail(401, "owner PIN required");
    if (pathname === "/api/owner") return respond(null, 204);
    if (pathname === "/api/catalog") return replaceCatalog(env.DB, request);
    if (pathname === "/api/bottles") return addBottles(env.DB, request);
    if (dramsMatch) return recordDram(env.DB, request, decodeURIComponent(dramsMatch[1]));
    if (reviveMatch) return reviveBottle(env.DB, decodeURIComponent(reviveMatch[1]));
    if (match && method === "PATCH") return changeBottle(env.DB, request, decodeURIComponent(match[1]));
    if (match) return saveBottle(env.DB, request, decodeURIComponent(match[1]));
    return fail(404, "not found");
  },
};
