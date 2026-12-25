import { BASE_GAP, onPath, type Point } from './field.ts';
import { TUNE } from './tuning.ts';

/** `s` is how far round they are: 0 home, 1 first, 4 scored. `from` is the base they began on; `goal` is where they are heading. */
export interface Runner { slot: number; from: number; s: number; goal: number; speed: number; out: boolean; scored: boolean; /** Has to go back to `from` first, after a catch. */ back: boolean; /** Seconds before they get going. */ wait: number; /** Base they were told to run to, or 0. */ wish: number; /** Told to stay where they are heading. */ held: boolean }

export const newRunner = (slot: number, from: number, rating: number): Runner => ({ slot, from, s: from, goal: from, speed: TUNE.legs + rating * TUNE.legsPer, out: false, scored: false, back: false, wait: from ? 0.1 : TUNE.batterStart, wish: 0, held: false });
export const alive = (r: Runner) => !r.out && !r.scored;
export const place = (r: Runner): Point => onPath(r.s);
export const timeTo = (r: Runner, base: number) => r.wait + (Math.abs(base - r.s) * BASE_GAP) / r.speed;
export const settled = (r: Runner) => r.s === r.goal && Number.isInteger(r.s) && r.s > 0 && !r.back;
/** The base somebody is on the way to right now. */
export const nextBase = (r: Runner) => (r.goal > r.s ? Math.floor(r.s) + 1 : Math.ceil(r.s) - 1);
/** Runners from the lead one back. */
export const byLead = (rs: readonly Runner[]) => rs.filter(alive).sort((a, b) => b.from - a.from);
/** Everybody behind them, down to the batter, is still running, so they cannot stay. */
export function forced(rs: readonly Runner[], r: Runner): boolean {
  if (r.back || r.s >= r.from + 1) return false;
  for (let b = 0; b < r.from; b++) if (!rs.some((o) => o.from === b && !o.out)) return false;
  return true;
}
