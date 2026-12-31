import { describe, expect, test } from 'vitest';
import { bell, createMatch, createPlay, createRng, happened, HOME_NINE, LEVELS, makePitch, nextPlay, playFinished, sideOf, stepPlay, TEAMS, teamOf, throwPitch, tiredness, TUNE, type Level, type PlayInput, type PlayState } from '../src/index.ts';
import { finish, game, live } from './help.ts';

const GROUNDER = { vx: -11, vy: 26, vz: -1 };
/** A ball already struck, with a person in the field who is never helped unless `help` says so. */
function struck(v: typeof GROUNDER, on: number[] = [], help = 99): PlayState {
  const s = createPlay({ rng: createRng(3), pitch: makePitch('fastball', 0, 0.8, HOME_NINE.pitcher), arm: HOME_NINE.pitcher, hitter: { contact: 5, power: 5, speed: 5, bats: 'R' }, batter: 0, on: [1, 2, 3].map((b) => (on.includes(b) ? { slot: b, speed: 5 } : null)), outs: 0, help, fielders: Array.from({ length: 9 }, () => ({ speed: 6, fielding: 11, arm: 6 })) });
  s.swing = { off: 0, timing: 'perfect', quality: 1, contact: v }; s.swungAt = 1; return s;
}
const once = (input: PlayInput, when: (s: PlayState) => boolean) => { let sent = false; return (s: PlayState) => (!sent && s.phase === 'live' && when(s) ? ((sent = true), [input]) : []); };

