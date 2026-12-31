import type { Match } from '@midnight-baseball/sim';
import { h } from './dom.ts';

/** Runs by inning, then everybody's batting. The visitors come first, as on a real scoreboard. */
export function scoresheet(m: Match): HTMLElement {
  const line = (t: 0 | 1) => h('tr', {}, h('th', { scope: 'row' }, m.sides[t].name), ...m.byInning.map((i) => h('td', {}, i[t] ?? '–')), h('td', { class: 'total' }, m.score[t]), h('td', {}, m.hits[t]), h('td', {}, m.errors[t]));
  const bats = (t: 0 | 1) => h('table', {}, h('thead', {}, h('tr', {}, h('th', {}, m.sides[t].name), ...['AB', 'R', 'H', 'HR', 'RBI', 'BB', 'K', 'SB'].map((x) => h('th', { scope: 'col' }, x)))), h('tbody', {}, ...m.sides[t].lineup.map((p, i) => { const l = m.lines[t][i]!; return h('tr', {}, h('th', { scope: 'row' }, p.name), ...[l.atBats, l.runs, l.hits, l.homers, l.batted, l.walks, l.strikeouts, l.steals].map((v) => h('td', {}, v))); })));
  return h('div', {}, h('table', {}, h('thead', {}, h('tr', {}, h('th', {}, ''), ...m.byInning.map((_, i) => h('th', { scope: 'col' }, i + 1)), ...['R', 'H', 'E'].map((x) => h('th', { scope: 'col' }, x)))), h('tbody', {}, line(1), line(0))), ...(m.over ? [bats(0), bats(1)] : []));
}
