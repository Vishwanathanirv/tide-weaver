import { mulberry32 } from "./rng";
import { REALM_BLEND, REALM_LEN, realmAt, realmWeights } from "./realm";
import { makeBeast, pickBeast, type Beast } from "./beasts";
import { temperScale } from "./temper";

const TAU = Math.PI * 2;

/** The ground of each realm beyond the Tides: how tall, and how sharp. The dune is negative on purpose: gentle to climb, steep to dive. */
const DUNE_A = -55;
const CITY_A = 58;
const CITY_S = 2.4;
const ICE_A = 78;
const ICE_E = 0.14;
const HOL_A = 66;
/** How much of the base swell each realm keeps: the Tides roll in full, the city is nearly flat between its stairs. */
const SWELL = [1, 0.5, 0.3, 0.62, 0.4];
const SWELL_W = [0, 0, 0, 0, 0];
const SWELL_DW = [0, 0, 0, 0, 0];
/** Second frequency of the Hollow, as a fraction of the first: round islands, never the same twice in a row. */
const HOL_C = 0.43;

export interface Ring {
  /** Shrine gate: the chain it belongs to (a chunk index) and its place in the chain of three; -1 for an ordinary ring. */
  shrine: number;
  order: number;
  /** The Leviathan's rune ring. */
  rune: boolean;
  x: number;
  y: number;
  r: number;
  taken: boolean;
  /** Closest the spirit came, for near-miss callouts. Never read by physics. */
  closest: number;
  passed: boolean;
  /** Mirage trick ring: splits in two as you approach. */
  trick: boolean;
  splitAt: number;
}

export const mkRing = (x: number, y: number, r: number, trick = false): Ring => ({ shrine: -1, order: 0, rune: false, x, y, r, taken: false, closest: Infinity, passed: false, trick, splitAt: -1 });

export interface Gem {
  x: number;
  y: number;
  taken: boolean;
}

export interface Jet {
  x: number;
  w: number;
}

export interface Spike {
  x: number;
  phase: number;
  /** Turned into a bonus gem by a Spirit Blessing. */
  taken: boolean;
}

export interface Gate {
  x: number;
  phase: number;
  taken: boolean;
}

/** A shimmering ribbon high above the waves. Touch it and the board locks on and grinds to the end. */
export interface Rail {
  x0: number;
  x1: number;
  y0: number;
  y1: number;
  amp: number;
  waves: number;
  ph: number;
}

export const railY = (r: Rail, x: number): number => {
  const u = (x - r.x0) / (r.x1 - r.x0);
  return r.y0 + (r.y1 - r.y0) * u + r.amp * Math.sin(Math.PI * u) * Math.sin(r.waves * Math.PI * u + r.ph);
};
export const railSlope = (r: Rail, x: number): number => (railY(r, x + 1) - railY(r, x - 1)) / 2;

/** A whirlpool on the surface: it pulls you under and fires you out like a cannonball. */
export interface Whirl {
  x: number;
}
export const WHIRL_R = 64;

/** A thunderhead: flying into it rides an electric updraft. */
export interface Cloud {
  x: number;
  y: number;
  r: number;
}

export interface Collapse {
  x: number;
  at: number;
  /** A meteor splash-ramp: the water heaves up instead of dropping away. */
  up?: boolean;
}

/** A gold shard hanging over a meteor ramp; it can be caught once the meteor has landed. */
export interface Shard {
  x: number;
  y: number;
  taken: boolean;
  m: Collapse;
}

/** A cavern in the abyss: a dark vault with a crystal trail of gems. */
export interface Cavern {
  x: number;
  w: number;
}

export interface Chunk {
  rings: Ring[];
  gems: Gem[];
  jets: Jet[];
  spikes: Spike[];
  gates: Gate[];
  collapses: Collapse[];
  rails: Rail[];
  whirls: Whirl[];
  clouds: Cloud[];
  meteors: Collapse[];
  shards: Shard[];
  caverns: Cavern[];
  beasts: Beast[];
}

