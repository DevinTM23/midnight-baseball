import './style.css';
import { isStrike, limitOf, PITCHES, pitcherOf, staff, stealers, struckAs, tiredness, type Pitcher, type PitchKind, type Report } from '@midnight-baseball/sim';
import { byId as $, h } from './dom.ts';
import { Game } from './game.ts';
import { CREATOR } from './name.ts';
import { Renderer } from './render.ts';
import { scoresheet } from './scoresheet.ts';
import { bindSettings, loadSettings } from './settings.ts';
import { bindTeams, matchup, opponent, showTeams } from './teampicker.ts';
import { cue, listenForStart, setCrowd, setVolume } from './sound.ts';

const canvas = $<HTMLCanvasElement>('field'), banner = $('banner'), next = $<HTMLButtonElement>('next'), dialog = $<HTMLDialogElement>('settings'), help = $<HTMLDialogElement>('help'), pen = $<HTMLDialogElement>('pen');
const seedParam = Number(new URLSearchParams(location.search).get('seed')), random = () => crypto.getRandomValues(new Uint32Array(1))[0]!, seed = Number.isSafeInteger(seedParam) && seedParam > 0 ? seedParam : random();
const settings = loadSettings();
let card = matchup(opponent(() => seed));
const game = new Game(seed, card.sides, settings.innings, settings.pace, settings.level), view = new Renderer(canvas);
const apply = () => { setVolume(settings.sound); view.showRing = settings.ring; game.match.pace = settings.pace; };
listenForStart(); apply(); bindSettings(dialog, settings, apply);
const touch = matchMedia('(pointer: coarse)').matches, text = (el: Node, s: string) => { if (el.textContent !== s) el.textContent = s; };

const LESSON: readonly (readonly [string, string])[] = touch
  ? [['Swing', 'Tap anywhere as the ring closes on the ball and turns gold'], ['Let it go', 'Do nothing. Outside the box is a ball, and four balls is a walk'], ['Early or late', 'Early pulls the ball, late sends it the other way'], ['Runners', 'They run by themselves. Once the ball is hit, tap a base on the small diamond to send a runner there or stop them there'], ['Steal', 'With an empty base ahead, tap Steal just as the pitcher lifts a leg. Too early is a slow start. Quick runners and slow pitches give the best chance']]
  : [['Left arrow or Space', 'Swing, as the ring closes on the ball and turns gold. A click works too'], ['Let it go', 'Do nothing. Outside the box is a ball, and four balls is a walk'], ['Early or late', 'Early pulls the ball, late sends it the other way'], ['After you hit it', 'The arrows are the bases: right is 1st, up is 2nd, left is 3rd, down is home. Press one to send a runner there, or to stop them there'], ['S', 'Steal, with an empty base ahead. Press it just as the pitcher lifts a leg: too early is a slow start. Quick runners and slow pitches give the best chance'], ['P or Esc', 'Pause']];
const PITCHING: readonly (readonly [string, string])[] = touch
  ? [['Pick a pitch', 'Then tap or drag over the strike zone to aim'], ['Throw', 'Press as the ring closes and turns gold. A wide ring makes the ball stray'], ['Fool them', 'Mix your pitches and use the corners. The same pitch again is easier to hit'], ['When they hit it', 'Your fielders chase it. Tap a base on the small diamond to throw there. Tap the field to dive'], ['If they steal', 'Tap the base they are running to, at once'], ['Tired arms', 'Lose speed and aim. Tap Change pitcher to bring in a fresh one']]
  : [['1 2 3 4', 'Pick a pitch'], ['Arrows or mouse', 'Aim'], ['Space or click', 'Throw, as the ring closes and turns gold. A wide ring makes the ball stray'], ['Fool them', 'Mix your pitches and use the corners. The same pitch again is easier to hit'], ['When they hit it', 'Your fielders chase it. The arrows throw: right is 1st, up is 2nd, left is 3rd, down is home'], ['Space', 'Dive for a ball that is getting past, once per play'], ['If they steal', 'Press the arrow for the base they are running to, at once'], ['C', 'Change pitcher. Tired arms lose speed and aim']];
