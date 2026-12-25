/** Every sound is made here from tones and noise, so there are no audio files. Browsers allow sound only after a click or key. */
export type Cue = 'crack' | 'whiff' | 'mitt' | 'throw' | 'out' | 'cheer' | 'groan' | 'homer' | 'tap';
let ctx: AudioContext | null = null, out: GainNode | null = null, noise: AudioBuffer | null = null, crowd: GainNode | null = null, volume = 0.6;
const wake = () => {
  if (!ctx) {
    try { ctx = new AudioContext(); } catch { return; }
    out = ctx.createGain(); out.gain.value = volume; const squash = ctx.createDynamicsCompressor(); out.connect(squash); squash.connect(ctx.destination);
    noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    // The murmur of the crowd, always there and turned up or down
    const hum = ctx.createBufferSource(), soft = ctx.createBiquadFilter(); hum.buffer = noise; hum.loop = true; soft.type = 'bandpass'; soft.frequency.value = 480; soft.Q.value = 0.5; crowd = ctx.createGain(); crowd.gain.value = 0; hum.connect(soft); soft.connect(crowd); crowd.connect(out); hum.start();
  }
  if (ctx.state === 'suspended' && !document.hidden) void ctx.resume();
};
/** Call once. Sound starts with the first click or key press, and rests while the page is hidden. */
export function listenForStart() {
  for (const e of ['pointerdown', 'keydown']) addEventListener(e, wake, true);
  document.addEventListener('visibilitychange', () => { if (!ctx) return; if (document.hidden) void ctx.suspend(); else void ctx.resume(); });
}
export function setVolume(v: number) { volume = v; if (ctx && out) out.gain.setTargetAtTime(v, ctx.currentTime, 0.02); }
/** How loud the crowd is, 0 to 1. */
export function setCrowd(k: number) { if (ctx && crowd) crowd.gain.setTargetAtTime(k * 0.16, ctx.currentTime, 0.4); }

function tone(at: number, from: number, to: number, long: number, loud: number, type: OscillatorType = 'sine') {
  const o = ctx!.createOscillator(), g = ctx!.createGain(); o.type = type; o.frequency.setValueAtTime(from, at); o.frequency.exponentialRampToValueAtTime(to, at + long);
  g.gain.setValueAtTime(0.0001, at); g.gain.exponentialRampToValueAtTime(loud, at + 0.006); g.gain.exponentialRampToValueAtTime(0.0001, at + long); o.connect(g); g.connect(out!); o.start(at); o.stop(at + long + 0.02);
}
function hiss(at: number, pitch: number, long: number, loud: number, sharp = 1, rise = 0.004, type: BiquadFilterType = 'bandpass') {
  const s = ctx!.createBufferSource(), f = ctx!.createBiquadFilter(), g = ctx!.createGain(); s.buffer = noise; f.type = type; f.frequency.value = pitch; f.Q.value = sharp;
  g.gain.setValueAtTime(0.0001, at); g.gain.exponentialRampToValueAtTime(loud, at + rise); g.gain.exponentialRampToValueAtTime(0.0001, at + long); s.connect(f); f.connect(g); g.connect(out!); s.start(at, Math.random()); s.stop(at + long + 0.02);
}
const CUES: Record<Cue, (t: number) => void> = {
  crack: (t) => { hiss(t, 2600, 0.05, 0.9, 0.7); tone(t, 900, 420, 0.07, 0.5, 'triangle'); tone(t, 240, 130, 0.1, 0.4); },
  whiff: (t) => hiss(t, 900, 0.2, 0.22, 1.1, 0.08),
  mitt: (t) => { hiss(t, 700, 0.07, 0.55, 0.9); tone(t, 170, 85, 0.09, 0.5); },
  throw: (t) => hiss(t, 1500, 0.12, 0.09, 1.2, 0.03),
  out: (t) => { tone(t, 330, 300, 0.1, 0.14, 'triangle'); tone(t + 0.11, 247, 230, 0.16, 0.14, 'triangle'); },
  cheer: (t) => { hiss(t, 900, 1.9, 0.38, 0.4, 0.25); hiss(t + 0.05, 1900, 1.4, 0.16, 0.6, 0.3); },
  groan: (t) => hiss(t, 330, 1.1, 0.3, 0.8, 0.2),
  homer: (t) => { CUES.cheer(t); CUES.cheer(t + 0.9); [523, 659, 784, 1047, 1319].forEach((f, i) => tone(t + 0.3 + i * 0.1, f, f, 0.7, 0.12, 'triangle')); for (let i = 0; i < 4; i++) hiss(t + 0.7 + i * 0.6, 420, 0.5, 0.35, 0.5); },
  tap: (t) => tone(t, 620, 480, 0.05, 0.1, 'triangle'),
};
export function cue(name: Cue, wait = 0) { if (ctx?.state === 'running' && volume > 0) CUES[name](ctx.currentTime + 0.002 + wait); }
