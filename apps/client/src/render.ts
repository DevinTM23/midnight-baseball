import { bestSwing, fenceAt, isFair, pitchTime, place, SPOTS, TICK, TUNE, WALL as TUNE_WALL, ZONE, type PlayState } from '@midnight-baseball/sim';
import { batter, catcher, pitcher, type Kit, type Tone } from './figure.ts';
import { crowd, paintGround } from './ground.ts';
import { box, disc, ring } from './pixels.ts';
import { sprite, type Pose } from './sprites.ts';

/** Drawing pixels per metre in the field view: across, up the field (squashed), and up in the air. */
const FX = 7.5, FY = 5.6, FZ = 6, LEFT = 116, TOP = 146, BELOW = 24;
/** The camera behind the plate: how far back and how high. */
const BACK = 6.5, HIGH = 2.1;
const TONES: readonly Tone[] = [{ skin: '#e8b88f', hair: '#4a2f1c' }, { skin: '#a86f45', hair: '#1c1420' }, { skin: '#cf9565', hair: '#2b1d18' }, { skin: '#7a4a2c', hair: '#15101a' }, { skin: '#f0c8a2', hair: '#8a5a2a' }];
const toneOf = (n: number) => TONES[(n * 7 + 3) % TONES.length]!;
/** Where you are aiming, and how open the ring is. */
export interface Aim { x: number; z: number; ring: number; color: string }
/** The ball stays on screen in the close view this long after it is hit. */
const LINGER = 0.13;