const words = (l: typeof LESSON) => l.flatMap(([k, v]) => [h('dt', {}, k), h('dd', {}, v)]), lesson = () => words(game.defending ? PITCHING : LESSON);
const KINDS: Record<PitchKind, [string, string]> = { fastball: ['Fastball', '#ff6b60'], curveball: ['Curve', '#7fd0ff'], slider: ['Slider', '#ffd23f'], changeup: ['Changeup', '#7ee08a'] };
PITCHES.forEach((k, i) => { const dot = h('i'); dot.style.background = KINDS[k][1]; $('kinds').append(h('button', { type: 'button', 'data-kind': k, onclick: () => game.choose(i) }, dot, KINDS[k][0], !touch && h('kbd', {}, i + 1))); });

const RESULT: Record<Report['result'], string> = { ball: 'Ball', called: 'Strike', swinging: 'Swing and a miss', foul: 'Foul', walk: 'Walk!', strikeout: 'Strikeout', single: 'Single!', double: 'Double!', triple: 'Triple!', homer: 'HOME RUN!', out: 'Out', 'double play': 'Double play', error: 'Safe on an error!', choice: 'Out on the bases' };
const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`;
function said(r: Report): string {
  const s = game.play, o = r.outcome, ours = r.side === 0; let words = RESULT[r.result];
  if (r.result === 'out' && o.type === 'live') { const x = o.outs[0]; words = !x ? 'Out' : x.how === 'fly' ? { ground: 'Caught', line: 'Lined out', fly: 'Fly out', pop: 'Popped out' }[struckAs(s) ?? 'fly'] : x.how === 'infield fly' ? 'Infield fly. Out' : x.how === 'tag' ? 'Tagged out' : x.base === 1 ? (struckAs(s) === 'ground' ? 'Ground out' : 'Out at first') : 'Out'; }
  if (r.result === 'single') words = { ground: 'Through the infield! Single!', line: 'Line drive single!', fly: 'It drops in! Single!', pop: 'It drops in! Single!' }[struckAs(s) ?? 'line'];
  if (r.result === 'foul' || r.result === 'swinging' || r.result === 'strikeout') { if (s.swing && ours) words += s.swing.timing === 'perfect' ? (o.type === 'swinging' ? '. It moved away' : '') : `. Too ${s.swing.timing}`; else if (!s.swing && r.result === 'strikeout') words += ' looking'; if (!ours && r.result === 'strikeout') words += '!'; }
  const st = o.type === 'live' ? undefined : o.steal; if (st) { const got = st.stolen.length, out = st.outs.length; words += out ? '. Caught stealing!' : got > 1 ? '. Double steal!' : got ? '. Stolen base!' : ''; }
  if (r.runs && r.result !== 'homer') words += ` ${plural(r.runs, 'run')} in`; if (r.result === 'homer' && r.runs > 1) words = r.runs === 4 ? 'GRAND SLAM!' : `HOME RUN! ${r.runs} runs`;
  return words;
}
let mode = '', heard = 0, playSeen: unknown = null, until = 0;
const hint = (words: string, now: number, long = 1100) => { text($('hint'), words); until = now + long; };

/** Sounds and words for what the rules say has just happened. */
function listen(now: number) {
  const s = game.play, d = game.defending || (game.mode === 'result' && game.report?.side === 1); if (s !== playSeen) { playSeen = s; heard = 0; if (!game.match.balls && !game.match.strikes) view.marks = []; }
  for (; heard < s.events.length; heard++) {
    const e = s.events[heard]!;
    if (e.kind === 'swing' && !s.swing!.contact) cue('whiff'); if (e.kind === 'crack') { cue('crack'); if (d) hint(touch ? 'Tap a base to throw' : 'Arrows throw to a base', now, 900); else if (s.swing!.timing === 'perfect') hint('Perfect!', now, 800); else hint(s.swing!.timing === 'early' ? 'A bit early' : 'A bit late', now, 700); } if (e.kind === 'mitt' || e.kind === 'catch' || e.kind === 'pick') cue('mitt'); if (e.kind === 'throw') cue('throw');
    if (e.kind === 'out') cue('out', 0.1); if (e.kind === 'dive') hint('Dive!', now, 600); if (e.kind === 'run') cue(d ? 'groan' : 'cheer'); if (e.kind === 'homer') cue('homer'); if (e.kind === 'error') hint('Dropped it!', now); if (e.kind === 'send') hint('Go!', now, 600); if (e.kind === 'stay') hint('Hold there!', now, 600); if (e.kind === 'steal' || e.kind === 'slow') hint(d ? 'They are stealing!' : e.kind === 'steal' ? 'Good jump!' : 'Too early! Slow start', now, 1000);
    if (e.kind === 'landed' && s.path?.fair && !d) cue('cheer');
  }
}
let armSeen: Pitcher | null = null, armSide = 0, gameSeen: unknown = null;
/** The bullpen, to choose from. The game waits, as it does before any pitch. */
function openPen() {
  if (game.mode !== 'aim' || pen.open) return; const m = game.match, d = m.mound[0], n = (v: number) => Math.round(v);
  $('pen-list').replaceChildren(...staff(m.sides[0]).map((p, i) => h('button', { type: 'button', disabled: d.used.includes(i), onclick: () => { if (game.relieve(i)) cue('tap'); pen.close(); } }, h('span', {}, `${p.name} #${p.number}`), h('em', {}, i === d.at ? `${d.thrown} thrown` : d.used.includes(i) ? 'Done' : `Fresh, about ${limitOf(m, p)} pitches`), h('small', {}, `Speed ${n(p.speed)}  Control ${n(p.control)}  Movement ${n(p.movement)}`))));
  game.slide = { x: 0, z: 0 }; pen.showModal();
}
$('relief').addEventListener('click', openPen); $('pen-done').addEventListener('click', () => pen.close());
function board() {
  const m = game.match, live = game.mode === 'live', s = game.play; text($('home-score'), String(m.score[0])); text($('away-score'), String(m.score[1])); text($('home-code'), m.sides[0].code); text($('away-code'), m.sides[1].code);
  text($('inning'), m.over ? 'Final' : `${m.half === 'top' ? '▲' : '▼'} ${m.inning}`); text($('count'), `${m.balls}-${m.strikes}`);
  const outs = Math.min(3, live && s.phase === 'live' ? s.outsBefore + s.outs.length : m.outs); $('outs').setAttribute('aria-label', plural(outs, 'out')); [...$('outs').children].forEach((el, i) => el.classList.toggle('on', i < outs));
  [...$('bases').children].forEach((el, i) => el.classList.toggle('on', m.bases[i] !== null)); $('bases').setAttribute('aria-label', `Runners on: ${m.bases.flatMap((b, i) => (b === null ? [] : [['first', 'second', 'third'][i]!])).join(', ') || 'none'}`);
  const at = game.mode === 'result' ? game.report!.side : game.defending ? 1 : 0, p = m.sides[at].lineup[s.batter]!, l = m.lines[at][s.batter]!, close = !s.pitched && (!s.path || s.since < 0.13), side = at ? 0 : 1, arm = pitcherOf(m, side), left = Math.max(0, Math.round((1 - m.mound[side].thrown / limitOf(m, arm)) * 100)), tired = tiredness(m, side) > 0, state = tired ? 'tired' : `energy ${left}%`; $('who').hidden = !['live', 'result', 'aim'].includes(game.mode) || !close; text($('who'), `${p.name} #${p.number}  bats ${p.bats === 'L' ? 'left' : 'right'}  ${l.hits} for ${l.atBats}\n${arm.name} pitching  ${m.mound[side].thrown} thrown  ${state}`);
  const going = s.runners.some((r) => r.steal); $('steal').hidden = game.auto || at === 1 || !['live', 'result'].includes(game.mode) || !close || !stealers(s.runners).length || s.phase === 'live'; $('steal').setAttribute('aria-disabled', String(going || !live)); $('relief').classList.toggle('tired', tired);
  if (arm !== armSeen) { if (armSeen && armSide === side && gameSeen === m) hint(`New pitcher: ${arm.name}`, performance.now(), 1500); armSeen = arm; armSide = side; gameSeen = m; }
  $('runs').hidden = !touch || !live || close; $('runs').setAttribute('aria-label', at ? 'Throw to a base' : 'Send a runner');
  $('mound').hidden = game.mode !== 'aim'; for (const b of $('kinds').querySelectorAll('button')) b.setAttribute('aria-pressed', String(b.dataset.kind === game.aim.kind));
}
function show() {
  const m = game.match; banner.hidden = !['ready', 'break', 'over', 'paused'].includes(game.mode); banner.dataset.kind = game.mode; if (banner.hidden) return;
  const got = m.byInning.at(-1)![1] ?? 0, up = game.defending, theirs = `${m.sides[1].name} ${got ? `scored ${plural(got, 'run')}` : 'did not score'}.`, need = m.score[1] - m.score[0], last = m.inning >= m.innings;
  const won = m.score[0] > m.score[1];
  text($('title'), game.mode === 'ready' ? `${m.sides[0].code} vs ${m.sides[1].code}` : game.mode === 'paused' ? 'Paused' : game.mode === 'over' ? (won ? 'You win!' : 'You lose') : `Inning ${m.inning}${m.inning > m.innings ? ', extra innings' : ''}`);
  text($('detail'), game.mode === 'paused' ? '' : game.mode === 'over' ? (game.report?.walkOff ? 'A walk-off!' : `Final score ${m.score[0]} to ${m.score[1]}.`) : game.mode === 'ready' ? `${m.sides[1].name} bat first. You pitch.` : up ? `${m.byInning.at(-2)?.[0] ? `You scored ${plural(m.byInning.at(-2)![0]!, 'run')}.` : 'You did not score.'} Now you pitch.${last && m.score[0] > m.score[1] ? ' Hold them and you win!' : ''}` : `${theirs}${last && game.mode === 'break' ? (need > 0 ? ` You need ${need} to tie, ${need + 1} to win.` : ' One run wins it!') : ''}`);
  $('sheet').replaceChildren(...(game.mode === 'ready' ? [] : [scoresheet(m)])); $('controls').replaceChildren(...(game.mode === 'ready' || game.mode === 'paused' ? lesson() : []));
  text(next, game.mode === 'ready' ? 'Play ball' : game.mode === 'paused' ? 'Carry on' : game.mode === 'over' ? 'Play again' : up ? 'Pitch' : 'Bat'); $('skip').hidden = !up || game.mode === 'over'; $('quit').hidden = game.mode === 'ready' ? false : game.mode === 'break'; next.focus({ preventScroll: true }); banner.scrollTop = 0;
}
const go = (screen: 'menu' | 'teams' | 'game') => { document.body.dataset.screen = screen; $('menu').hidden = screen !== 'menu'; $('teams').hidden = screen !== 'teams'; if (screen === 'teams') showTeams(); };
let first = true;
/** A new game; the first one uses the seed from the address, so tests can repeat it. */
function start() { const n = first ? seed : random(); first = false; card = matchup(opponent(() => n)); game.begin(n, card.sides, settings.innings, settings.pace, settings.level); mode = ''; go('game'); }
bindTeams(() => { go('menu'); $('play').focus(); }, () => { cue('tap'); start(); });
$('skip').addEventListener('click', () => { cue('tap'); game.skip(); mode = ''; });
$('throw').addEventListener('pointerdown', (e) => { e.preventDefault(); game.throw(); }); $('throw').addEventListener('click', () => game.throw());
next.addEventListener('click', () => { cue('tap'); if (game.mode === 'over') { start(); game.advance(); } else game.advance(); });
$('quit').addEventListener('click', () => { go('menu'); $('play').focus(); });
$('play').addEventListener('click', () => { cue('tap'); go('teams'); });
$('open-settings').addEventListener('click', () => { game.pause(); dialog.showModal(); }); $('menu-settings').addEventListener('click', () => dialog.showModal());
$('how').addEventListener('click', () => { $('help-keys').replaceChildren(h('dt', { class: 'part' }, 'Batting'), h('dd'), ...words(LESSON), h('dt', { class: 'part' }, 'Pitching'), h('dd'), ...words(PITCHING)); help.showModal(); }); $('help-done').addEventListener('click', () => help.close()); text($('credit'), `Made by ${CREATOR}`);
const BASE_BUTTONS = ['to-first', 'to-second', 'to-third', 'to-home'];
BASE_BUTTONS.forEach((id, i) => $(id).addEventListener('pointerdown', (e) => { e.preventDefault(); game.act({ action: game.defending ? 'throw' : 'base', base: i + 1 }); }));
$('steal').addEventListener('pointerdown', (e) => { e.preventDefault(); if (!game.defending) game.act({ action: 'steal' }); });
const point = (e: PointerEvent) => { const p = view.plateAt(e.clientX, e.clientY); game.target(p.x, p.z); };
canvas.addEventListener('pointerdown', (e) => { e.preventDefault(); if (game.mode === 'aim') { point(e); if (e.pointerType === 'mouse') game.throw(); return; } game.act({ action: game.defending ? 'dive' : 'swing' }); });
canvas.addEventListener('pointermove', (e) => { if (game.mode === 'aim' && (e.pointerType === 'mouse' || e.buttons)) point(e); }); canvas.addEventListener('contextmenu', (e) => e.preventDefault());
/** The arrows are laid out like the diamond, seen from home. */
const BASE_KEYS: Record<string, number> = { ArrowRight: 1, ArrowUp: 2, ArrowLeft: 3, ArrowDown: 4 };
addEventListener('keydown', (e) => {
  if (document.body.dataset.screen !== 'game' || dialog.open || help.open || pen.open || e.metaKey || e.ctrlKey || e.altKey) return;
  if ((e.key === 'p' || e.key === 'P' || e.key === 'Escape') && !e.repeat) { if (game.mode === 'paused') game.advance(); else game.pause(); return; }
  if (game.mode === 'aim' && /^[1-4]$/.test(e.key)) { game.choose(Number(e.key) - 1); return; }
  if (/^[cC]$/.test(e.key) && !e.repeat) { openPen(); return; }
  if (/^[sS]$/.test(e.key)) { if (!e.repeat && !game.defending) game.act({ action: 'steal' }); return; }
  const base = BASE_KEYS[e.key]; if ((!base && e.key !== ' ') || !['live', 'result', 'aim'].includes(game.mode)) return; e.preventDefault(); if (e.repeat) return;
  if (game.mode === 'aim') { if (e.key === ' ') game.throw(); else hold(e.key, 1); return; }
  if (game.defending) { game.act(base ? { action: 'throw', base } : { action: 'dive' }); return; }
  if (game.play.phase === 'live') { if (base) game.act({ action: 'base', base }); } else if (e.key === ' ' || e.key === 'ArrowLeft') game.act({ action: 'swing' });
});
/** Held arrows slide the aim. */
function hold(key: string, on: number) { if (key === 'ArrowLeft' || key === 'ArrowRight') { const d = key === 'ArrowRight' ? 1 : -1; if (on || game.slide.x === d) game.slide.x = on * d; } else if (key === 'ArrowUp' || key === 'ArrowDown') { const d = key === 'ArrowUp' ? 1 : -1; if (on || game.slide.z === d) game.slide.z = on * d; } }
addEventListener('keyup', (e) => hold(e.key, 0)); addEventListener('blur', () => { game.slide = { x: 0, z: 0 }; });
document.addEventListener('visibilitychange', () => { if (document.hidden) game.pause(); });
addEventListener('resize', () => view.resize());
let then = performance.now();
function frame(now: number) {
  requestAnimationFrame(frame); const gap = (now - then) / 1000; then = now; const playing = document.body.dataset.screen === 'game';
  if (playing && !dialog.open && !pen.open) { const was = game.report; game.frame(gap); listen(now); if (game.report && game.report !== was) { const r = game.report, s = game.play; if (r.outcome.type !== 'live') view.marks.push({ x: s.pitch.x, z: s.pitch.z, strike: isStrike(s.pitch) }); hint(said(r), now, r.result === 'homer' ? 3800 : 1500); const down = ['strikeout', 'out', 'double play'].includes(r.result); if (down || r.result === 'walk') cue(down === (r.side === 1) ? 'cheer' : 'groan', 0.15); $('hint').classList.toggle('huge', r.result === 'homer'); } }
  if (now > until) { text($('hint'), ''); $('hint').classList.remove('huge'); }
  if (mode !== game.mode) { mode = game.mode; show(); setCrowd(mode === 'live' || mode === 'result' ? 0.8 : 0.35); } board();
  const them = game.mode === 'result' ? game.report!.side === 1 : game.defending; view.draw(game.play, card.kits[them ? 1 : 0], card.kits[them ? 0 : 1], playing ? $('hud').getBoundingClientRect().bottom : 0, now, playing && game.mode === 'aim' ? { ...game.aim, ring: game.ring, color: KINDS[game.aim.kind][1] } : null, them);
}
requestAnimationFrame(frame);
if (import.meta.env.DEV) Object.assign(window, { ball: { game, view } });
