import { cleanup, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import * as XLSX from "xlsx";
import App from "../App";
import { applied, behind } from "../test/cascade";
import { contrast, THEMES } from "../test/contrast";
import { visitCatalog } from "../test/visitCatalog";

type User = ReturnType<typeof userEvent.setup>;

/** The whole app with no server. The PIN is made up, and only this stub ever hears it. */
function openApp({ unlocked }: { unlocked: boolean }): User {
  const device = (entries: [string, string][]) => {
    const store = new Map(entries);
    return {
      getItem: (key: string) => store.get(key) ?? null,
      setItem: (key: string, value: string) => void store.set(key, value),
      removeItem: (key: string) => void store.delete(key),
    };
  };
  vi.stubGlobal("localStorage", device([["what-to-drink-catalog", JSON.stringify(visitCatalog)]]));
  vi.stubGlobal("sessionStorage", device(unlocked ? [["what-to-drink-owner-pin", "made-up"]] : []));
  vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new TypeError("offline")));
  vi.stubGlobal("matchMedia", () => ({ matches: false, addEventListener: () => {}, removeEventListener: () => {} }));
  render(<App />);
  return userEvent.setup();
}

const button = (name: string | RegExp) => screen.getByRole("button", { name });
const looks = (el: Element) => ({ fill: applied(el, "background", 1280), edge: applied(el, "border-color", 1280) });
const GREEN = { fill: "var(--action)", edge: "var(--action)" };
const RED = { fill: "none", edge: "var(--danger-edge)" };

async function manage(user: User) {
  await user.click(button("Owner tools"));
  await user.click(button("Bottle Management"));
}

async function choose(user: User, section: string, file: File) {
  const box = screen.getByRole("heading", { name: section }).closest("section")!;
  await user.upload(box.querySelector<HTMLInputElement>('input[type="file"]')!, file);
}

/** A workbook with one new bottle and one the cellar already has. Its Wheel Glossary, if any, lacks a term the new bottle uses. */
function workbook({ glossary }: { glossary: boolean }) {
  const { distillery, bottling } = visitCatalog.bottles[0];
  const book = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(
    book,
    XLSX.utils.json_to_sheet([
      { Distillery: "Made Up", Bottling: "One", "Wheel Descriptors": "tarmac" },
      { Distillery: distillery, Bottling: bottling },
    ]),
    "Open Bottles",
  );
  const rows = [["Family", "Color", "Wheel Subgroups", "Descriptors"], ["Fruity", "Orange", "Citric", "orange"]];
  if (glossary) XLSX.utils.book_append_sheet(book, XLSX.utils.aoa_to_sheet(rows), "Wheel Glossary");
  return new File([XLSX.write(book, { type: "array", bookType: "xlsx" })], "cellar.xlsx");
}

const json = (catalog: unknown) => new File([JSON.stringify(catalog)], "bottles.json", { type: "application/json" });

async function editFirstBottle(user: User) {
  await user.click(document.querySelector<HTMLElement>(".row-main")!);
  await user.click((await screen.findAllByRole("button", { name: "Edit" }))[0]);
}

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("the confirm dialog's button", () => {
  let user: User;
  beforeEach(() => {
    user = openApp({ unlocked: true });
  });

  /** The dialog's confirm button. Whatever its kind, Cancel stays bordered and has the focus. */
  async function confirm(name: string) {
    const dialog = within(await screen.findByRole("dialog"));
    const cancel = dialog.getByRole("button", { name: "Cancel" });
    expect(cancel).toHaveFocus();
    expect(looks(cancel).fill).toBe("none");
    expect(looks(cancel).edge).not.toBe(RED.edge);
    return dialog.getByRole("button", { name });
  }

  it("is red to kill a bottle", async () => {
    await user.click(document.querySelector<HTMLElement>(".row-main")!);
    await user.click((await screen.findAllByRole("button", { name: /^Kill/ }))[0]);
    expect(looks(await confirm("Kill"))).toEqual(RED);
  });

  it("is red to overwrite a bottle's details", async () => {
    await editFirstBottle(user);
    await user.click(button("Save"));
    expect(looks(await confirm("Overwrite"))).toEqual(RED);
  });

  it("is red to replace the cellar, at both warnings", async () => {
    await manage(user);
    await choose(user, "Replace the cellar", workbook({ glossary: false }));
    const first = await confirm("Continue");
    expect(looks(first)).toEqual(RED);
    await user.click(first);
    expect(looks(await confirm("Clear dram counts and replace"))).toEqual(RED);
  });

  it("is red to replace the cellar when there is only one warning", async () => {
    await manage(user);
    await choose(user, "Replace the cellar", json(visitCatalog));
    expect(looks(await confirm("Replace"))).toEqual(RED);
  });

  it("is green to add bottles, which changes nothing already there", async () => {
    await manage(user);
    await choose(user, "Add bottles from a workbook", workbook({ glossary: false }));
    await user.click(await screen.findByRole("button", { name: "Add 1 bottle" }));
    expect(looks(await confirm("Add"))).toEqual(GREEN);
  });

  it("is red to add bottles when that also replaces the Flavor Wheel", async () => {
    await manage(user);
    await choose(user, "Add bottles from a workbook", workbook({ glossary: true }));
    await user.click(await screen.findByRole("button", { name: "Add 1 bottle" }));
    expect(screen.getByRole("dialog")).toHaveTextContent("The Flavor Wheel is replaced");
    expect(looks(await confirm("Add"))).toEqual(RED);
  });
});

