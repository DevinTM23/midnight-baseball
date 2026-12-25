import { clamp } from './field.ts';
import { TUNE } from './tuning.ts';

export const PITCHES = ['fastball', 'curveball', 'slider', 'changeup'] as const;
export type PitchKind = (typeof PITCHES)[number];
/** `x` and `z` are where it crosses the plate; `time` is how long it takes to get there. */
export interface Pitch { kind: PitchKind; x: number; z: number; time: number }
export interface Arm { speed: number; control: number; movement: number; stamina: number }

/** The strike zone, with half a ball added all round. */
export const ZONE = { half: 0.26, low: 0.48, high: 1.12, mid: 0.8 } as const;
export const isStrike = (p: { x: number; z: number }) => Math.abs(p.x) <= ZONE.half && p.z >= ZONE.low && p.z <= ZONE.high;
/** How far each kind bends on its way, before the pitcher's own movement: sideways, then up. */
const BEND: Record<PitchKind, readonly [number, number]> = { fastball: [0.03, 0.04], curveball: [0.12, -0.55], slider: [-0.42, -0.14], changeup: [0.12, -0.26] };
export const RELEASE = { x: -0.45, y: 16.6, z: 1.85 } as const;

export function makePitch(kind: PitchKind, x: number, z: number, arm: Arm, pace = 1): Pitch {
  return { kind, x: clamp(x, -0.9, 0.9), z: clamp(z, 0.08, 1.8), time: (TUNE.flight[kind] - (arm.speed - 5) * TUNE.flightPer) / pace };
}
/** Where the ball is, `t` seconds after leaving the hand. */
export function pitchAt(p: Pitch, t: number, movement = 5): { x: number; y: number; z: number } {
  const q = t / p.time, [bx, bz] = BEND[p.kind], m = 0.7 + movement * 0.06, late = (q - q * q * q) * m;
  return { x: RELEASE.x + (p.x - RELEASE.x) * q - bx * late, y: RELEASE.y * (1 - q), z: RELEASE.z + (p.z - RELEASE.z) * q - bz * late };
}
