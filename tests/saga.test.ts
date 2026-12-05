import { describe, expect, it } from "vitest";
import { ECLIPSE_FROM, ECLIPSE_TO } from "../src/events";
import { emptyCounters } from "../src/quests";
import { CANTOS, HOME_AT, MOON_AT, RELIC_IDS, ROMAN, WHISPERS, cantoAt, cleanSaga, freshSaga, nextRelic, progress, voyageDone, type SagaEvent } from "../src/saga";
import { defaults, sanitize } from "../src/save";
import { RING_CHUNK, Terrain } from "../src/terrain";
import { TIDE_AT } from "../src/tide";

const SEEDS = [1, 7, 21, 99, 12345, 777777];
const windowOf = (i: number): [number, number] => [CANTOS[i].from, i + 1 < CANTOS.length ? CANTOS[i + 1].from : Infinity];
const inWindow = (i: number, x: number): boolean => x >= windowOf(i)[0] && x < windowOf(i)[1];
const chunksIn = (i: number): number[] => {
  const [a, b] = windowOf(i);
  const out: number[] = [];
  for (let c = Math.floor(a / RING_CHUNK); c <= Math.floor(Math.min(b, a + 40000) / RING_CHUNK); c++) out.push(c);
  return out;
};

describe("the Voyage", () => {
  it("has eleven Cantos in order, each with its own id, relic and words", () => {
    expect(CANTOS.length).toBe(11);
    expect(CANTOS[0].from).toBe(0);
    for (let i = 1; i < CANTOS.length; i++) expect(CANTOS[i].from).toBeGreaterThan(CANTOS[i - 1].from);
    expect(new Set(CANTOS.map((c) => c.id)).size).toBe(CANTOS.length);
    expect(new Set(RELIC_IDS).size).toBe(CANTOS.length);
    for (const c of CANTOS) {
      expect(c.title.length).toBeGreaterThan(2);
      expect(c.source.length).toBeGreaterThan(5);
      expect(c.epigraph.length).toBeGreaterThan(5);
      expect(c.epigraph.length).toBeLessThanOrEqual(90);
      expect(c.tale.length).toBeGreaterThan(60);
      expect(c.ask.length).toBeLessThanOrEqual(34);
      expect(c.relic.name.length).toBeGreaterThan(3);
    }
  });

  it("says where it quotes and where it only follows an old story", () => {
    for (const c of CANTOS) {
      const after = c.source.startsWith("after ");
      expect(after || /^[A-Z][A-Za-z]+, /.test(c.source)).toBe(true);
    }
  });

  it("finds the Canto a position lies in", () => {
    expect(cantoAt(0)).toBe(0);
    expect(cantoAt(CANTOS[1].from - 1)).toBe(0);
    expect(cantoAt(CANTOS[1].from)).toBe(1);
    expect(cantoAt(CANTOS[10].from)).toBe(10);
    expect(cantoAt(9_999_999)).toBe(10);
  });

  it("counts a Canto's goal from where the Canto began, and an event from the run", () => {
    const base = emptyCounters();
    const now = emptyCounters();
    base.ring = 4;
    now.ring = 8;
    const sirens = CANTOS.find((c) => c.id === "sirens")!;
    expect(progress(sirens, now, base, new Set())).toEqual({ have: 4, need: 5, done: false });
    now.ring = 9;
    expect(progress(sirens, now, base, new Set()).done).toBe(true);
    now.ring = 400;
    expect(progress(sirens, now, base, new Set()).have).toBe(5);
    const deluge = CANTOS.find((c) => c.id === "deluge")!;
    expect(progress(deluge, now, base, new Set<SagaEvent>()).done).toBe(false);
    expect(progress(deluge, now, base, new Set<SagaEvent>(["wave"])).done).toBe(true);
    expect(progress(deluge, now, base, new Set<SagaEvent>(["rune"])).done).toBe(false);
  });

  it("only whispers about things the game counts", () => {
    const known = Object.keys(emptyCounters());
    for (const k of Object.keys(WHISPERS)) expect(known).toContain(k);
  });
});

