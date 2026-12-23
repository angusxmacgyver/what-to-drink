import { useEffect, useRef, useState, type ReactNode, type RefObject } from "react";
import type { FilterState, WheelFamily } from "../types";
import { appliedChips } from "../lib/applied";
import { prefersReducedMotion } from "../lib/pour";
import { AppliedTray } from "./AppliedTray";

const FOCUSABLE = "button:not([disabled]), a[href], input:not([disabled]), select:not([disabled]), textarea:not([disabled])";

export function activeFilterCount(filters: FilterState): number {
  return appliedChips(filters).length;
}

/** Where Tab should go to stay inside the drawer. Null lets the browser move. */
export function trapTab<T>(items: readonly T[], active: T | null, shift: boolean): T | null {
  if (items.length === 0) return null;
  const first = items[0];
  const last = items[items.length - 1];
  const index = active == null ? -1 : items.indexOf(active);
  if (index < 0) return shift ? last : first;
  if (shift && index === 0) return last;
  if (!shift && index === items.length - 1) return first;
  return null;
}

type ButtonProps = {
  count: number;
  open: boolean;
  onClick: () => void;
  buttonRef: RefObject<HTMLButtonElement | null>;
};

export function FiltersButton({ count, open, onClick, buttonRef }: ButtonProps) {
  return (
    <button
      ref={buttonRef}
      type="button"
      className="bordered filters-button"
      aria-expanded={open}
      onClick={onClick}
    >
      {/* The styles draw the funnel or count first. It comes last here, so the name reads "Filters 2". */}
      <span>Filters</span>{" "}
      <span className="filters-slot">
        {count > 0 ? (
          <span className="filters-badge">{count}</span>
        ) : (
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
            <path d="M3 5h18l-7 8v6l-4 2v-8z" />
          </svg>
        )}
      </span>
    </button>
  );
}

type DrawerProps = {
  filters: FilterState;
  onChange: (next: FilterState) => void;
  available: number;
  onUndo: () => void;
  canUndo: boolean;
  wheel?: WheelFamily[];
  flagId?: string | null;
  trayTitle?: string;
  onClose: () => void;
  foot?: ReactNode;
  children?: ReactNode;
};

export function FilterDrawer({
  filters,
  onChange,
  available,
  onUndo,
  canUndo,
  wheel = [],
  flagId = null,
  trayTitle = "In your glass",
  onClose,
  foot,
  children,
}: DrawerProps) {
  const panelRef = useRef<HTMLDivElement>(null);
  const [leaving, setLeaving] = useState(false);
  const close = () => {
    if (prefersReducedMotion()) onClose();
    else setLeaving(true);
  };
  const closeRef = useRef(close);
  closeRef.current = close;

  useEffect(() => {
    const panel = panelRef.current;
    if (!panel) return;
    const items = () => [...panel.querySelectorAll<HTMLElement>(FOCUSABLE)];
    const first = items()[0];
    if (first) first.focus();
    else panel.focus();
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        closeRef.current();
        return;
      }
      if (event.key !== "Tab") return;
      const next = trapTab(items(), document.activeElement instanceof HTMLElement ? document.activeElement : null, event.shiftKey);
      if (!next) return;
      event.preventDefault();
      next.focus();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, []);

  return (
    <div className={leaving ? "drawer-root leaving" : "drawer-root"}>
      <div className="drawer-scrim" onClick={close} />
      <div
        ref={panelRef}
        className="drawer"
        role="dialog"
        aria-modal="true"
        aria-label="Filters"
        tabIndex={-1}
        onAnimationEnd={(event) => {
          if (leaving && event.target === event.currentTarget) onClose();
        }}
      >
        <header className="drawer-head">
          <h2>Filters</h2>
          <button type="button" className="icon-button" aria-label="Close filters" onClick={close}>
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
              <path d="M6 6l12 12M18 6L6 18" />
            </svg>
          </button>
        </header>
        <AppliedTray title={trayTitle} filters={filters} wheel={wheel} onChange={onChange} flagId={flagId} />
        <div className="drawer-body">{children}</div>
        {foot}
        <footer className="drawer-footer">
          <span className="count">{available} available</span>
          <button type="button" className="textish" onClick={onUndo} disabled={!canUndo}>
            Undo last
          </button>
        </footer>
      </div>
    </div>
  );
}
