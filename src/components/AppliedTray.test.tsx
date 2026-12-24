import { useState } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { applied } from "../test/cascade";
import { emptyFilters } from "../types";
import { AppliedTray } from "./AppliedTray";

describe("AppliedTray", () => {
  it("says the table is open when nothing is applied", () => {
    const html = renderToStaticMarkup(
      <AppliedTray filters={emptyFilters()} onChange={() => {}} title="In your glass" />,
    );
    expect(html).toContain("In your glass");
    expect(html).toContain("Nothing applied yet — everything");
    expect(html).toContain("on the table.");
    expect(html).not.toContain("Clear all");
  });

  it("renders a removable chip and Clear all once a pick exists", () => {
    const html = renderToStaticMarkup(
      <AppliedTray
        filters={{ ...emptyFilters(), families: ["Smoke"] }}
        onChange={() => {}}
      />,
    );
    expect(html).toContain('class="chip applied-chip wheel-neutral" aria-label="Remove Smoke"');
    expect(html).toContain("Clear all");
    expect(html).not.toContain("In your glass");
  });
});

describe("the drawer's line of applied filters (#133)", () => {
  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });
  const three = { ...emptyFilters(), regions: ["Islay", "Japan", "Speyside"] };
  function Tray({ start = three, flagId }: { start?: typeof three; flagId?: string }) {
    const [filters, setFilters] = useState(start);
    return (
      <div className="drawer">
        <AppliedTray title="Applied" filters={filters} onChange={setFilters} flagId={flagId} />
      </div>
    );
  }
  const chip = (name: string) => screen.getByRole("button", { name: `Remove ${name}` });

  describe("removing a filter with the keyboard", () => {
    it.each([
      ["the first", "Islay", "Japan"],
      ["one in the middle", "Japan", "Speyside"],
      ["the last", "Speyside", "Japan"],
    ])("moves focus to the filter beside it: %s", async (_, removed, next) => {
      render(<Tray />);
      chip(removed).focus();
      await userEvent.keyboard("{Enter}");
      expect(screen.queryByRole("button", { name: `Remove ${removed}` })).toBeNull();
      expect(chip(next)).toHaveFocus();
    });

    it("moves focus to the message when none is left, by its own button or by Clear all", async () => {
      render(<Tray start={{ ...emptyFilters(), regions: ["Islay"] }} />);
      chip("Islay").focus();
      await userEvent.keyboard("{Enter}");
      expect(screen.getByText(/^Nothing applied yet/)).toHaveFocus();
      cleanup();
      render(<Tray />);
      screen.getByRole("button", { name: "Clear all" }).focus();
      await userEvent.keyboard("{Enter}");
      expect(screen.getByText(/^Nothing applied yet/)).toHaveFocus();
    });
  });

  it("leaves focus alone when a filter goes some other way", () => {
    const { rerender } = render(<AppliedTray title="Applied" filters={three} onChange={() => {}} />);
    rerender(<AppliedTray title="Applied" filters={emptyFilters()} onChange={() => {}} />);
    expect(document.body).toHaveFocus();
  });

  /** Filters take 900px of a 200px line. */
  const long = () => {
    vi.spyOn(HTMLElement.prototype, "scrollWidth", "get").mockReturnValue(900);
    vi.spyOn(HTMLElement.prototype, "clientWidth", "get").mockReturnValue(200);
  };
  const px = (element: Element, property: string) => parseFloat(applied(element, property, 375) ?? "0");

  it("fades each side where it continues, and stops a focused filter clear of the fade", () => {
    long();
    render(<Tray />);
    const line = chip("Islay").parentElement!;
    const fades = () => [px(line, "--fade-start") > 0, px(line, "--fade-end") > 0];
    expect(applied(line, "mask-image", 375)).toContain("var(--fade-end");
    expect(fades()).toEqual([false, true]);
    line.scrollLeft = 300;
    fireEvent.scroll(line);
    expect(fades()).toEqual([true, true]);
    line.scrollLeft = 700;
    fireEvent.scroll(line);
    expect(fades()).toEqual([true, false]);
    const ring = 3 + 2;
    expect(px(line, "padding")).toBeGreaterThanOrEqual(ring);
    expect(px(line, "scroll-padding-inline")).toBeGreaterThanOrEqual(px(line, "--fade-start") + ring);
  });

  it("brings each filter into view as the keyboard reaches it", async () => {
    render(<Tray />);
    const brought: unknown[] = [];
    // Set on this line's own chips, so no other test sees it.
    for (const name of ["Islay", "Japan"]) chip(name).scrollIntoView = () => void brought.push(name);
    chip("Islay").focus();
    await userEvent.tab();
    expect(chip("Japan")).toHaveFocus();
    expect(brought).toEqual(["Islay", "Japan"]);
  });

  it("brings the most constraining filter into the line's view, and moves nothing else", () => {
    long();
    vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockImplementation(function (this: HTMLElement) {
      return (this.getAttribute("aria-label") === "Remove Speyside" ? new DOMRect(500, 0, 150, 36) : new DOMRect(0, 0, 200, 36)) as DOMRect;
    });
    const page = vi.spyOn(window, "scrollTo");
    const { rerender } = render(<Tray />);
    expect(chip("Speyside").parentElement!.scrollLeft).toBe(0);
    rerender(<Tray flagId={"region\nSpeyside"} />);
    const line = chip("Speyside").parentElement!;
    // Its end was at 650, and now stops inside the line, clear of the fade.
    const end = 650 - line.scrollLeft;
    expect(end).toBeGreaterThan(150);
    expect(end).toBeLessThanOrEqual(200 - 16);
    expect(page).not.toHaveBeenCalled();
  });
});
