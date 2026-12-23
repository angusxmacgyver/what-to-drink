import { Fragment, useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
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
  phoneFacts,
  type DistilleryGroup,
  type LibraryRow,
} from "../lib/library";
import { choosePour, leadBottle, prefersReducedMotion, revealCard, settlePick } from "../lib/pour";
import { mostConstrainingChip } from "../lib/recovery";
import { loadLibraryLayout, saveLibraryLayout, type LibraryLayout } from "../lib/store";
import { PHONE_QUERY, usePhone } from "../lib/usePhone";
import { AppliedBar } from "./AppliedBar";
import { AppliedTray } from "./AppliedTray";
import { BottleFields } from "./BottleFields";
import { activeFilterCount, FilterDrawer, FiltersButton } from "./FilterDrawer";
import { Filters } from "./Filters";
import { FlavorSection, WheelClusters } from "./WheelTerms";
import { WheelPicture } from "./WheelPicture";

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
            <span className="card-fact">Age: {row.ageLabel}<span className="fact-sep"> |</span></span>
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
        {itemCount(expressions, "expression")} · {itemCount(bottles, "bottle")}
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
  head,
  ...actions
}: Actions & {
  /** PROTOTYPE (#118): a phone Grid's Detail opens with the expression's line, pinned while it scrolls. */
  head?: ReactNode;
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
      {head}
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

// A phone's List: one line per expression. The Profile moves into the Detail, since the line drops it.
function PhoneRow({
  row,
  wheel,
  expanded,
  picked,
  pulsing,
  landed,
  onToggle,
  ...actions
}: Actions & {
  row: LibraryRow;
  wheel: WheelFamily[];
  expanded: boolean;
  picked: boolean;
  pulsing: boolean;
  landed: boolean;
  onToggle: () => void;
}) {
  const name = `${row.distillery} ${row.bottling}`;
  const classes = ["row", "phone-row", picked ? "picked" : "", pulsing ? "pick-pulse" : ""].filter(Boolean).join(" ");
  return (
    <article id={rowId(row.bottleKey)} className={classes}>
      <button type="button" className="phone-line" aria-expanded={expanded} aria-label={name} title={name} onClick={onToggle}>
        <span className="phone-text">
          <strong className="phone-name"><em>{row.bottling}</em></strong>
          <span className="phone-facts">{phoneFacts(row)}</span>
        </span>
        {row.stock > 1 ? <span className="stock">×{row.stock}</span> : null}
        {wheel.length ? (
          <span className="phone-wheel">
            <WheelPicture wheel={wheel} bottle={detailBottle(row.bottles)} size="small" />
          </span>
        ) : null}
      </button>
      {expanded ? (
        <ExpressionDetail bottles={row.bottles} wheel={wheel} onFlavorsClick={onToggle} landed={landed} showProfile {...actions} />
      ) : null}
    </article>
  );
}

// A phone's Grid: a mosaic of Wheel pictures, four across, each with the expression's name under it.
function PhoneTile({
  row,
  wheel,
  expanded,
  picked,
  pulsing,
  onToggle,
}: {
  row: LibraryRow;
  wheel: WheelFamily[];
  expanded: boolean;
  picked: boolean;
  pulsing: boolean;
  onToggle: () => void;
}) {
  const name = `${row.distillery} ${row.bottling}`;
  const classes = ["phone-tile", expanded ? "open" : "", picked ? "picked" : "", pulsing ? "pick-pulse" : ""]
    .filter(Boolean)
    .join(" ");
  return (
    <button
      type="button"
      id={rowId(row.bottleKey)}
      className={classes}
      aria-expanded={expanded}
      aria-label={name}
      title={name}
      onClick={onToggle}
    >
      <WheelPicture wheel={wheel} bottle={detailBottle(row.bottles)} size="small" />
      <em className="phone-tile-name">{row.bottling}</em>
    </button>
  );
}

function DistillerySection({
  group,
  wheel,
  layout,
  phone,
  openKey,
  onToggle,
  picked,
  pulseKey,
  landedKey,
  ...actions
}: Actions & {
  group: DistilleryGroup;
  wheel: WheelFamily[];
  layout: LibraryLayout;
  phone: boolean;
  openKey: string | null;
  onToggle: (key: string) => void;
  picked: Bottle | null;
  pulseKey: string | null;
  landedKey: string | null;
}) {
  return (
    <section className="distillery-group">
      <DistilleryHeader
        distillery={group.distillery}
        expressions={group.expressionCount}
        bottles={group.bottleCount}
      />
      <div className={layout === "grid" ? (phone ? "library-grid phone-mosaic" : "library-grid") : "list"}>
        {group.rows.map((row) => {
          const expanded = openKey === row.bottleKey;
          const isPicked = picked?.bottleKey === row.bottleKey;
          const pulsing = pulseKey === row.bottleKey;
          const landed = isPicked && landedKey === row.bottleKey;
          if (layout === "grid" && phone) {
            return (
              <Fragment key={row.bottleKey}>
                <PhoneTile
                  row={row}
                  wheel={wheel}
                  expanded={expanded}
                  picked={isPicked}
                  pulsing={pulsing}
                  onToggle={() => onToggle(row.bottleKey)}
                />
                {expanded ? (
                  <ExpressionDetail
                    bottles={row.bottles}
                    wheel={wheel}
                    landed={landed}
                    showProfile
                    head={
                      <button
                        type="button"
                        className="phone-line"
                        aria-expanded
                        aria-label={`Close ${row.distillery} ${row.bottling}`}
                        onClick={() => onToggle(row.bottleKey)}
                      >
                        <span className="phone-text">
                          <strong className="phone-name"><em>{row.bottling}</em></strong>
                          <span className="phone-facts">{phoneFacts(row)}</span>
                        </span>
                      </button>
                    }
                    {...actions}
                  />
                ) : null}
              </Fragment>
            );
          }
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
          if (phone) {
            return (
              <PhoneRow
                key={row.bottleKey}
                row={row}
                wheel={wheel}
                expanded={expanded}
                picked={isPicked}
                pulsing={pulsing}
                landed={landed}
                onToggle={() => onToggle(row.bottleKey)}
                {...actions}
              />
            );
          }
          const showWheel = !expanded && wheel.length > 0;
          return (
            <article
              key={row.bottleKey}
              id={rowId(row.bottleKey)}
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
                <span className="list-facts"><span className="fact"><span className="fact-k">Age: </span>{row.ageLabel}</span><span className="fact-sep"> | </span><span className="fact"><span className="fact-k">ABV: </span>{row.abvLabel}</span></span>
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
    </section>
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
  const phone = usePhone();
  const [filtersOpen, setFiltersOpen] = useState(false);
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

  // Crossing the phone line rebuilds the rows, so remember the place just before the change:
  // the opened expression, or else the first row in view. Then scroll back to it after the switch.
  const placeToKeep = useRef<string | null>(null);
  useEffect(() => {
    const media = window.matchMedia?.(PHONE_QUERY);
    const remember = () => {
      if (openKey) {
        placeToKeep.current = rowId(openKey);
        return;
      }
      const first = [...document.querySelectorAll<HTMLElement>("[id^='library-']")].find(
        (el) => el.getBoundingClientRect().bottom > 0,
      );
      placeToKeep.current = first?.id ?? null;
    };
    media?.addEventListener?.("change", remember);
    return () => media?.removeEventListener?.("change", remember);
  }, [openKey]);

  useLayoutEffect(() => {
    const id = placeToKeep.current;
    placeToKeep.current = null;
    if (id) document.getElementById(id)?.scrollIntoView({ block: "center" });
  }, [phone]);

  useEffect(() => {
    if (!openKey || filtersOpen) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpenKey(null);
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [openKey, filtersOpen]);

  // PROTOTYPE (#118): an opened phone row pins its line under the distillery's, which can wrap to two lines.
  useLayoutEffect(() => {
    if (!phone || !openKey) return;
    const group = document.getElementById(rowId(openKey))?.closest<HTMLElement>(".distillery-group");
    const name = group?.querySelector<HTMLElement>(".distillery-head");
    if (!group || !name || typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(() => group.style.setProperty("--distillery-h", `${name.offsetHeight}px`));
    observer.observe(name);
    return () => observer.disconnect();
  }, [phone, openKey, layout]);

  // Collapsing once the row or tile has scrolled under the distillery's line brings it back to just below that
  // line, not wherever the shorter page lands.
  const toggle = (key: string) => {
    if (openKey !== key) return setOpenKey(key);
    const row = document.getElementById(rowId(key));
    const edge = row?.closest(".distillery-group")?.querySelector(".distillery-head")?.getBoundingClientRect().bottom;
    if (!phone || !row || edge === undefined || edge - row.getBoundingClientRect().top < 1) return setOpenKey(null);
    flushSync(() => setOpenKey(null));
    window.scrollBy({ top: row.getBoundingClientRect().top - edge, behavior: "instant" });
  };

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
      <div className="distillery-groups">
        {groups.map((group) => (
          <DistillerySection
            key={group.distillery}
            group={group}
            wheel={wheel}
            layout={layout}
            phone={phone}
            openKey={openKey}
            onToggle={toggle}
            picked={settled}
            pulseKey={pulseKey}
            landedKey={landedKey}
            {...actions}
          />
        ))}
      </div>
      <p className="live" aria-live="polite">{announce}</p>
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
