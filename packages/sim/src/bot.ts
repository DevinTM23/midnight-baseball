import { clamp } from './field.ts';
import { isStrike, makePitch, PITCHES, ZONE, type Arm, type Pitch } from './pitch.ts';
import { bestSwing, pitchTime, type PlayInput, type PlayState } from './play.ts';
import { stealers } from './runners.ts';
import { TUNE } from './tuning.ts';
import { bell, createRng, nextFloat, range, type Rng } from './rng.ts';

/** The computer pitcher: tries for a strike more often when behind, and misses by more with poor control. */
export function botPitch(rng: Rng, arm: Arm, balls: number, strikes: number, pace = 1): Pitch {
  const kind = PITCHES[nextFloat(rng) < 0.46 ? 0 : 1 + Math.floor(nextFloat(rng) * 3)]!, tease = strikes === 2 && balls < 3 ? 0.42 : balls === 3 ? 0.12 : 0.36, wide = nextFloat(rng) < tease;
  const side = nextFloat(rng) < 0.5 ? -1 : 1, x = wide ? side * range(rng, 0.27, 0.48) : range(rng, -0.2, 0.2), z = wide && nextFloat(rng) < 0.5 ? (nextFloat(rng) < 0.6 ? range(rng, 0.18, 0.44) : range(rng, 1.15, 1.35)) : range(rng, ZONE.low + 0.06, ZONE.high - 0.06);
  const miss = 0.135 - arm.control * 0.009;
  return makePitch(kind, x + bell(rng) * miss, z + bell(rng) * miss, arm, pace);
}
export interface Bot { rng: Rng; /** Seconds into the pitch to swing, once decided. Null to let it go. */ at: number | null; ready: boolean; /** Has thought about stealing. */ looked: boolean; /** How well it times pitches; 1 is normal. */ skill: number }
export const createBot = (seed: number, skill = 1): Bot => ({ rng: createRng(seed ^ 0x5bd1e995), at: null, ready: false, looked: false, skill });
export function botInputs(bot: Bot, s: PlayState, balls: number, strikes: number): PlayInput[] {
  if (s.phase === 'windup') {
    if (bot.looked || pitchTime(s) < -TUNE.legLift) return [];
    bot.looked = true; const r = stealers(s.runners)[0]; if (!r) return [];
    // Only the quick ones, and third less often
    const quick = (r.speed - TUNE.legs) / TUNE.legsPer; return nextFloat(bot.rng) < clamp((quick - 4.5) * 0.05, 0, 0.2) * (r.from === 1 ? 1 : 0.4) ? [{ action: 'steal' }] : [];
  }
  if (!bot.ready) {
    bot.ready = true; const { pitch: p, hitter: h } = s;
    const edge = Math.max(Math.abs(p.x) - ZONE.half, ZONE.low - p.z, p.z - ZONE.high), eager = strikes === 2 ? 0.14 : balls === 3 ? -0.2 : 0;
    const chance = isStrike(p) ? clamp(0.7 + eager, 0, 0.95) : clamp(0.42 - edge * 1.6 + eager - h.contact * 0.012, 0.03, 0.6), go = nextFloat(bot.rng) < chance;
    // Pitches on the edges are harder to time, and the same pitch again is easier
    const edgy = clamp(1 + edge / 0.16, 0, 1), hard = s.help < 0 ? 1 : (0.94 + TUNE.corner * edgy) * (1 - TUNE.seen * Math.min(3, s.seen)) * (1 + (s.arm.speed - 5) * TUNE.heat), off = (bell(bot.rng) * (0.098 - h.contact * 0.0022 + s.arm.movement * 0.0012) * hard) / bot.skill;
    // Off-speed pitches fool people into swinging early
    bot.at = go ? bestSwing(p) + off + (p.kind === 'fastball' ? 0.006 : -0.01) : null;
  }
  return bot.at !== null && s.swungAt < 0 && pitchTime(s) >= bot.at - 1 / 60 ? [{ action: 'swing' }] : [];
}