describe("Pour This Dram (#37)", () => {
  const AT = "2026-12-26T02:00:00.000Z";
  const count = (text: string) => screen.getByText(text, { selector: ".dram-count" });
  const sent = () => vi.mocked(fetch).mock.calls.filter(([, init]) => init?.method === "POST").map(([path, init]) => [path, init!.body]);
  let user: User;
  beforeEach(async () => {
    user = openApp({ unlocked: true });
    vi.useFakeTimers({ toFake: ["Date"], now: new Date(AT) });
    await user.click(document.querySelector<HTMLElement>(".row-main")!);
    await user.click(button("Pour This Dram"));
  });
  afterEach(() => vi.useRealTimers());
  const dialog = () => within(screen.getByRole("dialog"));

  it("asks first, naming the bottle and where it is, with a green button", () => {
    expect(screen.getByRole("dialog")).toHaveTextContent("Pour a dram from Apartment Smoke Flat? Bottle is at: Apartment.");
    expect(looks(dialog().getByRole("button", { name: "Pour This Dram" }))).toEqual(GREEN);
  });

  it("records nothing when canceled", async () => {
    await user.click(dialog().getByRole("button", { name: "Cancel" }));
    expect(count("0 drams")).toBeTruthy();
    expect(sent()).toEqual([]);
  });

  it("records one dram each time it is confirmed, here and on the server", async () => {
    await user.click(dialog().getByRole("button", { name: "Pour This Dram" }));
    expect(count("1 dram")).toBeTruthy();
    await user.click(button("Pour This Dram"));
    await user.click(dialog().getByRole("button", { name: "Pour This Dram" }));
    expect(count("2 drams")).toBeTruthy();
    const request = ["/api/bottles/apt-smoke/drams", JSON.stringify({ at: AT })];
    expect(sent()).toEqual([request, request]);
    const saved = JSON.parse(localStorage.getItem("what-to-drink-catalog")!);
    expect(saved.recentlyPoured).toHaveLength(2);
  });
});

describe("a dram confirmed after the shared cellar arrives (#37)", () => {
  it("is added to the cellar that arrived, not the copy from before", async () => {
    const user = openApp({ unlocked: true });
    cleanup();
    let arrive = (_: Response) => {};
    vi.mocked(fetch).mockImplementation((path) =>
      path === "/api/catalog" ? new Promise((resolve) => (arrive = resolve)) : Promise.resolve(new Response(null, { status: 204 })),
    );
    render(<App />);
    await user.click(document.querySelector<HTMLElement>(".row-main")!);
    await user.click(button("Pour This Dram"));
    const shared = visitCatalog.bottles.map((b) => ({ ...b, location: "Moved", drams: ["2026-12-20T02:00:00.000Z"] }));
    arrive(new Response(JSON.stringify({ ...visitCatalog, bottles: shared })));
    await screen.findByText("Open · Moved");
    await user.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Pour This Dram" }));
    const saved = JSON.parse(localStorage.getItem("what-to-drink-catalog")!).bottles as typeof shared;
    expect(saved.map((b) => [b.id, b.location, b.drams.length])).toEqual(
      shared.map((b) => [b.id, "Moved", b.id === "apt-smoke" ? 2 : 1]),
    );
  });
});

