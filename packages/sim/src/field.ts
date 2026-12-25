/** The field. Home plate is 0, 0; y runs to center field and x towards first base. Fair ground is where y is at least |x|. */
export interface Point { x: number; y: number }
export const BASE_GAP = 27.43;
const K = BASE_GAP / Math.SQRT2;
/** Home, first, second, third, and home again. */
export const BASES: readonly Point[] = [{ x: 0, y: 0 }, { x: K, y: K }, { x: 0, y: 2 * K }, { x: -K, y: K }, { x: 0, y: 0 }];
export const MOUND: Point = { x: 0, y: 18.4 };
export const WALL = 2.4, LINE_FENCE = 100, CENTER_FENCE = 122;
/** Where each fielder stands. */
export const SPOTS: readonly Point[] = [{ x: 0, y: 17 }, { x: 0, y: -1.6 }, { x: 18, y: 25.5 }, { x: 10.5, y: 39 }, { x: -18.5, y: 25 }, { x: -10.5, y: 39.5 }, { x: -42, y: 77 }, { x: 0, y: 94 }, { x: 42, y: 77 }];
export const POSITIONS = ['P', 'C', '1B', '2B', '3B', 'SS', 'LF', 'CF', 'RF'] as const;

export const dist = (a: Point, b: Point) => Math.sqrt((a.x - b.x) ** 2 + (a.y - b.y) ** 2);
export const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
export const isFair = (p: Point) => p.y >= Math.abs(p.x);
/** How far the fence is from home in this direction. */
export function fenceAt(p: Point): number {
  const r = Math.sqrt(p.x * p.x + p.y * p.y) || 1, c = clamp((p.y / r - Math.SQRT1_2) / (1 - Math.SQRT1_2), 0, 1);
  return LINE_FENCE + (CENTER_FENCE - LINE_FENCE) * c;
}
/** How far outside the nearer foul line, or below zero in fair ground. */
export const outside = (p: Point) => (Math.abs(p.x) - p.y) / Math.SQRT2;
/** Where somebody is along the bases: 0 is home, 1 first, 1.5 halfway to second, 4 home again. */
export function onPath(s: number): Point {
  const i = Math.min(3, Math.floor(s)), a = BASES[i]!, b = BASES[i + 1]!, t = s - i;
  return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t };
}
