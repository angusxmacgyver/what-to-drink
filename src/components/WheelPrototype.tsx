// PROTOTYPE — throwaway. Question: what should a bottle's Flavor Wheel look like?
//
// Three variants on the Library route, switched with ?variant=reference|petals|wedges
// or the bottom bar (dev builds only). Each draws one bottle's wheel in the list row
// (mini) and in the opened detail (detail, with text beneath).
//
// Intensity is a STAND-IN: the workbook has no strengths, so a term's intensity is
// how many of the bottle's own terms sit under it, relative to the strongest in the bottle.
import { createContext, useContext, useEffect, useState, type CSSProperties, type ReactNode } from "react";
import type { Bottle, WheelFamily } from "../types";
import { wheelColorClass } from "../lib/colors";
import { detailBottle } from "../lib/library";
import "./WheelPrototype.css";

export type WheelVariant = "reference" | "petals" | "wedges";

const VARIANTS: { key: WheelVariant; label: string }[] = [
  { key: "reference", label: "A · Reference rings" },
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
const R_SUB: [number, number] = [16, 58];
const R_DESC: [number, number] = [58, 108];
const R_FAM: [number, number] = [108, 124];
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

function ReferenceWheel({ levels, dense }: { levels: FamilyLevel[]; dense: boolean }) {
  return (
    <>
      {levels.map((fam, i) => {
        const a0 = familyStart(i);
        const a1 = a0 + 45;
        const n = fam.subgroups.length;
        return (
          <g key={fam.name}>
            <path d={band(R_FAM[0], R_FAM[1], a0, a1)} style={tint(fam.color, fam.intensity)} />
            {fam.subgroups.map((sub, j) => {
              if (!dense && sub.intensity <= 0) return null;
              const sa0 = a0 + (45 * j) / n;
              const sa1 = a0 + (45 * (j + 1)) / n;
              const m = sub.descriptors.length;
              return (
                <g key={sub.name}>
                  {dense || sub.intensity > 0 ? (
                    <path d={band(R_SUB[0], R_SUB[1], sa0, sa1)} style={tint(fam.color, sub.intensity)} />
                  ) : null}
                  {sub.descriptors.map((d, k) =>
                    dense ? (
                      <path
                        key={d.name}
                        d={band(R_DESC[0], R_DESC[1], sa0 + ((sa1 - sa0) * k) / m, sa0 + ((sa1 - sa0) * (k + 1)) / m)}
                        style={tint(fam.color, d.intensity)}
                      />
                    ) : null,
                  )}
                </g>
              );
            })}
          </g>
        );
      })}
    </>
  );
}

const petalId = (name: string) => `petal-${lower(name).replace(/[^a-z0-9]+/g, "-")}`;

/** Petal length and layer strength use a curve so that weak and strong read apart. */
const curve = (x: number) => Math.pow(x, 0.6);

function PetalWheel({ levels, dense }: { levels: FamilyLevel[]; dense: boolean }) {
  return (
    <>
      <defs>
        {levels.filter((fam) => fam.intensity > 0).map((fam) => (
          <radialGradient
            key={fam.name}
            id={petalId(fam.name)}
            gradientUnits="userSpaceOnUse"
            cx={C}
            cy={C}
            r={R_PETAL_MAX}
          >
            <stop offset="0" style={{ stopColor: `var(--wheel-${lower(fam.color)})`, stopOpacity: 0.3 }} />
            <stop offset="1" style={{ stopColor: `var(--wheel-${lower(fam.color)})`, stopOpacity: 1 }} />
          </radialGradient>
        ))}
      </defs>

      {/* Scale guides: the hub and the outer edge of a full petal. */}
      <circle cx={C} cy={C} r={R_PETAL_MIN - 1} style={{ fill: "var(--line)", opacity: 0.4 }} />
      <circle cx={C} cy={C} r={R_PETAL_MAX} fill="none" style={{ stroke: "var(--line)", opacity: 0.3 }} strokeDasharray="2 3" />

      {levels.map((fam, i) => {
        const a0 = familyStart(i);
        const a1 = a0 + 45;
        const mid = a0 + 22.5;
        const lit = fam.intensity > 0;
        const outer = lit ? R_PETAL_MIN + (R_PETAL_MAX - R_PETAL_MIN) * curve(fam.intensity) : 30;
        const n = fam.subgroups.length;
        const flip = Math.cos((mid * Math.PI) / 180) < 0;
        const labelR = R_PETAL_MIN + 6;
        return (
          <g key={fam.name}>
            <path
              d={band(R_PETAL_MIN, outer, a0, a1)}
              style={lit ? { fill: `url(#${petalId(fam.name)})`, opacity: 0.45 + 0.55 * fam.intensity } : { fill: "var(--line)", opacity: 0.25 }}
              stroke="rgba(0,0,0,0.25)"
              strokeWidth={0.8}
            />

            {fam.subgroups.map((sub, j) => {
              if (sub.intensity <= 0) return null;
              const sa0 = a0 + (45 * j) / n;
              const sa1 = a0 + (45 * (j + 1)) / n;
              const r = R_PETAL_MIN + (outer - R_PETAL_MIN) * curve(sub.intensity);
              return (
                <path
                  key={sub.name}
                  d={band(R_PETAL_MIN, r, sa0, sa1)}
                  style={{ fill: `var(--wheel-${lower(fam.color)})`, opacity: 0.35 + 0.65 * sub.intensity }}
                />
              );
            })}

            {lit && dense ? (
              <text
                transform={`rotate(${flip ? mid + 180 : mid} ${C} ${C})`}
                x={flip ? C - labelR : C + labelR}
                y={C + 3}
                textAnchor={flip ? "end" : "start"}
                className="ww-family-label"
              >
                {fam.name}
              </text>
            ) : null}

            {fam.subgroups.flatMap((sub, j) => {
              const sa0 = a0 + (45 * j) / n;
              const sa1 = a0 + (45 * (j + 1)) / n;
              const m = sub.descriptors.length;
              return sub.descriptors.map((d, k) => {
                const dm = sa0 + ((sa1 - sa0) * (k + 0.5)) / m;
                const [x, y] = polar(R_DOT, dm);
                if (!dense) return null;
                return d.intensity > 0 ? (
                  <circle
                    key={`${sub.name}|${d.name}`}
                    cx={x}
                    cy={y}
                    r={4.4}
                    style={{ fill: `var(--wheel-${lower(fam.color)})` }}
                    stroke="rgba(255,255,255,0.8)"
                    strokeWidth={0.8}
                  />
                ) : (
                  <circle key={`${sub.name}|${d.name}`} cx={x} cy={y} r={1.5} style={{ fill: "var(--line)" }} />
                );
              });
            })}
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

function TermList({ levels }: { levels: FamilyLevel[] }) {
  return (
    <dl className="ww-terms">
      {levels
        .filter((f) => f.intensity > 0)
        .map((fam) => (
          <div key={fam.name} className={wheelColorClass(fam.color)}>
            <dt>
              <strong>{fam.name}</strong> <span className="ww-share">{Math.round(fam.intensity * 100)}%</span>
            </dt>
            {fam.subgroups
              .filter((s) => s.intensity > 0)
              .map((sub) => {
                const lit = sub.descriptors.filter((d) => d.intensity > 0).map((d) => d.name);
                return (
                  <dd key={sub.name}>
                    {sub.name}
                    {lit.length ? `: ${lit.join(", ")}` : ""}
                  </dd>
                );
              })}
          </div>
        ))}
    </dl>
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
      <ReferenceWheel levels={levels} dense={dense} />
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
      {size === "detail" ? <TermList levels={levels} /> : null}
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
