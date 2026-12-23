import { afterEach, describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { cleanup, render, screen, within } from "@testing-library/react";
import { applied } from "../test/cascade";
import { appStyles } from "../test/styles";
import { emptyFilters } from "../types";
import { FilterDrawer, FiltersButton, trapTab } from "./FilterDrawer";

describe("trapTab", () => {
  const items = ["a", "b", "c"];

  it("wraps at either end and pulls focus back inside", () => {
    expect(trapTab(items, "c", false)).toBe("a");
    expect(trapTab(items, "a", true)).toBe("c");
    expect(trapTab(items, "b", false)).toBeNull();
    expect(trapTab(items, null, false)).toBe("a");
    expect(trapTab(items, null, true)).toBe("c");
  });
});

describe("FiltersButton", () => {
  afterEach(cleanup);
  const show = (count: number, open = false) => {
    render(<FiltersButton count={count} open={open} onClick={() => {}} buttonRef={{ current: null }} />);
    return screen.getByRole("button");
  };

  it("shows the funnel when no filter is applied, and no count", () => {
    const button = show(0);
    expect(button).toHaveAccessibleName("Filters");
    expect(button).toHaveAttribute("aria-expanded", "false");
    expect(button.querySelector("svg")).toBeInTheDocument();
    expect(button).not.toHaveTextContent(/\d/);
  });

  it.each([2, 12])("shows a count of %i in the funnel's place, and says it in its name", (count) => {
    const button = show(count, true);
    expect(button).toHaveAccessibleName(`Filters ${count}`);
    expect(button).toHaveAttribute("aria-expanded", "true");
    expect(within(button).getByText(String(count))).toBeInTheDocument();
    expect(button.querySelector("svg")).toBeNull();
  });

  it("is a bordered button 104px wide at every width, whatever its count", () => {
    for (const count of [0, 2, 12]) {
      const button = show(count);
      for (const width of [320, 375, 641, 820, 1280]) {
        expect(applied(button, "width", width)).toBe("104px");
        expect(applied(button, "border", width)).toBe("1px solid var(--control-edge)");
      }
      cleanup();
    }
  });

  describe("with the app's stylesheet", () => {
    afterEach(() => {
      cleanup();
      document.head.innerHTML = "";
    });
    const styles = appStyles();
    const button = () => {
      const style = document.createElement("style");
      style.textContent = styles;
      document.head.append(style);
      // A plain query: happy-dom caches the styles a role query or Tab reads, so a later focus would not show.
      const { container } = render(<FiltersButton count={0} open={false} onClick={() => {}} buttonRef={{ current: null }} />);
      return container.querySelector("button")!;
    };

    it("is at least 44px tall, a full touch target", () => {
      expect(getComputedStyle(button()).minHeight).toBe("44px");
    });

    it("shows the focus ring when focused", () => {
      const filters = button();
      filters.focus();
      expect(filters).toHaveFocus();
      expect(getComputedStyle(filters).outlineOffset).toBe("2px");
      expect(getComputedStyle(filters).outlineWidth).toBe("3px");
      // happy-dom misreads var() inside the outline shorthand, so the color is read from the rule itself.
      const ring = [...document.styleSheets[0].cssRules].find(
        (rule) => (rule as CSSStyleRule).selectorText === ":focus-visible",
      ) as CSSStyleRule;
      expect(ring.style.outlineColor).toBe("var(--focus)");
    });
  });
});

describe("FilterDrawer", () => {
  it("lays the tray over a scrim with the live count and no pour button", () => {
    const html = renderToStaticMarkup(
      <FilterDrawer
        filters={emptyFilters()}
        onChange={() => {}}
        available={4}
        onUndo={() => {}}
        canUndo
        onClose={() => {}}
      />,
    );
    expect(html).toContain('role="dialog"');
    expect(html).toContain("drawer-scrim");
    expect(html).toContain('aria-label="Close filters"');
    expect(html).toContain("In your glass");
    expect(html).toContain(">4 available<");
    expect(html).not.toContain("Pour one");
    expect(html).toContain("Undo last");
    expect(html).not.toContain("disabled");
  });

  it("pins extra content below the scrolling facets", () => {
    const html = renderToStaticMarkup(
      <FilterDrawer
        filters={emptyFilters()}
        onChange={() => {}}
        available={4}
        onUndo={() => {}}
        canUndo
        onClose={() => {}}
        foot={<p>I feel fancy</p>}
      >
        <p>the facets</p>
      </FilterDrawer>,
    );
    expect(html.indexOf("the facets")).toBeLessThan(html.indexOf("I feel fancy"));
    expect(html.indexOf("I feel fancy")).toBeLessThan(html.indexOf("drawer-footer"));
  });

  it("disables Undo last with no history", () => {
    const html = renderToStaticMarkup(
      <FilterDrawer
        filters={emptyFilters()}
        onChange={() => {}}
        available={0}
        onUndo={() => {}}
        canUndo={false}
        onClose={() => {}}
      />,
    );
    expect(html).toContain(">0 available<");
    const undo = html.match(/<button[^>]*>Undo last<\/button>/)?.[0] ?? "";
    expect(undo).toContain("disabled");
  });
});
