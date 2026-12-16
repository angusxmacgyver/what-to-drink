import { Fragment, useEffect, useRef, useState, type CSSProperties } from "react";
import { flushSync } from "react-dom";
import type { Bottle, FilterState, WheelFamily } from "../types";
import { smwsThemeClass } from "../lib/colors";
import { FANCY_PICKER_URL, stageFancyPool, stageFancyVisit } from "../lib/fancy";
import {
  detailBottle,
  groupDistilleries,
  groupLibrary,
  matchesFilters,
  originLabel,
  type DistilleryGroup,
  type LibraryRow,
} from "../lib/library";
import { choosePour, leadBottle, prefersReducedMotion, revealCard, settlePick } from "../lib/pour";
import { mostConstrainingChip } from "../lib/recovery";
import { loadLibraryLayout, saveLibraryLayout, type LibraryLayout } from "../lib/store";
import { AppliedBar } from "./AppliedBar";
import { AppliedTray } from "./AppliedTray";
import { BottleFields } from "./BottleFields";
import { activeFilterCount, FilterDrawer, FiltersButton } from "./FilterDrawer";
import { Filters } from "./Filters";
import { FlavorSection, WheelClusters } from "./WheelTerms";
import { WheelPicture } from "./WheelPicture";
import { PrototypeSwitcher, usePrototypeParams, type VariantKey } from "./PrototypeSwitcher";
import { AZScrubber, CollapsibleHead, letterOf } from "./PrototypeAZ";

type Props = {
  bottles: Bottle[];
  wheel: WheelFamily[];
  filters: FilterState;
  onFilters: (next: FilterState) => void;
  onUndo: () => void;
  canUndo: boolean;
  favorLastThird: boolean;
  onFavorLastThird: (next: boolean) => void;
  pick: Bottle | null;
  onPick: (next: Bottle | null) => void;
  /** A bottle the fancy wheel landed on, to reveal as the Pick. */
  landedId?: string | null;
  onLanded?: () => void;
  owner: boolean;
  onEdit?: (bottle: Bottle) => void;
  onKill?: (id: string) => void;
  onOpen?: (id: string) => void;
};

type Actions = Pick<Props, "owner" | "onEdit" | "onKill" | "onOpen">;

function BottleActions({ bottle, owner, onEdit, onKill, onOpen }: Actions & { bottle: Bottle }) {
  if (!owner) return null;
  return (
    <div className="owner-actions">
      {bottle.status === "Closed" && onOpen ? (
        <button type="button" onClick={() => onOpen(bottle.id)}>
          Mark open
        </button>
      ) : null}
      {onEdit ? (
        <button type="button" onClick={() => onEdit(bottle)}>
          Edit
        </button>
      ) : null}
      {onKill ? (
        <button type="button" className="danger" onClick={() => onKill(bottle.id)}>
          Kill → Graveyard
        </button>
      ) : null}
    </div>
  );
}

export function LibraryCard({
  row,
  expanded,
  onToggle,
  picked = false,
  pulsing = false,
  where,
  cardId,
  showDistillery = true,
  wheel,
}: {
  row: LibraryRow;
  wheel: WheelFamily[];
  expanded: boolean;
  onToggle: () => void;
  picked?: boolean;
  pulsing?: boolean;
  where?: string;
  cardId?: string;
  showDistillery?: boolean;
}) {
  const shown = detailBottle(row.bottles);
  const origin = originLabel(shown.region, shown.country);
  const name = `${row.distillery} ${row.bottling}`;
  const place = where || "not tagged yet";
  const classes = ["library-card", expanded ? "open" : "", picked ? "picked" : "", pulsing ? "pick-pulse" : ""]
    .filter(Boolean)
    .join(" ");
  return (
    <button
      type="button"
      id={cardId}
      data-proto-bottle
      className={classes}
      aria-expanded={expanded}
      aria-label={picked ? `${name}. Your dram. Bottle is at: ${place}.` : name}
      title={name}
      onClick={onToggle}
    >
      {picked ? <span className="your-dram">Your dram</span> : null}
      {showDistillery ? <strong className="card-distillery">{row.distillery}</strong> : null}
      <span className="card-titlerow">
        <em className="card-expression">{row.bottling}</em>
        {row.stock > 1 ? <span className="stock">×{row.stock}</span> : null}
      </span>
      {picked ? <span className="card-where">Bottle is at: {place}</span> : null}
      <span className="card-body">
        <span className="card-text">
          {origin ? <span className="card-origin">{origin}</span> : null}
          <span className="card-facts">
            <span className="card-fact">Age: {row.ageLabel} |</span>
            <span className="card-fact">ABV: {row.abvLabel}</span>
          </span>
        </span>
        {wheel.length ? (
          <span className="card-wheel">
            <WheelPicture wheel={wheel} bottle={shown} size="small" />
          </span>
        ) : null}
      </span>
    </button>
  );
}

