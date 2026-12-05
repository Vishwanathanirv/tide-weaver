import type { Score } from "./audio";

/**
 * The low pulse of the score. It stays silent until the multiplier reaches x3 (LOCKED IN), when a
 * deep drop lands and a frame drum and a round bass enter on the shared grid, following the same
 * four chords as the harmonic bed. It also holds the hiss of sand under the board, which opens
 * with speed. Nothing here touches physics, so seeds stay deterministic.
 */

const BPM = 88;
const SIXTEENTH = 60 / BPM / 4;
const LOOKAHEAD = 0.18;

/** Bass note per chord, matching the bed: D, Bb, F, C. Each chord lasts four bars. */
const ROOTS = [38, 34, 41, 36];
const BARS_PER_CHORD = 4;

const LOCK_ON = 3.0;
const LOCK_OFF = 2.6;

const hz = (m: number) => 440 * Math.pow(2, (m - 69) / 12);

export class Pulse {
  private ctx: AudioContext | null = null;
  private lock!: GainNode;
  private hissGain!: GainNode;
  private hissFilter!: BiquadFilterNode;
  private analyser!: AnalyserNode;
  private wave = new Float32Array(256);
  private next = 0;
  private lockOn = false;

  constructor(private score: Score) {}

  get locked(): boolean {
    return this.lockOn;
  }

  /** Builds the graph the first time sound is allowed. Safe to call every frame. */
  private attach(): boolean {
    const ctx = this.score.context;
    if (!ctx || ctx.state !== "running") return false;
    if (this.ctx) return true;
    this.ctx = ctx;
    const mk = (v: number): GainNode => {
      const g = ctx.createGain();
      g.gain.value = v;
      return g;
    };
    this.lock = mk(0);
    this.analyser = ctx.createAnalyser();
    this.analyser.fftSize = 256;
    this.lock.connect(this.analyser);
    this.lock.connect(this.score.musicBus);
    this.lock.connect(this.score.reverbSend);

    // Sand under the board: filtered noise that opens up with speed.
    const hiss = ctx.createBufferSource();
    hiss.buffer = this.score.noiseBuffer;
    hiss.loop = true;
    this.hissFilter = ctx.createBiquadFilter();
    this.hissFilter.type = "bandpass";
    this.hissFilter.Q.value = 0.7;
    this.hissFilter.frequency.value = 700;
    this.hissGain = mk(0);
    hiss.connect(this.hissFilter).connect(this.hissGain).connect(this.score.effectsBus);
    hiss.start();

    const t0 = this.score.gridOrigin;
    this.next = t0 + Math.ceil((ctx.currentTime + 0.05 - t0) / SIXTEENTH) * SIXTEENTH;
    return true;
  }

  /**
   * Called every frame. `mult` decides whether the pulse is on; `active` is false while waiting or
   * paused. Returns "locked" or "released" on the frame LOCKED IN starts or ends.
   */
  update(mult: number, active: boolean): "locked" | "released" | null {
    if (!this.attach()) return null;
    const ctx = this.ctx!;
    const t = ctx.currentTime;
    let change: "locked" | "released" | null = null;
    if (!this.lockOn && mult >= LOCK_ON) {
      this.lockOn = true;
      change = "locked";
      this.drop();
    } else if (this.lockOn && mult < LOCK_OFF) {
      this.lockOn = false;
      change = "released";
    }
    this.lock.gain.setTargetAtTime(active && this.lockOn ? 0.7 : 0, t, 0.25);
    while (this.next < t + LOOKAHEAD) {
      if (this.next > t - 0.02 && this.lockOn && active) this.schedule(this.next);
      this.next += SIXTEENTH;
    }
    return change;
  }

  /** Continuous sand hiss: on while grounded, louder and brighter with speed. */
  skim(grounded: boolean, speed: number): void {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const sp = Math.min(1, speed / 2000);
    this.hissGain.gain.setTargetAtTime(grounded ? 0.02 + sp * 0.06 : 0, t, grounded ? 0.05 : 0.12);
    this.hissFilter.frequency.setTargetAtTime(420 + sp * 2200, t, 0.08);
  }

