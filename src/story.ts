/**
 * The Lamp Road: one story told across the five realms. Every light in every world went out; the
 * rider carries the last one. A small voice, Ember, lives in the lamp. The Hush is what listens.
 *
 * Original text. Pure data and rules: nothing here touches the physics, and nothing here pauses the ride.
 */

export type Who = "" | "ember";

export interface Line {
  who: Who;
  text: string;
}

export interface Card {
  /** Small line over the title: "Chapter I". */
  no: string;
  title: string;
  sub: string;
}

export interface Beat {
  id: string;
  /** Distance in world units (10,000 to a kilometre) at which it plays. */
  at: number;
  lines: Line[];
  card?: Card;
  /** The last beat: the lamp is lit. */
  finale?: boolean;
}

const KM = 10000;
const L = (text: string, who: Who = ""): Line => ({ who, text });

export const BEATS: readonly Beat[] = [
  { id: "p", at: 600, lines: [L("The lamps went out. One world at a time."), L("One still burns. You carry it."), L("Keep moving. It listens.", "ember")] },
  { id: "c1", at: 0.55 * KM, card: { no: "Chapter I", title: "The Tides", sub: "The sea remembers the light" }, lines: [] },
  { id: "c1a", at: 0.95 * KM, lines: [L("Dive. The swell will carry us.", "ember")] },
  { id: "c1b", at: 1.3 * KM, lines: [L("Old rings. Lamp-posts, once. Pass through.", "ember")] },
  { id: "c2", at: 1.6 * KM, card: { no: "Chapter II", title: "The Dunes", sub: "Sand keeps no footprints" }, lines: [] },
  { id: "c2a", at: 1.95 * KM, lines: [L("It follows the thud of your board.", "ember")] },
  { id: "c2b", at: 2.4 * KM, lines: [L("Stay in the air. It loses you.", "ember")] },
  { id: "c3", at: 3.2 * KM, card: { no: "Chapter III", title: "The Rain City", sub: "Every window dark" }, lines: [] },
  { id: "c3a", at: 3.55 * KM, lines: [L("Go under. Nothing hears below.", "ember")] },
  { id: "c3b", at: 4.1 * KM, lines: [L("Cold lamps in the windows. Still ours.", "ember")] },
  { id: "c4", at: 4.8 * KM, card: { no: "Chapter IV", title: "The Glass Reach", sub: "Ice keeps every sound" }, lines: [] },
  { id: "c4a", at: 5.15 * KM, lines: [L("It is close. Closer than the dark.", "ember")] },
  { id: "c4b", at: 5.7 * KM, lines: [L("Do not stop now.", "ember")] },
  { id: "c5", at: 6.4 * KM, card: { no: "Chapter V", title: "The Hollow", sub: "Where the first lamp burned" }, lines: [] },
  { id: "c5a", at: 6.75 * KM, lines: [L("Lights drift here. They remember.", "ember")] },
  { id: "c5b", at: 7.2 * KM, lines: [L("Almost.", "ember")] },
  {
    id: "end",
    at: 7.7 * KM,
    finale: true,
    card: { no: "The Lamp Road", title: "Lit", sub: "Every world, one light" },
    lines: [L("Here."), L("The first lamp. Cold, but whole.", "ember"), L("Give it ours."), L("Light.", "ember")],
  },
];

export const BEAT_IDS: readonly string[] = BEATS.map((b) => b.id);

export interface StorySave {
  /** Beats already told. */
  seen: string[];
  /** Times the lamp was lit. */
  lit: number;
  /** Story on or off. */
  on: boolean;
}

export const freshStory = (): StorySave => ({ seen: [], lit: 0, on: true });

export function cleanStory(raw: unknown): StorySave {
  const r = (raw && typeof raw === "object" ? raw : {}) as Partial<StorySave>;
  const seen = Array.isArray(r.seen) ? r.seen.filter((s): s is string => typeof s === "string" && BEAT_IDS.includes(s)) : [];
  return {
    seen: [...new Set(seen)],
    lit: typeof r.lit === "number" && r.lit >= 0 && r.lit < 1e6 ? Math.floor(r.lit) : 0,
    on: r.on !== false,
  };
}

/** The next beat that is due at distance x and has not been told, saved or this run. */
export function dueBeat(x: number, seen: readonly string[], fired: ReadonlySet<string>): Beat | null {
  for (const b of BEATS) {
    if (b.at > x) break;
    if (!seen.includes(b.id) && !fired.has(b.id)) return b;
  }
  return null;
}

/** How long a line stays up: a base plus a little per word, so short lines are not rushed or long ones cut. */
export const lineSeconds = (l: Line): number => 1.9 + 0.3 * l.text.split(/\s+/).length;

/** Openers: a different first line every ride. Original sentences; none quotes anyone. */
const OPENERS: Line[][] = [
  [L("The lamps went out. One world at a time."), L("One still burns. You carry it."), L("Keep moving. It listens.", "ember")],
  [L("Something took the light from the far shore."), L("You kept a spark in your hood."), L("Ride. The dark is slow, not patient.", "ember")],
  [L("Every lamp in the dunes was lit once."), L("You remember the last one."), L("Go where it was.", "ember")],
  [L("No wind tonight. Make some."), L("The board hums when you mean it."), L("Mean it.", "ember")],
  [L("The road is older than the maps."), L("Your lamp is younger than the road."), L("Ride until they agree.", "ember")],
  [L("Dawn is a rumour out here."), L("Carry the rumour."), L("It gets heavier near the light.", "ember")],
  [L("They said the sand forgets."), L("It forgot the lamps, not you."), L("Ride loud enough to be remembered.", "ember")],
];

/** What each realm says when you enter it, and its two whispers. Chapters follow the realms in the order this ride draws them. */
const REALM_TALK = [
  { title: "The Tides", sub: "The sea remembers the light", lines: ["Dive. The swell will carry us.", "Old rings. Lamp-posts, once. Pass through."] },
  { title: "The Dunes", sub: "Sand keeps no footprints", lines: ["It follows the thud of your board.", "Stay in the air. It loses you."] },
  { title: "The Rain City", sub: "Every window dark", lines: ["Go under. Nothing hears below.", "Cold lamps in the windows. Still ours."] },
  { title: "The Glass Reach", sub: "Ice keeps every sound", lines: ["It is close. Closer than the dark.", "Do not stop now."] },
  { title: "The Hollow", sub: "Where the first lamp burned", lines: ["Lights drift here. They remember.", "Almost."] },
];
const ROMANS = ["I", "II", "III", "IV", "V"];

/** Draw this ride's opener, and name each chapter for the realm that actually comes there. */
export function rollStory(order: readonly number[], rand: () => number): void {
  (BEATS[0] as { lines: Line[] }).lines = OPENERS[Math.floor(rand() * OPENERS.length)];
  for (let n = 1; n <= 5; n++) {
    const talk = REALM_TALK[order[n - 1]];
    const card = BEATS.find((b) => b.id === `c${n}`);
    if (card?.card) card.card = { no: `Chapter ${ROMANS[n - 1]}`, title: talk.title, sub: talk.sub };
    const a = BEATS.find((b) => b.id === `c${n}a`);
    const b = BEATS.find((x) => x.id === `c${n}b`);
    if (a) a.lines = [L(talk.lines[0], "ember")];
    if (b) b.lines = [L(talk.lines[1], "ember")];
  }
}
