import { appStyles } from "./styles";
import { rulesOf, type Rule } from "./contrast";

/**
 * What the real stylesheet gives a rendered element. The test environment doesn't apply the app's
 * styles, so this does: inline style first, then the strongest matching rule, then an SVG attribute,
 * then the parent's value for a property that inherits. Name a pseudo-element, such as `::after`, to ask about that instead.
 * Give the width inside the element's container to apply container queries too.
 */
const rulesAt = new Map<string, Rule[]>();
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

export function applied(element: Element, property: string, width: number, pseudo: "" | "::before" | "::after" = "", container?: number): string | undefined {
  const at = `${width} ${container}`;
  if (!rulesAt.has(at)) rulesAt.set(at, rulesOf(appStyles(), width, container));
  const inline = (element as HTMLElement | SVGElement).style.getPropertyValue(property);
  if (inline && !pseudo) return inline;
  let best: { value: string; strength: number } | undefined;
  for (const rule of rulesAt.get(at)!) {
    const value = rule.declarations.get(property);
    if (value === undefined) continue;
    for (const selector of rule.selectors) {
      if (!selector.endsWith(pseudo)) continue;
      if (matches(element, pseudo ? selector.slice(0, -pseudo.length) : selector) && (!best || strength(selector) >= best.strength)) best = { value, strength: strength(selector) };
    }
  }
  if (best) return best.value;
  if (pseudo) return inherits(property) ? applied(element, property, width, "", container) : undefined;
  const attribute = element.getAttribute(property);
  if (attribute) return attribute;
  return inherits(property) && element.parentElement ? applied(element.parentElement, property, width, "", container) : undefined;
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
