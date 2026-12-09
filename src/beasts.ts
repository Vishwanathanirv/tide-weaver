/**
 * Creatures of the world you can surf on. Each realm has its own: a dragon asleep on the sea bed and
 * sharks under the swell, boats on the water, a sand worm arching out of the dunes, an airship over
 * the city, an ice whale in the Glass Reach, a lantern ray in the Hollow.
 * Dive onto one from above (or run into the low end of one that stands above the ground) and the board
 * locks on to its back; hold to stay on, let go to leap off. Where they lie is a pure function of the seed.
 */

export type BeastKind = "dragon" | "shark" | "boat" | "worm" | "airship" | "whale" | "ray";

export interface Beast {
  kind: BeastKind;
  x0: number;
  x1: number;
  /** Height of its back every BEAST_STEP from x0. */
  pts: number[];
  /** Lies under the water: the rider is underwater while on it. */
  sub: boolean;
}

export const BEAST_STEP = 40;
/** How far above its deck a boat's mast reaches (it knocks a flier out of the sky). */
export const MAST_H = 300;

export const BEAST_NAME: Record<BeastKind, string> = {
  dragon: "the Sea Dragon",
  shark: "a shark",
  boat: "a boat",
  worm: "the Sand Worm",
  airship: "an airship",
  whale: "the Ice Whale",
  ray: "a lantern ray",
};

/** The most the dragon can hold the rider down: its back lies about this far under the surface. */
const MAX_DEPTH = 420;

export function beastY(b: Beast, x: number): number {
  const f = (x - b.x0) / BEAST_STEP;
  const i = Math.floor(f);
  if (i < 0) return b.pts[0];
  if (i >= b.pts.length - 1) return b.pts[b.pts.length - 1];
  const u = f - i;
  return b.pts[i] * (1 - u) + b.pts[i + 1] * u;
}

export const beastSlope = (b: Beast, x: number): number => (beastY(b, x + 8) - beastY(b, x - 8)) / 16;

/** Lay a creature of this kind from x0 over len, riding on `ground` (the surface of the sea or the dunes). */
export function makeBeast(kind: BeastKind, x0: number, len: number, ground: (x: number) => number, rnd: () => number): Beast {
  const n = Math.max(3, Math.ceil(len / BEAST_STEP) + 1);
  const x1 = x0 + (n - 1) * BEAST_STEP;
  const ph = rnd() * 6;
  const pts: number[] = [];
  let top = -Infinity;
  if (kind === "boat") for (let i = 0; i < n; i++) top = Math.max(top, ground(x0 + i * BEAST_STEP));
  for (let i = 0; i < n; i++) {
    const x = x0 + i * BEAST_STEP;
    const u = i / (n - 1);
    const g = ground(x);
    const arch = Math.sin(Math.PI * u);
    let y: number;
    switch (kind) {
      case "dragon":
        y = g - 285 + 55 * Math.sin(u * Math.PI * 3 + ph) * Math.pow(arch, 0.5);
        y = Math.min(g - 130, Math.max(g - MAX_DEPTH + 40, y));
        break;
      case "shark":
        y = Math.min(g - 8, g - 42 + 28 * arch);
        break;
      case "boat":
        y = top + 34;
        break;
      case "worm":
        y = g + 36 + 250 * Math.pow(arch, 0.8);
        break;
      case "airship":
        y = g + 360 + 22 * Math.sin(u * Math.PI * 2 + ph);
        break;
      case "whale":
        y = g + 30 + 190 * Math.pow(arch, 1.2);
        break;
      default:
        y = g + 300 + 30 * Math.sin(u * Math.PI * 4 + ph);
    }
    pts.push(y);
  }
  return { kind, x0, x1, pts, sub: kind === "dragon" || kind === "shark" };
}

/** What lies in this stretch of one realm (0 tides, 1 dunes, 2 city, 3 glass, 4 hollow), or null. */
export function pickBeast(realm: number, rnd: () => number): { kind: BeastKind; len: number } | null {
  const r = rnd();
  const l = rnd();
  switch (realm) {
    case 0:
      if (r < 0.34) return { kind: "dragon", len: 1500 + l * 200 };
      if (r < 0.62) return { kind: "shark", len: 380 };
      if (r < 0.85) return { kind: "boat", len: 340 };
      return null;
    case 1:
      return r < 0.5 ? { kind: "worm", len: 1100 + l * 400 } : null;
    case 2:
      return r < 0.45 ? { kind: "airship", len: 760 } : null;
    case 3:
      return r < 0.5 ? { kind: "whale", len: 1200 + l * 300 } : null;
    default:
      return r < 0.5 ? { kind: "ray", len: 620 } : null;
  }
}