/** The Leviathan's arched back: a hump in the water at 5 km and every 5 km after, with a rune ring past the crest. */
export const LEV_EVERY = 50000;
export const LEV_H = 520;
export const LEV_W = 620;
export const RUNE_OFFSET = 1100;

/** Four kinds of shore, each with its own instrument. */
export const ZONES = ["The Harp Line", "The Glass Line", "The Reed Line", "The String Line"] as const;
export const ZONE_LENGTH = 6000;
export const RING_CHUNK = 2000;
export const KM_UNITS = 10000;
/** One beat at 88 BPM, in 60 Hz physics steps. */
export const BEAT_STEPS = 41;
export const BIOMES = ["The Dune Sea", "The Mirage Flats", "The Glass Storm"] as const;
/** Spikes, gates and collapses never appear before this x. */
export const OPENING_SAFE = 2500;
export const GATE_HEIGHT = 300;
const COLLAPSE_DEPTH = 120;
const COLLAPSE_WIDTH = 180;
const COLLAPSE_STEPS = 36;
export const METEOR_H = 150;
export const KICK_VAL = 700;
export const KICK_LIP = 1550;
export const KICK_DROP = 50;
export const KICK_D = 170;
export const KICK_H = 120;
/** Steps after the strike before its shards can be caught. */
export const METEOR_SETTLE = 30;

/** The last 2 km of every kilometre from the first on: calm water, extra rings, no traps. */
export const lagoonAt = (x: number): boolean => x >= 8000 && x % KM_UNITS >= KM_UNITS - RING_CHUNK;

export const biomeAt = (x: number): number => (x < KM_UNITS ? 0 : x < KM_UNITS * 2 ? 1 : 2);

/** Spikes stand for the first half of each beat; gates are shut for the second half. */
export const spikeUp = (sp: Spike, frame: number): boolean => (frame + sp.phase) % BEAT_STEPS < BEAT_STEPS / 2;
export const gateShut = (g: Gate, frame: number): boolean => (frame + g.phase) % BEAT_STEPS >= BEAT_STEPS / 2;

/**
 * Endless rolling hills built from layered sine waves with seeded phases, plus seeded content per
 * 2000-unit chunk: rings, sunken gems and thermal jets everywhere; trick rings and collapsing
 * crests in the Mirage Straits; beat-synced spikes and tide gates in the Obsidian Storm.
 * Everything is a pure function of the seed and the physics frame, so runs replay exactly.
 */
export class Terrain {
  readonly seed: number;
  /** Set by the physics each step; collapsing crests are timed against it. */
  frame = 0;
  private k: number[];
  private a: number[];
  private p: number[];
  private modK: number;
  private modP: number;
  private dk: number;
  private dp: number;
  private ck: number;
  private cp: number;
  private ik: number;
  private ip: number;
  private hk: number;
  private hp: number;
  /** How much the ground beyond the Tides is scaled (the temper). */
  private sf: number;
  private w = [0, 0, 0, 0, 0];
  private dw = [0, 0, 0, 0, 0];
  private cache = new Map<number, Chunk>();
  private active: Collapse[] = [];

  constructor(seed: number, readonly temper = 0) {
    this.seed = seed >>> 0;
    this.sf = temperScale(temper);
    const r = mulberry32(this.seed);
    const wl = [1800 + r() * 500, 900 + r() * 200, 420 + r() * 80];
    this.k = wl.map((w) => TAU / w);
    this.a = [160 + r() * 30, 45 + r() * 15, 6 + r() * 4];
    this.p = [r() * TAU, r() * TAU, r() * TAU];
    this.modK = TAU / (8000 + r() * 3000);
    this.modP = r() * TAU;
    this.dk = TAU / (1400 + r() * 300);
    this.dp = r() * TAU;
    this.ck = TAU / (950 + r() * 200);
    this.cp = r() * TAU;
    this.ik = TAU / (1200 + r() * 250);
    this.ip = r() * TAU;
    this.hk = TAU / (1500 + r() * 300);
    this.hp = r() * TAU;
  }

  private grow(x: number): number {
    return 0.8 + 0.35 * Math.min(1, Math.max(0, x) / 60000);
  }

