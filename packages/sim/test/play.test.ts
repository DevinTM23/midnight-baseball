import { describe, expect, test } from 'vitest';
import { bell, bestSwing, botInputs, createBot, createRng, happened, isStrike, nextPlay, pitchTime, stepPlay, struckAs, type PlayState } from '../src/index.ts';
import { finish, game, lands, live, struck } from './help.ts';

const GROUNDER = { vx: -11, vy: 26, vz: -1 }, SHARP = { vx: -12, vy: 32, vz: -1 }, LINER = { vx: 0, vy: 36, vz: 7 }, DEEP = { vx: 0, vy: 27, vz: 22 }, POPUP = { vx: -4, vy: 9, vz: 21 }, HOMER = { vx: -14, vy: 36, vz: 25 };

describe('a pitch', () => {
  test('the same seed gives the same play', () => {
    const once = () => { const m = game(9), out: string[] = []; for (let i = 0; i < 60; i++) { const s = nextPlay(m), bot = createBot(i); while (!s.outcome) stepPlay(s, botInputs(bot, s, 0, 0)); out.push(JSON.stringify([s.outcome, s.ball, s.tick])); } return out; };
    expect(once()).toEqual(once());
  });
  test('ends by itself when nobody swings, as a ball or a called strike', () => {
    const m = game(2); for (let i = 0; i < 80; i++) { const s = finish(nextPlay(m)); expect(s.outcome!.type).toBe(isStrike(s.pitch) ? 'called' : 'ball'); }
  });
  test('pressing during the windup does nothing, and only the first swing counts', () => {
    const m = game(4), s = nextPlay(m); stepPlay(s, [{ action: 'swing' }]); expect(s.swing).toBeNull();
    while (pitchTime(s) < 0.2) stepPlay(s); stepPlay(s, [{ action: 'swing' }]); const first = s.swing; expect(first?.contact).toBeNull(); stepPlay(s, [{ action: 'swing' }]); expect(s.swing).toBe(first); expect(finish(s).outcome!.type).toBe('swinging');
  });
  /** Swings at strikes this many seconds from the best moment. */
  const swings = (off: number, bats: 'L' | 'R') => { const m = game(6); let hits = 0, balls = 0, side = 0; for (let i = 0; i < 900; i++) { const s = nextPlay(m); if (!isStrike(s.pitch)) continue; s.hitter = { ...s.hitter, bats, contact: 6, power: 6 }; finish(s, (p) => (p.swungAt < 0 && pitchTime(p) >= bestSwing(p.pitch) + off - 1 / 60 ? [{ action: 'swing' }] : [])); balls++; side += s.swing!.contact?.vx ?? 0; if (s.outcome!.type === 'live' && live(s).hit) hits++; } return { hits: hits / balls, side: side / balls }; };
  test('good timing clearly beats bad timing', () => { const good = swings(0, 'R').hits; expect(good).toBeGreaterThan(0.45); expect(swings(-0.06, 'R').hits).toBeLessThan(good * 0.7); expect(swings(0.06, 'R').hits).toBeLessThan(good * 0.7); expect(swings(0.13, 'R').hits).toBe(0); });
  test('early pulls the ball and late pushes it, the other way round for left-handers', () => { expect(swings(-0.05, 'R').side).toBeLessThan(-3); expect(swings(0.05, 'R').side).toBeGreaterThan(3); expect(swings(-0.05, 'L').side).toBeGreaterThan(3); expect(swings(0.05, 'L').side).toBeLessThan(-3); });
});

describe('variety', () => {
  test('balls in play turn into every kind of result, not only catches and home runs', () => {
    const n: Record<string, number> = {}, m = game(21), rng = createRng(8); let all = 0;
    for (let i = 0; i < 2500; i++) {
      m.next[0] = i % 9; m.half = 'bottom'; const s = nextPlay(m); if (!isStrike(s.pitch)) continue; const at = bestSwing(s.pitch) + bell(rng) * 0.04 - 1 / 60;
      finish(s, (p) => (p.swungAt < 0 && pitchTime(p) >= at ? [{ action: 'swing' }] : [])); const o = s.outcome!; if (o.type !== 'live') continue;
      const k = o.homer ? 'homer' : o.hit ? ['', 'single', 'double', 'triple', 'triple'][o.hit]! : o.outs[0]?.how === 'fly' ? 'caught' : 'other'; n[k] = (n[k] ?? 0) + 1; all++;
    }
    const share = (k: string) => (n[k] ?? 0) / all;
    expect(share('homer')).toBeGreaterThan(0.03); expect(share('homer')).toBeLessThan(0.11); expect(share('caught')).toBeGreaterThan(0.12); expect(share('caught')).toBeLessThan(0.33);
    expect(share('single')).toBeGreaterThan(0.2); expect(share('double')).toBeGreaterThan(0.08); expect(share('double')).toBeLessThan(share('single')); expect(share('other')).toBeGreaterThan(0.15);
  });
  test('the words match how the ball left the bat', () => { expect(struckAs(struck(GROUNDER))).toBeNull(); expect([GROUNDER, LINER, DEEP, POPUP].map((v) => struckAs(finish(struck(v))))).toEqual(['ground', 'line', 'fly', 'pop']); });
});