function itemCount(count: number, singular: string) {
  return `${count} ${singular}${count === 1 ? "" : "s"}`;
}

export function DistilleryHeader({
  distillery,
  expressions,
  bottles,
}: {
  distillery: string;
  expressions: number;
  bottles: number;
}) {
  return (
    <header className="distillery-head">
      <h2>{distillery}</h2>
      <span>
        {itemCount(expressions, "expression")} · {itemCount(bottles, "bottle")}
      </span>
    </header>
  );
}

// Always listed, even for one bottle: one line per bottle, with the owner's actions on each.
function BottlesSection({ bottles, ...actions }: Actions & { bottles: Bottle[] }) {
  return (
    <section className="bottles-section">
      <h3 className="section-label">Bottles</h3>
      <ul className="bottle-splits">
        {bottles.map((bottle) => (
          <li key={bottle.id}>
            <span>{`${bottle.status} · ${bottle.location || "not tagged yet"}`}</span>
            <BottleActions bottle={bottle} {...actions} />
          </li>
        ))}
      </ul>
    </section>
  );
}

export function ExpressionDetail({
  bottles,
  wheel,
  onFlavorsClick,
  landed = false,
  showProfile = false,
  ...actions
}: Actions & {
  bottles: Bottle[];
  wheel: WheelFamily[];
  onFlavorsClick?: () => void;
  landed?: boolean;
  /** A grid card's Detail shows the Profile, since the card does not. */
  showProfile?: boolean;
}) {
  const shown = detailBottle(bottles);
  return (
    <div className={landed ? "detail landed" : "detail"}>
      <BottleFields
        bottle={shown}
        showProfile={showProfile}
        flavor={<FlavorSection wheel={wheel} bottles={bottles} onClick={onFlavorsClick} />}
      >
        <BottlesSection bottles={bottles} {...actions} />
      </BottleFields>
    </div>
  );
}

const rowId = (bottleKey: string) => `library-${bottleKey}`;

