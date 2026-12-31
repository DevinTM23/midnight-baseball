import { BASES, dist, POSITIONS, SPOTS, type Point } from './field.ts';
import { fly, throwTime, type Path, type Spot3 } from './flight.ts';
import { isStrike, pitchAt, type Arm, type Pitch } from './pitch.ts';
import { createRng, nextFloat, type Rng } from './rng.ts';
import { alive, byLead, forced, newRunner, nextBase, place, settled, stealers, timeTo, type Runner } from './runners.ts';
import { swingAt, type Hitter, type Swing } from './swing.ts';
import { TICK, TUNE } from './tuning.ts';

export interface Fielder extends Point { id: number; speed: number; glove: number; arm: number; /** Seconds before they can move or throw. */ busy: number; face: number }
/** `base` names a base for a runner: 1 to 3, and 4 for home. */
export type PlayInput = { action: 'swing' } | { action: 'base'; base: number } | { action: 'throw'; base: number } | { action: 'dive' } | { action: 'steal' };
export type Kind = 'pitch' | 'swing' | 'miss' | 'crack' | 'mitt' | 'bounce' | 'catch' | 'pick' | 'error' | 'throw' | 'out' | 'run' | 'homer' | 'double' | 'landed' | 'send' | 'stay' | 'dive' | 'steal' | 'slow';
export type How = 'fly' | 'force' | 'tag' | 'doubled off' | 'infield fly';
export interface Out { slot: number; from: number; how: How; base: number; by: number }
/** What one pitch came to. */
export interface Steal { outs: Out[]; stolen: number[]; runs: number[]; bases: (number | null)[] }
export type Outcome = { type: 'ball' | 'called' | 'swinging' | 'foul'; steal?: Steal } | { type: 'live'; outs: Out[]; /** Who scored, by place in the order. */ runs: number[]; bases: (number | null)[]; /** Bases on a hit, or 0. */ hit: number; batterBase: number; error: boolean; homer: boolean; rule: boolean };
export type Ball = Spot3 & { state: 'hand' | 'pitch' | 'mitt' | 'loose' | 'held' | 'thrown'; by: number };
interface Throw { from: Point; base: number; t: number; time: number }
export interface PlaySetup {
  rng: Rng; pitch: Pitch; arm: Arm; hitter: Hitter & { speed: number }; batter: number;
  /** Who is on first, second and third, with their running. */
  on: readonly ({ slot: number; speed: number } | null)[];
  outs: number; fielders: readonly { speed: number; fielding: number; arm: number }[];
  /** A person is in the field: they make the throws, and get help after this many seconds. */
  help?: number;
  /** How many pitches of this kind in a row came just before. */
  seen?: number;
  balls?: number; strikes?: number;
}
export interface PlayState {
  rng: Rng; tick: number; phase: 'windup' | 'pitch' | 'live' | 'done';
  pitch: Pitch; arm: Arm; hitter: PlaySetup['hitter']; batter: number; outsBefore: number;
  ball: Ball; swing: Swing | null; swungAt: number;
  fielders: Fielder[]; runners: Runner[];
  path: Path | null; /** Place along the path. */ step: number;
  chaser: number; /** Step at which they get it. */ pick: number;
  cover: number[]; toss: Throw | null; /** Base the holder is running to, or 0. */ carry: number;
  /** Caught before it touched the ground, dropped, or called an infield fly. */
  caught: boolean; error: boolean; called: boolean; choice: boolean; outs: Out[]; runs: { slot: number; tick: number }[];
  /** Base the batter had reached when a mistake or a play on somebody else happened. */
  /** Seconds a person has to throw before the computer does it for them. Below zero when the computer fields. */
  help: number; /** Seconds the ball has been held, ready to throw. */ held: number; /** Base they asked for, or 0. */ want: number; dived: number; seen: number;
  balls: number; strikes: number; /** What the pitch was, while a steal is still being settled. */ pitched: 'ball' | 'called' | 'swinging' | null;
  quiet: number; since: number; events: { kind: Kind; tick: number; x: number; y: number; id: number }[]; outcome: Outcome | null;
}

