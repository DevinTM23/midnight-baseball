import { disc } from './pixels.ts';

/** Colors for one side. */
export interface Kit { shirt: string; trim: string; pants: string; cap: string }
export interface Tone { skin: string; hair: string }
/** Joints as parts of body height: x to the right, y up from the feet. */
type J = readonly [number, number];
interface Body { hip: J; neck: J; head: J; elbows: [J, J]; hands: [J, J]; knees: [J, J]; feet: [J, J] }
const mix = (a: number, b: number, t: number) => a + (b - a) * t, soft = (t: number) => { const u = Math.min(1, Math.max(0, t)); return u * u * (3 - 2 * u); };
const between = (a: Body, b: Body, t: number): Body => { const m = (p: J, q: J): J => [mix(p[0], q[0], t), mix(p[1], q[1], t)], two = (p: [J, J], q: [J, J]): [J, J] => [m(p[0], q[0]), m(p[1], q[1])]; return { hip: m(a.hip, b.hip), neck: m(a.neck, b.neck), head: m(a.head, b.head), elbows: two(a.elbows, b.elbows), hands: two(a.hands, b.hands), knees: two(a.knees, b.knees), feet: two(a.feet, b.feet) }; };
type G = CanvasRenderingContext2D;

/** A person built from thick, hard-edged pixel strokes, for the close view where poses have to move smoothly. */
export function figure(g: G, x: number, y: number, tall: number, b: Body, kit: Kit, tone: Tone, o: { flip?: boolean; bat?: { angle: number; long: number }; glove?: 0 | 1; helmet?: boolean; number?: string; back?: boolean } = {}) {
  const f = o.flip ? -1 : 1, at = (j: J) => [x + j[0] * tall * f, y - j[1] * tall] as const;
  const parts: [J, J, number, number, string][] = [];
  const limb = (a: J, c: J, r0: number, r1: number, color: string) => parts.push([a, c, r0 * tall, r1 * tall, color]);
  const shade = '#c9c4b0';
  for (const i of [1, 0] as const) { limb(b.hip, b.knees[i], 0.062, 0.05, i ? shade : kit.pants); limb(b.knees[i], b.feet[i], 0.045, 0.034, i ? shade : kit.pants); limb([mix(b.knees[i][0], b.feet[i][0], 0.62), mix(b.knees[i][1], b.feet[i][1], 0.62)], b.feet[i], 0.036, 0.034, kit.trim); limb(b.feet[i], [b.feet[i][0] + 0.05, b.feet[i][1]], 0.03, 0.024, '#17142c'); }
  const arm = (i: 0 | 1) => { const s: J = [b.neck[0] + (i ? 0.03 : -0.03), b.neck[1] - 0.05]; limb(s, b.elbows[i], 0.05, 0.042, kit.shirt); limb(b.elbows[i], b.hands[i], 0.034, 0.03, tone.skin); if (o.glove === i) limb(b.hands[i], b.hands[i], 0.062, 0.062, '#7a4422'); };
  arm(1); limb(b.hip, [b.neck[0], b.neck[1] - 0.06], 0.08, 0.1, kit.shirt); limb(b.neck, b.head, 0.035, 0.035, tone.skin); limb(b.head, b.head, 0.07, 0.07, tone.skin);
  const crown: J = [b.head[0] - 0.006, b.head[1] + 0.028]; limb(crown, crown, 0.075, 0.075, kit.cap); if (!o.back) limb([b.head[0] + 0.05, b.head[1] + 0.025], [b.head[0] + 0.115, b.head[1] + 0.018], 0.016, 0.012, kit.cap); if (o.helmet) limb([b.head[0] - 0.02, b.head[1] - 0.02], [b.head[0] - 0.01, b.head[1]], 0.036, 0.04, kit.cap);
  if (o.bat) { const h = b.hands[0], a = o.bat.angle, end: J = [h[0] + Math.cos(a) * 0.46 * o.bat.long, h[1] + Math.sin(a) * 0.46 * o.bat.long]; limb(h, end, 0.012, 0.028, '#d9a562'); }
  arm(0);
  const draw = (grow: number, color?: string) => { for (const [a, c, r0, r1, paint] of parts) { const [ax, ay] = at(a), [cx, cy] = at(c), d = Math.hypot(cx - ax, cy - ay), n = Math.max(1, Math.ceil(d / Math.max(1.5, Math.min(r0, r1) * 0.6))); g.fillStyle = color ?? paint; for (let i = 0; i <= n; i++) { const t = i / n, r = mix(r0, r1, t) + grow; disc(g, ax + (cx - ax) * t, ay + (cy - ay) * t, r, r); } } };
  draw(1.2, '#160f1e'); draw(0);
}
const STANCE: Body = { hip: [-0.05, 0.47], neck: [0.02, 0.78], head: [0.05, 0.89], elbows: [[-0.13, 0.66], [0.08, 0.66]], hands: [[-0.09, 0.77], [-0.05, 0.75]], knees: [[-0.09, 0.26], [0.1, 0.27]], feet: [[-0.13, 0.03], [0.1, 0.06]] };
const LOAD: Body = { ...STANCE, hip: [-0.08, 0.46], neck: [-0.01, 0.77], head: [0.03, 0.88], hands: [[-0.14, 0.76], [-0.1, 0.74]], knees: [[-0.13, 0.26], [0.08, 0.31]], feet: [[-0.15, 0.03], [0.08, 0.12]] };
const STRIKE: Body = { hip: [0, 0.46], neck: [0.01, 0.76], head: [0.05, 0.86], elbows: [[0.1, 0.62], [0.16, 0.64]], hands: [[0.2, 0.56], [0.22, 0.57]], knees: [[-0.05, 0.24], [0.12, 0.25]], feet: [[-0.14, 0.04], [0.16, 0.05]] };
const WRAP: Body = { ...STRIKE, neck: [-0.01, 0.77], head: [0.03, 0.88], elbows: [[0.12, 0.74], [0.06, 0.72]], hands: [[-0.02, 0.86], [-0.04, 0.84]] };
/** The batter, `since` seconds after the swing began (below zero for no swing) and `ready` 0 to 1 as the pitch comes. */
export function batter(g: G, x: number, y: number, tall: number, kit: Kit, tone: Tone, flip: boolean, since: number, ready: number, lead: number, idle: number) {
  let b = between(STANCE, LOAD, soft(ready)), angle = 1.95 + Math.sin(idle * 5) * 0.07 * (1 - ready), long = 1;
  if (since >= 0) { const q = since / lead; if (q < 1) { const t = q * q * 0.6 + q * 0.4; b = between(LOAD, STRIKE, t); angle = mix(1.95, -0.12, t); long = 1 - Math.sin(t * Math.PI) * 0.45; } else { const t = soft((since - lead) / 0.2); b = between(STRIKE, WRAP, t); angle = mix(-0.12, 2.75, t); long = 1 - Math.sin(t * Math.PI) * 0.6; } }
  figure(g, x, y, tall, b, kit, tone, { flip, bat: { angle, long }, helmet: true });
}
const SET: Body = { hip: [0, 0.48], neck: [0, 0.79], head: [0, 0.9], elbows: [[-0.13, 0.64], [0.13, 0.64]], hands: [[-0.02, 0.66], [0.03, 0.66]], knees: [[-0.06, 0.26], [0.06, 0.26]], feet: [[-0.07, 0.03], [0.05, 0.03]] };
const KICK: Body = { ...SET, neck: [-0.02, 0.8], head: [-0.02, 0.91], knees: [[-0.04, 0.26], [0.1, 0.56]], feet: [[-0.05, 0.03], [0.08, 0.33]] };
const COCK: Body = { hip: [0.01, 0.42], neck: [0, 0.72], head: [0.01, 0.83], elbows: [[-0.2, 0.72], [0.17, 0.68]], hands: [[-0.24, 0.9], [0.27, 0.66]], knees: [[-0.12, 0.23], [0.12, 0.25]], feet: [[-0.2, 0.06], [0.14, 0.02]] };
const THROWN: Body = { hip: [0.03, 0.4], neck: [0.05, 0.66], head: [0.07, 0.76], elbows: [[-0.03, 0.6], [0.17, 0.55]], hands: [[0.09, 0.42], [0.12, 0.5]], knees: [[-0.08, 0.24], [0.12, 0.22]], feet: [[-0.2, 0.13], [0.14, 0.02]] };
/** The pitcher from the front. `t` is seconds until the ball leaves the hand: below zero is after. */
export function pitcher(g: G, x: number, y: number, tall: number, kit: Kit, tone: Tone, t: number) {
  const b = t > 0.62 ? SET : t > 0.3 ? between(SET, KICK, soft((0.62 - t) / 0.32)) : t > 0.08 ? between(KICK, COCK, soft((0.3 - t) / 0.22)) : between(COCK, THROWN, soft((0.08 - t) / 0.2));
  figure(g, x, y, tall, b, kit, tone, { glove: 1 });
}
const SQUAT: Body = { hip: [0, 0.2], neck: [0, 0.46], head: [0, 0.57], elbows: [[-0.14, 0.32], [0.14, 0.36]], hands: [[-0.1, 0.2], [0.06, 0.42]], knees: [[-0.19, 0.2], [0.19, 0.2]], feet: [[-0.15, 0.02], [0.12, 0.02]] };
export function catcher(g: G, x: number, y: number, tall: number, kit: Kit, tone: Tone, mitt: { x: number; y: number }) { figure(g, x, y, tall, { ...SQUAT, elbows: [SQUAT.elbows[0], [mix(0.1, mitt.x, 0.5) + 0.05, 0.34]], hands: [SQUAT.hands[0], [mitt.x, mitt.y]] }, kit, tone, { glove: 1, back: true, helmet: true }); }
