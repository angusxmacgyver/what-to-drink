import { appStyles } from "./styles";
import { rulesOf, type Rule } from "./contrast";

/**
 * What the real stylesheet gives a rendered element. The test environment doesn't apply the app's
 * styles, so this does: inline style first, then the strongest matching rule, then an SVG attribute,
 * then the parent's value for a property that inherits.
 */
const rulesAt = new Map<number, Rule[]>();
const inherits = (property: string) => property.startsWith("--") || ["color", "fill", "stroke"].includes(property);

function strength(selector: string): number {
  const plain = selector.replace(/:(not|is|has)\(/g, " ");
  const count = (pattern: RegExp) => (plain.match(pattern) ?? []).length;
  return count(/#[\w-]+/g) * 10_000 + count(/\.[\w-]+|\[[^\]]+\]|(?<!:):[\w-]+/g) * 100 + count(/(^|[\s>+~])[a-z][\w-]*/g);
}

function matches(element: Element, selector: string): boolean {
  try {
    return element.matches(selector);
  } catch {
    return false; // a selector this environment cannot read, such as one with a pseudo-element
  }
}

export function applied(element: Element, property: string, width: number): string | undefined {
  if (!rulesAt.has(width)) rulesAt.set(width, rulesOf(appStyles(), width));
  const inline = (element as HTMLElement | SVGElement).style.getPropertyValue(property);
  if (inline) return inline;
  let best: { value: string; strength: number } | undefined;
  for (const rule of rulesAt.get(width)!) {
    const value = rule.declarations.get(property);
    if (value === undefined) continue;
    for (const selector of rule.selectors) {
      if (matches(element, selector) && (!best || strength(selector) >= best.strength)) best = { value, strength: strength(selector) };
    }
  }
  if (best) return best.value;
  const attribute = element.getAttribute(property);
  if (attribute) return attribute;
  return inherits(property) && element.parentElement ? applied(element.parentElement, property, width) : undefined;
}

/** The fills behind an element's text, nearest first, ending in the surface the whole piece was placed on. */
export function behind(element: Element, surface: string, width: number): string[] {
  const fills: string[] = [];
  for (let at: Element | null = element; at; at = at.parentElement) {
    const fill = applied(at, "background", width);
    if (fill && fill !== "none" && at !== document.body && at !== document.documentElement) fills.push(fill);
  }
  return [...fills, surface];
}
