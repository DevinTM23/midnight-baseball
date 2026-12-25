import { BASES, fenceAt, MOUND, outside } from '@midnight-baseball/sim';

type Rgb = readonly [number, number, number];
const C = { light: [62, 142, 74], dark: [52, 126, 66], dirt: [184, 122, 74], deep: [164, 104, 62], line: [246, 243, 228], track: [170, 112, 68], stand: [24, 22, 52], wall: [22, 58, 74] } as const satisfies Record<string, Rgb>;
const near = (x: number, y: number, p: { x: number; y: number }, r: number) => (x - p.x) ** 2 + (y - p.y) ** 2 < r * r;
/** The color of the ground at a place on the field, in metres. Both views are painted from this. */
export function groundAt(x: number, y: number, thin = 0.12): Rgb {
  const here = { x, y }, off = outside(here), r = Math.sqrt(x * x + y * y), wall = y > 0 && off < 3 ? fenceAt(here) : Infinity;
  if (r > wall || off > 17 || y < -13 || (off >= 3 && y > 60 && r > 100)) return C.stand;
  // Home plate, bases and chalk
  if (Math.abs(x) < 0.24 && y > -0.05 && y < 0.42) return C.line;
  for (let i = 1; i < 4; i++) { const b = BASES[i]!; if (Math.abs(x - b.x) + Math.abs(y - b.y) < 0.75) return C.line; }
  const box = Math.abs(Math.abs(x) - 0.98); if (y > -1 && y < 1.25 && box < 0.55 && (box > 0.5 || y < -0.94 || y > 1.19)) return C.line;
  if (y > 1.3 && Math.abs(off) < thin) return C.line;
  if (Math.abs(x) < 0.32 && Math.abs(y - MOUND.y) < 0.1) return C.line;
  if (near(x, y, MOUND, 2.8)) return near(x, y, MOUND, 1.4) ? C.deep : C.dirt;
  if (near(x, y, { x: 0, y: 0 }, 4)) return C.dirt;
  // Infield dirt: a big circle round the mound, with the grass square inside it
  const square = Math.max(Math.abs(x + y - 19.4), Math.abs(y - x - 19.4));
  if (off < 1.2 && near(x, y, MOUND, 29) && y > 0) { if (square > 17.6 || [1, 2, 3].some((i) => near(x, y, BASES[i]!, 3.6))) return C.dirt; }
  if (r > wall - 4.5 || off > 13.5) return C.track;
  const stripe = r < 45 ? Math.floor((x + y + 400) / 5) + Math.floor((y - x + 400) / 5) : Math.floor((x + y + 400) / 9) + Math.floor((y - x + 400) / 9);
  return stripe % 2 ? C.light : C.dark;
}
/** Fills a picture by asking what is on the ground under each pixel. */
export function paintGround(c: HTMLCanvasElement, where: (px: number, py: number) => { x: number; y: number; thin: number } | null) {
  const g = c.getContext('2d')!, d = g.createImageData(c.width, c.height);
  for (let py = 0, i = 0; py < c.height; py++) for (let px = 0; px < c.width; px++, i += 4) { const p = where(px, py); if (!p) continue; const [r, gr, b] = groundAt(p.x, p.y, p.thin); d.data[i] = r; d.data[i + 1] = gr; d.data[i + 2] = b; d.data[i + 3] = 255; }
  g.putImageData(d, 0, 0);
}
const COATS = ['#5b34b8', '#2a3566', '#46507e', '#8a93b8', '#d8dbe8', '#ffd23f', '#a8343c'], SKIN = ['#e8b88f', '#a86f45', '#cf9565', '#7a4a2c'];
/** Rows of people in the seats, dim so that the players stand out. */
export function crowd(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, size = 11, dim = 0.5) {
  g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip(); g.fillStyle = '#171433'; g.fillRect(x, y, w, h); const k = size / 11, px = (n: number) => Math.max(1, Math.round(n * k));
  for (let r = 0, cy = y; cy < y + h; cy += size, r++) for (let cx = x + (r % 2 ? 0 : -Math.round(size / 2)); cx < x + w; cx += size) { const n = Math.imul((cx + 999) * 73 + r * 1510, 2654435761) >>> 0; if (n % 9 === 0) continue; g.fillStyle = COATS[(n >>> 5) % COATS.length]!; g.fillRect(cx, cy + px(4), px(8), px(6)); g.fillStyle = SKIN[(n >>> 9) % 4]!; g.fillRect(cx + px(2), cy, px(4), px(4)); }
  g.fillStyle = `rgba(12,10,32,${dim})`; g.fillRect(x, y, w, h); g.restore();
}