describe("every goal can be met inside its own stretch of sea", () => {
  it("opens with a whirlpool in the second Canto, on every seed", () => {
    for (const seed of SEEDS) {
      const t = new Terrain(seed);
      const found = chunksIn(1).some((c) => t.chunk(c).whirls.some((w) => inWindow(1, w.x)));
      expect(found, `seed ${seed}`).toBe(true);
    }
  });

  it("has rings in the Sirens' Canto, and rails, gems and clouds further out", () => {
    for (const seed of SEEDS) {
      const t = new Terrain(seed);
      const rings = chunksIn(2).reduce((n, c) => n + t.chunk(c).rings.filter((r) => inWindow(2, r.x)).length, 0);
      expect(rings, `seed ${seed}`).toBeGreaterThanOrEqual(5);
      const clouds = chunksIn(6).reduce((n, c) => n + t.chunk(c).clouds.filter((k) => inWindow(6, k.x)).length, 0);
      expect(clouds, `seed ${seed}`).toBeGreaterThan(0);
    }
  });

  it("starts the tidal wave inside the Flood, and the eclipse inside the Feather Robe", () => {
    expect(cantoAt(TIDE_AT)).toBe(CANTOS.findIndex((c) => c.id === "deluge"));
    const robe = CANTOS.findIndex((c) => c.id === "robe");
    expect(cantoAt(ECLIPSE_FROM)).toBe(robe);
    expect(MOON_AT).toBeGreaterThan(ECLIPSE_FROM);
    expect(MOON_AT).toBeLessThan(ECLIPSE_TO);
    expect(cantoAt(MOON_AT)).toBe(robe);
  });

  it("puts the Leviathan's rune ring inside the White Giant, and home inside the last Canto", () => {
    const giant = CANTOS.findIndex((c) => c.id === "leviathan");
    for (const seed of SEEDS) {
      const t = new Terrain(seed);
      const rune = chunksIn(giant).some((c) => t.chunk(c).rings.some((r) => r.rune && inWindow(giant, r.x)));
      expect(rune, `seed ${seed}`).toBe(true);
    }
    expect(cantoAt(HOME_AT)).toBe(CANTOS.length - 1);
  });
});

describe("what comes next", () => {
  it("points at the first relic still missing, and at nothing once all are kept", () => {
    expect(nextRelic(freshSaga())?.index).toBe(0);
    expect(nextRelic({ relics: ["lamp", "glass"], reached: 2 })?.canto.id).toBe("sirens");
    expect(nextRelic({ relics: [...RELIC_IDS], reached: 10 })).toBeNull();
  });

  it("has a numeral for every Canto, and asks for Surge only through rings", () => {
    expect(ROMAN.length).toBe(CANTOS.length);
    const bird = CANTOS.find((c) => c.id === "albatross")!;
    expect(bird.goal).toEqual({ kind: "count", counter: "surgeRing", need: 2 });
  });
});

describe("the Voyage in the save", () => {
  it("starts empty, in a new save and in an old one that never had it", () => {
    expect(defaults().saga).toEqual(freshSaga());
    const old = { ...defaults() } as Record<string, unknown>;
    delete old.saga;
    expect(sanitize(old).saga).toEqual(freshSaga());
  });

  it("keeps real relics once each and drops everything else", () => {
    const saga = cleanSaga({ relics: ["lamp", "lamp", "wax", "nonsense", 7, null], reached: 3.9 });
    expect(saga.relics).toEqual(["lamp", "wax"]);
    expect(saga.reached).toBe(3);
    expect(cleanSaga({ reached: 999 }).reached).toBe(CANTOS.length - 1);
    expect(cleanSaga({ reached: -5 }).reached).toBe(0);
    expect(cleanSaga({ reached: "far", relics: "all" })).toEqual(freshSaga());
    expect(cleanSaga("junk")).toEqual(freshSaga());
    expect(cleanSaga(null)).toEqual(freshSaga());
  });

  it("survives a round trip and knows when the Voyage is complete", () => {
    const d = defaults();
    d.saga = { relics: [...RELIC_IDS], reached: CANTOS.length - 1 };
    const back = sanitize(JSON.parse(JSON.stringify(d)));
    expect(back.saga).toEqual(d.saga);
    expect(voyageDone(back.saga)).toBe(true);
    expect(voyageDone(freshSaga())).toBe(false);
  });
});
