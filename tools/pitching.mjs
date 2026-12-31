/** Runs allowed per inning by different kinds of player on the mound, who all throw promptly in the field. Usage: node tools/pitching.mjs [innings] [level] */
import { batSkill, bell, botInputs, createBot, createMatch, createRng, AWAY_NINE, HOME_NINE, LEVELS, nextFloat, nextPlay, PITCHES, playFinished, stepPlay, throwPitch } from '../packages/sim/src/index.ts';
const N = Number(process.argv[2] ?? 400), levels = process.argv[3] ? [process.argv[3]] : Object.keys(LEVELS);
const corner = (r) => ({ x: (nextFloat(r) < 0.5 ? -1 : 1) * 0.2, z: nextFloat(r) < 0.5 ? 0.58 : 1.02 }), middle = () => ({ x: 0, z: 0.8 }), wild = (r) => ({ x: nextFloat(r) - 0.5, z: 0.3 + nextFloat(r) });
const mix = (r) => PITCHES[Math.floor(nextFloat(r) * 4)], heat = () => 'fastball';
for (const level of levels) for (const [label, ring, aim, kind] of [['sharp, corners, mixed', 0.12, corner, mix], ['good, corners, mixed', 0.3, corner, mix], ['average, corners, mixed', 0.5, corner, mix], ['good, middle, mixed', 0.3, middle, mix], ['good, corners, all fastballs', 0.3, corner, heat], ['good, middle, all fastballs', 0.3, middle, heat], ['mashing buttons', 0.65, wild, mix]]) {
  const r = createRng(11), n = {}; let runs = 0, pitches = 0;
  for (let i = 0; i < N; i++) { const m = createMatch(i + 1, [HOME_NINE, AWAY_NINE], 3, 1, level); for (;;) { const s = nextPlay(m, undefined, true); s.help = 0.35; const bot = createBot(s.rng.s, batSkill(m)), at = aim(r); throwPitch(m, s, kind(r), at.x, at.z, Math.min(1, Math.abs(ring + bell(r) * 0.15))); while (!s.outcome) stepPlay(s, botInputs(bot, s, m.balls, m.strikes)); const q = playFinished(m, s); pitches++; runs += q.runs; if (q.done) n[q.result] = (n[q.result] ?? 0) + 1; if (q.sides) break; } }
  const all = Object.values(n).reduce((a, b) => a + b, 0), f = (...k) => `${Math.round((k.reduce((a, b) => a + (n[b] ?? 0), 0) / all) * 100)}%`;
  console.log(level.padEnd(7), label.padEnd(30), 'runs/inning', (runs / N).toFixed(2), ' pitches', (pitches / N).toFixed(1), ' strikeouts', f('strikeout'), ' walks', f('walk'), ' hits', f('single', 'double', 'triple', 'homer'), ' homers', f('homer'));
}
