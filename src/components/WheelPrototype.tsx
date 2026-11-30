// PROTOTYPE — throwaway. Question: what should a bottle's Flavor Wheel look like?
//
// Three variants on the Library route, switched with ?variant=radial|reference|wedges
// or the bottom bar (dev builds only). Each draws one bottle's wheel in the list row
// (mini) and in the opened detail. The wheel sits beside the shipped chips, never in place of them.
//
// Intensity is a STAND-IN: the workbook has no strengths, so a term's intensity is
// how many of the bottle's own terms sit under it, relative to the strongest in the bottle.
import { createContext, useContext, useEffect, useState, type CSSProperties, type ReactNode } from "react";
import type { Bottle, WheelFamily } from "../types";
import { detailBottle } from "../lib/library";
import "./WheelPrototype.css";

export type WheelVariant = "radial" | "reference" | "wedges";

const VARIANTS: { key: WheelVariant; label: string }[] = [
  { key: "radial", label: "A · Radial fill" },
  { key: "reference", label: "B · Rings + data" },
  { key: "wedges", label: "C · Family wedges" },
];

const DEV = import.meta.env.DEV;

// Drawn clockwise from the top, the order of the reference picture.
const PICTURE_ORDER = ["Cereal", "Fruity", "Floral", "Peaty", "Feinty", "Sulphury", "Woody", "Winey"];

const lower = (s: string) => s.trim().toLowerCase();
const rank = (name: string) => {
  const i = PICTURE_ORDER.findIndex((n) => lower(n) === lower(name));
  return i === -1 ? PICTURE_ORDER.length : i;
};

type DescriptorLevel = { name: string; intensity: number };
type SubgroupLevel = { name: string; intensity: number; descriptors: DescriptorLevel[] };
export type FamilyLevel = {
  name: string;
  color: string;
  intensity: number;
  /** Subgroups the bottle has, over all the Family's Subgroups: 0..1, not relative to anything else. */
  coverage: number;
  subgroups: SubgroupLevel[];
};

type Terms = Pick<Bottle, "wheelFamilies" | "wheelSubgroups" | "wheelDescriptors">;

/** A Subgroup the bottle merely lists weighs 0.5; descriptors under it add up to 0.5 more (3 or more = full). */
const subgroupWeight = (hits: number, listed: boolean) => {
  const descriptors = hits - (listed ? 1 : 0);
  if (hits === 0) return 0;
  return 0.5 + 0.5 * Math.min(descriptors / 3, 1);
};

/** Stand-in intensity model. Every value is 0..1, 1 meaning the bottle's strongest. */
export function wheelLevels(wheel: WheelFamily[], bottle: Terms): FamilyLevel[] {
  const fams = new Set(bottle.wheelFamilies.map(lower));
  const subs = new Set(bottle.wheelSubgroups.map(lower));
  const descs = new Set(bottle.wheelDescriptors.map(lower));

  const raw = [...wheel]
    .sort((a, b) => rank(a.name) - rank(b.name))
    .map((family) => ({
      name: family.name,
      color: family.color,
      subgroups: family.subgroups.map((sub) => {
        const descriptors = sub.descriptors.map((d) => ({ name: d, hit: descs.has(lower(d)) }));
        const hits = descriptors.filter((d) => d.hit).length + (subs.has(lower(sub.name)) ? 1 : 0);
        return { name: sub.name, hits, descriptors };
      }),
    }));

  const familyHits = (f: (typeof raw)[number]) =>
    f.subgroups.reduce((n, s) => n + s.hits, 0) + (fams.has(lower(f.name)) ? 1 : 0);
  const subMax = Math.max(1, ...raw.flatMap((f) => f.subgroups.map((s) => s.hits)));
  const famMax = Math.max(1, ...raw.map(familyHits));

  return raw.map((f) => ({
    name: f.name,
    color: f.color,
    intensity: familyHits(f) / famMax,
    coverage: f.subgroups.reduce((n, s) => n + subgroupWeight(s.hits, subs.has(lower(s.name))), 0) / f.subgroups.length,
    subgroups: f.subgroups.map((s) => ({
      name: s.name,
      intensity: s.hits / subMax,
      descriptors: s.descriptors.map((d) => ({ name: d.name, intensity: d.hit ? 1 : 0 })),
    })),
  }));
}

