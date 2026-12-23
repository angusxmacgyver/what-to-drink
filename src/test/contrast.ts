import { appStyles } from "./styles";

/**
 * WCAG contrast worked out from the real stylesheet. A color is written as CSS writes it: a hex
 * value, `var(--role)`, or a `color-mix(in srgb, …)` of those, and is resolved in one theme.
 */
export type Theme = "dark" | "light";
export const THEMES: Theme[] = ["dark", "light"];

type Rgba = [red: number, green: number, blue: number, alpha: number];
export type Rule = { selectors: string[]; declarations: Map<string, string> };

/** Splits on a separator, leaving anything inside brackets whole. */
function split(text: string, separator: string): string[] {
  const parts = [""];
  let depth = 0;
  for (const char of text) {
    if (char === "(") depth++;
    if (char === ")") depth--;
    if (char === separator && depth === 0) parts.push("");
    else parts[parts.length - 1] += char;
  }
  return parts.map((part) => part.trim());
}

/** Whether a width query holds. A container query holds only against a container's width. Any other at-rule, such as a motion query, never does. */
function holds(atRule: string, width: number, container?: number): boolean {
  const [, kind, query] = atRule.match(/^@(media|container) ((?:\((?:min|max)-width: \d+px\)(?: and )?)+)$/) ?? [];
  const measured = kind === "container" ? container : width;
  if (!query || measured === undefined) return false;
  return [...query.matchAll(/(min|max)-width: (\d+)px/g)].every(([, end, px]) => (end === "min" ? measured >= Number(px) : measured <= Number(px)));
}

/** Every rule that applies at any width, in order. Given a width, also the rules inside the width queries it meets, and likewise for a container's width. */
export function rulesOf(css: string, width?: number, container?: number): Rule[] {
  const rules: Rule[] = [];
  let depth = 0;
  let from = 0;
  let selector = "";
  const text = css.replace(/\/\*[\s\S]*?\*\//g, "");
  for (let i = 0; i < text.length; i++) {
    if (text[i] === "{" && depth++ === 0) {
      selector = text.slice(from, i).trim();
      from = i + 1;
    } else if (text[i] === "}" && --depth === 0) {
      if (selector.startsWith("@")) {
        if (width !== undefined && holds(selector, width, container)) rules.push(...rulesOf(text.slice(from, i), width, container));
      } else {
        const declarations = split(text.slice(from, i), ";").filter(Boolean).map((line): [string, string] => {
          const colon = line.indexOf(":");
          return [line.slice(0, colon).trim(), line.slice(colon + 1).trim()];
        });
        rules.push({ selectors: split(selector, ",").map((one) => one.replace(/\s+/g, " ")), declarations: new Map(declarations) });
      }
      from = i + 1;
    }
  }
  return rules;
}

const rules = rulesOf(appStyles());

/** What the stylesheet last says for a selector, written exactly as it is there. A border or outline gives its color. */
export function declared(selector: string, property: string): string {
  const value = rules.filter((rule) => rule.selectors.includes(selector)).map((rule) => rule.declarations.get(property)).filter(Boolean).at(-1);
  if (!value) throw new Error(`${selector} has no ${property}`);
  return value.replace(/\s*!important$/, "").replace(/^\S+ (solid|dashed|double) /, "");
}

/** A custom property's own value in a theme, before any var() inside it is followed. */
export function role(theme: Theme, name: string): string {
  const scopes = theme === "dark" ? [":root", '[data-theme="dark"]'] : [":root", '[data-theme="light"]'];
  const value = rules
    .filter((rule) => rule.selectors.some((selector) => scopes.includes(selector)))
    .map((rule) => rule.declarations.get(name))
    .filter(Boolean).at(-1);
  if (!value) throw new Error(`no ${name} in ${theme}`);
  return value;
}

function mix(theme: Theme, body: string, local: Record<string, string>): Rgba {
  const [space, ...stops] = split(body, ",");
  if (space !== "in srgb" || stops.length !== 2) throw new Error(`cannot mix ${body}`);
  const [first, second] = stops.map((stop) => {
    const [, color, share] = stop.match(/^(.*?)(?:\s+([\d.]+)%)?$/)!;
    return { rgba: resolve(theme, color, local), share: share === undefined ? undefined : Number(share) / 100 };
  });
  const p = first.share ?? (second.share === undefined ? 0.5 : 1 - second.share);
  const q = second.share ?? 1 - p;
  if (Math.abs(p + q - 1) > 1e-9) throw new Error(`shares must add up to 100%: ${body}`);
  const alpha = first.rgba[3] * p + second.rgba[3] * q;
  const channel = (i: number) => (alpha ? (first.rgba[i] * first.rgba[3] * p + second.rgba[i] * second.rgba[3] * q) / alpha : 0);
  return [channel(0), channel(1), channel(2), alpha];
}

function resolve(theme: Theme, color: string, local: Record<string, string>): Rgba {
  const value = color.trim();
  if (value === "transparent") return [0, 0, 0, 0];
  const call = value.match(/^(var|color-mix)\(([\s\S]*)\)$/);
  if (call?.[1] === "color-mix") return mix(theme, call[2], local);
  if (call) return resolve(theme, local[call[2]] ?? role(theme, call[2]), local);
  const hex = value.match(/^#([0-9a-f]{3}|[0-9a-f]{6})$/i)?.[1];
  if (!hex) throw new Error(`cannot read the color ${value}`);
  const full = hex.length === 3 ? [...hex].map((digit) => digit + digit).join("") : hex;
  return [0, 2, 4].map((at) => parseInt(full.slice(at, at + 2), 16)).concat(1) as Rgba;
}

const over = (top: Rgba, under: Rgba): Rgba =>
  [0, 1, 2].map((i) => top[i] * top[3] + under[i] * (1 - top[3])).concat(1) as Rgba;

function luminance([red, green, blue]: Rgba): number {
  const [r, g, b] = [red, green, blue].map((channel) => {
    const c = channel / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/**
 * The WCAG ratio of a color against what is behind it. List surfaces from the nearest down: a
 * see-through one shows the next. `local` sets a rule's own properties, such as `--family-color`.
 */
export function contrast(theme: Theme, color: string, surfaces: string[], local: Record<string, string> = {}): number {
  const behind = surfaces.map((surface) => resolve(theme, surface, local)).reduceRight((under, top) => over(top, under));
  if (behind[3] !== 1) throw new Error(`nothing solid behind ${color}`);
  const [light, dark] = [luminance(over(resolve(theme, color, local), behind)), luminance(behind)].sort((a, b) => b - a);
  return (light + 0.05) / (dark + 0.05);
}
