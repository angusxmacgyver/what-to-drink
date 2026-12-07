import type { WheelFamily } from "../types";
import { placeTerm, type WheelLevel } from "./wheel";

const SMWS_THEME_CLASSES: Record<string, string> = {
  "Young & Spritely": "smws-theme-young-spritely",
  "Sweet, Fruity & Mellow": "smws-theme-sweet-fruity-mellow",
  "Spicy & Sweet": "smws-theme-spicy-sweet",
  "Spicy & Dry": "smws-theme-spicy-dry",
  "Deep, Rich & Dried Fruits": "smws-theme-deep-rich-dried-fruits",
  "Old & Dignified": "smws-theme-old-dignified",
  "Light & Delicate": "smws-theme-light-delicate",
  "Juicy, Oak & Vanilla": "smws-theme-juicy-oak-vanilla",
  "Oily & Coastal": "smws-theme-oily-coastal",
  "Lightly Peated": "smws-theme-lightly-peated",
  Peated: "smws-theme-peated",
  "Heavily Peated": "smws-theme-heavily-peated",
  "Fragrant & Floral": "smws-theme-fragrant-floral",
  "Toasted Oak & Vanilla": "smws-theme-toasted-oak-vanilla",
  "Sweet & Zesty": "smws-theme-sweet-zesty",
  "Dried Fruits & Spices": "smws-theme-dried-fruits-spices",
  "Ripe Fruits & Honey": "smws-theme-ripe-fruits-honey",
  "Coastal & Maritime": "smws-theme-coastal-maritime",
  "Bold & Peaty": "smws-theme-bold-peaty",
  "Smoky & Fruity": "smws-theme-smoky-fruity",
};

const WHEEL_COLORS = new Set(["yellow", "orange", "violet", "green", "blue", "grey", "brown", "red"]);

export function wheelTermClass(wheel: WheelFamily[], level: WheelLevel, term: string): string {
  return wheelColorClass(placeTerm(wheel, level, term).color);
}

export function wheelColorClass(colorName: string): string {
  const name = colorName.trim().toLowerCase();
  return WHEEL_COLORS.has(name) ? `wheel-${name}` : "wheel-neutral";
}

export function isWheelColor(colorName: string): boolean {
  return wheelColorClass(colorName) !== "wheel-neutral";
}

const SMWS_THEME_ORDER = [
  "Young & Spritely",
  "Sweet, Fruity & Mellow",
  "Spicy & Sweet",
  "Ripe Fruits & Honey",
  "Fragrant & Floral",
  "Spicy & Dry",
  "Toasted Oak & Vanilla",
  "Deep, Rich & Dried Fruits",
  "Sweet & Zesty",
  "Dried Fruits & Spices",
  "Old & Dignified",
  "Light & Delicate",
  "Juicy, Oak & Vanilla",
  "Oily & Coastal",
  "Coastal & Maritime",
  "Smoky & Fruity",
  "Lightly Peated",
  "Peated",
  "Bold & Peaty",
  "Heavily Peated",
];

function byKnownOrder(order: readonly string[]): (a: string, b: string) => number {
  const index = new Map(order.map((name, position) => [name, position]));
  return (a, b) =>
    (index.get(a) ?? Number.POSITIVE_INFINITY) - (index.get(b) ?? Number.POSITIVE_INFINITY) || a.localeCompare(b);
}

export const compareSmwsThemes = byKnownOrder(SMWS_THEME_ORDER);

export function splitBalancedRow<T>(items: T[], minSecond: number): [T[], T[]] {
  if (minSecond < 1 || items.length < minSecond * 2) return [items, []];
  return [items.slice(0, -minSecond), items.slice(-minSecond)];
}

export function smwsThemeClass(theme: string): string {
  return SMWS_THEME_CLASSES[theme] ?? "smws-theme-other";
}