// Geometry in a 260 box. Subgroups sit innermost, descriptors in the middle band,
// families on the outer rim, as in the reference picture.
const C = 130;
const R_SUB: [number, number] = [16, 56];
const R_DESC: [number, number] = [60, 106];
const R_FAM: [number, number] = [110, 124];
const R_PETAL_MIN = 18;
const R_PETAL_MAX = 104;

function polar(r: number, deg: number): [number, number] {
  const a = (deg * Math.PI) / 180;
  return [C + r * Math.cos(a), C + r * Math.sin(a)];
}

function band(r0: number, r1: number, a0: number, a1: number): string {
  const large = a1 - a0 > 180 ? 1 : 0;
  const [ox0, oy0] = polar(r1, a0);
  const [ox1, oy1] = polar(r1, a1);
  const [ix1, iy1] = polar(r0, a1);
  const [ix0, iy0] = polar(r0, a0);
  return `M${ox0},${oy0} A${r1},${r1} 0 ${large} 1 ${ox1},${oy1} L${ix1},${iy1} A${r0},${r0} 0 ${large} 0 ${ix0},${iy0} Z`;
}

const familyStart = (i: number) => -90 + 45 * i;

function tint(color: string, intensity: number): CSSProperties {
  return intensity > 0
    ? { fill: `var(--wheel-${lower(color)})`, opacity: 0.2 + 0.8 * intensity }
    : { fill: "var(--line)", opacity: 0.35 };
}

const MIN_LIT_DEGREES = 1.8;

/** A lit subgroup is never so short it vanishes: its bar starts at a quarter of the ring. */
const subHeight = (intensity: number) => R_SUB[0] + (R_SUB[1] - R_SUB[0]) * (0.25 + 0.75 * curve(intensity));

function RimLabel({
  name,
  a0,
  a1,
  radius,
  className,
  dim,
}: {
  name: string;
  a0: number;
  a1: number;
  radius: number;
  className: string;
  dim: boolean;
}) {
  const mid = a0 + 22.5;
  const lower_half = Math.sin((mid * Math.PI) / 180) > 0; // run the text the readable way up
  const r = radius;
  const [sx, sy] = polar(r, lower_half ? a1 : a0);
  const [ex, ey] = polar(r, lower_half ? a0 : a1);
  const id = `rim-${lower(name).replace(/[^a-z0-9]+/g, "-")}`;
  return (
    <>
      <path id={id} d={`M${sx},${sy} A${r},${r} 0 0 ${lower_half ? 0 : 1} ${ex},${ey}`} fill="none" />
      <text className={className} dominantBaseline="central" style={{ opacity: dim ? 0.7 : 1 }}>
        <textPath href={`#${id}`} startOffset="50%" textAnchor="middle">
          {name}
        </textPath>
      </text>
    </>
  );
}

/**
 * The whole wheel, always: every Family, Subgroup, and Descriptor is drawn dimmed in its
 * Family's color, so the wheel reads as a wheel. What the bottle has sits on top, lit.
 * The rim lights by Family strength, a lit Subgroup is a bar whose height is its strength,
 * and a lit Descriptor fills its slice. Each Family is a few merged paths, not one per term,
 * so a list of hundreds of small wheels stays light.
 */
