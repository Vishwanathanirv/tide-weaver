/**
 * Boons: at each border between realms you choose one of three. They change the run's rules (light, score, a second chance)
 * and never the physics, so ghosts and daily dunes stay exact. Journey rides only.
 */
export interface Boon {
  id: string;
  name: string;
  text: string;
}

export const BOONS: readonly Boon[] = [
  { id: "oil", name: "Lamp Oil", text: "Your light drains 12% slower." },
  { id: "ember", name: "Ember Tongue", text: "Everything scores 15% more." },
  { id: "kindle", name: "Kindled Landings", text: "Perfect dives return more light." },
  { id: "gleam", name: "Ring Gleam", text: "Rings return more light." },
  { id: "spare", name: "A Second Lamp", text: "When your light fails, it relights once, at nearly half." },
];

export const MAX_STACK = 3;

export class Boons {
  private n = new Map<string, number>();
  stack(id: string): number {
    return this.n.get(id) ?? 0;
  }
  add(id: string): void {
    if (id === "spare") this.n.set(id, 1);
    else if (this.stack(id) < MAX_STACK) this.n.set(id, this.stack(id) + 1);
  }
  clear(): void {
    this.n.clear();
  }
  get total(): number {
    let t = 0;
    for (const v of this.n.values()) t += v;
    return t;
  }
  offer(rand: () => number): Boon[] {
    const pool = BOONS.filter((b) => (b.id === "spare" ? this.stack(b.id) < 1 : this.stack(b.id) < MAX_STACK));
    for (let i = pool.length - 1; i > 0; i--) {
      const j = Math.floor(rand() * (i + 1));
      [pool[i], pool[j]] = [pool[j], pool[i]];
    }
    return pool.slice(0, 3);
  }
  readonly vessel = (): number => Math.pow(0.88, this.stack("oil"));
  readonly scoreMul = (): number => 1 + 0.15 * this.stack("ember");
  readonly landBonus = (): number => 0.04 * this.stack("kindle");
  readonly ringBonus = (): number => 0.06 * this.stack("gleam");
  readonly spare = (): number => this.stack("spare");
}
