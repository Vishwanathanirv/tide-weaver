import { describe, expect, it } from "vitest";
import { CAUGHT, GAP_MAX, GAP_START, HIDE_FOR, HUNT_FROM, REST, SEE, hunterStep, makeHunter, stateOf, threat, type Ride } from "../src/hunter";

const run = (h: ReturnType<typeof makeHunter>, seconds: number, ride: (t: number) => Ride) => {
  let last: ReturnType<typeof hunterStep> = null;
  for (let t = 0; t < seconds; t += 1 / 60) {
    const e = hunterStep(h, 1 / 60, ride(t));
    if (e) last = e;
    if (e === "caught" || e === "passed" || e === "escaped") break;
  }
  return last;
};
const ground = (speed: number): Ride => ({ x: HUNT_FROM + 500, speed, grounded: true, under: false });
const air = (speed: number): Ride => ({ x: HUNT_FROM + 500, speed, grounded: false, under: false });
const under = (speed: number): Ride => ({ x: HUNT_FROM + 500, speed, grounded: false, under: true });

describe("the Hunter", () => {
  it("waits until its distance, then starts a hunt at a safe gap", () => {
    const h = makeHunter();
    expect(hunterStep(h, 1 / 60, { x: HUNT_FROM - 1, speed: 900, grounded: true, under: false })).toBeNull();
    expect(h.active).toBe(false);
    expect(hunterStep(h, 1 / 60, { x: HUNT_FROM, speed: 900, grounded: true, under: false })).toBe("started");
    expect(h.gap).toBe(GAP_START);
    expect(stateOf(h)).toBe("away");
  });

  it("closes on a slow rider on the ground and catches them", () => {
    const h = makeHunter();
    hunterStep(h, 1 / 60, ground(700));
    expect(run(h, 60, () => ground(700))).toBe("caught");
    expect(h.gap).toBeLessThanOrEqual(CAUGHT);
  });

  it("falls back while the rider stays in the air, and loses them", () => {
    const h = makeHunter();
    hunterStep(h, 1 / 60, ground(900));
    expect(run(h, 60, () => air(900))).toBe("escaped");
    expect(h.active).toBe(false);
    expect(h.nextAt).toBeGreaterThan(HUNT_FROM + 500 + REST / 2);
  });

  it("cannot catch a fast rider on the ground", () => {
    const h = makeHunter();
    hunterStep(h, 1 / 60, ground(2200));
    expect(run(h, 20, () => ground(2200))).not.toBe("caught");
    expect(h.gap).toBeGreaterThan(GAP_START);
  });

  it("passes over a rider who stays under the surface, and never catches them there", () => {
    const h = makeHunter();
    hunterStep(h, 1 / 60, ground(700));
    h.gap = 200;
    expect(run(h, HIDE_FOR + 1, () => under(700))).toBe("passed");
    expect(h.active).toBe(false);
  });

  it("keeps a gap of at least 520 while the rider is under", () => {
    const h = makeHunter();
    hunterStep(h, 1 / 60, ground(700));
    h.gap = 150;
    hunterStep(h, 1 / 60, under(700));
    expect(h.gap).toBeGreaterThanOrEqual(520);
  });

  it("raises the threat as it closes, from nothing to everything", () => {
    const h = makeHunter();
    expect(threat(h)).toBe(0);
    h.active = true;
    let prev = -1;
    for (let gap = GAP_MAX; gap >= CAUGHT; gap -= 100) {
      h.gap = gap;
      const t = threat(h);
      expect(t).toBeGreaterThanOrEqual(prev);
      prev = t;
    }
    h.gap = SEE + 1;
    expect(threat(h)).toBe(0);
    h.gap = CAUGHT;
    expect(threat(h)).toBe(1);
  });

  it("names how close it is", () => {
    const h = makeHunter();
    h.active = true;
    const at = (gap: number) => {
      h.gap = gap;
      return stateOf(h);
    };
    expect([at(3000), at(2000), at(1000), at(300)]).toEqual(["away", "stalk", "chase", "near"]);
  });
});