describe("the main action on an owner screen is solid green", () => {
  it("Unlock, in the PIN lock", async () => {
    const user = openApp({ unlocked: false });
    await user.click(button("Enter owner PIN"));
    expect(looks(button("Unlock"))).toEqual(GREEN);
  });

  it("Save, in the owner form", async () => {
    const user = openApp({ unlocked: true });
    await manage(user);
    await user.click(button("Add bottle"));
    expect(looks(button("Save"))).toEqual(GREEN);
    expect(looks(button("Cancel")).fill).toBe("none");
  });

  it("Add, in a workbook's preview", async () => {
    const user = openApp({ unlocked: true });
    await manage(user);
    await choose(user, "Add bottles from a workbook", workbook({ glossary: true }));
    expect(looks(await screen.findByRole("button", { name: "Add 1 bottle" }))).toEqual(GREEN);
  });
});

describe("the owner screens' text and shape", () => {
  /** Elements that hold text of their own. A selected chip's colors are checked with the other chips. */
  const lettered = (root: Element) =>
    [root, ...root.querySelectorAll("*")].filter(
      (el) => !el.closest(".chip.on, option, svg") && [...el.childNodes].some((node) => node.nodeType === 3 && node.textContent!.trim()),
    );
  const faint = (root: Element) =>
    THEMES.flatMap((theme) =>
      [...lettered(root), ...root.querySelectorAll("input:not([type=checkbox], [type=file]), select, textarea")]
        .map((el) => ({ el, ratio: contrast(theme, applied(el, "color", 1280)!, behind(el, "var(--page)", 1280)) }))
        .filter(({ ratio }) => ratio < 4.5)
        .map(({ el, ratio }) => `${theme}: ${el.textContent} ${ratio.toFixed(2)}`),
    );
  const corner = (el: Element) => applied(el, "border-radius", 1280);
  const app = () => document.querySelector(".app")!;

  it("the PIN lock, also after a wrong PIN", async () => {
    const user = openApp({ unlocked: false });
    await user.click(button("Enter owner PIN"));
    await user.type(screen.getByLabelText("Owner PIN", { selector: "input" }), "0000");
    await user.click(button("Unlock"));
    const error = await screen.findByText("PIN did not match.");
    expect(applied(error, "color", 1280)).toBe("var(--danger-text)");
    const popover = screen.getByRole("dialog", { name: "Owner PIN" });
    expect(corner(popover)).toBe("var(--corner)");
    expect(faint(popover)).toEqual([]);
  });

  it("the owner form", async () => {
    const user = openApp({ unlocked: true });
    await editFirstBottle(user);
    expect(screen.getByRole("heading", { name: "Edit bottle" })).toBeTruthy();
    const lettering = (el: Element) => ["font-size", "font-weight", "color"].map((property) => applied(el, property, 1280));
    const chips = screen.getByText("Family", { selector: ".chipset-label" });
    for (const name of ["Bottling", "Status", "Apartment", "Tasting notes"]) {
      expect(lettering(screen.getByLabelText(name).closest("label")!)).toEqual(lettering(chips));
    }
    expect(faint(app())).toEqual([]);
  });

  it("a workbook's preview, with a duplicate, Wheel report problems and nothing selected", async () => {
    const user = openApp({ unlocked: true });
    await manage(user);
    await choose(user, "Add bottles from a workbook", workbook({ glossary: true }));
    await user.click(await screen.findByRole("checkbox", { name: /Made Up/ }));
    expect(button("Add 0 bottles")).toBeDisabled();
    const duplicate = screen.getByText(/matches existing/).closest("li")!;
    const report = screen.getByRole("region", { name: "Wheel report" });
    expect(within(report).getAllByRole("listitem").length).toBeGreaterThan(0);
    expect([corner(duplicate), corner(report)]).toEqual(["var(--corner)", "var(--corner)"]);
    expect(faint(app())).toEqual([]);
  });

  it("a file that can't replace the cellar, whose error looks like one", async () => {
    const user = openApp({ unlocked: true });
    await manage(user);
    await choose(user, "Replace the cellar", json({}));
    const error = await screen.findByText("bottles.json is not a bottles.json catalog. Nothing was replaced.");
    expect(applied(error, "color", 1280)).toBe("var(--danger-text)");
    expect(faint(app())).toEqual([]);
  });

  it("a confirm dialog, and the notice after it", async () => {
    const user = openApp({ unlocked: true });
    await editFirstBottle(user);
    await user.click(button("Save"));
    const dialog = await screen.findByRole("dialog");
    expect(corner(dialog)).toBe("var(--corner)");
    expect(faint(dialog)).toEqual([]);
    await user.click(within(dialog).getByRole("button", { name: "Overwrite" }));
    const notice = await screen.findByText(/^Saved/);
    expect(corner(notice)).toBe("var(--corner)");
    expect(faint(notice)).toEqual([]);
  });
});
