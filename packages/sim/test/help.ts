import { AWAY_NINE, createMatch, createPlay, createRng, HOME_NINE, makePitch, stepPlay, type Match, type PlayInput, type PlayState } from '../src/index.ts';
import { fly } from '../src/flight.ts';

export const game = (seed = 1, innings = 3): Match => createMatch(seed, [HOME_NINE, AWAY_NINE], innings);
/** A play with the ball already struck, so that a test chooses exactly where it goes. */
export function struck(v: { vx: number; vy: number; vz: number }, on: readonly number[] = [], outs = 0, seed = 3): PlayState {
  const s = createPlay({ rng: createRng(seed), pitch: makePitch('fastball', 0, 0.8, HOME_NINE.pitcher), arm: HOME_NINE.pitcher, hitter: { contact: 5, power: 5, speed: 5, bats: 'R' }, batter: 0, on: [1, 2, 3].map((b) => (on.includes(b) ? { slot: b, speed: 5 } : null)), outs, fielders: Array.from({ length: 9 }, () => ({ speed: 6, fielding: 11, arm: 6 })) });
  s.swing = { off: 0, timing: 'perfect', quality: 1, contact: v }; s.swungAt = 1; return s;
}
export function finish(s: PlayState, each?: (s: PlayState) => readonly PlayInput[]) { for (let i = 0; i < 4000 && !s.outcome; i++) stepPlay(s, each?.(s) ?? []); return s; }
export const live = (s: PlayState) => { if (s.outcome?.type !== 'live') throw new Error(`expected a ball in play, got ${s.outcome?.type}`); return s.outcome; };
export const lands = (v: { vx: number; vy: number; vz: number }) => fly({ x: 0, y: 0.4, z: 0.8 }, v);