  private growSlope(x: number): number {
    return x > 0 && x < 60000 ? 0.35 / 60000 : 0;
  }

  /**
   * The opening profile: a smooth valley (KICK_D deep) to dive into for speed, a climb to a lip
   * KICK_H above the starting level at KICK_LIP, then a short drop. Diving the valley and letting
   * go at the lip launches anyone into the opening Sky-Rail.
   */
  private kick(x: number): number {
    if (x <= 0 || x >= KICK_LIP + KICK_DROP) return 0;
    if (x < KICK_VAL) {
      const u = x / KICK_VAL;
      return -KICK_D * u * u * (3 - 2 * u);
    }
    const u = Math.min(1, (x - KICK_VAL) / (KICK_LIP - KICK_VAL));
    const v = Math.max(0, Math.min(1, (x - KICK_LIP) / KICK_DROP));
    return (-KICK_D + (KICK_D + KICK_H) * Math.pow(u, 1.6)) * (1 - v * v * (3 - 2 * v)) + (v > 0 ? 0 : 0);
  }

  private kickSlope(x: number): number {
    if (x <= 0 || x >= KICK_LIP + KICK_DROP) return 0;
    if (x < KICK_VAL) {
      const u = x / KICK_VAL;
      return (-KICK_D * 6 * u * (1 - u)) / KICK_VAL;
    }
    const L = KICK_LIP - KICK_VAL;
    const u = Math.min(1, (x - KICK_VAL) / L);
    const v = Math.max(0, Math.min(1, (x - KICK_LIP) / KICK_DROP));
    const ss = v * v * (3 - 2 * v);
    const h = -KICK_D + (KICK_D + KICK_H) * Math.pow(u, 1.6);
    const dh = x < KICK_LIP ? ((KICK_D + KICK_H) * 1.6 * Math.pow(u, 0.6)) / L : 0;
    return dh * (1 - ss) - (h * 6 * v * (1 - v)) / KICK_DROP;
  }

  /**
   * What each realm adds to the ground. Dunes climb gently and fall steeply; the city is a stair of
   * rooftops joined by ramps; the Glass Reach has sharp ridges and soft hollows. The Tides add
   * nothing: they are the swells themselves. Realms melt into each other, so the ground never jumps.
   */
  private shapeH(x: number): number {
    if (x < REALM_LEN - REALM_BLEND / 2) return 0;
    const w = this.w;
    realmWeights(x, w);
    let h = 0;
    if (w[1] > 0) {
      const u = this.dk * x + this.dp;
      h += w[1] * DUNE_A * (Math.sin(u) + 0.5 * Math.sin(2 * u) + 0.33 * Math.sin(3 * u));
    }
    if (w[2] > 0) h += w[2] * CITY_A * Math.tanh(CITY_S * Math.sin(this.ck * x + this.cp));
    if (w[3] > 0) {
      const q = Math.sin(this.ik * x + this.ip);
      h -= w[3] * ICE_A * Math.sqrt(q * q + ICE_E * ICE_E);
    }
    if (w[4] > 0) {
      const u = this.hk * x + this.hp;
      h += w[4] * HOL_A * Math.sin(u) * Math.cos(HOL_C * u);
    }
    return h * this.sf;
  }

  private shapeS(x: number): number {
    if (x < REALM_LEN - REALM_BLEND / 2) return 0;
    const w = this.w;
    const dw = this.dw;
    realmWeights(x, w, dw);
    let s = 0;
    if (w[1] > 0 || dw[1] !== 0) {
      const u = this.dk * x + this.dp;
      const f = DUNE_A * (Math.sin(u) + 0.5 * Math.sin(2 * u) + 0.33 * Math.sin(3 * u));
      const df = DUNE_A * this.dk * (Math.cos(u) + Math.cos(2 * u) + 0.99 * Math.cos(3 * u));
      s += dw[1] * f + w[1] * df;
    }
    if (w[2] > 0 || dw[2] !== 0) {
      const u = this.ck * x + this.cp;
      const t = Math.tanh(CITY_S * Math.sin(u));
      s += dw[2] * CITY_A * t + w[2] * CITY_A * CITY_S * this.ck * Math.cos(u) * (1 - t * t);
    }
    if (w[3] > 0 || dw[3] !== 0) {
      const u = this.ik * x + this.ip;
      const q = Math.sin(u);
      const r = Math.sqrt(q * q + ICE_E * ICE_E);
      s += -dw[3] * ICE_A * r - (w[3] * ICE_A * this.ik * q * Math.cos(u)) / r;
    }
    if (w[4] > 0 || dw[4] !== 0) {
      const u = this.hk * x + this.hp;
      const f = HOL_A * Math.sin(u) * Math.cos(HOL_C * u);
      const df = HOL_A * this.hk * (Math.cos(u) * Math.cos(HOL_C * u) - HOL_C * Math.sin(u) * Math.sin(HOL_C * u));
      s += dw[4] * f + w[4] * df;
    }
    return s * this.sf;
  }

