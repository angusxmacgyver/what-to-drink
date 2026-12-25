import { pct } from "./analytics";
import type { FamilyPart, SubgroupPart, WheelPart } from "./cellarWheel";
import { wheelColorClass } from "./colors";
import type { WheelLevel } from "./wheel";

/** The Share at which an outer wedge reaches its Family's full color. At 100% these rings would look washed out. */
const FULL_COLOR_SHARE = { subgroup: 0.65, descriptor: 0.45 };

/** In Vs cellar, how far above the cellar's Share full color is reached. One scale for every ring, so a gap looks the same anywhere. */
const FULL_COLOR_GAP = 0.4;

/** A Family some bottle carries is always in full color, as on the Library's wheels, so it is the key to the rings outside it. */
const strengthOf = (level: WheelLevel, share: number) =>
  level === "family" ? Number(share > 0) : Math.min(1, share / FULL_COLOR_SHARE[level]);

/**
 * One wedge, in degrees clockwise from the top. `strength` is how far it is from the page color to its Family's, 0 to 1.
 * `id` is its own name after its parents', so it holds when the counts change.
 */
export type Wedge = WheelPart & {
  id: string;
  parent: string;
  level: WheelLevel;
  colorClass: string;
  strength: number;
  /** With a Producer picked, what its numbers add, such as "Cellar: 58%". */
  cellarText?: string;
  start: number;
  end: number;
};

/**
 * Every wedge, each Family followed by its own. A Subgroup is as wide as its drawn Descriptors, or one Descriptor when
 * it has none. A Phone has no room for Descriptors, so it leaves them out and gives every Subgroup one width.
 */
export function wedges(families: FamilyPart[], phone = false): Wedge[] {
  const slotsOf = (subgroup: SubgroupPart) => (phone ? 1 : Math.max(1, subgroup.descriptors.length));
  const slotsIn = (subgroups: SubgroupPart[]) => subgroups.reduce((sum, subgroup) => sum + slotsOf(subgroup), 0);
  const slot = 360 / slotsIn(families.flatMap((family) => family.subgroups));
  const drawn: Wedge[] = [];
  let at = 0;
  for (const family of families) {
    const add = (level: WheelLevel, parent: string, { name, count, share, carriers }: WheelPart, slots: number) => {
      const id = `${parent} > ${name}`;
      drawn.push({
        id,
        parent,
        name,
        count,
        share,
        carriers,
        level,
        colorClass: wheelColorClass(family.color),
        strength: strengthOf(level, share),
        start: at * slot,
        end: (at + slots) * slot,
      });
      return id;
    };
    const familyId = add("family", "", family, slotsIn(family.subgroups));
    for (const subgroup of family.subgroups) {
      const subgroupId = add("subgroup", familyId, subgroup, slotsOf(subgroup));
      const first = at;
      if (!phone) {
        for (const descriptor of subgroup.descriptors) {
          add("descriptor", subgroupId, descriptor, 1);
          at += 1;
        }
      }
      at = first + slotsOf(subgroup);
    }
  }
  return drawn;
}

/**
 * A Producer's wedges with the cellar's Share added. In Vs cellar they are filled by how far they are above it, and blank at or below it.
 * `cellar` is the same wheel drawn for the cellar, so the two match wedge for wedge.
 */
export function setAgainstCellar(drawn: Wedge[], cellar: Wedge[], { vsCellar, openOnly }: { vsCellar: boolean; openOnly: boolean }): Wedge[] {
  return drawn.map((wedge, i) => {
    const gap = wedge.share - cellar[i].share;
    return {
      ...wedge,
      cellarText: `${openOnly ? "Open bottles in the cellar" : "Cellar"}: ${pct(cellar[i].share)}`,
      strength: vsCellar ? Math.min(1, Math.max(0, gap / FULL_COLOR_GAP)) : wedge.strength,
    };
  });
}

/** The wedge an arrow key goes to: round the ring, in to the parent, or out to the first of its own. */
export function wedgeToward(key: string, from: Wedge, drawn: Wedge[]): Wedge | undefined {
  if (key === "ArrowUp") return drawn.find(({ id }) => id === from.parent);
  if (key === "ArrowDown") return drawn.find(({ parent }) => parent === from.id);
  const step = { ArrowLeft: -1, ArrowRight: 1 }[key];
  if (!step) return undefined;
  const ring = drawn.filter(({ level }) => level === from.level);
  return ring[(ring.indexOf(from) + step + ring.length) % ring.length];
}

type ThemeColors = { page: string; wedge: Record<string, string> };

/** The colors in theme.css that wedges are mixed from. A test keeps the two the same. */
export const WHEEL_COLORS: Record<"dark" | "light", ThemeColors> = {
  dark: {
    page: "#1c1c1c",
    wedge: {
      "wheel-yellow": "#e0c04a",
      "wheel-orange": "#f0934a",
      "wheel-violet": "#b79bf5",
      "wheel-green": "#7cc254",
      "wheel-blue": "#6db0f2",
      "wheel-grey": "#a9b4ba",
      "wheel-brown": "#cf9c69",
      "wheel-red": "#f58079",
      "wheel-neutral": "#b9b6ae",
    },
  },
  light: {
    page: "#ffffff",
    wedge: {
      "wheel-yellow": "#6b5900",
      "wheel-orange": "#97450f",
      "wheel-violet": "#5b37a6",
      "wheel-green": "#33641a",
      "wheel-blue": "#1d5a96",
      "wheel-grey": "#4f595e",
      "wheel-brown": "#6f451c",
      "wheel-red": "#a12428",
      "wheel-neutral": "#44584d",
    },
  },
};

const channels = (hex: string) => [1, 3, 5].map((at) => parseInt(hex.slice(at, at + 2), 16) / 255);

/** Black or white, whichever has more contrast on a wedge of this strength. The better one is always at least 4.5:1. */
export function nameColor(theme: "dark" | "light", colorClass: string, strength: number): string {
  const { page, wedge } = WHEEL_COLORS[theme];
  const from = channels(page);
  const [r, g, b] = channels(wedge[colorClass])
    .map((channel, i) => from[i] + (channel - from[i]) * strength)
    .map((channel) => (channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4));
  const light = 0.2126 * r + 0.7152 * g + 0.0722 * b + 0.05;
  return light / 0.05 > 1.05 / light ? "#000000" : "#ffffff";
}
