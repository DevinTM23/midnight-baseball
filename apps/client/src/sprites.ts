import type { Kit, Tone } from './figure.ts';

/** Original pixel art, drawn from text, facing right. c cap, h hair, s skin, k jersey, d stripe, p pants, o socks, b shoes, g glove. */
const HEAD = ['....ccc....', '...ccccc...', '...hssscc..', '....sss....'];
const LEGS = ['...ppppp...', '...ppppp...', '...pp.pp...', '...pp.pp...', '...oo.oo...', '...bbbbbb..'];
const LEGS_A = ['...ppppp...', '..pppppp...', '..pp..ppp..', '.pp....pp..', '.oo....oo..', 'bb.....bbb.'];
const LEGS_B = ['...ppppp...', '...ppppp...', '....ppp....', '...pppp....', '...oo.oo...', '..bbb.bbb..'];
const LEGS_WIDE = ['..ppppppp..', '..ppppppp..', '.ppp...ppp.', '.pp.....pp.', '.oo.....oo.', '.bbb....bbb'];
const BODY = ['...kkkkk...', '..kkdkkkk..', '..skdkkks..', '..skdkkks..', '..s.kkk.gg.'];
const BODY_RUN = ['...kkkkk...', '..kkdkkkk..', '.sskdkkks..', '.s.kkkk.ss.', '...kkkk....'];
const BODY_READY = ['...kkkkk...', '..kkdkkkk..', '..skdkkkss.', '..sskkk.sgg', '...kkkk..gg'];
const BODY_THROW = ['ss.kkkkk...', '.sskdkkkgg.', '...kdkkkgg.', '...kkkkk...', '...kkkkk...'];
const REACH = ['.......ggg.', '.......ggg.', '....ccc.s..', '...cccccs..', '...hssscs..', '....sssks..', '...kkkkkk..', '..kkdkkkk..', '..skdkkk...', '..skkkkk...', '...kkkkk...'];
const SLIDE = ['...........', '...........', '...........', '...........', '...........', '...........', '...........', '...........', '...........', '...ccc.....', '..ccccc....', '..hssscck..', '..kksssk...', '.skkdkkppp.', '.s.kkkppppb', '.....ppoobb'];
export const POSES = {
  stand: [...HEAD, ...BODY, ...LEGS], runA: [...HEAD, ...BODY_RUN, ...LEGS_A], runB: [...HEAD, ...BODY_RUN, ...LEGS_B], ready: ['...........', ...HEAD, ...BODY_READY, ...LEGS_WIDE.slice(1)], throw: [...HEAD, ...BODY_THROW, ...LEGS_A], reach: [...REACH.slice(0, 11), ...LEGS], slide: SLIDE,
} as const;
export type Pose = keyof typeof POSES;
/** Doubles a drawing while rounding its corners, for finer pixels (the Scale2x rule). */
function double(a: string[][]): string[][] {
  const at = (y: number, x: number) => a[y]?.[x] ?? '.', out: string[][] = [];
  a.forEach((row, y) => { const up: string[] = [], low: string[] = []; row.forEach((e, x) => { const b = at(y - 1, x), d = at(y, x - 1), f = at(y, x + 1), h = at(y + 1, x), turn = b !== h && d !== f; up.push(turn && d === b ? d : e, turn && b === f ? f : e); low.push(turn && d === h ? d : e, turn && h === f ? f : e); }); out.push(up, low); });
  return out;
}
const cache = new Map<string, HTMLCanvasElement>();
/** `big` drawings have twice the pixels; small ones are for people far away. */
export function sprite(k: Kit, tone: Tone, pose: Pose, flip: boolean, big = true): HTMLCanvasElement {
  const key = [k.shirt, k.trim, k.pants, k.cap, tone.skin, tone.hair, pose, flip, big].join(), hit = cache.get(key);
  if (hit) return hit;
  const rows = POSES[pose], blank = '.'.repeat(13), padded = [blank, ...rows.map((r) => `.${r}.`), blank].map((r) => (flip ? [...r].reverse() : [...r])), art = big ? double(padded) : padded;
  const c = document.createElement('canvas'); c.width = art[0]!.length; c.height = art.length;
  const g = c.getContext('2d')!, colors: Record<string, string> = { c: k.cap, h: tone.hair, s: tone.skin, k: k.shirt, d: k.trim, p: k.pants, o: k.trim, b: '#17142c', g: '#7a4422' };
  const paint = (dx: number, dy: number, only?: string) => art.forEach((row, y) => row.forEach((ch, x) => { const fill = colors[ch]; if (fill) { g.fillStyle = only ?? fill; g.fillRect(x + dx, y + dy, 1, 1); } }));
  for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1]] as const) paint(dx, dy, '#160f1e');
  paint(0, 0); cache.set(key, c);
  return c;
}