  /** The share of the base swell kept at x, and how it changes with x. */
  private swell(x: number): [number, number] {
    if (x < REALM_LEN - REALM_BLEND / 2) return [1, 0];
    realmWeights(x, SWELL_W, SWELL_DW);
    let f = 0;
    let df = 0;
    for (let i = 0; i < SWELL.length; i++) {
      f += SWELL_W[i] * SWELL[i];
      df += SWELL_DW[i] * SWELL[i];
    }
    return [f, df];
  }

  private baseHeight(x: number): number {
    const m = (0.72 + 0.28 * Math.sin(this.modK * x + this.modP)) * this.grow(x);
    const [F] = this.swell(x);
    return F * (m * (this.a[0] * Math.sin(this.k[0] * x + this.p[0]) + this.a[1] * Math.sin(this.k[1] * x + this.p[1])) + this.a[2] * Math.sin(this.k[2] * x + this.p[2])) + this.kick(x) + this.shapeH(x);
  }

  private baseSlope(x: number): number {
    const sm = Math.sin(this.modK * x + this.modP);
    const mod = 0.72 + 0.28 * sm;
    const g = this.grow(x);
    const m = mod * g;
    const dm = 0.28 * this.modK * Math.cos(this.modK * x + this.modP) * g + mod * this.growSlope(x);
    const base = this.a[0] * Math.sin(this.k[0] * x + this.p[0]) + this.a[1] * Math.sin(this.k[1] * x + this.p[1]);
    const dbase = this.a[0] * this.k[0] * Math.cos(this.k[0] * x + this.p[0]) + this.a[1] * this.k[1] * Math.cos(this.k[1] * x + this.p[1]);
    const [F, dF] = this.swell(x);
    const val = m * base + this.a[2] * Math.sin(this.k[2] * x + this.p[2]);
    return F * (dm * base + m * dbase + this.a[2] * this.k[2] * Math.cos(this.k[2] * x + this.p[2])) + dF * val + this.kickSlope(x) + this.shapeS(x);
  }

  private progress(c: Collapse): number {
    if (c.at < 0) return 0;
    const t = Math.min(1, Math.max(0, (this.frame - c.at) / COLLAPSE_STEPS));
    return t * t * (3 - 2 * t);
  }

  /** Height of the Leviathan's back at x (0 almost everywhere). */
  private levH(x: number): number {
    if (x < LEV_EVERY - 4 * LEV_W) return 0;
    const m = Math.round(x / LEV_EVERY);
    if (m < 1) return 0;
    const u = (x - m * LEV_EVERY) / LEV_W;
    return Math.abs(u) < 4 ? LEV_H * Math.exp(-u * u) : 0;
  }

  private levS(x: number): number {
    if (x < LEV_EVERY - 4 * LEV_W) return 0;
    const m = Math.round(x / LEV_EVERY);
    if (m < 1) return 0;
    const u = (x - m * LEV_EVERY) / LEV_W;
    return Math.abs(u) < 4 ? ((-2 * u) / LEV_W) * LEV_H * Math.exp(-u * u) : 0;
  }

  /** The ground before collapses: where seeded content is placed. */
  private gb(x: number): number {
    return this.baseHeight(x) + this.levH(x);
  }

