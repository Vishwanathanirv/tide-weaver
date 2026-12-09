/**
 * Daily streak: playing on consecutive days builds it. Every third day in a row earns one Streak Freeze
 * (at most two kept); a missed single day spends a freeze instead of breaking the streak. Pure, local only.
 */
export interface Streak {
  last: string;
  days: number;
  freezes: number;
}

export const NO_STREAK: Streak = { last: "", days: 0, freezes: 0 };
export const MAX_FREEZES = 2;

const dayNum = (d: string): number => {
  const [y, m, dd] = d.split("-").map(Number);
  return Math.floor(Date.UTC(y, m - 1, dd) / 86400000);
};

/** The streak after playing on `today` (yyyy-mm-dd). Same day twice changes nothing. */
export function advance(s: Streak, today: string): Streak {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(today)) return s;
  if (!s.last) return { last: today, days: 1, freezes: 0 };
  const gap = dayNum(today) - dayNum(s.last);
  if (gap <= 0) return s;
  let days = s.days;
  let freezes = s.freezes;
  if (gap === 1) days++;
  else if (gap === 2 && freezes > 0) {
    freezes--;
    days++;
  } else days = 1;
  if (days > s.days && days % 3 === 0) freezes = Math.min(MAX_FREEZES, freezes + 1);
  return { last: today, days, freezes };
}

const KEY = "ww.streak";
export function loadStreak(): Streak {
  try {
    const r = JSON.parse(localStorage.getItem(KEY) ?? "null") as Partial<Streak> | null;
    if (r && typeof r.last === "string" && Number.isFinite(r.days) && Number.isFinite(r.freezes)) {
      return { last: r.last, days: Math.max(0, Math.floor(r.days!)), freezes: Math.max(0, Math.min(MAX_FREEZES, Math.floor(r.freezes!))) };
    }
  } catch {
    /* fall through */
  }
  return NO_STREAK;
}
export function saveStreak(s: Streak): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(s));
  } catch {
    /* private mode: the streak lives for the session */
  }
}
