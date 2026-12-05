/**
 * Boosts: coloured orbs hung above the ground. Each one helps against the Hunter or the dark, and
 * none of them changes the physics, so seeds and ghosts are unaffected.
 *
 * Gale: a rush of light and a push that opens the gap.
 * Veil: the Hunter is thrown far back.
 * Echo: for a while the Hunter chases a sound that is not you.
 *
 * Where they hang is a pure function of the slot number, so a run and its replay agree.
 */

export type BoostKind = "gale" | "veil" | "echo";
export const BOOST_KINDS: readonly BoostKind[] = ["gale", "veil", "echo"];

export const BOOST_FROM = 7000;
export const BOOST_EVERY = 5200;
export const BOOST_LIFT = 300;
export const BOOST_R = 150;
export const ECHO_FOR = 7;

export const BOOST_LABEL: Record<BoostKind, string> = { gale: "Gale", veil: "Veil", echo: "Echo" };
export const BOOST_RGB: Record<BoostKind, string> = { gale: "255,214,120", veil: "170,150,255", echo: "120,235,220" };

const mix = (n: number): number => {
  let h = (n | 0) ^ 0x9e3779b9;
  h = Math.imul(h ^ (h >>> 16), 0x85ebca6b);
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};

export interface Orb {
  slot: number;
  kind: BoostKind;
  x: number;
}

export function orbAt(slot: number): Orb {
  const s = Math.max(0, slot | 0);
  return {
    slot: s,
    kind: BOOST_KINDS[Math.floor(mix(s * 3 + 1) * BOOST_KINDS.length) % BOOST_KINDS.length],
    x: BOOST_FROM + s * BOOST_EVERY + (mix(s * 3 + 2) - 0.5) * 1800,
  };
}

/** The slots whose orbs can lie between x0 and x1. */
export function orbsIn(x0: number, x1: number, out: Orb[] = []): Orb[] {
  out.length = 0;
  const a = Math.max(0, Math.floor((x0 - BOOST_FROM - 1000) / BOOST_EVERY));
  const b = Math.max(-1, Math.floor((x1 - BOOST_FROM + 1000) / BOOST_EVERY));
  for (let s = a; s <= b; s++) {
    const o = orbAt(s);
    if (o.x >= x0 && o.x <= x1) out.push(o);
  }
  return out;
}

export interface BoostGain {
  light: number;
  score: number;
  /** Added to the Hunter's gap (only while it hunts). */
  gap: number;
  /** Seconds of lure. */
  echo: number;
}

export function gainOf(kind: BoostKind): BoostGain {
  switch (kind) {
    case "gale":
      return { light: 0.35, score: 300, gap: 700, echo: 0 };
    case "veil":
      return { light: 0.1, score: 200, gap: 1700, echo: 0 };
    case "echo":
      return { light: 0.1, score: 200, gap: 0, echo: ECHO_FOR };
  }
}

export function touches(o: Orb, orbY: number, px: number, py: number): boolean {
  const dx = px - o.x;
  const dy = py - orbY;
  return dx * dx + dy * dy <= BOOST_R * BOOST_R;
}
