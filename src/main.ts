/// <reference types="vite/client" />
import "./style.css";
import { Score, INSTRUMENTS } from "./audio";
import { currentSpeed, makeEvents, makeSpirit, step, STEP, SURGE_TIME, surge, type Spirit } from "./physics";
import { Renderer, STYLES, STYLE_COUNT, recolour } from "./render";
import { hashString, utcDay } from "./rng";
import { makeRun, makeRunEvents, updateRun, TIERS, type Mode, type Run } from "./rules";
import { AURAS, exportCode, importCode, Vault, type Aura, type KV, type SaveData, type Stats } from "./save";
import { Terrain, RING_CHUNK, ZONES, LEV_EVERY, biomeAt, lagoonAt } from "./terrain";
import { ECLIPSE_FROM, ECLIPSE_TO, eclipseK, lagoonFog, stormK } from "./events";
import { TIDE_AT, tideState, tideX } from "./tide";
import { Pulse } from "./pulse";
import { Juice } from "./juice";
import { BOARDS, MAX_LEVEL, SCARVES, SKINS, UPGRADES, boardOf, drainOf, pullOf, scarfOf, startSpeedOf, surgeCoolOf, surgeCostOf } from "./gear";
import { GEMS_PER_GOAL, GEMS_PER_RANK, allDone, check, deal, QUEST_IDS, emptyCounters, questText, type Counter, type Counters } from "./quests";
import { Rival } from "./rival";
import { Harmony } from "./harmony";
import { howToHtml } from "./howto";
import { Governor, budgetScale } from "./governor";
import { setStats, statsConfigured, track } from "./telemetry";
import { gameplay, rewarded, rewardedAvailable } from "./ads";
import { PORTAL_BUILD, forcedMute, initPortal } from "./portal";
import { advance as advanceStreak, loadStreak, saveStreak } from "./streak";
import { paceCalm } from "./pace";
import { Recorder, Replay, bestLoad, bestSave, decode, encode, type Ghost } from "./ghost";
import { ClipRecorder, clipsSupported } from "./clip";
import { temperRun } from "./temper";
import { TRIALS, nextTrial, recordTrial, starText, totalStars, type Trial, type TrialStat } from "./trials";
import { ROAD_STEP } from "./world";
import { rollStory, BEATS, dueBeat, lineSeconds, type Beat, type Line } from "./story";
import { ENDINGS, NIGHTS, applyRun, campaignDone, endingOf } from "./nights";
import { gainOf, orbsIn, touches, type Orb } from "./boosts";
import { BEAST_NAME } from "./beasts";
import { BEACON_GAIN, REVIVE_LIGHT, beaconIndexAt, beaconX, beaconsIn } from "./beacons";
import { GAP_MAX, REST, hunterStep, makeHunter, stateOf, threat } from "./hunter";
import { REALMS, realmAt, makeMix, realmOrder, setRealmOrder } from "./realm";
import { ODDITIES, landmarkX } from "./world";
import { CANTOS, EPILOGUE, HOME_AT, MOON_AT, RELIC_GEMS, VOYAGE_GEMS, ROMAN, WHISPERS, cantoAt, nextRelic, progress, rollOpening, voyageDone, type Canto, type SagaEvent } from "./saga";

const CYCLE = 60;
const BLEND = 5;

// ---------------------------------------------------------------- unlocks

interface AuraInfo {
  name: string;
  need: string;
  done: (s: Stats) => boolean;
  progress: (s: Stats) => string;
}

const AURA_INFO: Record<Aura, AuraInfo> = {
  ember: { name: "Ember", need: "Yours from the start", done: () => true, progress: () => "" },
  tide: { name: "Dune", need: "25 perfect dives", done: (s) => s.perfects >= 25, progress: (s) => `${Math.min(25, s.perfects)}/25` },
  moth: { name: "Moth", need: "Fly through 20 rings", done: (s) => s.rings >= 20, progress: (s) => `${Math.min(20, s.rings)}/20` },
  comet: { name: "Comet", need: "Climb 1,500 high", done: (s) => s.maxAltitude >= 1500, progress: (s) => `${Math.min(1500, Math.round(s.maxAltitude))}/1500` },
  lotus: { name: "Lotus", need: "A streak of 10 perfect dives", done: (s) => s.bestStreak >= 10, progress: (s) => `${Math.min(10, s.bestStreak)}/10` },
  prism: { name: "Prism", need: "Ride 25 km in total", done: (s) => s.distance >= 250000, progress: (s) => `${Math.min(25, s.distance / 10000).toFixed(1)}/25 km` },
  // Secret: given only by the Starlight Observatory, and listed only once it is found.
  starlight: { name: "Starlight", need: "", done: () => false, progress: () => "" },
};
const SECRET_AURA: Aura = "starlight";

interface Ctx {
  run: Run;
  s: Spirit;
  clock: number;
}

const ACHIEVEMENTS: { id: string; name: string; need: string; test: (c: Ctx) => boolean; secret?: true }[] = [
  { id: "first", name: "First light", need: "Land a perfect dive", test: (c) => c.s.perfects >= 1 },
  { id: "streak5", name: "In the pocket", need: "5 perfect dives in a row", test: (c) => c.s.bestCombo >= 5 },
  { id: "streak15", name: "Unbroken", need: "15 perfect dives in a row", test: (c) => c.s.bestCombo >= 15 },
  { id: "rings10", name: "Ring keeper", need: "10 rings in one run", test: (c) => c.s.ringsTaken >= 10 },
  { id: "km1", name: "Into the dunes", need: "Ride 1 km in one run", test: (c) => c.s.distance >= 10000 },
  { id: "km5", name: "Far dunes", need: "Ride 5 km in one run", test: (c) => c.s.distance >= 50000 },
  { id: "radiant", name: "Radiant", need: "Reach the Mythic tier", test: (c) => c.run.tier >= 2 },
  { id: "transcendent", name: "Transcendent", need: "Reach the Ascendant tier", test: (c) => c.run.tier >= 3 },
  { id: "sky", name: "Touch the sky", need: "Climb 2,000 high", test: (c) => c.s.maxAlt >= 2000 },
  { id: "flow50k", name: "Deep flow", need: "50,000 flow in one run", test: (c) => c.run.score >= 50000 },
  { id: "skies", name: "Five skies", need: "See all five skies in one run", test: (c) => c.clock >= CYCLE * (STYLE_COUNT - 1) + BLEND },
  { id: "daily", name: "Same ride as everyone", need: "Ride today's ride for a minute", test: (c) => c.run.mode === "daily" && c.run.time >= 60 },
  { id: "zen", name: "Still sand", need: "Ten minutes in Zen", test: (c) => c.run.mode === "zen" && c.run.time >= 600 },
  { id: "surge", name: "Burst", need: "Use a Surge", test: () => save.stats.surges > 0 },
  { id: "observatory", name: "Starlight Observatory", need: "Found above the storm", test: () => false, secret: true },
  { id: "rail", name: "Rail rider", need: "Grind a sky-rail", test: () => counters.rail > 0 },
  { id: "bless", name: "Blessed", need: "Thread three stone gates in a row", test: () => counters.bless > 0 },
  { id: "whirl", name: "Cannonball", need: "Ride a vortex", test: () => counters.whirl > 0 },
  { id: "storm", name: "Above the storm", need: "Ride a storm updraft", test: () => counters.storm > 0 },
  { id: "moon", name: "Moon leap", need: "Fly through the eclipse at 8 km", test: (c) => c.s.x >= ECLIPSE_FROM && c.s.x <= ECLIPSE_TO },
  { id: "leviathan", name: "Through the runes", need: "Thread the Worm's rune ring", test: () => false },
  { id: "wave", name: "Outran the storm", need: "Escape the storm wall at 3 km", test: () => false },
  { id: "konami", name: "Old habits", need: "", test: () => false, secret: true },
  { id: "voyage", name: "The crossing is done", need: "Earn all eleven relics of the Voyage", test: () => voyageDone(save.saga) },
];

/** The observatory shows itself to a spirit flying this high while the ink rain falls. */
const OBS_ALT = 2200;

// ---------------------------------------------------------------- storage

function storage(): KV | null {
  try {
    const k = "__tw";
    localStorage.setItem(k, "1");
    localStorage.removeItem(k);
    return localStorage;
  } catch {
    return null;
  }
}

const vault = new Vault(storage());
let save: SaveData = vault.load();
const score = new Score();
const harmony = new Harmony(score);
setStats(save.playStats);
const applyMute = (): void => score.setMuted(save.muted || forcedMute());
applyMute();
void initPortal(applyMute);
score.setVolumes(save.musicVolume, save.notesVolume);
const lowPulse = new Pulse(score);
const juice = new Juice();

const canvas = document.getElementById("game") as HTMLCanvasElement;
const renderer = new Renderer(canvas);
/** Lowers the canvas resolution and the particle count when frames run long (see governor.ts). */
const gov = new Governor();
const particleDensity = (): number => (save.lightParticles ? 0.5 : 1) * (gov.scale < 0.8 ? 0.6 : 1);

renderer.fx.density = particleDensity();
const ui = document.getElementById("ui") as HTMLDivElement;

const icon = (d: string) => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg>`;
const ICON = {
  sound: "M4 9h4l5-4v14l-5-4H4zM16 9a4 4 0 0 1 0 6M18.5 6.5a8 8 0 0 1 0 11",
  mute: "M4 9h4l5-4v14l-5-4H4zM16 9l5 6M21 9l-5 6",
  aura: "M12 3l2.6 5.6L20 9.5l-4 4 1 5.8L12 16.6 7 19.3l1-5.8-4-4 5.4-.9z",
  sun: "M12 7a5 5 0 1 0 0 10 5 5 0 0 0 0-10zM12 1v3M12 20v3M1 12h3M20 12h3",
  pause: "M8 5v14M16 5v14",
  help: "M9.3 9.2a2.8 2.8 0 1 1 3.9 2.6c-.8.4-1.2 1-1.2 1.7M12 17.2h.01",
};

ui.innerHTML = `
  <div class="dread" id="dread"></div>
  <header class="hud">
    <div class="mark">Wind-Weaver</div>
    <div class="flow"><span id="flow">0</span><span class="unit">flow</span></div>
    <div class="light" id="light" role="meter" aria-label="Light" aria-valuemin="0" aria-valuemax="100"><i id="light-fill"></i></div>
    <div class="mult" id="mult"></div>
    <div class="chain" id="chain" aria-live="polite"></div>
    <div class="best" id="best"></div>
    <div class="beacon" id="beacon"></div>
    <div class="warn" id="warn" aria-hidden="true">›››</div>
    <div class="ghostbar" id="ghostbar" hidden></div>
    <ul class="goalbar" id="goalbar" aria-label="Goals"></ul>
    <div class="voyage" id="voyage" hidden><span class="vname" id="voyage-name"></span><span class="vgoal" id="voyage-goal"></span></div>
  </header>
  <nav class="controls" aria-label="Game">
    <button id="b-sound" aria-label="Sound" data-tip="Sound · M">${icon(save.muted ? ICON.mute : ICON.sound)}</button>
    <button id="b-aura" aria-label="Auras and milestones" data-tip="Auras">${icon(ICON.aura)}</button>
    <button id="b-daily" aria-label="Today's ride" data-tip="Today's ride">${icon(ICON.sun)}</button>
    <button id="b-help" aria-label="How to play" data-tip="How to play · H">${icon(ICON.help)}</button>
    <button id="b-pause" aria-label="Pause" data-tip="Pause · P">${icon(ICON.pause)}</button>
  </nav>
  <div class="trip" id="trip" aria-hidden="true"><i id="trip-fill"></i><span style="left:33.3%"></span><span style="left:66.6%"></span><span class="bk" style="left:50%"></span><u id="trip-dot"></u><b id="trip-name">Twilight Shallows</b></div>
  <div class="canto" id="canto" aria-live="polite"><span class="cno" id="canto-no"></span><h2 id="canto-name"></h2><p class="cquote" id="canto-quote"></p><span class="csrc" id="canto-src"></span></div>
  <div class="chapter" id="chapter" aria-hidden="true"><span id="ch-no"></span><h2 id="ch-title"></h2><p id="ch-sub"></p></div>
  <p class="caption" id="caption" aria-live="polite"></p>
  <p class="whisper" id="whisper" aria-live="polite"></p>
  <div class="legend" id="legend" hidden></div>
  <p class="hint" id="hint" hidden></p>
  <button class="clipbtn" id="clip" hidden>Save clip <kbd>C</kbd></button>
  <button class="surgebtn" id="surgebtn" aria-label="Surge" hidden>Surge</button>
  <div class="toast" id="toast" role="status" aria-live="polite"></div>
  <a class="tag" href="./" aria-label="coralctrl">a coralctrl game</a>
  <nav class="pills" id="pills" aria-label="Start">
    <button data-pill="more" id="morepill" class="more">More</button>
    <button data-pill="journey">Journey</button>
    <button data-pill="daily">Today's ride</button>
    <button data-pill="zen">Zen</button>
    <button data-pill="trials">Trials</button>
    <button data-pill="goals">Goals</button>
    <button data-pill="auras">Auras</button>
    <button data-pill="help">How to play</button>
    <button data-pill="voyage" id="voyagepill" hidden>Voyage</button>
    <button data-pill="workshop">Workshop</button>
    <button data-pill="chest" id="chestpill" hidden>Daily chest</button>
  </nav>
  <div class="scrim" id="scrim" hidden>
    <section class="panel" id="panel" role="dialog" aria-modal="true" aria-labelledby="panel-title"></section>
  </div>
