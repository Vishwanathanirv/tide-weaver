import type { Counter, Counters } from "./quests";

/**
 * The Voyage: eleven Cantos across the realms, each one a retelling of an old story (myth, epic, poem,
 * travel account, novel) set on the stretch of ground where the game already has a matching set-piece.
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
    title: "The Last Lamp",
    source: "Tennyson, Ulysses",
    epigraph: "To strive, to seek, to find, and not to yield.",
    tale: "The harbour lamp is the last light left on the coast. You take its flame and the sea takes the shore.",
    ask: "Land 2 perfect dives",
    goal: { kind: "count", counter: "perfect", need: 2 },
    relic: { id: "lamp", name: "Harbour Lamp" },
  },
  {
    id: "charybdis",
    from: 0.3 * KM,
    title: "The Open Mouth",
    source: "after Homer, Odyssey XII",
    epigraph: "One side a rock, the other a mouth. Choose the mouth and keep your speed.",
    tale: "Charybdis swallows the sea and gives it back. Here she keeps her mouth open and waits. Ride the lip of the whirlpool and let her throw you.",
    ask: "Ride a whirlpool",
    goal: { kind: "count", counter: "whirl", need: 1 },
    relic: { id: "glass", name: "Whirlpool Glass" },
  },
  {
    id: "sirens",
    from: 0.9 * KM,
    title: "The Singing Reef",
    source: "after Homer, Odyssey XII",
    epigraph: "Wax for the crew. For you, open ears and a steady hand.",
    tale: "A reef sings in the voice of someone you miss. The crew press wax into their ears. You leave yours open and fly through every ring, and the song is only a song.",
    ask: "Fly through 5 rings",
    goal: { kind: "count", counter: "ring", need: 5 },
    relic: { id: "wax", name: "Wax Seal" },
  },
  {
    id: "albatross",
    from: 1.5 * KM,
    title: "The White Bird",
    source: "Coleridge, The Rime of the Ancient Mariner",
    epigraph: "He prayeth best, who loveth best / All things both great and small.",
    tale: "A great white bird follows the mast for days. The old sailor shot one and carried the weight for years. You do the other thing: you thank it, and it lends you its wings.",
    ask: "Surge through 2 rings",
    goal: { kind: "count", counter: "surgeRing", need: 2 },
    relic: { id: "quill", name: "Albatross Quill" },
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
    title: "The Heart Machine",
    source: "Lang, Metropolis",
    epigraph: "The mediator between the head and the hands must be the heart.",
    tale: "In the city above the rain the heads plan, and below it the hands obey. A rider on the rooftops belongs to neither. Ride the storm's updraft and be the heart that joins them.",
    ask: "Ride a storm updraft",
    goal: { kind: "count", counter: "storm", need: 1 },
    relic: { id: "plume", name: "Heart Gear" },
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
    title: "The Moving Element",
    source: "Verne, Twenty Thousand Leagues Under the Sea",
    epigraph: "Mobilis in mobili.",
    tale: "Moving within the moving. A ship that never needs a harbour, because the sea is its road. Break the surface three times and know the deep as a road too.",
    ask: "Burst out three times",
    goal: { kind: "count", counter: "breach", need: 3 },
    relic: { id: "shell", name: "Nautilus Shell" },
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

/** Several ways to open a ride; one is drawn each time. The relic, the ask and the goal stay, so saves and the Voyage log still agree. */
const OPENING_CANTOS: readonly { title: string; source: string; epigraph: string; tale: string }[] = [
  { title: "The Last Lamp", source: "Tennyson, Ulysses", epigraph: "To strive, to seek, to find, and not to yield.", tale: "The harbour lamp is the last light left on the coast. You take its flame and the sea takes the shore." },
  { title: "The Open Road", source: "Whitman, Song of the Open Road", epigraph: "Afoot and light-hearted I take to the open road,", tale: "Nothing waits at the end of it, which is why you go. The lamp swings from your belt and lights your next ten steps." },
  { title: "The Fork", source: "Frost, The Road Not Taken", epigraph: "Two roads diverged in a yellow wood,", tale: "Both dunes look the same from here. You choose one and the lamp agrees, quietly." },
  { title: "The Feathered Thing", source: "Dickinson, Hope is the thing with feathers", epigraph: "Hope is the thing with feathers", tale: "It perches in the lamp-glass and never asks for anything. You ride so that it keeps its seat." },
  { title: "Water Everywhere", source: "Coleridge, The Rime of the Ancient Mariner", epigraph: "Water, water, every where,", tale: "The old sailor cursed the calm. You are here to break it." },
  { title: "The Far Shore", source: "after Gilgamesh", epigraph: "Go on. The far shore is not where you left it.", tale: "The ferryman has gone. The lamp floats on its own, and you follow it across." },
];
export function rollOpening(rand: () => number): void {
  Object.assign(CANTOS[0], OPENING_CANTOS[Math.floor(rand() * OPENING_CANTOS.length)]);
}
