import { dist, fenceAt, isFair, outside, WALL, type Point } from './field.ts';
import { GRAVITY, TICK, TUNE } from './tuning.ts';

export interface Spot3 extends Point { z: number }
/** Where a loose ball will be on every tick, worked out once when it is hit. */
export interface Path { at: Spot3[]; /** Tick it first touches the ground (or the length, if never). */ land: number; fair: boolean; /** How it leaves play, on the last tick. */ end: 'homer' | 'double' | 'stands' | null; top: number }

const PAST_BASES = 38.8;
/** Follows the ball until it rests or leaves the field. */
export function fly(from: Spot3, v: { vx: number; vy: number; vz: number }, touched = false): Path {
  let { x, y, z } = from, { vx, vy, vz } = v, land = touched ? 0 : -1, end: Path['end'] = null, fair: boolean | null = touched ? true : null, top = z;
  const at: Spot3[] = [{ x, y, z }];
  for (let i = 1; i < 1200; i++) {
    const speed = Math.sqrt(vx * vx + vy * vy + vz * vz), rolling = z <= 0 && vz === 0;
    if (rolling) { const s = Math.max(0, speed - TUNE.roll * TICK) / (speed || 1); vx *= s; vy *= s; if (speed < 0.35) break; }
    else { const k = 1 - TUNE.drag * speed * TICK; vx *= k; vy *= k; vz = vz * k - GRAVITY * TICK; }
    const px = x, py = y; x += vx * TICK; y += vy * TICK; z += vz * TICK; top = Math.max(top, z);
    if (z <= 0 && !rolling) {
      z = 0; vz = vz < -1.4 ? -vz * TUNE.bounce : 0; vx *= TUNE.bounceKeep; vy *= TUNE.bounceKeep;
      if (land < 0) { land = i; if (fair === null && (y + Math.abs(x) >= PAST_BASES || y < 0)) fair = isFair({ x, y }); }
    }
    // A ball already on the ground is judged as it passes first or third
    if (fair === null && land >= 0 && y + Math.abs(x) >= PAST_BASES) fair = isFair({ x, y });
    const here = { x, y }, r = Math.sqrt(x * x + y * y);
    if (outside(here) > 17 || y < -13) { end = 'stands'; fair ??= false; at.push({ x, y, z }); break; }
    if (r >= fenceAt(here) && y > 0 && outside(here) < 3) {
      if (z > WALL) { fair ??= isFair(here); end = !fair ? 'stands' : land < 0 ? 'homer' : 'double'; at.push({ x, y, z }); break; }
      // Off the wall
      const nx = x / r, ny = y / r, into = vx * nx + vy * ny; x = px; y = py; vx = (vx - 1.35 * into * nx) * 0.7; vy = (vy - 1.35 * into * ny) * 0.7;
    }
    at.push({ x, y, z });
  }
  if (land < 0) land = at.length;
  return { at, land, fair: fair ?? isFair({ x, y }), end, top };
}
/** Seconds for a throw between two places. */
export const throwTime = (a: Point, b: Point, arm: number) => { const d = dist(a, b); return d / (TUNE.arm + arm * TUNE.armPer) + (d > TUNE.relayFrom ? TUNE.relay : 0); };