export function createPlay(o: PlaySetup): PlayState {
  return {
    rng: o.rng, tick: 0, phase: 'windup', pitch: o.pitch, arm: o.arm, hitter: o.hitter, batter: o.batter, outsBefore: o.outs,
    ball: { x: -0.4, y: 17, z: 1.3, state: 'hand', by: 0 }, swing: null, swungAt: -1,
    fielders: SPOTS.map((p, id) => ({ id, ...p, speed: TUNE.run + o.fielders[id]!.speed * TUNE.runPer, glove: o.fielders[id]!.fielding, arm: o.fielders[id]!.arm, busy: 0, face: -1 })),
    runners: o.on.flatMap((r, i) => (r ? [newRunner(r.slot, i + 1, r.speed)] : [])),
    path: null, step: 0, chaser: -1, pick: 0, cover: [-1, -1, -1, -1, -1], toss: null, carry: 0,
    caught: false, error: false, called: false, choice: false, outs: [], runs: [], help: o.help ?? -1, held: 0, want: 0, dived: -1, seen: o.seen ?? 0, balls: o.balls ?? 0, strikes: o.strikes ?? 0, pitched: null, quiet: 0, since: 0, events: [], outcome: null,
  };
}
const say = (s: PlayState, kind: Kind, at: Point = s.ball, id = -1) => s.events.push({ kind, tick: s.tick, x: at.x, y: at.y, id });
export const happened = (s: PlayState, kind: Kind) => s.events.some((e) => e.kind === kind);
export const outsNow = (s: PlayState) => s.outsBefore + s.outs.length;
const over = (s: PlayState) => outsNow(s) >= 3;
/** Seconds into the pitch, once thrown. */
export const pitchTime = (s: PlayState) => s.tick * TICK - TUNE.windup;
/** How the ball came off the bat, for words on screen. Null when it was not hit. */
export function struckAs(s: PlayState): 'ground' | 'line' | 'fly' | 'pop' | null {
  if (!s.path || !s.swing?.contact) return null;
  const { vx, vy, vz } = s.swing.contact, rise = vz / Math.sqrt(vx * vx + vy * vy);
  return rise < 0.13 ? 'ground' : rise < 0.4 ? 'line' : rise < 1.1 ? 'fly' : 'pop';
}
/** The best moment to press, in the same seconds. */
export const bestSwing = (p: Pitch) => p.time - TUNE.swingLead;
/** Still in the air, untouched. */
const inAir = (s: PlayState) => s.ball.state === 'loose' && s.step < s.path!.land;

// ---- The ball in play
function reach(s: PlayState, f: Fielder): number {
  const { at } = s.path!, lag = f.busy + (s.since < TUNE.react ? TUNE.react - s.since : 0);
  for (let i = s.step; i < at.length; i++) { const p = at[i]!; if (p.z <= TUNE.reachUp && dist(f, p) - TUNE.reachOut <= f.speed * Math.max(0, (i - s.step) * TICK - lag)) return i; }
  return Math.max(at.length, s.step + Math.ceil((lag + dist(f, at.at(-1)!) / f.speed) / TICK));
}
/** Picks who goes for the ball, and who stands on which base. */
function assign(s: PlayState) {
  let best = Infinity;
  for (const f of s.fielders) { const n = reach(s, f); if (n < best) { best = n; s.chaser = f.id; } }
  s.pick = best; coverBases(s, s.path!.at[Math.min(best, s.path!.at.length - 1)]!.x > 0);
}
function coverBases(s: PlayState, right: boolean) {
  const used = new Set([s.chaser]);
  const want: Record<number, number[]> = { 1: [2, 0, 3], 2: right ? [5, 3, 0] : [3, 5, 0], 4: [1, 0, 2], 3: [4, 5, 0, 3] };
  for (const b of [1, 2, 4, 3]) { const f = want[b]!.find((id) => !used.has(id)) ?? -1; s.cover[b] = f; used.add(f); }
}
const toBall = (s: PlayState) => (s.pick - s.step) * TICK;
/** Seconds until the ball could be at a base, as a runner would guess it. */
function ballTo(s: PlayState, base: number): number {
  const b = BASES[base]!;
  if (s.ball.state === 'held') { const f = s.fielders[s.ball.by]!; return Math.min(f.busy + throwTime(f, b, f.arm), dist(f, b) / f.speed); }
  if (s.toss) return s.toss.time - s.toss.t + (s.toss.base % 4 === base % 4 ? 0 : TUNE.transfer * 0.8 + throwTime(BASES[s.toss.base]!, b, 5));
  const f = s.fielders[s.chaser]!, p = s.path!.at[Math.min(s.pick, s.path!.at.length - 1)]!;
  return toBall(s) + TUNE.transfer + throwTime(p, b, f.arm);
}
const freeAhead = (s: PlayState, r: Runner, base: number) => base === 4 || !s.runners.some((o) => o !== r && alive(o) && o.from > r.from && o.goal <= base);
const freeBehind = (s: PlayState, r: Runner, base: number) => base > 0 && !s.runners.some((o) => o !== r && alive(o) && o.from < r.from && o.goal >= base);

