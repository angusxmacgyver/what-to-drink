import {
  RECENTLY_POURED_LIMIT,
  isRecentPour,
  isWheelFamily,
  type Bottle,
  type Catalog,
  type WheelFamily,
} from "../types";
import { localDay } from "./localDay";
import { stamp } from "./rows";

const STORAGE_KEY = "what-to-drink-catalog";
const OWNER_KEY = "what-to-drink-owner";
const PIN_KEY = "what-to-drink-owner-pin";
const THEME_KEY = "what-to-drink-theme";
const LIBRARY_LAYOUT_KEY = "what-to-drink-library-layout";

function stringList(value: unknown): string[] {
  return Array.isArray(value) ? value.filter((item): item is string => typeof item === "string") : [];
}

export type Theme = "dark" | "light";
export type LibraryLayout = "list" | "grid";

export function loadLibraryLayout(): LibraryLayout {
  return localStorage.getItem(LIBRARY_LAYOUT_KEY) === "grid" ? "grid" : "list";
}

export function saveLibraryLayout(layout: LibraryLayout): void {
  localStorage.setItem(LIBRARY_LAYOUT_KEY, layout);
}

export function loadTheme(): Theme {
  const stored = localStorage.getItem(THEME_KEY);
  if (stored === "light" || stored === "dark") return stored;
  return typeof window !== "undefined" && window.matchMedia?.("(prefers-color-scheme: light)").matches
    ? "light"
    : "dark";
}

export function saveTheme(theme: Theme): void {
  localStorage.setItem(THEME_KEY, theme);
}

/** A bottle as an older catalog saved it, with fields the app no longer reads. */
type OlderBottle = Bottle & { flavorFamilies?: unknown; subCharacteristics?: unknown };

const readBottle = ({ flavorFamilies: _f, subCharacteristics: _s, updatedAt, ...bottle }: OlderBottle): Bottle => ({
  ...bottle,
  ...(typeof updatedAt === "string" ? { updatedAt } : {}),
  wheelFamilies: stringList(bottle.wheelFamilies),
  wheelSubgroups: stringList(bottle.wheelSubgroups),
  wheelDescriptors: stringList(bottle.wheelDescriptors),
  primaryCask: stringList(bottle.primaryCask),
  secondaryCask: stringList(bottle.secondaryCask),
  drams: stringList(bottle.drams),
  lastThird: bottle.lastThird === true,
  killShot: bottle.killShot === true,
});

/**
 * A catalog from D1, this device, the bundled file, or a downloaded bottles.json. Facts a catalog
 * saved before them omits read as none: no Families, Subgroups, or Descriptors on a bottle, no casks, no drams, no last third,
 * no kill shots, no known time a bottle was last changed, nothing Recently poured, no Flavor Wheel.
 */
export function readCatalog(raw: unknown): Catalog {
  const catalog = raw as Catalog;
  const recentlyPoured = Array.isArray(catalog.recentlyPoured) ? catalog.recentlyPoured.filter(isRecentPour) : [];
  return {
    ...catalog,
    bottles: (catalog.bottles ?? []).map(readBottle),
    graveyard: (catalog.graveyard ?? []).map(readBottle),
    recentlyPoured: recentlyPoured.slice(0, RECENTLY_POURED_LIMIT),
    wheel: Array.isArray(catalog.wheel) ? catalog.wheel.filter(isWheelFamily) : [],
  };
}

export function catalogDocument(catalog: Catalog): string {
  return `${JSON.stringify(catalog, null, 2)}\n`;
}

export function catalogFromDocument(text: string): Catalog {
  const raw = JSON.parse(text) as Partial<Catalog> | null;
  if (!raw || !Array.isArray(raw.bottles) || !Array.isArray(raw.graveyard)) {
    throw new Error("expected a catalog with bottles and graveyard lists");
  }
  return readCatalog(raw);
}

/** Whether a replace from this document keeps the dram history, instead of reading it as none. */
export function carriesDramHistory(text: string): boolean {
  try {
    const raw = JSON.parse(text) as Partial<Catalog> | null;
    return (
      Array.isArray(raw?.recentlyPoured) &&
      Array.isArray(raw.bottles) &&
      raw.bottles.every((b) => Array.isArray(b?.drams) && typeof b.lastThird === "boolean") &&
      Array.isArray(raw.graveyard) &&
      raw.graveyard.every((b) => typeof b?.killShot === "boolean")
    );
  } catch {
    return false;
  }
}

export function loadStoredCatalog(): Catalog | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    return readCatalog(JSON.parse(raw));
  } catch {
    return null;
  }
}

export function saveCatalog(catalog: Catalog): void {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(catalog));
}

