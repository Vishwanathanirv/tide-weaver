/**
 * Motion helpers: easing curves, a critically damped follower and a springy one. Visual only; the
 * physics never reads any of this.
 */

export const clamp01 = (t: number): number => (t < 0 ? 0 : t > 1 ? 1 : t);

export const outCubic = (t: number): number => 1 - Math.pow(1 - clamp01(t), 3);
export const inOutCubic = (t: number): number => {
  t = clamp01(t);
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
};
export const inOutSine = (t: number): number => -(Math.cos(Math.PI * clamp01(t)) - 1) / 2;
export const outExpo = (t: number): number => (t >= 1 ? 1 : 1 - Math.pow(2, -10 * clamp01(t)));
/** Overshoots a little, then settles: for pops. */
export const outBack = (t: number): number => {
  const c1 = 1.70158;
  const c3 = c1 + 1;
  const u = clamp01(t) - 1;
  return 1 + c3 * u * u * u + c1 * u * u;
};
export const outElastic = (t: number): number => {
  t = clamp01(t);
  if (t === 0 || t === 1) return t;
  return Math.pow(2, -9 * t) * Math.sin(((t * 10 - 0.75) * (2 * Math.PI)) / 3) + 1;
};

/** Frame-rate independent exponential approach: the share of the gap closed in dt at `rate`. */
export const approach = (dt: number, rate: number): number => 1 - Math.exp(-Math.max(0, dt) * rate);

/**
 * A critically damped follower (the smooth-damp of Unity and others). Unlike an exponential
 * ease it has a velocity, so a moving target never makes it jerk: the camera uses it.
 */
export class Damp {
  v = 0;
  constructor(public x = 0) {}
  step(target: number, dt: number, smoothTime: number): number {
    if (dt <= 0) return this.x;
    const omega = 2 / Math.max(0.0001, smoothTime);
    const e = 1 / (1 + omega * dt + 0.48 * omega * omega * dt * dt + 0.235 * omega * omega * omega * dt * dt * dt);
    const dx = this.x - target;
    const t = (this.v + omega * dx) * dt;
    this.v = (this.v - omega * t) * e;
    this.x = target + (dx + t) * e;
    return this.x;
  }
  snap(x: number): void {
    this.x = x;
    this.v = 0;
  }
}

/** A damped spring that overshoots: for pops and kicks. */
export class Spring {
  v = 0;
  constructor(public x = 0, public stiffness = 220, public damping = 17) {}
  step(target: number, dt: number): number {
    // Sub-step so a long frame never makes it blow up.
    const n = Math.max(1, Math.ceil(dt / 0.008));
    const h = dt / n;
    for (let i = 0; i < n; i++) {
      this.v += ((target - this.x) * this.stiffness - this.v * this.damping) * h;
      this.x += this.v * h;
    }
    return this.x;
  }
  kick(v: number): void {
    this.v += v;
  }
}

/** Smooth value noise in -1..1 from a few sines: a shake that flows instead of flickering. */
export const flow = (t: number, seed = 0): number => (Math.sin(t * 17.3 + seed * 7.1) * 0.5 + Math.sin(t * 29.7 + seed * 3.3) * 0.3 + Math.sin(t * 43.1 + seed * 1.7) * 0.2);
