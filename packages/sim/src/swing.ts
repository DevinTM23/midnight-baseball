import { clamp } from './field.ts';
import { isStrike, type Pitch } from './pitch.ts';
import { bell, type Rng } from './rng.ts';
import { TUNE } from './tuning.ts';

export type Timing = 'perfect' | 'early' | 'late';
export interface Contact { vx: number; vy: number; vz: number }
/** `off` is seconds from the best moment: below zero is early. `contact` is null for a miss. */
export interface Swing { off: number; timing: Timing; quality: number; contact: Contact | null }
export interface Hitter { contact: number; power: number; bats: 'L' | 'R' }

/** Timing alone decides direction and most of the power; a little luck decides the rest. */
export function swingAt(rng: Rng, hitter: Hitter, pitch: Pitch, movement: number, off: number): Swing {
  const strike = isStrike(pitch), late = Math.abs(off), timing: Timing = late <= TUNE.perfect ? 'perfect' : off < 0 ? 'early' : 'late';
  const window = (TUNE.window + (hitter.contact - 5) * TUNE.windowPer - (movement - 5) * TUNE.movementPer) * (strike ? 1 : TUNE.chase);
  // Always the same number of draws, so that one swing never changes the luck of the next
  const aim = bell(rng), hard = bell(rng), lift = bell(rng);
  if (late > window) return { off, timing, quality: 0, contact: null };
  const quality = clamp(1 - Math.max(0, late - TUNE.perfect) / (window - TUNE.perfect), 0, 1) * (strike ? 1 : 0.55);
  // Right-handers pull to left field, which is towards smaller x
  const pull = hitter.bats === 'R' ? -1 : 1, u = (pull * -off) / TUNE.foulAt + aim * TUNE.spray;
  const speed = Math.max(9, TUNE.exitBase + (TUNE.exitPower + (hitter.power - 5) * TUNE.exitPer) * quality + hard * TUNE.exitSpread);
  const w = TUNE.slope + lift * (TUNE.slopeSpread + TUNE.slopeWild * (1 - quality)) + (pitch.z - 0.8) * 0.2;
  const flat = speed / Math.sqrt(1 + w * w), n = Math.sqrt(1 + u * u);
  return { off, timing, quality, contact: { vx: (flat * u) / n, vy: flat / n, vz: flat * w } };
}
