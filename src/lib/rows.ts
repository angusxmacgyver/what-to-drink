import type { Bottle, Catalog } from "../types";

export type BottleRow = {
  id: string;
  bottle_key: string;
  status: string;
  data: string;
  updated_at: string;
};

/** The bottle as stored: its last-changed time is the time of the write that stores it. */
export const stamp = (bottle: Bottle, updatedAt: string): Bottle => ({ ...bottle, updatedAt });

export function toRow(bottle: Bottle, updatedAt: string): BottleRow {
  return {
    id: bottle.id,
    bottle_key: bottle.bottleKey,
    status: bottle.status,
    data: JSON.stringify(stamp(bottle, updatedAt)),
    updated_at: updatedAt,
  };
}

// Joins the stored JSON as strings so the Worker never parses bottles on a read.
export function catalogJson(
  rows: Pick<BottleRow, "status" | "data">[],
  importedAt: string,
  recentlyPoured = "[]",
  wheel = "[]",
): string {
  const bottles: string[] = [];
  const graveyard: string[] = [];
  for (const row of rows) (row.status === "Killed" ? graveyard : bottles).push(row.data);
  return `{"schemaVersion":1,"importedAt":${JSON.stringify(importedAt)},"bottles":[${bottles.join(",")}],"graveyard":[${graveyard.join(",")}],"recentlyPoured":${recentlyPoured},"wheel":${wheel}}`;
}

export function chunk<T>(items: T[], size: number): T[][] {
  const groups: T[][] = [];
  for (let i = 0; i < items.length; i += size) groups.push(items.slice(i, i + size));
  return groups;
}

const quote = (value: string) => `'${value.replaceAll("'", "''")}'`;

// Literal SQL for `wrangler d1 execute --file`, which takes no bound parameters.
export function seedSql(catalog: Catalog, updatedAt: string): string {
  const lines = ["DELETE FROM bottles;", "DELETE FROM meta;"];
  for (const bottle of [...catalog.bottles, ...catalog.graveyard]) {
    const row = toRow(bottle, updatedAt);
    const values = [row.id, row.bottle_key, row.status, row.data, row.updated_at].map(quote).join(", ");
    lines.push(`INSERT INTO bottles (id, bottle_key, status, data, updated_at) VALUES (${values});`);
  }
  lines.push(`INSERT INTO meta (key, value) VALUES ('importedAt', ${quote(catalog.importedAt)});`);
  lines.push(
    `INSERT INTO meta (key, value) VALUES ('recentlyPoured', ${quote(JSON.stringify(catalog.recentlyPoured ?? []))});`,
  );
  lines.push(`INSERT INTO meta (key, value) VALUES ('wheel', ${quote(JSON.stringify(catalog.wheel ?? []))});`);
  return `${lines.join("\n")}\n`;
}