function think(s: PlayState, r: Runner) {
  if (r.back) { r.goal = r.from; return; }
  const two = s.outsBefore === 2, up = inAir(s) && !s.called;
  if (r.from === 0 && r.goal < 1) r.goal = 1;
  if (up && !two && r.from > 0 && r.goal <= r.from + 1) {
    // Wait and see. Runners on third, and on second for a deep ball, stay ready to go after the catch.
    const p = s.path!.at[Math.min(s.pick, s.path!.at.length - 1)]!, deep = p.y > 55, catchable = s.pick < s.path!.land;
    if (catchable && !s.path!.end) { r.goal = deep && r.from >= 2 ? r.from : r.from + (deep ? 0.4 : 0.15); return; }
  }
  if (s.called) { if (!Number.isInteger(r.goal)) r.goal = r.from; return; }
  if (forced(s.runners, r)) { r.goal = Math.max(r.goal, r.from + 1); if (!Number.isInteger(r.goal)) r.goal = r.from + 1; return; }
  // Told where to go, as soon as the ball is down or caught
  if (r.wish) { const to = r.wish; r.wish = 0; if (to > r.goal && freeAhead(s, r, to)) { r.goal = to; return; } }
  if (s.pitched) return;
  // Left part way by a ball that has now come down
  if (!Number.isInteger(r.goal)) { const go = Math.floor(r.goal) + 1; r.goal = freeAhead(s, r, go) && timeTo(r, go) + 0.1 < ballTo(s, go) ? go : Math.floor(r.goal); return; }
  if (r.held || r.goal - r.s > 0.18 || r.goal >= 4 || r.goal < r.s) return;
  const go = r.goal + 1;
  if (freeAhead(s, r, go) && timeTo(r, go) + (go === 4 ? TUNE.marginHome : TUNE.margin) < ballTo(s, go)) r.goal = go;
}
function putOut(s: PlayState, r: Runner, how: How, base: number, by: number) {
  if (over(s) || !alive(r)) return;
  // Getting somebody else first means the batter did not earn the base
  if (r.from > 0 && how === 'force') s.choice = true;
  r.out = true; s.outs.push({ slot: r.slot, from: r.from, how, base, by }); say(s, 'out', how === 'fly' || how === 'infield fly' ? s.ball : BASES[base]!, r.slot);
}
function run(s: PlayState) {
  for (const r of byLead(s.runners)) {
    think(s, r);
    if (r.wait > 0) { r.wait -= TICK; continue; }
    const step = (r.speed * TICK) / 27.43, ahead = s.runners.filter((o) => o !== r && alive(o) && o.from > r.from).reduce((n, o) => Math.min(n, o.s), 9);
    if (r.goal > r.s) r.s = Math.min(r.goal, r.s + step, ahead - 0.04 > r.s ? ahead - 0.04 : r.s); else if (r.goal < r.s) r.s = Math.max(r.goal, r.s - step);
    if (r.back && r.s <= r.from) { r.s = r.from; r.back = false; }
    if (r.s >= 4) { r.scored = true; s.runs.push({ slot: r.slot, tick: s.tick }); say(s, 'run', BASES[0]!, r.slot); }
  }
}
/** Outs that happen just by where the ball is being held. */
function judge(s: PlayState) {
  if (s.ball.state !== 'held') return;
  const f = s.fielders[s.ball.by]!;
  for (const r of byLead(s.runners)) {
    if (r.back && r.s > r.from && dist(f, BASES[r.from]!) < 1.2) { putOut(s, r, 'doubled off', r.from, f.id); continue; }
    if (forced(s.runners, r) && dist(f, BASES[r.from + 1]!) < 1.2) { putOut(s, r, 'force', r.from + 1, f.id); continue; }
    if (!Number.isInteger(r.s) && !(r.from === 0 && r.s >= 1 && r.goal === 1) && dist(f, place(r)) < 1.35) putOut(s, r, r.from === 0 && r.s < 1 ? 'force' : 'tag', Math.min(4, Math.ceil(r.s)), f.id);
  }
}
const walk = (f: Fielder, to: Point, near = 0) => { const d = dist(f, to); if (d <= near + 0.02) return; const k = Math.min(1, (f.speed * TICK) / d); if (Math.abs(to.x - f.x) > 0.3) f.face = to.x > f.x ? 1 : -1; f.x += (to.x - f.x) * k; f.y += (to.y - f.y) * k; };
export function throwTo(s: PlayState, base: number) {
  const f = s.fielders[s.ball.by]!; s.toss = { from: { x: f.x, y: f.y }, base, t: 0, time: Math.max(0.12, throwTime(f, BASES[base]!, f.arm)) };
  s.ball.state = 'thrown'; s.carry = 0; f.busy = 0.35; say(s, 'throw', f, f.id);
}
/** What a sensible fielder does with the ball: the lead runner when there is time, a sure out when there are two. */
function decide(s: PlayState, f: Fielder) {
  // The catcher goes after somebody stealing unless it is hopeless
  if (s.pitched && f.id === 1) { const r = byLead(s.runners).find((x) => x.steal && !settled(x)); if (r && timeTo(r, r.from + 1) > throwTime(f, BASES[r.from + 1]!, f.arm) - 0.5) throwTo(s, r.from + 1); return; }
  let best = 0, top = 0, onFoot = false;
  for (const r of byLead(s.runners)) {
    if (settled(r)) continue;
    const b = r.back ? r.from : nextBase(r); if (b < 1 || b > 4) continue;
    const c = s.fielders[s.cover[b]!], time = r.back ? timeTo(r, r.from) : timeTo(r, b), foot = Math.max(0, dist(f, BASES[b]!) - 1.1) / f.speed, toss = c && c !== f ? Math.max(throwTime(f, BASES[b]!, f.arm), Math.max(0, dist(c, BASES[b]!) - 1) / c.speed) : 99;
    const mine = Math.min(foot, toss), spare = time - mine - (r.back || forced(s.runners, r) ? 0.05 : 0.2);
    if (spare <= 0) continue;
    const worth = outsNow(s) === 2 ? 5 + Math.min(spare, 1.5) : [0, 2.2, 4, 3.4, 5][b]! + Math.min(spare, 0.6) * 2;
    if (worth > top) { top = worth; best = b; onFoot = foot <= toss + 0.15; }
  }
  if (best) { if (onFoot) s.carry = best; else throwTo(s, best); return; }
  s.carry = 0;
  // Nothing on: get it in from the outfield, ahead of the lead runner
  if (f.y > 50) { const lead = byLead(s.runners).find((r) => r.s < 4), b = Math.min(4, lead ? Math.floor(Math.max(lead.goal, lead.s)) + 1 : 2); const to = s.cover[b]! >= 0 && s.cover[b] !== f.id ? b : 2; if (s.cover[to] !== f.id && s.cover[to]! >= 0) throwTo(s, to); }
}
function take(s: PlayState, f: Fielder) { Object.assign(s.ball, { state: 'held', by: f.id, x: f.x, y: f.y, z: 1.1 }); f.busy = TUNE.transfer; s.held = 0; s.carry = 0; }
/** Someone has the ball off the bat, caught or picked up. */
function gather(s: PlayState, f: Fielder) {
  const air = inAir(s); take(s, f); say(s, air ? 'catch' : 'pick', f, f.id); if (!air) return;
  s.caught = true; for (const r of s.runners) if (r.from > 0 && r.s > r.from) r.back = true;
  const me = s.runners.find((r) => r.from === 0)!; if (!me.out) putOut(s, me, 'fly', 0, f.id);
}
/** A person throws, or runs it there when they are close or nobody is covering. One order can wait until the ball is ready. */
function serve(s: PlayState, f: Fielder) {
  const b = s.want; if (!b) { s.held += TICK; if (s.held > s.help) decide(s, f); return; }
  s.want = 0; s.held = 0; const c = s.cover[b]!;
  if (c === f.id || c < 0 || dist(f, BASES[b]!) < 3) s.carry = b; else throwTo(s, b);
}
/** One dive per play, by whoever is closest to the ball. */
function dive(s: PlayState) {
  if (s.help < 0 || s.phase !== 'live' || s.ball.state !== 'loose' || s.dived >= 0 || s.since < 0.2) return;
  const b = s.ball, f = s.fielders.filter((x) => x.busy <= 0).sort((x, y) => dist(x, b) - dist(y, b))[0]; if (!f) return;
  s.dived = f.id; f.face = b.x > f.x ? 1 : -1; say(s, 'dive', f, f.id);
  if (dist(f, b) > TUNE.diveReach || b.z > TUNE.diveUp || nextFloat(s.rng) > TUNE.diveHold) { f.busy = TUNE.diveMiss; if (f.id === s.chaser) assign(s); return; }
  f.x = b.x; f.y = b.y; s.chaser = f.id; gather(s, f); f.busy += TUNE.diveGet; coverBases(s, f.x > 0);
}
function field(s: PlayState) {
  const { ball: b } = s;
  for (const f of s.fielders) if (f.busy > 0) f.busy -= TICK;
  const ready = s.since >= TUNE.react || !!s.pitched;
  for (const f of s.fielders) {
    if (!ready || (b.state === 'held' && b.by === f.id)) continue;
    if (f.id === s.chaser && b.state === 'loose') { if (f.busy <= 0) walk(f, s.path!.at[Math.min(s.pick, s.path!.at.length - 1)]!, 0.2); continue; }
    const base = s.cover.indexOf(f.id); if (base > 0) walk(f, BASES[base]!); else if (f.id >= 6) walk(f, b, 9);
  }
  if (b.state === 'loose') {
    const p = s.path!, f = s.fielders[s.chaser]!, before = b.z; s.step++; Object.assign(b, p.at[Math.min(s.step, p.at.length - 1)]!);
    if (s.step === p.land && before > 0) say(s, 'landed');
    if (s.step >= p.at.length - 1 && p.end) { leave(s, p.end); return; }
    if (!p.fair && s.step >= p.land) { finish(s, { type: 'foul' }); return; }
    // Beaten to the spot, or the ball rolled by: choose again
    if (s.step > s.pick + 6 && s.step % 6 === 0) { assign(s); return; }
    if (s.step >= s.pick && dist(f, b) <= TUNE.reachOut + 0.6 && f.busy <= 0) {
      const air = inAir(s), hard = air ? 0.55 : 1;
      if (!s.error && !s.called && nextFloat(s.rng) < (TUNE.error - f.glove * TUNE.errorPer) * hard) {
        // Off the glove, and everybody has to start again
        s.error = true; say(s, 'error', f, f.id); if (!p.fair) { finish(s, { type: 'foul' }); return; }
        s.path = fly({ x: b.x, y: b.y, z: Math.min(b.z, 1) }, { vx: (nextFloat(s.rng) - 0.5) * 7, vy: 2 + nextFloat(s.rng) * 3, vz: 1 }, true); s.path.land = 0; s.step = 0; f.busy = 0.7; assign(s); return;
      }
      gather(s, f);
    }
  } else if (b.state === 'thrown') {
    const t = s.toss!, to = BASES[t.base]!, c = s.fielders[s.cover[t.base]!]; t.t += TICK; const q = Math.min(1, t.t / t.time);
    b.x = t.from.x + (to.x - t.from.x) * q; b.y = t.from.y + (to.y - t.from.y) * q; b.z = 1.5 + q * (1 - q) * t.time * t.time * 5;
    if (q >= 1 && c && dist(c, to) < 1.1) { s.toss = null; take(s, c); say(s, 'mitt', c, c.id); c.busy = TUNE.transfer * 0.75; judge(s); }
  } else if (b.state === 'held') {
    const f = s.fielders[b.by]!; if (f.busy <= 0 && !over(s)) { if (s.help >= 0) { if (s.want || !s.carry) serve(s, f); } else if (!s.carry || s.tick % 6 === 0) decide(s, f); if (s.carry && b.state === 'held') { walk(f, BASES[s.carry]!, 0.5); if (s.help >= 0 && dist(f, BASES[s.carry]!) < 0.6) s.carry = 0; } }
    if (b.state === 'held') { b.x = f.x; b.y = f.y; b.z = 1.1; }
  }
}
/** Over the fence, or into the seats. */
function leave(s: PlayState, end: 'homer' | 'double' | 'stands') {
  if (end === 'stands') { finish(s, { type: 'foul' }); return; }
  say(s, end); const n = end === 'homer' ? 4 : 2;
  for (const r of byLead(s.runners)) { r.back = false; r.goal = Math.min(4, r.from + n); if (r.goal === 4) { s.runs.push({ slot: r.slot, tick: s.tick }); } }
  finish(s, live(s, end));
}
function live(s: PlayState, end: 'homer' | 'double' | null = null): Outcome {
  const me = s.runners.find((r) => r.from === 0)!, bases: (number | null)[] = [null, null, null];
  // Anybody still between bases when time is called goes to the last one they touched
  let limit = 4;
  for (const r of byLead(s.runners)) { const b = Math.min(end ? r.goal : Math.max(1, Math.floor(r.s + 1e-6)), limit - 1 + (end && r.goal === 4 ? 1 : 0)); if (b >= 4) continue; if (b >= 1) { bases[b - 1] = r.slot; limit = b; } }
  const last = s.outs.at(-1), third = over(s), wiped = third && (last!.how === 'force' || last!.how === 'infield fly' || (last!.how === 'fly'));
  const runs = wiped ? [] : s.runs.map((r) => r.slot), at = me.out ? 0 : end === 'homer' ? 4 : end === 'double' ? 2 : me.scored ? 4 : bases.indexOf(me.slot) + 1;
  // On a mistake the batter keeps credit only for bases already won, which here means none
  const hit = me.out ? (me.s >= 1 && last?.how !== 'fly' ? 1 : 0) : s.error || s.choice ? 0 : at;
  return { type: 'live', outs: s.outs, runs, bases: third ? [null, null, null] : bases, hit, batterBase: at, error: s.error, homer: end === 'homer', rule: end === 'double' };
}
/** Sends somebody as the pitcher gets ready. */
function steal(s: PlayState, t: number) {
  if (s.phase === 'live' || t > 0.25 || s.runners.some((r) => r.steal)) return;
  const early = t < -TUNE.legLift;
  for (const r of stealers(s.runners)) { r.steal = true; r.goal = r.from + 1; r.wait = early ? TUNE.slowJump - TUNE.legLift - t : TUNE.jump; say(s, early ? 'slow' : 'steal', place(r), r.slot); }
  s.chaser = 1; coverBases(s, false);
}
/** Runners on the move before the ball is hit, and whoever has to cover for them. */
function dash(s: PlayState, t: number) {
  for (const r of byLead(s.runners)) {
    if (!r.steal) continue; if (r.wait > 0) { r.wait -= TICK; continue; }
    if (r.s === r.from) r.s += TUNE.lead[r.from]!; r.s = Math.min(r.goal, r.s + (r.speed * TICK) / 27.43);
    if (t > 0) { const f = s.fielders[s.cover[r.goal]!]; if (f) walk(f, BASES[r.goal]!); }
  }
}
/** The pitch was not hit. Anybody stealing still has to be settled, unless the half inning or the walk already did. */
function letBy(s: PlayState, type: 'ball' | 'called' | 'swinging') {
  const third = type !== 'ball' && s.strikes === 2, walked = type === 'ball' && s.balls === 3;
  if (walked || (third && s.outsBefore === 2) || !s.runners.some((r) => r.steal)) { finish(s, { type }); return; }
  s.pitched = type; if (third) s.outsBefore++;
  s.phase = 'live'; s.since = 0; const f = s.fielders[1]!; take(s, f); f.busy = TUNE.peg + (nextFloat(s.rng) - 0.5) * 2 * TUNE.pegSpread; if (s.help >= 0) s.held = Math.max(0, s.help - 0.5);
}
function stolen(s: PlayState): Steal {
  const bases: (number | null)[] = [null, null, null]; for (const r of s.runners) if (alive(r)) bases[Math.max(r.from, Math.floor(r.s + 1e-6)) - 1] = r.slot;
  return { outs: s.outs, stolen: s.runners.filter((r) => r.steal && !r.out && r.s >= r.from + 1).map((r) => r.slot), runs: s.runs.map((r) => r.slot), bases: over(s) ? [null, null, null] : bases };
}
function finish(s: PlayState, o: Outcome) { s.outcome = o; s.phase = 'done'; }

