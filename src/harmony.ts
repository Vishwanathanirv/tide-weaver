/**
 * The harmonic bed: a slow four-chord progression in D minor (Dm9, Bbmaj7, Fmaj9, Cadd9, four bars
 * each at 88 BPM) played by five stems that crossfade continuously with how you ride:
 *   base    soft piano chords, always on
 *   speed   harp arpeggio on the eighth-note grid, grows with speed
 *   flow    a deep frame drum and a dry tap, grows with the multiplier from x1.5
 *   sky     glass-bell harmonics and an airy pad, bloom with altitude
 *   abyss   a low-pass sweep to 250 Hz over everything and a cello swell, when you dive below the sand
 * It shares the AudioContext, the grid clock and the music bus with `Score`, so everything stays in time.
 * Nothing is pre-recorded. A ring or landing chime ducks the whole bed for 80 ms so it sparkles on top.
 */
import type { Score } from "./audio";

const GRID = 60 / 88 / 2;
/** Level of the whole bed. Measured in the browser: 1.9 gives a median near -26 dBFS RMS with peaks under -3 dBFS. */
const BED = 1.9;
const BAR = 8;
const CHORD_STEPS = BAR * 4;

/** MIDI voicings, bass first. */
export const PROGRESSION: readonly (readonly number[])[] = [
  [38, 45, 53, 57, 64], // Dm9
  [34, 46, 53, 57, 62], // Bbmaj7
  [41, 48, 57, 60, 67], // Fmaj9
  [36, 43, 52, 55, 62], // Cadd9
];

/**
 * One progression per realm, all inside D natural minor so the melody never clashes. The Tides keep
 * the original. The Dunes lean on a low D and open fourths, the Rain City swings between minor and
 * major sevenths, the Glass Reach is bare fifths with nothing to say about mood, and the Hollow
 * drops a sixth below and moves slowest.
 */
export const REALM_PROGRESSIONS: readonly (readonly (readonly number[])[])[] = [
  PROGRESSION,
  [
    [38, 45, 50, 57, 64], // D pedal, open
    [43, 50, 53, 58, 62], // Gm7 over G
    [38, 45, 50, 57, 64],
    [45, 52, 55, 60, 64], // Am7
  ],
  [
    [43, 50, 58, 62, 69], // Gm9
    [34, 46, 53, 57, 62], // Bbmaj7
    [41, 48, 57, 60, 67], // Fmaj9
    [45, 52, 55, 60, 64], // Am7
  ],
  [
    [38, 45, 52, 57, 64], // D A E A E: all fifths and a ninth
    [34, 41, 48, 53, 60], // Bb F C F C
    [41, 48, 55, 60, 64], // F C G C E
    [36, 43, 50, 55, 62], // C G D G D
  ],
  [
    [34, 46, 53, 57, 62], // Bbmaj7
    [43, 50, 58, 62, 69], // Gm9
    [38, 45, 53, 57, 64], // Dm9
    [45, 52, 55, 60, 64], // Am7
  ],
];

/** How open the bed sounds in each realm: the Hollow is muffled, the Glass Reach bright. */
export const REALM_BRIGHT: readonly number[] = [1, 0.9, 1.1, 1.25, 0.65];

const hz = (m: number) => 440 * Math.pow(2, (m - 69) / 12);

export interface Mix {
  speed: number;
  /** Score multiplier, 1 and up. */
  mult: number;
  /** 0..1 into the stratosphere. */
  strato: number;
  /** 0..1 height above the sand. */
  air: number;
  /** 0..1 depth below the sand. */
  depth: number;
  live: boolean;
  /** The realm the rider is in (index into REALMS). Optional; the Tides if missing. */
  realm?: number;
}

/** Stem levels (0..1) for a mix. Pure, so it can be tested. */
export function stemLevels(m: Mix): { base: number; speed: number; flow: number; sky: number; abyss: number } {
  const c = (v: number) => Math.max(0, Math.min(1, v));
  return {
    base: m.live ? 1 : 0.7,
    speed: c((m.speed - 0.15) / 0.6),
    flow: c((m.mult - 1.5) / 1.5),
    sky: c(Math.max(m.strato, (m.air - 0.35) / 0.65)),
    abyss: c(m.depth * 1.6),
  };
}

/** Low-pass cutoff of the whole bed: open up top, 250 Hz at depth. */
export const cutoffFor = (depth: number): number => 9000 * Math.pow(250 / 9000, Math.max(0, Math.min(1, depth)));

export class Harmony {
  private ctx: AudioContext | null = null;
  private out!: GainNode;
  private filter!: BiquadFilterNode;
  private g!: { base: GainNode; speed: GainNode; flow: GainNode; sky: GainNode; abyss: GainNode };
  private lv = { base: 0, speed: 0, flow: 0, sky: 0, abyss: 0 };
  private step = -1;
  private nextAt = 0;
  private arp = 0;
  private realm = 0;
  private prog: readonly (readonly number[])[] = PROGRESSION;

