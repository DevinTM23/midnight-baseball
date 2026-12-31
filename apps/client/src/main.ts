import './style.css';
import { AWAY_NINE, HOME_NINE, isStrike, struckAs, type Report } from '@midnight-baseball/sim';
import { byId as $, h } from './dom.ts';
import type { Kit } from './figure.ts';
import { Game } from './game.ts';
import { CREATOR } from './name.ts';
import { Renderer } from './render.ts';
import { scoresheet } from './scoresheet.ts';
import { bindSettings, loadSettings } from './settings.ts';
import { cue, listenForStart, setCrowd, setVolume } from './sound.ts';

const canvas = $<HTMLCanvasElement>('field'), banner = $('banner'), next = $<HTMLButtonElement>('next'), dialog = $<HTMLDialogElement>('settings'), help = $<HTMLDialogElement>('help');
const seedParam = Number(new URLSearchParams(location.search).get('seed')), random = () => crypto.getRandomValues(new Uint32Array(1))[0]!, seed = Number.isSafeInteger(seedParam) && seedParam > 0 ? seedParam : random();
const settings = loadSettings(), KITS: [Kit, Kit] = [{ shirt: '#5b34b8', trim: '#ffd23f', pants: '#f4f1e6', cap: '#3a1f80' }, { shirt: '#b9bfcc', trim: '#d2372f', pants: '#c3c8d2', cap: '#a8242c' }];
const fresh = (n: number) => [n, [HOME_NINE, AWAY_NINE], settings.innings, settings.pace] as const;
const game = new Game(seed, [HOME_NINE, AWAY_NINE], settings.innings, settings.pace), view = new Renderer(canvas);
const apply = () => { setVolume(settings.sound); view.showRing = settings.ring; game.match.pace = settings.pace; };
listenForStart(); apply(); bindSettings(dialog, settings, apply);
const touch = matchMedia('(pointer: coarse)').matches, text = (el: Node, s: string) => { if (el.textContent !== s) el.textContent = s; };

const LESSON: readonly (readonly [string, string])[] = touch
  ? [['Swing', 'Tap anywhere as the ring closes on the ball and turns gold'], ['Let it go', 'Do nothing. Outside the box is a ball, and four balls is a walk'], ['Early or late', 'Early pulls the ball, late sends it the other way'], ['Runners', 'They run by themselves. Once the ball is hit, tap a base on the small diamond to send a runner there or stop them there']]
  : [['Left arrow or Space', 'Swing, as the ring closes on the ball and turns gold. A click works too'], ['Let it go', 'Do nothing. Outside the box is a ball, and four balls is a walk'], ['Early or late', 'Early pulls the ball, late sends it the other way'], ['After you hit it', 'The arrows are the bases: right is 1st, up is 2nd, left is 3rd, down is home. Press one to send a runner there, or to stop them there'], ['P or Esc', 'Pause']];
const lesson = () => LESSON.flatMap(([k, v]) => [h('dt', {}, k), h('dd', {}, v)]);

