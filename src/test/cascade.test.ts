import { expect, it } from "vitest";
import { applied } from "./cascade";

it("reads a pseudo-element's own rules, apart from its element's", () => {
  const box = document.createElement("input");
  box.type = "checkbox";
  box.checked = true;
  expect(applied(box, "background", 1280)).toBe("var(--selected)");
  expect(applied(box, "background", 1280, "::before")).toBe("var(--on-selected)");
  expect(applied(box, "background", 1280, "::after")).toBeUndefined();
});