  constructor(private score: Score) {
    // A chime on the effects bus ducks this bed.
    score.onSparkle = () => this.duck();
  }

  private init(): boolean {
    if (this.ctx) return true;
    const ctx = this.score.context;
    if (!ctx) return false;
    this.ctx = ctx;
    this.out = ctx.createGain();
    this.out.gain.value = BED;
    this.filter = ctx.createBiquadFilter();
    this.filter.type = "lowpass";
    this.filter.frequency.value = 9000;
    this.filter.Q.value = 0.5;
    this.out.connect(this.filter).connect(this.score.musicBus);
    const send = ctx.createGain();
    send.gain.value = 0.5;
    this.filter.connect(send).connect(this.score.reverbSend);
    const mk = (v: number): GainNode => {
      const n = ctx.createGain();
      n.gain.value = v;
      n.connect(this.out);
      return n;
    };
    this.g = { base: mk(0), speed: mk(0), flow: mk(0), sky: mk(0), abyss: mk(0) };
    this.step = Math.max(0, Math.ceil((ctx.currentTime - this.score.gridOrigin) / GRID));
    this.nextAt = this.score.gridOrigin + this.step * GRID;
    return true;
  }

  /** Dips the bed for 80 ms. */
  duck(): void {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    this.out.gain.cancelScheduledValues(t);
    this.out.gain.setTargetAtTime(0.55 * BED, t, 0.012);
    this.out.gain.setTargetAtTime(BED, t + 0.08, 0.07);
  }

  /** Called every frame. Cheap when sound is not unlocked. */
  update(m: Mix): void {
    if (!this.init() || !this.ctx || this.ctx.state !== "running") return;
    const ctx = this.ctx;
    const t = ctx.currentTime;
    const lv = stemLevels(m);
    this.lv = lv;
    this.g.base.gain.setTargetAtTime(0.9 * lv.base, t, 0.4);
    this.g.speed.gain.setTargetAtTime(0.75 * lv.speed, t, 0.5);
    this.g.flow.gain.setTargetAtTime(0.8 * lv.flow, t, 0.6);
    this.g.sky.gain.setTargetAtTime(0.8 * lv.sky, t, 0.8);
    this.g.abyss.gain.setTargetAtTime(0.8 * lv.abyss, t, 0.8);
    this.realm = Math.max(0, Math.min(REALM_PROGRESSIONS.length - 1, m.realm ?? 0));
    this.filter.frequency.setTargetAtTime(cutoffFor(m.depth) * REALM_BRIGHT[this.realm], t, 0.35);
    // Schedule a quarter second ahead on the shared grid.
    let guard = 0;
    while (this.nextAt < t + 0.25 && guard++ < 16) {
      if (this.nextAt >= t - 0.05) this.play(this.step, this.nextAt);
      this.step++;
      this.nextAt = this.score.gridOrigin + this.step * GRID;
    }
  }

  private play(step: number, when: number): void {
    // A new realm takes over at the next chord, never in the middle of one.
    if (step % CHORD_STEPS === 0) this.prog = REALM_PROGRESSIONS[this.realm];
    const chord = this.prog[Math.floor(step / CHORD_STEPS) % this.prog.length];
    const inChord = step % CHORD_STEPS;
    const inBar = step % BAR;
    const lv = this.lv;
    // Base: the chord struck like a soft piano, rolled slowly, restruck softly on the third bar.
    if (inChord === 0 || inChord === 2 * BAR) {
      const soft = inChord === 0 ? 1 : 0.55;
      for (let i = 0; i < chord.length; i++) this.felt(hz(chord[i] + (i === 0 ? 0 : 0)), 0.2 * soft * (i === 0 ? 1.1 : 0.8), when + i * 0.06, this.g.base);
    }
    // A low drone under each chord, long enough to overlap the next so the floor never drops out.
    if (inChord === 0) this.drone(hz(chord[0]), when, this.g.base);
    // Speed: a harp arpeggio over the chord tones, an octave up.
    if (lv.speed > 0.04 && inBar % 1 === 0) {
      const tones = chord.slice(1);
      const k = [0, 1, 2, 3, 2, 1, 3, 2][(this.arp++) % 8] % tones.length;
      this.pluck(hz(tones[k] + 12), 0.15 * (0.5 + 0.5 * lv.speed), when, this.g.speed);
    }
    // Flow: a deep frame drum on beats 1 and 3, a dry tap before beat 4.
    if (lv.flow > 0.04) {
      if (inBar === 0 || inBar === 4) this.drum(when, inBar === 0 ? 0.9 : 0.6, this.g.flow);
      if (inBar === 5) this.tap(when, 0.5, this.g.flow);
    }
    // Sky: glass bells on the top tones, an airy pad swell on each chord.
    if (lv.sky > 0.04) {
      if (inBar === 0 || inBar === 3 || inBar === 5) this.bell(hz(chord[(inBar + 2) % chord.length] + 24), 0.1, when, this.g.sky);
      if (inChord === 0) this.air(chord, when, this.g.sky);
    }
    // Abyss: a cello swell under each chord.
    if (lv.abyss > 0.04 && inChord === 0) this.cello(hz(chord[0] - 12), when, this.g.abyss);
  }

