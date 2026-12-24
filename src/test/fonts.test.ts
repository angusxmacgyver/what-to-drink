import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { appStyles } from "./styles";

const html = readFileSync("index.html", "utf8");
const styles = appStyles();
const faces = [...styles.matchAll(/@font-face\s*\{([^}]*)\}/g)].map(([, body]) => {
  const read = (name: string) => body.match(new RegExp(`${name}:\\s*([^;]+);`))?.[1].replace(/"/g, "");
  const files = [...body.matchAll(/url\("([^"]+)"\)/g)].map((match) => match[1]);
  return { family: read("font-family"), style: read("font-style"), weight: read("font-weight"), display: read("font-display"), files };
});

describe("fonts", () => {
  it("come from the app: neither the page nor its styles name another site", () => {
    const elsewhere = /(https?:)?\/\/[\w-]+\.[\w.-]+/g;
    expect(html.match(elsewhere)).toBeNull();
    expect(styles.replace(/\/\*[\s\S]*?\*\//g, "").match(elsewhere)).toBeNull();
  });

  it("are only the families, weights and styles DESIGN.md uses", () => {
    expect(faces.map(({ family, style, weight }) => `${family}, ${weight}, ${style}`)).toEqual([
      "Big Shoulders Stencil, 800, normal",
      "Hanken Grotesk, 400 600, normal",
      "Source Serif 4, 400 600, normal",
      "Source Serif 4, 600, italic",
    ]);
  });

  it("are woff2 files in the repo, each with its license beside it, and never hide text while they load", () => {
    for (const { family, display, files } of faces) {
      expect(display).toBe("swap");
      expect(files).toHaveLength(1);
      const file = join("src/styles", files[0]);
      expect(readFileSync(file).subarray(0, 4).toString()).toBe("wOF2");
      const license = join(file, "..", `${family!.toLowerCase().replace(/ /g, "-")}-OFL.txt`);
      expect(existsSync(license) && readFileSync(license, "utf8")).toContain("SIL Open Font License, Version 1.1");
    }
  });
});
