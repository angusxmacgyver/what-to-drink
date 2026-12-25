import { useLayoutEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import type { FamilyPart } from "../lib/cellarWheel";
import type { WheelLevel } from "../lib/wheel";
import { nameColor, wedges, type Wedge } from "../lib/wheelDrawing";

/** The drawing is 760 across, so one unit is one pixel at full size. */
const VIEW = 760;
/** Each ring's edges, and the largest its names are written. */
const RINGS: Record<WheelLevel, { inner: number; outer: number; size: number }> = {
  family: { inner: 62, outer: 165, size: 17 },
  subgroup: { inner: 165, outer: 275, size: 13 },
  descriptor: { inner: 275, outer: 379, size: 11 },
};
/** Room between a name and its ring's edges. */
const PAD = 5;
/** Lettering, in parts of its size: how tall, and how wide a letter is on average. */
const LETTER_HEIGHT = 0.96;
const LETTER_WIDTH = 0.5;
const SMALLEST_NAME = 9;

const radians = (degrees: number) => (degrees * Math.PI) / 180;
const point = (radius: number, degrees: number) => `${radius * Math.sin(radians(degrees))},${-radius * Math.cos(radians(degrees))}`;

function shape({ level, start, end }: Wedge): string {
  const { inner, outer } = RINGS[level];
  // A whole ring would start and end at one point, which draws nothing.
  const stop = Math.min(end, start + 359.99);
  const large = stop - start > 180 ? 1 : 0;
  return `M${point(outer, start)} A${outer},${outer} 0 ${large} 1 ${point(outer, stop)} L${point(inner, stop)} A${inner},${inner} 0 ${large} 0 ${point(inner, start)} Z`;
}

/** The largest size, up to the ring's own, at which a name fits its wedge. A name runs inward from the outer edge, where a wedge is widest. */
function nameSize({ name, level, start, end }: Wedge): number {
  const { inner, outer, size } = RINGS[level];
  const letters = name.length * LETTER_WIDTH;
  const angle = radians(Math.min(end - start, 90));
  return Math.min(size, (outer - inner - 2 * PAD) / letters, (angle * (outer - PAD)) / (LETTER_HEIGHT + angle * letters));
}

/** Names read left to right on both halves of the wheel. */
function nameAt({ level, start, end }: Wedge) {
  const middle = (start + end) / 2;
  const edge = RINGS[level].outer - PAD;
  return middle < 180
    ? { x: edge, textAnchor: "end" as const, transform: `rotate(${middle - 90})` }
    : { x: -edge, textAnchor: "start" as const, transform: `rotate(${middle + 90})` };
}

/** The whole Flavor Wheel, shaded by the Share of bottles that carry each part. A name too small to read is left out. */
export function CellarWheel({ families }: { families: FamilyPart[] }) {
  const drawn = useMemo(() => wedges(families), [families]);
  const drawing = useRef<SVGSVGElement>(null);
  const [width, setWidth] = useState(VIEW);

  useLayoutEffect(() => {
    const svg = drawing.current!;
    const measure = () => setWidth(svg.getBoundingClientRect().width || VIEW);
    measure();
    const observer = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(measure);
    observer?.observe(svg);
    return () => observer?.disconnect();
  }, []);

  return (
    <svg ref={drawing} className="cellar-wheel" viewBox={`${-VIEW / 2} ${-VIEW / 2} ${VIEW} ${VIEW}`} role="img" aria-label="Cellar wheel">
      {drawn.map((wedge) => {
        const { name, level, colorClass, strength, start } = wedge;
        const size = nameSize(wedge);
        const colors = { "--name-dark": nameColor("dark", colorClass, strength), "--name-light": nameColor("light", colorClass, strength) };
        return (
          <g key={`${level} ${start} ${name}`} className={colorClass}>
            <path d={shape(wedge)} style={{ fill: `color-mix(in srgb, var(--family-color) ${strength * 100}%, var(--page))` }} />
            {(size * width) / VIEW >= SMALLEST_NAME ? (
              <text {...nameAt(wedge)} dy="0.35em" fontSize={size} style={colors as CSSProperties}>
                {name}
              </text>
            ) : null}
          </g>
        );
      })}
    </svg>
  );
}