`;

const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
const flowEl = $("flow");
const lightEl = $("light");
const lightFill = $("light-fill");
const multEl = $("mult");
const chainEl = $("chain");
const tripFill = $("trip-fill");
const tripDot = $("trip-dot");
const tripName = $("trip-name");
const bestEl = $("best");
const beaconEl = $("beacon");
const warnEl = $("warn");
let warnOn = false;
const hintEl = $("hint");
const scrim = $("scrim");
const panel = $("panel");
const toastEl = $("toast");
const goalBar = $("goalbar");
const ghostBar = $("ghostbar");
const clipBtn = $("clip");
const surgeBtn = $("surgebtn");
const cantoEl = $("canto");
const whisperEl = $("whisper");
const voyageEl = $("voyage");
const legendEl = $("legend");
const dreadEl = $("dread");
const coarse = matchMedia("(pointer: coarse)").matches;
let surgeShown = false;
let surgeReadyShown = false;

// ---------------------------------------------------------------- run state

const params = new URLSearchParams(location.search);
const today = utcDay();
let mode: Mode = params.get("d") === today ? "daily" : params.get("zen") === "1" ? "zen" : "journey";
const cleanSeed = (s: string | null) => (s && /^[a-z0-9-]{1,24}$/i.test(s) ? s.toLowerCase() : null);
let seedLabel = cleanSeed(params.get("seed")) ?? Math.random().toString(36).slice(2, 8);

const gm = /^#g=([A-Za-z0-9_-]+)$/.exec(location.hash);
const linkGhost: Ghost | null = gm ? decode(gm[1]) : null;

let terrain!: Terrain;
let spirit!: Spirit;
let run!: Run;
const ev = makeEvents();
const rev = makeRunEvents();
let clock = 0;
let paused = false;
let over = false;
let ending = -1;
let endShownAt = 0;
let lastZone = -1;
let lastStyle = -1;
let passedBest = false;
let wasHolding = false;
/** Nothing moves until the first press, so the player sees that the dive is theirs. */
let started = false;
let idle = 0;
let peakTier = 0;
/** Close calls in a row (reset by a crash) and the run's tallies for the share card. */
let grazeStreak = 0;
let grazeTotal = 0;
let topSpeed = 0;
let lastBiome = 0;
/** Tricks since the last clean landing; they bank into the score when you land clean. */
const chain: string[] = [];
let chainPts = 0;
/** Seconds until the run resets after a wipe-out (Geometry Dash style), or -1. */
let respawn = -1;
/** The motif greets the first ride of each visit. */
let greeted = false;
let runTracked = false;
let obsX = 0;
let obsY = 0;
let obsA = 0;
let obsSeen = false;
/** The title shows until the very first press. */
let titleOn = true;
let introK = 1;
let titling = true;
document.body.classList.add("titling");
/** The tidal wave: the physics step it rose on (-1 before 3 km), and whether it has finished. */
let tideStart = -1;
let tideBase = TIDE_AT;
let tideDone = false;
let tideA = 0;
const tideView = { x: 0, a: 0 };
let inLagoon = false;
let wasStorm = false;
/** Real seconds of slow motion left after a Spirit Blessing. */
let slowT = 0;
/** Seconds left of droplets streaming off the scarf after a breach. */
let dropletT = 0;
/** A short column of water that rises behind the spirit after a breach. */
let spoutT = 0;
let spoutX = 0;
let boardFx: "ember" | "frost" | undefined;
let levShown = 0;
let inEclipse = false;
let stormShown = false;
let railHinted = false;
/** Goals count things within one run. */
let counters: Counters = emptyCounters();
/** Everything needed to replay this run as someone else's ghost. */
/** Crisp, short clicks. Guarded for browsers without vibration (iOS Safari). */
function buzz(p: number | number[]): void {
  if (!save.haptics || save.reducedMotion) return;
  try {
    navigator.vibrate?.(p);
  } catch {
    /* ignore */
  }
}
/** Consecutive rings and clean landings; resets on a flat slam or a wipe-out. */
let pitchChain = 0;
const rec = new Recorder();
let runUp = { magnet: 0, core: 0, boost: 0 };
/** Second Wind: one paid revive per run. */
const WIND_COST = 25;
let usedWind = false;
let recValid = false;
let runBoard = save.board;
let runSeed = 0;
let saving = false;
let hudFrame = 0;
let endFrame = -1;
/** A friend's ghost from the link, replayed beside you on the same wave. */
let replay: Replay | null = null;
let ghostFade = 1;
let ghostToasted = false;
/** The ghost on the water is your own best ride on this wave, not a friend's. */
let ownBest = false;
const ghostView = { x: 0, y: 0, angle: 0, a: 0 };
/** The wandering rival: a computer-steered spirit on its own copy of the wave. Never touches physics or ghosts. */
let rival: Rival | null = null;
const rivalView = { x: 0, y: 0, angle: 0, a: 0 };
/** The title carves live: an autopilot rides the real wave behind the name until the first press. */
let demo: Rival | null = null;
let demoAcc = 0;
let demoWas = false;
const veil = document.createElement("div");
veil.className = "veil";
document.body.appendChild(veil);
/** A quick dip to dark that hides a cut. */
function dip(): void {
  veil.style.transition = "none";
  veil.style.opacity = "0.8";
  void veil.offsetWidth;
  veil.style.transition = "opacity 0.6s ease";
  veil.style.opacity = "0";
}
/** Reaching the end of the carve: start the loop over under a dip. */
const DEMO_END = 3400;
let scarfLen = 1;
const clips = new ClipRecorder(() => score.stream);
let clipUntil = 0;
let clipShade: CanvasGradient | null = null;
let clipHinted = false;
const weights = new Array(STYLE_COUNT).fill(0);
weights[0] = 1;

// Contextual first-run tips: one short line at a time, never a wall of text.
let tip = save.tutorialDone || (import.meta.env.DEV && params.get("notips")) ? -1 : 0;
let tipHold = 0;
let tipTimer = 0;
const KEY_HOLD = coarse ? "Hold" : "Hold Space";
const KEY_LET = coarse ? "Let go" : "Release Space";
const TIPS = [`${KEY_HOLD} on a downhill to dive`, `${KEY_LET} at the bottom to fly`, "Land along a downhill for a Perfect", "Perfect dives and rings refill your light", `${KEY_HOLD} in the air to backflip · ${KEY_LET.toLowerCase()} to land flat`];
let surgeHinted = false;
const hazardsOn = () => mode !== "zen" && tip === -1 && ending < 0;

function addTrick(name: string, pts: number): void {
  chain.push(name);
  chainPts += pts;
}

function chainText(): string {
  const out: string[] = [];
  for (let i = 0; i < chain.length; ) {
    let n = 1;
    while (chain[i + n] === chain[i]) n++;
    out.push(n > 1 ? `${chain[i]} ×${n}` : chain[i]);
    i += n;
  }
  return out.join(" + ");
}

function bestFlow(): number {
  if (mode === "zen") return save.bestZen;
  if (mode === "daily") return save.daily?.day === today ? save.daily.best : 0;
  return save.bestEndless;
}

/** The ground temper this run was built on, and whether this run has been counted yet. */
let runTemper = 0;
let tempered = false;
const roadPassed = new Set<number>();

function newRun(retry = false): void {
  const seed = mode === "daily" ? hashString("daily:" + today) : hashString("seed:" + seedLabel);
  const linked = linkGhost && linkGhost.seed === seed ? linkGhost : null;
  runTemper = mode === "daily" || trial ? 0 : linked ? linked.temper : save.temper.t;
  tempered = false;
  setRealmOrder(trial ? null : seed);
  rollStory(realmOrder(), Math.random);
  roadPassed.clear();
  if (!trial) rollOpening(Math.random);
  skySeq = [];
  if (save.lens === "surprise") {
    lensNow = ART[Math.floor(Math.random() * ART.length)];
    applyLooks();
  }
  // Every ride is coloured differently: hue turned by up to about 70 degrees. Daily and Trials turn it from their fixed seed so everyone sees the same.
  const fixed = mode === "daily" || trial;
  recolour((((fixed ? seed % 1000 : Math.floor(Math.random() * 1000)) / 1000) - 0.5) * 2.4);
  terrain = new Terrain(seed, runTemper);
  if (allDone(save.quests)) save.quests = deal(save.rank, 3, Math.random);
  const board = boardOf(save.board);
  runBoard = board.id;
  boardFx = board.fx;
  spirit = makeSpirit(terrain, board.dive, board.flip, board.reach, pullOf(save.up.magnet), surgeCoolOf(save.up.core), startSpeedOf(save.up.boost));
  runUp = { magnet: save.up.magnet, core: save.up.core, boost: save.up.boost };
  usedWind = false;
  pitchChain = 0;
  runTracked = false;
  if (import.meta.env.DEV && params.get("km")) {
    // Dev only: start further out to inspect later biomes.
    spirit.x = spirit.px = Number(params.get("km")) * 10000;
    spirit.y = spirit.py = terrain.height(spirit.x) + 220;
  }
  // Dev only: ?road=N pretends you once rode N km, to look at the Lamp Road.
  if (import.meta.env.DEV && params.get("road")) save.bestDistance = Number(params.get("road")) * 10000;
  // Dev only: ?style=N fixes one of the five skies.
  if (import.meta.env.DEV && params.get("style")) save.sky = Number(params.get("style"));
  // Dev only: ?streak=N starts with that streak, to look at the escort craft.
  if (import.meta.env.DEV && params.get("streak")) spirit.combo = Number(params.get("streak"));
  run = makeRun(mode, tip !== -1, drainOf(save.up.vessel));
  counters = emptyCounters();
  resetSaga();
  resetHunt();
  if (mode === "journey" && !quiet() && !campaignDone(save.nights)) {
    const n = NIGHTS[save.nights.done];
    window.setTimeout(() => whisper(`Night ${save.nights.done + 1} · ${n.ask}`, 4200), 1600);
  }
  rec.reset();
  // A run can only be replayed if its hazards were the same from the first press to the last.
  recValid = tip === -1;
  endFrame = -1;
  runSeed = seed;
  tideStart = -1;
  tideBase = TIDE_AT;
  // Dev only: ?tgap=N places the tidal wave N units behind the spirit at once, to look at it.
  if (import.meta.env.DEV && params.get("tgap")) {
    tideStart = 0;
    spirit.x = spirit.px = tideX(0) + Number(params.get("tgap"));
    spirit.y = spirit.py = terrain.height(spirit.x) + 220;
  }
  tideDone = false;
  tideA = 0;
  inLagoon = false;
  wasStorm = false;
  slowT = 0;
  dropletT = 0;
  spoutT = 0;
  levShown = 0;
  inEclipse = false;
  stormShown = false;
  replay = linkGhost && linkGhost.seed === seed ? new Replay(linkGhost, seed) : null;
  ownBest = false;
  if (!replay && !trial && mode !== "zen") {
    const pb = bestLoad(localStorage, seed, runTemper);
    if (pb) {
      replay = new Replay(pb, seed);
      ownBest = true;
    }
  }
  ghostFade = 1;
  rival = tip === -1 && mode !== "zen" ? new Rival(seed) : null;
  if (titleOn && !started) {
    demo = new Rival(seed);
    demo.restart();
  } else demo = null;
  demoAcc = 0;
  if (replay && !ghostToasted) {
    ghostToasted = true;
    toast(ownBest ? `Racing your best · ${fmt(replay.ghost.score)} flow` : `Racing a ghost · ${fmt(replay.ghost.score)} flow`);
  }
  applyGear();
  syncPills();
  clock = 0;
  over = false;
  ending = -1;
  lastZone = -1;
  lastStyle = -1;
  passedBest = false;
  peakTier = 0;
  grazeStreak = 0;
  grazeTotal = 0;
  topSpeed = 0;
  lastBiome = 0;
  chain.length = 0;
  chainPts = 0;
  respawn = -1;
  obsA = 0;
  obsSeen = false;
  started = false;
  idle = 0;
  juice.reset();
  renderer.setCinema(false);
  storyReset();
  score.song.length = 0;
  renderer.resetTrail();
  lightEl.hidden = mode === "zen";
  if (!retry) save.stats.runs++;
  persist();
  const url = new URL(location.href);
  // The game owns d, seed and zen; any other parameter (a host's, for instance) is left alone.
  const keep = new URLSearchParams(location.search);
  for (const k of ["d", "seed", "zen"]) keep.delete(k);
  const own = new URLSearchParams(mode === "daily" ? { d: today } : { seed: seedLabel, ...(mode === "zen" ? { zen: "1" } : {}) });
  url.search = `?${[own.toString(), keep.toString()].filter(Boolean).join("&")}`;
  // A ghost only belongs to the wave it was recorded on.
  if (!replay) url.hash = "";
  history.replaceState(null, "", url);
}

function persist(): void {
  vault.save(save);
}

// ---------------------------------------------------------------- the voyage

const WHISPER_KEYS = Object.keys(WHISPERS) as Counter[];
let cantoNow = -1;
let cantoBest = 0;
let cantoDone = false;
const cantoBase: Counters = emptyCounters();
const sagaEvents = new Set<SagaEvent>();
const whispered = new Set<string>();
const whisperSeen: Partial<Record<Counter, number>> = {};
let cantoTimer = 0;
let whisperTimer = 0;
/** How present the white bird is: it joins in the Fourth Canto and stays for the run. */
let birdA = 0;
let runRelics = 0;
let prevDone = false;
let epilogueTimer = 0;
let shownCanto = -1;
let shownHave = -1;
let shownDone = false;
/** The first two runs stay quiet: only the controls, no cards, no asks, no whispers. */
/** The Trial being ridden, if any, and how it is going. */
let trial: Trial | null = null;
let trialIdx = -1;
let trialT = 0;
let airT = 0;
let underT = 0;
interface TrialResult {
  won: boolean;
  secs: number;
  stars: number;
  fastest: boolean;
  why: string;
}
let trialResult: TrialResult | null = null;

const quiet = (): boolean => save.stats.runs <= 2 || trial !== null;
const voyageKnown = (): boolean => save.saga.reached >= 1 || save.saga.relics.length > 0;

function resetSaga(): void {
  cantoNow = -1;
  cantoBest = 0;
  cantoDone = false;
  sagaEvents.clear();
  whispered.clear();
  for (const k of WHISPER_KEYS) whisperSeen[k] = 0;
  window.clearTimeout(cantoTimer);
  window.clearTimeout(whisperTimer);
  cantoEl.classList.remove("on");
  whisperEl.classList.remove("on");
  voyageEl.hidden = true;
  shownCanto = -1;
  birdA = 0;
  runRelics = 0;
  prevDone = false;
  window.clearTimeout(epilogueTimer);
}

function whisper(text: string, ms = 4200): void {
  whisperEl.textContent = text;
  whisperEl.classList.add("on");
  window.clearTimeout(whisperTimer);
  whisperTimer = window.setTimeout(() => whisperEl.classList.remove("on"), ms);
}

function showCanto(c: Canto, i: number): void {
  $("canto-no").textContent = `Canto ${ROMAN[i]}`;
  $("canto-name").textContent = c.title;
  $("canto-quote").textContent = c.epigraph;
  $("canto-src").textContent = c.source;
  cantoEl.classList.add("on");
  window.clearTimeout(cantoTimer);
  cantoTimer = window.setTimeout(() => cantoEl.classList.remove("on"), 4800);
}

// ---------------------------------------------------------------- the Lamp Road

const chapterEl = $("chapter");
const captionEl = $("caption");
const storyFired = new Set<string>();
/** Beats begun this run but not yet finished: they only count as told once their lines have played. */
const storyOpen = new Set<string>();
let storyQueue: Line[] = [];
let storyWait = 0;
let storyShow = 0;
let storyFinale = false;
let chapterT = 0;

const storyLive = (): boolean => save.story.on && mode === "journey" && !trial && !replay && started && !over && respawn < 0 && ending < 0;

function storyReset(): void {
  storyFired.clear();
  storyOpen.clear();
  storyQueue = [];
  storyWait = 0;
  storyShow = 0;
  chapterT = 0;
  storyFinale = false;
  captionEl.classList.remove("on");
  chapterEl.classList.remove("on");
  renderer.setBeat(null);
}

function say(l: Line): void {
  captionEl.replaceChildren();
  if (l.who === "ember") {
    const w = document.createElement("b");
    w.textContent = "Ember";
    captionEl.append(w);
  }
  const words = l.text.split(" ");
  words.forEach((word, i) => {
    const s = document.createElement("span");
    s.textContent = word;
    s.style.animationDelay = `${i * 80}ms`;
    captionEl.append(s, " ");
  });
  captionEl.classList.remove("on");
  void captionEl.offsetWidth;
  captionEl.classList.add("on");
  storyShow = lineSeconds(l);
}

function fireBeat(b: Beat): void {
  storyFired.add(b.id);
  storyOpen.add(b.id);
  if (b.card) {
    $("ch-no").textContent = b.card.no;
    $("ch-title").textContent = b.card.title;
    $("ch-sub").textContent = b.card.sub;
    chapterEl.classList.remove("on");
    void chapterEl.offsetWidth;
    chapterEl.classList.add("on");
    chapterT = b.finale ? 6 : 4.6;
    renderer.setBeat(b.finale ? "drone" : "epic");
    storyWait = Math.max(storyWait, 1.6);
    buzz(10);
  }
  if (b.finale) storyFinale = true;
  storyQueue.push(...b.lines);
}

function finishStory(): void {
  storyFinale = false;
  const first = save.story.lit === 0;
  save.story.lit++;
  if (first) save.bank += 100;
  persist();
  renderer.showBanner(first ? "The lamp is lit · +100 gems" : "The lamp is lit");
  renderer.kick(0.5);
  renderer.punchIn(0.1);
  score.motif(0, true);
  buzz([20, 40, 20, 40, 30]);
}

function storyUpdate(dt: number): void {
  if (chapterT > 0) {
    chapterT -= dt;
    if (chapterT <= 0) {
      chapterEl.classList.remove("on");
      renderer.setBeat(null);
    }
  }
  if (storyShow > 0) {
    storyShow -= dt;
    if (storyShow <= 0) {
      captionEl.classList.remove("on");
      storyWait = Math.max(storyWait, 0.7);
    }
    return;
  }
  if (storyWait > 0) {
    storyWait -= dt;
    return;
  }
  const next = storyQueue.shift();
  if (next) say(next);
  else if (chapterT <= 0) {
    if (storyFinale) finishStory();
    if (storyOpen.size) {
      for (const id of storyOpen) if (!save.story.seen.includes(id)) save.story.seen.push(id);
      storyOpen.clear();
      persist();
    }
  }
}

function storyCheck(): void {
  if (!storyLive()) return;
  const b = dueBeat(spirit.x, save.story.seen, storyFired);
  // A Canto card and a chapter card never share the screen: the chapter waits a moment.
  if (b && !(b.card && cantoEl.classList.contains("on"))) fireBeat(b);
}

function enterCanto(i: number): void {
  cantoNow = i;
  if (i > cantoBest) cantoBest = i;
  for (const k of QUEST_IDS) cantoBase[k] = counters[k];
  cantoDone = false;
  prevDone = false;
  shownCanto = -1;
  if (i > save.saga.reached) {
    save.saga.reached = i;
    persist();
  }
  showCanto(CANTOS[i], i);
  score.motif(1, false);
  buzz(12);
}

function earnRelic(c: Canto, current: boolean): void {
  if (current) cantoDone = true;
  else prevDone = true;
  runRelics++;
  const first = !save.saga.relics.includes(c.relic.id);
  if (first) {
    save.saga.relics.push(c.relic.id);
    save.bank += RELIC_GEMS;
  }
  renderer.showBanner(first ? `Relic · ${c.relic.name} · +${RELIC_GEMS} gems` : `Relic · ${c.relic.name}`);
  score.motif(0, true);
  renderer.kick(0.4);
  buzz([20, 40, 20]);
  if (first && voyageDone(save.saga)) {
    save.bank += VOYAGE_GEMS;
    window.clearTimeout(epilogueTimer);
    epilogueTimer = window.setTimeout(() => whisper(EPILOGUE, 7000), 2600);
  }
  shownCanto = -1;
  persist();
}

/** Called every simulation step: which Canto we are in, whether its goal is met, what the sea says. */
function sagaStep(): void {
  if (tip !== -1 || run.ended || over || quiet()) return;
  const i = cantoAt(spirit.x);
  if (i !== cantoNow) enterCanto(i);
  if (spirit.x >= MOON_AT && spirit.x < ECLIPSE_TO) sagaEvents.add("moon");
  if (spirit.x >= HOME_AT) sagaEvents.add("home");
  if (spirit.frames % 6 !== 0) return;
  const c = CANTOS[i];
  const p = progress(c, counters, cantoBase, sagaEvents);
  if (mode !== "zen" && !cantoDone && p.done) earnRelic(c, true);
  // A slow escape from the flood finishes inside the next Canto; the earlier Canto still pays.
  const pc = i > 0 ? CANTOS[i - 1] : null;
  if (mode !== "zen" && pc && !prevDone && pc.goal.kind === "event" && sagaEvents.has(pc.goal.event) && !save.saga.relics.includes(pc.relic.id)) earnRelic(pc, false);
  if (!cantoEl.classList.contains("on")) {
    for (const k of WHISPER_KEYS) {
      if (counters[k] > (whisperSeen[k] ?? 0)) {
        whisperSeen[k] = counters[k];
        if (!whispered.has(k)) {
          whispered.add(k);
          whisper(WHISPERS[k] as string);
        }
      }
    }
  }
  if (mode === "zen") {
    voyageEl.hidden = true;
    return;
  }
  const got = cantoDone || p.done;
  if (i === shownCanto && p.have === shownHave && got === shownDone) return;
  shownCanto = i;
  shownHave = p.have;
  shownDone = got;
  $("voyage-name").textContent = `Canto ${ROMAN[i]} · ${c.title}`;
  $("voyage-goal").textContent = got ? `${c.relic.name} found` : `${c.ask}${p.need > 1 ? ` · ${p.have}/${p.need}` : ""}`;
  voyageEl.classList.toggle("done", got);
  voyageEl.hidden = false;
}

/** Where the run got to in the Voyage, and the next relic to go for. Empty in Zen and in the quiet first runs. */
/** The value of a Trial's stat right now. */
function statOf(s: TrialStat): number {
  switch (s) {
    case "km":
      return spirit.distance / 10000;
    case "ring":
      return counters.ring;
    case "perfect":
      return counters.perfect;
    case "streak":
      return counters.streak;
    case "air":
      return airT;
    case "under":
      return underT;
    case "boost":
      return nightRun.boosts;
    case "escape":
      return nightRun.hid + nightRun.outran;
    case "gem":
      return counters.gem;
  }
}

function trialStep(dt: number): void {
  if (!trial || trialResult || run.ended || over || !started) return;
  trialT += dt;
  if (!spirit.grounded && !spirit.under) airT += dt;
  if (spirit.under) underT += dt;
  if (statOf(trial.stat) >= trial.target) {
    const r = recordTrial(save.trials, trialIdx, trialT);
    trialResult = { won: true, secs: trialT, stars: starsOfRun(trial, trialT), fastest: r.fastest, why: "" };
    persist();
    run.ended = true;
    run.cause = "";
    rev.ended = true;
    return;
  }
  if (trialT >= trial.limit) {
    trialResult = { won: false, secs: trialT, stars: 0, fastest: false, why: "Out of time." };
    run.ended = true;
    run.cause = "Out of time.";
    rev.ended = true;
  }
}

const starsOfRun = (t: Trial, secs: number): number => (secs <= t.par[0] ? 3 : secs <= t.par[1] ? 2 : 1);

function trialHtml(): string {
  if (!trial) return "";
  const v = statOf(trial.stat);
  const got = trial.stat === "km" ? `${Math.min(trial.target, v).toFixed(1)}/${trial.target} km` : trial.stat === "air" || trial.stat === "under" ? `${Math.min(trial.target, v).toFixed(0)}/${trial.target} s` : `${Math.min(trial.target, Math.floor(v))}/${trial.target}`;
  const left = Math.max(0, trial.limit - trialT);
  return `<li><span>◆ ${trial.name} · ${trial.ask}</span><i>${got}</i></li><li><span>· Time</span><i>${trialT.toFixed(1)} s · par ${trial.par[0]}</i></li><li class="got"><span>· Limit</span><i>${Math.ceil(left)} s</i></li>`;
}

function startTrial(i: number): void {
  if (i < 0 || i >= TRIALS.length) return;
  if (!over) recordBest();
  trial = TRIALS[i];
  trialIdx = i;
  mode = "journey";
  seedLabel = "t-" + trial.id;
  tip = -1;
  newRun();
  resume();
  window.setTimeout(() => whisper(`${trial?.name} · ${trial?.ask}`, 3600), 700);
}

function openTrials(): void {
  const rows = TRIALS.map((t, i) => {
    const best = save.trials.best[i];
    return `<li><b>${t.name}</b><p class="epi">${t.ask} · limit ${t.limit} s</p><span>${starText(save.trials.stars[i])}${best ? ` · best ${(best / 10).toFixed(1)} s` : ""} · par ${t.par[0]} s</span><div class="row"><button data-act="trial" data-i="${i}">${save.trials.stars[i] ? "Again" : "Ride"}</button></div></li>`;
  }).join("");
  openPanel(`
    <h2 id="panel-title">Trials · ${totalStars(save.trials)} of ${TRIALS.length * 3} stars</h2>
    <ul class="codex">${rows}</ul>
    <p class="small">One task on a fixed wave. Beat the par for three stars.</p>
    <div class="row"><button class="primary" data-act="back" data-autofocus>Back</button></div>
  `);
}

function openTrialEnd(): void {
  const t = trial;
  if (!t) return;
  const r = trialResult ?? { won: false, secs: trialT, stars: 0, fastest: false, why: run.cause || "The run ended." };
  endShownAt = performance.now();
  const nxt = nextTrial(trialIdx);
  openPanel(`
    <h2 id="panel-title">${t.name}</h2>
    <p class="cause">${r.won ? `Cleared in ${r.secs.toFixed(1)} s` : r.why}</p>
    <div class="final"><b>${r.won ? starText(r.stars) : "☆☆☆"}</b><span>${r.won ? `par ${t.par[0]} s${r.fastest ? " · new best" : ""}` : `needed: ${t.ask.toLowerCase()}`}</span></div>
    <div class="row">
      <button class="primary big" data-act="again" data-autofocus>${r.won ? "Beat it" : "Try again"} <kbd>Space</kbd></button>
      ${r.won && nxt >= 0 ? `<button data-act="nexttrial">Next trial</button>` : ""}
      <button data-act="trials">All trials</button>
      <button data-act="journey">Journey mode</button>
    </div>
  `);
}

/** Scores the run against tonight's ask, once, and says how the night went. */
/** Counts the run toward the ground's temper, once, and says so when it changes. */
function temperLine(): string {
  if (mode !== "journey" || quiet() || tempered || linkGhost) return "";
  tempered = true;
  const d = temperRun(save.temper, spirit.distance / 10000);
  persist();
  if (d === 0) return "";
  return `<p class="small voyage-line">${d < 0 ? "The hills ease under you now." : "The hills sharpen to meet you."}</p>`;
}

function nightsLine(): string {
  if (mode !== "journey" || quiet()) return "";
  let won = false;
  if (!nightRun.scored) {
    nightRun.scored = true;
    const before = save.nights.done;
    won = applyRun(save.nights, { km: spirit.distance / 10000, hid: nightRun.hid, outran: nightRun.outran, boosts: nightRun.boosts, caught: nightRun.caught });
    if (won || save.nights.done !== before) persist();
  }
  const s = save.nights;
  if (campaignDone(s)) {
    const e = ENDINGS[endingOf(s)];
    return `<p class="small voyage-line">${won ? "Dawn. " : ""}${e.title}<br>${e.line}</p>`;
  }
  const n = NIGHTS[s.done];
  return `<p class="small voyage-line">${won ? `Night ${s.done} done · ${NIGHTS[s.done - 1].name}<br>` : ""}Night ${s.done + 1} of ${NIGHTS.length} · ${n.name} · ${n.ask}</p>`;
}

function voyageLine(): string {
  if (mode === "zen" || quiet() || cantoNow < 0) return "";
  const next = nextRelic(save.saga);
  const here = `Canto ${ROMAN[cantoBest]} · ${CANTOS[cantoBest].title} · ${save.saga.relics.length} of ${CANTOS.length} relics`;
  const ask = next ? `<br>Next relic: Canto ${ROMAN[next.index]} · ${next.canto.ask} · ${(next.canto.from / 10000).toFixed(1)} km out` : `<br>${EPILOGUE}`;
  return `<p class="small voyage-line">${here}${ask}</p>`;
}

function openVoyage(): void {
  const have = save.saga.relics.length;
  let locked = false;
  const rows = CANTOS.map((c, i) => {
    if (i > save.saga.reached) {
      if (locked) return "";
      locked = true;
      return `<li class="lock"><b>Keep sailing</b><span>Canto ${ROMAN[i]} lies ${(c.from / 10000).toFixed(1)} km out</span></li>`;
    }
    const got = save.saga.relics.includes(c.relic.id);
    return `<li class="${got ? "got" : ""}"><b>Canto ${ROMAN[i]} · ${c.title}</b><p class="epi">${c.epigraph}</p><small>${c.source}</small><p class="tale">${c.tale}</p><span>${got ? `Relic · ${c.relic.name}` : `${c.ask}  ·  relic: ${c.relic.name}`}</span></li>`;
  }).join("");
  openPanel(`
    <h2 id="panel-title">The Voyage · ${have} of ${CANTOS.length} relics</h2>
    <ul class="codex">${rows}</ul>
    <p class="small">Sights on the horizon: ${save.sights.length} of ${SIGHTS.length}</p>
    ${voyageDone(save.saga) ? `<p class="small">${EPILOGUE}</p>` : `<p class="small">Each Canto sits on a stretch of the world. Reach it, do what it asks, keep the relic.</p>`}
    <div class="row"><button class="primary" data-act="back" data-autofocus>Back</button></div>
  `);
}

/** How to play, on the screen itself, for the first few runs: the real keys, or the real gestures. */
function legendHtml(): string {
  return coarse
    ? `<span><b>Press and hold</b> dive</span><span><b>Lift</b> fly</span><span><b>Surge button</b> burst</span>`
    : `<span><kbd>Space</kbd> hold: dive</span><span><kbd>Space</kbd> release: fly</span><span><kbd>\u2192</kbd> Surge</span>`;
}
legendEl.innerHTML = legendHtml();
let legendShown = false;
function syncLegend(): void {
  const want = (!started || tip >= 0) && save.stats.runs <= 6 && !paused && !over;
  if (want !== legendShown) {
    legendShown = want;
    legendEl.hidden = !want;
  }
}

// ---------------------------------------------------------------- lens and view

let aberT = 0;
/** A 2 to 4 px colour fringe for a moment, on a big impact. */
function aberrate(): void {
  if (save.reducedMotion) return;
  document.body.classList.add("cab");
  window.clearTimeout(aberT);
  aberT = window.setTimeout(() => document.body.classList.remove("cab"), 140);
}

const ART = ["cel", "sumi","ukiyo","persian","madhubani","gond","papercut","codex","egypt","batik","manuscript","tapestry","tarot","shadow","celtic"] as const;
const LENSES = ["surprise", "natural", "noir", ...ART] as const;
const LENS_NAMES: Record<string, string> = { surprise: "Surprise", natural: "Natural", noir: "Noir", cel: "Cel-Shaded", sumi: "Sumi-e", ukiyo: "Ukiyo-e", persian: "Persian Miniature", madhubani: "Madhubani", gond: "Gond", papercut: "Paper-Cut", codex: "Codex", egypt: "Tomb Painting", batik: "Batik", manuscript: "Illuminated", tapestry: "Tapestry", tarot: "Tarot", shadow: "Shadow Theatre", celtic: "Celtic Knot" };
/** The art style this ride wears when the lens is Surprise. */
let lensNow: string = "natural";
/** The Pixel lens renders this fraction of the screen and scales it up. */
const PIXEL_SCALE = 0.65;
const VIEW_LIST = ["chase", "close", "epic", "low", "drone", "track", "dutch", "ahead", "cinema"] as const;
const cap = (w: string) => w.charAt(0).toUpperCase() + w.slice(1);

/** A friend's link carries the look they rode in; it is worn for that link only. */
const linkLens: string | null = (() => {
  const l = new URLSearchParams(location.search).get("l");
  return linkGhost && l && (LENSES as readonly string[]).includes(l) && l !== "surprise" ? l : null;
})();

function applyLooks(): void {
  const lens = linkLens ?? save.lens;
  document.body.dataset.lens = lens === "surprise" ? lensNow : lens;
  const wasLocked = gov.locked;
  if (lens === "pixel") gov.lock(PIXEL_SCALE);
  else gov.unlock();
  if (wasLocked !== gov.locked) {
    resize();
    renderer.fx.density = particleDensity();
  }
  renderer.setView(save.view);
}
applyLooks();

// ---------------------------------------------------------------- sights

const SIGHTS = Object.keys(ODDITIES).map(Number);

/** Passing one of the strange things on the horizon writes it in the log. */
function sightStep(): void {
  if (spirit.frames % 20 !== 0 || tip !== -1) return;
  for (const k of SIGHTS) {
    if (!save.sights.includes(k) && Math.abs(spirit.x - landmarkX(k)) < 3500) {
      save.sights.push(k);
      persist();
      toast(`On the horizon: ${ODDITIES[k]}`);
      if (save.sights.length >= SIGHTS.length) {
        save.bank += 20;
        toast("Every sight seen · +20 gems");
      }
    }
  }
}

// ---------------------------------------------------------------- the hunter

const hunter = makeHunter();
const hudMix = makeMix();
let heartAt = 0;
let lastHuntState = "away";
let lastRealm = -1;

/** Boosts taken this run, and seconds of Echo left. */
const orbsTaken = new Set<number>();
const nightRun = { hid: 0, outran: 0, boosts: 0, caught: false, scored: false };
let echoLeft = 0;
const orbBuf: Orb[] = [];
const orbView: { x: number; y: number; kind: string; a: number }[] = [];

/** True when a hazard is about to come from off the right edge within 1.5 seconds. */
function hazardAhead(): boolean {
  if (!started || over || !hazardsOn() || trial || respawn >= 0) return false;
  const reach = Math.max(600, spirit.vx * 1.5);
  const lo = spirit.x;
  const hi = spirit.x + reach;
  const offscreen = (x: number): boolean => x > lo && x < hi && renderer.sx(x) > canvas.width;
  for (let c = Math.floor(lo / RING_CHUNK); c <= Math.floor(hi / RING_CHUNK); c++) {
    const ch = terrain.chunk(c);
    for (const p of ch.spikes) if (offscreen(p.x)) return true;
    for (const g of ch.gates) if (!g.taken && offscreen(g.x)) return true;
    for (const b of ch.beasts) if ((b.kind === "shark" || b.kind === "boat") && offscreen(b.x0)) return true;
  }
  return false;
}

/** Beacons: the last one passed this run, and whether it can still pull the rider back once. */
let beaconLit = -1;
let reviveReady = false;
let lightWarned = false;
const beaconBuf: number[] = [];
const beaconView: { x: number; lit: boolean }[] = [];

function beaconStep(): void {
  if (mode === "zen" || trial) return;
  const n = beaconIndexAt(spirit.x);
  if (n > beaconLit) {
    beaconLit = n;
    reviveReady = mode === "journey";
    lightWarned = false;
    run.light = Math.min(1, run.light + BEACON_GAIN);
    run.score += 500;
    const x = beaconX(n);
    renderer.pulse(x, terrain.height(x) + 460, 1.6);
    renderer.fx.burst(x, terrain.height(x) + 460, 40, 520, [255, 214, 140], 0, 1);
    score.beacon();
    whisper(`Beacon ${n + 1}. The light holds.${reviveReady ? " It will catch you once." : ""}`);
    buzz(30);
  }
  if (!lightWarned && run.light < 0.2 && started && !over) {
    lightWarned = true;
    whisper(reviveReady ? "The light is failing. The last beacon will catch you." : "The light is failing. Find the next beacon.");
  }
  if (run.light > 0.45) lightWarned = false;
}

/** The light is gone: the last beacon pulls the rider back, once, with some light. */
function tryRevive(): boolean {
  if (!reviveReady || beaconLit < 0 || mode !== "journey" || trial) return false;
  reviveReady = false;
  const x = beaconX(beaconLit);
  const back = Math.max(0, spirit.x - x);
  spirit.distance = Math.max(0, spirit.distance - back);
  if (tideStart >= 0 && !tideDone) {
    tideStart = spirit.frames;
    tideBase = x - 900;
  }
  spirit.x = spirit.px = x;
  spirit.y = spirit.py = terrain.height(x) + 320;
  spirit.vx = 760;
  spirit.vy = 0;
  spirit.grounded = false;
  spirit.under = false;
  spirit.rail = null;
  spirit.whirl = null;
  spirit.beast = null;
  spirit.beastCd = 0.7;
  spirit.speed = 760;
  spirit.combo = 0;
  run.light = REVIVE_LIGHT;
  run.ended = false;
  run.cause = "";
  if (hunter.active) hunter.gap = Math.min(GAP_MAX - 150, hunter.gap + 1500);
  recValid = false;
  renderer.pulse(x, spirit.y, 1.6);
  renderer.shatter(x, spirit.y, [255, 214, 140]);
  score.revive();
  whisper("The beacon pulls you back. The light returns.");
  buzz([20, 40, 20]);
  return true;
}

function beaconText(): string {
  if (!started || over || mode === "zen" || trial) return "";
  const d = Math.max(0, beaconX(beaconLit + 1) - spirit.x) / 10000;
  return `${beaconLit >= 0 ? `Beacon ${beaconLit + 1} held · ` : ""}next ${d.toFixed(1)} km${reviveReady ? " · safe" : ""}`;
}

function beaconsForFrame(): typeof beaconView {
  beaconView.length = 0;
  if (mode === "zen" || trial) return beaconView;
  beaconsIn(spirit.x - 1500, spirit.x + 3200, beaconBuf);
  for (const n of beaconBuf) beaconView.push({ x: beaconX(n), lit: n <= beaconLit });
  return beaconView;
}

function boostStep(dt: number): void {
  if (trial && !trial.orbs) return;
  echoLeft = Math.max(0, echoLeft - dt);
  if (!huntOn() && mode === "zen") return;
  orbsIn(spirit.x - 400, spirit.x + 700, orbBuf);
  for (const o of orbBuf) {
    if (orbsTaken.has(o.slot)) continue;
    const y = terrain.height(o.x) + o.lift;
    if (!touches(o, y, spirit.x, spirit.y)) continue;
    orbsTaken.add(o.slot);
    if (o.kind === "lamp") {
      save.lamps++;
      persist();
    } else nightRun.boosts++;
    const g = gainOf(o.kind);
    run.light = Math.min(1, run.light + g.light);
    run.score += g.score;
    if (hunter.active) hunter.gap = Math.min(GAP_MAX - 150, hunter.gap + g.gap);
    if (g.echo > 0) echoLeft = g.echo;
    renderer.pulse(o.x, y, 1);
    score.boost(o.kind);
    whisper(o.kind === "lamp" ? `A lamp of the Hollow. ${save.lamps} found.` : o.kind === "echo" ? "Echo: it follows a sound that is not you." : o.kind === "veil" ? "Veil: it is thrown back." : "Gale: the light rises.", 2600);
    buzz(20);
  }
}

function orbsForFrame(): typeof orbView {
  orbsIn(spirit.x - 1500, spirit.x + 2600, orbBuf);
  orbView.length = 0;
  for (const o of orbBuf) if (!orbsTaken.has(o.slot)) orbView.push({ x: o.x, y: terrain.height(o.x) + o.lift, kind: o.kind, a: 1 });
  return orbView;
}

function resetHunt(): void {
  trialT = airT = underT = 0;
  trialResult = null;
  orbsTaken.clear();
  beaconLit = -1;
  reviveReady = false;
  lightWarned = false;
  nightRun.hid = nightRun.outran = nightRun.boosts = 0;
  nightRun.caught = nightRun.scored = false;
  echoLeft = 0;
  const fresh = makeHunter();
  Object.assign(hunter, fresh);
  lastHuntState = "away";
  lastRealm = -1;
  dreadEl.style.opacity = "0";
  if (import.meta.env.DEV && params.get("hunt")) hunter.nextAt = 0;
  if (trial?.hunt) {
    hunter.active = true;
    hunter.gap = 1100;
    hunter.speed = 900;
    hunter.nextAt = 1e9;
  }
}

const huntOn = (): boolean => trial ? trial.hunt === true && hazardsOn() && !run.ended && !over : (save.dread || mode === "daily") && mode !== "zen" && hazardsOn() && !quiet() && !run.ended && !over;

function huntStep(dt: number): void {
  if (!huntOn()) {
    if (hunter.active && (mode === "zen" || over)) hunter.active = false;
    return;
  }
  // The last 20 s of every 65 are an open glide: the Hunter falls back and no new hunt starts.
  if (!trial && paceCalm(spirit.frames / 60)) {
    if (hunter.active) hunter.gap = Math.min(GAP_MAX, hunter.gap + 220 * dt);
    return;
  }
  const ev2 = hunterStep(hunter, dt, { x: spirit.x, speed: currentSpeed(spirit), grounded: spirit.grounded, under: spirit.under, lure: echoLeft > 0 });
  if (ev2 === "caught") {
    nightRun.caught = true;
    run.light = 0;
    run.ended = true;
    run.cause = "The Hunter found you. Stay in the air, or go under the surface and wait.";
    rev.ended = true;
  } else if (ev2 === "passed") {
    nightRun.hid++;
    whisper("It passed over you.", 4200);
  } else if (ev2 === "escaped") {
    nightRun.outran++;
    whisper("It lost your trail.", 4200);
  }
  const st = stateOf(hunter);
  if (st !== lastHuntState) {
    if (st === "stalk") whisper("Something is listening.", 3600);
    else if (st === "chase") whisper("It heard you. Fly. Do not ride.", 3600);
    else if (st === "near") whisper("Go under.", 3000);
    lastHuntState = st;
  }
}

/** Per frame: the vignette, the heartbeat, the low rumble. */
function syncDread(nowSec: number): void {
  const t = hunter.active && !paused && !over ? threat(hunter) : 0;
  dreadEl.style.opacity = t > 0.01 ? String(Math.min(save.reducedMotion ? 0.5 : 1, t * 1.05)) : "0";
  if (t > 0.12 && nowSec >= heartAt) {
    score.heartbeat(0.2 + 0.5 * t);
    buzz(t > 0.6 ? [18, 40, 18] : 12);
    heartAt = nowSec + 1.3 - 0.85 * t;
  }
}

// ---------------------------------------------------------------- input

const pointers = new Set<number>();
let meterNode: AnalyserNode | null = null;
const swipe = new Map<number, { y: number; t: number }>();
let lastTapAt = 0;
const keys = new Set<string>();
const SURGE_KEYS = new Set(["ShiftLeft", "ShiftRight", "KeyX", "KeyE", "ArrowRight"]);
const HOLD_KEYS = new Set(["Space", "ArrowDown", "KeyS", "KeyW", "ArrowUp", "Enter"]);
const holding = () => !over && ending < 0 && (pointers.size > 0 || keys.size > 0);
// Dev only: lets the browser tests ask whether the spirit is being held.
if (import.meta.env.DEV) (window as unknown as { __tw: unknown }).__tw = {
    holding,
    // The Voyage's state, and a way to bump a counter, for checking relics and whispers in the browser.
    saga: () => ({ canto: cantoNow, best: cantoBest, relics: [...save.saga.relics], bank: save.bank, events: [...sagaEvents], whispered: [...whispered] }),
    // Puts the Hunter at a gap behind the spirit, to look at it.
    hunt: (gap = 900) => {
      hunter.active = true;
      hunter.gap = gap;
    },
    // Plants a bloom behind the spirit, to look at it.
    bloom: (back = 250) => renderer.bloom(spirit.x - back),
    // Moves the rider to just before the next boost orb ahead.
    orb: (kind?: string) => {
      orbsIn(spirit.x + 300, spirit.x + 90000, orbBuf);
      const o = orbBuf.find((q) => !kind || q.kind === kind);
      if (o) {
        spirit.x = spirit.px = o.x - 120;
        spirit.y = spirit.py = terrain.height(o.x) + o.lift;
      }
      return o ? { x: o.x, kind: o.kind } : null;
    },
    // Moves the rider to just before the next creature of this kind (or any).
    beast: (kind?: string) => {
      for (let c = Math.floor(spirit.x / 2000) + 1; c < Math.floor(spirit.x / 2000) + 400; c++) {
        const b = terrain.chunk(c).beasts.find((q) => !kind || q.kind === kind);
        if (b) {
          spirit.x = spirit.px = b.x0 - 200;
          spirit.y = spirit.py = terrain.height(b.x0) + (b.sub ? -200 : 260);
          spirit.vy = 0;
          spirit.vx = 700;
          if (b.sub) spirit.under = true;
          return { kind: b.kind, x: b.x0 };
        }
      }
      return null;
    },
    nights: () => ({ ...save.nights, run: { ...nightRun } }),
    story: (id: string) => {
      const b = BEATS.find((x) => x.id === id);
      if (b) fireBeat(b);
    },
    bump: (k: Counter, n = 1) => {
      counters[k] += n;
    },
    pointers: () => pointers.size,
    scale: () => gov.scale,
    force: (s: number) => {
      gov.scale = s;
      resize();
    },
    // Peak and RMS of the whole mix, for checking levels in the browser.
    meter: () => {
      const ctx = score.context;
      const st = score.stream;
      if (!ctx || !st) return null;
      if (!meterNode) {
        meterNode = ctx.createAnalyser();
        meterNode.fftSize = 2048;
        // The branch must reach the destination or the browser will not pull audio through it.
        const mute = ctx.createGain();
        mute.gain.value = 0;
        ctx.createMediaStreamSource(st).connect(meterNode);
        meterNode.connect(mute).connect(ctx.destination);
      }
      const buf = new Float32Array(2048);
      meterNode.getFloatTimeDomainData(buf);
      let pk = 0;
      let sum = 0;
      for (const v of buf) {
        pk = Math.max(pk, Math.abs(v));
        sum += v * v;
      }
      return { peak: pk, rms: Math.sqrt(sum / buf.length) };
    },
    // Where the spirit is on screen, and what it is doing: for checking it never leaves the frame.
    screen: () => ({ x: renderer.sx(spirit.x), y: renderer.sy(spirit.y), w: window.innerWidth, h: window.innerHeight, alt: Math.round(spirit.y - terrain.height(spirit.x)), under: spirit.under, rail: !!spirit.rail, whirl: !!spirit.whirl, started, over, titleOn }),
  };

function wake(): void {
  score.unlock();
  applyMute();
  score.setVolumes(save.musicVolume, save.notesVolume);
  syncClips();
}

/** Starts or stops the background clip recorder to match the setting. */
function syncClips(): void {
  if (save.clips && clipsSupported() && score.stream) clips.start();
  else if (!save.clips) clips.stop();
}

/** The rider look in a friend's link: skin and scarf, worn for that link only. */
const linkKit: { skin: string; scarf: string } | null = (() => {
  const k = new URLSearchParams(location.search).get("k");
  if (!linkGhost || !k) return null;
  const [skin, scarf] = k.split(".");
  return SKINS.some((x) => x.id === skin) && SCARVES.some((x) => x.id === scarf) ? { skin, scarf } : null;
})();

function applyGear(): void {
  const sc = scarfOf(linkKit?.scarf ?? save.scarf);
  renderer.setTrail(sc.trail);
  scarfLen = sc.scarf;
}

function clipMoment(): void {
  if (clips.active) clipUntil = performance.now() + 9000;
  else if (!clipHinted && clipsSupported() && !save.clips) {
    clipHinted = true;
    toast("Nice. Turn on the clip recorder in Settings to save moments like this");
  }
}

async function saveClip(): Promise<void> {
  if (saving) return;
  saving = true;
  try {
    await saveClipNow();
  } finally {
    saving = false;
  }
}

async function saveClipNow(): Promise<void> {
  const c = await clips.save();
  if (!c) {
    toast(clips.active ? "Nothing recorded yet" : "Clip recorder is off in Settings");
    return;
  }
  clipUntil = 0;
  const file = new File([c.blob], `wind-weaver-clip.${c.ext}`, { type: c.blob.type });
  if (navigator.canShare?.({ files: [file] }) && matchMedia("(pointer: coarse)").matches) {
    try {
      await navigator.share({ files: [file] });
      return;
    } catch {
      /* cancelled: download instead */
    }
  }
  const a = document.createElement("a");
  a.href = URL.createObjectURL(c.blob);
  a.download = file.name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  toast(`Clip saved · ${c.seconds} s`);
}

/** Draws the last frame into the vertical clip canvas: a 9:16 crop that follows the spirit. */
function drawClip(): void {
  const c = clips.ctx;
  const cw = clips.canvas.width;
  const ch = clips.canvas.height;
  const srcH = canvas.height;
  const srcW = Math.min(canvas.width, Math.round((srcH * 9) / 16));
  const dpr = canvas.width / Math.max(1, window.innerWidth);
  const a = paused ? 1 : acc / STEP;
  const x0 = Math.max(0, Math.min(canvas.width - srcW, renderer.sx(spirit.px + (spirit.x - spirit.px) * a) * dpr - srcW * 0.42));
  c.drawImage(canvas, x0, 0, srcW, srcH, 0, 0, cw, ch);
  if (!clipShade) {
    clipShade = c.createLinearGradient(0, ch * 0.82, 0, ch);
    clipShade.addColorStop(0, "rgba(0,0,0,0)");
    clipShade.addColorStop(1, "rgba(0,0,0,0.6)");
  }
  c.fillStyle = clipShade;
  c.fillRect(0, ch * 0.82, cw, ch * 0.18);
  c.fillStyle = "rgba(255,255,255,0.9)";
  c.textAlign = "left";
  c.font = "600 22px ui-serif, Georgia, serif";
  c.fillText("WIND-WEAVER", 28, ch - 56);
  c.font = "700 34px ui-rounded, system-ui, sans-serif";
  c.fillText(`${fmt(run.score)} flow`, 28, ch - 18);
}

const canSurge = (): boolean => spirit.surgeCd <= 0 && !spirit.under && (mode === "zen" || run.light >= 0.2);

/** Second verb. Costs some light (not in Zen) and needs the cooldown to be over. */
/** The player passed the wandering spirit: a small reward, once per rival. */
function overtook(): void {
  if (!rival || rival.met > 3) return;
  spirit.flow += 600;
  run.light = Math.min(1, run.light + 0.1);
  save.bank += 1;
  counters.gem += 1;
  renderer.callout("passed the wanderer", "clean", spirit.x, spirit.y + 70, true);
  renderer.popup("+1 gem", spirit.x, spirit.y + 30);
  persist();
  score.chain(pitchChain++, 1, 0.9);
  buzz(20);
}

function surgeNow(): void {
  if (paused || over || ending >= 0 || respawn >= 0 || !started) return;
  idle = 0;
  if (mode !== "zen" && run.light < 0.2) {
    toast("Not enough light to surge");
    return;
  }
  if (!surge(spirit)) return;
  if (recValid) rec.surge(spirit.frames);
  counters.surge++;
  if (mode !== "zen") run.light = Math.max(0, run.light - surgeCostOf(save.up.core));
  save.stats.surges++;
  score.surge();
  renderer.kick(0.3);
  renderer.punchIn(0.06);
  renderer.pulse(spirit.x, terrain.height(spirit.x), 0.8);
  renderer.fx.burst(spirit.x, spirit.y, 36, 520, [240, 212, 168], 0, 0.8);
  renderer.callout("SURGE", "lock", spirit.x, spirit.y + 60, false);
  persist();
}

canvas.addEventListener("pointerdown", (e) => {
  if (paused) return;
  wake();
  // Right-click, or a second finger while one is already down: Surge.
  if (e.button === 2 || (e.pointerType === "touch" && pointers.size > 0)) {
    surgeNow();
    e.preventDefault();
    return;
  }
  const nowMs = performance.now();
  if (started && e.pointerType === "touch" && nowMs - lastTapAt < 280) {
    surgeNow();
    lastTapAt = 0;
  } else lastTapAt = nowMs;
  swipe.set(e.pointerId, { y: e.clientY, t: nowMs });
  started = true;
  pointers.add(e.pointerId);
  canvas.setPointerCapture?.(e.pointerId);
  e.preventDefault();
});
// One-thumb Surge: flick upward, or tap twice quickly.
canvas.addEventListener("pointermove", (e) => {
  const s = swipe.get(e.pointerId);
  if (!s || paused) return;
  if (s.y - e.clientY > 70 && performance.now() - s.t < 450) {
    swipe.delete(e.pointerId);
    surgeNow();
  }
});
const release = (e: PointerEvent) => {
  if (e.pointerType === "mouse" && e.button === 2) return;
  pointers.delete(e.pointerId);
  swipe.delete(e.pointerId);
  // iOS only lets sound start from a finger lifting, not from one going down.
  if (e.pointerType === "touch") wake();
};
window.addEventListener("pointerup", release);
window.addEventListener("pointercancel", release);
window.addEventListener("blur", () => {
  pointers.clear();
  keys.clear();
});
canvas.addEventListener("contextmenu", (e) => e.preventDefault());
// Two fingers must never pinch-zoom the page: iOS ignores user-scalable, so stop the gesture itself.
document.addEventListener("gesturestart", (e) => e.preventDefault());
document.addEventListener("gesturechange", (e) => e.preventDefault());
canvas.addEventListener("touchmove", (e) => e.preventDefault(), { passive: false });

const KONAMI = ["ArrowUp", "ArrowUp", "ArrowDown", "ArrowDown", "ArrowLeft", "ArrowRight", "ArrowLeft", "ArrowRight", "KeyB", "KeyA"];
let konamiAt = 0;

window.addEventListener("keydown", (e) => {
  const el = e.target as HTMLElement;
  if (el.closest("input, textarea")) return;
  // Up up down down left right left right B A, on the title: a small gift and a secret.
  if (!started && !e.repeat) {
    konamiAt = e.code === KONAMI[konamiAt] ? konamiAt + 1 : e.code === KONAMI[0] ? 1 : 0;
    if (konamiAt === KONAMI.length) {
      konamiAt = 0;
      if (!save.achievements.includes("konami")) {
        save.bank += 30;
        award("konami");
        toast("Old habits · +30 gems");
      } else toast("You already know.");
    }
  }
  // Game over: Space or Enter rides again straight away.
  if (over && !scrim.hidden && (e.code === "Space" || e.code === "Enter")) {
    e.preventDefault();
    if (!e.repeat && performance.now() - endShownAt > 500) {
      rideAgain();
      started = true;
      keys.add(e.code);
    }
    return;
  }
  if (HOLD_KEYS.has(e.code) && !paused) {
    if (el.closest("button") && (e.code === "Space" || e.code === "Enter")) return;
    wake();
    started = true;
    keys.add(e.code);
    e.preventDefault();
    return;
  }
  if (e.repeat) return;
  if (e.code === "Escape" || e.code === "KeyP") {
    e.preventDefault();
    if (over) return;
    if (paused) resume();
    else openPause();
  } else if (SURGE_KEYS.has(e.code)) {
    e.preventDefault();
    surgeNow();
  } else if (e.code === "KeyC") void saveClip();
  else if (e.code === "KeyM") toggleSound();
  else if (e.code === "KeyG" && !e.ctrlKey && !e.metaKey && !e.altKey) {
    save.view = VIEW_LIST[(VIEW_LIST.indexOf(save.view as (typeof VIEW_LIST)[number]) + 1) % VIEW_LIST.length];
    applyLooks();
    persist();
    toast(`Camera: ${cap(save.view)}`);
  }
  else if (e.code === "KeyH" && !e.repeat) openHowTo();
  else if (e.code === "KeyV" && !e.repeat && !e.ctrlKey && !e.metaKey && !e.altKey && voyageKnown()) openVoyage();
  else if (e.code === "KeyR") document.body.classList.toggle("clean");
});
window.addEventListener("keyup", (e) => keys.delete(e.code));

document.addEventListener("visibilitychange", () => {
  if (document.hidden) {
    if (!paused && !over) openPause();
    score.suspend();
    persist();
  }
});
window.addEventListener("pagehide", persist);

// ---------------------------------------------------------------- panels

let toastTimer = 0;
function toast(text: string): void {
  toastEl.textContent = text;
  toastEl.classList.add("on");
  window.clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => toastEl.classList.remove("on"), 2600);
}

function openPanel(html: string): void {
  paused = true;
  pointers.clear();
  keys.clear();
  panel.innerHTML = html;
  scrim.hidden = false;
  panel.querySelector<HTMLElement>("[data-autofocus], button, textarea, input")?.focus({ preventScroll: true });
}

function resume(): void {
  scrim.hidden = true;
  paused = false;
  score.resume();
}

const fmt = (n: number) => Math.floor(n).toLocaleString("en");
const SONG = "▁▂▃▄▅▆▇█";
const endsStrip = (): string => {
  const m = Math.max(1, ...save.ends);
  return save.ends.map((n) => SONG[Math.min(7, Math.ceil((n / m) * 7))]).join("");
};
const songStrip = () => score.song.map((d) => SONG[Math.min(7, Math.floor((d / 15) * 8))]).join("") || "▁";
const modeName = () => (mode === "daily" ? `Today's ride · ${today}` : mode === "zen" ? `Zen · ride ${seedLabel}` : `Journey · ride ${seedLabel}`);

