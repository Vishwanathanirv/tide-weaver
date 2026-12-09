/**
 * Beacons: a tall lantern every two kilometres. Passing one relights the spirit and makes it the checkpoint.
 * If the light fades before the next, the last beacon pulls you back once, with some light, instead of ending the ride.
 * Where they stand is a pure function of the number.
 */

export const BEACON_FROM = 15000;
export const BEACON_EVERY = 20000;
/** Light given when a beacon is passed, and the light you come back with. */
export const BEACON_GAIN = 0.45;
export const REVIVE_LIGHT = 0.6;
/** How tall the tower stands over the ground. */
export const BEACON_H = 460;

export const beaconX = (n: number): number => BEACON_FROM + Math.max(0, n | 0) * BEACON_EVERY;

/** The newest beacon at or before x, or -1 before the first. */
export const beaconIndexAt = (x: number): number => (x < BEACON_FROM ? -1 : Math.floor((x - BEACON_FROM) / BEACON_EVERY));

/** Beacons whose towers can be on screen between x0 and x1. */
export function beaconsIn(x0: number, x1: number, out: number[] = []): number[] {
  out.length = 0;
  const a = Math.max(0, Math.floor((x0 - BEACON_FROM) / BEACON_EVERY));
  for (let n = a; beaconX(n) <= x1; n++) if (beaconX(n) >= x0) out.push(n);
  return out;
}
