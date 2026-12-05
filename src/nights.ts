/**
 * Nights: a seven-night campaign in Journey mode. Each night asks for one thing in a single run,
 * and the ending depends on how you got away: hiding, outrunning, or being found. Pure data and
 * rules; nothing here touches the physics.
 */

export type NightGoal = "km" | "escape" | "boost" | "hide";

export interface Night {
  name: string;
  goal: NightGoal;
  n: number;
  /** The ask, as one line. */
  ask: string;
}

export const NIGHTS: readonly Night[] = [
  { name: "First dark", goal: "km", n: 2, ask: "Ride 2 km in one run" },
  { name: "Listening", goal: "escape", n: 1, ask: "Lose the Hunter once" },
  { name: "Borrowed light", goal: "boost", n: 2, ask: "Catch 2 boosts in one run" },
  { name: "Under the surface", goal: "hide", n: 1, ask: "Let the Hunter pass over you" },
  { name: "The long way", goal: "km", n: 5, ask: "Ride 5 km in one run" },
  { name: "Two hunts", goal: "escape", n: 2, ask: "Lose the Hunter twice in one run" },
  { name: "Last night", goal: "km", n: 7, ask: "Ride 7 km in one run" },
];

export interface NightsSave {
  /** Nights finished, 0 to 7. */
  done: number;
  /** Over the whole campaign: times it passed over you, times it lost you, times it found you. */
  hid: number;
  outran: number;
  caught: number;
}

export const freshNights = (): NightsSave => ({ done: 0, hid: 0, outran: 0, caught: 0 });

const count = (v: unknown, max: number): number => (typeof v === "number" && Number.isFinite(v) ? Math.min(max, Math.max(0, Math.floor(v))) : 0);

export function cleanNights(raw: unknown): NightsSave {
  if (!raw || typeof raw !== "object") return freshNights();
  const r = raw as Record<string, unknown>;
  return { done: count(r.done, NIGHTS.length), hid: count(r.hid, 9999), outran: count(r.outran, 9999), caught: count(r.caught, 9999) };
}

export interface NightRun {
  km: number;
  hid: number;
  outran: number;
  boosts: number;
  caught: boolean;
}

export const nightMet = (n: Night, r: NightRun): boolean => {
  switch (n.goal) {
    case "km":
      return r.km >= n.n;
    case "escape":
      return r.hid + r.outran >= n.n;
    case "boost":
      return r.boosts >= n.n;
    case "hide":
      return r.hid >= n.n;
  }
};

export const campaignDone = (s: NightsSave): boolean => s.done >= NIGHTS.length;

/** Applies one run. Returns true if the current night was finished by it. */
export function applyRun(s: NightsSave, r: NightRun): boolean {
  s.hid += r.hid;
  s.outran += r.outran;
  if (r.caught) s.caught++;
  if (campaignDone(s)) return false;
  if (!nightMet(NIGHTS[s.done], r)) return false;
  s.done++;
  return true;
}

export type Ending = "unseen" | "outrun" | "found";

export function endingOf(s: NightsSave): Ending {
  if (s.caught > s.hid + s.outran) return "found";
  return s.hid >= s.outran ? "unseen" : "outrun";
}

export const ENDINGS: Record<Ending, { title: string; line: string }> = {
  unseen: { title: "Unseen", line: "You stayed beneath it until it forgot the sound of you. The sand keeps your trail and tells no one." },
  outrun: { title: "Outrun", line: "You never hid. You kept the board in the air and the dark behind you, and morning found you moving." },
  found: { title: "Found", line: "It had you more often than not, and still you rode again. At dawn it sits down beside the road and waits." },
};