function baseUrl(): string {
  const u = new URL(location.href);
  u.hash = "";
  return u.toString();
}

/** This run as a ghost code, or null if it cannot be replayed (first-run tips, or nothing recorded). */
function ghostCode(): string | null {
  if (!recValid || rec.length === 0) return null;
  let end = endFrame >= 0 ? endFrame : spirit.frames;
  if (rec.full) end = Math.min(end, rec.lastFrame + 120);
  return encode({ temper: runTemper, seed: runSeed, hazards: mode !== "zen", board: runBoard, magnet: runUp.magnet, core: runUp.core, boost: runUp.boost, score: Math.floor(run.score), end, frames: rec.frames, kinds: rec.kinds });
}

/** After a ride on a fixed wave, keep it if it is your best there; the next ride on that wave races it. */
function keepBest(): void {
  if (trial || mode === "zen") return;
  const c = ghostCode();
  const g = c ? decode(c) : null;
  if (g && g.score > 0) bestSave(localStorage, g);
}

/** The link includes the ghost, so whoever opens it races this run. */
function shareUrl(): string {
  const g = ghostCode();
  const u = new URL(baseUrl());
  if (save.lens !== "surprise") u.searchParams.set("l", save.lens);
  u.searchParams.set("k", save.skin + "." + save.scarf);
  if (g) u.hash = "g=" + g;
  return u.toString();
}

