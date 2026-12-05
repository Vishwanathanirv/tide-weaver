/**
 * Trials: short hand-set courses with one objective each, a time limit and a par. They are a
 * different way to play: no endless run, no light to nurse, just a task on a fixed wave and the
 * clock. One to three stars by finish time. Pure data and rules; the game wires the stats.
 */

export type TrialStat = "km" | "ring" | "perfect" | "streak" | "air" | "under" | "boost" | "escape" | "gem";

export interface Trial {
  id: string;
  name: string;
  /** The ask, as one line. */
  ask: string;
  stat: TrialStat;
  target: number;
  /** Seconds before the trial is lost. */
  limit: number;
  /** Finish at or under the first for three stars, the second for two. */
  par: [number, number];
  /** A Hunter starts close behind you. */
  hunt?: boolean;
  /** Boost orbs are hung on this course. */
  orbs?: boolean;
}

export const TRIALS: readonly Trial[] = [
  { id: "first-light", name: "First light", ask: "Ride 1.5 km", stat: "km", target: 1.5, limit: 60, par: [16, 24] },
  { id: "needle", name: "Needle", ask: "Fly through 8 rings", stat: "ring", target: 8, limit: 70, par: [30, 45] },
  { id: "skyline", name: "Skyline", ask: "Spend 12 seconds in the air", stat: "air", target: 12, limit: 80, par: [26, 40] },
  { id: "undertow", name: "Undertow", ask: "Spend 6 seconds under the surface", stat: "under", target: 6, limit: 80, par: [22, 36] },
  { id: "clean-hands", name: "Clean hands", ask: "Land 6 perfect dives in a row", stat: "streak", target: 6, limit: 90, par: [34, 55] },
  { id: "borrowed", name: "Borrowed light", ask: "Catch 3 boosts", stat: "boost", target: 3, limit: 90, par: [40, 60], orbs: true },
  { id: "run-for-it", name: "Run for it", ask: "Lose the Hunter", stat: "escape", target: 1, limit: 90, par: [30, 50], hunt: true },
  { id: "deep-pockets", name: "Deep pockets", ask: "Collect 6 deep gems", stat: "gem", target: 6, limit: 100, par: [45, 70] },
  { id: "the-hollow", name: "To the Hollow", ask: "Ride 6.6 km", stat: "km", target: 6.6, limit: 150, par: [70, 100] },
];

export const starsFor = (t: Trial, secs: number): number => (secs <= t.par[0] ? 3 : secs <= t.par[1] ? 2 : 1);

export interface TrialsSave {
  /** Best stars per trial, 0 to 3. */
  stars: number[];
  /** Best finish time per trial, in tenths of a second; 0 for none. */
  best: number[];
}

export const freshTrials = (): TrialsSave => ({ stars: TRIALS.map(() => 0), best: TRIALS.map(() => 0) });

const int = (v: unknown, hi: number): number => (typeof v === "number" && Number.isFinite(v) ? Math.min(hi, Math.max(0, Math.floor(v))) : 0);

export function cleanTrials(raw: unknown): TrialsSave {
  const r = raw && typeof raw === "object" ? (raw as Record<string, unknown>) : {};
  const a = Array.isArray(r.stars) ? r.stars : [];
  const b = Array.isArray(r.best) ? r.best : [];
  return { stars: TRIALS.map((_, i) => int(a[i], 3)), best: TRIALS.map((_, i) => int(b[i], 36000)) };
}

/** Records a finish; returns the stars now held and whether the time was a new best. */
export function recordTrial(s: TrialsSave, i: number, secs: number): { stars: number; fastest: boolean } {
  const t = TRIALS[i];
  const st = starsFor(t, secs);
  const tenths = Math.max(1, Math.round(secs * 10));
  const fastest = s.best[i] === 0 || tenths < s.best[i];
  if (fastest) s.best[i] = tenths;
  if (st > s.stars[i]) s.stars[i] = st;
  return { stars: s.stars[i], fastest };
}

export const totalStars = (s: TrialsSave): number => s.stars.reduce((a, b) => a + b, 0);

/** Which Trial follows i, or -1 at the end. */
export const nextTrial = (i: number): number => (i + 1 < TRIALS.length ? i + 1 : -1);

export const starText = (n: number): string => "★".repeat(n) + "☆".repeat(3 - n);
