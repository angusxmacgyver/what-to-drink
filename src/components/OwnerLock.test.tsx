import { readFileSync } from "node:fs";
import { afterEach, describe, expect, it } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { OwnerLock } from "./OwnerLock";

describe("the owner popover's stacking, with the app's stylesheet", () => {
  afterEach(() => {
    cleanup();
    document.head.innerHTML = "";
  });
  // Vitest strips CSS imports, so the stylesheet is read from disk.
  const styles = readFileSync("src/index.css", "utf8");
  const layer = (el: Element) => Number(getComputedStyle(el).zIndex);

  it("shows over the sticky Library header, and under the Applied bar and the filter drawer", async () => {
    const style = document.createElement("style");
    style.textContent = styles;
    document.head.append(style);
    const { container } = render(
      <>
        <OwnerLock owner={false} onUnlock={async () => true} onLock={() => {}} onManage={() => {}} />
        <header className="library-head" />
        <div className="applied-bar" />
        <div className="drawer-root" />
      </>,
    );
    await userEvent.click(screen.getByRole("button", { name: "Enter owner PIN" }));
    const popover = screen.getByRole("dialog", { name: "Owner PIN" });
    expect(layer(popover)).toBeGreaterThan(layer(container.querySelector(".library-head")!));
    expect(layer(popover)).toBeLessThan(layer(container.querySelector(".applied-bar")!));
    expect(layer(popover)).toBeLessThan(layer(container.querySelector(".drawer-root")!));
  });
});
