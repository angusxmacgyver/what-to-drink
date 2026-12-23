import { useId } from "react";
import type { Bottle, WheelFamily } from "../types";
import { wheelColorClass } from "../lib/colors";
import { familyStrengths } from "../lib/wheel";

// Drawn in a 260 box. The proportions come from the prototype's radial picture.
const VIEW = 260;
const CENTER = VIEW / 2;
const R_HUB = 10.6;
const R_FIELD = 107.6;
const R_BAND = 124;
/** Where the large wheel's Family names sit on the band: top names read outward, bottom names inward. */
const R_LABEL_TOP = 113.3;
const R_LABEL_BOTTOM = 118.2;
/** Tuning knob: fill radius = strength ^ FILL_EXPONENT, so area tracks strength. 1 = linear. */
const FILL_EXPONENT = 0.5;
/** The family's color comes from its wheel class (see `.wheel-*` in styles/characteristics.css). */
const FAMILY_FILL = "var(--family-color)";
/** Faint enough for the Text color to be readable on it, in every Family's color. */
const UNLIT_BAND = 0.26;
/** The spokes and hub are gaps showing what is behind the wheel. Whatever fills a surface other than the page sets `--surface`. */
const SURFACE = "var(--surface, var(--page))";

const polar = (radius: number, degrees: number): [number, number] => {
  const a = (degrees * Math.PI) / 180;
  return [CENTER + radius * Math.cos(a), CENTER + radius * Math.sin(a)];
};

/** An annular sector from radius r0 to r1, between two angles in degrees. */
function sector(r0: number, r1: number, a0: number, a1: number): string {
  const large = a1 - a0 > 180 ? 1 : 0;
  const [ox0, oy0] = polar(r1, a0);
  const [ox1, oy1] = polar(r1, a1);
  const [ix1, iy1] = polar(r0, a1);
  const [ix0, iy0] = polar(r0, a0);
  return `M${ox0},${oy0} A${r1},${r1} 0 ${large} 1 ${ox1},${oy1} L${ix1},${iy1} A${r0},${r0} 0 ${large} 0 ${ix0},${iy0} Z`;
}

/** A Family's name, curved along its band and reading upright on both halves of the wheel. */
function FamilyLabel({ id, name, a0, a1 }: { id: string; name: string; a0: number; a1: number }) {
  const bottom = Math.sin((((a0 + a1) / 2) * Math.PI) / 180) > 0;
  const r = bottom ? R_LABEL_BOTTOM : R_LABEL_TOP;
  const [sx, sy] = polar(r, bottom ? a1 : a0);
  const [ex, ey] = polar(r, bottom ? a0 : a1);
  return (
    <>
      <path id={id} d={`M${sx},${sy} A${r},${r} 0 0 ${bottom ? 0 : 1} ${ex},${ey}`} fill="none" />
      <text className="wheel-picture-label">
        <textPath href={`#${id}`} startOffset="50%" textAnchor="middle">
          {name}
        </textPath>
      </text>
    </>
  );
}

/**
 * The bottle's Flavor Wheel as a picture: every Family drawn, faint when the bottle lacks it,
 * and a lit Family filled out from the hub by its strength. One shape per layer per Family,
 * plus one for the spokes and rim and one for the hub, so a long list of these stays light.
 * The large size also names each Family along its band; the small size names none.
 */
export function WheelPicture({ wheel, bottle, size }: { wheel: WheelFamily[]; bottle: Bottle; size: "small" | "large" }) {
  const labelId = useId().replace(/:/g, "");
  const families = familyStrengths(wheel, bottle);
  const share = 360 / families.length;
  const start = (i: number) => -90 + share * i;
  const spokes = families
    .map((_, i) => {
      const [x0, y0] = polar(R_HUB, start(i));
      const [x1, y1] = polar(R_BAND, start(i));
      return `M${x0},${y0} L${x1},${y1}`;
    })
    .join(" ");
  const rim = `M${CENTER - R_FIELD},${CENTER} a${R_FIELD},${R_FIELD} 0 1,0 ${2 * R_FIELD},0 a${R_FIELD},${R_FIELD} 0 1,0 ${-2 * R_FIELD},0`;

  return (
    <svg className="wheel-picture" viewBox={`0 0 ${VIEW} ${VIEW}`} role="img" aria-label="Flavor Wheel">
      {families.map((family, i) => {
        const a0 = start(i);
        const a1 = a0 + share;
        const ratio = family.lit ? Math.pow(family.strength, FILL_EXPONENT) : 0;
        return (
          <g key={family.name} className={`${wheelColorClass(family.color)} ${family.lit ? "lit" : "unlit"}`}>
            <path d={sector(R_HUB, R_FIELD, a0, a1)} style={{ fill: FAMILY_FILL, opacity: 0.2 }} />
            {family.lit ? (
              <path
                d={sector(R_HUB, R_HUB + (R_FIELD - R_HUB) * ratio, a0, a1)}
                style={{ fill: FAMILY_FILL, opacity: 0.6 + 0.4 * ratio }}
              />
            ) : null}
            <path d={sector(R_FIELD, R_BAND, a0, a1)} style={{ fill: FAMILY_FILL, opacity: family.lit ? 1 : UNLIT_BAND }} />
            {size === "large" ? <FamilyLabel id={`${labelId}-${i}`} name={family.name} a0={a0} a1={a1} /> : null}
          </g>
        );
      })}
      <path d={`${spokes} ${rim}`} fill="none" stroke={SURFACE} strokeWidth={1.8} />
      <circle cx={CENTER} cy={CENTER} r={R_HUB} style={{ fill: SURFACE }} />
    </svg>
  );
}
