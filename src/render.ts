import type { Spirit } from "./physics";
import { RING_CHUNK, type Terrain } from "./terrain";
import type { Aura } from "./save";
import type { Look } from "./surfer";
import { makeMix, realmAt, type RealmMix } from "./realm";
import { MASTER_CONFIG } from "./config";
import { mulberry32 } from "./rng";
import { Damp, approach, flow } from "./ease";
import type { CalloutKind } from "./juice";
import { Surfer } from "./surfer";
import { abyss, albatross, birds, cantoGates, lampRoad, caustics, caverns, meteors, deepLife, framing, hazards, landmarks, leviathan, life, observatory, perched, pod, rails, shrines, thunderheads, whirls, type View } from "./world";

type RGB = [number, number, number];

/**
 * Five skies the world drifts through, one per minute: watercolour twilight, a moonlit sea,
 * aurora, layered paper-cut dawn and sumi-e ink rain. Every layer is drawn per style and
 * blended by weight, so the crossfades are real changes of paint, not colour tints.
 */
export const STYLES = ["Dusk", "Night", "Haze", "Noon", "Storm"] as const;
export const STYLE_COUNT = STYLES.length;
const TW = 0;
const MOON = 1;
const AUR = 2;
const PAPER = 3;
const INK = 4;

interface Palette {
  skyTop: RGB;
  skyBot: RGB;
  m: [RGB, RGB, RGB];
  seaTop: RGB;
  seaBot: RGB;
  line: RGB;
  accent: RGB;
  orb: RGB;
}

const hex = (h: string): RGB => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];

const DUNES: Palette[] = [
  { skyTop: hex("#3a2748"), skyBot: hex("#f0a062"), m: [hex("#c0725a"), hex("#9a5048"), hex("#683a40")], seaTop: hex("#ee9a56"), seaBot: hex("#8c4332"), line: hex("#ffe5be"), accent: hex("#ffcf8a"), orb: hex("#fff1d2") },
  { skyTop: hex("#050818"), skyBot: hex("#2c3b75"), m: [hex("#2e3160"), hex("#212650"), hex("#161a3c")], seaTop: hex("#4c4784"), seaBot: hex("#1a1842"), line: hex("#d4dcff"), accent: hex("#aab8ff"), orb: hex("#f2f5ff") },
  { skyTop: hex("#10050a"), skyBot: hex("#6a2420"), m: [hex("#55222a"), hex("#3b171e"), hex("#240b12")], seaTop: hex("#a63d22"), seaBot: hex("#3a1213"), line: hex("#ffb680"), accent: hex("#ff8650"), orb: hex("#ffe7cf") },
  { skyTop: hex("#f6c98a"), skyBot: hex("#fff2da"), m: [hex("#f2a860"), hex("#da8444"), hex("#ac5a34")], seaTop: hex("#f2a84e"), seaBot: hex("#b8582c"), line: hex("#fff7e4"), accent: hex("#ff9f43"), orb: hex("#fffaf0") },
  { skyTop: hex("#4b3a30"), skyBot: hex("#bb9d7c"), m: [hex("#917560"), hex("#6d5646"), hex("#483629")], seaTop: hex("#8c6d56"), seaBot: hex("#3d2c22"), line: hex("#f2e2cc"), accent: hex("#ffd9b0"), orb: hex("#fff4e4") },
];
const TIDES: Palette[] = [
  { skyTop: hex("#241f52"), skyBot: hex("#e8957d"), m: [hex("#8a6aa8"), hex("#6d4f93"), hex("#4b3777")], seaTop: hex("#3d5c9c"), seaBot: hex("#141a42"), line: hex("#ffe2cf"), accent: hex("#ffd39a"), orb: hex("#fff3d6") },
  { skyTop: hex("#02040f"), skyBot: hex("#0e2150"), m: [hex("#101a40"), hex("#0b1434"), hex("#070d24")], seaTop: hex("#0a2a52"), seaBot: hex("#01040b"), line: hex("#cfe6ff"), accent: hex("#9fd0ff"), orb: hex("#eef6ff") },
  { skyTop: hex("#03141c"), skyBot: hex("#1c3a4c"), m: [hex("#21404d"), hex("#17313d"), hex("#0e212a")], seaTop: hex("#0f3a44"), seaBot: hex("#03131a"), line: hex("#8affd6"), accent: hex("#c59bff"), orb: hex("#eafff7") },
  { skyTop: hex("#ffc27a"), skyBot: hex("#fff0d2"), m: [hex("#f0956b"), hex("#d2654f"), hex("#97404a")], seaTop: hex("#2c7a78"), seaBot: hex("#123d46"), line: hex("#fff7e4"), accent: hex("#ff9f43"), orb: hex("#fffaf0") },
  { skyTop: hex("#252a31"), skyBot: hex("#8d939c"), m: [hex("#5a5f68"), hex("#3b3f46"), hex("#22252a")], seaTop: hex("#2a2f36"), seaBot: hex("#0b0d10"), line: hex("#ece9e1"), accent: hex("#d7e3ee"), orb: hex("#ffffff") },
];
const CITY: Palette[] = [
  { skyTop: hex("#1a1038"), skyBot: hex("#d6547f"), m: [hex("#4a2a6e"), hex("#351f58"), hex("#231440")], seaTop: hex("#3a2a66"), seaBot: hex("#0c0a22"), line: hex("#ff8ae0"), accent: hex("#5ef0ff"), orb: hex("#ffe0f5") },
  { skyTop: hex("#020813"), skyBot: hex("#0b3a52"), m: [hex("#0f3550"), hex("#0b2740"), hex("#081a2e")], seaTop: hex("#0e2f4a"), seaBot: hex("#02060d"), line: hex("#5ef0ff"), accent: hex("#ff5ec8"), orb: hex("#e6fbff") },
  { skyTop: hex("#12041a"), skyBot: hex("#5a1a5e"), m: [hex("#4d1a55"), hex("#35103f"), hex("#220a2b")], seaTop: hex("#6b1f63"), seaBot: hex("#14061a"), line: hex("#ff6bd6"), accent: hex("#6bf0ff"), orb: hex("#ffe6fb") },
  { skyTop: hex("#f2a36a"), skyBot: hex("#ffd9b0"), m: [hex("#d97a6a"), hex("#b25563"), hex("#7c3a55")], seaTop: hex("#3b5a7a"), seaBot: hex("#17263b"), line: hex("#fff0dd"), accent: hex("#ff8a4a"), orb: hex("#fff6e6") },
  { skyTop: hex("#2a2f3a"), skyBot: hex("#7a8696"), m: [hex("#566274"), hex("#3a4352"), hex("#232a35")], seaTop: hex("#2a3340"), seaBot: hex("#0b0f15"), line: hex("#cfe6ff"), accent: hex("#7fe0ff"), orb: hex("#ffffff") },
];
const GLASS: Palette[] = [
  { skyTop: hex("#1d2c5a"), skyBot: hex("#b8c9ee"), m: [hex("#7f95c9"), hex("#5a70ab"), hex("#3d5088")], seaTop: hex("#bcd0f0"), seaBot: hex("#4f6aa8"), line: hex("#ffffff"), accent: hex("#bfe3ff"), orb: hex("#f6fbff") },
  { skyTop: hex("#01030c"), skyBot: hex("#0a1a3c"), m: [hex("#14264f"), hex("#0d1b3c"), hex("#071228")], seaTop: hex("#1b3b6f"), seaBot: hex("#030813"), line: hex("#d6f0ff"), accent: hex("#8fe3ff"), orb: hex("#f2fbff") },
  { skyTop: hex("#03141c"), skyBot: hex("#1c3a4c"), m: [hex("#21404d"), hex("#17313d"), hex("#0e212a")], seaTop: hex("#0f3a44"), seaBot: hex("#03131a"), line: hex("#8affd6"), accent: hex("#c59bff"), orb: hex("#eafff7") },
  { skyTop: hex("#cfe3f7"), skyBot: hex("#f6fbff"), m: [hex("#a9c6e6"), hex("#86a8d4"), hex("#5f84b8")], seaTop: hex("#e8f2ff"), seaBot: hex("#8fb0d8"), line: hex("#ffffff"), accent: hex("#7cc6ff"), orb: hex("#fffef6") },
  { skyTop: hex("#8d9aa8"), skyBot: hex("#dfe6ee"), m: [hex("#a6b2c0"), hex("#8794a4"), hex("#6a7888")], seaTop: hex("#c9d4e0"), seaBot: hex("#7e8c9c"), line: hex("#ffffff"), accent: hex("#cfe6ff"), orb: hex("#ffffff") },
];
const HOLLOW: Palette[] = [
  { skyTop: hex("#0f0a26"), skyBot: hex("#6a4a9a"), m: [hex("#3a2a66"), hex("#271c4d"), hex("#170f33")], seaTop: hex("#4a3a82"), seaBot: hex("#120b2a"), line: hex("#d9c8ff"), accent: hex("#9af5d0"), orb: hex("#f1eaff") },
  { skyTop: hex("#03020c"), skyBot: hex("#1c1450"), m: [hex("#1b1448"), hex("#120d33"), hex("#0a0722")], seaTop: hex("#2b2370"), seaBot: hex("#05030f"), line: hex("#c9b8ff"), accent: hex("#7dffc8"), orb: hex("#efe9ff") },
  { skyTop: hex("#050316"), skyBot: hex("#2a1a58"), m: [hex("#2a1a58"), hex("#1c1140"), hex("#10092a")], seaTop: hex("#3b2a80"), seaBot: hex("#08051a"), line: hex("#b8ffe0"), accent: hex("#ff9ad8"), orb: hex("#f4fff9") },
  { skyTop: hex("#8f78c8"), skyBot: hex("#e6dcff"), m: [hex("#8a72c0"), hex("#6a54a0"), hex("#4a3a7c")], seaTop: hex("#8f7acb"), seaBot: hex("#3d2f72"), line: hex("#ffffff"), accent: hex("#6cf0c0"), orb: hex("#fffdf6") },
  { skyTop: hex("#4a4468"), skyBot: hex("#aaa4c8"), m: [hex("#6e688e"), hex("#524c70"), hex("#383254")], seaTop: hex("#5e5880"), seaBot: hex("#1e1a34"), line: hex("#efeaff"), accent: hex("#c8f5ff"), orb: hex("#ffffff") },
];
/** Palettes by realm, in the order of REALMS: the Tides, the Dunes, the Rain City, the Glass Reach, the Hollow. */
const PALS: Palette[][] = [TIDES, DUNES, CITY, GLASS, HOLLOW];
/** The authored colours, kept so every ride can start from them: hue turned a different way each time, and the darkest tones lifted so the land never melts into the sky. */
const BASE: Palette[][] = PALS.map((set) => set.map((p) => ({ ...p, m: [p.m[0], p.m[1], p.m[2]] as [RGB, RGB, RGB] })));
function tone(c: RGB, hue: number): RGB {
  const cs = Math.cos(hue);
  const sn = Math.sin(hue);
  const k = 1 / 3;
  const s3 = Math.sqrt(1 / 3);
  const a = cs + (1 - cs) * k;
  const b = (1 - cs) * k - s3 * sn;
  const d = (1 - cs) * k + s3 * sn;
  const r = c[0] * a + c[1] * b + c[2] * d;
  const g = c[0] * d + c[1] * a + c[2] * b;
  const bl = c[0] * b + c[1] * d + c[2] * a;
  const lift = (v: number): number => Math.max(0, Math.min(255, Math.round(v + (1 - v / 255) * 30)));
  return [lift(r), lift(g), lift(bl)];
}
/** Re-colour every palette: `hue` in radians. Visual only. */
export function recolour(hue: number): void {
  PALS.forEach((set, i) =>
    set.forEach((p, j) => {
      const b = BASE[i][j];
      p.skyTop = tone(b.skyTop, hue);
      p.skyBot = tone(b.skyBot, hue);
      p.m = [tone(b.m[0], hue), tone(b.m[1], hue), tone(b.m[2], hue)];
      p.seaTop = tone(b.seaTop, hue);
      p.seaBot = tone(b.seaBot, hue);
      p.line = tone(b.line, hue);
      p.accent = tone(b.accent, hue);
      p.orb = tone(b.orb, hue);
    }),
  );
}
recolour(0);
const RMIX: RealmMix = makeMix();
const realmW = (m: RealmMix, i: number): number => (m.a === i ? 1 - m.k : 0) + (m.b === i ? m.k : 0);
/** The realms at the camera, set each frame; palettes melt between them as you cross a border. */
let RA = 0;
let RB = 0;
let RK = 0;
const palColor = (i: number, pick: (p: Palette) => RGB, out: RGB): RGB => {
  const a = pick(PALS[RA][i]);
  const b = pick(PALS[RB][i]);
  out[0] = a[0] + (b[0] - a[0]) * RK;
  out[1] = a[1] + (b[1] - a[1]) * RK;
  out[2] = a[2] + (b[2] - a[2]) * RK;
  return out;
};
const PTMP: RGB = [0, 0, 0];
const PICK_LINE = (p: Palette): RGB => p.line;
const PICK_ACCENT = (p: Palette): RGB => p.accent;
const EYES: readonly number[] = [-46, 46];
const EYE_ONE: readonly number[] = [0];

const ZONE_TINT: RGB[] = [hex("#ffd9a0"), hex("#ffc08a"), hex("#ffe9c4"), hex("#f2b0a0")];

/** One dune: a long gentle windward slope and a short steep slip face. 0 to 1 over a period of 2 pi. */
function dune(u: number): number {
  const q = u / (Math.PI * 2);
  const p = q - Math.floor(q);
  return p < 0.7 ? 0.5 - 0.5 * Math.cos((Math.PI * p) / 0.7) : 0.5 + 0.5 * Math.cos((Math.PI * (p - 0.7)) / 0.3);
}

function mixPal(w: readonly number[], pick: (p: Palette) => RGB, out: RGB): RGB {
  out[0] = out[1] = out[2] = 0;
  for (let i = 0; i < STYLE_COUNT; i++) {
    if (w[i] <= 0) continue;
    const c = palColor(i, pick, PTMP);
    out[0] += c[0] * w[i];
    out[1] += c[1] * w[i];
    out[2] += c[2] * w[i];
  }
  return out;
}

const css = (c: RGB, a = 1) => `rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},${a})`;
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const clamp = (v: number, lo: number, hi: number) => (v < lo ? lo : v > hi ? hi : v);
const hash = (n: number) => {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
};

function auraColor(aura: Aura, t: number, time: number, out: RGB): RGB {
  const mix = (a: string, b: string) => {
    const x = hex(a);
    const y = hex(b);
    out[0] = lerp(x[0], y[0], t);
    out[1] = lerp(x[1], y[1], t);
    out[2] = lerp(x[2], y[2], t);
  };
  switch (aura) {
    case "tide":
      mix("#2d6bff", "#3ee6d0");
      break;
    case "moth":
      mix("#bfb39a", "#fbf6e8");
      break;
    case "comet":
      mix("#6fa8ff", "#ffffff");
      break;
    case "lotus":
      mix("#ff6fbf", "#ffe3f2");
      break;
    case "starlight": {
      const tw = 0.5 + 0.5 * Math.sin(time * 5 + t * 9);
      mix("#7fa6ff", "#fff4cf");
      out[0] = lerp(out[0], 255, tw * 0.25);
      out[1] = lerp(out[1], 255, tw * 0.25);
      out[2] = lerp(out[2], 255, tw * 0.25);
      break;
    }
    case "prism": {
      const h = ((time * 90 + t * 300) % 360) / 60;
      const x = 1 - Math.abs((h % 2) - 1);
      const seg = Math.floor(h);
      const r = [1, x, 0, 0, x, 1][seg] ?? 1;
      const g = [x, 1, 1, x, 0, 0][seg] ?? 0;
      const b = [0, 0, x, 1, 1, x][seg] ?? 0;
      out[0] = 90 + r * 165;
      out[1] = 90 + g * 165;
      out[2] = 90 + b * 165;
      break;
    }
    default:
      mix("#ff5a2e", "#ffd59a");
  }
  return out;
}

