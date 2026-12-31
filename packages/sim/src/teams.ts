import type { Arm } from './pitch.ts';
import { bell, createRng, nextFloat } from './rng.ts';

/** `pos` is 0 pitcher, 1 catcher, 2 to 5 infield, 6 to 8 outfield, 9 designated hitter. */
export interface Player { name: string; number: number; pos: number; bats: 'L' | 'R'; contact: number; power: number; speed: number; fielding: number; arm: number }
export interface Pitcher extends Arm { name: string; number: number }
export interface Side { name: string; code: string; lineup: readonly Player[]; pitcher: Pitcher; /** Fresh arms to bring in, each with something they do best. */ bullpen: readonly Pitcher[] }

const p = (name: string, number: number, pos: number, bats: 'L' | 'R', contact: number, power: number, speed: number, fielding: number, arm: number): Player => ({ name, number, pos, bats, contact, power, speed, fielding, arm });
const spare = (names: readonly string[], from: number): Pitcher[] => RELIEF.map((r, i) => ({ ...r, name: names[i]!, number: from + i }));
/** A hard thrower, one who hits the spots, and one whose pitches bend. None of them lasts long. */
const RELIEF = [{ speed: 7.6, control: 4.6, movement: 5, stamina: 2.5 }, { speed: 4.4, control: 7.6, movement: 5, stamina: 3.5 }, { speed: 5.4, control: 5.4, movement: 7.6, stamina: 2.5 }] as const;
/** Invented players, only until the real teams are built. */
export const HOME_NINE: Side = { name: 'Midnight', code: 'MID', pitcher: { name: 'Vega', number: 33, speed: 5, control: 5.5, movement: 5, stamina: 6 }, bullpen: spare(['Lund', 'Ames', 'Teller'], 50), lineup: [p('Reyes', 4, 7, 'L', 6.6, 3.8, 8.6, 7, 6), p('Okada', 11, 5, 'R', 7, 4.2, 7, 7.5, 7), p('Marsh', 27, 8, 'L', 6.4, 7.4, 6, 6, 7), p('Bolt', 44, 9, 'R', 5.2, 8.8, 3, 4, 5), p('Santos', 25, 2, 'L', 5.8, 7.2, 3.4, 6, 5), p('Quinn', 13, 4, 'R', 5.4, 6.2, 5, 6.5, 7), p('Hale', 19, 6, 'R', 5, 5.6, 6.4, 5, 5), p('Pike', 8, 1, 'R', 4.6, 5, 3, 7, 7), p('Dunn', 2, 3, 'L', 5.6, 3.2, 7.2, 7, 5)] };
export const AWAY_NINE: Side = { name: 'Visitors', code: 'VIS', pitcher: { name: 'Stone', number: 41, speed: 5, control: 5.5, movement: 5, stamina: 6 }, bullpen: spare(['Rusk', 'Boyd', 'Nash'], 55), lineup: HOME_NINE.lineup.map((x, i) => ({ ...x, name: ['Cole', 'Ruiz', 'Lang', 'Moss', 'Ortiz', 'Webb', 'Frost', 'Kerr', 'Shaw'][i]!, number: x.number + 5 })) };