/** The day streak: any ride, once a day. Counted when a run ends. */
let streak = loadStreak();
let streakNote = "";
function streakLine(): string {
  if (streak.days < 1) return "";
  return `${streak.days} day${streak.days === 1 ? "" : "s"} in a row${streak.freezes ? ` · ${streak.freezes} freeze${streak.freezes === 1 ? "" : "s"}` : ""}`;
}
function countToday(): void {
  const before = streak;
  streak = advanceStreak(streak, today);
  if (streak !== before) {
    saveStreak(streak);
    streakNote = streak.days > before.days && streak.days % 3 === 0 && streak.freezes > before.freezes ? "Streak Freeze earned." : "";
  }
}
/** Did this ride beat the ghost it raced from a link? */
const beatLink = (): boolean => !!linkGhost && !ownBest && replay !== null && run.score > linkGhost.score;
/** A link that carries this ride's ghost back to the friend, with their score to beat. */
async function revenge(): Promise<void> {
  const text = `Wind-Weaver · beat ${fmt(linkGhost?.score ?? 0)}? I got ${fmt(run.score)}.\n${shareUrl()}`;
  if (navigator.share && matchMedia("(pointer: coarse)").matches) {
    try {
      await navigator.share({ text });
      return;
    } catch {
      /* cancelled: copy instead */
    }
  }
  toast((await copy(text)) ? "Revenge link copied." : "Couldn't copy on this browser.");
}