/** Fixed-size particle pool: struct-of-arrays, overwritten round-robin, never reallocated. */
class Particles {
  readonly n = 700;
  x = new Float32Array(this.n);
  y = new Float32Array(this.n);
  vx = new Float32Array(this.n);
  vy = new Float32Array(this.n);
  life = new Float32Array(this.n);
  max = new Float32Array(this.n);
  size = new Float32Array(this.n);
  r = new Uint8Array(this.n);
  g = new Uint8Array(this.n);
  b = new Uint8Array(this.n);
  kind = new Uint8Array(this.n);
  density = 1;
  private next = 0;
  private rnd = mulberry32(99);

  spawn(x: number, y: number, vx: number, vy: number, life: number, size: number, c: RGB, kind: number): void {
    const i = this.next;
    this.next = (this.next + 1) % this.n;
    this.x[i] = x;
    this.y[i] = y;
    this.vx[i] = vx;
    this.vy[i] = vy;
    this.life[i] = life;
    this.max[i] = life;
    this.size[i] = size;
    this.r[i] = c[0];
    this.g[i] = c[1];
    this.b[i] = c[2];
    this.kind[i] = kind;
  }

  burst(x: number, y: number, count: number, speed: number, c: RGB, kind = 0, life = 0.9): void {
    const n = Math.max(1, Math.round(count * this.density));
    for (let k = 0; k < n; k++) {
      const a = this.rnd() * Math.PI * 2;
      const s = speed * (0.35 + this.rnd() * 0.65);
      this.spawn(x, y, Math.cos(a) * s, Math.sin(a) * s + speed * 0.3, life * (0.6 + this.rnd() * 0.6), 1.5 + this.rnd() * 2.5, c, kind);
    }
  }

  update(dt: number, time: number): void {
    for (let i = 0; i < this.n; i++) {
      if (this.life[i] <= 0) continue;
      this.life[i] -= dt;
      const k = this.kind[i];
      if (k === 0) this.vy[i] -= 420 * dt;
      else if (k === 2) {
        this.vx[i] += Math.sin(time * 2 + i) * 18 * dt;
        this.vy[i] += Math.cos(time * 1.7 + i * 0.3) * 18 * dt;
      }
      this.x[i] += this.vx[i] * dt;
      this.y[i] += this.vy[i] * dt;
    }
  }
}

export interface FrameState {
  spirit: Spirit;
  alpha: number;
  terrain: Terrain;
  weights: number[];
  time: number;
  dt: number;
  aura: Aura;
  holding: boolean;
  reducedMotion: boolean;
  speed: number;
  /** 0..1: the spirit's light. The world dims as it fades. */
  light: number;
  /** 0..3: flow tier, which brightens the trail. */
  tier: number;
  /** World x of the best distance so far, or -1. */
  bestX: number;
  /** The Lamp Road: how far your old lamps stand (0 = none) and which you have passed this ride. */
  roadTo: number;
  roadPassed: ReadonlySet<number>;
  /** Physics frame, for beat-timed hazards. */
  frame: number;
  /** Hazards can hurt (journey and daily, after the tips). */
  hazardsLive: boolean;
  /** 0..1 screen-shake strength from the settings. */
  shake: number;
  /** Full-screen flashes (lightning, beat lifts) allowed. */
  flashes: boolean;
  /** The Starlight Observatory in world space, and how far it has faded in (0 = not here). */
  obsX: number;
  obsY: number;
  obsA: number;
  /** 0..1: how much of the current Surge is left. */
  surge: number;
  /** Perfect-dive streak, which calls the dolphins. */
  streak: number;
  /** Scarf length from the worn gear, and whether a Surge is ready. */
  scarf: number;
  surgeReady: boolean;
  /** Another player's ghost, in world space, with its fade (0..1); null when there is none. */
  ghost: { x: number; y: number; angle: number; a: number } | null;
  /** The wandering rival spirit, same shape, drawn in warm light. */
  /** Worn rider skin id. */
  skin?: string;
  /** Board id, for its shape. */
  board?: string;
  rival?: { x: number; y: number; angle: number; a: number } | null;
  /** The title is showing (waiting for the first press), and how much of it is left (1 to 0). */
  title: boolean;
  intro: number;
  /** The tidal wave wall, in world space, with its fade; null when there is none. */
  tide: { x: number; a: number } | null;
  /** 0..1 each: how far into the eclipse, how close the storm front, and how thick the lagoon fog. */
  eclipse: number;
  storm: number;
  fog: number;
  /** The scarf paints a ribbon of light across the sky (LOCKED IN). */
  ribbon: boolean;
  /** 0..1: how present the white bird of the Fourth Canto is. */
  bird: number;
  /** The Hunter behind you: how far back, or null when there is none in sight. */
  hunter: { gap: number } | null;
  /** Boost orbs near the rider, and seconds of Echo left. */
  orbs: { x: number; y: number; kind: string; a: number }[];
  echo: number;
  /** Dragons coiled in the sky ahead, and seconds left riding one. */
  dragons: { x: number; y: number }[];
  ride: number;
}

const TRAIL_MAX = 120;

export class Renderer {
  private ctx: CanvasRenderingContext2D;
  private w = 1;
  private h = 1;
  private dpr = 1;
  private base = 1;
  scale = 1;
  private camX = 0;
  private camY = 0;
  private ready = false;
  private ridge = new Float32Array(512);
  private sea = new Float32Array(512);
  private trail = new Float32Array(TRAIL_MAX * 2);
  private trailCap = 48;
  private look: Look = { scarf: 1, surgeReady: false, surgeOn: 0, crouch: 0, lean: 0, arms: 0, flex: 0, skin: "nomad", board: "wake", air: 0, land: 0, trick: 0, spin: 0 };
  private beat: string | null = null;
  private storyBars = false;
  private airT = 0;
  private zoomD = new Damp(1);
  private camYD = new Damp(0);
  private visAngle = 0;
  private visReady = false;
  private wasAir = false;
  private trickSeed = 7;
  private airVy = 0;
  private shockX = new Float32Array(8);
  private shockY = new Float32Array(8);
  private shockAge = new Float32Array(8).fill(9);
  private shockHead = 0;
  private poseFlex = 0;
  private prevVy = 0;
  /** Foam left on the crests you carved, and ring fragments floating on the water. */
  private foamX = new Float32Array(160);
  private foamAge = new Float32Array(160).fill(99);
  private foamSize = new Float32Array(160);
  private foamHead = 0;
  private shard = new Float32Array(64 * 6);
  private shardHead = 0;
  private trailHead = 0;
  private trailLen = 0;
  readonly fx = new Particles();
  private texts: { text: string; x: number; y: number; life: number; big: boolean }[] = [];
  private stars: Float32Array;
  private grain: CanvasPattern | null = null;
  private vignette: HTMLCanvasElement | null = null;
  private shake = 0;
  private banner = { text: "", life: 0 };
  private tmp: RGB = [0, 0, 0];
  private tmp2: RGB = [0, 0, 0];
  private zoneTint = 0;
  private horizon = 0.74;
  private glow = 0;
  private waves: { x: number; y: number; life: number }[] = [];
  private moonX = 0;
  private moonY = 0;
  private zoom = 1;
  /** Blooms planted by perfect landings: x, age in seconds (negative = unused), seed. */
  private blooms = new Float32Array(48 * 3).fill(-1);
  private bloomHead = 0;
  /** The camera view: how close it sits, on top of the speed-driven zoom. */
  private viewK = 1;
  private viewName = "chase";
  private baseHorizon = 0.74;
  /** Eased camera offsets: sideways anchor, horizon height, roll, and a lift of the whole frame. */
  private cAx = 0;
  private cHz = 0;
  private cRoll = 0;
  private cUp = 0;
  private cK = 1;
  private punch = 0;
  private bars = 0;
  private barsTarget = 0;
  private bass = 0;
  /** Camera feel: where the spirit sits across the screen, roll, dive and surge shots, dolphin pod fade. */
  private ax = 0.32;
  private roll = 0;
  private tilt = 0;
  private diveK = 0;
  private surgeK = 0;
  private podA = 0;
  private pan = 0;
  private perch = new Map<number, number>();
  private poseCrouch = 0;
  private poseLean = 0;
  private poseArms = 0;
  /** Lifts the stars into the sky: in the eclipse and high above the clouds. */
  private skyBoost = 0;
  private eclipseK = 0;
  /** The glowing ribbon the scarf paints at x3.0: world x, y and age of each point. */
  private rib = new Float32Array(300 * 3);
  private ribHead = 0;
  private ribLen = 0;
  /** Golden afterimages left by a razor-thin move: x, y, angle, age. */
  private afterimg = new Float32Array(10 * 4).fill(99);
  private surfer = new Surfer();
  private view: View = { ctx: null as unknown as CanvasRenderingContext2D, w: 1, h: 1, scale: 1, sx: (x) => this.sx(x), sy: (y) => this.sy(y), wx: (x) => this.wx(x) };
  private calls: { text: string; kind: CalloutKind; x: number; y: number; life: number; big: boolean }[] = [];

  constructor(private canvas: HTMLCanvasElement) {
    const ctx = canvas.getContext("2d", { alpha: false, desynchronized: true });
    if (!ctx) throw new Error("Canvas 2D is not available");
    this.ctx = ctx;
    const r = mulberry32(7);
    this.stars = new Float32Array(170 * 3);
    for (let i = 0; i < 170; i++) {
      this.stars[i * 3] = r();
      this.stars[i * 3 + 1] = r() * 0.6;
      this.stars[i * 3 + 2] = 0.4 + r() * 1.4;
    }
    for (let i = 0; i < 6; i++) this.texts.push({ text: "", x: 0, y: 0, life: 0, big: false });
    for (let i = 0; i < 4; i++) this.waves.push({ x: 0, y: 0, life: 0 });
    for (let i = 0; i < 4; i++) this.calls.push({ text: "", kind: "clean", x: 0, y: 0, life: 0, big: false });
  }

  resize(cssW: number, cssH: number, dpr: number): void {
    this.w = Math.max(1, cssW);
    this.h = Math.max(1, cssH);
    this.dpr = dpr;
    this.canvas.width = Math.round(this.w * dpr);
    this.canvas.height = Math.round(this.h * dpr);
    this.base = clamp(Math.min(this.h / 820, this.w / 620), 0.5, 1.5);
    this.baseHorizon = this.w < this.h ? 0.66 : 0.74;
    this.horizon = this.baseHorizon;
    this.moonX = this.w * 0.74;
    this.moonY = this.h * 0.22;
    const g = document.createElement("canvas");
    g.width = g.height = 160;
    const gx = g.getContext("2d")!;
    const img = gx.createImageData(160, 160);
    const r = mulberry32(3);
    for (let i = 0; i < img.data.length; i += 4) {
      const v = 110 + r() * 145;
      img.data[i] = img.data[i + 1] = img.data[i + 2] = v;
      img.data[i + 3] = 255 * r() * 0.5;
    }
    gx.putImageData(img, 0, 0);
    this.grain = this.ctx.createPattern(g, "repeat");
    const v = document.createElement("canvas");
    v.width = Math.max(1, Math.round(this.w / 4));
    v.height = Math.max(1, Math.round(this.h / 4));
    const vx = v.getContext("2d")!;
    const rg = vx.createRadialGradient(v.width / 2, v.height / 2, Math.min(v.width, v.height) * 0.35, v.width / 2, v.height / 2, Math.max(v.width, v.height) * 0.72);
    rg.addColorStop(0, "rgba(0,0,0,0)");
    rg.addColorStop(1, "rgba(0,0,0,0.42)");
    vx.fillStyle = rg;
    vx.fillRect(0, 0, v.width, v.height);
    this.vignette = v;
  }

  pushTrail(x: number, y: number): void {
    this.trail[this.trailHead * 2] = x;
    this.trail[this.trailHead * 2 + 1] = y;
    this.trailHead = (this.trailHead + 1) % TRAIL_MAX;
    if (this.trailLen < this.trailCap) this.trailLen++;
  }

  /** A golden afterimage of the surfer, from the last few trail points: for razor-thin moves. */
  afterimage(): void {
    let n = 0;
    for (let k = 0; k < 6 && k * 3 + 1 < this.trailLen; k++) {
      const idx = (this.trailHead - 1 - k * 3 + TRAIL_MAX * 3) % TRAIL_MAX;
      const pv = (idx - 1 + TRAIL_MAX) % TRAIL_MAX;
      const o = n * 4;
      this.afterimg[o] = this.trail[idx * 2];
      this.afterimg[o + 1] = this.trail[idx * 2 + 1];
      this.afterimg[o + 2] = Math.atan2(this.trail[idx * 2 + 1] - this.trail[pv * 2 + 1], this.trail[idx * 2] - this.trail[pv * 2]);
      this.afterimg[o + 3] = -k * 0.06;
      n++;
    }
  }

  /** Longer light trail for some scarves. */
  setTrail(mult: number): void {
    this.trailCap = clamp(Math.round(48 * mult), 24, TRAIL_MAX);
    this.trailLen = Math.min(this.trailLen, this.trailCap);
  }

  /** Foam that lingers on the crest you just carved. */
  foam(x: number, size: number): void {
    const i = this.foamHead;
    this.foamHead = (i + 1) % 160;
    this.foamX[i] = x;
    this.foamAge[i] = 0;
    this.foamSize[i] = size;
  }

  /** A ring you flew through breaks into arcs that fall to the water and float there. */
  /** A bright shockwave ring that expands from a ring pickup. */
  shock(x: number, y: number): void {
    const i = this.shockHead;
    this.shockHead = (i + 1) % 8;
    this.shockX[i] = x;
    this.shockY[i] = y;
    this.shockAge[i] = 0;
  }

