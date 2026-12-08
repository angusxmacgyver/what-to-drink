import { afterEach, describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { cleanup, render } from "@testing-library/react";
import { readFileSync } from "node:fs";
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
  it("shows the active count only when a filter is applied", () => {
    const idle = renderToStaticMarkup(
      <FiltersButton count={0} open={false} onClick={() => {}} buttonRef={{ current: null }} />,
    );
    const active = renderToStaticMarkup(
      <FiltersButton count={2} open={true} onClick={() => {}} buttonRef={{ current: null }} />,
    );
    expect(idle).toContain(">Filters<");
    expect(idle).toContain('aria-expanded="false"');
    expect(idle).not.toContain("filters-badge");
    expect(active).toContain('aria-expanded="true"');
    expect(active).toContain("filters-badge");
    expect(active).toContain(">2<");
  });

  it("is an outlined funnel pill that fills in once a filter is applied", () => {
    const idle = renderToStaticMarkup(
      <FiltersButton count={0} open={false} onClick={() => {}} buttonRef={{ current: null }} />,
    );
    const active = renderToStaticMarkup(
      <FiltersButton count={1} open={false} onClick={() => {}} buttonRef={{ current: null }} />,
    );
    expect(idle).toContain('class="filters-pill"');
    expect(idle).not.toContain("textish");
    expect(idle).toContain('class="funnel"');
    expect(active).toContain('class="filters-pill active"');
  });

  describe("with the app's stylesheet", () => {
    afterEach(() => {
      cleanup();
      document.head.innerHTML = "";
    });
    // Vitest strips CSS imports, so the stylesheet is read from disk.
    const styles = readFileSync("src/index.css", "utf8");
    const pill = () => {
      const style = document.createElement("style");
      style.textContent = styles;
      document.head.append(style);
      // A plain query: happy-dom caches the styles a role query or Tab reads, so a later focus would not show.
      const { container } = render(<FiltersButton count={0} open={false} onClick={() => {}} buttonRef={{ current: null }} />);
      return container.querySelector("button")!;
    };

    it("is at least 44px tall, a full touch target", () => {
      expect(getComputedStyle(pill()).minHeight).toBe("44px");
    });

    it("shows an amber focus ring when focused", () => {
      const button = pill();
      button.focus();
      expect(button).toHaveFocus();
      expect(getComputedStyle(button).outlineOffset).toBe("2px");
      // happy-dom misreads var() inside the outline shorthand, so the color is read from the rule itself.
      const ring = [...document.styleSheets[0].cssRules].find(
        (rule) => (rule as CSSStyleRule).selectorText === ".filters-pill:focus-visible",
      ) as CSSStyleRule;
      expect(ring.style.outlineColor).toBe("var(--amber)");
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
