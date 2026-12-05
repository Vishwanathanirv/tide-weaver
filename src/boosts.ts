/**
 * Boosts: coloured orbs hung above the ground. Each one helps against the Hunter or the dark, and
 * none of them changes the physics, so seeds and ghosts are unaffected.
 *
 * Gale: a rush of light and a push that opens the gap.
 * Veil: the Hunter is thrown far back.
 * Echo: for a while the Hunter chases a sound that is not you.
 *
 * Hidden in the Hollow, far above the ground where only the sky route reaches, hang three Lamps
 * in every stretch. A Lamp is worth a great deal of flow and is counted in the save.
 *
 * Where they hang is a pure function of the slot number, so a run and its replay agree.
 */

export type BoostKind = "gale" | "veil" | "echo";
/** What an orb can be: a boost, or a Lamp of the Hollow. */
export type OrbKind = BoostKind | "lamp";
export const BOOST_KINDS: readonly BoostKind[] = ["gale", "veil", "echo"];

import { REALM_COUNT, REALM_LEN } from "./realm";

/** How high above the ground a Lamp hangs, and the radius that catches it. */
export const LAMP_LIFT = 1150;
export const LAMP_R = 230;
export const LAMP_SLOT = 1_000_000;

export const BOOST_FROM = 7000;
export const BOOST_EVERY = 5200;
export const BOOST_LIFT = 300;
export const BOOST_R = 150;
export const ECHO_FOR = 7;

export const BOOST_LABEL: Record<OrbKind, string> = { gale: "Gale", veil: "Veil", echo: "Echo", lamp: "Lamp" };
export const BOOST_RGB: Record<OrbKind, string> = { gale: "255,214,120", veil: "170,150,255", echo: "120,235,220", lamp: "255,244,176" };

const mix = (n: number): number => {
  let h = (n | 0) ^ 0x9e3779b9;
  h = Math.imul(h ^ (h >>> 16), 0x85ebca6b);
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};

export interface Orb {
  slot: number;
  kind: OrbKind;
  x: number;
  /** Height above the ground. */
  lift: number;
  /** Radius that catches it. */
  r: number;
}

export function orbAt(slot: number): Orb {
  const s = Math.max(0, slot | 0);
  return {
    slot: s,
    kind: BOOST_KINDS[Math.floor(mix(s * 3 + 1) * BOOST_KINDS.length) % BOOST_KINDS.length],
    x: BOOST_FROM + s * BOOST_EVERY + (mix(s * 3 + 2) - 0.5) * 1800,
    lift: BOOST_LIFT,
    r: BOOST_R,
  };
}

/** The three Lamps of Hollow stretch n: a fixed place each, nudged a little by n. */
export function lampAt(n: number, j: number): Orb {
  const base = n * REALM_COUNT * REALM_LEN + 4 * REALM_LEN;
  return { slot: LAMP_SLOT + n * 3 + j, kind: "lamp", x: base + REALM_LEN * (0.22 + 0.28 * j) + (mix(n * 7 + j + 500) - 0.5) * 1200, lift: LAMP_LIFT, r: LAMP_R };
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
  const period = REALM_COUNT * REALM_LEN;
  for (let n = Math.max(0, Math.floor((x0 - 4 * REALM_LEN) / period)); n * period + 4 * REALM_LEN <= x1; n++) {
    for (let j = 0; j < 3; j++) {
      const o = lampAt(n, j);
      if (o.x >= x0 && o.x <= x1) out.push(o);
    }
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

export function gainOf(kind: OrbKind): BoostGain {
  switch (kind) {
    case "lamp":
      return { light: 0.5, score: 1500, gap: 2000, echo: 0 };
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
  return dx * dx + dy * dy <= o.r * o.r;
}