  /** 0..1 loudness of the pulse right now, for the dunes to breathe with. */
  bass(): number {
    if (!this.ctx || !this.lockOn) return 0;
    this.analyser.getFloatTimeDomainData(this.wave);
    let sum = 0;
    for (let i = 0; i < this.wave.length; i++) sum += this.wave[i] * this.wave[i];
    return Math.min(1, Math.sqrt(sum / this.wave.length) * 6);
  }

  private schedule(when: number): void {
    const idx = Math.round((when - this.score.gridOrigin) / SIXTEENTH);
    const s = ((idx % 16) + 16) % 16;
    const chord = Math.floor(idx / 16 / BARS_PER_CHORD) % ROOTS.length;
    const root = ROOTS[((chord % ROOTS.length) + ROOTS.length) % ROOTS.length];
    if (s === 0 || s === 8) this.drum(when, s === 0 ? 1 : 0.75);
    if (s === 0 || s === 6 || s === 8 || s === 14) this.bassNote(hz(root + (s === 6 ? 12 : s === 14 ? 7 : 0)), when, s === 0 ? 0.6 : 0.35);
  }

  /** A deep frame-drum stroke: a sine that falls quickly, with a short dull slap. */
  private drum(when: number, vel: number): void {
    const ctx = this.ctx!;
    const o = ctx.createOscillator();
    o.type = "sine";
    o.frequency.setValueAtTime(120, when);
    o.frequency.exponentialRampToValueAtTime(46, when + 0.2);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, when);
    g.gain.exponentialRampToValueAtTime(0.34 * vel, when + 0.005);
    g.gain.exponentialRampToValueAtTime(0.0001, when + 0.42);
    o.connect(g).connect(this.lock);
    o.start(when);
    o.stop(when + 0.45);
    const n = ctx.createBufferSource();
    n.buffer = this.score.noiseBuffer;
    const lp = ctx.createBiquadFilter();
    lp.type = "lowpass";
    lp.frequency.value = 900;
    const ng = ctx.createGain();
    ng.gain.setValueAtTime(0.05 * vel, when);
    ng.gain.exponentialRampToValueAtTime(0.0001, when + 0.07);
    n.connect(lp).connect(ng).connect(this.lock);
    n.start(when, Math.random() * 1.5);
    n.stop(when + 0.09);
  }

  private bassNote(f: number, when: number, vel: number): void {
    const ctx = this.ctx!;
    const o = ctx.createOscillator();
    o.type = "triangle";
    o.frequency.value = f;
    const sub = ctx.createOscillator();
    sub.type = "sine";
    sub.frequency.value = f / 2;
    const lp = ctx.createBiquadFilter();
    lp.type = "lowpass";
    lp.frequency.value = 380;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, when);
    g.gain.exponentialRampToValueAtTime(0.45 * vel, when + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, when + SIXTEENTH * 4);
    o.connect(lp);
    sub.connect(lp);
    lp.connect(g).connect(this.lock);
    o.start(when);
    sub.start(when);
    o.stop(when + SIXTEENTH * 4.5);
    sub.stop(when + SIXTEENTH * 4.5);
  }

  /** The LOCKED IN drop: a falling sub and a swell of dust. */
  private drop(): void {
    const ctx = this.ctx!;
    const t = ctx.currentTime;
    const o = ctx.createOscillator();
    o.type = "sine";
    o.frequency.setValueAtTime(90, t);
    o.frequency.exponentialRampToValueAtTime(32, t + 1.1);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.55, t + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 1.3);
    o.connect(g).connect(this.score.musicBus);
    o.start(t);
    o.stop(t + 1.35);
    const n = ctx.createBufferSource();
    n.buffer = this.score.noiseBuffer;
    const f = ctx.createBiquadFilter();
    f.type = "lowpass";
    f.frequency.setValueAtTime(300, t);
    f.frequency.exponentialRampToValueAtTime(5200, t + 0.5);
    const ng = ctx.createGain();
    ng.gain.setValueAtTime(0.0001, t);
    ng.gain.exponentialRampToValueAtTime(0.07, t + 0.45);
    ng.gain.exponentialRampToValueAtTime(0.0001, t + 0.6);
    n.connect(f).connect(ng).connect(this.score.musicBus);
    n.start(t);
    n.stop(t + 0.65);
  }
}
