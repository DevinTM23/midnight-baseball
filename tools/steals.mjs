/** How often a steal works, by the runner's speed, the pitch and the jump. Usage: node tools/steals.mjs [tries] */
import { createPlay, createRng, HOME_NINE, makePitch, pitchTime, PITCHES, stepPlay, TUNE } from '../packages/sim/src/index.ts';
const N = Number(process.argv[2] ?? 200), arm = HOME_NINE.pitcher, fielders = Array.from({ length: 9 }, () => ({ speed: 5, fielding: 6, arm: 6 }));
for (const from of [1, 2]) for (const [jump, at] of [['good jump', -TUNE.legLift], ['too early', -1], ['late', -0.3]]) for (const speed of [3, 5, 7, 9]) {
  const row = PITCHES.map((kind) => { let ok = 0; for (let i = 0; i < N; i++) { const s = createPlay({ rng: createRng(i * 77 + 5), pitch: makePitch(kind, 0, 0.8, arm), arm, hitter: { contact: 5, power: 5, speed: 5, bats: 'R' }, batter: 0, on: [1, 2, 3].map((b) => (b === from ? { slot: b, speed } : null)), outs: 0, fielders }); let sent = false; while (!s.outcome) { const go = !sent && pitchTime(s) + 1 / 60 >= at; if (go) sent = true; stepPlay(s, go ? [{ action: 'steal' }] : []); } ok += s.outcome.steal.stolen.length; } return `${kind} ${String(Math.round((ok / N) * 100)).padStart(3)}%`; });
  console.log(`to ${from + 1}`, jump.padEnd(10), 'speed', speed, ' ', row.join('  '));
}
