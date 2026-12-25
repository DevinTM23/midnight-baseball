import { botInputs, botPitch, createBot, type Bot } from './bot.ts';
import type { Pitch } from './pitch.ts';
import { createPlay, stepPlay, type Outcome, type PlayState } from './play.ts';
import { createRng, nextFloat, type Rng } from './rng.ts';
import type { Side } from './teams.ts';

export interface Line { atBats: number; runs: number; hits: number; homers: number; batted: number; walks: number; strikeouts: number }
export const newLine = (): Line => ({ atBats: 0, runs: 0, hits: 0, homers: 0, batted: 0, walks: 0, strikeouts: 0 });
export interface Match {
  rng: Rng; /** Side 0 is the player, who is at home and bats last. */ sides: [Side, Side];
  innings: number; inning: number; half: 'top' | 'bottom';
  outs: number; balls: number; strikes: number; /** Who is on first, second and third, by place in the order. */ bases: (number | null)[];
  score: [number, number]; hits: [number, number]; errors: [number, number]; /** Runs in each inning; null if that half was not played. */ byInning: [number | null, number | null][];
  /** Whose turn it is to bat, by place in the order. */ next: [number, number]; lines: [Line[], Line[]]; pitches: [number, number]; pace: number; over: boolean;
}
export function createMatch(seed: number, sides: [Side, Side], innings = 3, pace = 1): Match {
  return { rng: createRng(seed), sides, innings, inning: 1, half: 'top', outs: 0, balls: 0, strikes: 0, bases: [null, null, null], score: [0, 0], hits: [0, 0], errors: [0, 0], byInning: [[null, 0]], next: [0, 0], lines: [sides[0].lineup.map(newLine), sides[1].lineup.map(newLine)], pitches: [0, 0], pace, over: false };
}
export const batting = (m: Match): 0 | 1 => (m.half === 'top' ? 1 : 0);
export const fielding = (m: Match): 0 | 1 => (m.half === 'top' ? 0 : 1);
/** Sets up the next pitch. Without one given, the computer chooses it. */
export function nextPlay(m: Match, pitch?: Pitch): PlayState {
  const us = batting(m), bat = m.sides[us], field = m.sides[1 - us]!, slot = m.next[us], arm = field.pitcher;
  const thrown = pitch ?? botPitch(m.rng, arm, m.balls, m.strikes, us === 0 ? m.pace : 1);
  return createPlay({
    rng: createRng(Math.floor(nextFloat(m.rng) * 2 ** 31)), pitch: thrown, arm, hitter: bat.lineup[slot]!, batter: slot, outs: m.outs,
    on: m.bases.map((b) => (b === null ? null : { slot: b, speed: bat.lineup[b]!.speed })),
    fielders: Array.from({ length: 9 }, (_, i) => field.lineup.find((x) => x.pos === i) ?? { speed: 4, fielding: 5, arm: 6 }),
  });
}
export type Result = 'ball' | 'called' | 'swinging' | 'foul' | 'walk' | 'strikeout' | 'single' | 'double' | 'triple' | 'homer' | 'out' | 'double play' | 'error' | 'choice';
/** What a pitch did to the game. */
export interface Report { result: Result; outcome: Outcome; slot: number; side: 0 | 1; runs: number; /** The batter is done. */ done: boolean; /** The half inning is over. */ sides: boolean; walkOff: boolean }

function score(m: Match, side: 0 | 1, who: readonly number[], batter: number | null) {
  const inning = m.byInning.at(-1)!;
  for (const slot of who) { m.score[side]++; inning[side] = (inning[side] ?? 0) + 1; m.lines[side][slot]!.runs++; if (batter !== null) m.lines[side][batter]!.batted++; }
}
export function playFinished(m: Match, s: PlayState): Report {
  const o = s.outcome!, side = batting(m), slot = s.batter, line = m.lines[side][slot]!, runsBefore = m.score[side]; m.pitches[1 - side]!++;
  let result: Result, done = true;
  if (o.type !== 'live') {
    result = o.type;
    if (o.type === 'ball') m.balls++; else if (o.type !== 'foul' || m.strikes < 2) m.strikes++;
    if (m.balls === 4) {
      result = 'walk'; line.walks++;
      // Only those with somebody behind them move up
      const b = m.bases; let push: number | null = slot; for (let i = 0; i < 3 && push !== null; i++) { const was: number | null = b[i]!; b[i] = push; push = was; } if (push !== null) score(m, side, [push], slot);
    } else if (m.strikes === 3) { result = 'strikeout'; line.strikeouts++; line.atBats++; m.outs++; } else done = false;
  } else {
    m.bases = [...o.bases]; m.outs += o.outs.length;
    // With the winning run home nothing after it counts, except on a home run
    let runs = o.runs; const need = m.score[1] - m.score[0] + 1; if (side === 0 && m.inning >= m.innings && !o.homer && runs.length > need && need > 0) runs = runs.slice(0, need);
    score(m, side, runs, o.error || o.outs.length > 1 ? null : slot);
    const sacrifice = o.outs.length === 1 && o.outs[0]!.how === 'fly' && runs.length > 0; if (!sacrifice) line.atBats++;
    if (o.hit) { line.hits++; m.hits[side]++; if (o.homer) line.homers++; } if (o.error) m.errors[1 - side]!++;
    result = o.hit === 4 ? 'homer' : o.hit === 3 ? 'triple' : o.hit === 2 ? 'double' : o.hit === 1 ? 'single' : o.outs.length > 1 ? 'double play' : o.error && o.batterBase ? 'error' : o.batterBase ? 'choice' : 'out';
  }
  if (done) { m.next[side] = (slot + 1) % 9; m.balls = m.strikes = 0; }
  const runs = m.score[side] - runsBefore, last = m.inning >= m.innings, walkOff = side === 0 && last && m.score[0] > m.score[1];
  let sides = false;
  if (walkOff) m.over = true;
  else if (m.outs >= 3) { sides = true; turnOver(m, last); }
  return { result, outcome: o, slot, side, runs, done, sides, walkOff };
}
function turnOver(m: Match, last: boolean) {
  m.outs = m.balls = m.strikes = 0; m.bases = [null, null, null];
  if (m.half === 'top') { if (last && m.score[0] > m.score[1]) { m.over = true; return; } m.half = 'bottom'; m.byInning.at(-1)![0] = 0; }
  else { if (last && m.score[0] !== m.score[1]) { m.over = true; return; } m.half = 'top'; m.inning++; m.byInning.push([null, 0]); }
  // Extra innings start with whoever made the last out on second
  if (m.inning > m.innings) m.bases[1] = (m.next[batting(m)] + 8) % 9;
}
/** Lets the computer play out one pitch. */
export function simulate(m: Match, s: PlayState, bot: Bot = createBot(s.rng.s)): Report { while (!s.outcome) stepPlay(s, botInputs(bot, s, m.balls, m.strikes)); return playFinished(m, s); }
/** Plays the rest of this half inning with the computer on both sides, and says what happened. */
export function simulateHalf(m: Match): Report[] { const out: Report[] = []; do out.push(simulate(m, nextPlay(m))); while (!out.at(-1)!.sides && !m.over); return out; }
