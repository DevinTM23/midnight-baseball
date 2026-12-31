import { describe, expect, test } from 'vitest';
import { changePitcher, createPlay, createRng, happened, HOME_NINE, limitOf, makePitch, nextPlay, pitcherOf, pitchTime, playFinished, sideOf, staff, stealers, TEAMS, tiredness, TUNE, type Match, type PlayState } from '../src/index.ts';
import { finish, game } from './help.ts';

interface Set { on?: number[]; speed?: number; outs?: number; balls?: number; strikes?: number; strike?: boolean; help?: number; seed?: number }
const pitch = ({ on = [1], speed = 6, outs = 0, balls = 0, strikes = 0, strike = true, help, seed = 3 }: Set = {}) => createPlay({ rng: createRng(seed), pitch: makePitch('curveball', 0, strike ? 0.8 : 1.7, HOME_NINE.pitcher), arm: HOME_NINE.pitcher, hitter: { contact: 5, power: 5, speed: 5, bats: 'R' }, batter: 0, on: [1, 2, 3].map((b) => (on.includes(b) ? { slot: b, speed } : null)), outs, balls, strikes, ...(help === undefined ? {} : { help }), fielders: Array.from({ length: 9 }, () => ({ speed: 6, fielding: 11, arm: 6 })) });
/** Calls for a steal once, this many seconds before the ball is thrown. */
const run = (s: PlayState, before: number = TUNE.legLift, base = 0) => { let sent = false, threw = false; finish(s, (x) => { if (!sent && pitchTime(x) >= -before) { sent = true; return [{ action: 'steal' }]; } if (base && !threw && x.pitched) { threw = true; return [{ action: 'throw', base }]; } return []; }); const o = s.outcome!; return o.type === 'live' ? undefined : o.steal; };

describe('stealing', () => {
  test('a quick runner with a good jump on a curveball takes second', () => { expect(run(pitch({ speed: 9 }))).toMatchObject({ stolen: [1], outs: [], bases: [null, 1, null] }); });
  test('a slow runner who goes too early is thrown out', () => { const s = pitch({ speed: 1 }), r = run(s, 1.1); expect(happened(s, 'slow')).toBe(true); expect(r).toMatchObject({ stolen: [], outs: [{ slot: 1, how: 'tag', base: 2 }], bases: [null, null, null] }); });
  test('only into an empty base, both go with two on, and never home', () => { const who = (...on: number[]) => stealers(pitch({ on }).runners).map((r) => r.from); expect([who(), who(1), who(2), who(1, 2), who(1, 3), who(3), who(2, 3), who(1, 2, 3)]).toEqual([[], [1], [2], [2, 1], [1], [], [], []]); });
  test('a runner on third stays put while somebody steals second', () => { expect(run(pitch({ on: [1, 3], speed: 9 }))?.bases).toEqual([null, 1, 3]); });
  test('ball four just moves them up, and strike three for the third out ends it', () => { expect(run(pitch({ balls: 3, strike: false }))).toBeUndefined(); expect(run(pitch({ outs: 2, strikes: 2 }))).toBeUndefined(); });
  test('with a person in the field, a slow runner is out only if they throw to the right base', () => { expect(run(pitch({ speed: 1, help: 99 }), 1.1, 2)?.outs).toHaveLength(1); expect(run(pitch({ speed: 1, help: 99 }), 1.1)?.stolen).toEqual([1]); expect(run(pitch({ speed: 1, help: 99 }), 1.1, 3)?.stolen).toEqual([1]); });
  test('hit and run: they keep going on a ball in play', () => { const s = pitch(); s.swing = { off: 0, timing: 'perfect', quality: 1, contact: { vx: -11, vy: 26, vz: -1 } }; s.swungAt = 1; expect(run(s)).toBeUndefined(); expect(s.outcome!.type).toBe('live'); expect(s.runners.find((r) => r.from === 1)!.s).toBeGreaterThanOrEqual(2); });
  const settle = (m: Match, o: Set) => { m.bases = [1, null, null]; m.balls = o.balls ?? 0; m.strikes = o.strikes ?? 0; m.outs = o.outs ?? 0; const s = pitch(o); run(s, o.speed === 1 ? 1.1 : undefined); return playFinished(m, s); };
  test('the game records it: bases, credit, and strike-him-out, throw-him-out', () => {
    const a = game(2); settle(a, { speed: 9 }); expect(a.bases).toEqual([null, 1, null]); expect(a.lines[1][1]!.steals).toBe(1); expect(a.strikes).toBe(1);
    const b = game(2), r = settle(b, { speed: 1, strikes: 2 }); expect(r.result).toBe('strikeout'); expect(b.outs).toBe(2);
    const c = game(2), q = settle(c, { speed: 1, outs: 2, strikes: 1 }); expect(q).toMatchObject({ sides: true, done: false }); expect(c.half).toBe('bottom'); expect(c.next[1]).toBe(0);
  });
});
describe('changing pitchers', () => {
  test('a fresh arm comes in, and nobody comes back', () => { const m = game(3); m.mound[0].thrown = 60; m.streak[0] = { kind: 'slider', n: 2 }; expect(tiredness(m)).toBeGreaterThan(10); expect(changePitcher(m, 0, 2)).toBe(true); expect(pitcherOf(m, 0)).toBe(m.sides[0].bullpen[1]); expect([tiredness(m), m.streak[0].n]).toEqual([0, 0]); for (const i of [0, 2, 9, -1, 0.5]) expect(changePitcher(m, 0, i)).toBe(false); });
  test('only while your side is in the field', () => { const m = game(3); expect(changePitcher(m, 1, 1)).toBe(false); m.half = 'bottom'; expect(changePitcher(m, 0, 1)).toBe(false); expect(changePitcher(m, 1, 1)).toBe(true); });
  test('tired arms lose speed and control, and longer games allow more pitches', () => { const m = game(3); m.half = 'bottom'; m.strikes = 1; const was = nextPlay(m).arm; m.mound[1].thrown = 55; const now = nextPlay(m).arm; expect(now.speed).toBeLessThan(was.speed); expect(now.control).toBeLessThan(was.control); const long = game(3, 9); expect(limitOf(long, HOME_NINE.pitcher)).toBe(limitOf(m, HOME_NINE.pitcher) * 3); });
  test('the computer changes a tired pitcher between batters, but never the player\'s', () => { const m = game(3); m.half = 'bottom'; m.mound[1].thrown = 60; m.strikes = 1; nextPlay(m); expect(m.mound[1].at).toBe(0); m.strikes = 0; nextPlay(m); expect(m.mound[1].at).toBe(1); const y = game(3); y.mound[0].thrown = 60; nextPlay(y, undefined, true); expect(y.mound[0].at).toBe(0); });
  test('every team has a starter and three more, all different people', () => { for (const t of TEAMS) { const s = sideOf(t), all = [...staff(s), ...s.lineup]; expect(staff(s)).toHaveLength(4); expect(new Set(all.map((p) => p.name)).size).toBe(13); expect(new Set(all.map((p) => p.number)).size).toBe(13); } });
});