/** A spoiler-free daily card: realms reached, beacons held, close calls, top speed. */
const REALM_ICON = ["\u{1F30A}", "\u{1F3DC}\uFE0F", "\u{1F327}\uFE0F", "\u{1F9CA}", "\u{1F573}\uFE0F"];
function dailyCard(): string {
  const reached = new Set<number>();
  for (let x = 0; x <= spirit.x; x += 1600) reached.add(realmAt(x).a);
  const row = REALM_ICON.map((e, i) => (reached.has(i) ? e : "\u2B1B")).join("");
  const lamps = "\u{1F3EE}".repeat(Math.min(8, beaconLit + 1));
  return `${row}\n${lamps ? lamps + " " : ""}\u{1F525} ${grazeTotal} close \u00B7 \u26A1 ${Math.round(topSpeed / 10)} top \u00B7 ${Math.round(spirit.frames / 60)}s`;
}

function shareText(): string {
  const canto = mode === "zen" || quiet() || cantoNow < 0 ? "" : `\nCanto ${ROMAN[cantoBest]} · ${CANTOS[cantoBest].title}${runRelics ? ` · ${runRelics} relic${runRelics > 1 ? "s" : ""} this run` : ""}`;
  return `Wind-Weaver · ${modeName()}\n${fmt(run.score)} flow · streak ×${spirit.bestCombo} · ${(spirit.distance / 10000).toFixed(2)} km · ${TIERS[peakTier]}${streak.days > 1 ? ` · day ${streak.days}` : ""}${canto}\n${mode === "daily" ? dailyCard() + "\n" : ""}${songStrip()}\n${shareUrl()}`;
}
async function copy(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    const t = document.createElement("textarea");
    t.value = text;
    t.style.position = "fixed";
    t.style.opacity = "0";
    document.body.appendChild(t);
    t.select();
    let ok = false;
    try {
      ok = document.execCommand("copy");
    } catch {
      ok = false;
    }
    t.remove();
    return ok;
  }
}

async function share(): Promise<void> {
  const text = shareText();
  if (navigator.share && matchMedia("(pointer: coarse)").matches) {
    try {
      await navigator.share({ text });
      return;
    } catch {
      /* cancelled: copy instead */
    }
  }
  toast((await copy(text)) ? "Copied. Paste it anywhere." : "Couldn't copy on this browser.");
}

/** The post-run picture: 1080 by 1920, the last frame cropped to portrait around the spirit, for a story or a chat. */
function postcard(): void {
  const W = 1080;
  const H = 1920;
  const c = document.createElement("canvas");
  c.width = W;
  c.height = H;
  const x = c.getContext("2d")!;
  // Cover-crop the game frame to 9:16, following the spirit sideways when the frame is wider than that.
  let srcW = Math.min(canvas.width, Math.round((canvas.height * 9) / 16));
  let srcH = Math.round((srcW * 16) / 9);
  if (srcH > canvas.height) {
    srcH = canvas.height;
    srcW = Math.round((srcH * 9) / 16);
  }
  const dpr = canvas.width / Math.max(1, window.innerWidth);
  const x0 = Math.max(0, Math.min(canvas.width - srcW, renderer.sx(spirit.x) * dpr - srcW * 0.42));
  const y0 = Math.max(0, Math.round((canvas.height - srcH) / 2));
  x.drawImage(canvas, x0, y0, srcW, srcH, 0, 0, W, H);
  const g = x.createLinearGradient(0, H * 0.7, 0, H);
  g.addColorStop(0, "rgba(0,0,0,0)");
  g.addColorStop(1, "rgba(0,0,0,0.7)");
  x.fillStyle = g;
  x.fillRect(0, H * 0.7, W, H * 0.3);
  x.fillStyle = "#fff";
  x.textAlign = "left";
  x.font = "500 40px ui-serif, Georgia, serif";
  x.fillText(mode === "zen" || quiet() || cantoNow < 0 ? "WIND-WEAVER" : `WIND-WEAVER  ·  CANTO ${ROMAN[cantoBest]}  ·  ${CANTOS[cantoBest].title.toUpperCase()}`, 64, H - 230);
  x.font = "700 104px ui-rounded, system-ui, sans-serif";
  x.fillText(`${fmt(run.score)} flow`, 64, H - 110);
  x.font = "500 30px ui-rounded, system-ui, sans-serif";
  x.globalAlpha = 0.8;
  x.fillText(`${songStrip()}   ${baseUrl().replace(/^https?:\/\//, "")}`, 64, H - 52);
  c.toBlob((b) => {
    if (!b) return;
    const a = document.createElement("a");
    a.href = URL.createObjectURL(b);
    a.download = `wind-weaver-${mode === "daily" ? today : seedLabel}.png`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  }, "image/png");
}

const stat = (label: string, value: string) => `<div class="stat"><span>${label}</span><b>${value}</b></div>`;

function runStats(): string {
  return `<div class="stats">${stat("Best streak", "×" + spirit.bestCombo)}${stat("Perfect dives", String(spirit.perfects))}${stat("Rings", String(spirit.ringsTaken))}${stat("Distance", (spirit.distance / 10000).toFixed(2) + " km")}${stat("Highest", fmt(spirit.maxAlt))}${stat("Best tier", TIERS[peakTier])}</div>`;
}

function modeButton(): string {
  return mode === "zen" ? `<button data-act="journey">Journey mode</button>` : `<button data-act="zen">Zen mode</button>`;
}

function openPause(): void {
  openPanel(`
    <h2 id="panel-title">${modeName()}</h2>
    <div class="final"><b>${fmt(run.score)}</b><span>flow · best ${fmt(Math.max(bestFlow(), run.score))}</span></div>
    ${runStats()}
    <p class="song" aria-label="Your run as notes">${songStrip()}</p>
    <div class="row">
      <button class="primary" data-act="resume" data-autofocus>Keep surfing</button>
      <button data-act="again">Restart</button>
      ${modeButton()}
    </div>
    <div class="row">
      <button data-act="settings">Settings</button>
    </div>
    <p class="small">${mode === "zen" ? "Zen: no light to keep, the road goes on forever." : "Perfect dives and rings refill your light. Keep it burning."}</p>
  `);
}

function openAuras(): void {
  const cards = AURAS.filter((a) => a !== SECRET_AURA || save.unlocked.includes(a)).map((a) => {
    const info = AURA_INFO[a];
    const have = save.unlocked.includes(a);
    const on = save.aura === a;
    return `<button class="aura ${on ? "on" : ""}" data-aura="${a}" ${have ? "" : "disabled"} aria-pressed="${on}">
      <i class="swatch sw-${a}" aria-hidden="true"></i><b>${info.name}</b><span>${have ? (on ? "Wearing" : "Wear") : `${info.need} · ${info.progress(save.stats)}`}</span>
    </button>`;
  }).join("");
  const shown = ACHIEVEMENTS.filter((a) => !a.secret || save.achievements.includes(a.id));
  const done = shown.filter((a) => save.achievements.includes(a.id)).length;
  const ach = shown.map((a) => {
    const got = save.achievements.includes(a.id);
    return `<li class="${got ? "got" : ""}"><b>${got ? "✦" : "·"} ${a.name}</b><span>${a.need}</span></li>`;
  }).join("");
  openPanel(`
    <h2 id="panel-title">Auras</h2>
    <div class="auras">${cards}</div>
    <h3>Milestones · ${done}/${shown.length}</h3>
    <ul class="ach">${ach}</ul>
    <div class="row"><button class="primary" data-act="back" data-autofocus>Back</button></div>
  `);
}

const gemsLine = () => `<p class="small">${fmt(save.bank)} gems. Gems come from below the surface, from goals and from ranking up.</p>`;

function openGoals(): void {
  const items = save.quests
    .map((q) => {
      const cur = Math.min(q.target, counters[q.id]);
      return `<li class="${q.done ? "got" : ""}"><b>${q.done ? "✦" : "·"} ${questText(q)}</b><span>${q.done ? "Done" : `this run ${cur}/${q.target}`}</span></li>`;
    })
    .join("");
  openPanel(`
    <h2 id="panel-title">Goals · rank ${save.rank + 1}</h2>
    <ul class="ach goals">${items}</ul>
    <p class="small">Each goal pays ${GEMS_PER_GOAL} gems. All three: rank up, ${GEMS_PER_RANK} gems and a harder set.</p>
    ${gemsLine()}
    <div class="row"><button data-act="workshop">Workshop</button><button class="primary" data-act="back" data-autofocus>Back</button></div>
  `);
}

function gearCard(kind: "board" | "scarf" | "skin", id: string, name: string, note: string, price: number): string {
  const owned = save.owned.includes(id);
  const worn = (kind === "board" ? save.board : kind === "skin" ? save.skin : save.scarf) === id;
  const status = worn ? "Wearing" : owned ? "Wear" : `${price} gems`;
  const can = owned || save.bank >= price;
  return `<button class="aura ${worn ? "on" : ""}" data-gear="${kind}:${id}" aria-pressed="${worn}" ${can ? "" : "data-poor"}><i class="swatch sw-${kind}" aria-hidden="true"></i><b>${name}</b><span>${note} · ${status}</span></button>`;
}

function upgradeCard(u: (typeof UPGRADES)[number]): string {
  const lv = save.up[u.id];
  const maxed = lv >= MAX_LEVEL;
  const price = maxed ? 0 : u.price[lv];
  const pips = "●".repeat(lv) + "○".repeat(MAX_LEVEL - lv);
  const status = maxed ? "Maxed" : `Lv ${lv + 1} · ${price} gems`;
  return `<button class="aura ${maxed ? "on" : ""}" data-up="${u.id}" ${maxed || save.bank >= price ? "" : "data-poor"}><i class="swatch sw-board" aria-hidden="true"></i><b>${u.name} <span class="pips">${pips}</span></b><span>${u.note} · ${status}</span></button>`;
}

function openWorkshop(): void {
  openPanel(`
    <h2 id="panel-title">Workshop</h2>
    ${gemsLine()}
    <h3>Upgrades</h3>
    <div class="auras">${UPGRADES.map(upgradeCard).join("")}</div>
    <h3>Boards</h3>
    <div class="auras">${BOARDS.map((b) => gearCard("board", b.id, b.name, b.note, b.price)).join("")}</div>
    <h3>Riders</h3>
    <div class="auras">${SKINS.map((s) => gearCard("skin", s.id, s.name, s.note, s.price)).join("")}</div>
    <h3>Scarves</h3>
    <div class="auras">${SCARVES.map((s) => gearCard("scarf", s.id, s.name, s.note, s.price)).join("")}</div>
    <p class="small">A new board is used from the next ride.</p>
    <div class="row"><button data-act="goals">Goals</button><button class="primary" data-act="back" data-autofocus>Back</button></div>
  `);
}

function openHowTo(): void {
  track("tutorial_open", { runs: save.stats.runs });
  openPanel(howToHtml(coarse));
}

function openSettings(): void {
  openPanel(`
    <h2 id="panel-title">Settings</h2>
    <h3>Sound</h3>
    <div class="row"><button data-act="sound" aria-pressed="${!save.muted}">Sound ${save.muted ? "off" : "on"}</button></div>
    <label class="slider">Music <input type="range" id="vol-music" min="0" max="100" value="${Math.round(save.musicVolume * 100)}"></label>
    <label class="slider">Notes and effects <input type="range" id="vol-notes" min="0" max="100" value="${Math.round(save.notesVolume * 100)}"></label>
    <h3>Visuals</h3>
    <div class="row">
      <button data-act="motion" aria-pressed="${save.reducedMotion}">Calm motion ${save.reducedMotion ? "on" : "off"}</button>
      ${statsConfigured() ? `<button data-act="stats" aria-pressed="${save.playStats}">Play stats ${save.playStats ? "on" : "off"}</button>` : ""}
      <button data-act="haptics" aria-pressed="${save.haptics}">Haptics ${save.haptics ? "on" : "off"}</button>
      <button data-act="clear" aria-pressed="${save.clear}">Clear shapes ${save.clear ? "on" : "off"}</button>
      <button data-act="dread" aria-pressed="${save.dread}">The Hunter ${save.dread ? "on" : "off"}</button>
      <button data-act="flashes" aria-pressed="${save.flashes}">Flashes ${save.flashes ? "on" : "off"}</button>
      <button data-act="particles" aria-pressed="${save.lightParticles}">Particles ${save.lightParticles ? "light" : "full"}</button>
      <button data-act="sky">Sky: ${save.sky < 0 ? "changing" : STYLES[save.sky]}</button>
      <button data-act="lens">Lens: ${LENS_NAMES[save.lens] ?? cap(save.lens)}</button>
      <button data-act="view">Camera: ${cap(save.view)}</button>
      <button data-act="story" aria-pressed="${save.story.on}">Story ${save.story.on ? "on" : "off"}</button>
      <button data-act="storyreset">Tell the story again</button>
      <button data-act="tips">Show tips again</button>
    </div>
    <h3>Where your runs end</h3>
    <p class="song" aria-label="Runs ended per 250 m">${endsStrip()}</p>
    <p class="small">Each bar is 250 m, left to right. Stays on this device.</p>
    <label class="slider">Screen shake <input type="range" id="shake" min="0" max="100" value="${Math.round(save.shake * 100)}"></label>
    <h3>Progress</h3>
    <label class="field">Save code<textarea id="code" rows="3" spellcheck="false" placeholder="Paste a save code here to load it"></textarea></label>
    <div class="row">
      <button data-act="export">Copy my save code</button>
      <button data-act="import">Load pasted code</button>
    </div>
    <p class="small">Hold Space or touch to dive · Right Arrow, Shift, right-click or a second finger to surge · P pause · M sound · R hide the interface for clean recordings</p>
    <div class="row"><button class="primary" data-act="back" data-autofocus>Back</button></div>
  `);
  const music = panel.querySelector<HTMLInputElement>("#vol-music")!;
  const notes = panel.querySelector<HTMLInputElement>("#vol-notes")!;
  const apply = () => {
    save.musicVolume = Number(music.value) / 100;
    save.notesVolume = Number(notes.value) / 100;
    wake();
    persist();
  };
  const shake = panel.querySelector<HTMLInputElement>("#shake")!;
  shake.addEventListener("input", () => {
    save.shake = Number(shake.value) / 100;
    persist();
  });
  shake.addEventListener("change", () => renderer.kick(0.5));
  music.addEventListener("input", apply);
  notes.addEventListener("input", apply);
  notes.addEventListener("change", () => score.note(9, 1, 0.6));
}

/** Saves the run's flow and distance if they beat the records; true if a previous best fell. */
function recordBest(): boolean {
  if (trial) return false;
  let isNew = false;
  if (mode === "zen") {
    if (run.score > save.bestZen) {
      isNew = save.bestZen > 0;
      save.bestZen = run.score;
    }
  } else if (mode === "daily") {
    const prev = save.daily?.day === today ? save.daily.best : 0;
    if (run.score > prev) {
      isNew = prev > 0;
      save.daily = { day: today, best: run.score };
    }
  } else {
    if (run.score > save.bestEndless) {
      isNew = save.bestEndless > 0;
      save.bestEndless = run.score;
    }
    if (spirit.distance > save.bestDistance) save.bestDistance = spirit.distance;
  }
  persist();
  return isNew;
}

