import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type KeyboardEvent } from "react";
import { pct } from "../lib/analytics";
import { shareText } from "../lib/cellarWheel";
import type { WheelLevel } from "../lib/wheel";
import { nameColor, wedgeToward, type Wedge } from "../lib/wheelDrawing";

/** The drawing is 760 across, so one unit is one pixel at full size. */
const VIEW = 760;
type Ring = { inner: number; outer: number; size: number };
/** Each ring's edges, and the largest its names are written. */
const RINGS: Record<WheelLevel, Ring> = {
  family: { inner: 62, outer: 165, size: 17 },
  subgroup: { inner: 165, outer: 275, size: 13 },
  descriptor: { inner: 275, outer: 379, size: 11 },
};
/** A Phone draws no Descriptors, so its two rings take their room, and the names stay readable. Here `size` is in screen pixels. */
const PHONE_RINGS: Record<WheelLevel, Ring> = {
  ...RINGS,
  family: { inner: 30, outer: 165, size: 14 },
  subgroup: { inner: 165, outer: 379, size: 13 },
};
/** Room between a name and its ring's edges. */
const PAD = 5;
/** How tall lettering is, in parts of its size. */
const LETTER_HEIGHT = 0.96;
/** Hanken Grotesk's letter widths, near enough, in parts of its size. The first pattern that fits a letter gives its width. */
const LETTER_WIDTHS: [RegExp, number][] = [
  [/ /, 0.25],
  [/[fijlrtI'.,-]/, 0.3],
  [/[MW]/, 0.9],
  [/[mw]/, 0.85],
  [/[A-Z&]/, 0.68],
  [/./, 0.55],
];
const SMALLEST_NAME = 9;
const LEVEL_NAMES: Record<WheelLevel, string> = { family: "Family", subgroup: "Subgroup", descriptor: "Descriptor" };

const radians = (degrees: number) => (degrees * Math.PI) / 180;
const point = (radius: number, degrees: number) => `${radius * Math.sin(radians(degrees))},${-radius * Math.cos(radians(degrees))}`;

function shape({ start, end }: Wedge, { inner, outer }: Ring): string {
  // A whole ring would start and end at one point, which draws nothing.
  const stop = Math.min(end, start + 359.99);
  const large = stop - start > 180 ? 1 : 0;
  return `M${point(outer, start)} A${outer},${outer} 0 ${large} 1 ${point(outer, stop)} L${point(inner, stop)} A${inner},${inner} 0 ${large} 0 ${point(inner, start)} Z`;
}

const lettersWide = (name: string) => [...name].reduce((sum, letter) => sum + LETTER_WIDTHS.find(([like]) => like.test(letter))![1], 0);

/** How wide a wedge is, in radians, as far as its name is concerned. */
const spread = ({ start, end }: Wedge) => radians(Math.min(end - start, 90));

/** The largest size, up to `most`, at which a name fits its wedge. The outer edge has the most room, so a name may have to sit against it. */
function nameSize(wedge: Wedge, { inner, outer }: Ring, most: number): number {
  const letters = lettersWide(wedge.name);
  const angle = spread(wedge);
  return Math.min(most, (outer - inner - 2 * PAD) / letters, (angle * (outer - PAD)) / (LETTER_HEIGHT + angle * letters));
}

/**
 * Names read left to right on both halves of the wheel, centered between their ring's edges. Where the wedge is too narrow
 * for that, a name moves outward just until its inner end fits.
 */
function nameAt(wedge: Wedge, { inner, outer }: Ring, size: number) {
  const turn = (wedge.start + wedge.end) / 2;
  const fits = (LETTER_HEIGHT * size) / spread(wedge) + (lettersWide(wedge.name) * size) / 2;
  const middle = Math.max((inner + outer) / 2, fits);
  return turn < 180 ? { x: middle, transform: `rotate(${turn - 90})` } : { x: -middle, transform: `rotate(${turn + 90})` };
}

/** A line round a wedge, over a wider one in the page color so it shows on any fill. */
function Outline({ d, kind }: { d: string; kind: "pointed" | "chosen" | "focused" }) {
  return (
    <g className={`wheel-outline ${kind}`}>
      <path d={d} />
      <path d={d} />
    </g>
  );
}

type Props = {
  drawn: Wedge[];
  phone: boolean;
  /** How many bottles are on the wheel. */
  bottles: number;
  chosen: Wedge | undefined;
  onChoose: (id: string | null) => void;
};

/**
 * The whole Flavor Wheel, each wedge as strong as it was worked out to be. A name too small to read is left out,
 * and the line above gives any wedge's name, count and Share. The wheel is one Tab stop, and the arrow keys move inside it.
 */
export function CellarWheel({ drawn, phone, bottles, chosen, onChoose }: Props) {
  const drawing = useRef<SVGSVGElement>(null);
  const [width, setWidth] = useState(VIEW);
  const [pointedId, setPointedId] = useState<string | null>(null);
  const [focusedId, setFocusedId] = useState<string | null>(null);
  /** Where Tab comes back in. */
  const [lastId, setLastId] = useState<string | null>(null);

  const scale = width / VIEW;
  const ringOf = ({ level }: Wedge) => (phone ? PHONE_RINGS : RINGS)[level];
  const shapeOf = (wedge: Wedge) => shape(wedge, ringOf(wedge));
  const wedgeAt = (id: string | null) => drawn.find((wedge) => wedge.id === id);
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
      if (event.key === "Escape") onChoose(null);
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [onChoose]);

  const choose = (id: string) => onChoose(chosen?.id === id ? null : id);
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
          ? `${shown.name}: ${shareText(shown, bottles)}`
          : phone
            ? "Choose a wedge to see its count."
            : "Point at a wedge, or choose one, to see its count and Share."}
      </p>
      <svg ref={drawing} className="cellar-wheel" viewBox={`${-VIEW / 2} ${-VIEW / 2} ${VIEW} ${VIEW}`} role="listbox" aria-label="Cellar wheel">
        {drawn.map((wedge) => {
          const { id, name, level, count, share, cellarText, colorClass, strength } = wedge;
          const ring = ringOf(wedge);
          const size = nameSize(wedge, ring, phone ? ring.size / scale : ring.size);
          const colors = { "--name-dark": nameColor("dark", colorClass, strength), "--name-light": nameColor("light", colorClass, strength) };
          return (
            <g
              key={id}
              className={colorClass}
              role="option"
              aria-label={`${name}, ${LEVEL_NAMES[level]}, ${count} of ${total}, ${pct(share)}${cellarText ? `. ${cellarText}` : ""}`}
              aria-selected={wedge === chosen}
              tabIndex={wedge === tabStop ? 0 : -1}
              onClick={() => choose(id)}
              onKeyDown={(event) => onKeyDown(event, wedge)}
              onPointerEnter={() => setPointedId(id)}
              onPointerLeave={() => setPointedId(null)}
              onFocus={(event) => {
                setLastId(id);
                // A click focuses too, but only the keyboard needs the ring.
                if (!event.currentTarget.matches(":focus-visible")) return;
                setFocusedId(id);
                // The line above follows the keyboard, until the pointer enters a wedge again.
                setPointedId(null);
              }}
              onBlur={() => setFocusedId(null)}
            >
              <path d={shapeOf(wedge)} style={{ fill: `color-mix(in srgb, var(--family-color) ${strength * 100}%, var(--page))` }} />
              {size * scale >= SMALLEST_NAME ? (
                <text {...nameAt(wedge, ring, size)} textAnchor="middle" dy="0.35em" fontSize={size} style={colors as CSSProperties}>
                  {name}
                </text>
              ) : null}
            </g>
          );
        })}
        {pointed ? <Outline d={shapeOf(pointed)} kind="pointed" /> : null}
        {chosen ? <Outline d={shapeOf(chosen)} kind="chosen" /> : null}
        {focused ? <Outline d={shapeOf(focused)} kind="focused" /> : null}
      </svg>
    </div>
  );
}