function DistillerySection({
  group,
  wheel,
  layout,
  openKey,
  onToggle,
  picked,
  pulseKey,
  landedKey,
  variant,
  collapseMode,
  collapsed,
  onHeadToggle,
  ...actions
}: Actions & {
  variant: VariantKey;
  collapseMode: boolean;
  collapsed: boolean;
  onHeadToggle: () => void;
  group: DistilleryGroup;
  wheel: WheelFamily[];
  layout: LibraryLayout;
  openKey: string | null;
  onToggle: (key: string) => void;
  picked: Bottle | null;
  pulseKey: string | null;
  landedKey: string | null;
}) {
  return (
    <section className="distillery-group" data-letter={letterOf(group.distillery)}>
      {collapseMode ? (
        <CollapsibleHead group={group} open={!collapsed} onToggle={onHeadToggle} />
      ) : (
        <DistilleryHeader
          distillery={group.distillery}
          expressions={group.expressionCount}
          bottles={group.bottleCount}
        />
      )}
      {collapsed ? null : variant === "mosaic" ? (
        <div className="proto-mosaic">
          {group.rows.map((row) => (
            <button
              key={row.bottleKey}
              type="button"
              id={rowId(row.bottleKey)}
              data-proto-bottle
              className={["proto-tile", picked?.bottleKey === row.bottleKey ? "picked" : "", pulseKey === row.bottleKey ? "pick-pulse" : ""]
                .filter(Boolean)
                .join(" ")}
              aria-label={`${row.distillery} ${row.bottling}`}
              title={row.bottling}
              onClick={() => onToggle(row.bottleKey)}
            >
              {wheel.length ? <WheelPicture wheel={wheel} bottle={detailBottle(row.bottles)} size="small" /> : null}
              <span>{row.bottling}</span>
            </button>
          ))}
        </div>
      ) : variant === "mini" ? (
        <div className="proto-minis">
          {group.rows.map((row) => (
            <MiniCard
              key={row.bottleKey}
              row={row}
              wheel={wheel}
              picked={picked?.bottleKey === row.bottleKey}
              pulsing={pulseKey === row.bottleKey}
              onOpen={() => onToggle(row.bottleKey)}
            />
          ))}
        </div>
      ) : variant === "rows" ? (
        <div className="proto-rows">
          {group.rows.map((row) => (
            <CompactRow
              key={row.bottleKey}
              row={row}
              wheel={wheel}
              picked={picked?.bottleKey === row.bottleKey}
              pulsing={pulseKey === row.bottleKey}
              onOpen={() => onToggle(row.bottleKey)}
            />
          ))}
        </div>
      ) : (
      <div className={layout === "grid" ? "library-grid" : "list"}>
        {group.rows.map((row) => {
          const expanded = openKey === row.bottleKey;
          const isPicked = picked?.bottleKey === row.bottleKey;
          const pulsing = pulseKey === row.bottleKey;
          const landed = isPicked && landedKey === row.bottleKey;
          if (layout === "grid") {
            return (
              <Fragment key={row.bottleKey}>
                <LibraryCard
                  row={row}
                  wheel={wheel}
                  expanded={expanded}
                  showDistillery={false}
                  picked={isPicked}
                  pulsing={pulsing}
                  where={isPicked ? picked?.location : undefined}
                  cardId={rowId(row.bottleKey)}
                  onToggle={() => onToggle(row.bottleKey)}
                />
                {expanded ? (
                  <ExpressionDetail
                    bottles={row.bottles}
                    wheel={wheel}
                    landed={landed}
                    showProfile
                    {...actions}
                  />
                ) : null}
              </Fragment>
            );
          }
          const showWheel = !expanded && wheel.length > 0;
          return (
            <article
              key={row.bottleKey}
              id={rowId(row.bottleKey)}
              data-proto-bottle
              className={["row", expanded ? "open" : "", pulsing ? "pick-pulse" : "", showWheel ? "with-wheel" : ""]
                .filter(Boolean)
                .join(" ")}
            >
              <button
                type="button"
                className={expanded ? "row-main open" : "row-main"}
                aria-expanded={expanded}
                onClick={() => onToggle(row.bottleKey)}
              >
                <span className="who">
                  {isPicked ? (
                    <span className="your-dram">Your dram · Bottle is at: {picked?.location || "not tagged yet"}</span>
                  ) : null}
                  <strong><em>{row.bottling}</em></strong>
                </span>
                <span className="list-facts">Age: {row.ageLabel} | ABV: {row.abvLabel}</span>
                <span className={`theme ${smwsThemeClass(row.theme)}`}>{row.theme}</span>
                {row.stock > 1 ? <span className="stock">×{row.stock}</span> : <span />}
              </button>
              {expanded ? (
                <ExpressionDetail
                  bottles={row.bottles}
                  wheel={wheel}
                  onFlavorsClick={() => onToggle(row.bottleKey)}
                  landed={landed}
                  {...actions}
                />
              ) : (
                <div className="row-flavors">
                  <WheelClusters wheel={wheel} bottles={row.bottles} onClick={() => onToggle(row.bottleKey)} />
                </div>
              )}
              {showWheel ? (
                <div className="row-wheel" onClick={() => onToggle(row.bottleKey)}>
                  <WheelPicture wheel={wheel} bottle={detailBottle(row.bottles)} size="small" />
                </div>
              ) : null}
            </article>
          );
        })}
      </div>
      )}
    </section>
  );
}

// PROTOTYPE option 1: one line per expression; the Detail opens in a bottom sheet.
function compactFacts(row: LibraryRow) {
  const age = /^\d+$/.test(row.ageLabel) ? `${row.ageLabel}y` : row.ageLabel === "mixed" ? "mixed ages" : row.ageLabel;
  return `${age} · ${row.abvLabel}`;
}

function CompactRow({
  row,
  wheel,
  picked,
  pulsing,
  onOpen,
}: {
  row: LibraryRow;
  wheel: WheelFamily[];
  picked: boolean;
  pulsing: boolean;
  onOpen: () => void;
}) {
  return (
    <button
      type="button"
      id={rowId(row.bottleKey)}
      data-proto-bottle
      className={["proto-row", picked ? "picked" : "", pulsing ? "pick-pulse" : ""].filter(Boolean).join(" ")}
      aria-label={`${row.distillery} ${row.bottling}`}
      onClick={onOpen}
    >
      <span className="proto-row-text">
        <em>{row.bottling}</em>
        <span>{picked ? `Your dram · ${compactFacts(row)}` : compactFacts(row)}</span>
      </span>
      {row.stock > 1 ? <span className="stock">×{row.stock}</span> : <span />}
      {wheel.length ? <WheelPicture wheel={wheel} bottle={detailBottle(row.bottles)} size="small" /> : <span />}
    </button>
  );
}

