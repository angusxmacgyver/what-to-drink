import { Fragment, useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { flushSync } from "react-dom";
import type { Bottle, FilterState, RecentPour, WheelFamily } from "../types";
import { smwsThemeClass } from "../lib/colors";
import { FANCY_PICKER_URL, stageFancyPool, stageFancyVisit } from "../lib/fancy";
import {
  groupDistilleries,
  groupLibrary,
  heroBottle,
  lastPouredKey,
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
import { LibraryBar } from "./LibraryBar";
import { AppliedTray } from "./AppliedTray";
import { BottleFields } from "./BottleFields";
import { activeFilterCount, FilterDrawer, FiltersButton } from "./FilterDrawer";
import { Filters } from "./Filters";
import { WheelClusters } from "./WheelTerms";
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
  /** Newest first. The List works Last Poured out from the first line. */
  recentlyPoured?: RecentPour[];
  /** So a kill shot can still name its expression after that bottle has left the Library. */
  graveyard?: Bottle[];
  onEdit?: (bottle: Bottle) => void;
  onKill?: (id: string) => void;
  onOpen?: (id: string) => void;
  onPour?: (id: string) => void;
};

type Actions = Pick<Props, "owner" | "onEdit" | "onKill" | "onOpen" | "onPour">;

function BottleActions({ bottle, owner, onEdit, onKill, onOpen, onPour }: Actions & { bottle: Bottle }) {
  if (!owner) return null;
  return (
    <div className="owner-actions">
      {bottle.status === "Open" && onPour ? (
        <button type="button" className="bordered" onClick={() => onPour(bottle.id)}>
          Pour This Dram
        </button>
      ) : null}
      {bottle.status === "Closed" && onOpen ? (
        <button type="button" className="bordered" onClick={() => onOpen(bottle.id)}>
          Mark open
        </button>
      ) : null}
      {onEdit ? (
        <button type="button" className="bordered" onClick={() => onEdit(bottle)}>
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
  lastPoured = false,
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
  lastPoured?: boolean;
}) {
  const shown = heroBottle(row.bottles);
  const origin = originLabel(shown.region, shown.country);
  const name = `${row.distillery} ${row.bottling}`;
  const place = where || "not tagged yet";
  const heard = picked ? `${name}. Your dram. Bottle is at: ${place}.` : name;
  const classes = ["library-card", expanded ? "open" : "", picked ? "picked" : "", pulsing ? "pick-pulse" : ""]
    .filter(Boolean)
    .join(" ");
  return (
    <button
      type="button"
      id={cardId}
      className={classes}
      aria-expanded={expanded}
      aria-label={lastPoured ? `${heard.replace(/\.$/, "")}. Last poured` : heard}
      title={name}
      onClick={onToggle}
    >
      {lastPoured ? <LastPouredSash corner /> : null}
      {picked ? <span className="your-dram">Your dram</span> : null}
      {showDistillery ? <strong className="card-distillery">{row.distillery}</strong> : null}
      <span className="card-titlerow">
        <em className="card-expression">{row.bottling}</em>
        {row.stock > 1 ? <span className="stock">×{row.stock}</span> : null}
      </span>
      {picked ? <span className="card-where">Bottle is at: {place}</span> : null}
      <span className="card-body">
        {wheel.length ? (
          <span className="card-wheel">
            <WheelPicture wheel={wheel} bottle={shown} size="small" />
          </span>
        ) : null}
        <span className="card-text">
          {origin ? <span className="card-origin">{origin}</span> : null}
          <span className="card-facts">
            <span className="card-fact">Age: {row.ageLabel}</span>
            <span className="card-fact">ABV: {row.abvLabel}</span>
          </span>
        </span>
      </span>
    </button>
  );
}

// The number never parts from its word, so a narrow banner breaks its counts only between the two.
function itemCount(count: number, singular: string) {
  return `${count}\u00a0${singular}${count === 1 ? "" : "s"}`;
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
        {itemCount(expressions, "expression")}{"\u00a0· "}{itemCount(bottles, "bottle")}
      </span>
    </header>
  );
}

function BottleLine({ bottle, picked, ...actions }: Actions & { bottle: Bottle; picked: boolean }) {
  return (
    <li>
      <span>{`${bottle.status} · ${bottle.location || "not tagged yet"}`}</span>
      {picked ? <span className="your-dram">Your dram</span> : null}
      {bottle.status === "Open" ? <span className="dram-count">{itemCount(bottle.drams.length, "dram")}</span> : null}
      <BottleActions bottle={bottle} {...actions} />
    </li>
  );
}

/** "2 more bottles · 1 Open, 1 Closed", leaving out a status with none. */
function othersLabel(others: Bottle[]) {
  const counts = (["Open", "Closed", "empty"] as const)
    .map((status) => ({ status, count: others.filter((bottle) => bottle.status === status).length }))
    .filter(({ count }) => count > 0)
    .map(({ status, count }) => `${count} ${status}`);
  return `${others.length} more bottle${others.length === 1 ? "" : "s"} · ${counts.join(", ")}`;
}

// The Hero bottle's line is always shown. The expression's other bottles wait behind a caret, which a Pick among them opens.
function BottlesSection({ bottles, pickedId, ...actions }: Actions & { bottles: Bottle[]; pickedId?: string }) {
  const hero = heroBottle(bottles);
  const others = bottles.filter((bottle) => bottle !== hero);
  const pickBehind = others.some((bottle) => bottle.id === pickedId);
  const [open, setOpen] = useState(pickBehind);
  useEffect(() => {
    if (pickBehind) setOpen(true);
  }, [pickBehind, pickedId]);
  return (
    <section className="bottles-section">
      <h3 className="section-label">Bottles</h3>
      <ul className="bottle-splits">
        <BottleLine key={hero.id} bottle={hero} picked={hero.id === pickedId} {...actions} />
      </ul>
      {others.length ? (
        <button type="button" className="textish caret" aria-expanded={open} onClick={() => setOpen(!open)}>
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="m9 6 6 6-6 6" />
          </svg>
          <span>{othersLabel(others)}</span>
        </button>
      ) : null}
      {others.length && open ? (
        <ul className="bottle-splits">
          {others.map((bottle) => (
            <BottleLine key={bottle.id} bottle={bottle} picked={bottle.id === pickedId} {...actions} />
          ))}
        </ul>
      ) : null}
    </section>
  );
}

export function ExpressionDetail({
  bottles,
  wheel,
  onFlavorsClick,
  landed = false,
  showProfile = false,
  line,
  pickedId,
  ...actions
}: Actions & {
  bottles: Bottle[];
  wheel: WheelFamily[];
  /** The Pick's bottle, which may be any bottle in the cellar. */
  pickedId?: string;
  onFlavorsClick?: () => void;
  landed?: boolean;
  /** On a phone's Grid, the expression's line, which leads the Detail and stays pinned as it scrolls. */
  line?: ReactNode;
  /** A grid card's Detail shows the Profile, since the card does not. */
  showProfile?: boolean;
}) {
  const shown = heroBottle(bottles);
  return (
    <div className={landed ? "detail landed" : "detail"}>
      {line}
      <BottleFields
        bottle={shown}
        bottles={bottles}
        wheel={wheel}
        showProfile={showProfile}
        onFlavorsClick={onFlavorsClick}
      >
        <BottlesSection bottles={bottles} pickedId={pickedId} {...actions} />
      </BottleFields>
    </div>
  );
}

const rowId = (bottleKey: string) => `library-${bottleKey}`;

/** The List's vertical sash, or the Grid's diagonal one. The words are the mark; the ribbon is checked by looking. */
function LastPouredSash({ corner = false }: { corner?: boolean }) {
  const ribbon = (
    <span className="last-poured">
      <span className="last-poured-words">Last poured</span>
    </span>
  );
  return corner ? <span className="last-poured-corner">{ribbon}</span> : ribbon;
}

function PhoneText({ row }: { row: LibraryRow }) {
  return (
    <span className="phone-text">
      <strong className="phone-name"><em>{row.bottling}</em></strong>
      <span className="phone-facts">{phoneFacts(row)}</span>
    </span>
  );
}

// A phone's List: one line per expression. The Profile moves into the Detail, since the line drops it.
function PhoneRow({
  row,
  wheel,
  expanded,
  picked,
  pulsing,
  landed,
  pickedId,
  lastPoured = false,
  onToggle,
  ...actions
}: Actions & {
  row: LibraryRow;
  wheel: WheelFamily[];
  expanded: boolean;
  picked: boolean;
  pulsing: boolean;
  landed: boolean;
  pickedId?: string;
  lastPoured?: boolean;
  onToggle: () => void;
}) {
  const name = `${row.distillery} ${row.bottling}`;
  const heard = lastPoured ? `${name}. Last poured` : name;
  const classes = ["row", "phone-row", expanded ? "open" : "", picked ? "picked" : "", pulsing ? "pick-pulse" : ""].filter(Boolean).join(" ");
  return (
    <article id={rowId(row.bottleKey)} className={classes}>
      <button type="button" className={expanded ? "phone-line pinned" : "phone-line"} aria-expanded={expanded} aria-label={heard} title={name} onClick={onToggle}>
        {wheel.length ? (
          <span className="phone-wheel">
            <WheelPicture wheel={wheel} bottle={heroBottle(row.bottles)} size="small" />
          </span>
        ) : null}
        <PhoneText row={row} />
        {row.stock > 1 ? <span className="stock">×{row.stock}</span> : null}
        {lastPoured ? <LastPouredSash /> : null}
      </button>
      {expanded ? (
        <ExpressionDetail bottles={row.bottles} wheel={wheel} onFlavorsClick={onToggle} landed={landed} pickedId={pickedId} showProfile {...actions} />
      ) : null}
    </article>
  );
}

// A phone's Grid: a mosaic of Wheel pictures, three across, each with the expression's name under it.
function PhoneTile({
  row,
  wheel,
  expanded,
  picked,
  pulsing,
  lastPoured = false,
  onToggle,
}: {
  row: LibraryRow;
  wheel: WheelFamily[];
  expanded: boolean;
  picked: boolean;
  pulsing: boolean;
  lastPoured?: boolean;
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
      aria-label={lastPoured ? `${name}. Last poured` : name}
      title={name}
      onClick={onToggle}
    >
      {lastPoured ? <LastPouredSash corner /> : null}
      <WheelPicture wheel={wheel} bottle={heroBottle(row.bottles)} size="small" />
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
  lastPouredKey: markedKey,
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
  lastPouredKey: string | null;
}) {
  const section = useRef<HTMLElement>(null);
  const pins = phone && group.rows.some((row) => row.bottleKey === openKey);

  // A phone pins the opened expression's line right under the banner, however many lines the distillery's name takes.
  useLayoutEffect(() => {
    const banner = section.current?.querySelector(".distillery-head");
    if (!pins || !banner) return;
    const measure = () => section.current?.style.setProperty("--banner-h", `${banner.getBoundingClientRect().height}px`);
    measure();
    if (typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(measure);
    observer.observe(banner, { box: "border-box" });
    return () => observer.disconnect();
  }, [pins]);

  return (
    <section ref={section} className="distillery-group">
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
          const lastPoured = row.bottleKey === markedKey;
          if (layout === "grid" && phone) {
            return (
              <Fragment key={row.bottleKey}>
                <PhoneTile
                  row={row}
                  wheel={wheel}
                  expanded={expanded}
                  picked={isPicked}
                  pulsing={pulsing}
                  lastPoured={lastPoured}
                  onToggle={() => onToggle(row.bottleKey)}
                />
                {expanded ? (
                  <ExpressionDetail
                    bottles={row.bottles}
                    wheel={wheel}
                    landed={landed}
                    pickedId={picked?.id}
                    showProfile
                    line={
                      // The tile has the plain name, so this one says which of the two it is.
                      <button
                        type="button"
                        className={isPicked ? "phone-line pinned picked" : "phone-line pinned"}
                        aria-expanded
                        aria-label={`Close ${row.distillery} ${row.bottling}`}
                        onClick={() => onToggle(row.bottleKey)}
                      >
                        <PhoneText row={row} />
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
                  lastPoured={lastPoured}
                  onToggle={() => onToggle(row.bottleKey)}
                />
                {expanded ? (
                  <ExpressionDetail
                    bottles={row.bottles}
                    wheel={wheel}
                    landed={landed}
                    pickedId={picked?.id}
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
                pickedId={picked?.id}
                lastPoured={lastPoured}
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
              className={["row", expanded ? "open" : "", pulsing ? "pick-pulse" : "", wheel.length ? "with-wheel" : ""]
                .filter(Boolean)
                .join(" ")}
            >
              <button
                type="button"
                className={expanded ? "row-main open" : "row-main"}
                aria-expanded={expanded}
                onClick={() => onToggle(row.bottleKey)}
              >
                {isPicked ? (
                  <span className="your-dram">Your dram · Bottle is at: {picked?.location || "not tagged yet"}</span>
                ) : null}
                <span className="who">
                  <strong><em>{row.bottling}</em></strong>
                </span>
                <span className={`theme ${smwsThemeClass(row.theme)}`}>{row.theme}</span>
                <span className="list-facts">
                  <span><span className="fact-label">Age:</span> {row.ageLabel}</span>
                  <span className="fact-bar"> | </span>
                  <span><span className="fact-label">ABV:</span> {row.abvLabel}</span>
                </span>
                {row.stock > 1 ? <span className="stock">×{row.stock}</span> : null}
                {lastPoured ? <LastPouredSash /> : null}
              </button>
              {expanded ? (
                <ExpressionDetail
                  bottles={row.bottles}
                  wheel={wheel}
                  onFlavorsClick={() => onToggle(row.bottleKey)}
                  landed={landed}
                  pickedId={picked?.id}
                  {...actions}
                />
              ) : (
                <div className="row-flavors">
                  <WheelClusters wheel={wheel} bottles={row.bottles} onClick={() => onToggle(row.bottleKey)} />
                </div>
              )}
              {showWheel ? (
                <div className="row-wheel" onClick={() => onToggle(row.bottleKey)}>
                  <WheelPicture wheel={wheel} bottle={heroBottle(row.bottles)} size="small" />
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
  recentlyPoured = [],
  graveyard = [],
  onEdit,
  onKill,
  onOpen,
  onPour,
}: Props) {
  const [openKey, setOpenKey] = useState<string | null>(() => pick?.bottleKey ?? null);
  const [layout, setLayout] = useState<LibraryLayout>(() => loadLibraryLayout());
  const phone = usePhone();
  const [filtersOpen, setFiltersOpen] = useState(false);
  const filtersButton = useRef<HTMLButtonElement>(null);
  const headTop = useRef<HTMLDivElement>(null);
  const headEnd = useRef<HTMLDivElement>(null);
  const head = useRef<HTMLDivElement>(null);
  const [compact, setCompact] = useState(false);
  const [headerGone, setHeaderGone] = useState(false);
  const [headHeight, setHeadHeight] = useState(0);
  /** The header's height before it shrinks, at this page width. */
  const [fullHead, setFullHead] = useState({ width: 0, height: 0 });
  const showing = (next: FilterState) => bottles.filter((b) => matchesFilters(b, next));
  const filtered = showing(filters);
  const rows = groupLibrary(filtered);
  const markedKey = lastPouredKey(bottles, graveyard, recentlyPoured);
  const groups = groupDistilleries(rows);
  const actions = { owner, onEdit, onKill, onOpen, onPour };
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

  /** Where the distillery banner's foot rests, which is not where it is while the next distillery pushes it out. */
  function bannerFoot(row: HTMLElement): number {
    const banner = row.closest(".distillery-group")?.querySelector(".distillery-head")?.getBoundingClientRect();
    // At the side, it covers no row.
    const above = banner && banner.right > row.getBoundingClientRect().left ? banner.height : 0;
    return (head.current?.getBoundingClientRect().bottom ?? 0) + above;
  }
  const isCovered = (row: HTMLElement) => bannerFoot(row) - row.getBoundingClientRect().top >= 1;
  /** A List's line lands where it was pinned, so it holds still. A tile stops 8px clear, so the banner doesn't cut its ring. */
  const bringBelowBanner = (row: HTMLElement) => {
    const clear = row.matches("button") ? 8 : 0;
    window.scrollBy({ top: row.getBoundingClientRect().top - bannerFoot(row) - clear, behavior: "instant" });
  };
  /** Centering an open row can put its name far above the screen, so a phone shows it from its line. */
  const showFromLine = (row: HTMLElement) => {
    if (phone && isCovered(row)) bringBelowBanner(row);
  };

  useEffect(() => {
    const row = settled && document.getElementById(rowId(settled.bottleKey));
    if (row) {
      row.scrollIntoView({ block: "center" });
      showFromLine(row);
    }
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
        if (!current() || !el) return;
        void revealCard(el);
        showFromLine(el);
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
        else setHeaderGone(past);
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
    const observer = new ResizeObserver(([entry]) => {
      const height = entry.borderBoxSize?.[0]?.blockSize ?? el.offsetHeight;
      const width = entry.borderBoxSize?.[0]?.inlineSize ?? el.offsetWidth;
      setHeadHeight(height);
      // It grows and shrinks a step at a time, so its full height is the most it has been.
      setFullHead((full) => (full.width === width && full.height >= height ? full : { width, height }));
    });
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

  /**
   * On a phone an open Detail is longer than the screen. Closes it from anywhere in it: a row or tile that had scrolled
   * under the banner comes back, and focus goes from the Detail to that row or tile.
   */
  function closeDetail() {
    const row = phone && openKey ? document.getElementById(rowId(openKey)) : null;
    if (!row) return setOpenKey(null);
    const covered = isCovered(row);
    // Safari doesn't focus a button that is tapped, so nothing focused counts too.
    const focused = document.activeElement;
    const focusLeaves = !focused || focused === document.body || focused.closest(".detail") !== null;
    flushSync(() => setOpenKey(null));
    if (focusLeaves) (row.matches("button") ? row : row.querySelector("button"))?.focus({ preventScroll: true });
    if (covered) bringBelowBanner(row);
  }

  /** On a phone the Detail that goes can be a long one above the row or tile that was tapped, so that one is held still. */
  function openDetail(key: string) {
    const row = phone && openKey ? document.getElementById(rowId(key)) : null;
    if (!row) return setOpenKey(key);
    const before = row.getBoundingClientRect().top;
    flushSync(() => setOpenKey(key));
    const moved = row.getBoundingClientRect().top - before;
    if (moved) window.scrollBy({ top: moved, behavior: "instant" });
  }

  /** Clearing brings bottles back above what was in view. Holds the open Detail still, or else the first expression clear of the banner. */
  function changeFilters(next: FilterState) {
    // The page's tray hides Place, so its Clear all leaves Place set.
    const clearsAll = activeFilterCount(next) < filterCount && activeFilterCount({ ...next, place: null }) === 0;
    const [was, now] = [filters.search.trim(), next.search.trim()];
    const shortensSearch = now !== was && was.startsWith(now);
    const held = clearsAll || shortensSearch ? inView() : undefined;
    if (!held) return onFilters(next);
    const before = held.getBoundingClientRect().top;
    flushSync(() => onFilters(next));
    // Some browsers have already held the page by now, so only what is left is scrolled.
    const moved = held.isConnected ? held.getBoundingClientRect().top - before : 0;
    if (moved) window.scrollBy({ top: moved, behavior: "instant" });
  }

  function inView(): HTMLElement | undefined {
    // The Library bar covers the foot of the screen, and a phone's keyboard lifts it.
    const end = document.querySelector(".library-bar.on")?.getBoundingClientRect().top ?? window.innerHeight;
    const onScreen = (el: HTMLElement) => {
      const { top, bottom } = el.getBoundingClientRect();
      return top < end && bottom > bannerFoot(el);
    };
    const detail = document.querySelector<HTMLElement>(".distillery-groups .detail");
    if (detail && onScreen(detail)) return detail;
    const rows = [...document.querySelectorAll<HTMLElement>("[id^='library-']")].filter(onScreen);
    return rows.find((row) => !isCovered(row)) ?? rows[0];
  }

  useEffect(() => {
    if (!openKey || filtersOpen) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") closeDetail();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [openKey, filtersOpen, phone]);

  return (
    <section className="panel library-panel" style={{ "--library-head-h": `${headHeight}px` } as CSSProperties}>
      <div ref={headTop} />
      {/* Holds the full height when what it shows shrinks. If the page below moved up, the header could grow and shrink forever. */}
      <header className={compact ? "library-head compact" : "library-head"} style={{ minHeight: fullHead.height }}>
        <div ref={head} className="library-head-shown">
          <div className="library-title">
            <h1>The Library</h1>
            <p className="count">
              {rows.length} expressions · {filtered.length} bottles
            </p>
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
          </div>
        </div>
      </header>
      {activeFilterCount({ ...filters, place: null }) > 0 ? (
        <div className="library-applied">
          <AppliedTray filters={filters} wheel={wheel} onChange={changeFilters} flagId={flagId} hidePlace />
        </div>
      ) : null}
      {nothingMatches ? (
        <div className="recovery">
          <p className="empty">No bottles match this combination.</p>
          <button type="button" className="bordered" onClick={onUndo} disabled={!canUndo}>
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
            onToggle={(key) => (openKey === key ? closeDetail() : openDetail(key))}
            picked={settled}
            pulseKey={pulseKey}
            landedKey={landedKey}
            lastPouredKey={markedKey}
            {...actions}
          />
        ))}
      </div>
      <p className="live" aria-live="polite">{announce}</p>
      <LibraryBar
        headerGone={headerGone}
        search={filters.search}
        onSearch={(search) => changeFilters({ ...filters, search })}
        pool={pool.length}
        onPick={makePick}
      />
      {filtersOpen ? (
        <FilterDrawer
          filters={filters}
          wheel={wheel}
          onChange={changeFilters}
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
          <Filters bottles={bottles} wheel={wheel} filters={filters} onChange={changeFilters} showStatus showGeo />
        </FilterDrawer>
      ) : null}
    </section>
  );
}
