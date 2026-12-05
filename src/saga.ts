import type { Counter, Counters } from "./quests";

/**
 * The Voyage: eleven Cantos across the desert, each one a retelling of an old story (myth, epic, poem,
 * travel account, novel) set on the stretch of sand where the game already has a matching set-piece.
 *
 * Everything here is public domain. Lines inside quotation marks are the author's own words;
 * lines marked "after" are original sentences written for the game. Nothing in this file touches
 * physics: it only reads the run's counters and where the spirit is.
 */

export type SagaEvent = "wave" | "rune" | "moon" | "home";

export type Goal = { kind: "count"; counter: Counter; need: number } | { kind: "event"; event: SagaEvent };

export interface Relic {
  id: string;
  name: string;
}

export interface Canto {
  id: string;
  /** Where the Canto begins, in world units (10,000 to a kilometre). */
  from: number;
  title: string;
  /** Author and work, as printed under the epigraph. */
  source: string;
  /** The epigraph. A quotation, or an original line when the source says "after". */
  epigraph: string;
  /** Two or three sentences for the Voyage log. */
  tale: string;
  /** What to do here, in a few words. */
  ask: string;
  goal: Goal;
  relic: Relic;
}

const KM = 10000;

export const ROMAN = ["I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX", "X", "XI"] as const;

export const CANTOS: readonly Canto[] = [
  {
    id: "harbour",
    from: 0,
    title: "The Last Well",
    source: "FitzGerald, Rubaiyat of Omar Khayyam",
    epigraph: "Awake! for Morning in the Bowl of Night",
    tale: "The last well is behind you and the caravan road is only a rumour. You carry a lamp, and the dunes carry the rest.",
    ask: "Land 2 perfect dives",
    goal: { kind: "count", counter: "perfect", need: 2 },
    relic: { id: "lamp", name: "Well Lamp" },
  },
  {
    id: "charybdis",
    from: 0.3 * KM,
    title: "The Sand Vortex",
    source: "after The Thousand and One Nights, the Fisherman and the Jinni",
    epigraph: "The jar is open. Whatever was inside has stood up.",
    tale: "A jinni sat sealed in a jar for a thousand years and came out angry. The dunes keep a few of those. Ride the lip of the vortex and let it throw you.",
    ask: "Ride a sand vortex",
    goal: { kind: "count", counter: "whirl", need: 1 },
    relic: { id: "glass", name: "Vortex Glass" },
  },
  {
    id: "sirens",
    from: 0.9 * KM,
    title: "The Singing Sands",
    source: "after Marco Polo, The Travels",
    epigraph: "A voice in the dunes calls your name. Do not turn. Fly through the rings.",
    tale: "Travellers in the Lop desert heard spirits call them by name, and followed the sound until they were lost. Keep your eyes on the rings and the voice is only wind.",
    ask: "Fly through 5 rings",
    goal: { kind: "count", counter: "ring", need: 5 },
    relic: { id: "wax", name: "Silent Bead" },
  },
  {
    id: "albatross",
    from: 1.5 * KM,
    title: "The Thirty Birds",
    source: "after Attar, The Conference of the Birds",
    epigraph: "Thirty birds crossed seven valleys to find a king, and found a mirror.",
    tale: "The birds went looking for their king over seven valleys. At the end they looked into still water and saw only themselves: thirty birds, and the word for thirty birds is the king's name. You are not alone out here.",
    ask: "Surge through 2 rings",
    goal: { kind: "count", counter: "surgeRing", need: 2 },
    relic: { id: "quill", name: "Simurgh Quill" },
  },
  {
    id: "fathom",
    from: 2.1 * KM,
    title: "The Buried King",
    source: "Shelley, Ozymandias",
    epigraph: "Look on my Works, ye Mighty, and despair!",
    tale: "Under the sand lies a king's whole city, and nothing beside remains. Dive in, and burst out with a little of what the wind forgot.",
    ask: "Burst out of the sand twice",
    goal: { kind: "count", counter: "breach", need: 2 },
    relic: { id: "coral", name: "King's Coin" },
  },
  {
    id: "deluge",
    from: 2.7 * KM,
    title: "The Storm Wall",
    source: "after Herodotus, Histories III",
    epigraph: "Fifty thousand marched into the sand, and the sand closed over them.",
    tale: "Herodotus tells of an army that walked into the desert and was never seen again, buried by a wind that came from the south. This time the wall is behind you, not over you.",
    ask: "Outrun the storm wall",
    goal: { kind: "event", event: "wave" },
    relic: { id: "olive", name: "Storm Veil" },
  },
  {
    id: "roc",
    from: 4 * KM,
    title: "The Bird of the Valley",
    source: "after The Thousand and One Nights, Sinbad the Sailor",
    epigraph: "Hold the great bird's foot, and you will leave the valley.",
    tale: "In the valley of diamonds the sailor tied himself to the foot of a bird the size of a hill. Find a storm cloud and let it do the same for you.",
    ask: "Ride a storm updraft",
    goal: { kind: "count", counter: "storm", need: 1 },
    relic: { id: "plume", name: "Roc Plume" },
  },
  {
    id: "leviathan",
    from: 5 * KM,
    title: "The Barrow Worm",
    source: "after Beowulf, the dragon of the barrow",
    epigraph: "Old and proud, it slept on its gold beneath the earth.",
    tale: "The worm has slept under the sand longer than the road has had a name. Thread the ring of runes along its back and be remembered as someone who passed, not someone who woke it.",
    ask: "Thread the rune ring",
    goal: { kind: "event", event: "rune" },
    relic: { id: "tooth", name: "Worm Tooth" },
  },
  {
    id: "nautilus",
    from: 6.4 * KM,
    title: "The Centre of the Earth",
    source: "after Verne, Journey to the Centre of the Earth",
    epigraph: "Descend, bold traveller, and the way will open.",
    tale: "The professor found a message in an old book: go down, and keep going. Burst out of the sand three times and learn the dunes from underneath.",
    ask: "Burst out of the sand 3 times",
    goal: { kind: "count", counter: "breach", need: 3 },
    relic: { id: "shell", name: "Deep Lantern" },
  },
  {
    id: "robe",
    from: 8 * KM,
    title: "The Feather Robe",
    source: "after The Tale of the Bamboo Cutter",
    epigraph: "She put on the robe of feathers, and forgot she had ever been sorry.",
    tale: "The moon's daughter wears the feather robe and her grief goes out like a lamp. The sky darkens in her honour. Fly through it without forgetting yours.",
    ask: "Fly through the eclipse",
    goal: { kind: "event", event: "moon" },
    relic: { id: "thread", name: "Robe Thread" },
  },
  {
    id: "home",
    from: 10 * KM,
    title: "The Sunless Sea",
    source: "Coleridge, Kubla Khan",
    epigraph: "Through caverns measureless to man / Down to a sunless sea.",
    tale: "Beyond the last dune the sand ends and a dark sea begins. Twelve kilometres from the well, the wind turns toward it.",
    ask: "Reach 12 km",
    goal: { kind: "event", event: "home" },
    relic: { id: "stone", name: "Sea-Glass" },
  },
];