export function downloadCatalog(catalog: Catalog): void {
  const blob = new Blob([catalogDocument(catalog)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = "bottles.json";
  a.click();
  URL.revokeObjectURL(url);
}

export function isOwner(): boolean {
  return Boolean(sessionStorage.getItem(PIN_KEY));
}

export function setOwner(on: boolean): void {
  localStorage.removeItem(OWNER_KEY);
  if (!on) sessionStorage.removeItem(PIN_KEY);
}

export async function unlockOwner(pin: string): Promise<boolean> {
  try {
    const res = await fetch("/api/owner", { method: "POST", headers: { "X-Owner-Pin": pin } });
    if (!res.ok) return false;
    sessionStorage.setItem(PIN_KEY, pin);
    localStorage.removeItem(OWNER_KEY);
    return true;
  } catch {
    return false;
  }
}

/** Leaves this device's copy alone: the caller knows whether a change was made here while it loaded. */
export async function fetchRemoteCatalog(): Promise<Catalog | null> {
  try {
    const res = await fetch("/api/catalog");
    if (!res.ok) return null;
    const catalog = readCatalog(await res.json());
    if (!catalog.bottles?.length) return null;
    return catalog;
  } catch {
    return null;
  }
}

/** The HTTP status, or 0 when there was no answer. */
async function sendForStatus(method: string, path: string, body: unknown): Promise<number> {
  const pin = sessionStorage.getItem(PIN_KEY);
  try {
    const res = await fetch(path, {
      method,
      headers: {
        "Content-Type": "application/json",
        ...(pin ? { "X-Owner-Pin": pin } : {}),
      },
      body: JSON.stringify(body),
    });
    return res.status;
  } catch {
    return 0;
  }
}

const accepted = (status: number) => status >= 200 && status < 300;
const send = async (method: string, path: string, body: unknown) => accepted(await sendForStatus(method, path, body));

/** False: not saved. "finished": the shared cellar already has the bottle in the Graveyard, so there is nothing to save. */
export type Saved = boolean | "finished";

/** Sends only what changed, which the server puts on its own copy. A bottle it never received is sent whole. */
export async function saveChanges(bottle: Bottle, changes: Partial<Bottle>): Promise<Saved> {
  const status = await sendForStatus("PATCH", `/api/bottles/${encodeURIComponent(bottle.id)}`, changes);
  if (status === 404) return saveBottle(bottle);
  return status === 409 ? "finished" : accepted(status);
}

/** Adds one bottle. */
export const saveBottle = (bottle: Bottle) => send("PUT", `/api/bottles/${encodeURIComponent(bottle.id)}`, bottle);

/**
 * Sends only the time, and for a kill shot the local day it finished the bottle, which the server can't know.
 * The server adds the dram to its own copy of the bottle.
 */
export const saveDram = (id: string, at: string, finishedOn?: string) =>
  send("POST", `/api/bottles/${encodeURIComponent(id)}/drams`, { at, finishedOn });

/** Returns a Graveyard bottle to The Library as Open on the server, which adds the time itself. The status tells whether it did. */
export const reviveBottle = (id: string) => sendForStatus("POST", `/api/bottles/${encodeURIComponent(id)}/revive`, undefined);

/** Without a wheel, the shared cellar keeps its Flavor Wheel. */
export const addBottles = (bottles: Bottle[], wheel: WheelFamily[] | null = null) =>
  send("POST", "/api/bottles", wheel ? { bottles, wheel } : { bottles });

export const replaceCatalog = (catalog: Catalog) => send("PUT", "/api/catalog", catalog);

export function killBottle(catalog: Catalog, id: string): Catalog {
  const bottle = catalog.bottles.find((b) => b.id === id);
  if (!bottle) return catalog;
  const now = new Date();
  return {
    ...catalog,
    bottles: catalog.bottles.filter((b) => b.id !== id),
    graveyard: [
      ...catalog.graveyard,
      stamp({ ...bottle, status: "Killed", dateEmptied: localDay(now) }, now.toISOString()),
    ],
  };
}

/** A bottle already in the catalog keeps its drams, as on the server: the saved copy may be from before the last one. One in the Graveyard stays there. */
export function upsertBottle(catalog: Catalog, saved: Bottle): Catalog {
  if (catalog.graveyard.some((b) => b.id === saved.id)) return catalog;
  const exists = catalog.bottles.find((b) => b.id === saved.id);
  const bottle = stamp({ ...saved, drams: exists?.drams ?? saved.drams }, new Date().toISOString());
  return {
    ...catalog,
    bottles: exists
      ? catalog.bottles.map((b) => (b.id === bottle.id ? bottle : b))
      : [...catalog.bottles, bottle],
  };
}
