import { botInputs, botPitch, createBot, type Bot } from './bot.ts';
import { clamp } from './field.ts';
import { makePitch, type Pitch, type PitchKind } from './pitch.ts';
import { createPlay, stepPlay, type Outcome, type PlayState } from './play.ts';
import { bell, createRng, nextFloat, type Rng } from './rng.ts';
import type { Pitcher, Side } from './teams.ts';
import { TICK, TUNE } from './tuning.ts';

/** What the player can choose. `eye` is added to their hitters, `skill` is how well the other side hits, `stray` how far their own pitches miss, `help` how soon a throw is made for them. */
export const LEVELS = {
  easy: { eye: 3, pace: 0.88, skill: 0.82, stray: 0.7, help: 0.35 },
  normal: { eye: 0, pace: 1, skill: 1, stray: 1, help: 0.9 },
  hard: { eye: -2, pace: 1.1, skill: 1.13, stray: 1.25, help: 1.7 },
} as const;
export type Level = keyof typeof LEVELS;

export interface Line { atBats: number; runs: number; hits: number; homers: number; batted: number; walks: number; strikeouts: number; steals: number }
export const newLine = (): Line => ({ atBats: 0, runs: 0, hits: 0, homers: 0, batted: 0, walks: 0, strikeouts: 0, steals: 0 });
export interface Mound { at: number; thrown: number; used: number[] }
export interface Match {
  rng: Rng; /** Side 0 is the player, who is at home and bats last. */ sides: [Side, Side];
  innings: number; inning: number; half: 'top' | 'bottom';
  outs: number; balls: number; strikes: number; /** Who is on first, second and third, by place in the order. */ bases: (number | null)[];
  score: [number, number]; hits: [number, number]; errors: [number, number]; /** Runs in each inning; null if that half was not played. */ byInning: [number | null, number | null][];
  /** Whose turn it is to bat, by place in the order. */ next: [number, number]; lines: [Line[], Line[]]; pitches: [number, number]; /** Who is pitching for each side, how much they have thrown, and everybody used so far. Place 0 is the starter. */ mound: [Mound, Mound]; pace: number; level: Level; over: boolean;
  /** The last kind of pitch each side threw, and how many in a row. */ streak: [{ kind: PitchKind | null; n: number }, { kind: PitchKind | null; n: number }];
}
export function createMatch(seed: number, sides: [Side, Side], innings = 3, pace = 1, level: Level = 'normal'): Match {
  return { rng: createRng(seed), sides, innings, inning: 1, half: 'top', outs: 0, balls: 0, strikes: 0, bases: [null, null, null], score: [0, 0], hits: [0, 0], errors: [0, 0], byInning: [[null, 0]], next: [0, 0], lines: [sides[0].lineup.map(newLine), sides[1].lineup.map(newLine)], pitches: [0, 0], mound: [{ at: 0, thrown: 0, used: [0] }, { at: 0, thrown: 0, used: [0] }], pace, level, over: false, streak: [{ kind: null, n: 0 }, { kind: null, n: 0 }] };
}
export const batting = (m: Match): 0 | 1 => (m.half === 'top' ? 1 : 0);
export const fielding = (m: Match): 0 | 1 => (m.half === 'top' ? 0 : 1);
/** How the computer hits: only the other side changes with the level. */
export const batSkill = (m: Match) => (batting(m) === 1 ? LEVELS[m.level].skill : 1);
/** The starter, then the bullpen. */
export const staff = (s: Side): readonly Pitcher[] => [s.pitcher, ...s.bullpen];
export const pitcherOf = (m: Match, side: 0 | 1): Pitcher => staff(m.sides[side])[m.mound[side].at]!;
/** How many pitches somebody has in them. Longer games allow for more. */
export const limitOf = (m: Match, p: Pitcher) => Math.round(((TUNE.tiredFrom + p.stamina * TUNE.tiredPer) * Math.max(3, m.innings)) / 3);
/** How tired whoever is pitching is: 0 until their limit, then one more with each pitch. */
export const tiredness = (m: Match, side: 0 | 1 = 0) => Math.max(0, m.mound[side].thrown - limitOf(m, pitcherOf(m, side)));
/** Brings somebody in. Nobody who has pitched can come back. */
export function changePitcher(m: Match, side: 0 | 1, at: number): boolean {
  const d = m.mound[side]; if (m.over || fielding(m) !== side || !staff(m.sides[side])[at] || d.used.includes(at)) return false;
  m.mound[side] = { at, thrown: 0, used: [...d.used, at] }; m.streak[side] = { kind: null, n: 0 }; return true;
}
/** The computer brings in the next arm between batters, once this one is worn out. */
function manage(m: Match, side: 0 | 1) { if (m.balls || m.strikes || tiredness(m, side) < 3) return; const at = staff(m.sides[side]).findIndex((_, i) => !m.mound[side].used.includes(i)); if (at > 0) changePitcher(m, side, at); }
/** Sets up the next pitch. Without one given, the computer chooses it. `person` means the player fields. */
export function nextPlay(m: Match, pitch?: Pitch, person = false): PlayState {
  const us = batting(m), them = fielding(m); if (!person) manage(m, them);
  const bat = m.sides[us], field = m.sides[them], slot = m.next[us], p = pitcherOf(m, them), worn = tiredness(m, them), arm = { ...p, speed: Math.max(1, p.speed - worn * TUNE.tiredSpeed), control: Math.max(1, p.control - worn * TUNE.tiredControl) };
  const thrown = pitch ?? botPitch(m.rng, arm, m.balls, m.strikes, us === 0 ? m.pace * LEVELS[m.level].pace : 1), who = bat.lineup[slot]!;
  return createPlay({
    rng: createRng(Math.floor(nextFloat(m.rng) * 2 ** 31)), pitch: thrown, arm, hitter: us === 0 ? { ...who, contact: who.contact + LEVELS[m.level].eye } : who, batter: slot, help: person ? LEVELS[m.level].help : -1, seen: seenBefore(m, thrown.kind), balls: m.balls, strikes: m.strikes, outs: m.outs,
    on: m.bases.map((b) => (b === null ? null : { slot: b, speed: bat.lineup[b]!.speed })),
    fielders: Array.from({ length: 9 }, (_, i) => field.lineup.find((x) => x.pos === i) ?? { speed: 4, fielding: 5, arm: 6 }),
  });
}
const seenBefore = (m: Match, kind: PitchKind) => { const k = m.streak[fielding(m)]; return k.kind === kind ? k.n : 0; };
/**
 * The player throws. `x` and `z` are where they aimed and `ring` how open the ring was: 0 closed, 1 wide open.
 * The pitch strays by more with a wide ring, a wild or tired arm, or a breaking ball.
 */