function openGameOver(): void {
  if (trial) {
    openTrialEnd();
    return;
  }
  const prevBest = bestFlow();
  const isNew = recordBest();
  countToday();
  endShownAt = performance.now();
  openPanel(`
    <h2 id="panel-title">${mode === "daily" ? `Today's ride · ${today}` : "Your light faded"}</h2>
    <p class="cause">${run.cause}</p>
    ${streakLine() ? `<p class="cause">${streakLine()}${streakNote ? ` · ${streakNote}` : ""}</p>` : ""}
    ${nightsLine()}
    ${temperLine()}
    ${voyageLine()}
    <div class="final"><b>${fmt(run.score)}</b><span>flow${isNew ? ` · <strong class="new">new best</strong>` : ` · best ${fmt(Math.max(prevBest, run.score))}`}</span></div>
    ${runStats()}
    <p class="song" aria-label="Your run as notes">${songStrip()}</p>
    <div class="row">
      <button class="primary big" data-act="again" data-autofocus>Ride again <kbd>Space</kbd></button>
      ${beatLink() ? `<button class="primary" data-act="revenge">Send revenge link</button>` : ""}
      <button data-act="share">Copy result</button>
      ${!usedWind && mode !== "zen" && rewardedAvailable() ? `<button data-act="windad">Watch to continue · free</button>` : ""}
      ${!usedWind && mode !== "zen" ? `<button data-act="wind" ${save.bank >= WIND_COST ? "" : "data-poor"}>Second Wind · ${WIND_COST} gems</button>` : ""}
      <button data-act="settings">Settings</button>
    </div>
  `);
}

/** Pays gems to continue a run whose light faded, once per run. The run can no longer be shared as a ghost. */
function secondWind(viaAd = false): void {
  if (usedWind || !over || mode === "zen") return;
  if (!viaAd) {
    if (save.bank < WIND_COST) {
      toast(`${WIND_COST - save.bank} more gems needed`);
      return;
    }
    save.bank -= WIND_COST;
  }
  usedWind = true;
  track("second_wind", { how: viaAd ? "video" : "gems" });
  persist();
  run.ended = false;
  run.cause = "";
  run.light = 0.55;
  run.roughRecent = 0;
  run.slowRecent = 0;
  over = false;
  ending = -1;
  endFrame = -1;
  recValid = false;
  idle = 0;
  spirit.speed = Math.max(spirit.speed, 600);
  // The Hunter loses the trail, so the run does not end again on the first frame.
  hunter.active = false;
  hunter.gap = GAP_MAX;
  hunter.hidden = 0;
  hunter.nextAt = spirit.x + REST;
  lastHuntState = "away";
  renderer.fx.burst(spirit.x, spirit.y, 40, 520, [255, 226, 140], 0, 1);
  renderer.callout("second wind", "clean", spirit.x, spirit.y + 60, true);
  resume();
}

function rideAgain(): void {
  if (mode === "zen" || mode === "journey") recordBest();
  if (mode === "journey" && !trial && !cleanSeed(params.get("seed"))) seedLabel = Math.random().toString(36).slice(2, 8);
  newRun();
  resume();
}

function switchMode(m: Mode): void {
  if (!over) recordBest();
  trial = null;
  trialIdx = -1;
  mode = m;
  if (m !== "daily") seedLabel = Math.random().toString(36).slice(2, 8);
  newRun();
  resume();
  toast(m === "zen" ? "Zen: endless, no light to keep" : m === "daily" ? "Today's ride: the same for everyone" : "Journey: keep your light burning");
}

panel.addEventListener("click", async (e) => {
  const t = (e.target as HTMLElement).closest("button");
  if (!t) return;
  const upId = t.dataset.up as keyof typeof save.up | undefined;
  if (upId) {
    const u = UPGRADES.find((x) => x.id === upId);
    const lv = u ? save.up[upId] : MAX_LEVEL;
    if (u && lv < MAX_LEVEL) {
      const price = u.price[lv];
      if (save.bank < price) toast(`${price - save.bank} more gems needed`);
      else {
        save.bank -= price;
        save.up[upId] = lv + 1;
        persist();
        toast(`${u.name} Lv ${lv + 1}`);
        track("upgrade", { id: u.id, level: lv + 1 });
      }
    }
    openWorkshop();
    return;
  }
  const gear = t.dataset.gear;
  if (gear) {
    const [kind, id] = gear.split(":");
    const item = kind === "board" ? BOARDS.find((b) => b.id === id) : kind === "skin" ? SKINS.find((s) => s.id === id) : SCARVES.find((s) => s.id === id);
    if (item) {
      if (!save.owned.includes(id)) {
        if (save.bank < item.price) {
          toast(`${item.price - save.bank} more gems needed`);
          return;
        }
        save.bank -= item.price;
        save.owned.push(id);
      }
      if (kind === "board") save.board = id;
      else if (kind === "skin") save.skin = id;
      else save.scarf = id;
      applyGear();
      persist();
    }
    openWorkshop();
    return;
  }
  const aura = t.dataset.aura as Aura | undefined;
  if (aura && save.unlocked.includes(aura)) {
    save.aura = aura;
    persist();
    openAuras();
    return;
  }
  switch (t.dataset.act) {
    case "resume":
      resume();
      break;
    case "again":
      rideAgain();
      break;
    case "wind":
      secondWind();
      break;
    case "windad":
      void rewarded().then((ok) => {
        if (ok) secondWind(true);
        else toast("No video right now");
      });
      break;
    case "zen":
      switchMode("zen");
      break;
    case "journey":
      switchMode("journey");
      break;
    case "daily":
      switchMode("daily");
      break;
    case "share":
      await share();
      break;
    case "revenge":
      await revenge();
      break;
    case "postcard":
      postcard();
      break;
    case "auras":
      openAuras();
      break;
    case "settings":
      openSettings();
      break;
    case "goals":
      openGoals();
      break;
    case "voyage":
      openVoyage();
      break;
    case "trials":
      openTrials();
      break;
    case "trial":
      startTrial(Number(t.dataset.i));
      break;
    case "nexttrial":
      startTrial(nextTrial(trialIdx));
      break;
    case "workshop":
      openWorkshop();
      break;
    case "clips":
      save.clips = !save.clips;
      persist();
      syncClips();
      openSettings();
      break;
    case "back":
      if (titleOn && !started) resume();
      else if (over) openGameOver();
      else openPause();
      break;
    case "sound":
      toggleSound();
      openSettings();
      break;
    case "motion":
      save.reducedMotion = !save.reducedMotion;
      persist();
      openSettings();
      break;
    case "lens":
      save.lens = LENSES[(LENSES.indexOf(save.lens as (typeof LENSES)[number]) + 1) % LENSES.length];
      applyLooks();
      persist();
      openSettings();
      break;
    case "story":
      save.story.on = !save.story.on;
      if (!save.story.on) storyReset();
      persist();
      openSettings();
      break;
    case "storyreset":
      save.story.seen = [];
      persist();
      toast("The story begins again.");
      break;
    case "view":
      save.view = VIEW_LIST[(VIEW_LIST.indexOf(save.view as (typeof VIEW_LIST)[number]) + 1) % VIEW_LIST.length];
      applyLooks();
      persist();
      openSettings();
      break;
    case "sky":
      save.sky = save.sky >= STYLE_COUNT - 1 ? -1 : save.sky + 1;
      persist();
      openSettings();
      break;
    case "stats":
      save.playStats = !save.playStats;
      setStats(save.playStats);
      persist();
      openSettings();
      break;
    case "dread":
      save.dread = !save.dread;
      persist();
      openSettings();
      break;
    case "clear":
      save.clear = !save.clear;
      persist();
      openSettings();
      break;
    case "haptics":
      save.haptics = !save.haptics;
      persist();
      buzz(12);
      openSettings();
      break;
    case "flashes":
      save.flashes = !save.flashes;
      persist();
      openSettings();
      break;
    case "particles":
      save.lightParticles = !save.lightParticles;
      renderer.fx.density = particleDensity();
      persist();
      openSettings();
      break;
    case "tips":
      recValid = false;
      save.tutorialDone = false;
      tip = 0;
      tipHold = 0;
      persist();
      toast("Tips will show again.");
      break;
    case "export":
      toast((await copy(exportCode(save))) ? "Save code copied." : "Couldn't copy on this browser.");
      break;
    case "import": {
      const code = (panel.querySelector("#code") as HTMLTextAreaElement | null)?.value ?? "";
      const data = importCode(code);
      if (!data) {
        toast("That code isn't a valid Wind-Weaver save.");
        break;
      }
      save = data;
      persist();
      applyMute();
      score.setVolumes(save.musicVolume, save.notesVolume);
      renderer.fx.density = particleDensity();
      syncSoundIcon();
      applyGear();
      syncClips();
      toast("Save loaded.");
      openSettings();
      break;
    }
  }
});

scrim.addEventListener("keydown", (e) => {
  if (e.key !== "Tab") return;
  const f = [...panel.querySelectorAll<HTMLElement>("button:not(:disabled), textarea, input")];
  if (!f.length) return;
  const first = f[0];
  const last = f[f.length - 1];
  if (e.shiftKey && document.activeElement === first) {
    e.preventDefault();
    last.focus();
  } else if (!e.shiftKey && document.activeElement === last) {
    e.preventDefault();
    first.focus();
  }
});

function syncSoundIcon(): void {
  const b = $("b-sound");
  b.innerHTML = icon(save.muted ? ICON.mute : ICON.sound);
  b.setAttribute("aria-pressed", String(!save.muted));
}

function toggleSound(): void {
  wake();
  save.muted = !save.muted;
  applyMute();
  syncSoundIcon();
  persist();
}

$("b-sound").addEventListener("click", toggleSound);
clipBtn.addEventListener("click", () => void saveClip());
const pills = $("pills");
/** The mode pills on the title: the current mode is lit. */
function syncPills(): void {
  const chest = document.getElementById("chestpill");
  if (chest) chest.hidden = save.chest === today;
  const vp = document.getElementById("voyagepill");
  if (vp) vp.hidden = !voyageKnown();
  for (const b of pills.querySelectorAll<HTMLButtonElement>("button[data-pill]")) b.classList.toggle("on", b.dataset.pill === mode);
}
pills.addEventListener("click", (e) => {
  const b = (e.target as HTMLElement).closest("button");
  const p = b?.dataset.pill;
  if (!p) return;
  // A tap on the title is the first gesture the browser will take: let the music begin under the name.
  if (titleOn && !started) wake();
  if (p === "chest") {
    if (save.chest !== today) {
      const gems = 10 + (hashString("chest:" + today) % 16);
      save.bank += gems;
      save.chest = today;
      persist();
      toast(`Daily chest · +${gems} gems`);
      track("chest", { gems });
      syncPills();
    }
    return;
  }
  if (p === "more") {
    pills.classList.toggle("open");
    // Let go of the button so Space starts the ride instead of pressing it again.
    b?.blur();
    return;
  }
  if (p === "voyage") openVoyage();
  else if (p === "trials") openTrials();
  else if (p === "goals") openGoals();
  else if (p === "auras") openAuras();
  else if (p === "help") openHowTo();
  else if (p === "workshop") openWorkshop();
  else if (p === "journey" || p === "zen" || p === "daily") {
    switchMode(p);
    syncPills();
  }
});
// On a touch screen the Surge is also a button, so one thumb is enough.
surgeBtn.addEventListener("pointerdown", (e) => {
  e.preventDefault();
  e.stopPropagation();
  if (pointers.size > 0) surgeNow();
  else {
    // No finger is diving yet: this press is a dive, like a press anywhere else.
    wake();
    started = true;
    pointers.add(e.pointerId);
  }
});
$("b-aura").addEventListener("click", () => openAuras());
$("b-help").addEventListener("click", () => openHowTo());
$("b-pause").addEventListener("click", () => (over ? openGameOver() : openPause()));
$("b-daily").addEventListener("click", () => {
  wake();
  switchMode("daily");
});
syncSoundIcon();

// ---------------------------------------------------------------- simulation

function unlockAuras(): void {
  for (const a of AURAS) {
    if (save.unlocked.includes(a) || !AURA_INFO[a].done(save.stats)) continue;
    save.unlocked.push(a);
    persist();
    toast(`New aura: ${AURA_INFO[a].name}`);
    score.milestone();
  }
}

/** Gives an achievement that no per-second test covers (one-off moments). */
function award(id: string): void {
  if (save.achievements.includes(id)) return;
  save.achievements.push(id);
  persist();
  toast(`✦ ${ACHIEVEMENTS.find((a) => a.id === id)?.name ?? id}`);
  score.milestone();
}

function checkAchievements(): void {
  const c: Ctx = { run, s: spirit, clock };
  for (const a of ACHIEVEMENTS) {
    if (save.achievements.includes(a.id) || !a.test(c)) continue;
    save.achievements.push(a.id);
    persist();
    toast(`✦ ${a.name}`);
    score.milestone();
  }
}

function revealObservatory(): void {
  obsSeen = true;
  obsX = spirit.x + 1500;
  obsY = spirit.y + 250;
  score.motif(0, true);
  renderer.showBanner("Starlight Observatory");
  if (save.achievements.includes("observatory")) return;
  save.achievements.push("observatory");
  if (!save.unlocked.includes(SECRET_AURA)) save.unlocked.push(SECRET_AURA);
  persist();
  toast("✦ Starlight Observatory · new aura: Starlight");
}

const smooth = (t: number) => t * t * (3 - 2 * t);

/** Which sky comes in each cycle of the ride: drawn at random, never the same one twice running, so no ride repeats a pattern. */
let skySeq: number[] = [];
function skyAt(n: number): number {
  while (skySeq.length <= n) {
    let s = Math.floor(Math.random() * STYLE_COUNT);
    const prev = skySeq[skySeq.length - 1];
    if (s === prev) s = (s + 1 + Math.floor(Math.random() * (STYLE_COUNT - 1))) % STYLE_COUNT;
    skySeq.push(s);
  }
  return skySeq[n];
}

function updateWeights(): number {
  if (save.sky >= 0) {
    weights.fill(0);
    weights[save.sky] = 1;
    return save.sky;
  }
  const n = Math.floor(clock / CYCLE);
  const c = skyAt(n);
  const local = clock % CYCLE;
  weights.fill(0);
  if (local > CYCLE - BLEND) {
    const k = smooth((local - (CYCLE - BLEND)) / BLEND);
    weights[c] = 1 - k;
    weights[skyAt(n + 1)] = k;
    return k > 0.5 ? skyAt(n + 1) : c;
  }
  weights[c] = 1;
  return c;
}

/** A tall column of water for a hard landing or a plunge: heavier the harder the hit. */
function splashColumn(power: number, x: number, y: number): void {
  const n = 12 + Math.round(power * 16);
  for (let i = 0; i < n; i++) {
    renderer.fx.spawn(x + (Math.random() - 0.5) * 70, y, (Math.random() - 0.5) * 240, (480 + Math.random() * 720) * (0.35 + power), 0.95, 2.4, [225, 243, 255], 0);
  }
}

/** Pays out goals as they finish; all three means a rank, and a fresh set on the next ride. */
function goalsDone(): void {
  if (mode === "zen") return;
  const finished = check(save.quests, counters);
  if (!finished.length) return;
  for (const q of finished) {
    save.bank += GEMS_PER_GOAL;
    toast(`✦ ${questText(q)} · +${GEMS_PER_GOAL} gems`);
  }
  score.milestone();
  if (allDone(save.quests)) {
    save.rank++;
    save.bank += GEMS_PER_RANK;
    renderer.showBanner(`Rank ${save.rank + 1} · +${GEMS_PER_RANK} gems`);
    score.motif(0, true);
  }
  persist();
}

/** Tonight's ask, with how far this run has got. */
function nightHtml(): string {
  if (mode !== "journey" || quiet() || campaignDone(save.nights)) return "";
  const n = NIGHTS[save.nights.done];
  const km = spirit.distance / 10000;
  const got = n.goal === "km" ? `${Math.min(n.n, km).toFixed(1)}/${n.n} km` : n.goal === "boost" ? `${Math.min(n.n, nightRun.boosts)}/${n.n}` : n.goal === "hide" ? `${Math.min(n.n, nightRun.hid)}/${n.n}` : `${Math.min(n.n, nightRun.hid + nightRun.outran)}/${n.n}`;
  return `<li><span>☾ Night ${save.nights.done + 1} · ${n.ask}</span><i>${got}</i></li>`;
}

function goalHtml(): string {
  if (trial) return trialHtml();
  return nightHtml() + save.quests
    .map((q) => `<li class="${q.done ? "got" : ""}"><span>${q.done ? "✦" : "·"} ${questText(q)}</span><i>${q.done ? "" : Math.min(q.target, counters[q.id]) + "/" + q.target}</i></li>`)
    .join("");
}

function ghostText(): string {
  if (tideStart >= 0 && !tideDone) {
    const m = Math.max(0, Math.round((spirit.x - tideX(spirit.frames - tideStart, tideBase)) / 10));
    return `The storm is ${m} m behind`;
  }
  if (!replay) return "";
  if (replay.done) return `${ownBest ? "Best" : "Ghost"} faded at ${(replay.spirit.distance / 10000).toFixed(2)} km`;
  const m = Math.round((spirit.x - replay.spirit.x) / 10);
  return `${ownBest ? "Best" : "Ghost"} ${fmt(replay.ghost.score)} · you ${m >= 0 ? "+" : "−"}${Math.abs(m)} m`;
}

/** The set-piece at 3 km: a wall of water rises behind you. Outrun it or the light goes out. */
function tideStep(): void {
  if (mode === "zen" || !hazardsOn() || run.ended) return;
  if (tideStart < 0) {
    if (spirit.x >= TIDE_AT) {
      tideStart = spirit.frames;
      // Anchored to where you are, so a late start (tips just finished) still gives a full chase.
      tideBase = spirit.x;
      tideDone = false;
      renderer.showBanner("The storm wall");
      score.thud(1);
      renderer.kick(0.6);
    }
    return;
  }
  if (tideDone) return;
  const st = tideState(spirit.x, spirit.frames - tideStart, tideBase);
  if (st === "caught") {
    tideDone = true;
    run.light = 0;
    run.ended = true;
    run.cause = "The storm wall caught you. Dive to keep your speed.";
    rev.ended = true;
  } else if (st === "escaped") {
    tideDone = true;
    save.bank += 5;
    award("wave");
    sagaEvents.add("wave");
    renderer.showBanner("You outran the storm · +5 gems");
    score.motif(0, true);
    persist();
  }
}

function tick(dt: number): void {
  if (spirit.frames === 0) {
    // The spirit hovers and bobs while waiting; the run itself always launches from the same
    // height so a replay of it starts from the same state.
    spirit.y = spirit.py = terrain.height(spirit.x) + 220;
    spirit.vy = 0;
    // Dev only: ?vy=N launches upward at the first press; ?bless=1 starts blessed.
    if (import.meta.env.DEV && params.get("vy")) spirit.vy = Number(params.get("vy"));
    if (import.meta.env.DEV && params.get("bless")) spirit.bless = 8;
  }
  // Anything that changes the hazards mid-run makes the run impossible to replay exactly.
  if (tip !== -1) recValid = false;
  const before = spirit.x;
  const hold = holding();
  if (hold && !wasHolding) score.whoosh(currentSpeed(spirit) / 1600);
  wasHolding = hold;
  if (recValid) rec.hold(spirit.frames, hold);
  step(spirit, terrain, hold, ev, dt, hazardsOn());
  if (replay) replay.advance(spirit.frames);
  if (rival && rival.advance(spirit.frames, spirit.x)) overtook();
  const dx = spirit.x - before;
  run.idle = idle;
  updateRun(run, spirit, ev, dx, dt, rev);
  tideStep();
  sagaStep();
  huntStep(dt);
  boostStep(dt);
  beaconStep();
  if (ev.beastOn) {
    renderer.pulse(spirit.x, spirit.y, 1.2);
    score.creature(ev.beastOn.kind);
    whisper(`You ride ${BEAST_NAME[ev.beastOn.kind]}. Hold to stay on, let go to leap.`);
    buzz(40);
  }
  if (ev.beastOff) {
    renderer.pulse(spirit.x, spirit.y, 0.8);
    score.whoosh(0.6);
  }
  trialStep(dt);
  sightStep();
  clock += dt;
  renderer.pushTrail(spirit.x, spirit.y);
  save.stats.distance += dx;
  if (run.tier > peakTier) peakTier = run.tier;

  const zone = terrain.zone(spirit.x);
  if (zone !== lastZone) {
    if (lastZone !== -1) renderer.showBanner(`${ZONES[zone]} · ${INSTRUMENTS[zone]}`);
    lastZone = zone;
    renderer.setZone(zone);
  }
  const ground = terrain.height(spirit.x);
  const alt = spirit.y - ground;

  // Goals count what just happened; the water answers how hard you hit it.
  const sp = currentSpeed(spirit);
  if (ev.breach) {
    counters.breach++;
    dropletT = 1.5;
  }
  if (ev.railOn) {
    counters.rail++;
    score.railOn();
    renderer.kick(0.25);
    renderer.callout("SKY-RAIL", "lock", spirit.x, spirit.y + 60, false);
    clipMoment();
  }
  // Sparks fly off the board while it grinds.
  if (spirit.rail && spirit.frames % 2 === 0) renderer.fx.spawn(spirit.x, spirit.y - 4, -sp * 0.18 + Math.random() * 120, (Math.random() - 0.3) * 220, 0.5, 1.7, [255, 230, 150], 0);
  if (ev.railOff) {
    renderer.pulse(spirit.x, ground, 0.5);
    renderer.punchIn(0.05);
  }
  if (ev.shrine) {
    score.note(10 + spirit.chainN * 2, 1, 0.8);
    renderer.popup(spirit.chainN > 0 ? `Gate ${spirit.chainN}/3` : "Gate", spirit.x, spirit.y + 40);
  }
  if (ev.blessing) {
    counters.bless++;
    score.bless();
    renderer.showBanner("Spirit Blessing · traps turn to gems");
    renderer.fx.burst(spirit.x, spirit.y, 60, 520, [255, 226, 140], 0, 1.2);
    slowT = 1.4;
    clipMoment();
  }
  if (ev.whirlIn) {
    score.whirl();
    renderer.kick(0.2);
  }
  if (ev.whirlOut) {
    counters.whirl++;
    renderer.fx.burst(spirit.x, ground, 50, 640, [240, 212, 168], 0, 1);
    renderer.kick(0.5);
    renderer.punchIn(0.08);
    renderer.callout("CANNONBALL", "lock", spirit.x, spirit.y + 60, true);
    clipMoment();
  }
  if (ev.storm && !wasStorm) {
    counters.storm++;
    score.zap();
    renderer.kick(0.3);
  }
  if (ev.storm && spirit.frames % 20 === 0) score.zap();
  wasStorm = ev.storm;
  if (ev.rune) {
    score.rune();
    renderer.showBanner("Through the runes · +2,000");
    aberrate();
    renderer.kick(0.8);
    renderer.punchIn(0.1);
    renderer.fx.burst(ev.ringX, ev.ringY, 90, 700, [255, 214, 120], 0, 1.4);
    award("leviathan");
    sagaEvents.add("rune");
    clipMoment();
  }
  if (ev.plunge) {
    counters.plunge++;
    score.thud(0.55);
    splashColumn(0.55, spirit.x, ground);
  }
  if (ev.ring) {
    counters.ring += ev.ring;
    if (ev.thread) counters.thread++;
    if (spirit.surge > 0) counters.surgeRing += ev.ring;
    renderer.shardRing(ev.ringX, ev.ringY);
    renderer.shock(ev.ringX, ev.ringY);
  }
  if (ev.gem) {
    counters.gem += ev.gem;
    // Zen has no hazards, so it earns no gems and counts no goals.
    if (mode !== "zen") save.bank += ev.gem;
  }
  if (ev.landing === "perfect") {
    counters.perfect++;
    if (spirit.combo > counters.streak) counters.streak = spirit.combo;
  }
  if (ev.flips >= 2 && (ev.landing === "perfect" || ev.landing === "good")) counters.doubleFlip++;
  counters.km = Math.floor(spirit.distance / 10000);
  counters.tier = run.tier;
  // In time: land a clean dive on the beat of the music and the ride answers with a little extra light and score.
  if ((ev.landing === "perfect" || ev.landing === "good") && mode !== "zen" && score.beatOffset() < 0.085) {
    run.score += 40 + 25 * Math.min(8, spirit.combo);
    run.light = Math.min(1, run.light + 0.03);
    renderer.callout("in time", "clean", spirit.x, spirit.y + 70, true);
  }
  if (ev.landing) {
    const impact = Math.min(1, (Math.sin(ev.landMiss) * sp) / 900);
    if (ev.landing === "rough" || impact > 0.5) {
      // Slammed in flat: a deep thud, a tall column of water and a shake.
      pitchChain = 0;
      score.thud(0.35 + impact * 0.65);
      splashColumn(impact, spirit.x, ground);
      renderer.kick(0.2 + impact * 0.5);
    } else if (ev.landing === "perfect") {
      // Skimmed in along the slope: silk, and foam that stays on the crest.
      score.skim(sp);
      for (let k = 0; k < 4; k++) renderer.foam(spirit.x - k * 34, 30 + k * 6);
    }
  }
  if (spirit.grounded && sp > 500 && spirit.frames % 4 === 0) renderer.foam(spirit.x, 8 + sp / 130);
  if (spoutT > 0) {
    spoutT -= dt;
    const k = Math.max(0, spoutT / 0.55);
    for (let i = 0; i < 3; i++) renderer.fx.spawn(spoutX + (Math.random() - 0.5) * 46 * k, terrain.height(spoutX) + 4, (Math.random() - 0.5) * 90, 260 + Math.random() * 520 * k, 0.9, 1.6, [240, 212, 168], 0);
  }
  if (dropletT > 0) {
    dropletT -= dt;
    if (spirit.frames % 2 === 0) renderer.fx.spawn(spirit.x - 16, spirit.y + 8, -sp * 0.2 + Math.random() * 80, 40 + Math.random() * 110, 0.7, 1.5, [240, 212, 168], 0);
  }
  if (boardFx && spirit.frames % 2 === 0) {
    if (boardFx === "ember") renderer.fx.spawn(spirit.x - 8, spirit.y, -sp * 0.12 + Math.random() * 40, 40 + Math.random() * 100, 1, 1.8, [255, 120 + ((Math.random() * 70) | 0), 40], 0);
    else renderer.fx.spawn(spirit.x - 8, spirit.y, -sp * 0.1 + Math.random() * 50, (Math.random() - 0.5) * 60, 1.2, 2.6, [240, 212, 168], 0);
  }
  if (save.aura === "starlight" && spirit.frames % 3 === 0) renderer.fx.spawn(spirit.x + (Math.random() - 0.5) * 20, spirit.y + (Math.random() - 0.2) * 30, -sp * 0.08, (Math.random() - 0.5) * 50, 1.3, 1.6, [255, 246, 200], 0);
  if (!spirit.under && alt > 2200 && spirit.frames % 45 === 0) score.chime(11 + (Math.floor(spirit.frames / 45) % 4), 0.4);
  if (!railHinted && started && tip === -1 && !spirit.grounded && alt > 350 && counters.rail === 0 && run.time > 20) {
    railHinted = true;
    toast("Jump high enough to touch a sky-rail");
  }
  // Skimming just above the water without touching it pulls up a wake of droplets and ripples.
  if (!spirit.grounded && !spirit.under && alt > 0 && alt < 55 && sp > 650 && spirit.frames % 2 === 0) {
    renderer.fx.spawn(spirit.x, ground + 4, -sp * 0.15 + Math.random() * 60, 90 + Math.random() * 130, 0.5, 1.5, [240, 212, 168], 0);
    renderer.foam(spirit.x, 14);
  }
  if (!spirit.under && alt > 700 && spirit.frames % 150 === 0) score.chime(12 + (Math.floor(spirit.frames / 150) % 3), 0.3);

  if (ev.takeoff) score.note(2 + Math.min(4, currentSpeed(spirit) / 500), zone, 0.3);
  if (ev.landing === "perfect") {
    if (spirit.combo >= 5 && spirit.combo % 5 === 0) score.motif(zone);
    else {
      score.chain(pitchChain++, zone, 0.9);
    }
    buzz(20);
    save.stats.perfects++;
    if (spirit.combo > save.stats.bestStreak) save.stats.bestStreak = spirit.combo;
    renderer.fx.burst(spirit.x, spirit.y, 26 + Math.min(20, spirit.combo * 2), 420, [255, 236, 190], 0, 0.9);
    renderer.fx.burst(spirit.x, ground + 6, 22, 340, [255, 238, 208], 0, 0.7);
    renderer.pulse(spirit.x, ground, 0.55 + Math.min(0.6, spirit.combo * 0.08));
    renderer.popup(spirit.combo > 1 ? `Perfect ×${spirit.combo}` : "Perfect", spirit.x, spirit.y);
    renderer.kick(0.2 + Math.min(0.2, spirit.combo * 0.02));
    renderer.swing((spirit.combo % 2 ? 1 : -1) * 0.025);
    renderer.punchIn(0.025 + Math.min(0.03, spirit.combo * 0.005));
    unlockAuras();
  } else if (ev.landing === "good") {
    renderer.fx.burst(spirit.x, ground + 6, 16, 300, [255, 238, 208], 0, 0.6);
    score.chain(pitchChain++, zone, 0.6);
    buzz(20);
  } else if (ev.landing === "rough") {
    pitchChain = 0;
    buzz([30, 20, 40]);
    score.splash();
    renderer.fx.spawn(spirit.x, spirit.y, 0, 0, 0.8, 1, [240, 212, 168], 1);
    renderer.fx.burst(spirit.x, spirit.y, 8, 220, [240, 212, 168], 0, 0.6);
  }
  if (ev.apex) score.note(Math.min(14, 2 + alt / 130), zone, 0.5);
  if (ev.ring) {
    score.chain(pitchChain++, 1, 0.9);
    if (ev.ringCenter > 0.88) buzz([15, 30, 25]);
    else buzz(12);
    save.stats.rings += ev.ring;
    renderer.fx.burst(ev.ringX, ev.ringY, 34, 380, [255, 214, 140], 0, 1);
    renderer.popup(`+${fmt(250 * run.mult)}`, ev.ringX, ev.ringY);
    unlockAuras();
  }
  if (ev.flips) addTrick(ev.flips === 1 ? "Backflip" : ev.flips === 2 ? "Double Backflip" : `${ev.flips}× Backflip`, 300 * ev.flips * ev.flips);
  if (ev.ring) addTrick(ev.thread ? "Ring Thread" : "Ring", ev.thread ? 300 : 100);
  if (ev.gem) {
    addTrick("Gem", 200);
    score.note(14, 1, 0.8);
    renderer.fx.burst(ev.gemX, ev.gemY, 22, 300, [140, 255, 240], 0, 0.9);
    renderer.popup("+400", ev.gemX, ev.gemY);
  }
  if (ev.plunge) {
    score.splash();
    renderer.fx.burst(spirit.x, ground, 30, 380, [240, 212, 168], 0, 0.8);
    renderer.punchIn(0.04);
  }
  if (ev.breach) {
    addTrick("Sand Burst", 500);
    aberrate();
    buzz([15, 30, 25]);
    score.note(11, 1, 0.9);
    score.note(14, 1, 0.7, 1);
    renderer.fx.burst(spirit.x, ground, 26, 300, [240, 212, 168], 0, 1);
    renderer.pulse(spirit.x, ground, 0.8);
    spoutT = 0.55;
    spoutX = spirit.x;
  }
  if (ev.landing === "perfect") renderer.bloom(spirit.x);
  if (ev.landing === "perfect" || ev.landing === "good") {
    if (chain.length) {
      const bonus = Math.round(chainPts * (1 + 0.25 * (chain.length - 1)) * run.mult);
      run.score += bonus;
      renderer.popup(`+${fmt(bonus)}`, spirit.x, spirit.y + 30, true);
      if (ev.flips >= 2 || chain.length >= 3) renderer.callout("unreal", "clean", spirit.x, spirit.y + 70, true);
      chain.length = 0;
      chainPts = 0;
    }
  } else if (ev.landing === "rough") {
    chain.length = 0;
    chainPts = 0;
  }
  const lag = lagoonAt(spirit.x);
  if (lag !== inLagoon) {
    inLagoon = lag;
    if (lag) renderer.showBanner("The oasis · a breather");
  }
  const eclipsed = eclipseK(spirit.x) > 0.5;
  if (eclipsed !== inEclipse) {
    inEclipse = eclipsed;
    if (eclipsed) renderer.showBanner("The eclipse · moon leaps");
  }
  const lm = Math.round(spirit.x / LEV_EVERY);
  if (lm >= 1 && lm !== levShown && spirit.x > lm * LEV_EVERY - 2800 && spirit.x < lm * LEV_EVERY) {
    levShown = lm;
    renderer.showBanner("The Worm stirs");
    score.thud(0.8);
  }
  if (!stormShown && stormK(spirit.x) > 0.4) {
    stormShown = true;
    renderer.showBanner("A storm gathers");
  }
  const biome = biomeAt(spirit.x);
  if (biome !== lastBiome) lastBiome = biome;
  // Crossing into a realm names it.
  // The Lamp Road: relight the lamps of your earlier rides as you pass them.
  if (started && !over && mode === "journey" && !trial) {
    const n = Math.floor(spirit.x / ROAD_STEP);
    if (n >= 1 && n * ROAD_STEP <= save.bestDistance && !roadPassed.has(n)) {
      roadPassed.add(n);
      run.light = Math.min(1, run.light + 0.04);
      score.note(4 + (n % 6), 1, 0.45);
      if (roadPassed.size === 1) toast("Your lamps from before still burn");
    }
  }
  realmAt(spirit.x, hudMix);
  const realmNow = hudMix.k > 0.5 ? hudMix.b : hudMix.a;
  if (realmNow !== lastRealm) {
    if (lastRealm >= 0 && started && !(storyLive() && BEATS.some((b) => b.card && !save.story.seen.includes(b.id) && b.id === `c${realmOrder().indexOf(realmNow) + 1}`))) renderer.showBanner(REALMS[realmNow].name);
    lastRealm = realmNow;
  }
  storyCheck();
  if (ev.crash && hazardsOn() && respawn < 0 && !rev.ended) {
    pitchChain = 0;
    grazeStreak = 0;
    renderer.shatter(spirit.x, spirit.y, [255, 210, 160]);
    score.splash();
    renderer.callout("rough", "skill", spirit.x, spirit.y, true);
    aberrate();
    renderer.swing(0.07);
    recordBest();
    const why = ev.crash === "spike" ? "on a crystal spike" : ev.crash === "gate" ? "into a stone gate" : ev.crash === "shark" ? "into a shark" : ev.crash === "mast" ? "into a boat's mast" : "landing upside down";
    const nb = beaconX(beaconIndexAt(spirit.x) + 1) - spirit.x;
    toast(`Lost the landing, ${why} · ${(spirit.distance / 10000).toFixed(2)} km${mode === "journey" && !trial && nb > 0 ? ` · next beacon ${(nb / 10000).toFixed(1)} km` : ""}`);
    chain.length = 0;
    chainPts = 0;
    // A held frame, then straight back in: the sim waits 0.4 s while the picture stays on the miss.
    respawn = 0.4;
  }
  if (spirit.vx > topSpeed) topSpeed = spirit.vx;
  if (ev.graze && !ev.crash) {
    grazeStreak = Math.min(8, grazeStreak + 1);
    grazeTotal++;
    run.score += Math.round(180 * run.mult * (1 + 0.25 * (grazeStreak - 1)));
    run.light = Math.min(1, run.light + 0.04);
    renderer.callout(grazeStreak > 1 ? `close call x${grazeStreak}` : "close call", "skill", spirit.x, spirit.y, false);
    renderer.afterimage();
    score.chime(9, 0.8);
    buzz(18);
  }
  // Module 2: dead-centre rings freeze the frame for 30 ms; callouts react to the move.
  const call = juice.react(ev, clock);
  if (juice.centreHit) {
    counters.centre++;
    if (spirit.airRot >= 5.4) counters.flipCentre++;
    clipMoment();
  }
  if (call && (call.kind === "clean" || call.kind === "inches")) {
    clipMoment();
    // A razor-thin move leaves a golden afterimage and a bright chord.
    renderer.afterimage();
    if (call.kind === "inches") {
      run.score += 100 * run.mult;
      renderer.popup("CLOSE! +100", spirit.x + 30, spirit.y + 40, true);
      renderer.fx.burst(spirit.x + 20, spirit.y, 18, 460, [255, 236, 170], 0, 0.5);
      slowT = Math.max(slowT, 0.12);
    }
    score.note(14, 1, 0.75);
    score.note(12, 1, 0.6, 1);
  }
  if (ev.thread || ev.flips >= 2) clipMoment();
  goalsDone();
  if (juice.centreHit) {
    score.centre();
    buzz([15, 30, 25]);
    renderer.fx.burst(ev.ringX, ev.ringY, 60, 540, [180, 255, 230], 0, 1.1);
    renderer.punchIn(0.07);
    renderer.kick(0.35);
  }
  if (call && !(call.kind === "skill" && tip !== -1)) renderer.callout(call.text, call.kind, spirit.x, spirit.y, call.big);
  if (rev.tierUp) {
    renderer.popup(TIERS[run.tier], spirit.x, spirit.y + 60, true);
    renderer.pulse(spirit.x, ground, 0.9);
    if (run.tier === TIERS.length - 1) score.motif(zone, true);
    else score.milestone();
  }
  if (rev.km) {
    renderer.showBanner(rev.km % 5 === 0 ? `${rev.km} km · the gate` : `${rev.km} km`);
    score.milestone();
  }
  if (mode === "journey" && !passedBest && save.bestDistance > 2000 && spirit.distance > save.bestDistance) {
    passedBest = true;
    renderer.popup("Past your best", spirit.x, spirit.y + 40, true);
    score.motif(zone, true);
  }
  // Spray off the board when it is fast, and a bright wake while surging.
  if (spirit.grounded && spirit.speed > 700 && spirit.frames % 2 === 0) {
    renderer.fx.spawn(spirit.x, ground + 6, -spirit.speed * 0.22 + Math.random() * 90, 70 + Math.random() * 190, 0.55, 1.6, [240, 212, 168], 0);
  }
  if (spirit.surge > 0) renderer.fx.burst(spirit.x, spirit.y, 2, 280, [240, 212, 168], 0, 0.5);
  if (!surgeHinted && tip === -1 && !spirit.grounded && alt > 240 && run.time > 8 && save.stats.surges === 0) {
    surgeHinted = true;
    toast(coarse ? "Surge: tap the Surge button, swipe up or double-tap" : "Surge: Right Arrow, Shift or right-click");
  }
  if (!obsSeen && alt > OBS_ALT && weights[4] > 0.6 && !spirit.under) revealObservatory();
  if (alt > save.stats.maxAltitude) {
    save.stats.maxAltitude = alt;
    if (alt >= 1500) unlockAuras();
  }
  if (save.stats.distance >= 250000 && !save.unlocked.includes("prism")) unlockAuras();

  // Tips advance on what the player actually does.
  if (tip === 0) {
    if (hold && spirit.grounded && terrain.slope(spirit.x) < 0) tipHold += dt;
    if (tipHold > 0.6) tip = 1;
  } else if (tip === 1 && !spirit.grounded && alt > 80) tip = 2;
  else if (tip === 2 && ev.landing === "perfect") {
    tip = mode === "zen" ? 4 : 3;
    tipTimer = 0;
    tipTimer = 0;
  } else if (tip === 3) {
    tipTimer += dt;
    if (tipTimer > 4.5) {
      tip = 4;
      tipTimer = 0;
    }
  } else if (tip === 4) {
    tipTimer += dt;
    if (ev.flips || tipTimer > 9) tip = 5;
  }
  if (tip === 5 && spirit.grounded) {
    tip = -1;
    save.tutorialDone = true;
    run.gentle = false;
    persist();
  }

  if (rev.ended && tryRevive()) rev.ended = false;
  if (rev.ended) {
    endFrame = spirit.frames;
    gameplay(false);
    track("run_end", { mode, km: Math.round((spirit.distance / 10000) * 100) / 100, seconds: Math.round(spirit.frames / 60), score: Math.floor(run.score), rings: spirit.ringsTaken, gems: spirit.gems, runs: save.stats.runs, why: run.cause.slice(0, 18) });
    save.ends[Math.min(11, Math.floor(spirit.distance / 2500))]++;
    if (chain.length) {
      run.score += Math.round(chainPts * (1 + 0.25 * (chain.length - 1)) * run.mult);
      chain.length = 0;
      chainPts = 0;
    }
    ending = 0;
    score.fade();
  }
}

// ---------------------------------------------------------------- frame loop

function resize(): void {
  renderer.resize(window.innerWidth, window.innerHeight, Math.min(1.5, window.devicePixelRatio || 1) * gov.scale);
}
/** A new window size or pixel ratio changes how many pixels a frame fills. */
function fitBudget(): void {
  gov.setBudget(budgetScale(window.innerWidth, window.innerHeight, Math.min(1.5, window.devicePixelRatio || 1)));
  resize();
}
window.addEventListener("resize", fitBudget);
fitBudget();
// Start where this device settled last time, so the adjustment is not seen twice.
try {
  const saved = Number(localStorage.getItem("tide-weaver.scale"));
  if (!gov.locked && saved >= 0.55 && saved < gov.scale) {
    gov.scale = saved;
    resize();
  }
} catch {
  /* private mode */
}
newRun();
// ?at=SECONDS starts the world clock later: for previewing skies and recording clips.
const startAt = Number(params.get("at"));
if (mode !== "daily" && startAt > 0 && startAt < 400) clock = startAt;

let last = performance.now();
let acc = 0;
let saveClock = 0;
let achClock = 0;
let shownFlow = -1;
let shownMult = "";
let shownBest = "";

function frame(now: number): void {
  if (gov.sample(now - last, !paused && !document.hidden)) {
    try {
      localStorage.setItem("tide-weaver.scale", gov.scale.toFixed(2));
    } catch {
      /* private mode */
    }
    resize();
    renderer.fx.density = particleDensity();
  }
  let dt = (now - last) / 1000;
  last = now;
  birdA += ((cantoBest >= 3 && started && !over ? 1 : 0) - birdA) * Math.min(1, Math.min(dt, 0.1) * 0.7);
  if (dt > 0.1) dt = 0.1;
  if (!paused) {
    // After the light goes out, time slows to a stop before the summary.
    let scaleT = 1;
    if (ending >= 0) {
      ending += dt;
      scaleT = Math.max(0.15, 1 - ending / 1.3);
      if (ending > 1.4 && !over) {
        over = true;
        keepBest();
        openGameOver();
      }
    }
    if (!started) {
      // Waiting for the first press: the spirit hovers and breathes.
      const y0 = terrain.height(0) + 220 + Math.sin(now / 420) * 14;
      spirit.py = spirit.y;
      spirit.y = y0;
      acc = 0;
      clock += dt;
    }
    if (respawn >= 0) {
      respawn -= dt;
      if (respawn < 0) {
        newRun(true);
        started = true;
      }
    }
    if (started && !holding()) idle += dt;
    else idle = 0;
    if (storyLive() || storyShow > 0 || chapterT > 0) storyUpdate(dt);
    const simDt = juice.consume(dt);
    slowT = Math.max(0, slowT - dt);
    acc += started && respawn < 0 ? simDt * scaleT * (slowT > 0 ? 0.45 : 1) : 0;
    while (acc >= STEP && !paused) {
      tick(STEP);
      acc -= STEP;
    }
    saveClock += dt;
    if (saveClock > 10) {
      saveClock = 0;
      persist();
    }
    achClock += dt;
    if (achClock > 1) {
      achClock = 0;
      checkAchievements();
    }
  }
  if (started && !runTracked) {
    runTracked = true;
    track("run_start", { mode, runs: save.stats.runs, board: runBoard, boost: save.up.boost, skin: save.skin });
    gameplay(true);
  }
  if (started && !greeted) {
    greeted = true;
    score.motif(terrain.zone(spirit.x));
  }
  // Dev only: ?obs=1 shows the observatory at once, for checking how it looks.
  if (import.meta.env.DEV && params.get("obs") === "1" && !obsSeen && started) {
    obsSeen = true;
    obsX = spirit.x + 900;
    obsY = spirit.y + 200;
  }
  if (obsSeen && obsA < 1) obsA = Math.min(1, obsA + dt / 1.6);
  const style = updateWeights();
  if (style !== lastStyle) {
    if (lastStyle !== -1) renderer.showBanner(STYLES[style]);
    lastStyle = style;
  }
  const speed = currentSpeed(spirit);
  const gAlt = spirit.y - terrain.height(spirit.x);
  score.update(paused ? 0 : speed, style, weights[4], !spirit.grounded, spirit.under ? 0 : Math.min(1, Math.max(0, gAlt) / 2200), spirit.under ? Math.min(1, Math.max(0, -gAlt) / 420) : 0);
  harmony.update({ speed: Math.min(1, speed / 1800), mult: run.mult, strato: Math.min(1, Math.max(0, gAlt - 2200) / 900), air: spirit.under ? 0 : Math.min(1, Math.max(0, gAlt) / 2200), depth: spirit.under ? Math.min(1, Math.max(0, -gAlt) / 420) : 0, live: started && !paused && !over, realm: (realmAt(spirit.x, hudMix), hudMix.k > 0.5 ? hudMix.b : hudMix.a) });
  score.setStrato(spirit.under ? 0 : Math.min(1, Math.max(0, gAlt - 2200) / 900));
  const tideGap = tideStart >= 0 && !tideDone ? spirit.x - tideX(spirit.frames - tideStart, tideBase) : Infinity;
  score.setRumble(Math.max(Number.isFinite(tideGap) && !paused && !over ? Math.min(1, Math.max(0, 1 - tideGap / 3000)) : 0, hunter.active && !paused && !over ? 0.8 * threat(hunter) : 0));
  score.setGrind(!!spirit.rail && !paused && !over, speed / 2600);
  if (started && titleOn) titleOn = false;
  introK += ((titleOn && !started ? 1 : 0) - introK) * (1 - Math.exp(-dt * (titleOn && !started ? 4 : 2.4)));
  if (titling !== introK > 0.05) {
    titling = introK > 0.05;
    document.body.classList.toggle("titling", titling);
  }
  if (tideStart >= 0) {
    tideView.x = tideX(spirit.frames - tideStart, tideBase);
    tideA = tideDone && !run.ended ? Math.max(0, tideA - dt * 0.5) : Math.min(1, tideA + dt * 2);
    tideView.a = tideA;
  }
  if (replay?.done) ghostFade = Math.max(0, ghostFade - dt * 0.5);
  if (replay && ghostFade > 0) {
    const gs = replay.spirit;
    const ga = paused ? 1 : acc / STEP;
    ghostView.x = gs.px + (gs.x - gs.px) * ga;
    ghostView.y = gs.py + (gs.y - gs.py) * ga;
    ghostView.angle = gs.angle;
    ghostView.a = 0.8 * ghostFade;
  }
  const demoOn = titleOn && !started && !!demo;
  if (demoOn && demo && !paused) {
    demoAcc += Math.min(dt, 0.1);
    while (demoAcc >= STEP) {
      demo.tick();
      demoAcc -= STEP;
      if (demo.spirit.x > DEMO_END) {
        demo.restart();
        renderer.resetTrail();
        dip();
      }
    }
  }
  if (demoWas && !demoOn) {
    dip();
    demo = null;
  }
  demoWas = demoOn;
  const vs = demoOn && demo ? demo.spirit : spirit;
  const vt = demoOn && demo ? demo.terrain : terrain;
  if (rival) {
    const rs = rival.spirit;
    const ra = paused ? 1 : acc / STEP;
    rivalView.x = rs.px + (rs.x - rs.px) * ra;
    // Drawn over the player's own water, at the rival's own height above its own.
    rivalView.y = rs.py + (rs.y - rs.py) * ra - rival.terrain.height(rs.x) + terrain.height(rs.x);
    rivalView.angle = rs.angle;
    rivalView.a = rival.passed ? Math.max(0.25, 0.55 - Math.max(0, spirit.x - rs.x) / 6000) : 0.8;
  }
  // The low pulse follows the multiplier.
  const live = started && !paused && !over && ending < 0;
  const change = lowPulse.update(run.mult, live);
  if (change === "locked") {
    renderer.setCinema(true);
    renderer.callout("LOCKED IN", "lock", spirit.x, spirit.y + 90, true);
    renderer.pulse(spirit.x, terrain.height(spirit.x), 1.2);
    renderer.punchIn(0.08);
  } else if (change === "released") renderer.setCinema(false);
  lowPulse.skim(live && spirit.grounded, speed);
  renderer.setBass(lowPulse.bass());
  score.setUnderwater(spirit.under && live);
  renderer.draw({
    spirit: vs,
    alpha: paused ? 1 : demoOn ? demoAcc / STEP : acc / STEP,
    terrain: vt,
    weights,
    time: clock,
    dt: paused ? 0 : dt,
    aura: save.aura,
    holding: demoOn && demo ? demo.holding : holding(),
    reducedMotion: save.reducedMotion,
    clear: save.clear,
    speed: demoOn ? currentSpeed(vs) : speed,
    light: mode === "zen" ? 1 : run.light,
    tier: run.tier,
    bestX: mode === "journey" && save.bestDistance > 2000 ? save.bestDistance : -1,
    roadTo: mode === "journey" && !trial ? save.bestDistance : 0,
    roadPassed,
    frame: vs.frames,
    hazardsLive: hazardsOn(),
    shake: save.shake * (((window as unknown as { ccCalm?: { on: boolean } }).ccCalm?.on) ? 0.5 : 1),
    flashes: save.flashes,
    obsX,
    obsY,
    obsA,
    surge: spirit.surge / SURGE_TIME,
    streak: spirit.combo,
    // The scarf grows with a clean streak and falls back to its gear length on a crash.
    scarf: scarfLen * (1 + 0.04 * Math.min(10, spirit.combo)),
    surgeReady: started && canSurge(),
    ghost: replay && ghostFade > 0 ? ghostView : null,
    rival: rival && started && !over ? rivalView : null,
    skin: linkKit?.skin ?? save.skin,
    board: runBoard,
    title: titleOn && !started,
    intro: introK,
    tide: tideStart >= 0 && tideA > 0.01 ? tideView : null,
    eclipse: eclipseK(spirit.x),
    storm: stormK(spirit.x),
    fog: lagoonFog(spirit.x),
    ribbon: started && !paused && !over && lowPulse.locked,
    bird: birdA,
    hunter: hunter.active && hunter.gap < GAP_MAX ? hunter : null,
    orbs: started && !over && mode !== "zen" && (!trial || trial.orbs) ? orbsForFrame() : [],
    echo: echoLeft,
    beacons: started && !over ? beaconsForFrame() : [],
  });
  if (clips.active) drawClip();
  if (hudFrame++ % 6 === 0) {
    const gt = ghostText();
    if (ghostBar.textContent !== gt) {
      ghostBar.textContent = gt;
      ghostBar.hidden = !gt;
    }
    const gh = goalHtml();
    if (goalBar.dataset.s !== gh) {
      goalBar.dataset.s = gh;
      goalBar.innerHTML = gh;
    }
  }
  const showSurge = coarse && started && !over && !paused;
  if (showSurge !== surgeShown) {
    surgeShown = showSurge;
    surgeBtn.hidden = !showSurge;
  }
  const ready = canSurge();
  if (ready !== surgeReadyShown) {
    surgeReadyShown = ready;
    surgeBtn.classList.toggle("ready", ready);
  }
  const showClip = clips.active && performance.now() < clipUntil;
  if (clipBtn.hidden === showClip) clipBtn.hidden = !showClip;
  tripFill.style.transform = `scaleX(${Math.min(1, spirit.distance / 30000)})`;
  tripDot.style.left = `${Math.min(1, spirit.distance / 30000) * 100}%`;
  realmAt(spirit.x, hudMix);
  const bn = REALMS[hudMix.k > 0.5 ? hudMix.b : hudMix.a].name;
  if (tripName.textContent !== bn) tripName.textContent = bn;
  if (hudFrame % 3 === 0) {
    const wn = hazardAhead();
    if (wn !== warnOn) {
      warnOn = wn;
      warnEl.classList.toggle("on", wn);
    }
  }
  const bt = beaconText();
  if (beaconEl.textContent !== bt) beaconEl.textContent = bt;
  const ct = chain.length ? chainText() : "";
  if (chainEl.textContent !== ct) chainEl.textContent = ct;

  const f = Math.floor(run.score);
  if (f !== shownFlow) {
    shownFlow = f;
    flowEl.textContent = fmt(f);
  }
  const m = `×${run.mult.toFixed(1)} · ${TIERS[run.tier]}${spirit.combo >= 2 ? ` · streak ${spirit.combo}` : ""}`;
  if (m !== shownMult) {
    shownMult = m;
    multEl.textContent = m;
    multEl.dataset.tier = String(run.tier);
  }
  const b = `best ${fmt(Math.max(bestFlow(), run.score))}`;
  if (b !== shownBest) {
    shownBest = b;
    bestEl.textContent = b;
  }
  if (mode !== "zen") {
    lightFill.style.transform = `scaleX(${run.light})`;
    lightEl.classList.toggle("low", run.light < 0.25);
    lightEl.setAttribute("aria-valuenow", String(Math.round(run.light * 100)));
  }
  const nudge = started && idle > 5 && save.stats.runs < 8 && !over && ending < 0;
  const tipText = !started ? (titleOn ? "" : coarse ? "Touch and hold to begin" : "Hold Space to begin") : tip >= 0 && tip < TIPS.length ? TIPS[tip] : nudge ? `${KEY_HOLD} to dive down the next slope` : "";
  hintEl.classList.toggle("start", !started);
  if (hintEl.textContent !== tipText) hintEl.textContent = tipText;
  hintEl.hidden = !tipText || paused;
  syncLegend();
  syncDread(now / 1000);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

// Offline play and install: production builds only, so dev reloads stay fresh.
if (import.meta.env.PROD && !PORTAL_BUILD && "serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("./sw.js").catch(() => {});
  });
}
