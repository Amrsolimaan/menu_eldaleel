/**
 * Opening hours and time windows (plan §1.2, §9.2, G-23, G-31, D-1).
 * Everything is evaluated on the venue clock: `place.tz` (Appendix A default
 * `Africa/Cairo`). Ranges with `to <= from` run overnight into the next day
 * (e.g. 18:00–02:00). A weekday without ranges is closed; a menu without
 * `hours` shows no open-now state at all (D-1: no fake "open now").
 */
import type { Hours, TimeWindow } from './types';

export type VenueClock = { day: number; minutes: number };

const formatters = new Map<string, Intl.DateTimeFormat>();
const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

/** Weekday (0 = Sunday) and minutes since midnight on the venue clock. */
export function venueClock(tz: string, now = Date.now()): VenueClock {
  let f = formatters.get(tz);
  if (!f) {
    try {
      f = new Intl.DateTimeFormat('en-US', { timeZone: tz, weekday: 'short', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
    } catch {
      f = new Intl.DateTimeFormat('en-US', { timeZone: 'Africa/Cairo', weekday: 'short', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
    }
    formatters.set(tz, f);
  }
  const parts = Object.fromEntries(f.formatToParts(new Date(now)).map((p) => [p.type, p.value]));
  return { day: Math.max(0, DAYS.indexOf(parts.weekday)), minutes: (+parts.hour % 24) * 60 + +parts.minute };
}

export const toMinutes = (hhmm: string): number => +hhmm.slice(0, 2) * 60 + +hhmm.slice(3, 5);

/** Is `clock` inside a range that starts on `day` (overnight ranges spill into the next day)? */
function inRange(clock: VenueClock, day: number, from: number, to: number): { inside: boolean; endsAt: number } {
  const overnight = to <= from;
  if (clock.day === day && clock.minutes >= from && (overnight || clock.minutes < to)) return { inside: true, endsAt: to };
  if (overnight && clock.day === (day + 1) % 7 && clock.minutes < to) return { inside: true, endsAt: to };
  return { inside: false, endsAt: to };
}

export type OpenState =
  | { known: false }
  | { known: true; open: true; closesAt: string }
  | { known: true; open: false; opensAt: string | null; opensDay: number | null };

/** Open-now state from the published hours (`known: false` when no hours are published). */
export function openState(hours: Hours | null, tz: string, now = Date.now()): OpenState {
  if (!hours) return { known: false };
  const clock = venueClock(tz, now);
  for (const day of [(clock.day + 6) % 7, clock.day]) {
    for (const r of hours[day] ?? []) {
      if (inRange(clock, day, toMinutes(r.from), toMinutes(r.to)).inside) return { known: true, open: true, closesAt: r.to };
    }
  }
  // next opening: later today, else the next day with ranges (within a week)
  for (let i = 0; i < 7; i++) {
    const day = (clock.day + i) % 7;
    const next = (hours[day] ?? [])
      .map((r) => r.from)
      .filter((f) => i > 0 || toMinutes(f) > clock.minutes)
      .sort()[0];
    if (next) return { known: true, open: false, opensAt: next, opensDay: day };
  }
  return { known: true, open: false, opensAt: null, opensDay: null };
}

/** Ranges of one weekday (empty = closed). */
export const rangesOf = (hours: Hours | null, day: number) => hours?.[day] ?? [];

/**
 * `visible_windows` (categories, items): absent / empty = always visible;
 * otherwise visible while the venue clock is inside any window. A window
 * without `from`/`to` covers the whole day; `days` absent = every day.
 */
export function windowActive(windows: TimeWindow[] | null, tz: string, now = Date.now()): boolean {
  if (!windows || !windows.length) return true;
  const clock = venueClock(tz, now);
  return windows.some((w) => {
    const from = w.from ? toMinutes(w.from) : 0;
    const to = w.to ? toMinutes(w.to) : 24 * 60;
    const days = w.days ?? [0, 1, 2, 3, 4, 5, 6];
    if (from === 0 && to === 24 * 60) return days.includes(clock.day);
    return days.some((d) => inRange(clock, d, from, to === 24 * 60 ? 0 : to).inside);
  });
}
