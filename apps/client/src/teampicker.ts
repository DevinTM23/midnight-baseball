import { sideOf, teamOf, TEAMS, type Side, type Team } from '@midnight-baseball/sim';
import { byId as $, h } from './dom.ts';
import type { Kit } from './figure.ts';

const KEY = 'midnight-baseball.team.v1';
/** Home teams wear their color, visitors wear gray, so the two never look alike. */
export const homeKit = (t: Team): Kit => ({ shirt: t.shirt, trim: t.trim, pants: '#f4f1e6', cap: t.shirt });
export const awayKit = (t: Team): Kit => ({ shirt: '#b9bfcc', trim: t.shirt, pants: '#c3c8d2', cap: t.shirt });
export interface Matchup { sides: [Side, Side]; kits: [Kit, Kit] }
const load = (): Team => { try { return teamOf(localStorage.getItem(KEY)) ?? TEAMS[2]!; } catch { return TEAMS[2]!; } };
let mine = load();
export const matchup = (them: Team): Matchup => ({ sides: [sideOf(mine), sideOf(them)], kits: [homeKit(mine), awayKit(them)] });
/** The one chosen to play against, or anybody else. */
export function opponent(random: () => number): Team { const t = teamOf($<HTMLSelectElement>('versus').value); if (t && t !== mine) return t; const rest = TEAMS.filter((x) => x !== mine); return rest[random() % rest.length]!; }
export function bindTeams(back: () => void, play: () => void) {
  const list = $('team-list'), versus = $<HTMLSelectElement>('versus');
  const show = () => {
    for (const b of list.querySelectorAll<HTMLButtonElement>('button')) b.setAttribute('aria-pressed', String(b.dataset.team === mine.code));
    $('teams-play').textContent = `Play as ${mine.code}`; for (const o of versus.options) o.disabled = o.value === mine.code; if (versus.value === mine.code) versus.value = '';
  };
  const button = (t: Team) => { const chip = h('i'); chip.style.background = t.shirt; chip.style.borderBottomColor = t.trim; return h('button', { type: 'button', 'data-team': t.code, title: `Hitting ${t.bat}, pitching ${t.arm}`, onclick: () => { mine = t; try { localStorage.setItem(KEY, t.code); } catch { /* lasts for the visit */ } show(); } }, chip, h('span', {}, t.name), h('small', {}, `${Math.round(t.bat)}/${Math.round(t.arm)}`)); };
  for (const l of ['American', 'National'] as const) for (const d of ['East', 'Central', 'West'] as const) list.append(h('div', {}, h('h2', {}, `${l} League ${d}`), ...TEAMS.filter((t) => t.league === l && t.division === d).map(button)));
  versus.append(h('option', { value: '' }, 'Surprise me'), ...[...TEAMS].sort((a, b) => (a.name < b.name ? -1 : 1)).map((t) => h('option', { value: t.code }, t.name)));
  $('teams-back').addEventListener('click', back); $('teams-play').addEventListener('click', play); show();
}
export const showTeams = () => { $('team-list').querySelector<HTMLElement>("[aria-pressed='true']")?.focus(); };