  private shockLayer(f: FrameState): void {
    const { ctx } = this;
    ctx.globalCompositeOperation = "lighter";
    for (let i = 0; i < 8; i++) {
      const a = this.shockAge[i];
      if (a >= 0.55) continue;
      this.shockAge[i] = a + f.dt;
      const k = a / 0.55;
      ctx.strokeStyle = "rgba(255,244,214," + (0.9 * (1 - k) * (1 - k)).toFixed(3) + ")";
      ctx.lineWidth = Math.max(1.5, 7 * (1 - k));
      ctx.beginPath();
      ctx.arc(this.sx(this.shockX[i]), this.sy(this.shockY[i]), (30 + 230 * k) * this.scale, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.globalCompositeOperation = "source-over";
  }

  shardRing(x: number, y: number): void {
    for (let k = 0; k < 8; k++) {
      const i = this.shardHead * 6;
      this.shardHead = (this.shardHead + 1) % 64;
      const a = (k / 8) * Math.PI * 2 + Math.random() * 0.4;
      this.shard[i] = x + Math.cos(a) * 40;
      this.shard[i + 1] = y + Math.sin(a) * 40;
      this.shard[i + 2] = Math.cos(a) * 170 + 80;
      this.shard[i + 3] = Math.sin(a) * 170 + 90;
      this.shard[i + 4] = 0;
      this.shard[i + 5] = a;
    }
  }

  resetTrail(): void {
    this.trailLen = 0;
    this.ready = false;
    for (const t of this.texts) t.life = 0;
    for (const w of this.waves) w.life = 0;
    for (const c of this.calls) c.life = 0;
    this.barsTarget = 0;
    this.perch.clear();
    this.ribLen = 0;
    this.afterimg.fill(99);
    this.surfer.reset();
  }

  /** A wipe-out: the rider bursts into glowing shards. */
  shatter(x: number, y: number, rgb: [number, number, number]): void {
    for (let i = 0; i < 40; i++) {
      const a = (i / 40) * Math.PI * 2 + Math.random() * 0.3;
      const sp = 260 + Math.random() * 420;
      this.fx.spawn(x, y, Math.cos(a) * sp, Math.sin(a) * sp + 180, 0.8 + Math.random() * 0.6, 4 + Math.random() * 5, rgb, 3);
    }
    this.kick(0.6);
    this.punchIn(0.08);
  }

  /** A story shot: overrides the chosen camera for a moment, with letterbox bars. */
  setBeat(name: string | null): void {
    this.beat = name;
    this.storyBars = name !== null;
  }

  /** Letterbox bars for LOCKED IN. */
  setCinema(on: boolean): void {
    this.barsTarget = on ? 1 : 0;
  }

  /** 0..1 bass loudness: the waves breathe with it. */
  setBass(level: number): void {
    this.bass = level;
  }

  /** A quick zoom-in that settles back, for impact. */
  /** A perfect landing plants a bloom in the ground behind you. */
  bloom(x: number): void {
    const i = this.bloomHead;
    this.bloomHead = (i + 1) % 48;
    this.blooms[i * 3] = x;
    this.blooms[i * 3 + 1] = 0;
    this.blooms[i * 3 + 2] = Math.random() * 10;
  }

  private bloomLayer(f: FrameState): void {
    const { ctx } = this;
    const col = mixPal(f.weights, (p) => p.accent, this.tmp);
    for (let i = 0; i < 48; i++) {
      const age = this.blooms[i * 3 + 1];
      if (age < 0) continue;
      const x = this.blooms[i * 3];
      const seed = this.blooms[i * 3 + 2];
      this.blooms[i * 3 + 1] = age + f.dt;
      if (age > MASTER_CONFIG.blooms.lifetime) {
        this.blooms[i * 3 + 1] = -1;
        continue;
      }
      const sx = this.sx(x);
      if (sx < -60 || sx > this.w + 60) continue;
      const gy = this.sy(f.terrain.height(x));
      const grow = Math.min(1, age / 0.9);
      const fade = age > 80 ? (90 - age) / 10 : 1;
      const h = (22 + (seed % 1) * 20) * this.scale * (1 - (1 - grow) * (1 - grow));
      const sway = Math.sin(f.time * 1.4 + seed) * 3 * this.scale * grow;
      ctx.globalAlpha = 0.9 * fade;
      ctx.strokeStyle = css(col, 0.85);
      ctx.lineWidth = Math.max(1, 1.6 * this.scale);
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(sx, gy + 2);
      ctx.quadraticCurveTo(sx + sway * 0.4, gy - h * 0.5, sx + sway, gy - h);
      ctx.moveTo(sx + sway * 0.45, gy - h * 0.55);
      ctx.lineTo(sx + sway * 0.45 - 6 * this.scale * grow, gy - h * 0.7);
      ctx.moveTo(sx + sway * 0.45, gy - h * 0.4);
      ctx.lineTo(sx + sway * 0.45 + 6 * this.scale * grow, gy - h * 0.55);
      ctx.stroke();
      ctx.globalCompositeOperation = "lighter";
      const pulse = 0.75 + 0.25 * Math.sin(f.time * 2.4 + seed);
      const g = ctx.createRadialGradient(sx + sway, gy - h, 0, sx + sway, gy - h, 14 * this.scale * grow);
      g.addColorStop(0, css(col, 0.85 * pulse));
      g.addColorStop(1, css(col, 0));
      ctx.fillStyle = g;
      ctx.fillRect(sx + sway - 14 * this.scale, gy - h - 14 * this.scale, 28 * this.scale, 28 * this.scale);
      ctx.globalCompositeOperation = "source-over";
    }
    ctx.globalAlpha = 1;
  }

  setView(name: string): void {
    this.viewName = name;
  }

  /** The angle for a view name; "cinema" cuts between the others by what the rider is doing. */
  private angle(f: FrameState, alt: number): { k: number; ax: number; hz: number; roll: number; up: number } {
    let n = this.beat ?? this.viewName;
    if (n === "cinema") {
      n = alt > 380 ? "epic" : this.diveK > 0.5 ? "close" : (["chase", "low", "track", "dutch"] as const)[Math.floor(f.time / 6.5) % 4];
    }
    switch (n) {
      case "close":
        return { k: 1.3, ax: 0, hz: 0, roll: 0, up: 0 };
      case "epic":
        return { k: 0.72, ax: 0, hz: 0, roll: 0, up: 0 };
      case "low":
        // Near the water, looking up: the rider sits low and the sky takes the frame.
        return { k: 1.18, ax: -0.02, hz: 0.12, roll: -0.03, up: -110 };
      case "drone":
        // High and wide, looking down on the line ahead.
        return { k: 0.62, ax: -0.06, hz: -0.2, roll: 0, up: 320 };
      case "track":
        // Beside the rider, level, no look-ahead.
        return { k: 1.05, ax: 0.16, hz: 0.02, roll: 0, up: 0 };
      case "dutch":
        return { k: 1.22, ax: 0.05, hz: 0.06, roll: 0.16, up: -30 };
      case "ahead":
        // From in front: the rider on the right, the way ahead filling the frame.
        return { k: 0.95, ax: 0.3, hz: -0.04, roll: 0, up: 60 };
      default:
        return { k: 1, ax: 0, hz: 0, roll: 0, up: 0 };
    }
  }

  punchIn(amount: number): void {
    this.punch = Math.max(this.punch, amount);
  }

  callout(text: string, kind: CalloutKind, x: number, y: number, big = false): void {
    let slot = this.calls[0];
    for (const c of this.calls) if (c.life < slot.life) slot = c;
    slot.text = text;
    slot.kind = kind;
    slot.x = x;
    slot.y = y;
    slot.big = big;
    slot.life = big ? 1.6 : 1.2;
  }

  popup(text: string, x: number, y: number, big = false): void {
    let slot = this.texts[0];
    for (const t of this.texts) if (t.life < slot.life) slot = t;
    slot.text = text;
    slot.x = x;
    slot.y = y;
    slot.life = big ? 1.8 : 1.4;
    slot.big = big;
  }

  showBanner(text: string): void {
    this.banner.text = text;
    this.banner.life = 3.6;
  }

  setZone(zone: number): void {
    this.zoneTint = zone;
  }

  /** A quick sideways lean of the whole picture, settling back: landings and wipe-outs. */
  swing(amount: number): void {
    this.tilt = Math.max(-0.08, Math.min(0.08, this.tilt + amount));
  }

  kick(amount: number): void {
    this.shake = Math.max(this.shake, amount);
  }

  /** A perfect dive: a ring of light runs out across the water and the sea glows for a moment. */
  pulse(x: number, y: number, strength: number): void {
    let slot = this.waves[0];
    for (const w of this.waves) if (w.life < slot.life) slot = w;
    slot.x = x;
    slot.y = y;
    slot.life = 1;
    this.glow = Math.min(1.4, this.glow + strength);
  }

  sx(x: number): number {
    return (x - this.camX) * this.scale + this.w * this.ax;
  }

  sy(y: number): number {
    return this.h * this.horizon - (y - this.camY) * this.scale;
  }

  wx(sx: number): number {
    return (sx - this.w * this.ax) / this.scale + this.camX;
  }

  draw(f: FrameState): void {
    realmAt(this.camX, RMIX);
    RA = RMIX.a;
    RB = RMIX.b;
    RK = RMIX.k;
    const { ctx, w, h } = this;
    const s = f.spirit;
    const px = lerp(s.px, s.x, f.alpha);
    const py = lerp(s.py, s.y, f.alpha);
    const ground = f.terrain.height(px);
    const alt = Math.max(0, py - ground);
    // Close by default. Height and speed ease it back gently; a dive pushes in, a Surge pulls out
    // and LOCKED IN slowly pushes in with a drifting lean. Impacts punch it in for a moment.
    const ease = (v: number, target: number, rate: number) => v + (target - v) * (this.ready ? 1 - Math.exp(-f.dt * rate) : 1);
    this.diveK = ease(this.diveK, f.holding && f.spirit.grounded ? 1 : 0, 5);
    this.surgeK = ease(this.surgeK, f.surge, 6);
    const speedZoom = 1 / (1 + Math.max(0, f.speed - 1500) / 7000);
    const shot = 1 + 0.1 * this.diveK + 0.07 * this.bars - 0.1 * this.surgeK;
    const targetZoom = clamp((700 / (alt + 700)) * speedZoom, 0.34, 1);
    // The title is a high, wide pan over the sea; pressing play swoops the camera down behind the surfer.
    // On the title the camera only drifts a little either side, so the surfer never leaves the frame.
    if (f.title) this.pan += ((f.reducedMotion ? 0 : 150 * Math.sin(f.time * 0.3)) - this.pan) * (1 - Math.exp(-f.dt * 2));
    else this.pan += (0 - this.pan) * (1 - Math.exp(-f.dt * 2.2));
    const cam = this.angle(f, alt);
    const ck = f.title ? 1 : 1 - Math.exp(-f.dt * 2.4);
    this.cK += (cam.k - this.cK) * ck;
    this.cAx += (cam.ax - this.cAx) * ck;
    this.cHz += (cam.hz - this.cHz) * ck;
    this.cRoll += ((f.reducedMotion ? 0 : cam.roll) - this.cRoll) * ck;
    this.cUp += (cam.up - this.cUp) * ck;
    this.viewK = this.cK;
    this.horizon = this.baseHorizon + this.cHz;
    const zoomTarget = clamp(this.base * 1.28, 0.6, 1.5) * targetZoom * shot * (1 - 0.3 * f.intro) * (1 - MASTER_CONFIG.camera.flowWiden * f.tier);
    if (this.ready) this.zoom = this.zoomD.step(zoomTarget, f.dt, 0.32);
    else {
      this.zoomD.snap(zoomTarget);
      this.zoom = zoomTarget;
    }
    // Look ahead: the faster you go, the further left the spirit sits.
    const speedN = clamp((f.speed - 500) / 2000, 0, 1);
    this.ax = ease(this.ax, 0.34 - 0.11 * speedN - 0.03 * this.surgeK + 0.16 * f.intro + this.cAx, 2);
    // Roll with the path, a lean kicked by impacts, and a slow drift while LOCKED IN.
    const path = Math.atan2(f.spirit.vy, f.spirit.vx);
    const rollTarget = f.reducedMotion ? 0 : clamp(path * 0.16 + this.tilt + Math.sin(f.time * 0.45) * 0.035 * this.bars, -0.08, 0.08);
    this.roll = ease(this.roll, rollTarget + this.cRoll, 3.2);
    this.tilt *= Math.exp(-f.dt * 2.4);
    this.punch = Math.max(0, this.punch - f.dt * 0.35);
    this.scale = this.zoom * this.viewK * (1 + (f.reducedMotion ? 0 : this.punch));
    this.bars += (Math.max(this.barsTarget, this.storyBars ? 1 : 0) - this.bars) * (1 - Math.exp(-f.dt * 5));
    this.camX = px + this.pan;
    const depth = Math.max(0, ground - py);
    const lead = clamp(f.spirit.vy * 0.11, -150, 150);
    // Past a modest height the camera rises with the spirit, so a thunderhead or a sky-rail never takes it off screen.
    const targetY = ground + Math.max(0, alt - 600) * 0.9 - depth * 0.85 + lead + (f.title ? 60 : 240) * f.intro + this.cUp;
    if (this.ready) this.camY = this.camYD.step(targetY, f.dt, 0.26);
    else {
      this.camYD.snap(targetY);
      this.camY = targetY;
    }
    this.ready = true;
    this.fx.update(f.dt, f.time);
    this.glow = Math.max(0, this.glow - f.dt * 1.2);
    const wt = f.weights;

    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    if (this.shake > 0 && !f.reducedMotion && f.shake > 0) {
      const a = this.shake * 6 * f.shake;
      ctx.translate(flow(f.time, 1) * a * 0.5, flow(f.time, 2) * a * 0.5);
    }
    this.shake = Math.max(0, this.shake - f.dt * 3);

    // The world layers roll about the middle of the screen; the scale keeps the corners covered.
    ctx.save();
    if (Math.abs(this.roll) > 0.0005) {
      const r = Math.abs(this.roll);
      const cover = Math.max(Math.cos(r) + (w / h) * Math.sin(r), Math.cos(r) + (h / w) * Math.sin(r));
      ctx.translate(w / 2, h / 2);
      ctx.rotate(this.roll);
      ctx.scale(cover, cover);
      ctx.translate(-w / 2, -h / 2);
    }
    const high = clamp((alt - 1800) / 1200, 0, 1);
    this.eclipseK = f.eclipse;
    this.skyBoost = Math.max(f.eclipse, high);
    this.sky(f, wt);
    this.stormFront(f);
    this.meteors(f);
    this.view.ctx = ctx;
    this.view.w = w;
    this.view.h = h;
    this.view.scale = this.scale;
    // Landmarks stand between the far and middle ranges.
    this.mountains(wt, () => landmarks(this.view, this.camX, ground, f.time, mixPal(wt, (p) => p.skyBot, this.tmp), wt[MOON] + wt[AUR] * 0.9 + wt[TW] * 0.35));
    this.midSea(f, wt);
    deepLife(this.view, this.camX, f.time, mixPal(wt, (p) => p.skyBot, this.tmp));
    birds(this.view, f.time, wt[3] + wt[4] > 0.5);
    if (f.obsA > 0) observatory(this.view, f.obsX, f.obsY, f.time, f.obsA);
    this.bestMarker(f);
    thunderheads(this.view, f.terrain, f.time, f.flashes && !f.reducedMotion);
    rails(this.view, f.terrain, f.time, f.spirit.rail);
    shrines(this.view, f.terrain, f.time, f.spirit.chainId, f.spirit.chainN, f.spirit.bless);
    cantoGates(this.view, f.terrain, f.time);
    if (f.roadTo > 0) lampRoad(this.view, f.terrain, f.time, f.roadTo, f.roadPassed);
    this.ringsLayer(f);
    this.runes(f);
    this.seaLayer(f, wt);
    leviathan(this.view, f.terrain, f.time);
    whirls(this.view, f.terrain, f.time);
    this.view.ctx = ctx;
    this.view.w = w;
    this.view.h = h;
    this.view.scale = this.scale;
    caustics(this.view, f.terrain, f.time, f.spirit.under);
    caverns(this.view, f.terrain, f.time);
    abyss(this.view, f.terrain, f.time);
    meteors(this.view, f.terrain, f.time, f.frame);
    hazards(this.view, f.terrain, f.frame, f.hazardsLive, f.spirit.bless);
    this.fogLayer(f, px, py);
    this.bloomLayer(f);
    this.hunterLayer(f);
    this.orbLayer(f);
    this.dragonIdle(f);
    if (f.bird > 0.02) albatross(this.view, px, py, f.time, f.bird);
    life(this.view, f.terrain, f.time, wt[MOON] + wt[AUR] * 0.9 + wt[TW] * 0.35);
    perched(this.view, f.terrain, this.perch, px, f.time, mixPal(wt, (p) => p.skyBot, this.tmp));
    this.traces(f);
    this.mist(f, wt);
    this.podA = ease(this.podA, f.streak >= 3 ? 1 : 0, f.streak >= 3 ? 1.2 : 0.6);
    if (this.podA > 0.02) pod(this.view, f.terrain, px, f.time, this.podA);
    this.trailLayer(f, px, py);
    this.ribbonLayer(f, px, py);
    this.afterLayer(f);
    this.ghostLayer(f.ghost, "170,220,255");
    this.ghostLayer(f.rival ?? null, "255,196,120");
    this.particlesLayer(f, wt);
    this.shockLayer(f);
    this.spiritLayer(f, px, py);
    this.tideLayer(f);
    this.motes(f, wt);
    framing(this.view, this.camX, f.time, mixPal(wt, (p) => p.skyBot, this.tmp));
    this.weatherLayer(f, wt);
    this.textLayer(f);
    ctx.restore();
    this.bannerLayer(f);
    this.titleLayer(f);

    const paperish = wt[TW] + wt[PAPER];
    if (this.grain && paperish > 0.01) {
      ctx.globalAlpha = 0.09 * paperish;
      ctx.fillStyle = this.grain;
      ctx.fillRect(-20, -20, w + 40, h + 40);
      ctx.globalAlpha = 1;
    }
    // As the light fades, the night closes in.
    if (f.light < 0.999) {
      ctx.fillStyle = `rgba(4,4,16,${(1 - f.light) * 0.5})`;
      ctx.fillRect(-20, -20, w + 40, h + 40);
    }
    // A soft lift of light on every beat, stronger when the music is locked in.
    if (!f.reducedMotion && f.flashes) {
      const ph = (f.frame % 41) / 41;
      const beat = Math.max(0, 1 - ph * 5);
      if (beat > 0) {
        ctx.fillStyle = `rgba(255,255,255,${beat * (0.025 + this.bars * 0.05)})`;
        ctx.fillRect(-20, -20, w + 40, h + 40);
      }
    }
    if (f.spirit.under) {
      ctx.fillStyle = "rgba(0,30,60,0.22)";
      ctx.fillRect(-20, -20, w + 40, h + 40);
    }
    if (this.vignette) ctx.drawImage(this.vignette, 0, 0, w, h);
    if (this.bars > 0.005) {
      const bh = h * 0.085 * this.bars;
      ctx.fillStyle = "#000";
      ctx.fillRect(-20, -20, w + 40, bh + 20);
      ctx.fillRect(-20, h - bh, w + 40, bh + 20);
    }
  }

  private sky(f: FrameState, wt: number[]): void {
    const { ctx, w, h } = this;
    const g = ctx.createLinearGradient(0, 0, 0, h * 0.8);
    g.addColorStop(0, css(mixPal(wt, (p) => p.skyTop, this.tmp)));
    g.addColorStop(1, css(mixPal(wt, (p) => p.skyBot, this.tmp)));
    ctx.fillStyle = g;
    ctx.fillRect(-20, -20, w + 40, h + 40);

    // High above the clouds and in the eclipse the sky darkens and the stars come out, even by day.
    if (this.skyBoost > 0.01) {
      ctx.fillStyle = `rgba(2,4,18,${0.62 * this.skyBoost})`;
      ctx.fillRect(-20, -20, w + 40, h + 40);
    }
    const night = Math.min(1.2, wt[MOON] + wt[AUR] * 0.9 + wt[TW] * 0.35 + wt[INK] * 0.05 + this.skyBoost);
    if (night > 0.01) {
      ctx.fillStyle = "#fff";
      for (let i = 0; i < 170; i++) {
        const tw = 0.55 + 0.45 * Math.sin(f.time * (1 + (i % 5) * 0.4) + i);
        ctx.globalAlpha = night * tw * 0.9;
        const x = (((this.stars[i * 3] * w - this.camX * 0.01) % w) + w) % w;
        const sz = this.stars[i * 3 + 2];
        ctx.fillRect(x, this.stars[i * 3 + 1] * h, sz, sz);
      }
      ctx.globalAlpha = 1;
      // A shooting star every few seconds, never two at once.
      const period = 6.3;
      const n = Math.floor(f.time / period);
      const ph = (f.time % period) / 0.9;
      if (ph < 1 && !f.reducedMotion) {
        const sx = w * (0.15 + hash(n) * 0.6);
        const sy = h * (0.05 + hash(n + 9) * 0.18);
        const len = 160 + hash(n + 3) * 120;
        const hx = sx + len * ph;
        const hy = sy + len * 0.35 * ph;
        const tg = ctx.createLinearGradient(hx, hy, hx - 90, hy - 32);
        tg.addColorStop(0, `rgba(255,255,255,${night * (1 - ph)})`);
        tg.addColorStop(1, "rgba(255,255,255,0)");
        ctx.strokeStyle = tg;
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(hx, hy);
        ctx.lineTo(hx - 90, hy - 32);
        ctx.stroke();
      }
    }

    // Aurora curtains: slow green and violet bands breathing across the sky.
    if (wt[AUR] > 0.01) {
      ctx.globalCompositeOperation = "lighter";
      for (let band = 0; band < 3; band++) {
        const top = h * (0.08 + band * 0.07);
        const col = band === 1 ? "255,170,110" : "255,120,80";
        const g2 = ctx.createLinearGradient(0, top - 20, 0, top + h * 0.22);
        g2.addColorStop(0, `rgba(${col},0)`);
        g2.addColorStop(0.35, `rgba(${col},${0.1 * wt[AUR]})`);
        g2.addColorStop(1, `rgba(${col},0)`);
        ctx.fillStyle = g2;
        ctx.beginPath();
        const step = 24;
        for (let x = -step; x <= w + step; x += step) {
          const y = top + Math.sin(x * 0.006 + f.time * 0.25 + band * 2) * 26 + Math.sin(x * 0.017 - f.time * 0.4 + band) * 10;
          if (x === -step) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        for (let x = w + step; x >= -step; x -= step) {
          const y = top + h * 0.2 + Math.sin(x * 0.005 + f.time * 0.2 + band) * 30;
          ctx.lineTo(x, y);
        }
        ctx.closePath();
        ctx.fill();
      }
      ctx.globalCompositeOperation = "source-over";
    }

    // The moon at night, a paper sun at dawn, both with a soft halo.
    const mx = this.moonX;
    const my = this.moonY;
    const moon = wt[TW] * 0.8 + wt[MOON] + wt[AUR] * 0.6;
    if (moon > 0.01) {
      const r = Math.min(w, h) * 0.06;
      const silver = wt[MOON] + wt[AUR] > wt[TW];
      const pulse = 1 + 0.06 * Math.sin(f.time * 0.8);
      const mg = ctx.createRadialGradient(mx, my, r * 0.5, mx, my, r * 4.2 * pulse);
      mg.addColorStop(0, silver ? "rgba(214,232,255,0.42)" : "rgba(255,236,214,0.42)");
      mg.addColorStop(1, "rgba(0,0,0,0)");
      ctx.globalAlpha = moon;
      ctx.fillStyle = mg;
      ctx.fillRect(mx - r * 5, my - r * 5, r * 10, r * 10);
      ctx.fillStyle = silver ? "#eef5ff" : "#fff1e2";
      ctx.beginPath();
      ctx.arc(mx, my, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = silver ? "rgba(150,170,205,0.22)" : "rgba(220,170,150,0.2)";
      ctx.beginPath();
      ctx.arc(mx - r * 0.3, my - r * 0.2, r * 0.22, 0, Math.PI * 2);
      ctx.arc(mx + r * 0.32, my + r * 0.28, r * 0.15, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
    }
    if (wt[PAPER] > 0.01) {
      const r = Math.min(w, h) * 0.11;
      ctx.globalAlpha = wt[PAPER];
      const cols = ["#ffe3a8", "#ffd27a", "#ffbe55", "#ffa83d"];
      for (let i = 0; i < 4; i++) {
        ctx.fillStyle = "rgba(120,50,20,0.18)";
        ctx.beginPath();
        ctx.arc(mx + 4, my + 6, r * (1 - i * 0.2), 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = cols[i];
        ctx.beginPath();
        ctx.arc(mx, my, r * (1 - i * 0.2), 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    }

    if (this.eclipseK > 0.02) {
      // The eclipse: a black disc over the moon (or sun) with a ring of corona.
      const r = Math.min(w, h) * (wt[PAPER] > 0.5 ? 0.115 : 0.07);
      ctx.globalCompositeOperation = "lighter";
      const cg = ctx.createRadialGradient(mx, my, r * 0.9, mx, my, r * 3.4);
      cg.addColorStop(0, `rgba(255,214,150,${0.6 * this.eclipseK})`);
      cg.addColorStop(1, "rgba(255,180,100,0)");
      ctx.fillStyle = cg;
      ctx.fillRect(mx - r * 3.4, my - r * 3.4, r * 6.8, r * 6.8);
      ctx.globalCompositeOperation = "source-over";
      ctx.fillStyle = `rgba(2,3,10,${0.97 * this.eclipseK})`;
      ctx.beginPath();
      ctx.arc(mx, my, r * 1.02, 0, Math.PI * 2);
      ctx.fill();
    }
    // High haze: a few long thin streaks, nothing more.
    const haze = wt[TW] + wt[PAPER] + wt[INK] * 0.5;
    if (haze > 0.01) {
      ctx.fillStyle = `rgba(255,236,210,${0.07 * haze})`;
      for (let i = 0; i < 4; i++) {
        const span = w + 600;
        const cx = (((i * 421 + 60 - this.camX * 0.03 - f.time * 4) % span) + span) % span - 300;
        ctx.fillRect(cx, h * (0.14 + ((i * 47) % 28) / 100), 260 + (i % 3) * 120, 2);
      }
    }
  }

  private puff(x: number, y: number, r: number): void {
    const { ctx } = this;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.arc(x + r * 0.9, y + r * 0.15, r * 0.75, 0, Math.PI * 2);
    ctx.arc(x - r * 0.9, y + r * 0.2, r * 0.65, 0, Math.PI * 2);
    ctx.fill();
  }

  private mountains(wt: number[], between?: () => void): void {
    const { ctx, w, h } = this;
    const step = 12;
    const n = Math.min(255, Math.ceil(w / step) + 2);
    const ms = lerp(1, this.scale / this.base, 0.35);
    const parallax = [0.06, 0.14, 0.28];
    for (let layer = 0; layer < 3; layer++) {
      if (layer === 1) between?.();
      const amp = h * (0.2 - layer * 0.035) * ms;
      const baseY = h * (0.5 + layer * 0.07) + (1 - ms) * h * 0.08;
      const off = this.camX * parallax[layer] * 0.6;
      const seed = layer * 1.7;
      for (let i = 0; i < n; i++) {
        const x = i * step;
        const u = (x + off) / (380 - layer * 60);
        const y = baseY - amp * (0.3 + 0.5 * dune(u + seed) + 0.22 * dune(u * 0.43 + seed * 3) + 0.04 * Math.sin(u * 5.1));
        this.ridge[i * 2] = x;
        this.ridge[i * 2 + 1] = y;
      }
      const col = mixPal(wt, (p) => p.m[layer], this.tmp);
      const sky = mixPal(wt, (p) => p.skyBot, this.tmp2);
      const fillRidge = (dx: number, dy: number) => {
        ctx.beginPath();
        ctx.moveTo(this.ridge[0] + dx, h + 10);
        for (let i = 0; i < n; i++) ctx.lineTo(this.ridge[i * 2] + dx, this.ridge[i * 2 + 1] + dy);
        ctx.lineTo(this.ridge[(n - 1) * 2] + dx, h + 10);
        ctx.closePath();
        ctx.fill();
      };
      const strokeRidge = (dy = 0) => {
        ctx.beginPath();
        for (let i = 0; i < n; i++) ctx[i ? "lineTo" : "moveTo"](this.ridge[i * 2], this.ridge[i * 2 + 1] + dy);
        ctx.stroke();
      };
      // Atmospheric haze: the far range sits closer to the colour of the sky.
      const haze = (2 - layer) * 0.18;
      if (layer < 2) {
        // Distance pales and cools everything: the far range nearly melts into the sky.
        ctx.fillStyle = css(sky, haze * 1.4);
        fillRidge(0, 0);
      }
      if (wt[TW] > 0.01) {
        ctx.fillStyle = css(col, 0.42 * wt[TW]);
        fillRidge(0, 0);
        fillRidge(-3, 5);
        fillRidge(4, 10);
        ctx.strokeStyle = css(col, 0.35 * wt[TW]);
        ctx.lineWidth = 2;
        strokeRidge(1);
      }
      const glowy = wt[MOON] + wt[AUR];
      if (glowy > 0.01) {
        ctx.fillStyle = css(col, glowy);
        fillRidge(0, 0);
        if (haze > 0) {
          ctx.fillStyle = css(sky, haze * glowy * 0.6);
          fillRidge(0, 0);
        }
        ctx.globalCompositeOperation = "lighter";
        for (const [i, wgt] of [
          [MOON, wt[MOON]],
          [AUR, wt[AUR]],
        ] as const) {
          if (wgt < 0.01) continue;
          const glow = palColor(i, layer === 2 ? PICK_LINE : PICK_ACCENT, PTMP);
          ctx.strokeStyle = css(glow, 0.1 * wgt);
          ctx.lineWidth = 8;
          strokeRidge();
          ctx.strokeStyle = css(glow, (0.25 + layer * 0.15) * wgt);
          ctx.lineWidth = 1.3;
          strokeRidge();
        }
        ctx.globalCompositeOperation = "source-over";
      }
      if (wt[PAPER] > 0.01) {
        ctx.fillStyle = `rgba(70,20,15,${0.26 * wt[PAPER]})`;
        fillRidge(6, 8);
        ctx.fillStyle = css(col, wt[PAPER]);
        fillRidge(0, 0);
      }
      if (wt[INK] > 0.01) {
        let top = h;
        for (let i = 0; i < n; i++) top = Math.min(top, this.ridge[i * 2 + 1]);
        const g = ctx.createLinearGradient(0, top, 0, top + h * 0.32);
        g.addColorStop(0, css(col, 0.95 * wt[INK]));
        g.addColorStop(1, css(sky, 0));
        ctx.fillStyle = g;
        fillRidge(0, 0);
        ctx.strokeStyle = css(col, 0.9 * wt[INK]);
        ctx.lineWidth = 3 - layer * 0.6;
        strokeRidge();
      }
    }
  }

  private bestMarker(f: FrameState): void {
    if (f.bestX <= 0) return;
    const x = this.sx(f.bestX);
    if (x < -40 || x > this.w + 40) return;
    const { ctx, h } = this;
    const top = this.sy(f.terrain.height(f.bestX));
    const g = ctx.createLinearGradient(0, 0, 0, top);
    g.addColorStop(0, "rgba(255,230,170,0)");
    g.addColorStop(1, "rgba(255,230,170,0.35)");
    ctx.fillStyle = g;
    ctx.fillRect(x - 3, 0, 6, top);
    ctx.fillStyle = "rgba(255,240,210,0.85)";
    ctx.font = "600 11px ui-rounded, system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("BEST", x, Math.min(top - 10, h * 0.3));
    ctx.textAlign = "start";
  }

  private seaLayer(f: FrameState, wt: number[]): void {
    const { ctx, w, h } = this;
    const step = 6;
    const n = Math.min(255, Math.ceil(w / step) + 2);
    const calm = f.reducedMotion ? 0.3 : 1;
    for (let i = 0; i < n; i++) {
      const x = i * step - 4;
      const wx = this.wx(x);
      // Visual-only ripples ride on top of the physics surface.
      const ripple = (Math.sin(wx * 0.045 + f.time * 2.1) * 1.3 + Math.sin(wx * 0.011 - f.time * 1.2) * 1.9) * calm * (1 + this.bass * 3.5);
      this.sea[i * 2] = x;
      this.sea[i * 2 + 1] = this.sy(f.terrain.height(wx)) + ripple;
    }
    let top = h;
    for (let i = 0; i < n; i++) top = Math.min(top, this.sea[i * 2 + 1]);
    const path = (dy: number) => {
      ctx.beginPath();
      ctx.moveTo(this.sea[0], h + 10);
      for (let i = 0; i < n; i++) ctx.lineTo(this.sea[i * 2], this.sea[i * 2 + 1] + dy);
      ctx.lineTo(this.sea[(n - 1) * 2], h + 10);
      ctx.closePath();
    };
    const edge = (dy: number) => {
      ctx.beginPath();
      for (let i = 0; i < n; i++) ctx[i ? "lineTo" : "moveTo"](this.sea[i * 2], this.sea[i * 2 + 1] + dy);
      ctx.stroke();
    };

    if (wt[PAPER] > 0.01) {
      ctx.fillStyle = `rgba(20,30,30,${0.3 * wt[PAPER]})`;
      path(-7);
      ctx.fill();
    }
    const g = ctx.createLinearGradient(0, top, 0, h);
    g.addColorStop(0, css(mixPal(wt, (p) => p.seaTop, this.tmp)));
    g.addColorStop(1, css(mixPal(wt, (p) => p.seaBot, this.tmp)));
    ctx.fillStyle = g;
    path(0);
    ctx.fill();

    // Leeward faces fall into shadow: every slope that climbs to the right darkens under its crest.
    for (let layer = 0; layer < 2; layer++) {
      const depth = (layer ? 110 : 44) * this.scale;
      ctx.fillStyle = layer ? "rgba(48,14,28,0.12)" : "rgba(48,14,28,0.16)";
      ctx.beginPath();
      ctx.moveTo(this.sea[0], this.sea[1]);
      for (let i = 1; i < n; i++) ctx.lineTo(this.sea[i * 2], this.sea[i * 2 + 1]);
      let k = 0;
      for (let i = n - 1; i >= 0; i--) {
        const prev = this.sea[Math.max(0, i - 1) * 2 + 1];
        const up = (prev - this.sea[i * 2 + 1]) / step;
        k += (Math.min(1, Math.max(0, (up - 0.06) / 0.5)) - k) * 0.3;
        ctx.lineTo(this.sea[i * 2], this.sea[i * 2 + 1] + k * depth);
      }
      ctx.closePath();
      ctx.fill();
    }

    const line = mixPal(wt, (p) => p.line, this.tmp);
    const tint = ZONE_TINT[this.zoneTint];
    for (let c = 0; c < 3; c++) line[c] = lerp(line[c], tint[c], 0.22);
    const lift = this.glow + this.bass * 0.5;

    ctx.strokeStyle = css(line, 0.18);
    ctx.lineWidth = 2;
    edge(24 * this.scale + 10);
    ctx.strokeStyle = css(line, 0.08);
    edge(60 * this.scale + 22);

    if (wt[TW] > 0.01) {
      ctx.strokeStyle = css(line, 0.9 * wt[TW]);
      ctx.lineWidth = 2.5;
      edge(0);
      ctx.strokeStyle = css(line, 0.35 * wt[TW]);
      ctx.lineWidth = 6;
      edge(4);
    }
    const glowy = wt[MOON] + wt[AUR];
    if (glowy > 0.01 || lift > 0.01) {
      ctx.globalCompositeOperation = "lighter";
      ctx.strokeStyle = css(line, 0.12 * glowy + 0.14 * lift);
      ctx.lineWidth = 14 + lift * 10;
      edge(0);
      ctx.strokeStyle = css(line, 0.35 * glowy + 0.3 * lift);
      ctx.lineWidth = 5;
      edge(0);
      ctx.strokeStyle = css(line, Math.min(1, glowy + lift * 0.5));
      ctx.lineWidth = 1.6;
      edge(0);
      ctx.globalCompositeOperation = "source-over";
    }
    if (wt[PAPER] > 0.01) {
      ctx.strokeStyle = css(line, wt[PAPER]);
      ctx.lineWidth = 3;
      edge(0);
    }
    if (wt[INK] > 0.01) {
      ctx.strokeStyle = css(line, 0.85 * wt[INK]);
      ctx.lineCap = "round";
      for (let i = 0; i + 2 < n; i += 2) {
        ctx.lineWidth = 1.5 + 2.5 * (0.5 + 0.5 * Math.sin(i * 0.37 + this.camX * 0.002));
        ctx.beginPath();
        ctx.moveTo(this.sea[i * 2], this.sea[i * 2 + 1]);
        ctx.lineTo(this.sea[(i + 2) * 2], this.sea[(i + 2) * 2 + 1]);
        ctx.stroke();
      }
      ctx.lineCap = "butt";
    }

    // Perfect-dive rings running out across the water.
    for (const wv of this.waves) {
      if (wv.life <= 0) continue;
      wv.life -= f.dt * 1.1;
      const t = 1 - Math.max(0, wv.life);
      ctx.strokeStyle = css(line, 0.6 * Math.max(0, wv.life));
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(this.sx(wv.x), this.sy(wv.y) + 4, 20 + t * 220 * this.scale, 4 + t * 26 * this.scale, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
  }

  private ringsLayer(f: FrameState): void {
    const { ctx } = this;
    const from = Math.floor(this.wx(-100) / RING_CHUNK);
    const to = Math.floor(this.wx(this.w + 100) / RING_CHUNK);
    const accent = mixPal(f.weights, (p) => p.accent, this.tmp);
    for (let c = Math.max(0, from); c <= to; c++) {
      for (const r of f.terrain.rings(c)) {
        if (r.taken || r.shrine >= 0) continue;
        const split = r.splitAt >= 0;
        const off = split ? Math.min(80, (f.frame - r.splitAt) * 4) : 0;
        for (const sign of split ? [1, -1] : [0]) {
        const x = this.sx(r.x);
        const y = this.sy(r.y + sign * off);
        const breathe = 1 + 0.05 * Math.sin(f.time * 3 + r.x);
        const rad = r.r * this.scale * breathe * (split ? 0.7 : 1);
        ctx.globalCompositeOperation = "lighter";
        ctx.strokeStyle = css(accent, 0.18);
        ctx.lineWidth = 10;
        ctx.beginPath();
        ctx.arc(x, y, rad, 0, Math.PI * 2);
        ctx.stroke();
        ctx.globalCompositeOperation = "source-over";
        // A dark under-stroke keeps the ring readable on any sky.
        ctx.strokeStyle = "rgba(6,4,18,0.6)";
        ctx.lineWidth = 6.5;
        ctx.beginPath();
        ctx.arc(x, y, rad, 0, Math.PI * 2);
        ctx.stroke();
        ctx.strokeStyle = css(accent, 1);
        ctx.lineWidth = 3.4;
        ctx.beginPath();
        ctx.arc(x, y, rad, 0, Math.PI * 2);
        ctx.stroke();
        ctx.fillStyle = css(accent, 0.9);
        for (let i = 0; i < 3; i++) {
          const a = f.time * 1.4 + (i * Math.PI * 2) / 3;
          ctx.fillRect(x + Math.cos(a) * rad - 1.5, y + Math.sin(a) * rad - 1.5, 3, 3);
        }
        }
      }
    }
  }

  private trailLayer(f: FrameState, px: number, py: number): void {
    const { ctx } = this;
    if (this.trailLen < 2) return;
    // The trail answers how you move: faster is wider, higher tiers burn brighter.
    const sp = clamp(f.speed / 1600, 0.35, 1.3);
    const wide = (f.aura === "comet" ? 1.7 : 1) * sp * (1 + f.tier * 0.15);
    const bright = (0.55 + f.tier * 0.15) * (0.5 + 0.5 * f.light);
    ctx.lineCap = "round";
    ctx.globalCompositeOperation = f.weights[PAPER] > 0.5 ? "source-over" : "lighter";
    let lx = 0;
    let ly = 0;
    for (let i = 0; i <= this.trailLen; i++) {
      let x: number;
      let y: number;
      if (i === this.trailLen) {
        x = px;
        y = py;
      } else {
        const idx = (this.trailHead - this.trailLen + i + TRAIL_MAX) % TRAIL_MAX;
        x = this.trail[idx * 2];
        y = this.trail[idx * 2 + 1];
      }
      const sx = this.sx(x);
      const sy = this.sy(y);
      if (i > 0) {
        const t = i / this.trailLen;
        const c = auraColor(f.aura, t, f.time, this.tmp);
        const flicker = f.aura === "moth" ? 0.6 + 0.4 * Math.sin(f.time * 20 + i) : 1;
        ctx.strokeStyle = css(c, Math.min(1, t * bright * flicker));
        ctx.lineWidth = Math.max(1, 12 * t * wide * clamp(this.scale, 0.45, 1.3));
        ctx.beginPath();
        ctx.moveTo(lx, ly);
        ctx.lineTo(sx, sy);
        ctx.stroke();
      }
      lx = sx;
      ly = sy;
    }
    ctx.globalCompositeOperation = "source-over";
    ctx.lineCap = "butt";
  }

  private particlesLayer(f: FrameState, wt: number[]): void {
    const { ctx, fx } = this;
    const ff = (wt[MOON] + wt[AUR] + wt[TW] * 0.3) * fx.density;
    if (ff > 0.05 && Math.random() < ff * 0.45) {
      const x = this.wx(Math.random() * this.w);
      const y = f.terrain.height(x) + 40 + Math.random() * 380;
      if (wt[TW] > wt[MOON] + wt[AUR]) {
        this.tmp2[0] = 255;
        this.tmp2[1] = 220;
        this.tmp2[2] = 150;
      } else {
        this.tmp2[0] = 170;
        this.tmp2[1] = 255;
        this.tmp2[2] = 215;
      }
      fx.spawn(x, y, (Math.random() - 0.5) * 30, (Math.random() - 0.5) * 30, 3 + Math.random() * 3, 2, this.tmp2, 2);
    }
    ctx.globalCompositeOperation = "lighter";
    for (let i = 0; i < fx.n; i++) {
      if (fx.life[i] <= 0) continue;
      const x = this.sx(fx.x[i]);
      const y = this.sy(fx.y[i]);
      if (x < -40 || x > this.w + 40 || y < -40 || y > this.h + 40) continue;
      const t = fx.life[i] / fx.max[i];
      const k = fx.kind[i];
      const col = `rgba(${fx.r[i]},${fx.g[i]},${fx.b[i]},`;
      if (k === 1) {
        ctx.strokeStyle = col + t * 0.6 + ")";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.ellipse(x, y, (1 - t) * 60 * this.scale + 4, (1 - t) * 14 * this.scale + 2, 0, 0, Math.PI * 2);
        ctx.stroke();
      } else if (k === 2) {
        const a = Math.min(1, t * 3) * Math.min(1, (1 - t) * 4);
        ctx.fillStyle = col + a * 0.25 + ")";
        ctx.fillRect(x - 4, y - 4, 8, 8);
        ctx.fillStyle = col + a + ")";
        ctx.fillRect(x - 1, y - 1, 2.5, 2.5);
      } else if (k === 3) {
        const sz = fx.size[i] * (0.6 + t);
        const a = f.time * 9 + i;
        ctx.fillStyle = col + t + ")";
        ctx.beginPath();
        ctx.moveTo(x + Math.cos(a) * sz, y + Math.sin(a) * sz);
        ctx.lineTo(x + Math.cos(a + 2.3) * sz * 0.7, y + Math.sin(a + 2.3) * sz * 0.7);
        ctx.lineTo(x + Math.cos(a + 4) * sz * 0.5, y + Math.sin(a + 4) * sz * 0.5);
        ctx.closePath();
        ctx.fill();
      } else {
        const sz = fx.size[i] * (0.5 + t);
        ctx.fillStyle = col + t + ")";
        ctx.fillRect(x - sz / 2, y - sz / 2, sz, sz);
      }
    }
    ctx.globalCompositeOperation = "source-over";
  }

  private spiritLayer(f: FrameState, px: number, py: number): void {
    const { ctx } = this;
    const s = f.spirit;
    const x = this.sx(px);
    const y = this.sy(py);
    const size = 10 * clamp(this.scale * 1.1, 0.75, 1.5);
    if (s.bless > 0) {
      // A Spirit Blessing: a wide golden glow that fades out over the last seconds.
      const bk = Math.min(1, s.bless / 2);
      ctx.globalCompositeOperation = "lighter";
      const bg = ctx.createRadialGradient(x, y, 0, x, y, size * 6);
      bg.addColorStop(0, `rgba(255,226,140,${0.5 * bk})`);
      bg.addColorStop(1, "rgba(255,200,90,0)");
      ctx.fillStyle = bg;
      ctx.fillRect(x - size * 6, y - size * 6, size * 12, size * 12);
      ctx.globalCompositeOperation = "source-over";
    }
    const halo = auraColor(f.aura, 1, f.time, this.tmp2);
    // Low light: the halo shrinks and flickers.
    const flick = f.light < 0.25 ? 0.6 + 0.4 * Math.sin(f.time * 18) : 1;
    const hr = size * (1.6 + 1.8 * f.light) * flick;
    ctx.globalCompositeOperation = f.weights[PAPER] > 0.5 ? "source-over" : "lighter";
    const g = ctx.createRadialGradient(x, y, 0, x, y, hr);
    g.addColorStop(0, css(halo, 0.55 * flick));
    g.addColorStop(1, css(halo, 0));
    ctx.fillStyle = g;
    ctx.fillRect(x - hr, y - hr, hr * 2, hr * 2);
    ctx.globalCompositeOperation = "source-over";

    const slope = f.terrain.slope(px);
    const alt2 = py - f.terrain.height(px);
    const crouchT = s.rail ? 1 : s.grounded ? (f.holding ? 1 : slope < -0.15 ? 0.5 : 0) : 0;
    const leanT = s.grounded ? clamp(slope * 1.6, -1, 1) : 0;
    const armsT = !s.grounded && !s.under && Math.abs(s.vy) < 320 && alt2 > 100 ? 1 : 0;
    const pk = 1 - Math.exp(-f.dt * 9);
    this.poseCrouch += (crouchT - this.poseCrouch) * pk;
    this.poseLean += (leanT - this.poseLean) * pk;
    this.poseArms += (armsT - this.poseArms) * pk;
    // Vertical acceleration (troughs press the knees down, the apex floats them up), eased.
    const ay = f.dt > 0 ? (s.vy - this.prevVy) / f.dt : 0;
    this.prevVy = s.vy;
    this.poseFlex += (clamp(ay / 1500, -1, 1) - this.poseFlex) * (1 - Math.exp(-f.dt * 10));
    this.look.flex = this.poseFlex;
    {
      // Jump animation: each jump rolls a move (stretch, grab, star, flip); the knees take the landing. Visual only.
      const inAir = !s.grounded && !s.under && !s.rail && alt2 > 40;
      if (inAir && !this.wasAir) {
        this.trickSeed = (this.trickSeed * 1103515245 + 12345) >>> 0;
        this.look.trick = (this.trickSeed >>> 16) % 4;
        this.airT = 0;
      }
      if (inAir) {
        this.airT += f.dt;
        this.airVy = s.vy;
      }
      if (!inAir && this.wasAir && this.airT > 0.25) this.look.land = Math.min(1, 0.45 + Math.abs(this.airVy) / 1400);
      this.wasAir = inAir;
      this.look.air += ((inAir ? 1 : 0) - this.look.air) * (1 - Math.exp(-f.dt * (inAir ? 8 : 14)));
      this.look.land = Math.max(0, this.look.land - f.dt * 3.2);
      const flipT = this.look.trick === 3 && inAir && this.airT > 0.2 ? Math.PI * 2 * Math.min(1, (this.airT - 0.2) / 0.75) : 0;
      if (flipT > 0 || this.look.spin === 0) this.look.spin = f.reducedMotion ? 0 : flipT;
      else {
        // Landed mid-turn: unwind to the nearest upright.
        const r = this.look.spin % (Math.PI * 2);
        this.look.spin = Math.abs(r) < 0.05 || Math.abs(r - Math.PI * 2) < 0.05 ? 0 : this.look.spin + ((r > Math.PI ? Math.PI * 2 : 0) - r) * (1 - Math.exp(-f.dt * 16));
      }
    }
    this.look.skin = f.skin ?? "nomad";
    this.look.board = f.board ?? "wake";
    this.look.crouch = this.poseCrouch;
    this.look.lean = this.poseLean;
    this.look.arms = this.poseArms;
    this.look.scarf = f.scarf;
    this.look.surgeReady = f.surgeReady;
    this.look.surgeOn = f.surge;
    {
      // The shadow on the ground under a rider in the air: wide and faint when high, tight and dark when low.
      const gy = this.sy(f.terrain.height(px));
      const alt = Math.max(0, gy - y);
      if (!s.under && alt > 6 && alt < 900 * this.scale) {
        const k = 1 / (1 + alt / (260 * this.scale));
        ctx.fillStyle = `rgba(10,6,16,${MASTER_CONFIG.shadow.maxAlpha * k})`;
        ctx.beginPath();
        ctx.ellipse(x, gy + 3 * this.scale, 26 * this.scale * (0.6 + 0.8 * k), 4.2 * this.scale * (0.6 + 0.8 * k), 0, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    // The board angle is filtered a little so a bumpy slope never makes the rider twitch.
    if (!this.visReady) {
      this.visAngle = s.angle;
      this.visReady = true;
    } else {
      let d = s.angle - this.visAngle;
      d = Math.atan2(Math.sin(d), Math.cos(d));
      this.visAngle += d * approach(f.dt, 26);
    }
    if (f.ride > 0) this.dragonRide(f, x, y);
    this.surfer.draw(ctx, x, y, this.visAngle, size, `${halo[0] | 0},${halo[1] | 0},${halo[2] | 0}`, f.holding && !s.grounded && !s.under, s.grounded, s.under, f.speed, f.dt, f.light, this.look);
    // Diving: chevrons under the spirit show that your press is pulling it down.
    if (f.holding) {
      const pulse = 0.55 + 0.45 * Math.sin(f.time * 14);
      ctx.strokeStyle = `rgba(255,255,255,${0.95 * pulse})`;
      ctx.lineWidth = 3;
      ctx.lineCap = "round";
      for (let i = 0; i < 2; i++) {
        const cy = y + size * (2.2 + i * 1.5);
        ctx.globalAlpha = 1 - i * 0.4;
        ctx.beginPath();
        ctx.moveTo(x - size * 1.2, cy);
        ctx.lineTo(x, cy + size * 0.9);
        ctx.lineTo(x + size * 1.2, cy);
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
      ctx.lineCap = "butt";
    }
  }

  /** Dark storm clouds gathering on the horizon before the Obsidian Storm, with sheet lightning. */
  private stormFront(f: FrameState): void {
    const k = f.storm;
    if (k < 0.02) return;
    const { ctx, w, h } = this;
    const g = ctx.createLinearGradient(0, 0, 0, h * 0.62);
    g.addColorStop(0, `rgba(12,10,22,${0.7 * k})`);
    g.addColorStop(1, "rgba(12,10,22,0)");
    ctx.fillStyle = g;
    ctx.fillRect(-20, -20, w + 40, h * 0.62 + 20);
    ctx.fillStyle = `rgba(30,28,46,${0.8 * k})`;
    const span = w + 400;
    for (let i = 0; i < 9; i++) {
      const cx = ((((i * 263 - this.camX * 0.05 * this.scale - f.time * 5) % span) + span) % span) - 200;
      this.puff(cx, h * (0.05 + ((i * 37) % 18) / 100), 60 + ((i * 53) % 50));
    }
    // Sheet lightning: the whole sky flickers every few seconds.
    const p = (f.time % 5.3) / 0.5;
    if (p < 1 && f.flashes && !f.reducedMotion) {
      const flash = (p < 0.2 ? p / 0.2 : (1 - p) / 0.8) * (0.6 + 0.4 * Math.sin(p * 40));
      ctx.fillStyle = `rgba(255,214,170,${0.28 * flash * k})`;
      ctx.fillRect(-20, -20, w + 40, h + 40);
    }
  }

  /** Meteors streaking across the sky during the eclipse. */
  private meteors(f: FrameState): void {
    const k = f.eclipse;
    if (k < 0.1) return;
    const { ctx, w, h } = this;
    ctx.globalCompositeOperation = "lighter";
    ctx.lineCap = "round";
    for (let i = 0; i < 4; i++) {
      const period = 2.2 + i * 0.6;
      const n = Math.floor(f.time / period + i * 0.31);
      const ph = (f.time / period + i * 0.31) % 1;
      if (ph > 0.35) continue;
      const u = ph / 0.35;
      const x0 = w * (0.08 + hash(n + i) * 0.84);
      const y0 = h * (0.02 + hash(n + i + 9) * 0.2);
      const x = x0 + u * 360;
      const y = y0 + u * 200;
      const g = ctx.createLinearGradient(x, y, x - 130, y - 72);
      g.addColorStop(0, `rgba(255,246,210,${k * (1 - u * 0.4)})`);
      g.addColorStop(1, "rgba(255,200,120,0)");
      ctx.strokeStyle = g;
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x - 130, y - 72);
      ctx.stroke();
    }
    ctx.lineCap = "butt";
    ctx.globalCompositeOperation = "source-over";
  }

  /** Visibility tightens in the lagoon fog: the edges of the world fade out around the spirit. */
  private fogLayer(f: FrameState, px: number, py: number): void {
    if (f.fog < 0.01) return;
    const { ctx, w, h } = this;
    const sx = this.sx(px);
    const sy = this.sy(py);
    const col = mixPal(f.weights, (p) => p.skyBot, this.tmp2);
    const r = `${(col[0] * 0.5) | 0},${(col[1] * 0.55) | 0},${(col[2] * 0.7) | 0}`;
    const g = ctx.createRadialGradient(sx, sy, h * 0.16, sx, sy, Math.max(w, h) * 0.75);
    g.addColorStop(0, `rgba(${r},0)`);
    g.addColorStop(1, `rgba(${r},${0.78 * f.fog})`);
    ctx.fillStyle = g;
    ctx.fillRect(-20, -20, w + 40, h + 40);
  }

  /** At x3.0 the scarf paints a ribbon of light across the sky, fading over six seconds. */
  private ribbonLayer(f: FrameState, px: number, py: number): void {
    const N = 300;
    const { ctx } = this;
    if (f.ribbon && f.dt > 0) {
      const o = this.ribHead * 3;
      this.rib[o] = px;
      this.rib[o + 1] = py;
      this.rib[o + 2] = 0;
      this.ribHead = (this.ribHead + 1) % N;
      if (this.ribLen < N) this.ribLen++;
    }
    while (this.ribLen > 0 && this.rib[((this.ribHead - this.ribLen + N) % N) * 3 + 2] > 6) this.ribLen--;
    if (this.ribLen < 2) return;
    ctx.globalCompositeOperation = "lighter";
    ctx.lineCap = "round";
    let lx = 0;
    let ly = 0;
    let la = -1;
    for (let i = 0; i < this.ribLen; i++) {
      const idx = (this.ribHead - this.ribLen + i + N) % N;
      this.rib[idx * 3 + 2] += f.dt;
      const a = clamp(1 - this.rib[idx * 3 + 2] / 6, 0, 1);
      const x = this.sx(this.rib[idx * 3]);
      const y = this.sy(this.rib[idx * 3 + 1]);
      if (i > 0 && la > 0 && a > 0) {
        const m = Math.min(a, la);
        ctx.strokeStyle = css(auraColor(f.aura, i / this.ribLen, f.time, this.tmp), 0.55 * m);
        ctx.lineWidth = (2 + 9 * m) * this.scale;
        ctx.beginPath();
        ctx.moveTo(lx, ly);
        ctx.lineTo(x, y);
        ctx.stroke();
      }
      lx = x;
      ly = y;
      la = a;
    }
    ctx.lineCap = "butt";
    ctx.globalCompositeOperation = "source-over";
  }

  /** Golden afterimages of a razor-thin move, fading over a second. */
  private afterLayer(f: FrameState): void {
    const { ctx } = this;
    const size = 10 * clamp(this.scale * 1.1, 0.75, 1.5);
    for (let i = 0; i < 10; i++) {
      const o = i * 4;
      let age = this.afterimg[o + 3];
      if (age >= 0.9) continue;
      age += f.dt;
      this.afterimg[o + 3] = age;
      if (age < 0) continue;
      const a = (1 - age / 0.9) * 0.55;
      const sx = this.sx(this.afterimg[o]);
      const sy = this.sy(this.afterimg[o + 1]);
      ctx.save();
      ctx.translate(sx, sy);
      ctx.rotate(-this.afterimg[o + 2]);
      const s = size / 10;
      ctx.globalAlpha = a;
      ctx.fillStyle = "rgb(255,222,140)";
      ctx.beginPath();
      ctx.ellipse(0, 0, 17 * s, 2.6 * s, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = "rgb(255,222,140)";
      ctx.lineWidth = 4 * s;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(-4 * s, -2 * s);
      ctx.lineTo(1.5 * s, -23 * s);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(2.5 * s, -28 * s, 4.4 * s, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
    ctx.globalAlpha = 1;
  }

  /** The Leviathan's rune ring: a glowing circle of ancient marks, turning slowly. */
  private runes(f: FrameState): void {
    const { ctx } = this;
    const from = Math.floor(this.wx(-200) / RING_CHUNK);
    const to = Math.floor(this.wx(this.w + 200) / RING_CHUNK);
    for (let c = Math.max(0, from); c <= to; c++) {
      for (const r of f.terrain.rings(c)) {
        if (!r.rune || r.taken) continue;
        const x = this.sx(r.x);
        const y = this.sy(r.y);
        const rad = r.r * this.scale * 1.35;
        ctx.globalCompositeOperation = "lighter";
        ctx.strokeStyle = "rgba(255,214,120,0.8)";
        ctx.lineWidth = Math.max(2, 3 * this.scale);
        for (let i = 0; i < 12; i++) {
          const a = (i / 12) * Math.PI * 2 + f.time * 0.4;
          const len = (0.18 + 0.1 * ((i * 7) % 3)) * rad;
          ctx.beginPath();
          ctx.moveTo(x + Math.cos(a) * rad, y + Math.sin(a) * rad);
          ctx.lineTo(x + Math.cos(a) * (rad + len), y + Math.sin(a) * (rad + len));
          ctx.stroke();
        }
        ctx.globalCompositeOperation = "source-over";
      }
    }
  }

  /** A slower, darker sea rolling behind the playable wave, in two layers, so the ocean has depth. */
  private midSea(f: FrameState, wt: number[]): void {
    const { ctx, w, h } = this;
    const T = f.terrain;
    const rim = mixPal(wt, (p) => p.accent, this.tmp2);
    const glowy = wt[MOON] + wt[AUR];
    for (let j = 0; j < 2; j++) {
      const col = mixPal(wt, (p) => p.m[j === 0 ? 1 : 2], this.tmp);
      const par = j === 0 ? 0.3 : 0.55;
      const base = h * (this.horizon - 0.1 + j * 0.035);
      ctx.beginPath();
      for (let x = -24; x <= w + 24; x += 24) {
        const wxp = this.camX * par + (x - w * this.ax) / (this.scale * 0.6) + 4000 * j;
        const y = base - (T.height(wxp) - this.camY * par) * this.scale * 0.22;
        if (x === -24) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.lineTo(w + 24, h + 10);
      ctx.lineTo(-24, h + 10);
      ctx.closePath();
      ctx.fillStyle = css(col, 0.92);
      ctx.fill();
      ctx.strokeStyle = css(rim, 0.3 + glowy * 0.25 + j * 0.1);
      ctx.lineWidth = 1.6;
      ctx.stroke();
    }
  }

  /** The tidal wave: a wall of dark water with a foaming, curling crest, closing in from the left. */
  /**
   * The Hunter, in the form of the realm you are in: a fin cutting through the swell, a ringed maw in
   * the dunes, a searchlight drone over the city, a pale wolf in the ice. Bigger the closer it is.
   */
  private dpts = new Float32Array(2 * 48);

  /** A serpent from head to tail along pts: tapered gold-to-ember body, spine fins, horns, a lit eye, and wings when it carries someone. */
  private serpent(n: number, time: number, wings: boolean, alpha: number): void {
    const { ctx } = this;
    const p = this.dpts;
    const s = this.scale;
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    if (wings) {
      const wx = p[2 * 5];
      const wy = p[2 * 5 + 1];
      const flap = Math.sin(time * 8);
      for (const side of [-1, 1]) {
        ctx.fillStyle = side < 0 ? "rgba(255,170,110,0.30)" : "rgba(255,200,130,0.38)";
        ctx.strokeStyle = "rgba(255,226,170,0.7)";
        ctx.lineWidth = 1.5 * s;
        ctx.beginPath();
        ctx.moveTo(wx, wy - 4 * s);
        ctx.quadraticCurveTo(wx - 40 * s, wy - (70 + 40 * flap) * s * (side < 0 ? 0.8 : 1), wx - 120 * s, wy - (30 + 55 * flap) * s);
        ctx.quadraticCurveTo(wx - 80 * s, wy - (20 + 15 * flap) * s, wx - 90 * s, wy - 2 * s);
        ctx.quadraticCurveTo(wx - 50 * s, wy - 12 * s, wx, wy - 4 * s);
        ctx.fill();
        ctx.stroke();
        if (side < 0) ctx.translate(0, 6 * s);
      }
      ctx.translate(0, -6 * s);
    }
    for (let i = n - 1; i >= 1; i--) {
      const k = 1 - i / n;
      ctx.strokeStyle = `rgb(${(205 + 50 * k) | 0},${(66 + 138 * k) | 0},${(58 + 52 * k) | 0})`;
      ctx.lineWidth = (3 + 17 * Math.pow(k, 0.7)) * s;
      ctx.beginPath();
      ctx.moveTo(p[2 * i], p[2 * i + 1]);
      ctx.lineTo(p[2 * i - 2], p[2 * i - 1]);
      ctx.stroke();
      if (i % 2 === 0 && i > 1 && i < n - 2) {
        const dx = p[2 * i - 2] - p[2 * i];
        const dy = p[2 * i - 1] - p[2 * i + 1];
        const l = Math.hypot(dx, dy) || 1;
        const nx = dy / l;
        const ny = -dx / l;
        const up = ny < 0 ? 1 : -1;
        const h = (4 + 9 * k) * s;
        const bx = p[2 * i] + nx * up * ctx.lineWidth * 0.45;
        const by = p[2 * i + 1] + ny * up * ctx.lineWidth * 0.45;
        ctx.fillStyle = "rgba(255,232,180,0.9)";
        ctx.beginPath();
        ctx.moveTo(bx - dx * 0.4, by - dy * 0.4);
        ctx.lineTo(bx + nx * up * h - dx * 0.1, by + ny * up * h - dy * 0.1);
        ctx.lineTo(bx + dx * 0.4, by + dy * 0.4);
        ctx.closePath();
        ctx.fill();
      }
    }
    const hx = p[0];
    const hy = p[1];
    const ang = Math.atan2(p[1] - p[3], p[0] - p[2]);
    ctx.translate(hx, hy);
    ctx.rotate(ang);
    ctx.fillStyle = "rgb(255,208,116)";
    ctx.beginPath();
    ctx.moveTo(-8 * s, -12 * s);
    ctx.quadraticCurveTo(10 * s, -15 * s, 31 * s, -4 * s);
    ctx.lineTo(33 * s, 3 * s);
    ctx.quadraticCurveTo(14 * s, 11 * s, -8 * s, 12 * s);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = "rgba(255,150,90,0.95)";
    ctx.lineWidth = 2.4 * s;
    for (const o of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(-3 * s, o * 10 * s);
      ctx.quadraticCurveTo(-14 * s, o * 24 * s, -30 * s, o * 19 * s + Math.sin(time * 5 + o) * 2 * s);
      ctx.stroke();
    }
    ctx.fillStyle = "rgba(255,255,255,0.95)";
    ctx.beginPath();
    ctx.arc(10 * s, -4 * s, 2.6 * s, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalCompositeOperation = "lighter";
    const fl = ctx.createRadialGradient(36 * s, 0, 0, 36 * s, 0, 16 * s);
    fl.addColorStop(0, "rgba(255,190,90,0.7)");
    fl.addColorStop(1, "rgba(255,120,60,0)");
    ctx.fillStyle = fl;
    ctx.beginPath();
    ctx.arc(36 * s, 0, 16 * s * (0.8 + 0.2 * Math.sin(time * 12)), 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  /** Dragons waiting in the sky: coiled, bobbing, with a soft ring that shows how close you must fly. */
  private dragonIdle(f: FrameState): void {
    if (f.ride > 0) return;
    const { ctx } = this;
    const s = this.scale;
    for (const d of f.dragons) {
      const x = this.sx(d.x);
      if (x < -300 * s || x > this.w + 300 * s) continue;
      const y = this.sy(d.y);
      const p = this.dpts;
      const N = 26;
      p[0] = x + 30 * s;
      p[1] = y - 8 * s * Math.sin(f.time * 1.2);
      for (let i = 1; i < N; i++) {
        p[2 * i] = x + 30 * s - i * 20 * s;
        p[2 * i + 1] = y + Math.sin(f.time * 1.4 - i * 0.55) * (16 + i * 1.7) * s;
      }
      ctx.save();
      ctx.globalCompositeOperation = "lighter";
      const g = ctx.createRadialGradient(x, y, 0, x, y, 230 * s);
      g.addColorStop(0, "rgba(255,200,110,0.16)");
      g.addColorStop(1, "rgba(255,200,110,0)");
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(x, y, 230 * s, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      this.serpent(N, f.time, false, 0.95);
    }
  }

  /** The dragon you ride: its head just ahead of you, its body following the path you flew. */
  private dragonRide(f: FrameState, x: number, y: number): void {
    const s = this.scale;
    const p = this.dpts;
    const N = Math.min(40, this.trailLen - 1);
    if (N < 8) return;
    p[0] = x + 50 * s;
    p[1] = y + 2 * s;
    p[2] = x;
    p[3] = y + 8 * s;
    for (let i = 2; i < N; i++) {
      const idx = (this.trailHead - 1 - (i - 1) + TRAIL_MAX * 3) % TRAIL_MAX;
      p[2 * i] = this.sx(this.trail[idx * 2]);
      p[2 * i + 1] = this.sy(this.trail[idx * 2 + 1]) + 8 * s + Math.sin(f.time * 6 - i * 0.5) * (3 + i * 0.4) * s;
    }
    this.serpent(N, f.time, true, 1);
  }

  private orbLayer(f: FrameState): void {
    const { ctx } = this;
    const RGB: Record<string, string> = { gale: "255,214,120", veil: "170,150,255", echo: "120,235,220", lamp: "255,244,176" };
    for (const o of f.orbs) {
      const x = this.sx(o.x);
      if (x < -80 || x > this.w + 80) continue;
      const y = this.sy(o.y) + Math.sin(f.time * 1.6 + o.x * 0.01) * 8 * this.scale;
      const r = 26 * this.scale;
      const c = RGB[o.kind] ?? "255,255,255";
      const g = ctx.createRadialGradient(x, y, 0, x, y, r * 2.6);
      g.addColorStop(0, `rgba(${c},0.55)`);
      g.addColorStop(1, `rgba(${c},0)`);
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(x, y, r * 2.6, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = `rgba(${c},0.95)`;
      ctx.lineWidth = Math.max(1.5, 3 * this.scale);
      ctx.beginPath();
      if (o.kind === "gale") {
        for (let i = 0; i < 3; i++) {
          ctx.moveTo(x - r, y + (i - 1) * r * 0.5);
          ctx.quadraticCurveTo(x, y + (i - 1) * r * 0.5 - r * 0.4, x + r, y + (i - 1) * r * 0.5);
        }
      } else if (o.kind === "lamp") {
        // A hanging lantern: a hook, a cage and a flame.
        ctx.moveTo(x, y - r * 1.4);
        ctx.lineTo(x, y - r * 0.9);
        ctx.moveTo(x - r * 0.55, y - r * 0.9);
        ctx.lineTo(x + r * 0.55, y - r * 0.9);
        ctx.lineTo(x + r * 0.8, y + r * 0.7);
        ctx.lineTo(x - r * 0.8, y + r * 0.7);
        ctx.closePath();
        ctx.moveTo(x, y - r * 0.3);
        ctx.arc(x, y + r * 0.1, r * 0.25, 0, Math.PI * 2);
      } else if (o.kind === "veil") {
        ctx.arc(x, y, r, Math.PI, 0);
        ctx.lineTo(x + r, y + r * 0.8);
        ctx.lineTo(x - r, y + r * 0.8);
        ctx.closePath();
      } else {
        ctx.arc(x, y, r * 0.4, 0, Math.PI * 2);
        ctx.moveTo(x + r * 0.8, y);
        ctx.arc(x, y, r * 0.8, 0, Math.PI * 2);
      }
      ctx.stroke();
    }
    if (f.echo > 0) {
      const px = this.sx(f.spirit.x);
      const py = this.sy(f.spirit.y);
      const k = (f.time * 1.4) % 1;
      ctx.strokeStyle = `rgba(120,235,220,${0.5 * (1 - k) * Math.min(1, f.echo)})`;
      ctx.lineWidth = 2 * this.scale;
      ctx.beginPath();
      ctx.arc(px - 260 * this.scale, py, (20 + 90 * k) * this.scale, 0, Math.PI * 2);
      ctx.stroke();
    }
  }

  private hunterLayer(f: FrameState): void {
    const hu = f.hunter;
    if (!hu) return;
    const { ctx } = this;
    const hx = f.spirit.x - hu.gap;
    const x = this.sx(hx);
    if (x < -460 || x > this.w + 460) return;
    const near = clamp(1 - hu.gap / 2400, 0, 1);
    const s = (0.7 + near * 1.3) * this.scale;
    const gy = this.sy(f.terrain.height(hx)) + 12 * s;
    const form = RMIX.k > 0.5 ? RMIX.b : RMIX.a;
    const breathe = 1 + 0.025 * Math.sin(f.time * 2.2);
    const flicker = 0.75 + 0.25 * Math.sin(f.time * 7.3);
    ctx.save();
    ctx.translate(x, gy);
    ctx.globalAlpha = 0.55 + 0.4 * near;
    ctx.fillStyle = "rgb(7,4,11)";
    let eyeY = -170;
    let eyeRGB = "255,96,48";
    let spread = 46;
    if (form === 0) {
      // A fin cutting the surface, with a wake behind it.
      ctx.beginPath();
      ctx.moveTo(-70 * s, 0);
      ctx.quadraticCurveTo(-30 * s, -150 * s * breathe, 40 * s, -230 * s * breathe);
      ctx.quadraticCurveTo(30 * s, -90 * s, 110 * s, 0);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = "rgba(190,230,255,0.45)";
      ctx.lineWidth = Math.max(1, 2 * s);
      ctx.beginPath();
      ctx.moveTo(-70 * s, 2 * s);
      ctx.quadraticCurveTo(-190 * s, 10 * s, -330 * s, 2 * s);
      ctx.moveTo(110 * s, 2 * s);
      ctx.quadraticCurveTo(210 * s, 12 * s, 330 * s, 2 * s);
      ctx.stroke();
      eyeRGB = "150,230,255";
      spread = 0;
      eyeY = -90;
    } else if (form === 2) {
      // A drone hanging in the air with a searchlight sweeping toward you.
      const hover = -230 * s + Math.sin(f.time * 1.7) * 8 * s;
      ctx.beginPath();
      ctx.ellipse(0, hover, 120 * s, 46 * s, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillRect(-14 * s, hover - 90 * s, 28 * s, 60 * s);
      ctx.globalCompositeOperation = "lighter";
      const beam = ctx.createLinearGradient(0, hover, 480 * s, -hover * 0.2);
      beam.addColorStop(0, `rgba(255,240,200,${0.32 * (0.6 + near)})`);
      beam.addColorStop(1, "rgba(255,240,200,0)");
      ctx.fillStyle = beam;
      ctx.beginPath();
      ctx.moveTo(30 * s, hover + 10 * s);
      ctx.lineTo(520 * s, hover + 330 * s);
      ctx.lineTo(380 * s, hover + 400 * s);
      ctx.closePath();
      ctx.fill();
      eyeY = hover / s;
      eyeRGB = "255,60,50";
      spread = 0;
    } else {
      // A dome with a crown: the dunes' ringed maw, or the ice's pale wolf with its ears up.
      ctx.beginPath();
      ctx.moveTo(-210 * s, 0);
      ctx.bezierCurveTo(-200 * s, -250 * s * breathe, -70 * s, -300 * s * breathe, 0, -300 * s * breathe);
      ctx.bezierCurveTo(70 * s, -300 * s * breathe, 200 * s, -250 * s * breathe, 210 * s, 0);
      ctx.closePath();
      ctx.fill();
      if (form === 4) {
        // A stag of the Hollow: branching antlers, lamps for eyes.
        ctx.strokeStyle = "rgb(7,4,11)";
        ctx.lineWidth = Math.max(2, 9 * s);
        for (const dir of [-1, 1]) {
          ctx.beginPath();
          ctx.moveTo(dir * 60 * s, -280 * s);
          ctx.quadraticCurveTo(dir * 120 * s, -360 * s * breathe, dir * 110 * s, -470 * s * breathe);
          ctx.moveTo(dir * 100 * s, -345 * s * breathe);
          ctx.lineTo(dir * 175 * s, -380 * s * breathe);
          ctx.moveTo(dir * 112 * s, -410 * s * breathe);
          ctx.lineTo(dir * 60 * s, -450 * s * breathe);
          ctx.stroke();
        }
        eyeRGB = "160,255,205";
      }
      if (form === 3) {
        for (const dir of [-1, 1]) {
          ctx.beginPath();
          ctx.moveTo(dir * 70 * s, -270 * s);
          ctx.lineTo(dir * 120 * s, -370 * s * breathe);
          ctx.lineTo(dir * 150 * s, -250 * s);
          ctx.closePath();
          ctx.fill();
        }
        eyeRGB = "170,220,255";
      }
    }
    ctx.globalCompositeOperation = "lighter";
    const eyes = spread === 0 ? EYE_ONE : EYES;
    for (const ex of eyes) {
      const g = ctx.createRadialGradient(ex * s, eyeY * s, 0, ex * s, eyeY * s, 46 * s);
      g.addColorStop(0, `rgba(${eyeRGB},${(0.45 + 0.5 * near) * flicker})`);
      g.addColorStop(1, `rgba(${eyeRGB},0)`);
      ctx.fillStyle = g;
      ctx.fillRect((ex - 50) * s, (eyeY - 50) * s, 100 * s, 100 * s);
    }
    ctx.restore();
  }

  private tideLayer(f: FrameState): void {
    const t = f.tide;
    if (!t || t.a <= 0.01) return;
    const { ctx, w, h } = this;
    const edge = this.sx(t.x);
    if (edge < 0) {
      // Not on screen yet: the left side darkens and pulses as it nears.
      const near = clamp(1 + edge / (w * 1.3), 0, 1);
      if (near > 0.02) {
        const g = ctx.createLinearGradient(0, 0, w * (0.25 + 0.25 * near), 0);
        g.addColorStop(0, `rgba(40,18,10,${0.95 * near * t.a * (f.flashes && !f.reducedMotion ? 0.8 + 0.2 * Math.sin(f.time * 6) : 0.9)})`);
        g.addColorStop(1, "rgba(60,30,16,0)");
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, w * 0.5, h);
      }
      return;
    }
    const top = h * 0.1 + (1 - clamp(edge / (w * 0.8), 0, 1)) * h * 0.12;
    const crest = (x: number) => top + 26 * Math.sin(x * 0.02 + f.time * 2.2) + Math.pow(clamp((x + 40) / (edge + 40), 0, 1), 3) * 100;
    ctx.save();
    ctx.globalAlpha = t.a;
    const g = ctx.createLinearGradient(edge - w * 0.5, 0, edge, 0);
    g.addColorStop(0, "rgba(36,16,10,0.98)");
    g.addColorStop(1, "rgba(176,112,62,0.95)");
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(-40, h + 40);
    ctx.lineTo(-40, crest(-40));
    for (let x = -40; x <= edge - 20; x += 24) ctx.lineTo(x, crest(x));
    ctx.quadraticCurveTo(edge + 90, top + 60, edge + 50, top + 190);
    ctx.lineTo(edge - 4, h + 40);
    ctx.closePath();
    ctx.fill();
    ctx.globalCompositeOperation = "lighter";
    ctx.fillStyle = "rgba(255,226,180,0.4)";
    for (let x = Math.max(-20, edge - w * 0.6); x <= edge; x += 22) {
      ctx.beginPath();
      ctx.arc(x, crest(x) + 2, 6 + 4 * Math.sin(x * 0.07 + f.time * 5), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  /** The title, floating in the sky: no panel, just the name, which dissolves as the run begins. */
  private titleLayer(f: FrameState): void {
    if (f.intro <= 0.01) return;
    const { ctx, w, h } = this;
    const a = f.intro;
    const size = clamp(w * 0.075, 26, 92);
    ctx.textAlign = "center";
    ctx.globalAlpha = a;
    // On a pale sky the name turns to deep umber so it stays readable.
    const top = mixPal(f.weights, (p) => p.skyTop, this.tmp);
    const bot = mixPal(f.weights, (p) => p.skyBot, this.tmp2);
    const lum = (c: RGB) => c[0] * 0.3 + c[1] * 0.59 + c[2] * 0.11;
    const bright = (lum(top) + lum(bot)) / 2 > 150;
    ctx.shadowColor = bright ? "rgba(255,240,210,0.6)" : "rgba(0,0,0,0.45)";
    ctx.shadowBlur = 24;
    ctx.fillStyle = bright ? "rgba(84,38,24,0.96)" : "rgba(255,255,255,0.96)";
    ctx.font = `600 ${size}px ui-serif, Georgia, serif`;
    const spread = size * (0.28 + 0.5 * (1 - a));
    ctx.letterSpacing = `${spread}px`;
    const bob = Math.sin(f.time * 0.8) * 4;
    ctx.fillText("WIND-WEAVER", w / 2 + spread / 2, h * 0.3 - (1 - a) * 36 + bob);
    ctx.shadowBlur = 12;
    if (f.title) {
      ctx.font = `500 ${size * 0.2}px ui-rounded, system-ui, sans-serif`;
      ctx.letterSpacing = `${size * 0.12}px`;
      ctx.globalAlpha = a * (0.6 + 0.3 * Math.sin(f.time * 2.4));
      ctx.fillText("HOLD TO BEGIN", w / 2 + size * 0.06, h * 0.3 + size * 0.75 + bob);
    }
    ctx.shadowBlur = 0;
    ctx.shadowColor = "transparent";
    ctx.letterSpacing = "0px";
    ctx.globalAlpha = 1;
    ctx.textAlign = "start";
  }

  /** Foam on carved crests and the fragments of rings, both fading slowly. */
  private traces(f: FrameState): void {
    const { ctx, w } = this;
    const T = f.terrain;
    for (let i = 0; i < 160; i++) {
      const age = this.foamAge[i];
      if (age >= 7) continue;
      this.foamAge[i] = age + f.dt;
      const x = this.foamX[i];
      const sx = this.sx(x);
      if (sx < -80 || sx > w + 80) continue;
      const wd = this.foamSize[i] * (1 + age * 0.18) * this.scale;
      ctx.fillStyle = `rgba(236,247,255,${(1 - age / 7) * 0.5})`;
      ctx.beginPath();
      ctx.ellipse(sx, this.sy(T.height(x)) + 2, wd, Math.max(1.2, wd * 0.14), 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalCompositeOperation = "lighter";
    ctx.lineWidth = Math.max(2, 3 * this.scale);
    ctx.lineCap = "round";
    for (let i = 0; i < 64; i++) {
      const o = i * 6;
      const age = this.shard[o + 4];
      if (age >= 9) continue;
      this.shard[o + 4] = age + f.dt;
      let x = this.shard[o];
      let y = this.shard[o + 1];
      let vx = this.shard[o + 2];
      let vy = this.shard[o + 3];
      const surface = T.height(x);
      if (y > surface + 3) vy -= 650 * f.dt;
      else {
        // On the water the pieces bob and drift, slowing down.
        y = surface + Math.sin(f.time * 2 + i) * 3;
        vy = 0;
        vx *= Math.exp(-f.dt * 0.8);
      }
      x += vx * f.dt;
      y += vy * f.dt;
      this.shard[o] = x;
      this.shard[o + 1] = y;
      this.shard[o + 2] = vx;
      this.shard[o + 3] = vy;
      const sx = this.sx(x);
      if (sx < -40 || sx > w + 40) continue;
      ctx.strokeStyle = `rgba(255,214,140,${Math.min(1, (9 - age) / 2) * 0.85})`;
      ctx.beginPath();
      ctx.arc(sx, this.sy(y), 11 * this.scale, this.shard[o + 5] + age * 1.4, this.shard[o + 5] + age * 1.4 + 0.95);
      ctx.stroke();
    }
    ctx.lineCap = "butt";
    ctx.globalCompositeOperation = "source-over";
  }

  /** Mist that gathers in the troughs of the waves. */
  private mist(f: FrameState, wt: number[]): void {
    const k = wt[TW] * 0.5 + wt[MOON] * 0.9 + wt[AUR] * 0.7 + wt[PAPER] * 0.45 + wt[INK] * 0.5;
    if (k < 0.02) return;
    const { ctx, w } = this;
    const T = f.terrain;
    const col = mixPal(wt, (p) => p.skyBot, this.tmp2);
    const step = 28;
    for (let layer = 0; layer < 2; layer++) {
      ctx.beginPath();
      for (let x = -step; x <= w + step; x += step) {
        const wx = this.wx(x);
        const h0 = T.height(wx);
        const valley = clamp(((T.height(wx - 300) + T.height(wx + 300)) / 2 - h0) / 120, 0, 1);
        const lift = (22 + valley * (90 + layer * 45)) * this.scale * (0.85 + 0.15 * Math.sin(f.time * 0.35 + wx * 0.003 + layer * 2));
        const y = this.sy(h0) - lift;
        if (x === -step) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      for (let x = w + step; x >= -step; x -= step) ctx.lineTo(x, this.sy(T.height(this.wx(x))) + 6);
      ctx.closePath();
      ctx.fillStyle = css(col, 0.14 * k * (1 - layer * 0.35));
      ctx.fill();
    }
  }

  /** Drifting pollen, embers and spores in front of the world, and rain landing on the water. */
  private motes(f: FrameState, wt: number[]): void {
    const { ctx, w, h } = this;
    const total = wt[TW] + wt[PAPER] + wt[AUR];
    if (total > 0.05) {
      const n = Math.round(34 * this.fx.density);
      const wr = wt[TW] * 255 + wt[PAPER] * 255 + wt[AUR] * 150;
      const wg = wt[TW] * 226 + wt[PAPER] * 150 + wt[AUR] * 255;
      const wb = wt[TW] * 150 + wt[PAPER] * 80 + wt[AUR] * 205;
      ctx.fillStyle = `rgb(${(wr / total) | 0},${(wg / total) | 0},${(wb / total) | 0})`;
      ctx.globalCompositeOperation = "lighter";
      const span = w + 60;
      for (let i = 0; i < n; i++) {
        const sp = 0.5 + (i % 5) * 0.25;
        const x = ((((i * 211.3 - f.time * 14 * sp - this.camX * 0.35 * this.scale) % span) + span) % span) - 30;
        const y = h * (0.2 + ((i * 37) % 65) / 100) + Math.sin(f.time * 0.8 + i * 1.7) * 16 - wt[PAPER] * ((f.time * 26 * sp + i * 41) % (h * 0.35));
        ctx.globalAlpha = clamp(0.2 + 0.3 * Math.sin(f.time * 2 + i), 0.05, 0.6) * Math.min(1, total);
        ctx.beginPath();
        ctx.arc(x, y, (1.1 + (i % 3) * 0.7) * clamp(this.scale, 0.6, 1.4), 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
      ctx.globalCompositeOperation = "source-over";
    }
    if (wt[INK] > 0.05) {
      // Rain landing on the water: small rings on the surface.
      ctx.strokeStyle = "rgb(230,238,246)";
      ctx.lineWidth = 1;
      for (let i = 0; i < 18; i++) {
        const sxp = (i * 173.7) % w;
        const ph = (f.time * 1.6 + i * 0.37) % 1;
        const r = (3 + ph * 10) * this.scale;
        ctx.globalAlpha = (1 - ph) * 0.5 * wt[INK];
        ctx.beginPath();
        ctx.ellipse(sxp, this.sy(f.terrain.height(this.wx(sxp))) + 1, r, r * 0.28, 0, 0, Math.PI * 2);
        ctx.stroke();
      }
    }
  }

  /** Another player's run, replayed beside you: a pale rider with a halo, or an arrow at the edge. */
  private ghostLayer(g: FrameState["ghost"], rgb: string): void {
    if (!g || g.a <= 0.01) return;
    const { ctx, w, h } = this;
    const sx = this.sx(g.x);
    const sy = this.sy(g.y);
    ctx.globalAlpha = g.a;
    if (sx < -40 || sx > w + 40) {
      const x = sx < 0 ? 22 : w - 22;
      const y = clamp(sy, 70, h - 70);
      const dir = sx < 0 ? -1 : 1;
      ctx.fillStyle = `rgba(${rgb},0.85)`;
      ctx.beginPath();
      ctx.moveTo(x + dir * 10, y);
      ctx.lineTo(x - dir * 8, y - 9);
      ctx.lineTo(x - dir * 8, y + 9);
      ctx.closePath();
      ctx.fill();
      ctx.globalAlpha = 1;
      return;
    }
    const size = 10 * clamp(this.scale * 1.1, 0.75, 1.5);
    const hr = size * 2.4;
    ctx.globalCompositeOperation = "lighter";
    const grad = ctx.createRadialGradient(sx, sy, 0, sx, sy, hr);
    grad.addColorStop(0, `rgba(${rgb},0.45)`);
    grad.addColorStop(1, `rgba(${rgb},0)`);
    ctx.fillStyle = grad;
    ctx.fillRect(sx - hr, sy - hr, hr * 2, hr * 2);
    ctx.globalCompositeOperation = "source-over";
    ctx.save();
    ctx.translate(sx, sy);
    ctx.rotate(-g.angle);
    const s = size / 10;
    ctx.fillStyle = `rgba(${rgb},0.7)`;
    ctx.beginPath();
    ctx.ellipse(0, 0, 17 * s, 2.6 * s, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = `rgba(${rgb},0.6)`;
    ctx.lineWidth = 4 * s;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(-4 * s, -2 * s);
    ctx.lineTo(-1 * s, -13 * s);
    ctx.lineTo(1.5 * s, -23 * s);
    ctx.stroke();
    ctx.fillStyle = `rgba(${rgb},0.75)`;
    ctx.beginPath();
    ctx.arc(2.5 * s, -28 * s, 4.4 * s, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    ctx.globalAlpha = 1;
  }

  private weatherLayer(f: FrameState, wt: number[]): void {
    const { ctx, w, h } = this;
    const sand = realmW(RMIX, 1) * (0.35 + 0.65 * wt[INK]);
    const rain = realmW(RMIX, 2) * 0.9 + realmW(RMIX, 0) * wt[INK] * 0.7;
    const snow = realmW(RMIX, 3);
    const motes = realmW(RMIX, 4);
    if (sand > 0.02) {
      ctx.strokeStyle = `rgba(255,226,186,${0.3 * sand})`;
      ctx.lineWidth = 1;
      ctx.beginPath();
      const grains = Math.round(120 * this.fx.density * sand);
      for (let i = 0; i < grains; i++) {
        const x = w - ((f.time * (900 + (i % 7) * 120) + i * 173) % (w + 160)) + 80;
        const y = ((i * 61.7) % h) * 0.92 + h * 0.04 + Math.sin(f.time * 0.7 + i) * 6;
        ctx.moveTo(x, y);
        ctx.lineTo(x + 46 + (i % 5) * 10, y + 7);
      }
      ctx.stroke();
    }
    if (rain > 0.02) {
      ctx.strokeStyle = `rgba(190,222,255,${0.38 * rain})`;
      ctx.lineWidth = 1;
      ctx.beginPath();
      const drops = Math.round(160 * this.fx.density * rain);
      for (let i = 0; i < drops; i++) {
        const sx = (i * 97.3 + f.time * 70 - this.camX * 0.3) % (w + 80);
        const x = sx < 0 ? sx + w + 80 : sx;
        const y = (i * 53.7 + f.time * (760 + (i % 7) * 70)) % (h + 40);
        ctx.moveTo(x - 40, y - 24);
        ctx.lineTo(x - 40 - 8, y + 6);
      }
      ctx.stroke();
    }
    if (motes > 0.02) {
      // Lights drifting upward, slow and uneven, some warm and some cold.
      const n = Math.round(46 * this.fx.density * motes);
      for (let i = 0; i < n; i++) {
        const sp = 10 + (i % 6) * 5;
        const x = (((i * 157.7 - this.camX * (0.12 + (i % 4) * 0.04) + Math.sin(f.time * 0.4 + i) * 22) % (w + 60)) + w + 60) % (w + 60);
        const y = h - ((i * 83.1 + f.time * sp) % (h + 30));
        const tw = f.reducedMotion ? 0.7 : 0.45 + 0.45 * Math.sin(f.time * 1.3 + i * 2.1);
        ctx.fillStyle = i % 3 === 0 ? `rgba(255,190,230,${0.8 * motes * tw})` : `rgba(150,255,215,${0.8 * motes * tw})`;
        ctx.beginPath();
        ctx.arc(x, y, 1.4 + (i % 3) * 0.8, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    if (snow > 0.02 && !f.reducedMotion) {
      ctx.fillStyle = `rgba(255,255,255,${0.7 * snow})`;
      const flakes = Math.round(90 * this.fx.density * snow);
      for (let i = 0; i < flakes; i++) {
        const x = (((i * 131.3 + f.time * (14 + (i % 5) * 6) - this.camX * 0.25) % (w + 40)) + w + 40) % (w + 40);
        const y = (i * 71.9 + f.time * (40 + (i % 4) * 22)) % (h + 20);
        ctx.fillRect(x + Math.sin(f.time + i) * 8, y, 1.6 + (i % 3) * 0.7, 1.6 + (i % 3) * 0.7);
      }
    }
    const sp = Math.max((f.speed - 900) / 1300, f.surge * 0.9);
    if (sp > 0 && !f.reducedMotion) {
      ctx.strokeStyle = `rgba(255,236,204,${Math.min(0.25, sp * 0.3)})`;
      ctx.lineWidth = 1;
      ctx.beginPath();
      for (let i = 0; i < 18; i++) {
        const y = ((i * 131.7) % h) * 0.9 + h * 0.05;
        const x = w - ((f.time * 1600 + i * 211) % (w + 300));
        ctx.moveTo(x, y);
        ctx.lineTo(x + 90 + sp * 120, y);
      }
      ctx.stroke();
    }
  }

  private textLayer(f: FrameState): void {
    const { ctx } = this;
    ctx.textAlign = "center";
    for (const t of this.texts) {
      if (t.life <= 0) continue;
      t.life -= f.dt;
      const a = Math.min(1, t.life * 2);
      ctx.font = t.big ? "700 20px ui-rounded, 'SF Pro Rounded', system-ui, sans-serif" : "600 15px ui-rounded, 'SF Pro Rounded', system-ui, sans-serif";
      ctx.fillStyle = `rgba(255,255,255,${a})`;
      ctx.fillText(t.text, this.sx(t.x), this.sy(t.y) - 30 - ((t.big ? 1.8 : 1.4) - t.life) * 28);
    }
    for (const c of this.calls) {
      if (c.life <= 0) continue;
      c.life -= f.dt;
      const max = c.big ? 1.6 : 1.2;
      const age = max - c.life;
      const pop = 1 + 0.4 * Math.max(0, 1 - age / 0.18);
      const a = Math.min(1, c.life * 2.5);
      const col = c.kind === "clean" ? "159,255,224" : c.kind === "inches" ? "255,210,122" : c.kind === "skill" ? "255,154,208" : "255,255,255";
      ctx.save();
      ctx.translate(this.sx(c.x), this.sy(c.y) - 58 - age * 22);
      ctx.scale(pop, pop);
      ctx.font = c.kind === "lock" ? "800 30px ui-rounded, system-ui, sans-serif" : c.big ? "800 24px ui-rounded, system-ui, sans-serif" : "800 18px ui-rounded, system-ui, sans-serif";
      ctx.letterSpacing = c.kind === "lock" ? "6px" : "1px";
      ctx.lineWidth = 4;
      ctx.strokeStyle = `rgba(0,0,0,${0.35 * a})`;
      ctx.strokeText(c.text, 0, 0);
      ctx.fillStyle = `rgba(${col},${a})`;
      ctx.fillText(c.text, 0, 0);
      ctx.letterSpacing = "0px";
      ctx.restore();
    }
    ctx.textAlign = "start";
  }

  /** The banner stays level, outside the camera roll. */
  private bannerLayer(f: FrameState): void {
    const { ctx, w, h } = this;
    ctx.textAlign = "center";
    if (this.banner.life > 0) {
      this.banner.life -= f.dt;
      const b = this.banner.life;
      const a = Math.min(1, b, (3.6 - b) * 2);
      ctx.font = "500 13px ui-serif, Georgia, serif";
      ctx.fillStyle = `rgba(255,255,255,${a * 0.85})`;
      ctx.letterSpacing = "6px";
      ctx.fillText(this.banner.text.toUpperCase(), w / 2, h * 0.16);
      ctx.letterSpacing = "0px";
    }
    ctx.textAlign = "start";
  }
}