function RingWheel({ levels, dense }: { levels: FamilyLevel[]; dense: boolean }) {
  return (
    <>
      {levels.map((fam, i) => {
        const a0 = familyStart(i);
        const a1 = a0 + 45;
        const n = fam.subgroups.length;
        const color = `var(--wheel-${lower(fam.color)})`;
        const span = (j: number): [number, number] => [a0 + (45 * j) / n, a0 + (45 * (j + 1)) / n];

        const base = [
          band(R_FAM[0], R_FAM[1], a0, a1),
          ...fam.subgroups.map((_, j) => band(R_SUB[0], R_SUB[1], ...span(j))),
          band(R_DESC[0], R_DESC[1], a0, a1),
        ].join(" ");

        const litSubgroups = fam.subgroups
          .flatMap((sub, j) => (sub.intensity > 0 ? [band(R_SUB[0], subHeight(sub.intensity), ...span(j))] : []))
          .join(" ");

        const litDescriptors = fam.subgroups
          .flatMap((sub, j) => {
            const [sa0, sa1] = span(j);
            const m = sub.descriptors.length;
            return sub.descriptors.flatMap((d, k) => {
              if (d.intensity <= 0) return [];
              // A slice can be a degree wide, so a lit one is widened to stay visible.
              const slot = (sa1 - sa0) / m;
              const centre = sa0 + slot * (k + 0.5);
              const half = Math.max(slot, MIN_LIT_DEGREES) / 2;
              return [band(R_DESC[0], R_DESC[1], centre - half, centre + half)];
            });
          })
          .join(" ");

        return (
          <g key={fam.name}>
            <path d={base} style={{ fill: color, opacity: 0.2 }} stroke="rgba(128,128,128,0.4)" strokeWidth={dense ? 0.8 : 1.6} />
            {fam.intensity > 0 ? (
              <path d={band(R_FAM[0], R_FAM[1], a0, a1)} style={{ fill: color, opacity: 0.55 + 0.45 * fam.intensity }} />
            ) : null}
            {litSubgroups ? <path d={litSubgroups} style={{ fill: color, opacity: 0.95 }} /> : null}
            {litDescriptors ? <path d={litDescriptors} style={{ fill: color, opacity: 0.95 }} /> : null}
            {dense ? (
              <RimLabel name={fam.name} a0={a0} a1={a1} radius={(R_FAM[0] + R_FAM[1]) / 2} className="ww-rim-label" dim={fam.intensity <= 0} />
            ) : null}
          </g>
        );
      })}
    </>
  );
}

/** A curve so that weak and strong Subgroups read apart in the ring variant. */
const curve = (x: number) => Math.pow(x, 0.6);

// Radial fill, after the Google prototype's proportions, scaled to the 260 box.
const R_HUB = 10.6;
const R_FIELD = 107.6; // outer edge of the field; the colored band sits beyond it
const R_BAND = 124;
const R_LABEL_TOP = 113.3; // text baseline radius: top labels read outward from here
const R_LABEL_BOTTOM = 118.2; // bottom labels run the other way, so they read inward from here
const MIN_FAMILY_FILL = 0.1;
/** Tuning knob: fill radius = weight ^ FILL_EXPONENT. 1 = linear, 0.5 = area tracks weight. Adjust if it looks funky. */
const FILL_EXPONENT = 0.5;

function RadialLabel({ name, a0, a1 }: { name: string; a0: number; a1: number }) {
  const bottom = Math.sin(((a0 + 22.5) * Math.PI) / 180) > 0; // lower half runs counter-clockwise, upright
  const r = bottom ? R_LABEL_BOTTOM : R_LABEL_TOP;
  const [sx, sy] = polar(r, bottom ? a1 : a0);
  const [ex, ey] = polar(r, bottom ? a0 : a1);
  const id = `radial-label-${lower(name).replace(/[^a-z0-9]+/g, "-")}`;
  return (
    <>
      <path id={id} d={`M${sx},${sy} A${r},${r} 0 0 ${bottom ? 0 : 1} ${ex},${ey}`} fill="none" />
      <text className="ww-radial-label">
        <textPath href={`#${id}`} startOffset="50%" textAnchor="middle">
          {name}
        </textPath>
      </text>
    </>
  );
}

/**
 * Every Family is always a soft wedge, so the whole wheel is visible. Its fill grows out from
 * the hub by how many of the Family's Subgroups the bottle has, and deepens as it grows. The
 * band around the edge carries the Family name, full strength once the bottle has the Family.
 * Only white spokes divide the Families; nothing is outlined inside one.
 */
