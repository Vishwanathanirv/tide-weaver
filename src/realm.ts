/**
 * The Realms: the world changes character every 1.6 km. Each realm has its own ground (the shape
 * of the hills), its own palette, weather, landmarks and creatures. Everything here is a pure
 * function of the distance, so runs replay exactly.
 *
 * The five realms cycle: the Tides (swells), the Dunes (a long climb and a steep lee), the Rain
 * City (terraced rooftops and ramps), the Glass Reach (sharp ridges of ice) and, only for long
 * rides, the Hollow (round islands of ground under a sky of drifting lights).
 */

export const REALM_LEN = 16000;
/** Distance over which one realm melts into the next, centred on the boundary. */
export const REALM_BLEND = 1600;

export type Weather = "spray" | "sand" | "rain" | "snow" | "motes";

export interface RealmDef {
  id: "tides" | "dunes" | "city" | "glass" | "hollow";
  name: string;
  weather: Weather;
}

export const REALMS: readonly RealmDef[] = [
  { id: "tides", name: "The Tides", weather: "spray" },
  { id: "dunes", name: "The Dunes", weather: "sand" },
  { id: "city", name: "The Rain City", weather: "rain" },
  { id: "glass", name: "The Glass Reach", weather: "snow" },
  { id: "hollow", name: "The Hollow", weather: "motes" },
];
export const REALM_COUNT = REALMS.length;

export interface RealmMix {
  /** The realm you are in, the one it melts into, and how far along the melt is (0 to 1). */
  a: number;
  b: number;
  k: number;
}

export const makeMix = (): RealmMix => ({ a: 0, b: 0, k: 0 });

const smooth = (t: number): number => t * t * (3 - 2 * t);

/** Which realm sits in each slot of the cycle. The Tides always open the ride and the Hollow always closes the first lap; the three between them change with the seed. */
let ORDER: number[] = [0, 1, 2, 3, 4];
export function setRealmOrder(seed: number | null): void {
  ORDER = [0, 1, 2, 3, 4];
  if (seed === null) return;
  let a = (seed ^ 0x85ebca6b) >>> 0;
  const next = (): number => {
    a = (Math.imul(a ^ (a >>> 13), 3266489917) + 0x27d4eb2f) >>> 0;
    return a / 4294967296;
  };
  for (let i = 3; i > 1; i--) {
    const j = 1 + Math.floor(next() * i);
    [ORDER[i], ORDER[j]] = [ORDER[j], ORDER[i]];
  }
  for (let i = 3; i > 1; i--) {
    const j = 1 + Math.floor(next() * i);
    [ORDER[i], ORDER[j]] = [ORDER[j], ORDER[i]];
  }
}
export const realmOrder = (): readonly number[] => ORDER;

/** Which realms are mixed at x. Fills `out` and returns it. */
export function realmAt(x: number, out: RealmMix = makeMix()): RealmMix {
  const half = REALM_BLEND / 2;
  const m = Math.round(Math.max(0, x) / REALM_LEN);
  const d = x - m * REALM_LEN;
  if (m >= 1 && Math.abs(d) < half) {
    out.a = ORDER[(m - 1) % REALM_COUNT];
    out.b = ORDER[m % REALM_COUNT];
    out.k = smooth((d + half) / REALM_BLEND);
    return out;
  }
  const r = ORDER[Math.floor(Math.max(0, x) / REALM_LEN) % REALM_COUNT];
  out.a = r;
  out.b = r;
  out.k = 0;
  return out;
}

/** d(k)/dx of the melt at x, for exact slopes. */
export function realmBlendSlope(x: number): number {
  const half = REALM_BLEND / 2;
  const m = Math.round(Math.max(0, x) / REALM_LEN);
  const d = x - m * REALM_LEN;
  if (m < 1 || Math.abs(d) >= half) return 0;
  const t = (d + half) / REALM_BLEND;
  return (6 * t * (1 - t)) / REALM_BLEND;
}

/** The weight of each realm at x (they sum to one) and, optionally, how each weight changes with x. */
export function realmWeights(x: number, w: number[], dw?: number[]): void {
  const mix = realmAt(x, SCRATCH);
  for (let i = 0; i < REALM_COUNT; i++) w[i] = 0;
  w[mix.a] += 1 - mix.k;
  w[mix.b] += mix.k;
  if (dw) {
    for (let i = 0; i < REALM_COUNT; i++) dw[i] = 0;
    const s = realmBlendSlope(x);
    dw[mix.a] -= s;
    dw[mix.b] += s;
  }
}

const SCRATCH = makeMix();
