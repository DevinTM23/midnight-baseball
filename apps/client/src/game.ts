import { botInputs, createBot, createMatch, nextPlay, playFinished, simulateHalf, stepPlay, TICK, type Match, type PlayInput, type PlayState, type Report, type Side } from '@midnight-baseball/sim';

/** `result` is a short look at what just happened, `break` is before you bat, `over` is the final score. */
export type Mode = 'ready' | 'live' | 'result' | 'break' | 'over' | 'paused';
/** Runs a game: you bat, and for now the computer plays the other half quickly. Holds no browser state. */
export class Game {
  mode: Mode = 'ready'; match!: Match; play!: PlayState; report: Report | null = null;
  /** What happened while they batted. */
  theirs: Report[] = [];
  private resume: Mode = 'live'; private debt = 0; private wait = 0; private queue: PlayInput[] = [];
  /** Lets a test have the computer bat. */
  auto = false; private bot = createBot(1);
  constructor(seed: number, sides: [Side, Side], innings: number, pace: number) { this.begin(seed, sides, innings, pace); }
  begin(seed: number, sides: [Side, Side], innings: number, pace: number) { this.match = createMatch(seed, sides, innings, pace); this.report = null; this.theirHalf(); this.newPitch(); this.mode = 'ready'; }
  private theirHalf() { this.theirs = simulateHalf(this.match); }
  private newPitch() { this.play = nextPlay(this.match); this.bot = createBot(this.play.rng.s); this.debt = 0; this.queue = []; }
  /** The main button: start, resume, or go to bat. */
  advance() { if (this.mode === 'paused') this.mode = this.resume; else if (this.mode === 'ready' || this.mode === 'break') this.mode = 'live'; this.debt = 0; this.queue = []; }
  pause() { if (this.mode === 'live' || this.mode === 'result') { this.resume = this.mode; this.mode = 'paused'; } }
  act(input: PlayInput) { if (this.mode === 'live') this.queue.push(input); }
  frame(seconds: number) {
    if (this.mode === 'result') {
      this.wait -= seconds; const o = this.play.outcome!;
      // Everybody trots home after a home run
      if (o.type === 'live' && (o.homer || o.rule)) for (const r of this.play.runners) r.s = Math.min(r.goal, r.s + (seconds * r.speed) / 27.43);
      if (this.wait > 0) return;
      if (this.match.over) { this.mode = 'over'; return; }
      if (this.report!.sides) { this.theirHalf(); if (this.match.over) { this.mode = 'over'; return; } this.newPitch(); this.mode = 'break'; return; }
      this.newPitch(); this.mode = 'live'; return;
    }
    if (this.mode !== 'live') return;
    this.debt += Math.min(seconds, 0.1);
    while (this.debt >= TICK && !this.play.outcome) { const inputs = this.auto ? botInputs(this.bot, this.play, this.match.balls, this.match.strikes) : this.queue; stepPlay(this.play, inputs); this.queue = []; this.debt -= TICK; }
    if (!this.play.outcome) return;
    this.report = playFinished(this.match, this.play); this.mode = 'result';
    this.wait = this.report.result === 'homer' ? 4 : this.play.outcome.type === 'live' ? 1.7 : this.report.done ? 1.5 : 0.95;
  }
}