const RESULT: Record<Report['result'], string> = { ball: 'Ball', called: 'Strike', swinging: 'Swing and a miss', foul: 'Foul', walk: 'Walk!', strikeout: 'Strikeout', single: 'Single!', double: 'Double!', triple: 'Triple!', homer: 'HOME RUN!', out: 'Out', 'double play': 'Double play', error: 'Safe on an error!', choice: 'Out on the bases' };
const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`;
function said(r: Report): string {
  const s = game.play, o = r.outcome; let words = RESULT[r.result];
  if (r.result === 'out' && o.type === 'live') { const x = o.outs[0]; words = !x ? 'Out' : x.how === 'fly' ? { ground: 'Caught', line: 'Lined out', fly: 'Fly out', pop: 'Popped out' }[struckAs(s) ?? 'fly'] : x.how === 'infield fly' ? 'Infield fly. Out' : x.how === 'tag' ? 'Tagged out' : x.base === 1 ? (struckAs(s) === 'ground' ? 'Ground out' : 'Out at first') : 'Out'; }
  if (r.result === 'single') words = { ground: 'Through the infield! Single!', line: 'Line drive single!', fly: 'It drops in! Single!', pop: 'It drops in! Single!' }[struckAs(s) ?? 'line'];
  if (r.result === 'foul' || r.result === 'swinging' || r.result === 'strikeout') { if (s.swing) words += s.swing.timing === 'perfect' ? (o.type === 'swinging' ? '. It moved away' : '') : `. Too ${s.swing.timing}`; else if (r.result === 'strikeout') words += ' looking'; }
  if (r.runs && r.result !== 'homer') words += ` ${plural(r.runs, 'run')} in`; if (r.result === 'homer' && r.runs > 1) words = r.runs === 4 ? 'GRAND SLAM!' : `HOME RUN! ${r.runs} runs`;
  return words;
}
let mode = '', heard = 0, playSeen: unknown = null, until = 0;
const hint = (words: string, now: number, long = 1100) => { text($('hint'), words); until = now + long; };

/** Sounds and words for what the rules say has just happened. */
function listen(now: number) {
  const s = game.play; if (s !== playSeen) { playSeen = s; heard = 0; if (!game.match.balls && !game.match.strikes) view.marks = []; }
  for (; heard < s.events.length; heard++) {
    const e = s.events[heard]!;
    if (e.kind === 'swing' && !s.swing!.contact) cue('whiff'); if (e.kind === 'crack') { cue('crack'); if (s.swing!.timing === 'perfect') hint('Perfect!', now, 800); else hint(s.swing!.timing === 'early' ? 'A bit early' : 'A bit late', now, 700); } if (e.kind === 'mitt' || e.kind === 'catch' || e.kind === 'pick') cue('mitt'); if (e.kind === 'throw') cue('throw');
    if (e.kind === 'out') cue('out', 0.1); if (e.kind === 'run') cue('cheer'); if (e.kind === 'homer') cue('homer'); if (e.kind === 'error') hint('Dropped it!', now); if (e.kind === 'send') hint('Go!', now, 600); if (e.kind === 'stay') hint('Hold there!', now, 600);
    if (e.kind === 'landed' && s.path?.fair) cue('cheer');
  }
}
function board() {
  const m = game.match, live = game.mode === 'live', s = game.play; text($('home-score'), String(m.score[0])); text($('away-score'), String(m.score[1])); text($('home-code'), m.sides[0].code); text($('away-code'), m.sides[1].code);
  text($('inning'), m.over ? 'Final' : `${m.half === 'top' ? '▲' : '▼'} ${m.inning}`); text($('count'), `${m.balls}-${m.strikes}`);
  const outs = Math.min(3, live && s.phase === 'live' ? s.outsBefore + s.outs.length : m.outs); $('outs').setAttribute('aria-label', plural(outs, 'out')); [...$('outs').children].forEach((el, i) => el.classList.toggle('on', i < outs));
  [...$('bases').children].forEach((el, i) => el.classList.toggle('on', m.bases[i] !== null)); $('bases').setAttribute('aria-label', `Runners on: ${m.bases.flatMap((b, i) => (b === null ? [] : [['first', 'second', 'third'][i]!])).join(', ') || 'none'}`);
  const p = m.sides[0].lineup[s.batter]!, l = m.lines[0][s.batter]!, close = !s.path || s.since < 0.13; $('who').hidden = !['live', 'result'].includes(game.mode) || !close; text($('who'), `${p.name} #${p.number}  bats ${p.bats === 'L' ? 'left' : 'right'}  ${l.hits} for ${l.atBats}`);
  $('runs').hidden = !touch || !live || close;
}
function show() {
  const m = game.match; banner.hidden = !['ready', 'break', 'over', 'paused'].includes(game.mode); banner.dataset.kind = game.mode; if (banner.hidden) return;
  const got = game.theirs.reduce((n, r) => n + r.runs, 0), theirs = `${m.sides[1].name} ${got ? `scored ${plural(got, 'run')}` : 'did not score'}.`, need = m.score[1] - m.score[0], last = m.inning >= m.innings;
  const won = m.score[0] > m.score[1];
  text($('title'), game.mode === 'ready' ? 'You are up to bat' : game.mode === 'paused' ? 'Paused' : game.mode === 'over' ? (won ? 'You win!' : 'You lose') : `Inning ${m.inning}${m.inning > m.innings ? ', extra innings' : ''}`);
  text($('detail'), game.mode === 'paused' ? '' : game.mode === 'over' ? (game.report?.walkOff ? 'A walk-off!' : `Final score ${m.score[0]} to ${m.score[1]}.`) : `${theirs}${last && game.mode === 'break' ? (need > 0 ? ` You need ${need} to tie, ${need + 1} to win.` : ' One run wins it!') : ''}`);
  $('sheet').replaceChildren(...(game.mode === 'ready' ? [] : [scoresheet(m)])); $('controls').replaceChildren(...(game.mode === 'ready' || game.mode === 'paused' ? lesson() : []));
  text(next, game.mode === 'ready' ? 'Play ball' : game.mode === 'paused' ? 'Carry on' : game.mode === 'over' ? 'Play again' : 'Bat'); $('quit').hidden = game.mode === 'ready' ? false : game.mode === 'break'; next.focus({ preventScroll: true }); banner.scrollTop = 0;
}
const go = (screen: 'menu' | 'game') => { document.body.dataset.screen = screen; $('menu').hidden = screen !== 'menu'; };
function start() { game.begin(...(fresh(random()) as unknown as Parameters<Game['begin']>)); mode = ''; go('game'); }
next.addEventListener('click', () => { cue('tap'); if (game.mode === 'over') { start(); game.advance(); } else game.advance(); });
$('quit').addEventListener('click', () => { go('menu'); $('play').focus(); });
$('play').addEventListener('click', () => { cue('tap'); if (first) { first = false; game.begin(...(fresh(seed) as unknown as Parameters<Game['begin']>)); mode = ''; go('game'); } else start(); }); let first = true;
$('open-settings').addEventListener('click', () => { game.pause(); dialog.showModal(); }); $('menu-settings').addEventListener('click', () => dialog.showModal());
$('how').addEventListener('click', () => { $('help-keys').replaceChildren(...lesson()); help.showModal(); }); $('help-done').addEventListener('click', () => help.close()); text($('credit'), `Made by ${CREATOR}`);
const BASE_BUTTONS = ['to-first', 'to-second', 'to-third', 'to-home'];
BASE_BUTTONS.forEach((id, i) => $(id).addEventListener('pointerdown', (e) => { e.preventDefault(); game.act({ action: 'base', base: i + 1 }); }));
canvas.addEventListener('pointerdown', (e) => { e.preventDefault(); game.act({ action: 'swing' }); }); canvas.addEventListener('contextmenu', (e) => e.preventDefault());
/** The arrows are laid out like the diamond, seen from home. */
const BASE_KEYS: Record<string, number> = { ArrowRight: 1, ArrowUp: 2, ArrowLeft: 3, ArrowDown: 4 };
addEventListener('keydown', (e) => {
  if (document.body.dataset.screen !== 'game' || dialog.open || help.open || e.metaKey || e.ctrlKey || e.altKey) return;
  if ((e.key === 'p' || e.key === 'P' || e.key === 'Escape') && !e.repeat) { if (game.mode === 'paused') game.advance(); else game.pause(); return; }
  const base = BASE_KEYS[e.key]; if ((!base && e.key !== ' ') || !['live', 'result'].includes(game.mode)) return; e.preventDefault(); if (e.repeat) return;
  if (game.play.phase === 'live') { if (base) game.act({ action: 'base', base }); } else if (e.key === ' ' || e.key === 'ArrowLeft') game.act({ action: 'swing' });
});
document.addEventListener('visibilitychange', () => { if (document.hidden) game.pause(); });
addEventListener('resize', () => view.resize());
let then = performance.now();
function frame(now: number) {
  requestAnimationFrame(frame); const gap = (now - then) / 1000; then = now; const playing = document.body.dataset.screen === 'game';
  if (playing && !dialog.open) { const was = game.report; game.frame(gap); listen(now); if (game.report && game.report !== was) { const r = game.report, s = game.play; if (r.outcome.type !== 'live') view.marks.push({ x: s.pitch.x, z: s.pitch.z, strike: isStrike(s.pitch) }); hint(said(r), now, r.result === 'homer' ? 3800 : 1500); if (['strikeout', 'out', 'double play'].includes(r.result)) cue('groan', 0.15); if (r.result === 'walk') cue('cheer'); $('hint').classList.toggle('huge', r.result === 'homer'); } }
  if (now > until) { text($('hint'), ''); $('hint').classList.remove('huge'); }
  if (mode !== game.mode) { mode = game.mode; show(); setCrowd(mode === 'live' || mode === 'result' ? 0.8 : 0.35); } board();
  view.draw(game.play, KITS[0], KITS[1], playing ? $('hud').getBoundingClientRect().bottom : 0, now);
}
requestAnimationFrame(frame);
if (import.meta.env.DEV) Object.assign(window, { ball: { game, view } });