  height(x: number): number {
    let h = this.baseHeight(x) + this.levH(x);
    for (let i = 0; i < this.active.length; i++) {
      const c = this.active[i];
      const u = (x - c.x) / COLLAPSE_WIDTH;
      if (u > -3 && u < 3) h -= (c.up ? -METEOR_H : COLLAPSE_DEPTH) * this.progress(c) * Math.exp(-u * u);
    }
    return h;
  }

  /** dh/dx, exact, including collapsing crests. */
  slope(x: number): number {
    let k = this.baseSlope(x) + this.levS(x);
    for (let i = 0; i < this.active.length; i++) {
      const c = this.active[i];
      const u = (x - c.x) / COLLAPSE_WIDTH;
      if (u > -3 && u < 3) k += (((c.up ? -METEOR_H : COLLAPSE_DEPTH) * this.progress(c) * 2 * u) / COLLAPSE_WIDTH) * Math.exp(-u * u);
    }
    return k;
  }

  zone(x: number): number {
    return Math.floor(Math.max(0, x) / ZONE_LENGTH) % ZONES.length;
  }

  /** Starts collapses the spirit is approaching; called by the physics with the spirit's x. */
  trigger(x: number): void {
    const c = Math.floor(x / RING_CHUNK);
    for (let k = c; k <= c + 1; k++) {
      for (const col of this.chunk(k).collapses) {
        if (col.at < 0 && x > col.x - 520) {
          col.at = this.frame;
          this.active.push(col);
        }
      }
    }
    for (let k = c; k <= c + 1; k++) {
      for (const m of this.chunk(k).meteors) {
        if (m.at < 0 && x > m.x - 900) {
          m.at = this.frame;
          this.active.push(m);
        }
      }
    }
    if (this.active.length > 8) this.active = this.active.filter((col) => col.x > x - 3000);
  }

  /** The creature whose back runs under x, if any. */
  beastAt(x: number): Beast | null {
    for (const b of this.chunk(Math.floor(x / RING_CHUNK)).beasts) if (x >= b.x0 && x <= b.x1) return b;
    return null;
  }

  railAt(x: number): Rail | null {
    for (const r of this.chunk(Math.floor(x / RING_CHUNK)).rails) if (x >= r.x0 && x <= r.x1) return r;
    return null;
  }

  whirlAt(x: number): Whirl | null {
    for (const w of this.chunk(Math.floor(x / RING_CHUNK)).whirls) if (Math.abs(w.x - x) < WHIRL_R) return w;
    return null;
  }

  cloudAt(x: number, y: number): Cloud | null {
    for (const c of this.chunk(Math.floor(x / RING_CHUNK)).clouds) {
      const dx = x - c.x;
      const dy = y - c.y;
      if (dx * dx + dy * dy < c.r * c.r) return c;
    }
    return null;
  }

  /**
   * The scripted opening, the first 4500 units (450 m, about 10 s): two welcoming rings, a low
   * easy Sky-Rail, a line of four rings and a whirlpool. No traps before OPENING_SAFE.
   * Drawn from the ride seed on its own stream, so every ride opens differently and nothing else shifts.
   */
  private opening(ch: Chunk, index: number): void {
    const o = mulberry32((this.seed ^ Math.imul(index + 3, 0x51ed270b)) >>> 0);
    if (index === 0) {
      const a = 1050 + Math.floor(o() * 240) - 120;
      const b = 1300 + Math.floor(o() * 200) - 100;
      for (const x of [a, b]) ch.rings.push(mkRing(x, this.gb(x) + 230 + o() * 60 + (x - 1050) * 0.2, 58));
      const x0 = 1600 + Math.floor(o() * 50);
      const x1 = x0 + 680 + Math.floor(o() * 40);
      const rise = 15 + o() * 10;
      let y0 = this.gb(x0) + 85 + o() * 8;
      let y1 = y0 + rise;
      let lift = 0;
      for (let x = x0; x <= x1; x += 50) lift = Math.max(lift, this.gb(x) + 60 - (y0 + ((y1 - y0) * (x - x0)) / (x1 - x0)));
      y0 += lift;
      y1 += lift;
      ch.rails.push({ x0, x1, y0, y1, amp: 12 + o() * 4, waves: 1, ph: o() * 3 });
    } else {
      const start = 2600 + Math.floor(o() * 160);
      const gap = 300 + Math.floor(o() * 70);
      const phase = o() * 3;
      const amp = 40 + o() * 50;
      for (let i = 0; i < 4; i++) {
        const x = start + i * gap;
        ch.rings.push(mkRing(x, this.gb(x) + 250 + o() * 40 + Math.sin(phase + i * 1.1) * amp, 60));
      }
      ch.whirls.push({ x: 3800 + Math.floor(o() * 200) });
    }
  }

