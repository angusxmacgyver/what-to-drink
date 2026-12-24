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

it("reads a container's own rules only when it is given the container's width", () => {
  const card = document.createElement("div");
  card.className = "card-wheel";
  card.innerHTML = '<svg class="wheel-picture"></svg>';
  const across = (container?: number) => applied(card.firstElementChild!, "width", 1280, "", container);
  expect([across(), across(1000), across(100)]).toEqual(["76px", "76px", "56px"]);
});
