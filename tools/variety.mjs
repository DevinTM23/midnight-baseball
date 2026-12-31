/** What balls in play turn into for a person with a good eye. Usage: node tools/variety.mjs [games] [name=value ...], where names are from tuning.ts */
import { AWAY_NINE, bell, bestSwing, createMatch, createRng, HOME_NINE, isStrike, nextPlay, pitchTime, playFinished, simulateHalf, stepPlay } from '../packages/sim/src/index.ts';
import { TUNE } from '../packages/sim/src/tuning.ts';
const [games = '60', ...sets] = process.argv.slice(2); for (const s of sets) { const [k, v] = s.split('='); if (!(k in TUNE)) throw new Error(`no ${k}`); TUNE[k] = Number(v); }
for (const [label, spread] of [['sharp', 0.02], ['good', 0.035], ['average', 0.055]]) {
  const n = {}, rng = createRng(5); let live = 0, foul = 0, swings = 0, runs = 0, innings = 0;
  for (let g = 0; g < Number(games); g++) { const m = createMatch(g + 900, [HOME_NINE, AWAY_NINE], 3);
    while (!m.over) { if (m.half === 'top') { simulateHalf(m); innings++; continue; }
      const s = nextPlay(m), at = isStrike(s.pitch) ? bestSwing(s.pitch) + bell(rng) * spread - 1 / 60 : 99; while (!s.outcome) stepPlay(s, s.swungAt < 0 && pitchTime(s) >= at ? [{ action: 'swing' }] : []);
      const r = playFinished(m, s), o = s.outcome; runs += r.runs; if (s.swing) swings++; if (o.type === 'foul') foul++; if (o.type !== 'live') continue;
      live++; const first = o.outs[0], k = o.homer ? 'homer' : o.hit ? ['', 'single', 'double', 'triple', 'triple'][o.hit] : o.error ? 'error' : first?.how === 'fly' || first?.how === 'infield fly' ? (s.path.top > 5 ? 'fly out' : 'line out') : 'ground out'; n[k] = (n[k] ?? 0) + 1; } }
  console.log(label.padEnd(8), ['single', 'double', 'triple', 'homer', 'ground out', 'fly out', 'line out', 'error'].map((k) => `${k} ${Math.round(((n[k] ?? 0) / live) * 100)}%`).join('  '), ` foul ${Math.round((foul / swings) * 100)}%  runs/inning ${(runs / innings).toFixed(2)}`);
}
