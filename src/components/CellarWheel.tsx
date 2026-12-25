import { useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type KeyboardEvent } from "react";
import { pct } from "../lib/analytics";
import type { FamilyPart } from "../lib/cellarWheel";
import type { WheelLevel } from "../lib/wheel";
import { nameColor, wedges, wedgeToward, type Wedge } from "../lib/wheelDrawing";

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
const LEVEL_NAMES: Record<WheelLevel, string> = { family: "Family", subgroup: "Subgroup", descriptor: "Descriptor" };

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

/** A line round a wedge, over a wider one in the page color so it shows on any fill. */
function Outline({ wedge, kind }: { wedge: Wedge; kind: "pointed" | "chosen" | "focused" }) {
  return (
    <g className={`wheel-outline ${kind}`}>
      <path d={shape(wedge)} />
      <path d={shape(wedge)} />
    </g>
  );
}

/**
 * The whole Flavor Wheel, shaded by the Share of bottles that carry each part. A name too small to read is left out,
 * and the line above gives any wedge's name, count and Share. The wheel is one Tab stop, and the arrow keys move inside it.
 */
export function CellarWheel({ families, bottles }: { families: FamilyPart[]; bottles: number }) {
  const drawn = useMemo(() => wedges(families), [families]);
  const drawing = useRef<SVGSVGElement>(null);
  const [width, setWidth] = useState(VIEW);
  const [chosenId, setChosenId] = useState<string | null>(null);
  const [pointedId, setPointedId] = useState<string | null>(null);
  const [focusedId, setFocusedId] = useState<string | null>(null);
  /** Where Tab comes back in. */
  const [lastId, setLastId] = useState<string | null>(null);

  const wedgeAt = (id: string | null) => drawn.find((wedge) => wedge.id === id);
  const chosen = wedgeAt(chosenId);
  const pointed = wedgeAt(pointedId);
  const focused = wedgeAt(focusedId);
  const shown = pointed ?? focused ?? chosen;
  const tabStop = wedgeAt(lastId) ?? drawn[0];
  const total = `${bottles} ${bottles === 1 ? "bottle" : "bottles"}`;

  useLayoutEffect(() => {
    const svg = drawing.current!;
    const measure = () => setWidth(svg.getBoundingClientRect().width || VIEW);
    measure();
    const observer = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(measure);
    observer?.observe(svg);
    return () => observer?.disconnect();
  }, []);

  useEffect(() => {
    const onKey = (event: globalThis.KeyboardEvent) => {
      if (event.key === "Escape") setChosenId(null);
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, []);

  const choose = (id: string) => setChosenId((current) => (current === id ? null : id));
  const onKeyDown = (event: KeyboardEvent, wedge: Wedge) => {
    if (event.key === "Enter" || event.key === " ") choose(wedge.id);
    else if (!event.key.startsWith("Arrow")) return;
    // An arrow with nowhere to go still must not scroll the page.
    event.preventDefault();
    const next = wedgeToward(event.key, wedge, drawn);
    if (next) (drawing.current!.children[drawn.indexOf(next)] as SVGGElement).focus();
  };

  return (
    <div>
      <p className="wheel-reading">
        {shown
          ? `${shown.name}: ${shown.count} of ${total} (${pct(shown.share)})`
          : "Point at a wedge, or choose one, to see its count and Share."}
      </p>
      <svg ref={drawing} className="cellar-wheel" viewBox={`${-VIEW / 2} ${-VIEW / 2} ${VIEW} ${VIEW}`} role="listbox" aria-label="Cellar wheel">
        {drawn.map((wedge) => {
          const { id, name, level, count, share, colorClass, strength } = wedge;
          const size = nameSize(wedge);
          const colors = { "--name-dark": nameColor("dark", colorClass, strength), "--name-light": nameColor("light", colorClass, strength) };
          return (
            <g
              key={id}
              className={colorClass}
              role="option"
              aria-label={`${name}, ${LEVEL_NAMES[level]}, ${count} of ${total}, ${pct(share)}`}
              aria-selected={wedge === chosen}
              tabIndex={wedge === tabStop ? 0 : -1}
              onClick={() => choose(id)}
              onKeyDown={(event) => onKeyDown(event, wedge)}
              onPointerEnter={() => setPointedId(id)}
              onPointerLeave={() => setPointedId(null)}
              onFocus={(event) => {
                setLastId(id);
                // A click focuses too, but only the keyboard needs the ring.
                if (event.currentTarget.matches(":focus-visible")) setFocusedId(id);
              }}
              onBlur={() => setFocusedId(null)}
            >
              <path d={shape(wedge)} style={{ fill: `color-mix(in srgb, var(--family-color) ${strength * 100}%, var(--page))` }} />
              {(size * width) / VIEW >= SMALLEST_NAME ? (
                <text {...nameAt(wedge)} dy="0.35em" fontSize={size} style={colors as CSSProperties}>
                  {name}
                </text>
              ) : null}
            </g>
          );
        })}
        {pointed ? <Outline wedge={pointed} kind="pointed" /> : null}
        {chosen ? <Outline wedge={chosen} kind="chosen" /> : null}
        {focused ? <Outline wedge={focused} kind="focused" /> : null}
      </svg>
    </div>
  );
}