/** Gems for a relic the first time it is earned, and for finishing the whole Voyage. */
export const RELIC_GEMS = 3;
export const VOYAGE_GEMS = 25;
export const EPILOGUE = "The crossing is done. The sand goes on.";

/** Where the last Canto's "home" event fires, the eclipse's middle, in world units. */
export const HOME_AT = 12 * KM;
export const MOON_AT = 8.3 * KM;

/** The Canto a position lies in. */
export function cantoAt(x: number): number {
  let k = 0;
  for (let i = 1; i < CANTOS.length; i++) if (x >= CANTOS[i].from) k = i;
  return k;
}

export const RELIC_IDS: readonly string[] = CANTOS.map((c) => c.relic.id);

export interface Progress {
  have: number;
  need: number;
  done: boolean;
}

/** How far a Canto's goal has got: counters count from where the Canto began, events from the run. */
export function progress(c: Canto, now: Counters, base: Counters, events: ReadonlySet<SagaEvent>): Progress {
  if (c.goal.kind === "event") {
    const done = events.has(c.goal.event);
    return { have: done ? 1 : 0, need: 1, done };
  }
  const have = Math.max(0, Math.min(c.goal.need, now[c.goal.counter] - base[c.goal.counter]));
  return { have, need: c.goal.need, done: have >= c.goal.need };
}

/** One line the sea says the first time something happens in a run. */
export const WHISPERS: Partial<Record<Counter, string>> = {
  breach: "The sand gives back what it keeps.",
  whirl: "The vortex lets go of you.",
  rail: "A road someone forgot to finish.",
  bless: "The gates remember your name.",
  storm: "Something enormous is above the dust.",
  thread: "The ring was waiting for exactly you.",
  perfect: "Clean. The dunes noticed.",
  surge: "Wings, borrowed for a breath.",
};

export interface Saga {
  /** Relic ids earned, once each. */
  relics: string[];
  /** The furthest Canto reached, as an index. */
  reached: number;
}

export const freshSaga = (): Saga => ({ relics: [], reached: 0 });

/** Accept only known relics and a sensible Canto; anything else falls back to nothing. */
export function cleanSaga(raw: unknown): Saga {
  if (!raw || typeof raw !== "object") return freshSaga();
  const r = raw as Record<string, unknown>;
  const relics = Array.isArray(r.relics) ? [...new Set(r.relics.filter((v): v is string => typeof v === "string" && RELIC_IDS.includes(v)))] : [];
  const reached = typeof r.reached === "number" && Number.isFinite(r.reached) ? Math.min(CANTOS.length - 1, Math.max(0, Math.floor(r.reached))) : 0;
  return { relics, reached };
}

export const voyageDone = (s: Saga): boolean => s.relics.length >= CANTOS.length;

/** The first Canto whose relic is still missing, for the line on the end screen. */
export function nextRelic(s: Saga): { index: number; canto: Canto } | null {
  for (let i = 0; i < CANTOS.length; i++) if (!s.relics.includes(CANTOS[i].relic.id)) return { index: i, canto: CANTOS[i] };
  return null;
}
