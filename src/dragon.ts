/**
 * Dragons: a golden serpent coils in the sky every few thousand metres. Fly into it and it takes you on
 * its back for a while: it holds you high, runs fast, pulls rings in and carries you through gates.
 * Hold to climb, let go to skim low. Where they coil is a pure function of the number, so a run and its replay agree.
 */

export const DRAGON_FROM = 3800;
export const DRAGON_EVERY = 7600;
export const DRAGON_LIFT = 340;
export const DRAGON_R = 230;
export const RIDE_TIME = 11;
/** Cruise speed on a dragon's back. */
export const RIDE_SPEED = 1550;

const mix = (n: number): number => {
  let h = (n | 0) ^ 0x7f4a7c15;
  h = Math.imul(h ^ (h >>> 16), 0x85ebca6b);
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};

export interface Dragon {
  n: number;
  x: number;
  /** Height above the ground. */
  lift: number;
}

export function dragonAt(n: number): Dragon {
  const k = Math.max(0, n | 0);
  return { n: k, x: DRAGON_FROM + k * DRAGON_EVERY + (mix(k * 5 + 1) - 0.5) * 1600, lift: DRAGON_LIFT + (mix(k * 5 + 2) - 0.5) * 160 };
}

export function dragonsIn(x0: number, x1: number, out: Dragon[] = []): Dragon[] {
  out.length = 0;
  const a = Math.max(0, Math.floor((x0 - DRAGON_FROM - 1000) / DRAGON_EVERY));
  const b = Math.max(-1, Math.floor((x1 - DRAGON_FROM + 1000) / DRAGON_EVERY));
  for (let n = a; n <= b; n++) {
    const d = dragonAt(n);
    if (d.x >= x0 && d.x <= x1) out.push(d);
  }
  return out;
}
