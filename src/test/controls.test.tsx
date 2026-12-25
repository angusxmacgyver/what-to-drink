import { cleanup, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import App from "../App";
import { applied } from "./cascade";
import { appStyles } from "./styles";
import { visitCatalog } from "./visitCatalog";

const stylesheet = appStyles();

/** The whole app with its real stylesheet, the owner unlocked, and no server. */
function openApp() {
  const store = new Map([
    ["what-to-drink-catalog", JSON.stringify(visitCatalog)],
  ]);
  const storage = {
    getItem: (key: string) => store.get(key) ?? null,
    setItem: (key: string, value: string) => store.set(key, value),
    removeItem: (key: string) => store.delete(key),
  };
  vi.stubGlobal("localStorage", storage);
  vi.stubGlobal("sessionStorage", storage);
  vi.stubGlobal("fetch", async (url: string) => new Response("{}", { status: url.includes("/api/owner") ? 200 : 404 }));
  const style = document.createElement("style");
  style.textContent = stylesheet;
  document.head.append(style);
  render(<App />);
  return userEvent.setup();
}

const tall = (el: Element) => Math.max(parseFloat(getComputedStyle(el).minHeight) || 0, parseFloat(getComputedStyle(el).height) || 0);
/** A checkbox is hit through its label; a file picker keeps the browser's own look until #121. */
const target = (el: Element) => (el.matches('[type="checkbox"]') ? el.closest("label")! : el);
/** Rows and cards are content that opens; their tickets size them. */
const controls = () => [...document.querySelectorAll('button, input:not([type="file"]), select, textarea')].filter((el) => !el.closest(".distillery-groups"));
const tooShort = () =>
  controls()
    .map((el) => ({ el, least: el.classList.contains("chip") ? 36 : 44 }))
    .filter(({ el, least }) => tall(target(el)) < least)
    .map(({ el }) => el.outerHTML.slice(0, 120));

describe("the controls every screen shares", () => {
  let user: ReturnType<typeof userEvent.setup>;
  beforeEach(() => {
    user = openApp();
  });
  afterEach(() => {
    cleanup();
    document.head.innerHTML = "";
    vi.unstubAllGlobals();
  });

  const openFilters = async () => {
    await user.click(screen.getByRole("button", { name: /^Filters/ }));
    return within(screen.getByRole("dialog", { name: "Filters" }));
  };
  const weight = (el: Element) => getComputedStyle(el).fontWeight;
  const room = (chip: Element) => getComputedStyle(chip.querySelector(".option-count")!).minWidth;

  it("are full touch targets: 44px, and 36px for chips", async () => {
    expect(tooShort()).toEqual([]);
    const drawer = await openFilters();
    await user.click(drawer.getByRole("button", { name: /^House/ }));
    expect(tooShort()).toEqual([]);
    await user.keyboard("{Escape}");
    await user.click(screen.getByRole("button", { name: "Enter owner PIN" }));
    expect(tooShort()).toEqual([]);
    await user.type(screen.getByLabelText("Owner PIN", { selector: "input" }), "1234");
    await user.click(screen.getByRole("button", { name: "Unlock" }));
    await user.click(await screen.findByRole("button", { name: "Owner tools" }));
    expect(tooShort()).toEqual([]);
    await user.click(screen.getByRole("button", { name: "Bottle Management" }));
    await user.click(screen.getByRole("button", { name: "Add bottle" }));
    expect(tooShort()).toEqual([]);
  });

  it("keep their text weight when the screen changes or a chip is selected", async () => {
    const nav = screen.getByRole("navigation");
    const weights = () => [...nav.children].map(weight);
    const before = weights();
    await user.click(within(nav).getByRole("button", { name: "Analytics" }));
    expect(weights()).toEqual(before);
    await user.click(within(nav).getByRole("button", { name: "The Library" }));
    const drawer = await openFilters();
    const chip = drawer.getByRole("button", { name: /^House/ });
    const off = weight(chip);
    await user.click(chip);
    expect(chip).toHaveAttribute("aria-pressed", "true");
    expect(weight(chip)).toBe(off);
  });

  it("fit the four screens on one row, with smaller names and gaps on a narrower Phone", () => {
    const nav = screen.getByRole("navigation");
    const fit = (width: number) => [applied(nav.children[0], "font-size", width) ?? "the page's size", applied(nav, "gap", width)];
    for (const width of [320, 365]) expect(fit(width)).toEqual(["var(--type-14)", "var(--space-8)"]);
    for (const width of [366, 640]) expect(fit(width)).toEqual(["the page's size", "var(--space-16)"]);
    for (const width of [641, 1280]) expect(fit(width)).toEqual(["the page's size", "var(--space-24)"]);
  });

  it("give every chip room for the highest count it can show, whatever is applied", async () => {
    const drawer = await openFilters();
    const chips = () => screen.getByRole("dialog", { name: "Filters" }).querySelectorAll(".chip[aria-pressed]");
    const rooms = () => [...chips()].map((chip) => [chip.childNodes[0].textContent, room(chip)]);
    const before = rooms();
    for (const [, reserved] of before) expect(reserved).toMatch(/^\d+ch$/);
    await user.type(drawer.getByPlaceholderText("Distillery, expression, code…"), "ardbeg");
    expect(rooms()).toEqual(before);
  });
});