describe('throwing to a base', () => {
  test('naming first gets the batter on a grounder, even when asked before the ball is picked up', () => { const o = live(finish(struck(GROUNDER), once({ action: 'throw', base: 1 }, (s) => s.since > 0.3))); expect(o.outs).toMatchObject([{ slot: 0, how: 'force', base: 1 }]); });
  test('doing nothing lets the batter reach', () => { const o = live(finish(struck(GROUNDER))); expect(o.outs).toEqual([]); expect(o.batterBase).toBeGreaterThan(0); });
  test('with help, the throw is made for you', () => { expect(live(finish(struck(GROUNDER, [], 0.1))).outs).toHaveLength(1); });
  test('throwing to the wrong base lets the batter reach', () => { const o = live(finish(struck(GROUNDER), once({ action: 'throw', base: 3 }, (s) => s.since > 0.3))); expect(o.outs).toEqual([]); });
  test('throws are ignored when the computer is in the field, and bases that do not exist always are', () => { const s = struck(GROUNDER, [], -1); while (s.phase !== 'live') stepPlay(s); stepPlay(s, [{ action: 'throw', base: 3 }]); expect(s.want).toBe(0); const t = struck(GROUNDER); while (t.phase !== 'live') stepPlay(t); stepPlay(t, [{ action: 'throw', base: 7 }]); expect(t.want).toBe(0); });
  test('second and then first is a double play on a sharp grounder', () => { let n = 0; const o = live(finish(struck({ vx: -12, vy: 32, vz: -1 }, [1]), (s) => (s.phase !== 'live' ? [] : n === 0 && s.since > 0.2 ? (n++, [{ action: 'throw', base: 2 }]) : n === 1 && s.ball.state === 'thrown' ? (n++, [{ action: 'throw', base: 1 }]) : []))); expect(o.outs.map((x) => x.base)).toEqual([2, 1]); });
});
describe('diving', () => {
  const near = (gap: number) => { const s = struck({ vx: 0, vy: 30, vz: -1 }); while (s.phase !== 'live' || s.since < 0.4) stepPlay(s); for (const f of s.fielders) Object.assign(f, { x: s.ball.x + 40, y: s.ball.y, busy: 0 }); Object.assign(s.fielders[5]!, { x: s.ball.x + gap, y: s.ball.y }); return s; };
  test('gets a ball just out of reach, but not one far away', () => { const s = near(2.2); stepPlay(s, [{ action: 'dive' }]); expect(happened(s, 'dive')).toBe(true); expect(s.ball).toMatchObject({ state: 'held', by: 5 }); const t = near(6); stepPlay(t, [{ action: 'dive' }]); expect(t.ball.state).toBe('loose'); expect(t.fielders[5]!.busy).toBeGreaterThan(0.8); });
  test('only once in a play', () => { const s = near(6); stepPlay(s, [{ action: 'dive' }]); stepPlay(s, [{ action: 'dive' }]); expect(s.events.filter((e) => e.kind === 'dive')).toHaveLength(1); });
});
describe('pitching', () => {
  const miss = (ring: number, level: Level = 'normal') => { let n = 0; for (let i = 0; i < 300; i++) { const m = createMatch(i, [HOME_NINE, HOME_NINE], 3, 1, level), s = nextPlay(m, undefined, true); throwPitch(m, s, 'fastball', 0, 0.8, ring); n += Math.hypot(s.pitch.x, s.pitch.z - 0.8); } return n / 300; };
  test('a closed ring is far more accurate than an open one', () => { expect(miss(0)).toBeLessThan(0.08); expect(miss(1)).toBeGreaterThan(miss(0) * 3); expect(miss(Number.NaN)).toBeCloseTo(miss(1)); });
  test('harder levels stray more', () => { expect(miss(0.5, 'easy')).toBeLessThan(miss(0.5, 'hard')); });
  test('it cannot be thrown twice, or for the other side', () => { const m = game(3), s = nextPlay(m, undefined, true); throwPitch(m, s, 'curveball', 0.1, 0.7, 0); while (s.phase === 'windup') stepPlay(s); const was = s.pitch; throwPitch(m, s, 'fastball', 0, 0.8, 0); expect(s.pitch).toBe(was); const t = nextPlay(m), other = t.pitch; throwPitch(m, t, 'fastball', 0, 0.8, 0); expect(t.pitch).toBe(other); });
  test('the same pitch again is counted, and a new kind starts over', () => { const m = game(3), next = (k: 'fastball' | 'slider') => { const s = nextPlay(m, undefined, true); throwPitch(m, s, k, 0.9, 1.5, 0); const n = s.seen; s.outcome = { type: 'ball' }; playFinished(m, s); return n; }; expect([next('fastball'), next('fastball'), next('fastball'), next('slider')]).toEqual([0, 1, 2, 0]); });
  test('arms tire', () => { const m = game(3); expect(tiredness(m)).toBe(0); m.mound[0].thrown = 90; expect(tiredness(m)).toBeGreaterThan(20); });
});
describe('teams', () => {
  test('thirty of them, fifteen in each league, five in each division', () => { expect(TEAMS).toHaveLength(30); expect(new Set(TEAMS.map((t) => t.code)).size).toBe(30); for (const l of ['American', 'National']) for (const d of ['East', 'Central', 'West']) expect(TEAMS.filter((t) => t.league === l && t.division === d)).toHaveLength(5); });
  test('every side can play: nine hitters, a player for each position, and the same people each time', () => { for (const t of TEAMS) { const s = sideOf(t); expect(s).toEqual(sideOf(t)); expect(s.lineup.map((p) => p.pos).sort()).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9]); expect(new Set([s.pitcher, ...s.lineup].map((p) => p.number)).size).toBe(10); for (const p of s.lineup) for (const v of [p.contact, p.power, p.speed, p.fielding, p.arm]) { expect(v).toBeGreaterThanOrEqual(1); expect(v).toBeLessThanOrEqual(10); } } });
  test('only real codes are accepted from storage', () => { expect(teamOf('BOS')?.name).toBe('Boston Red Sox'); for (const x of ['', 'XXX', null, 3, {}, '__proto__']) expect(teamOf(x)).toBeNull(); });
});
test('levels go from easier to harder', () => { const { easy, normal, hard } = LEVELS; expect(easy.eye).toBeGreaterThan(normal.eye); expect(normal.eye).toBeGreaterThan(hard.eye); expect(easy.skill).toBeLessThan(normal.skill); expect(normal.skill).toBeLessThan(hard.skill); expect(TUNE.tired).toBeGreaterThan(0); expect(bell(createRng(1))).toBeLessThan(3.01); });
