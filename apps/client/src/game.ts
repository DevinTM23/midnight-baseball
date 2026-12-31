import { batSkill, batting, changePitcher, botInputs, botPitch, clamp, createBot, createMatch, nextPlay, PITCHES, playFinished, simulateHalf, stepPlay, throwPitch, TICK, type Level, type Match, type PitchKind, type PlayInput, type PlayState, type Report, type Side } from '@midnight-baseball/sim';

/** `aim` waits for you to throw, `result` is a short look at what just happened, `break` is between halves, `over` is the final score. */
export type Mode = 'ready' | 'aim' | 'live' | 'result' | 'break' | 'over' | 'paused';
/** Where the aiming ring moves, as far off the plate as anybody would want. */
export const AIM = { x: 0.5, low: 0.2, high: 1.4 } as const;
/** Seconds for the ring to close, and to open again. */
const RING = 0.62;
/** Runs a game: you pitch and field, then you bat. Holds no browser state. */
export class Game {
  mode: Mode = 'ready'; match!: Match; play!: PlayState; report: Report | null = null;
  aim = { kind: PITCHES[0] as PitchKind, x: 0, z: 0.8 }; private beat = 0;
  /** Arrow keys being held, which slide the aim. */
  slide = { x: 0, z: 0 };
  private resume: Mode = 'live'; private debt = 0; private wait = 0; private queue: PlayInput[] = [];
  /** Lets a test have the computer play your side. */
  auto = false; private bot = createBot(1);
  constructor(seed: number, sides: [Side, Side], innings: number, pace: number, level: Level = 'normal') { this.begin(seed, sides, innings, pace, level); }
  begin(seed: number, sides: [Side, Side], innings: number, pace: number, level: Level = 'normal') { this.match = createMatch(seed, sides, innings, pace, level); this.report = null; this.newPitch(); this.mode = 'ready'; }
  /** Your side is on the mound. */
  get defending() { return batting(this.match) === 1; }
  /** How open the ring is: 0 closed, 1 wide open. */
  get ring() { return Math.abs(((this.beat / RING) % 2) - 1); }
  private newPitch() { const d = this.defending; this.play = nextPlay(this.match, undefined, d && !this.auto); this.bot = createBot(this.play.rng.s, batSkill(this.match)); this.debt = 0; this.queue = []; this.beat = RING; this.slide = { x: 0, z: 0 }; }
  private go() { this.mode = this.defending ? 'aim' : 'live'; }
  /** The main button: start, resume, or go out and play. */
  advance() { if (this.mode === 'paused') this.mode = this.resume; else if (this.mode === 'ready' || this.mode === 'break') this.go(); this.debt = 0; this.queue = []; this.slide = { x: 0, z: 0 }; }
  /** Lets the computer finish their half. */
  skip() { if (!this.defending || this.match.over || !['ready', 'break', 'aim', 'paused'].includes(this.mode)) return; this.report = simulateHalf(this.match).at(-1)!; if (this.match.over) { this.mode = 'over'; return; } this.newPitch(); this.mode = 'break'; }
  pause() { if (this.mode === 'live' || this.mode === 'result' || this.mode === 'aim') { this.resume = this.mode; this.mode = 'paused'; } }
  act(input: PlayInput) { if (this.mode === 'live') this.queue.push(input); }
  choose(i: number) { const k = PITCHES[i]; if (k) this.aim.kind = k; }
  /** Brings somebody in from the bullpen, between pitches. */
  relieve(at: number) { if (!['aim', 'break', 'ready'].includes(this.mode) || !this.defending || !changePitcher(this.match, 0, at)) return false; this.newPitch(); return true; }
  target(x: number, z: number) { this.aim.x = clamp(x, -AIM.x, AIM.x); this.aim.z = clamp(z, AIM.low, AIM.high); }
  /** Throws the chosen pitch at the target. The more closed the ring, the closer it gets. */
  throw() {
    if (this.mode !== 'aim') return;
    if (this.auto) { const m = this.match; this.play.pitch = botPitch(m.rng, m.sides[0].pitcher, m.balls, m.strikes); } else throwPitch(this.match, this.play, this.aim.kind, this.aim.x, this.aim.z, this.ring);
    this.mode = 'live'; this.debt = 0; this.queue = [];
  }
  frame(seconds: number) {
    if (this.mode === 'aim') { this.beat += Math.min(seconds, 0.1); const s = Math.min(seconds, 0.1) * 0.75; if (this.slide.x || this.slide.z) this.target(this.aim.x + this.slide.x * s, this.aim.z + this.slide.z * s); if (this.auto) this.throw(); return; }
    if (this.mode === 'result') {
      this.wait -= seconds; const o = this.play.outcome!;
      // Everybody trots home after a home run
      if (o.type === 'live' && (o.homer || o.rule)) for (const r of this.play.runners) r.s = Math.min(r.goal, r.s + (seconds * r.speed) / 27.43);
      if (this.wait > 0) return;
      if (this.match.over) { this.mode = 'over'; return; }
      this.newPitch(); if (this.report!.sides) this.mode = 'break'; else this.go(); return;
    }
    if (this.mode !== 'live') return;
    this.debt += Math.min(seconds, 0.1); const m = this.match;
    while (this.debt >= TICK && !this.play.outcome) { const them = this.defending || this.auto ? botInputs(this.bot, this.play, m.balls, m.strikes) : []; stepPlay(this.play, [...them, ...(this.auto ? [] : this.queue)]); this.queue = []; this.debt -= TICK; }
    if (!this.play.outcome) return;
    this.report = playFinished(m, this.play); this.mode = 'result';
    this.wait = this.report.result === 'homer' ? 4 : this.play.outcome.type === 'live' ? 1.7 : this.report.done ? 1.5 : 0.95;
  }
}
