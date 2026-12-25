/** What happens to swings at strikes, by how early or late they are. Usage: node tools/timing.mjs */
import { AWAY_NINE, bestSwing, createMatch, HOME_NINE, isStrike, nextPlay, pitchTime, stepPlay } from '../packages/sim/src/index.ts';
for (const off of [-0.12, -0.1, -0.08, -0.06, -0.04, -0.02, 0, 0.02, 0.04, 0.06, 0.08, 0.1, 0.12]) {
  const m = createMatch(3, [HOME_NINE, AWAY_NINE]), n = { swings: 0, miss: 0, foul: 0, out: 0, hit: 0, homer: 0, long: 0 }; m.half = 'bottom';
  for (let i = 0; i < 3000; i++) { m.next[0] = i % 9; const s = nextPlay(m); if (!isStrike(s.pitch)) continue; while (!s.outcome) stepPlay(s, s.swungAt < 0 && pitchTime(s) >= bestSwing(s.pitch) + off - 1 / 60 - 1e-6 ? [{ action: 'swing' }] : []); n.swings++; const o = s.outcome; if (o.type === 'swinging') n.miss++; else if (o.type === 'foul') n.foul++; else if (o.type === 'live') { n[o.hit ? 'hit' : 'out']++; if (o.hit > 1) n.long++; if (o.homer) n.homer++; } }
  const f = (v) => (v / n.swings).toFixed(2); console.log(String(off).padStart(6), 'miss', f(n.miss), 'foul', f(n.foul), 'out', f(n.out), 'hit', f(n.hit), 'extra bases', f(n.long), 'homer', f(n.homer), ' in play average', (n.hit / (n.hit + n.out || 1)).toFixed(2));
}
