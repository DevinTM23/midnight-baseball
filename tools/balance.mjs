/** Plays computer games and prints averages. Usage: node tools/balance.mjs [games] */
import { AWAY_NINE, createMatch, createRng, bell, bestSwing, HOME_NINE, nextPlay, pitchTime, playFinished, simulate, stepPlay } from '../packages/sim/src/index.ts';
const N = Number(process.argv[2] ?? 300), t0 = Date.now(), c = {}, hows = {}; let runs = 0, pitches = 0, innings = 0, wins = 0, longest = 0, live = 0, liveTime = 0;
for (let g = 0; g < N; g++) {
  const m = createMatch(g + 1, [HOME_NINE, AWAY_NINE], 3);
  while (!m.over) { const s = nextPlay(m), r = simulate(m, s); pitches++; c[r.result] = (c[r.result] ?? 0) + 1; if (r.outcome.type === 'live') { live++; liveTime += s.since; longest = Math.max(longest, s.since); for (const o of r.outcome.outs) hows[o.how] = (hows[o.how] ?? 0) + 1; } }
  runs += m.score[0] + m.score[1]; innings += m.inning; if (m.score[0] > m.score[1]) wins++;
}
const s = (k) => c[k] ?? 0, hits = s('single') + s('double') + s('triple') + s('homer'), ab = hits + s('out') + s('double play') + s('error') + s('choice') + s('strikeout');
console.log({ runsPerTeam: (runs / N / 2).toFixed(2), homeWins: (wins / N).toFixed(2), average: (hits / ab).toFixed(3), innings: (innings / N).toFixed(2), pitches: (pitches / N).toFixed(0), live: (liveTime / live).toFixed(1), longest: longest.toFixed(1), ...Object.fromEntries(Object.entries(c).map(([k, v]) => [k, (v / N).toFixed(2)])), hows });
/** One kind of swinger against the computer: `off` is how far from the best moment, `eager` swings at everything. */
function person(label, spread, eager) {
  let hit = 0, at = 0, homers = 0, walks = 0, scored = 0, outs = 0; const rng = createRng(5);
  for (let g = 0; g < N / 2; g++) { const m = createMatch(g + 900, [HOME_NINE, AWAY_NINE], 3); while (!m.over) { const p = nextPlay(m); if (m.half === 'top') { simulate(m, p); continue; } const inside = Math.abs(p.pitch.x) < 0.27 && p.pitch.z > 0.47 && p.pitch.z < 1.13, when = eager || inside ? bestSwing(p.pitch) + bell(rng) * spread - 1 / 60 : 99; while (!p.outcome) stepPlay(p, p.swungAt < 0 && pitchTime(p) >= when ? [{ action: 'swing' }] : []); const r = playFinished(m, p); if (r.done) { if (r.result === 'walk') walks++; else at++; if (r.outcome.type === 'live' && r.outcome.hit) hit++; if (r.result === 'homer') homers++; } outs += r.outcome.type === 'live' ? r.outcome.outs.length : r.result === 'strikeout' ? 1 : 0; scored += r.runs; } }
  console.log(label.padEnd(34), 'average', (hit / at).toFixed(3), 'homers', (homers / at).toFixed(3), 'walks', (walks / (at + walks)).toFixed(2), 'runs per inning', (scored / outs * 3).toFixed(2));
}
person('always perfect, good eye', 0.012, false); person('good timing, good eye', 0.035, false); person('average timing, good eye', 0.055, false); person('poor timing, good eye', 0.09, false); person('good timing, swings at all', 0.035, true); person('average timing, swings at all', 0.055, true);
console.log(`${((Date.now() - t0) / 1000).toFixed(1)} s`);