function hit(s: PlayState) {
  const c = s.swing!.contact!; s.phase = 'live'; s.since = 0; s.path = fly({ x: 0, y: 0.4, z: s.pitch.z }, c); s.step = 0; s.want = 0; s.ball.state = 'loose'; Object.assign(s.ball, s.path.at[0]!); say(s, 'crack');
  s.runners.push(newRunner(s.batter, 0, s.hitter.speed)); assign(s);
  const p = s.path.at[Math.min(s.path.land, s.path.at.length - 1)]!, on = (b: number) => s.runners.some((r) => r.from === b);
  // Easy pop-up with a force at third: the batter is out at once, so nobody can be tricked into a double play
  if (s.outsBefore < 2 && on(1) && on(2) && s.path.fair && !s.path.end && s.path.top > 8 && s.chaser < 6 && s.pick < s.path.land && p.y < 48) { s.called = true; putOut(s, s.runners.at(-1)!, 'infield fly', 0, s.chaser); }
}
/**
 * Picks the runner a base must be meant for. The nearest one behind it is sent there; if they are already
 * on the way, somebody just past it, or about to run through it, is told to stop there instead.
 */
function order(s: PlayState, base: number) {
  if (s.phase !== 'live' || s.since < TUNE.orderAfter || over(s)) return;
  const lead = byLead(s.runners), behind = lead.find((r) => r.s < base && !r.back);
  if (behind && Math.max(behind.goal, behind.wish) < base) { if (freeAhead(s, behind, base)) { behind.wish = base; behind.held = false; say(s, 'send', place(behind), behind.slot); } return; }
  const r = behind && behind.goal > base ? behind : lead.find((x) => x.s > base && x.s < base + 1 && x.goal > x.s && !x.back);
  if (!r || base > 3 || (forced(s.runners, r) && base < r.from + 1) || !freeBehind(s, r, base)) return;
  r.goal = base; r.wish = 0; r.held = true; say(s, 'stay', place(r), r.slot);
}
export function stepPlay(s: PlayState, inputs: readonly PlayInput[] = []) {
  if (s.outcome) return;
  s.tick++; const t = pitchTime(s);
  for (const i of inputs) {
    if (i.action === 'base') order(s, i.base);
    else if (i.action === 'throw') { if (s.help >= 0 && (s.phase === 'live' || s.runners.some((r) => r.steal)) && i.base >= 1 && i.base <= 4) s.want = i.base; }
    else if (i.action === 'dive') dive(s);
    else if (i.action === 'steal') steal(s, t);
    // Pressing during the windup does nothing, so an itchy finger is not punished
    else if (s.phase === 'pitch' && s.swungAt < 0 && t > 0.12) { s.swungAt = s.tick; s.swing = swingAt(s.rng, s.hitter, s.pitch, s.arm.movement, t - bestSwing(s.pitch)); say(s, 'swing', s.ball, s.batter); }
  }
  if (s.phase !== 'live') dash(s, t);
  if (s.phase === 'windup') { if (t >= 0) { s.phase = 'pitch'; s.ball.state = 'pitch'; say(s, 'pitch'); } return; }
  if (s.phase === 'pitch') {
    const contact = s.swing?.contact, meet = contact ? Math.max(s.pitch.time, s.swungAt * TICK - TUNE.windup + TUNE.swingLead * 0.6) : s.pitch.time;
    Object.assign(s.ball, pitchAt(s.pitch, Math.min(t, s.pitch.time * 1.06), s.arm.movement));
    if (contact && t >= meet) { hit(s); return; }
    // A late swing still counts until the ball is in the mitt
    if (t < s.pitch.time + TUNE.window - TUNE.swingLead + 0.05 || (contact && t < meet)) return;
    s.ball.state = 'mitt'; say(s, 'mitt'); if (s.swing) say(s, 'miss');
    letBy(s, s.swing ? 'swinging' : isStrike(s.pitch) ? 'called' : 'ball'); return;
  }
  s.since += TICK;
  field(s); if (s.outcome) return;
  if (!over(s)) { run(s); judge(s); }
  const still = over(s) || (s.ball.state === 'held' && !s.carry && s.runners.every((r) => !alive(r) || settled(r)));
  s.quiet = still ? s.quiet + TICK : 0;
  if (s.quiet > (over(s) ? 0.5 : 0.75) || s.since > TUNE.hardStop) finish(s, s.pitched ? { type: s.pitched, steal: stolen(s) } : live(s));
}
export const positionOf = (id: number) => POSITIONS[id]!;
/** The same seed and presses always give the same play. */
export const playSeed = (seed: number) => createRng(seed);