/** Colors: `shirt` is the main one, `trim` the second. Ratings run from 1 to 10. */
export interface Team { code: string; name: string; league: 'American' | 'National'; division: 'East' | 'Central' | 'West'; bat: number; arm: number; shirt: string; trim: string }
/** From runs over the 2026 season: scored for hitting, allowed for pitching and fielding. */
const rate = (runs: number, per: number) => Math.round(Math.min(9, Math.max(2, 5.5 + (runs - 722) / per)) * 10) / 10;
const team = (code: string, name: string, league: 'A' | 'N', division: Team['division'], scored: number, allowed: number, shirt: string, trim: string): Team => ({ code, name, league: league === 'A' ? 'American' : 'National', division, bat: rate(scored, 40), arm: rate(allowed, -50), shirt, trim });
/** Real teams: names and colors only, no logos. Codes are saved, so never change them. */
export const TEAMS: readonly Team[] = [
  team('TB', 'Tampa Bay Rays', 'A', 'East', 736, 650, '#092c5c', '#8fbce6'),
  team('NYY', 'New York Yankees', 'A', 'East', 739, 601, '#0c2340', '#c4ced3'),
  team('BOS', 'Boston Red Sox', 'A', 'East', 689, 611, '#bd3039', '#0c2340'),
  team('BAL', 'Baltimore Orioles', 'A', 'East', 718, 739, '#df4601', '#17130f'),
  team('TOR', 'Toronto Blue Jays', 'A', 'East', 648, 694, '#134a8e', '#e8291c'),
  team('CLE', 'Cleveland Guardians', 'A', 'Central', 678, 667, '#00385d', '#e50022'),
  team('CWS', 'Chicago White Sox', 'A', 'Central', 776, 720, '#27251f', '#c4ced4'),
  team('MIN', 'Minnesota Twins', 'A', 'Central', 739, 797, '#002b5c', '#d31145'),
  team('DET', 'Detroit Tigers', 'A', 'Central', 723, 652, '#0c2340', '#fa4616'),
  team('KC', 'Kansas City Royals', 'A', 'Central', 690, 810, '#004687', '#bd9b60'),
  team('HOU', 'Houston Astros', 'A', 'West', 734, 766, '#002d62', '#eb6e1f'),
  team('TEX', 'Texas Rangers', 'A', 'West', 673, 719, '#003278', '#c0111f'),
  team('SEA', 'Seattle Mariners', 'A', 'West', 664, 722, '#0c2c56', '#1a8a86'),
  team('ATH', 'Athletics', 'A', 'West', 699, 937, '#003831', '#efb21e'),
  team('LAA', 'Los Angeles Angels', 'A', 'West', 655, 752, '#ba0021', '#003263'),
  team('ATL', 'Atlanta Braves', 'N', 'East', 742, 626, '#13274f', '#ce1141'),
  team('PHI', 'Philadelphia Phillies', 'N', 'East', 713, 698, '#e81828', '#002d72'),
  team('MIA', 'Miami Marlins', 'N', 'East', 715, 712, '#00a3e0', '#ef3340'),
  team('WSH', 'Washington Nationals', 'N', 'East', 821, 815, '#ab0003', '#14225a'),
  team('NYM', 'New York Mets', 'N', 'East', 699, 731, '#002d72', '#ff5910'),
  team('MIL', 'Milwaukee Brewers', 'N', 'Central', 832, 618, '#12284b', '#ffc52f'),
  team('CHC', 'Chicago Cubs', 'N', 'Central', 850, 703, '#0e3386', '#cc3433'),
  team('PIT', 'Pittsburgh Pirates', 'N', 'Central', 767, 739, '#27251f', '#fdb827'),
  team('STL', 'St. Louis Cardinals', 'N', 'Central', 720, 749, '#c41e3a', '#0c2340'),
  team('CIN', 'Cincinnati Reds', 'N', 'Central', 666, 826, '#c6011f', '#17130f'),
  team('LAD', 'Los Angeles Dodgers', 'N', 'West', 801, 600, '#005a9c', '#ef3e42'),
  team('SD', 'San Diego Padres', 'N', 'West', 722, 681, '#2f241d', '#ffc425'),
  team('AZ', 'Arizona Diamondbacks', 'N', 'West', 739, 730, '#a71930', '#e3d4ad'),
  team('SF', 'San Francisco Giants', 'N', 'West', 669, 760, '#27251f', '#fd5a1e'),
  team('COL', 'Colorado Rockies', 'N', 'West', 752, 944, '#33006f', '#c4ced4'),
];
export const teamOf = (code: unknown): Team | null => TEAMS.find((t) => t.code === code) ?? null;
/** Invented players. Each team always gets the same ones. */
const NAMES = 'Abbott Alvarado Amaya Banks Barlow Bautista Beck Bell Benitez Blake Brandt Cabrera Calloway Carver Castro Chavez Coleman Cordero Crane Cruz Dalton Delgado Dixon Doyle Duarte Ellis Espinoza Farrell Fields Figueroa Flynn Fuentes Gaines Garrity Gibbs Grady Guerra Harmon Hayes Hendrix Hirano Holt Ibarra Ingram Ito Jarvis Jennings Kato Keller Kim Knox Lawson Ledger Leon Lopez Lowry Maddox Maeda Marlow Medina Mercer Molina Monroe Mora Nakamura Navarro Nolan Ochoa Ortega Osborne Pace Park Pena Porter Prado Quintero Ramsey Reed Rios Rocha Rojas Rowe Salazar Sato Sawyer Serrano Shelton Silva Soto Sutton Tanaka Tate Torres Tucker Valdez Vance Vargas Walker Watts Whitaker Yates Zamora'.split(' ');
export function sideOf(t: Team): Side {
  const id = TEAMS.indexOf(t), rng = createRng(4099 + id * 7919), pool = [...NAMES], pick = () => pool.splice(Math.floor(nextFloat(rng) * pool.length), 1)[0]!, used = new Set<number>();
  const number = () => { let n; do n = 1 + Math.floor(nextFloat(rng) * 59); while (used.has(n)); used.add(n); return n; };
  const near = (v: number, by: number) => Math.round(Math.min(9.5, Math.max(1.5, v + by + bell(rng) * 0.6)) * 10) / 10, hit = (t.bat - 5.5) * 0.65, glove = (t.arm - 5.5) * 0.4;
  const side = {
    name: t.name, code: t.code,
    pitcher: { name: pick(), number: number(), speed: near(5.2, (t.arm - 5.5) * 0.6), control: near(5.5, (t.arm - 5.5) * 0.6), movement: near(5.2, (t.arm - 5.5) * 0.6), stamina: near(6, 0) },
    lineup: HOME_NINE.lineup.map((x) => ({ ...x, name: pick(), number: number(), bats: nextFloat(rng) < 0.38 ? 'L' : 'R', contact: near(x.contact, hit), power: near(x.power, hit), speed: near(x.speed, 0), fielding: near(x.fielding, glove), arm: near(x.arm, glove) }) as Player),
  };
  return { ...side, bullpen: RELIEF.map((r) => ({ name: pick(), number: number(), speed: near(r.speed, (t.arm - 5.5) * 0.5), control: near(r.control, (t.arm - 5.5) * 0.5), movement: near(r.movement, (t.arm - 5.5) * 0.5), stamina: near(r.stamina, 0) })) };
}
