/**
 * Adaptive ground: the hills widen or tighten a little from how the last runs went. Two early
 * endings in a row ease the ground; two long rides in a row sharpen it. Today's ride never adapts,
 * and a ghost carries the temper it was recorded on, so a replay is exact.
 */

export const TEMPER_STEP = 0.2;
export const EARLY_KM = 2.5;
export const LONG_KM = 6;

export interface Temper {
  /** -1 gentler, 0 as drawn, 1 sharper. */
  t: number;
  early: number;
  long: number;
}

export const freshTemper = (): Temper => ({ t: 0, early: 0, long: 0 });

const small = (v: unknown, lo: number, hi: number): number => (typeof v === "number" && Number.isFinite(v) ? Math.min(hi, Math.max(lo, Math.round(v))) : 0);

export function cleanTemper(raw: unknown): Temper {
  if (!raw || typeof raw !== "object") return freshTemper();
  const r = raw as Record<string, unknown>;
  return { t: small(r.t, -1, 1), early: small(r.early, 0, 2), long: small(r.long, 0, 2) };
}

/** Scales the realm ground; 1 at temper 0. */
export const temperScale = (t: number): number => 1 + TEMPER_STEP * Math.max(-1, Math.min(1, Math.round(t)));

/** Applies one finished run. Returns the change in temper (-1, 0 or 1). */
export function temperRun(s: Temper, km: number): number {
  if (km < EARLY_KM) {
    s.early++;
    s.long = 0;
  } else if (km >= LONG_KM) {
    s.long++;
    s.early = 0;
  } else {
    s.early = 0;
    s.long = 0;
  }
  let d = 0;
  if (s.early >= 2 && s.t > -1) d = -1;
  else if (s.long >= 2 && s.t < 1) d = 1;
  if (s.early >= 2 || s.long >= 2) {
    s.early = 0;
    s.long = 0;
  }
  s.t += d;
  return d;
}