export class Renderer {
  /** Everything is drawn small on `sheet`, then enlarged by a whole number onto the screen. */
  private sheet = document.createElement('canvas'); private g = this.sheet.getContext('2d')!; private screen: CanvasRenderingContext2D;
  private zoom = 1; private dpr = 1; private close = document.createElement('canvas'); private field: HTMLCanvasElement | null = null;
  private f = 1; private horizon = 0; private cx = 0; private cam = { x: 0, y: 0 }; private wide = false;
  showRing = true;
  /** Where the last few pitches of this at-bat crossed the plate. */
  marks: { x: number; z: number; strike: boolean }[] = [];
  constructor(private canvas: HTMLCanvasElement) { this.screen = canvas.getContext('2d')!; this.resize(); }
  get w() { return this.sheet.width; } get h() { return this.sheet.height; }
  resize() {
    this.dpr = devicePixelRatio || 1; const w = Math.round(innerWidth * this.dpr), h = Math.round(innerHeight * this.dpr);
    // Whole screen pixels to each drawn one, so that edges stay sharp
    this.zoom = Math.max(1, Math.round((Math.max(1.8, Math.min(innerWidth / 315, innerHeight / 196)) * this.dpr) / 1.6 - 0.2));
    this.sheet.width = Math.ceil(w / this.zoom); this.sheet.height = Math.ceil(h / this.zoom); this.canvas.width = w; this.canvas.height = h; this.canvas.style.width = `${w / this.dpr}px`; this.canvas.style.height = `${h / this.dpr}px`;
    this.screen.imageSmoothingEnabled = this.g.imageSmoothingEnabled = false; this.wide = false; this.paintClose();
  }
  // ---- Behind the plate
  private see(x: number, y: number, z: number) { const d = y + BACK, k = this.f / d; return { x: this.cx + x * k, y: this.horizon + (HIGH - z) * k, k }; }
  /** The spot over the plate under a place on the screen. */
  plateAt(px: number, py: number) { const s = this.dpr / this.zoom, k = this.f / BACK; return { x: (px * s - this.cx) / k, z: HIGH - (py * s - this.horizon) / k }; }
  private paintClose() {
    const { w, h } = this, c = this.close; c.width = w; c.height = h; this.f = 1.5 * Math.min(h, w * 0.95); this.cx = Math.round(w / 2); this.horizon = Math.round(h * 0.6 - this.f * 0.2);
    paintGround(c, (px, py) => { const down = py - this.horizon; if (down < 1) return null; const d = (HIGH * this.f) / down, y = d - BACK; return { x: ((px - this.cx) * d) / this.f, y, thin: Math.max(0.06, (0.7 * d) / this.f) }; });
    // Sky, lights, stands and the wall along the horizon
    const g = c.getContext('2d')!; g.imageSmoothingEnabled = false; const top: number[] = [], foot: number[] = []; for (let px = 0; px < w; px++) { const u = (px - this.cx) / this.f, at = { x: u * 100, y: 100 }, r = isFair(at) ? fenceAt(at) : 100, far = r / Math.sqrt(1 + u * u); top.push(Math.round(this.see(0, far, TUNE_WALL).y)); foot.push(Math.ceil(this.see(0, far, 0).y) + 1); }
    const low = Math.min(...top), rise = Math.max(20, Math.round(this.f * 0.1)); for (let y = 0; y < low - rise; y++) { const t = y / Math.max(1, low - rise); g.fillStyle = `rgb(${Math.round(10 + t * 20)},${Math.round(10 + t * 18)},${Math.round(34 + t * 40)})`; g.fillRect(0, y, w, 1); }
    for (let i = 0; i < 60; i++) { const n = Math.imul(i + 5, 2654435761) >>> 0; g.fillStyle = i % 4 ? '#7078a8' : '#f6f3e4'; g.fillRect(n % w, (n >>> 12) % Math.max(1, low - rise - 8), 1, 1); }
    crowd(g, 0, low - rise, w, rise + 12, 7, 0.42);
    for (let px = 0; px < w; px++) { g.fillStyle = '#ffd23f'; g.fillRect(px, top[px]!, 1, 1); g.fillStyle = '#163a4a'; g.fillRect(px, top[px]! + 1, 1, Math.max(3, foot[px]! - top[px]!)); }
    for (const q of [0.12, 0.36, 0.64, 0.88]) { const x = Math.round(w * q), y = low - rise - 26; g.fillStyle = '#3a3f66'; g.fillRect(x - 1, y, 2, 30); g.fillStyle = '#20244a'; g.fillRect(x - 13, y - 9, 26, 11); for (let i = 0; i < 10; i++) { g.fillStyle = '#fff8d8'; g.fillRect(x - 11 + (i % 5) * 5, y - 7 + (i > 4 ? 4 : 0), 3, 3); } }
  }
  private drawClose(s: PlayState, bat: Kit, field: Kit, now: number, aim: Aim | null, mine: boolean) {
    const { g } = this, t = pitchTime(s), b = s.ball; g.drawImage(this.close, 0, 0);
    for (const [id, p] of SPOTS.entries()) { if (id < 2) continue; const at = this.see(p.x, p.y, 0), pic = sprite(field, toneOf(id), 'ready', p.x > 0, p.y < 30); g.drawImage(pic, Math.round(at.x - pic.width / 2), Math.round(at.y - pic.height + 2)); }
    for (const r of s.runners) if (r.from) { const going = r.s > r.from && r.s < r.goal, p = place({ ...r, s: r.s === r.from ? r.from + TUNE.lead[r.from]! : r.s }), at = this.see(p.x * 0.94, p.y * (r.from === 2 ? 0.97 : 1.02), 0), pic = sprite(bat, toneOf(r.slot + 4), going ? (Math.floor(s.tick / 7) % 2 ? 'runA' : 'runB') : 'stand', r.from === 1, r.from !== 2); g.drawImage(pic, Math.round(at.x - pic.width / 2), Math.round(at.y - pic.height + 2)); }
    const m = this.see(0, 17.2, 0.2); pitcher(g, m.x, m.y, 1.95 * m.k, field, toneOf(9), -t);
    const left = s.hitter.bats === 'R', p = this.see(left ? -1.02 : 1.02, 0.25, 0), c = this.see(0, -1.7, 0), tall = 1.42 * c.k, mz = this.see(Math.max(-0.5, Math.min(0.5, s.pitch.x)), -1.4, Math.max(0.3, Math.min(1.1, s.pitch.z))), track = Math.max(0, Math.min(1, t / s.pitch.time - 0.45) / 0.55);
    g.globalAlpha = 0.9; catcher(g, c.x, c.y + this.f * 0.035, tall, field, toneOf(1), { x: 0.02 + ((mz.x - c.x) / tall) * track, y: 0.36 + ((c.y - mz.y) / tall - 0.36) * track }); g.globalAlpha = 1;
    const zone = [this.see(-ZONE.half, 0, ZONE.high), this.see(ZONE.half, 0, ZONE.low)] as const, zx = Math.round(zone[0].x), zy = Math.round(zone[0].y), zw = Math.round(zone[1].x - zone[0].x), zh = Math.round(zone[1].y - zone[0].y);
    g.fillStyle = 'rgba(246,243,228,.6)'; for (const [x, y, w, h] of [[zx, zy, zw, 1], [zx, zy + zh, zw + 1, 1], [zx, zy, 1, zh], [zx + zw, zy, 1, zh]] as const) g.fillRect(x, y, w, h);
    for (const q of this.marks) { const at = this.see(q.x, 0, q.z); g.fillStyle = q.strike ? '#ff8a5c' : '#7fd0ff'; ring(g, at.x, at.y, 4, 4, 1); }
    const since = s.swungAt < 0 ? -1 : (s.tick - s.swungAt) * TICK, stand = () => batter(g, p.x, p.y, 1.86 * p.k, bat, toneOf(s.batter + 4), !left, since, Math.min(1, Math.max(0, (t + 0.25) / 0.4)), TUNE.swingLead, now / 1000);
    const ball = () => {
      if (b.state === 'hand') { if (t > -0.3) { const q = Math.max(0, 1 + t / 0.3), at = this.see(-0.42, 17.2, 1.3 + q * 0.55); g.fillStyle = '#fff'; disc(g, at.x, at.y, 1, 1); } return; }
      if (b.state === 'mitt') return;
      const at = this.see(b.x, Math.max(-3, b.y), Math.max(0.04, b.z)), r = Math.max(1.3, 0.055 * at.k); 
      if (this.showRing && !mine && b.state === 'pitch' && s.swungAt < 0) {
        // Closes on the ball at the best moment to swing, and turns gold when the timing is perfect
        const wait = bestSwing(s.pitch) - t, on = Math.abs(wait) <= TUNE.perfect; if (wait > -TUNE.perfect) { g.fillStyle = on ? '#ffd23f' : 'rgba(255,255,255,.75)'; const rr = r + 2 + Math.max(0, wait) * this.f * 0.11; ring(g, at.x, at.y, rr, rr, on ? 2 : 1); }
      }
      g.fillStyle = '#160f1e'; disc(g, at.x, at.y, r + 1, r + 1); g.fillStyle = '#ffffff'; disc(g, at.x, at.y, r, r); if (r > 3) { g.fillStyle = '#d2372f'; const spin = Math.floor(s.tick / 3) % 4; box(g, at.x + (spin % 2 ? -r / 2 : r / 2), at.y - 1, 1, Math.max(1, r * 0.8)); }
    };
    if (b.y > 0.6) { ball(); stand(); } else { stand(); ball(); }
    if (aim) {
      const at = this.see(aim.x, 0, aim.z), r = Math.max(2.5, 0.05 * at.k), open = r + 2 + aim.ring * this.f * 0.075, good = aim.ring < 0.2;
      g.fillStyle = '#160f1e'; ring(g, at.x, at.y, open + 1, open + 1, good ? 4 : 3); g.fillStyle = good ? '#ffd23f' : '#ffffff'; ring(g, at.x, at.y, open, open, good ? 2 : 1); g.fillStyle = '#160f1e'; disc(g, at.x, at.y, r + 1, r + 1); g.fillStyle = aim.color; disc(g, at.x, at.y, r, r);
    }
    if (s.phase === 'live' && s.since < LINGER) { const at = this.see(0, 0.4, s.pitch.z); g.fillStyle = '#fff36b'; const k = 4 + s.since * 90; for (const [x, y] of [[1, 0], [-1, 0], [0, 1], [0, -1], [0.7, 0.7], [-0.7, 0.7], [0.7, -0.7], [-0.7, -0.7]] as const) box(g, at.x + x * k, at.y + y * k, 3, 3); }
  }
  // ---- The whole field
  private paintField() {
    const c = document.createElement('canvas'); c.width = Math.round(LEFT * 2 * FX); c.height = Math.round((TOP + BELOW) * FY);
    paintGround(c, (px, py) => ({ x: px / FX - LEFT, y: TOP - py / FY, thin: 0.16 }));
    const g = c.getContext('2d')!, seats = document.createElement('canvas'); seats.width = c.width; seats.height = c.height; crowd(seats.getContext('2d')!, 0, 0, c.width, c.height, 11, 0.55);
    // People only where the ground is stands
    const a = g.getImageData(0, 0, c.width, c.height), q = seats.getContext('2d')!.getImageData(0, 0, c.width, c.height); for (let i = 0; i < a.data.length; i += 4) if (a.data[i] === 24 && a.data[i + 1] === 22) { a.data[i] = q.data[i]!; a.data[i + 1] = q.data[i + 1]!; a.data[i + 2] = q.data[i + 2]!; } g.putImageData(a, 0, 0);
    for (let u = -1; u <= 1.0001; u += 0.002) { const n = Math.sqrt(1 + u * u), r = fenceAt({ x: u, y: 1 }), x = (LEFT + (u / n) * r) * FX, y = (TOP - r / n) * FY, up = Math.round(TUNE_WALL * FZ); g.fillStyle = '#163a4a'; g.fillRect(Math.round(x), Math.round(y) - up, 2, up); g.fillStyle = '#ffd23f'; g.fillRect(Math.round(x), Math.round(y) - up, 2, 1); }
    for (const x of [-1, 1]) { const px = Math.round((LEFT + x * 70.7) * FX), py = Math.round((TOP - 70.7) * FY); g.fillStyle = '#ffd23f'; g.fillRect(px, py - 50, 2, 50); }
    return c;
  }
  private gone = 0;
  private drawField(s: PlayState, bat: Kit, field: Kit, hud: number, now: number) {
    this.field ??= this.paintField(); const { g, w, h } = this, b = s.ball, room = h - hud;
    const limit = (v: number, lo: number, hi: number) => (lo > hi ? (lo + hi) / 2 : Math.min(hi, Math.max(lo, v)));
    // Keep the infield in sight while the ball allows it
    const deep = Math.max(0, b.y - 45), tx = limit((LEFT + b.x * (Math.abs(b.x) > 20 || deep ? 0.85 : 0.4)) * FX - w / 2, 0, LEFT * 2 * FX - w), ty = limit((TOP - (20 + deep * 0.95 + Math.min(0, b.y))) * FY - hud - room / 2 - Math.min(40, b.z * 1.2), -hud - 10, (TOP + BELOW) * FY - h);
    const home = limit((TOP - 20) * FY - hud - room / 2, -hud - 10, (TOP + BELOW) * FY - h);
    if (!this.wide) { this.wide = true; this.cam = { x: limit(LEFT * FX - w / 2, 0, LEFT * 2 * FX - w), y: home }; }
    // Once a home run has landed, go back to watch everybody trot in
    const homer = s.outcome?.type === 'live' && s.outcome.homer; if (!homer) this.gone = 0; else this.gone ||= now; const trot = homer && now - this.gone > 1100;
    // Never lose the ball behind the scoreboard, or its shadow off the bottom
    const by = (TOP - b.y) * FY, seen = trot ? home : Math.max(Math.min(ty, by - b.z * FZ - hud - 34), by - h + 50);
    this.cam.x += ((trot ? LEFT * FX - w / 2 : tx) - this.cam.x) * 0.09; this.cam.y += (seen - this.cam.y) * (trot ? 0.05 : 0.12);
    const ox = Math.round(this.cam.x), oy = Math.round(this.cam.y), X = (x: number) => (LEFT + x) * FX - ox, Y = (y: number) => (TOP - y) * FY - oy;
    g.fillStyle = '#100e26'; g.fillRect(0, 0, w, h); g.drawImage(this.field, -ox, -oy);
    const step = Math.floor(s.tick / 7) % 2 ? 'runA' : 'runB', people: { y: number; draw: () => void }[] = [];
    const put = (x: number, y: number, pic: HTMLCanvasElement) => { g.fillStyle = 'rgba(10,16,30,.35)'; disc(g, X(x), Y(y), 8, 3); g.drawImage(pic, Math.round(X(x) - pic.width / 2), Math.round(Y(y) - pic.height + 3)); };
    for (const f of s.fielders) {
      const holds = b.state === 'held' && b.by === f.id, was = this.last.get(f.id), moved = !!was && Math.hypot(f.x - was.x, f.y - was.y) > 0.01, threw = b.state === 'thrown' && s.events.some((e) => e.kind === 'throw' && e.id === f.id && s.tick - e.tick < 16);
      const high = f.id === s.chaser && b.state === 'loose' && b.z > 1.6 && Math.hypot(b.x - f.x, b.y - f.y) < 4, dove = s.dived === f.id && s.events.some((e) => e.kind === 'dive' && s.tick - e.tick < 40), pose: Pose = dove ? 'slide' : threw ? 'throw' : high ? 'reach' : moved ? step : holds ? 'stand' : 'ready'; this.last.set(f.id, { x: f.x, y: f.y });
      people.push({ y: f.y, draw: () => { if (f.id === s.chaser && b.state === 'loose') { g.fillStyle = '#ffd23f'; ring(g, X(f.x), Y(f.y), 10, 4, 1); } put(f.x, f.y, sprite(field, toneOf(f.id === 0 ? 9 : f.id), pose, f.face < 0)); } });
    }
    for (const r of s.runners) if (!r.out && !(r.s >= 4)) { const p = place(r), going = r.s !== r.goal && r.wait <= 0, part = r.s - Math.floor(r.s), slide = going && r.goal === Math.floor(r.s) + 1 && part > 0.93 && r.s > 1, left = r.s < 1 ? false : r.s < 3; people.push({ y: p.y - 0.1, draw: () => put(p.x, p.y, sprite(bat, toneOf(r.slot + 4), slide ? 'slide' : going ? step : 'stand', left !== (r.goal < r.s))) }); }
    // During a steal the batter stays at the plate
    if (s.pitched) { const x = s.hitter.bats === 'R' ? -1.5 : 1.5; people.push({ y: 0.3, draw: () => put(x, 0.3, sprite(bat, toneOf(s.batter + 4), 'stand', x > 0)) }); }
    people.sort((a, c) => c.y - a.y).forEach((p) => p.draw());
    // The ball last, with its shadow, so that it is never lost
    if (b.state !== 'held') { g.fillStyle = 'rgba(10,16,30,.5)'; disc(g, X(b.x), Y(b.y), 3, 1.5); }
    const lift = b.state === 'held' ? 9 : b.z * FZ, size = 2 + Math.min(3, b.z * 0.09); g.fillStyle = '#160f1e'; disc(g, X(b.x), Y(b.y) - lift, size + 1, size + 1); g.fillStyle = '#ffffff'; disc(g, X(b.x), Y(b.y) - lift, size, size);
    if (b.state === 'loose' && s.path && s.step < s.path.land && !s.path.end && s.path.top > 5) { const p = s.path.at[s.path.land]; if (p) { g.fillStyle = '#ffd23f'; ring(g, X(p.x), Y(p.y), 9, 5, 1); } }
    if (s.outcome?.type === 'live' && s.outcome.homer) this.fireworks(performance.now() / 1000);
  }
  private last = new Map<number, { x: number; y: number }>();
  private calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  private fireworks(t: number) { if (this.calm) return; const { g, w, h } = this; for (let i = 0; i < 5; i++) { const at = t * 1.1 + i * 0.37, n = Math.imul(Math.floor(at) * 31 + i * 17 + 3, 2654435761) >>> 0, q = at % 1, x = w * (0.1 + ((n % 997) / 997) * 0.8), y = h * (0.2 + (((n >>> 10) % 997) / 997) * 0.35); g.fillStyle = ['#ffd23f', '#ff6b9a', '#7fd0ff', '#b99bff', '#fff'][n % 5]!; for (let k = 0; k < 18; k++) { const a = (k / 18) * 6.283, d = q * 46 * (k % 2 ? 1 : 0.6); if (q < 0.85) box(g, x + Math.cos(a) * d, y + Math.sin(a) * d + q * q * 14, 2, 2); } } }

  /** `hud` is how many screen pixels the scoreboard covers. */
  draw(s: PlayState, bat: Kit, field: Kit, hud: number, now: number, aim: Aim | null = null, mine = false) {
    const { g } = this; g.setTransform(1, 0, 0, 1, 0, 0); g.imageSmoothingEnabled = false;
    if ((s.path && s.since >= LINGER) || s.pitched) this.drawField(s, bat, field, (hud * this.dpr) / this.zoom, now); else { this.wide = false; this.last.clear(); this.drawClose(s, bat, field, now, aim, mine); }
    this.screen.imageSmoothingEnabled = false; this.screen.drawImage(this.sheet, 0, 0, this.w * this.zoom, this.h * this.zoom);
  }
}