// PROTOTYPE option 2: two-column mini cards; the Detail opens in the same bottom sheet.
function MiniCard({
  row,
  wheel,
  picked,
  pulsing,
  onOpen,
}: {
  row: LibraryRow;
  wheel: WheelFamily[];
  picked: boolean;
  pulsing: boolean;
  onOpen: () => void;
}) {
  return (
    <button
      type="button"
      id={rowId(row.bottleKey)}
      data-proto-bottle
      className={["proto-mini", picked ? "picked" : "", pulsing ? "pick-pulse" : ""].filter(Boolean).join(" ")}
      aria-label={`${row.distillery} ${row.bottling}`}
      title={row.bottling}
      onClick={onOpen}
    >
      <em>{row.bottling}</em>
      <span className="proto-mini-foot">
        <span>{picked ? "Your dram" : compactFacts(row)}</span>
        {row.stock > 1 ? <span className="stock">×{row.stock}</span> : null}
      </span>
      {wheel.length ? <WheelPicture wheel={wheel} bottle={detailBottle(row.bottles)} size="small" /> : null}
    </button>
  );
}

function BottomSheet({
  row,
  wheel,
  landed,
  where,
  onClose,
  ...actions
}: Actions & {
  row: LibraryRow;
  wheel: WheelFamily[];
  landed: boolean;
  where?: string;
  onClose: () => void;
}) {
  useEffect(() => {
    const { overflow } = document.body.style;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = overflow;
    };
  }, []);
  return (
    <div className="proto-sheet-root">
      <div className="proto-sheet-scrim" onClick={onClose} />
      <div className="proto-sheet" role="dialog" aria-modal="true" aria-label={`${row.distillery} ${row.bottling}`}>
        <div className="proto-sheet-grip" />
        <header className="proto-sheet-head">
          <div>
            <strong>{row.distillery}</strong>
            <em>{row.bottling}</em>
            <span>{where !== undefined ? `Your dram · Bottle is at: ${where || "not tagged yet"}` : compactFacts(row)}</span>
          </div>
          <button type="button" aria-label="Close" onClick={onClose}>
            ✕
          </button>
        </header>
        <ExpressionDetail bottles={row.bottles} wheel={wheel} landed={landed} showProfile {...actions} />
      </div>
    </div>
  );
}