function RadialWheel({ levels, dense }: { levels: FamilyLevel[]; dense: boolean }) {
  const spokeWidth = dense ? 1.4 : 1.8;
  const spokes = levels
    .map((_, i) => {
      const [x0, y0] = polar(R_HUB, familyStart(i));
      const [x1, y1] = polar(R_BAND, familyStart(i));
      return `M${x0},${y0} L${x1},${y1}`;
    })
    .join(" ");
  return (
    <>
      {levels.map((fam, i) => {
        const a0 = familyStart(i);
        const a1 = a0 + 45;
        const lit = fam.intensity > 0;
        const ratio = lit ? Math.pow(Math.max(fam.coverage, MIN_FAMILY_FILL), FILL_EXPONENT) : 0;
        const color = `var(--wheel-${lower(fam.color)})`;
        return (
          <g key={fam.name}>
            <path d={band(R_HUB, R_FIELD, a0, a1)} style={{ fill: color, opacity: 0.2 }} />
            {lit ? (
              <path
                d={band(R_HUB, R_HUB + (R_FIELD - R_HUB) * ratio, a0, a1)}
                style={{ fill: color, opacity: 0.6 + 0.4 * ratio }}
              />
            ) : null}
            <path d={band(R_FIELD, R_BAND, a0, a1)} style={{ fill: color, opacity: lit ? 1 : 0.55 }} />
            {dense ? <RadialLabel name={fam.name} a0={a0} a1={a1} /> : null}
          </g>
        );
      })}
      <path d={spokes} fill="none" stroke="var(--card-bg)" strokeWidth={spokeWidth} />
      <circle cx={C} cy={C} r={R_FIELD} fill="none" stroke="var(--card-bg)" strokeWidth={spokeWidth} />
      <circle cx={C} cy={C} r={R_HUB} style={{ fill: "var(--card-bg)" }} />
    </>
  );
}

function WedgeWheel({ levels }: { levels: FamilyLevel[] }) {
  return (
    <>
      {levels.map((fam, i) => {
        const a0 = familyStart(i);
        return <path key={fam.name} d={band(R_PETAL_MIN, R_PETAL_MAX, a0, a0 + 45)} style={tint(fam.color, fam.intensity)} />;
      })}
    </>
  );
}

export function PrototypeWheel({
  wheel,
  bottles,
  size,
  variant,
}: {
  wheel: WheelFamily[];
  bottles: Bottle[];
  size: "mini" | "detail";
  variant: WheelVariant;
}) {
  const bottle = detailBottle(bottles);
  const levels = wheelLevels(wheel, bottle);
  // The list draws every collapsed row at once, so a small wheel stops at subgroups and skips descriptors.
  const dense = size === "detail";
  const drawn =
    variant === "reference" ? (
      <RingWheel levels={levels} dense={dense} />
    ) : variant === "radial" ? (
      <RadialWheel levels={levels} dense={dense} />
    ) : (
      <WedgeWheel levels={levels} />
    );
  return (
    <div className={`ww ww-${size}`}>
      <svg viewBox="0 0 260 260" role="img" aria-label={`Flavor Wheel for ${bottle.bottling}`}>
        {drawn}
      </svg>
    </div>
  );
}

// ---- Variant state and the switcher bar ----

type Ctx = { variant: WheelVariant | null };
const WheelVariantContext = createContext<Ctx>({ variant: null });

/** The active variant in dev builds, or null, which keeps the shipped chips. */
export function useWheelVariant(): WheelVariant | null {
  return useContext(WheelVariantContext).variant;
}

function readVariant(): WheelVariant {
  const v = new URLSearchParams(window.location.search).get("variant");
  return VARIANTS.some((x) => x.key === v) ? (v as WheelVariant) : "radial";
}

export function WheelPrototypeRoot({ children }: { children: ReactNode }) {
  const [variant, setVariant] = useState<WheelVariant>(readVariant);

  const choose = (next: WheelVariant) => {
    setVariant(next);
    const url = new URL(window.location.href);
    url.searchParams.set("variant", next);
    window.history.replaceState(null, "", url);
  };

  const step = (dir: 1 | -1) => {
    const i = VARIANTS.findIndex((v) => v.key === variant);
    choose(VARIANTS[(i + dir + VARIANTS.length) % VARIANTS.length].key);
  };

  useEffect(() => {
    if (!DEV) return;
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null;
      if (t && (t.matches("input, textarea, select, [contenteditable]") || t.isContentEditable)) return;
      if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
      e.preventDefault();
      step(e.key === "ArrowRight" ? 1 : -1);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [variant]);

  const current = VARIANTS.find((v) => v.key === variant);
  return (
    <WheelVariantContext.Provider value={{ variant: DEV ? variant : null }}>
      {children}
      {DEV ? (
        <div className="ww-switcher" role="group" aria-label="Wheel prototype variant">
          <button type="button" onClick={() => step(-1)} aria-label="Previous variant">
            ←
          </button>
          <span>{current?.label}</span>
          <button type="button" onClick={() => step(1)} aria-label="Next variant">
            →
          </button>
        </div>
      ) : null}
    </WheelVariantContext.Provider>
  );
}
