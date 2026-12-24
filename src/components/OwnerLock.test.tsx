import { afterEach, describe, expect, it } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { appStyles } from "../test/styles";
import { OwnerLock } from "./OwnerLock";

describe("the owner popover's stacking, with the app's stylesheet", () => {
  afterEach(() => {
    cleanup();
    document.head.innerHTML = "";
  });
  const styles = appStyles();
  const layer = (el: Element) => Number(getComputedStyle(el).zIndex);

  it("shows over the sticky Library header, and under the Library bar and the filter drawer", async () => {
    const style = document.createElement("style");
    style.textContent = styles;
    document.head.append(style);
    const { container } = render(
      <>
        <OwnerLock owner={false} onUnlock={async () => true} onLock={() => {}} onManage={() => {}} />
        <header className="library-head" />
        <div className="library-bar" />
        <div className="drawer-root" />
      </>,
    );
    await userEvent.click(screen.getByRole("button", { name: "Enter owner PIN" }));
    const popover = screen.getByRole("dialog", { name: "Owner PIN" });
    expect(layer(popover)).toBeGreaterThan(layer(container.querySelector(".library-head")!));
    expect(layer(popover)).toBeLessThan(layer(container.querySelector(".library-bar")!));
    expect(layer(popover)).toBeLessThan(layer(container.querySelector(".drawer-root")!));
  });
});
