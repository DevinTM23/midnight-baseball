import { LEVELS, type Level } from '@midnight-baseball/sim';

/** Player preferences. Kept on this device; nothing sensitive is stored. */
export interface Settings { innings: number; pace: number; ring: boolean; sound: number; level: Level }
export const DEFAULTS: Settings = { innings: 3, pace: 1, ring: true, sound: 0.6, level: 'normal' };
export const LIMITS = { innings: { min: 3, max: 9, step: 3 }, pace: { min: 0.7, max: 1.2, step: 0.05 }, sound: { min: 0, max: 1, step: 0.1 } } as const;
const SWITCHES = ['ring'] as const;
type SliderKey = keyof typeof LIMITS;
const SLIDERS = Object.keys(LIMITS) as SliderKey[];
const KEY = 'midnight-baseball.settings.v1';

export function parseSettings(text: string | null): Settings {
  let raw: unknown;
  try { raw = JSON.parse(text ?? 'null'); } catch { raw = null; }
  const out = { ...DEFAULTS };
  if (typeof raw !== 'object' || raw === null) return out;
  const r = raw as Record<string, unknown>;
  for (const k of SLIDERS) { const v = r[k]; if (typeof v === 'number' && Number.isFinite(v)) out[k] = Math.min(LIMITS[k].max, Math.max(LIMITS[k].min, v)); }
  for (const k of SWITCHES) { const v = r[k]; if (typeof v === 'boolean') out[k] = v; }
  if (typeof r.level === 'string' && Object.hasOwn(LEVELS, r.level)) out.level = r.level as Level;
  return out;
}
// Storage can be blocked in private windows; settings then last for the visit.
export function loadSettings(): Settings { try { return parseSettings(localStorage.getItem(KEY)); } catch { return { ...DEFAULTS }; } }
function saveSettings(s: Settings) { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch { /* see above */ } }

const percent = (v: number) => `${Math.round(v * 100)}%`;
const LABELS: Record<SliderKey, (v: number) => string> = { innings: (v) => `${v} innings`, pace: percent, sound: (v) => (v === 0 ? 'Off' : percent(v)) };

/** Connects the settings dialog. `changed` runs on every adjustment. */
export function bindSettings(dialog: HTMLDialogElement, settings: Settings, changed: () => void) {
  const input = (k: string) => dialog.querySelector<HTMLInputElement>(`#set-${k}`)!;
  const levels = [...dialog.querySelectorAll<HTMLButtonElement>('[data-level]')];
  const show = () => {
    for (const k of SLIDERS) { const text = LABELS[k](settings[k]); input(k).value = String(settings[k]); input(k).setAttribute('aria-valuetext', text); dialog.querySelector(`#out-${k}`)!.textContent = text; }
    for (const k of SWITCHES) input(k).checked = settings[k];
    for (const b of levels) b.setAttribute('aria-pressed', String(b.dataset.level === settings.level));
  };
  const commit = () => { saveSettings(settings); show(); changed(); };
  for (const k of SLIDERS) { Object.assign(input(k), LIMITS[k]); input(k).addEventListener('input', () => { settings[k] = Number(input(k).value); commit(); }); }
  for (const k of SWITCHES) input(k).addEventListener('change', () => { settings[k] = input(k).checked; commit(); });
  for (const b of levels) b.addEventListener('click', () => { settings.level = b.dataset.level as Level; commit(); });
  dialog.querySelector('#set-reset')!.addEventListener('click', () => { Object.assign(settings, DEFAULTS); commit(); });
  dialog.querySelector('#set-done')!.addEventListener('click', () => dialog.close());
  show();
}
