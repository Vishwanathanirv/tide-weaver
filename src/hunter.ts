/**
 * The Hunter: something that tracks you by the vibration of your board.
 *
 * It follows a gap behind you. It hears the ground: while you ride on it, it speeds up to your
 * pace and a little beyond; while you are in the air it hears nothing and falls back; while you
 * are under the surface it loses you, and if you stay down long enough it passes over. Ride slow
 * and it gains; stay in the air and it drifts away. If the gap closes to nothing, it has you.
 *
 * Pure rules with no clock and no randomness: a hunt starts at a distance and everything after is
 * a function of how you ride. The physics never reads any of this.
 */

import { MASTER_CONFIG } from "./config";

/** First hunt, in world units (1.2 km). */
export const HUNT_FROM = MASTER_CONFIG.hunter.from;
export const GAP_START = 3200;
export const GAP_MAX = 4400;
/** It can be seen, and heard, inside this gap. */
export const SEE = 2400;
export const NEAR = 700;
export const CAUGHT = 110;
/** Seconds under the surface before it passes over you. */
export const HIDE_FOR = 3.2;
/** Distance between the end of one hunt and the start of the next. */
export const REST = 14000;

export interface Hunter {
  active: boolean;
  /** How far behind you it is. */
  gap: number;
  /** How fast it is moving, in units a second. */
  speed: number;
  /** Seconds you have been out of its hearing under the surface. */
  hidden: number;
  /** Where the next hunt begins. */
  nextAt: number;
}

export const makeHunter = (): Hunter => ({ active: false, gap: GAP_MAX, speed: 0, hidden: 0, nextAt: HUNT_FROM });

export interface Ride {
  x: number;
  speed: number;
  grounded: boolean;
  under: boolean;
  /** An Echo is out: it chases a sound that is not you. */
  lure?: boolean;
}

export type HuntEvent = "started" | "passed" | "escaped" | "caught" | null;

export type HunterState = "away" | "stalk" | "chase" | "near";

export function stateOf(h: Hunter): HunterState {
  if (!h.active || h.gap > SEE) return "away";
  if (h.gap > 1400) return "stalk";
  if (h.gap > NEAR) return "chase";
  return "near";
}

/** 0 when it is far, 1 when it has you: drives the vignette, the rumble and the heartbeat. */
export function threat(h: Hunter): number {
  if (!h.active || h.gap >= SEE) return 0;
  const t = (SEE - h.gap) / (SEE - CAUGHT);
  return Math.min(1, Math.max(0, t)) ** 1.3;
}

export function hunterStep(h: Hunter, dt: number, p: Ride): HuntEvent {
  if (!h.active) {
    if (p.x < h.nextAt) return null;
    h.active = true;
    h.gap = GAP_START;
    h.speed = p.speed * 0.8;
    h.hidden = 0;
    return "started";
  }
  // What it hears: the ground carries you, the air does not, the sand hides you.
  let target = p.under ? 0.25 * p.speed : p.grounded ? 0.78 * p.speed + 420 : 0.3 * p.speed;
  if (p.lure) target *= 0.3;
  h.speed += (target - h.speed) * Math.min(1, dt * 2.2);
  h.gap += (p.speed - h.speed) * dt;
  if (p.under) {
    h.hidden += dt;
    if (h.gap < 520) h.gap = 520;
  } else {
    h.hidden = Math.max(0, h.hidden - dt * 2);
  }
  if (h.hidden >= HIDE_FOR) {
    h.active = false;
    h.nextAt = p.x + REST;
    return "passed";
  }
  if (h.gap >= GAP_MAX) {
    h.active = false;
    h.nextAt = p.x + REST * 0.85;
    return "escaped";
  }
  if (h.gap <= CAUGHT && !p.under) return "caught";
  return null;
}