describe('the ball in play', () => {
  test('a grounder to short is a force out at first', () => { const o = live(finish(struck(GROUNDER))); expect(o.outs).toMatchObject([{ slot: 0, how: 'force', base: 1 }]); expect(o.hit).toBe(0); });
  test('a sharp grounder with a runner on first is a double play', () => { const o = live(finish(struck(SHARP, [1]))); expect(o.outs.map((x) => x.how)).toEqual(['force', 'force']); expect(o.outs[0]).toMatchObject({ slot: 1, base: 2 }); expect(o.bases).toEqual([null, null, null]); });
  test('no run counts when the third out is a force', () => { const s = finish(struck(GROUNDER, [1, 3], 2)), o = live(s); expect(o.outs).toHaveLength(1); expect(o.runs).toEqual([]); });
  test('a line drive over the infield is a hit', () => { const o = live(finish(struck(LINER))); expect(o.hit).toBeGreaterThan(0); expect(o.outs).toEqual([]); });
  test('a deep fly is caught, and the runner on third tags up and scores', () => { const s = finish(struck(DEEP, [3])), o = live(s); expect(o.outs).toMatchObject([{ slot: 0, how: 'fly' }]); expect(o.runs).toEqual([3]); });
  test('the runner on third never leaves before the catch', () => { const s = struck(DEEP, [3]); finish(s, (p) => { if (p.phase === 'live' && !p.caught) expect(p.runners.find((r) => r.from === 3)!.s).toBe(3); return []; }); });
  test('nobody scores on a fly for the third out', () => { const o = live(finish(struck(DEEP, [2, 3], 2))); expect(o.runs).toEqual([]); expect(o.outs).toHaveLength(1); });
  test('a home run scores everybody', () => { expect(lands(HOMER).end).toBe('homer'); const o = live(finish(struck(HOMER, [1, 3]))); expect([...o.runs].sort()).toEqual([0, 1, 3]); expect(o).toMatchObject({ hit: 4, homer: true, bases: [null, null, null] }); });
  test('a ball that bounces over the fence is two bases for everybody', () => {
    let v = null; for (let vz = 8; vz < 34 && !v; vz += 0.25) for (let vy = 20; vy < 36 && !v; vy += 0.5) { const c = { vx: vy * 0.9, vy, vz }; if (lands(c).end === 'double') v = c; }
    expect(v).not.toBeNull(); const s = struck(v!, [1, 2]); for (const f of s.fielders) f.speed = 0.01;
    expect(live(finish(s))).toMatchObject({ rule: true, hit: 2, runs: [2], bases: [null, 0, 1] });
  });
  test('infield fly: the batter is out and the runners stay', () => { const o = live(finish(struck(POPUP, [1, 2]))); expect(o.outs).toMatchObject([{ slot: 0, how: 'infield fly' }]); expect(o.bases).toEqual([1, 2, null]); });
  test('with two outs, or without a runner on second, a pop-up is an ordinary catch', () => { expect(live(finish(struck(POPUP, [1, 2], 2))).outs[0]!.how).toBe('fly'); expect(live(finish(struck(POPUP, [1]))).outs[0]!.how).toBe('fly'); });
  test('a ball into the seats is foul', () => { expect(finish(struck({ vx: 25, vy: 9, vz: 15 })).outcome).toEqual({ type: 'foul' }); });
  /** Gives one order as soon as `when` is true. */
  const told = (v: typeof LINER, on: number[], base: number, when: (s: PlayState) => boolean) => { const s = struck(v, on); let sent = false; return finish(s, (p) => (p.phase === 'live' && !sent && p.since > 0.4 && when(p) ? ((sent = true), [{ action: 'base', base }]) : [])); };
  const from = (s: PlayState, b: number) => s.runners.find((r) => r.from === b)!;
  test('naming third sends the runner who was on first there', () => { const s = told(LINER, [1], 3, (p) => from(p, 1).s > 1.5); expect(happened(s, 'send')).toBe(true); expect(from(s, 1).s > 2 || from(s, 1).out).toBe(true); expect(from(s, 1).goal).toBeGreaterThanOrEqual(3); });
  test('naming second sends the batter, who otherwise stops at first', () => { expect(live(finish(struck(LINER))).batterBase).toBe(1); const s = told(LINER, [], 2, () => true); expect(from(s, 0).goal).toBe(2); });
  test('naming the base just left calls a runner back, but not one who is forced', () => { const s = told(GROUNDER, [2], 2, () => true); expect(from(s, 2).goal).toBe(2); const f = told(GROUNDER, [1], 1, () => true); expect(happened(f, 'stay')).toBe(false); });
  test('an order while the ball is in the air waits for the catch', () => { const s = struck(DEEP, [2]); let asked = false; finish(s, (p) => { const r = p.runners.find((x) => x.from === 2)!; if (p.phase === 'live' && !p.caught) expect(r.s).toBe(2); if (p.phase === 'live' && p.since > 0.5 && !asked) { asked = true; return [{ action: 'base', base: 3 }]; } return []; }); expect(from(s, 2).goal).toBe(3); });
  test('a second tap on swing just after contact does not send anybody', () => { const s = struck(LINER, [1]); finish(s, (p) => (p.phase === 'live' && p.since < 0.25 ? [{ action: 'base', base: 3 }] : [])); expect(happened(s, 'send')).toBe(false); });
});
