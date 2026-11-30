// PROTOTYPE — throwaway. Question: what should a bottle's Flavor Wheel look like?
//
// Three variants on the Library route, switched with ?variant=reference|petals|wedges
// or the bottom bar (dev builds only). Each draws one bottle's wheel in the list row
// (mini) and in the opened detail. The wheel sits beside the shipped chips, never in place of them.
//
// Intensity is a STAND-IN: the workbook has no strengths, so a term's intensity is
// how many of the bottle's own terms sit under it, relative to the strongest in the bottle.
import { createContext, useContext, useEffect, useState, type CSSProperties, type ReactNode } from "react";
import type { Bottle, WheelFamily } from "../types";
import { detailBottle } from "../lib/library";
import "./WheelPrototype.css";

export type WheelVariant = "reference" | "petals" | "wedges";

const VARIANTS: { key: WheelVariant; label: string }[] = [
  { key: "reference", label: "A · Rings + data" },
  { key: "petals", label: "B · Petals" },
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
export type FamilyLevel = { name: string; color: string; intensity: number; subgroups: SubgroupLevel[] };

type Terms = Pick<Bottle, "wheelFamilies" | "wheelSubgroups" | "wheelDescriptors">;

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
const R_DOT = 116;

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

function RimLabel({ name, a0, a1, dim }: { name: string; a0: number; a1: number; dim: boolean }) {
  const mid = a0 + 22.5;
  const lower_half = Math.sin((mid * Math.PI) / 180) > 0; // run the text the readable way up
  const r = (R_FAM[0] + R_FAM[1]) / 2;
  const [sx, sy] = polar(r, lower_half ? a1 : a0);
  const [ex, ey] = polar(r, lower_half ? a0 : a1);
  const id = `rim-${lower(name).replace(/[^a-z0-9]+/g, "-")}`;
  return (
    <>
      <path id={id} d={`M${sx},${sy} A${r},${r} 0 0 ${lower_half ? 0 : 1} ${ex},${ey}`} fill="none" />
      <text className="ww-rim-label" dominantBaseline="central" style={{ opacity: dim ? 0.7 : 1 }}>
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
            {dense ? <RimLabel name={fam.name} a0={a0} a1={a1} dim={fam.intensity <= 0} /> : null}
          </g>
        );
      })}
    </>
  );
}

const petalId = (name: string) => `petal-${lower(name).replace(/[^a-z0-9]+/g, "-")}`;

/** Petal length and layer strength use a curve so that weak and strong read apart. */
const curve = (x: number) => Math.pow(x, 0.6);

/** Many small circles as one path, so a wheel of 241 descriptors stays a handful of nodes. */
function dotsPath(points: [number, number][], r: number): string {
  return points.map(([x, y]) => `M${x - r},${y} a${r},${r} 0 1,0 ${2 * r},0 a${r},${r} 0 1,0 ${-2 * r},0`).join(" ");
}

/**
 * The whole wheel is always there, dimmed in each Family's color: the full wedge with its
 * Subgroup dividers and a dot for every Descriptor. What the bottle has rides on top:
 * petal length is Family strength, a layer inside it is a Subgroup, a big dot a Descriptor.
 */
