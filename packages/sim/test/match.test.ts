import { describe, expect, test } from 'vitest';
import { batting, nextPlay, playFinished, simulate, stepPlay, type Match, type Outcome } from '../src/index.ts';
import { game } from './help.ts';

/** Feeds in a made-up result for the next pitch. */
const give = (m: Match, o: Outcome) => { const s = nextPlay(m); s.outcome = o; return playFinished(m, s); };
const play = (over: Partial<Extract<Outcome, { type: 'live' }>>): Outcome => ({ type: 'live', outs: [], runs: [], bases: [null, null, null], hit: 0, batterBase: 0, error: false, homer: false, rule: false, ...over });
const homer = (m: Match) => play({ hit: 4, homer: true, batterBase: 4, runs: [m.next[batting(m)]] });
const out = (m: Match) => play({ outs: [{ slot: m.next[batting(m)], from: 0, how: 'fly', base: 0, by: 7 }], bases: [...m.bases] });
const retire = (m: Match) => { const h = m.half, n = m.inning; while (!m.over && m.half === h && m.inning === n) give(m, out(m)); };

describe('the count', () => {
  test('three strikes is an out, but a foul is never the third', () => { const m = game(); for (let i = 0; i < 6; i++) expect(give(m, { type: 'foul' }).done).toBe(false); expect(m.strikes).toBe(2); expect(give(m, { type: 'swinging' }).result).toBe('strikeout'); expect(m).toMatchObject({ outs: 1, strikes: 0, balls: 0 }); expect(m.next[1]).toBe(1); });
  test('four balls is a walk, and only pushes runners who must move', () => { const m = game(); m.bases = [null, 5, null]; m.next[1] = 6; for (let i = 0; i < 4; i++) give(m, { type: 'ball' }); expect(m.bases).toEqual([6, 5, null]); });
  test('a walk with the bases loaded scores a run', () => { const m = game(); m.bases = [2, 1, 0]; m.next[1] = 3; for (let i = 0; i < 4; i++) give(m, { type: 'ball' }); expect(m.score).toEqual([0, 1]); expect(m.bases).toEqual([3, 2, 1]); expect(m.lines[1][3]!).toMatchObject({ walks: 1, batted: 1, atBats: 0 }); });
});
describe('innings', () => {
  test('three outs change sides, and the order carries on', () => { const m = game(); retire(m); expect(m).toMatchObject({ half: 'bottom', inning: 1, outs: 0 }); expect(m.next[1]).toBe(3); retire(m); expect(m).toMatchObject({ half: 'top', inning: 2 }); });
  test('the home half of the last inning is skipped when already ahead', () => { const m = game(); retire(m); give(m, homer(m)); retire(m); retire(m); retire(m); retire(m); expect(m.over).toBe(true); expect(m.byInning.at(-1)).toEqual([null, 0]); });
  test('taking the lead in the last inning ends it at once', () => { const m = game(); for (let i = 0; i < 5; i++) retire(m); const r = give(m, homer(m)); expect(r.walkOff).toBe(true); expect(m).toMatchObject({ over: true, score: [1, 0] }); });
  test('a walk-off hit counts only the winning run, but a walk-off homer counts them all', () => { const at = () => { const m = game(); for (let i = 0; i < 5; i++) retire(m); return m; }; const a = at(); a.bases = [7, 6, 5]; a.next[0] = 8; give(a, play({ hit: 2, batterBase: 2, runs: [5, 6], bases: [null, 8, 7] })); expect(a.score).toEqual([1, 0]); const b = at(); give(b, play({ hit: 4, homer: true, batterBase: 4, runs: [5, 6, 8] })); expect(b.score).toEqual([3, 0]); });
  test('ties go on, starting with a runner on second', () => { const m = game(); for (let i = 0; i < 6; i++) retire(m); expect(m).toMatchObject({ over: false, inning: 4, half: 'top' }); expect(m.bases).toEqual([null, 8, null]); });
});
describe('whole games by the computer', () => {
  const N = 150, games = Array.from({ length: N }, (_, i) => { const m = game(i + 50); let n = 0; while (!m.over && n++ < 3000) { const s = nextPlay(m); simulate(m, s); expect(s.since).toBeLessThan(21); expect(new Set(m.bases.filter((b) => b !== null)).size).toBe(m.bases.filter((b) => b !== null).length); } return m; });
  test('all finish with a winner', () => { for (const m of games) { expect(m.over).toBe(true); expect(m.score[0]).not.toBe(m.score[1]); } });
  test('the box score adds up', () => { for (const m of games) for (const t of [0, 1] as const) { const sum = (k: 'runs' | 'hits') => m.lines[t].reduce((n, l) => n + l[k], 0); expect(sum('runs')).toBe(m.score[t]); expect(sum('hits')).toBe(m.hits[t]); expect(m.byInning.reduce((n, i) => n + (i[t] ?? 0), 0)).toBe(m.score[t]); } });
  test('scores are sensible', () => { const runs = games.reduce((n, m) => n + m.score[0] + m.score[1], 0) / N / 2; expect(runs).toBeGreaterThan(1.6); expect(runs).toBeLessThan(4); });
  test('a game nobody plays still ends every pitch', () => { const m = game(77); for (let i = 0; i < 40; i++) { const s = nextPlay(m); while (!s.outcome) stepPlay(s); playFinished(m, s); } expect(m.pitches[0] + m.pitches[1]).toBe(40); });
});
