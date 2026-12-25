import type { Arm } from './pitch.ts';

/** `pos` is 0 pitcher, 1 catcher, 2 to 5 infield, 6 to 8 outfield, 9 designated hitter. */
export interface Player { name: string; number: number; pos: number; bats: 'L' | 'R'; contact: number; power: number; speed: number; fielding: number; arm: number }
export interface Pitcher extends Arm { name: string; number: number }
export interface Side { name: string; code: string; lineup: readonly Player[]; pitcher: Pitcher }

const p = (name: string, number: number, pos: number, bats: 'L' | 'R', contact: number, power: number, speed: number, fielding: number, arm: number): Player => ({ name, number, pos, bats, contact, power, speed, fielding, arm });
/** Invented players, only until the real teams are built. */
export const HOME_NINE: Side = { name: 'Midnight', code: 'MID', pitcher: { name: 'Vega', number: 33, speed: 5, control: 5.5, movement: 5, stamina: 6 }, lineup: [p('Reyes', 4, 7, 'L', 6.6, 3.8, 8.6, 7, 6), p('Okada', 11, 5, 'R', 7, 4.2, 7, 7.5, 7), p('Marsh', 27, 8, 'L', 6.4, 7.4, 6, 6, 7), p('Bolt', 44, 9, 'R', 5.2, 8.8, 3, 4, 5), p('Santos', 25, 2, 'L', 5.8, 7.2, 3.4, 6, 5), p('Quinn', 13, 4, 'R', 5.4, 6.2, 5, 6.5, 7), p('Hale', 19, 6, 'R', 5, 5.6, 6.4, 5, 5), p('Pike', 8, 1, 'R', 4.6, 5, 3, 7, 7), p('Dunn', 2, 3, 'L', 5.6, 3.2, 7.2, 7, 5)] };
export const AWAY_NINE: Side = { name: 'Visitors', code: 'VIS', pitcher: { name: 'Stone', number: 41, speed: 5, control: 5.5, movement: 5, stamina: 6 }, lineup: HOME_NINE.lineup.map((x, i) => ({ ...x, name: ['Cole', 'Ruiz', 'Lang', 'Moss', 'Ortiz', 'Webb', 'Frost', 'Kerr', 'Shaw'][i]!, number: x.number + 5 })) };