function PetalWheel({ levels, dense }: { levels: FamilyLevel[]; dense: boolean }) {
  return (
    <>
      {dense ? (
        <defs>
          {levels
            .filter((fam) => fam.intensity > 0)
            .map((fam) => (
              <radialGradient key={fam.name} id={petalId(fam.name)} gradientUnits="userSpaceOnUse" cx={C} cy={C} r={R_PETAL_MAX}>
                <stop offset="0" style={{ stopColor: `var(--wheel-${lower(fam.color)})`, stopOpacity: 0.3 }} />
                <stop offset="1" style={{ stopColor: `var(--wheel-${lower(fam.color)})`, stopOpacity: 1 }} />
              </radialGradient>
            ))}
        </defs>
      ) : null}

      {/* Scale guides: the hub and the outer edge of a full petal. */}
      <circle cx={C} cy={C} r={R_PETAL_MIN - 1} style={{ fill: "var(--line)", opacity: 0.4 }} />
      <circle cx={C} cy={C} r={R_PETAL_MAX} fill="none" style={{ stroke: "var(--line)", opacity: 0.3 }} strokeDasharray="2 3" />

      {levels.map((fam, i) => {
        const a0 = familyStart(i);
        const a1 = a0 + 45;
        const mid = a0 + 22.5;
        const lit = fam.intensity > 0;
        const color = `var(--wheel-${lower(fam.color)})`;
        const outer = R_PETAL_MIN + (R_PETAL_MAX - R_PETAL_MIN) * curve(fam.intensity);
        const n = fam.subgroups.length;
        const span = (j: number): [number, number] => [a0 + (45 * j) / n, a0 + (45 * (j + 1)) / n];
        const flip = Math.cos((mid * Math.PI) / 180) < 0;
        const labelR = R_PETAL_MIN + 6;

        const ghost = fam.subgroups.map((_, j) => band(R_PETAL_MIN, R_PETAL_MAX, ...span(j))).join(" ");

        const unlitDots: [number, number][] = [];
        const litDots: [number, number][] = [];
        fam.subgroups.forEach((sub, j) => {
          const [sa0, sa1] = span(j);
          const m = sub.descriptors.length;
          sub.descriptors.forEach((d, k) => {
            (d.intensity > 0 ? litDots : unlitDots).push(polar(R_DOT, sa0 + ((sa1 - sa0) * (k + 0.5)) / m));
          });
        });

        const layers = fam.subgroups.flatMap((sub, j) =>
          sub.intensity > 0
            ? [{ key: sub.name, intensity: sub.intensity, d: band(R_PETAL_MIN, R_PETAL_MIN + (outer - R_PETAL_MIN) * curve(sub.intensity), ...span(j)) }]
            : [],
        );

        return (
          <g key={fam.name}>
            <path d={ghost} style={{ fill: color, opacity: 0.16 }} stroke="rgba(128,128,128,0.35)" strokeWidth={dense ? 0.7 : 1.4} />
            <path d={dotsPath(unlitDots, 1.6)} style={{ fill: color, opacity: 0.45 }} />

            {lit ? (
              <path
                d={band(R_PETAL_MIN, outer, a0, a1)}
                style={dense ? { fill: `url(#${petalId(fam.name)})`, opacity: 0.45 + 0.55 * fam.intensity } : { fill: color, opacity: 0.5 + 0.5 * fam.intensity }}
                stroke="rgba(0,0,0,0.25)"
                strokeWidth={dense ? 0.8 : 1.4}
              />
            ) : null}

            {dense ? (
              layers.map((layer) => (
                <path key={layer.key} d={layer.d} style={{ fill: color, opacity: 0.35 + 0.65 * layer.intensity }} />
              ))
            ) : layers.length ? (
              <path d={layers.map((layer) => layer.d).join(" ")} style={{ fill: color, opacity: 0.9 }} />
            ) : null}

            {litDots.length ? (
              <path d={dotsPath(litDots, 4.4)} style={{ fill: color }} stroke="rgba(255,255,255,0.8)" strokeWidth={0.8} />
            ) : null}

            {dense ? (
              <text
                transform={`rotate(${flip ? mid + 180 : mid} ${C} ${C})`}
                x={flip ? C - labelR : C + labelR}
                y={C + 3}
                textAnchor={flip ? "end" : "start"}
                className="ww-family-label"
                style={{ opacity: lit ? 1 : 0.55 }}
              >
                {fam.name}
              </text>
            ) : null}
          </g>
        );
      })}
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
  if (!levels.some((f) => f.intensity > 0)) return null;
  // The list draws every collapsed row at once, so a small wheel stops at subgroups and skips descriptors.
  const dense = size === "detail";
  const drawn =
    variant === "reference" ? (
      <RingWheel levels={levels} dense={dense} />
    ) : variant === "petals" ? (
      <PetalWheel levels={levels} dense={dense} />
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
  return VARIANTS.some((x) => x.key === v) ? (v as WheelVariant) : "reference";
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