  private osc(type: OscillatorType, f: number, when: number, attack: number, hold: number, release: number, peak: number, dest: AudioNode, detune = 0): void {
    const ctx = this.ctx!;
    const o = ctx.createOscillator();
    o.type = type;
    o.frequency.value = f;
    o.detune.value = detune;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, when);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, peak), when + attack);
    g.gain.setValueAtTime(Math.max(0.0002, peak), when + attack + hold);
    g.gain.exponentialRampToValueAtTime(0.0001, when + attack + hold + release);
    o.connect(g).connect(dest);
    o.start(when);
    o.stop(when + attack + hold + release + 0.05);
  }

  private felt(f: number, v: number, when: number, dest: AudioNode): void {
    this.osc("triangle", f, when, 0.012, 0, 4.6, v, dest, -4);
    this.osc("sine", f * 2, when, 0.004, 0, 1.6, v * 0.3, dest, 4);
    this.osc("sine", f * 4.01, when, 0.002, 0, 0.5, v * 0.08, dest);
  }

  private pluck(f: number, v: number, when: number, dest: AudioNode): void {
    this.osc("triangle", f, when, 0.003, 0, 1.2, v, dest);
    this.osc("sine", f * 3, when, 0.002, 0, 0.25, v * 0.2, dest);
  }

  /** A deep frame-drum stroke: a sine that falls quickly under a short dull slap. */
  private drum(when: number, v: number, dest: AudioNode): void {
    const ctx = this.ctx!;
    const o = ctx.createOscillator();
    o.type = "sine";
    o.frequency.setValueAtTime(110, when);
    o.frequency.exponentialRampToValueAtTime(48, when + 0.22);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, when);
    g.gain.exponentialRampToValueAtTime(0.42 * v, when + 0.006);
    g.gain.exponentialRampToValueAtTime(0.0001, when + 0.5);
    o.connect(g).connect(dest);
    o.start(when);
    o.stop(when + 0.55);
  }

  private tap(when: number, v: number, dest: AudioNode): void {
    const ctx = this.ctx!;
    const src = ctx.createBufferSource();
    src.buffer = this.score.noiseBuffer;
    const bp = ctx.createBiquadFilter();
    bp.type = "bandpass";
    bp.frequency.value = 1700;
    bp.Q.value = 1.1;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, when);
    g.gain.exponentialRampToValueAtTime(0.09 * v, when + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, when + 0.09);
    src.connect(bp).connect(g).connect(dest);
    src.start(when, Math.random() * 0.5);
    src.stop(when + 0.12);
  }

  private bell(f: number, v: number, when: number, dest: AudioNode): void {
    this.osc("sine", f, when, 0.002, 0, 3, v, dest);
    this.osc("sine", f * 2.76, when, 0.002, 0, 1.4, v * 0.35, dest);
    this.osc("sine", f * 5.4, when, 0.001, 0, 0.6, v * 0.12, dest);
  }

  private air(chord: readonly number[], when: number, dest: AudioNode): void {
    for (let i = 1; i < chord.length; i++) this.osc("sine", hz(chord[i] + 12), when, 2.4, 3.5, 5, 0.035, dest, i * 5 - 10);
  }

  private drone(f: number, when: number, dest: AudioNode): void {
    const ctx = this.ctx!;
    const lp = ctx.createBiquadFilter();
    lp.type = "lowpass";
    lp.frequency.value = 340;
    lp.connect(dest);
    this.osc("sawtooth", f, when, 1.8, 9, 3.6, 0.014, lp, -5);
    this.osc("sawtooth", f, when, 1.8, 9, 3.6, 0.014, lp, 5);
    this.osc("sine", f * 2, when, 2.4, 8.5, 3.6, 0.012, dest);
  }

  private cello(f: number, when: number, dest: AudioNode): void {
    const ctx = this.ctx!;
    const lp = ctx.createBiquadFilter();
    lp.type = "lowpass";
    lp.frequency.value = 520;
    lp.connect(dest);
    this.osc("sawtooth", f, when, 2.4, 3.2, 5.5, 0.09, lp, -6);
    this.osc("sawtooth", f, when, 2.4, 3.2, 5.5, 0.09, lp, 6);
  }
}