export function throwPitch(m: Match, s: PlayState, kind: PitchKind, x: number, z: number, ring: number) {
  if (s.phase !== 'windup' || s.help < 0) return;
  const q = Number.isFinite(ring) ? clamp(ring, 0, 1) : 1, stray = ((TUNE.strayBest + TUNE.strayRing * q * q) * (1.3 - s.arm.control * 0.055) * (kind === 'fastball' ? 0.9 : 1.1) + tiredness(m) * TUNE.tired) * LEVELS[m.level].stray;
  s.pitch = makePitch(kind, clamp(x, -0.6, 0.6) + bell(s.rng) * stray, clamp(z, 0.15, 1.5) + bell(s.rng) * stray, s.arm);
  s.seen = seenBefore(m, kind); s.tick = Math.round((TUNE.windup - 0.85) / TICK);
}
export type Result = 'ball' | 'called' | 'swinging' | 'foul' | 'walk' | 'strikeout' | 'single' | 'double' | 'triple' | 'homer' | 'out' | 'double play' | 'error' | 'choice';
/** What a pitch did to the game. */
export interface Report { result: Result; outcome: Outcome; slot: number; side: 0 | 1; runs: number; /** The batter is done. */ done: boolean; /** The half inning is over. */ sides: boolean; walkOff: boolean }

function score(m: Match, side: 0 | 1, who: readonly number[], batter: number | null) {
  const inning = m.byInning.at(-1)!;
  for (const slot of who) { m.score[side]++; inning[side] = (inning[side] ?? 0) + 1; m.lines[side][slot]!.runs++; if (batter !== null) m.lines[side][batter]!.batted++; }
}
export function playFinished(m: Match, s: PlayState): Report {
  const o = s.outcome!, side = batting(m), slot = s.batter, line = m.lines[side][slot]!, runsBefore = m.score[side]; m.pitches[1 - side]!++; m.mound[1 - side]!.thrown++;
  const k = m.streak[1 - side]!; if (k.kind === s.pitch.kind) k.n++; else { k.kind = s.pitch.kind; k.n = 1; }
  let result: Result, done = true;
  if (o.type !== 'live') {
    result = o.type;
    if (o.type === 'ball') m.balls++; else if (o.type !== 'foul' || m.strikes < 2) m.strikes++;
    if (m.balls === 4) {
      result = 'walk'; line.walks++;
      // Only those with somebody behind them move up
      const b = m.bases; let push: number | null = slot; for (let i = 0; i < 3 && push !== null; i++) { const was: number | null = b[i]!; b[i] = push; push = was; } if (push !== null) score(m, side, [push], slot);
    } else if (m.strikes === 3) { result = 'strikeout'; line.strikeouts++; line.atBats++; m.outs++; } else done = false;
    if (o.steal) { m.bases = [...o.steal.bases]; m.outs += o.steal.outs.length; for (const x of o.steal.stolen) m.lines[side][x]!.steals++; score(m, side, o.steal.runs, null); }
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
export function simulate(m: Match, s: PlayState, bot: Bot = createBot(s.rng.s, batSkill(m))): Report { while (!s.outcome) stepPlay(s, botInputs(bot, s, m.balls, m.strikes)); return playFinished(m, s); }
/** Plays the rest of this half inning with the computer on both sides, and says what happened. */
export function simulateHalf(m: Match): Report[] { const out: Report[] = []; do out.push(simulate(m, nextPlay(m))); while (!out.at(-1)!.sides && !m.over); return out; }
