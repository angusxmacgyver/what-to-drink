import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";

const read = (file: string): string =>
  readFileSync(file, "utf8").replace(/@import "(.+?)";/g, (_, path: string) => read(join(dirname(file), path)));

/**
 * The whole stylesheet, in the order the app applies it. Vitest strips CSS imports, so it is read
 * from disk, following the entry's own imports.
 */
export const appStyles = (): string => read("src/styles/index.css");