export function Library({
  bottles,
  wheel,
  filters,
  onFilters,
  onUndo,
  canUndo,
  favorLastThird,
  onFavorLastThird,
  pick,
  onPick,
  landedId = null,
  onLanded,
  owner,
  onEdit,
  onKill,
  onOpen,
}: Props) {
  const [openKey, setOpenKey] = useState<string | null>(() => pick?.bottleKey ?? null);
  const [layout, setLayout] = useState<LibraryLayout>(() => loadLibraryLayout());
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [proto, setProto] = usePrototypeParams();
  const filtersButton = useRef<HTMLButtonElement>(null);
  const headTop = useRef<HTMLDivElement>(null);
  const headEnd = useRef<HTMLDivElement>(null);
  const head = useRef<HTMLElement>(null);
  const [compact, setCompact] = useState(false);
  const [barShown, setBarShown] = useState(false);
  const [headHeight, setHeadHeight] = useState(0);
  const showing = (next: FilterState) => bottles.filter((b) => matchesFilters(b, next));
  const filtered = showing(filters);
  const rows = groupLibrary(filtered);
  const groups = groupDistilleries(rows);
  const sheetRow = openKey ? rows.find((row) => row.bottleKey === openKey) : undefined;
  // Distilleries collapse only in the mini cards; every variant gets the A–Z scrubber.
  const collapseMode = proto.collapse && proto.variant === "mini";
  // Distilleries start open; the owner can fold one away by tapping its header.
  const [closedDistilleries, setClosedDistilleries] = useState<Set<string>>(() => new Set());
  const toggleDistillery = (name: string) =>
    setClosedDistilleries((prev) => {
      const next = new Set(prev);
      if (next.has(name)) next.delete(name);
      else next.add(name);
      return next;
    });
  const actions = { owner, onEdit, onKill, onOpen };
  const filterCount = activeFilterCount(filters);
  const nothingMatches = filtered.length === 0 && filterCount > 0;
  const flagId = nothingMatches ? mostConstrainingChip(filters, (next) => showing(next).length, wheel) : null;
  const pool = filtered.filter((b) => b.atApartment === (filters.place === "apartment"));
  const [announce, setAnnounce] = useState("");
  const settled = settlePick(pick, pool);

  useEffect(() => {
    if (pick && !settled) {
      onPick(null);
      setAnnounce("");
    }
  }, [pick, settled, onPick]);

  const [pulseKey, setPulseKey] = useState<string | null>(null);
  const [landedKey, setLandedKey] = useState<string | null>(null);
  const pickGeneration = useRef(0);
  const pulseTimer = useRef<number | undefined>(undefined);

  useEffect(() => {
    if (settled) document.getElementById(rowId(settled.bottleKey))?.scrollIntoView({ block: "center" });
    return () => {
      pickGeneration.current += 1;
      window.clearTimeout(pulseTimer.current);
    };
  }, []);

  const [fancyArmed, setFancyArmed] = useState(false);
  useEffect(() => {
    const onPageShow = (event: PageTransitionEvent) => {
      if (event.persisted) setFancyArmed(false);
    };
    window.addEventListener("pageshow", onPageShow);
    return () => window.removeEventListener("pageshow", onPageShow);
  }, []);

  const makePick = () => {
    if (fancyArmed) {
      stageFancyPool(pool, favorLastThird);
      stageFancyVisit({ filters, favorLastThird });
      flushSync(() => setFancyArmed(false));
      window.location.assign(FANCY_PICKER_URL);
      return;
    }
    const next = choosePour(pool, pick?.id ?? null, Math.random, favorLastThird);
    if (next) reveal(leadBottle(pool, next));
  };

  useEffect(() => {
    if (!landedId) return;
    onLanded?.();
    const landed = pool.find((b) => b.id === landedId);
    if (landed) reveal(leadBottle(pool, landed));
  }, [landedId]);

  function reveal(lead: Bottle) {
    setClosedDistilleries((prev) => {
      if (!prev.has(lead.distillery)) return prev;
      const next = new Set(prev);
      next.delete(lead.distillery);
      return next;
    });
    const generation = ++pickGeneration.current;
    const current = () => generation === pickGeneration.current;
    const target = () => document.getElementById(rowId(lead.bottleKey));
    const land = () => {
      setPulseKey(null);
      setLandedKey(lead.bottleKey);
      onPick(lead);
      setOpenKey(lead.bottleKey);
      setAnnounce(`Your dram: ${lead.distillery} ${lead.bottling}. Bottle is at: ${lead.location || "not tagged yet"}.`);
    };
    window.clearTimeout(pulseTimer.current);
    setFiltersOpen(false);
    if (prefersReducedMotion()) {
      land();
      window.requestAnimationFrame(() => {
        const el = target();
        if (current() && el) void revealCard(el);
      });
      return;
    }
    setPulseKey(null);
    onPick(null);
    setOpenKey(null);
    setAnnounce("");
    window.requestAnimationFrame(() => {
      if (!current()) return;
      const el = target();
      if (!el) return land();
      void revealCard(el).then(() => {
        if (!current()) return;
        setPulseKey(lead.bottleKey);
        pulseTimer.current = window.setTimeout(() => {
          if (current()) land();
        }, 1100);
      });
    });
  }

  useEffect(() => {
    if (typeof IntersectionObserver === "undefined") return;
    const observer = new IntersectionObserver((entries) => {
      for (const entry of entries) {
        const past = !entry.isIntersecting && entry.boundingClientRect.top < 0;
        if (entry.target === headTop.current) setCompact(past);
        else setBarShown(past);
      }
    });
    if (headTop.current) observer.observe(headTop.current);
    if (headEnd.current) observer.observe(headEnd.current);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const el = head.current;
    if (!el || typeof ResizeObserver === "undefined") return;
    // Border box, so the padding and border that change when the header shrinks are counted.
    const observer = new ResizeObserver(([entry]) => setHeadHeight(entry.borderBoxSize?.[0]?.blockSize ?? el.offsetHeight));
    observer.observe(el, { box: "border-box" });
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    saveLibraryLayout(layout);
  }, [layout]);

  useEffect(() => {
    if (!openKey || filtersOpen) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpenKey(null);
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [openKey, filtersOpen]);

  return (
    <section className="panel library-panel" style={{ "--library-head-h": `${headHeight}px` } as CSSProperties}>
      <div ref={headTop} />
      <header ref={head} className={compact ? "panel-head library-head compact" : "panel-head library-head"}>
        <div>
          <h1>The Library</h1>
        </div>
        <div className="panel-tools">
          <FiltersButton
            count={filterCount}
            open={filtersOpen}
            buttonRef={filtersButton}
            onClick={() => setFiltersOpen(true)}
          />
          <div className="view-toggle" role="group" aria-label="Library layout">
            <button type="button" aria-pressed={layout === "list"} onClick={() => setLayout("list")}>
              List
            </button>
            <button type="button" aria-pressed={layout === "grid"} onClick={() => setLayout("grid")}>
              Grid
            </button>
          </div>
          <p className="count">
            {rows.length} expressions · {filtered.length} bottles
          </p>
        </div>
      </header>
      {activeFilterCount({ ...filters, place: null }) > 0 ? (
        <div className="library-applied">
          <AppliedTray filters={filters} wheel={wheel} onChange={onFilters} flagId={flagId} hidePlace />
        </div>
      ) : null}
      {nothingMatches ? (
        <div className="recovery">
          <p className="empty">No bottles match this combination.</p>
          <button type="button" onClick={onUndo} disabled={!canUndo}>
            Undo last
          </button>
        </div>
      ) : null}
      <div ref={headEnd} />
      <div
        className={[
          "distillery-groups",
          proto.oneLine ? "proto-one-line" : "",
          collapseMode ? "proto-collapse" : "",
          proto.three ? "proto-three" : "",
        ]
          .filter(Boolean)
          .join(" ")}
      >
        {groups.map((group) => (
          <DistillerySection
            key={group.distillery}
            group={group}
            wheel={wheel}
            layout={layout}
            openKey={openKey}
            onToggle={(key) => setOpenKey(openKey === key ? null : key)}
            picked={settled}
            pulseKey={pulseKey}
            landedKey={landedKey}
            variant={proto.variant}
            collapseMode={collapseMode}
            collapsed={collapseMode && closedDistilleries.has(group.distillery)}
            onHeadToggle={() => toggleDistillery(group.distillery)}
            {...actions}
          />
        ))}
      </div>
      {proto.collapse ? <AZScrubber present={new Set(groups.map((group) => letterOf(group.distillery)))} /> : null}
      {proto.variant !== "current" && sheetRow ? (
        <BottomSheet
          row={sheetRow}
          wheel={wheel}
          landed={settled?.bottleKey === sheetRow.bottleKey && landedKey === sheetRow.bottleKey}
          where={settled?.bottleKey === sheetRow.bottleKey ? settled.location : undefined}
          onClose={() => setOpenKey(null)}
          {...actions}
        />
      ) : null}
      <p className="live" aria-live="polite">{announce}</p>
      {import.meta.env.DEV ? (
        <PrototypeSwitcher params={proto} onChange={setProto} />
      ) : null}
      <AppliedBar
        shown={barShown}
        filters={filters}
        wheel={wheel}
        onChange={onFilters}
        showing={filtered.length}
        pool={pool.length}
        onPick={makePick}
      />
      {filtersOpen ? (
        <FilterDrawer
          filters={filters}
          wheel={wheel}
          onChange={onFilters}
          available={filtered.length}
          onUndo={onUndo}
          canUndo={canUndo}
          flagId={flagId}
          trayTitle="Applied"
          foot={
            <div className="pick-foot">
              <fieldset className="pick-modifiers">
                <legend className="eyebrow">Pick modifiers</legend>
                <label className="fancy-mode">
                  <input
                    type="checkbox"
                    checked={favorLastThird}
                    onChange={(event) => onFavorLastThird(event.currentTarget.checked)}
                  />
                  <span>Favor last third</span>
                </label>
                <label className="fancy-mode">
                  <input
                    type="checkbox"
                    checked={fancyArmed}
                    onChange={(event) => setFancyArmed(event.currentTarget.checked)}
                  />
                  <span>I feel fancy</span>
                </label>
              </fieldset>
              <button type="button" className="roll" onClick={makePick} disabled={pool.length === 0}>
                {pool.length ? `Pick from ${pool.length}` : "No pours available"}
              </button>
            </div>
          }
          onClose={() => {
            setFiltersOpen(false);
            filtersButton.current?.focus();
          }}
        >
          <Filters bottles={bottles} wheel={wheel} filters={filters} onChange={onFilters} showStatus showGeo />
        </FilterDrawer>
      ) : null}
    </section>
  );
}
