import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { appStyles } from "./styles";

const html = readFileSync("index.html", "utf8");
const styles = appStyles().replace(/\/\*[\s\S]*?\*\//g, "");

/** The color names the app had before the reskin. */
const OLD_NAMES = [
  "--bg",
  "--bg-2",
  "--card-bg",
  "--chip",
  "--notice-bg",
  "--hist-knob",
  "--ink",
  "--muted",
  "--line",
  "--line-strong",
  "--gold",
  "--amber",
  "--on-gold",
  "--danger",
  "--danger-ink",
  "--stock-bg",
  "--stock-ink",
];

describe("the look before the reskin", () => {
  it.each(OLD_NAMES)("has no color named %s", (name) => {
    expect(styles.match(new RegExp(`(?<![\\w-])${name}\\s*:`, "g"))).toBeNull();
    expect(styles.match(new RegExp(`var\\(\\s*${name}\\s*[,)]`, "g"))).toBeNull();
  });

  it.each([".result", ".walk", ".split"])("has no rules for %s, which nothing uses", (selector) => {
    expect(styles.match(new RegExp(`(?<![\\w-])\\${selector}(?![\\w-])`, "g"))).toBeNull();
  });

  it.each(["Fraunces", "Source Sans"])("has no %s, in the styles or the page", (family) => {
    expect(styles).not.toMatch(new RegExp(family, "i"));
    expect(html).not.toMatch(new RegExp(family, "i"));
  });
});