  rings(chunk: number): Ring[] {
    return this.chunk(chunk).rings;
  }

  chunk(index: number): Chunk {
    let ch = this.cache.get(index);
    if (ch) return ch;
    const r = mulberry32((this.seed ^ Math.imul(index + 7, 0x9e3779b1)) >>> 0);
    ch = { rings: [], gems: [], jets: [], spikes: [], gates: [], collapses: [], rails: [], whirls: [], clouds: [], meteors: [], shards: [], caverns: [], beasts: [] };
    if (index > 0) {
      const x0 = index * RING_CHUNK;
      const biome = biomeAt(x0);
      const lagoon = lagoonAt(x0);
      const n = 1 + Math.floor(r() * 2);
      for (let i = 0; i < n; i++) {
        const x = x0 + 200 + r() * (RING_CHUNK - 400);
        const trick = biome === 1 && r() < 0.6 && !lagoon;
        ch.rings.push(mkRing(x, this.gb(x) + 230 + r() * 405, 48, trick));
      }
      // The abyss: gems in the deep and warm jets that push you up.
      const gems = 1 + Math.floor(r() * 3);
      for (let i = 0; i < gems; i++) {
        const x = x0 + 150 + r() * (RING_CHUNK - 300);
        ch.gems.push({ x, y: this.gb(x) - 120 - r() * 220, taken: false });
      }
      if (r() < 0.7) ch.jets.push({ x: x0 + 300 + r() * (RING_CHUNK - 700), w: 110 + r() * 60 });
      if (lagoon) {
        // A gentle arc of rings and a few more gems: a breather with something to collect.
        const lr = mulberry32((this.seed ^ Math.imul(index + 11, 0x85ebca6b)) >>> 0);
        for (let i = 0; i < 3; i++) {
          const x = x0 + 280 + i * 560 + lr() * 120;
          ch.rings.push(mkRing(x, this.gb(x) + 300 + Math.sin(i * 1.3) * 90, 54));
        }
        for (let i = 0; i < 2; i++) {
          const x = x0 + 300 + lr() * (RING_CHUNK - 600);
          ch.gems.push({ x, y: this.gb(x) - 130 - lr() * 160, taken: false });
        }
      }
      if (biome === 1 && !lagoon && r() < 0.75) ch.collapses.push({ x: x0 + 500 + r() * (RING_CHUNK - 1000), at: -1 });
      if (biome === 2 && !lagoon) {
        const sp = 1 + Math.floor(r() * 2);
        for (let i = 0; i < sp; i++) ch.spikes.push({ x: x0 + 250 + r() * (RING_CHUNK - 500), phase: Math.floor(r() * BEAT_STEPS), taken: false });
        if (r() < 0.8) ch.gates.push({ x: x0 + 400 + r() * (RING_CHUNK - 800), phase: Math.floor(r() * BEAT_STEPS), taken: false });
      }
      // Set-pieces and special features use their own random stream, so adding them never shifts
      // the rings, gems and hazards above.
      const er = mulberry32((this.seed ^ Math.imul(index + 31, 0xc2b2ae35)) >>> 0);
      // Creatures to surf on: their own random stream, so nothing else moves.
      if (index >= 3) {
        const bs = mulberry32((this.seed ^ Math.imul(index + 57, 0x27d4eb2f)) >>> 0);
        const pick = pickBeast(realmAt(x0 + RING_CHUNK / 2).a, bs);
        if (pick) {
          const bx = x0 + 120 + bs() * Math.max(0, RING_CHUNK - pick.len - 280);
          ch.beasts.push(makeBeast(pick.kind, bx, pick.len, (x) => this.gb(x), bs));
        }
      }
      if (index >= 2) {
        if (index % 2 === 0 && er() < 0.9) {
          const rx0 = x0 + 120 + er() * 300;
          const len = 900 + er() * 500;
          let y0 = this.gb(rx0) + (300 + 220 * Math.min(1, index / 24)) + er() * 200;
          let y1 = y0 + (er() - 0.4) * 320;
          // Never bury a rail: along its whole length keep it well above the ground (the Leviathan's back rises).
          let lift = 0;
          for (let x = rx0; x <= rx0 + len; x += 100) lift = Math.max(lift, this.gb(x) + 480 - (y0 + ((y1 - y0) * (x - rx0)) / len));
          y0 += lift;
          y1 += lift;
          ch.rails.push({ x0: rx0, x1: rx0 + len, y0, y1, amp: 20 + er() * 40, waves: 1 + Math.floor(er() * 3), ph: er() * TAU });
        }
        if (index >= 4 && index % 3 === 1) {
          // Three shrine gates in an arc. Fly through all three in order for a Spirit Blessing.
          const lift = [250, 360, 280];
          for (let i = 0; i < 3; i++) {
            const x = x0 + 250 + i * 430;
            const g = mkRing(x, this.gb(x) + lift[i] + er() * 50, 66);
            g.shrine = index;
            g.order = i;
            ch.rings.push(g);
          }
        }
        if (er() < 0.32) ch.whirls.push({ x: x0 + 450 + er() * 1100 });
        if (biome === 2 && er() < 0.55) {
          const cx = x0 + 300 + er() * 1400;
          ch.clouds.push({ x: cx, y: this.gb(cx) + 1150 + er() * 350, r: 170 + er() * 90 });
        }
      }
      // Meteor splash-ramps and abyssal caverns, on their own stream again.
      if (index >= 3 && !lagoon) {
        const mr = mulberry32((this.seed ^ Math.imul(index + 53, 0x27d4eb2f)) >>> 0);
        if (index % 3 === 0 && mr() < 0.8 && ch.spikes.length === 0) {
          const mx = x0 + 700 + mr() * (RING_CHUNK - 1400);
          const m: Collapse = { x: mx, at: -1, up: true };
          ch.meteors.push(m);
          for (let i = -1; i <= 1; i++) {
            const sx = mx + i * 250;
            const u = (sx - mx) / COLLAPSE_WIDTH;
            ch.shards.push({ x: sx, y: this.gb(sx) + METEOR_H * Math.exp(-u * u) + 190 + (i === 0 ? 60 : 0), taken: false, m });
          }
        }
        if (index % 3 === 2 && mr() < 0.7) {
          const w = 900 + mr() * 500;
          const cx = x0 + 150 + mr() * (RING_CHUNK - w - 300);
          ch.caverns.push({ x: cx, w });
          for (let i = 0; i < 7; i++) {
            const gx = cx + 100 + (i * (w - 200)) / 6;
            ch.gems.push({ x: gx, y: this.gb(gx) - 200 - 70 * Math.sin(i * 0.9 + 0.4), taken: false });
          }
        }
      }
      // The Leviathan's rune ring, past the crest of its back.
      const m = Math.round((index * RING_CHUNK + RING_CHUNK / 2 - RUNE_OFFSET) / LEV_EVERY);
      if (m >= 1 && Math.floor((m * LEV_EVERY + RUNE_OFFSET) / RING_CHUNK) === index) {
        const rx = m * LEV_EVERY + RUNE_OFFSET;
        const rune = mkRing(rx, this.gb(rx) + 720, 92);
        rune.rune = true;
        ch.rings.push(rune);
      }
    }
    if (index <= 1) this.opening(ch, index);
    this.cache.set(index, ch);
    if (this.cache.size > 64) {
      const oldest = this.cache.keys().next().value;
      if (oldest !== undefined && oldest < index - 4) this.cache.delete(oldest);
    }
    return ch;
  }
}
