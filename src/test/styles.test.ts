import { readdirSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { appStyles } from "./styles";

const everyCssFile = readdirSync("src", { recursive: true, encoding: "utf8" })
  .filter((file) => file.endsWith(".css"))
  .map((file) => readFileSync(`src/${file}`, "utf8"));

describe("the stylesheet tests read", () => {
  it("holds every rule in the app's CSS files, once", () => {
    const styles = appStyles();
    expect(styles).not.toContain("@import");
    for (const css of everyCssFile) {
      const rules = css.replace(/@import[^;]+;/g, "").trim();
      expect(styles.split(rules)).toHaveLength(2);
    }
  });

  it("keeps the order the app applies, from the page to the owner screens", () => {
    const styles = appStyles();
    const areas = [":root,", ".row-main {", ".library-card {", ".flavor-cluster {", ".bottle-fields {", ".drawer {", ".row-main.grave {", ".donut {", ".confirm-dialog {"];
    const places = areas.map((selector) => styles.indexOf(selector));
    expect(places).not.toContain(-1);
    expect(places).toEqual([...places].sort((a, b) => a - b));
  });
});
