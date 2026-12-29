import { COUNTRY } from '../data/countries.js';
import { chance, int, range } from './rng.js';
import { clamp, fx, log, money } from './util.js';

// Kept abstract on purpose: odds and consequences, never methods.
export const CRIMES = {
  graffiti: { name: 'Graffiti a wall', min: 11, base: .72, loot: [0, 0], years: [0, 1], joy: 4, charge: 'vandalism' },
  shoplift: { name: 'Shoplift', min: 11, base: .66, loot: [15, 160], years: [0, 1], charge: 'shoplifting' },
  pickpocket: { name: 'Pick pockets', min: 18, base: .55, loot: [40, 600], years: [1, 2], charge: 'theft' },
  scam: { name: 'Run a phone scam', min: 18, base: .55, loot: [800, 9000], years: [1, 4], stat: 'charm', charge: 'fraud' },
  burglary: { name: 'Burgle a house', min: 18, base: .46, loot: [600, 15000], years: [2, 6], charge: 'burglary' },
  cartheft: { name: 'Steal a car', min: 18, base: .43, loot: [2500, 22000], years: [2, 5], charge: 'car theft' },
  embezzle: { name: 'Embezzle from work', min: 18, base: .5, loot: [9000, 95000], years: [2, 8], stat: 'wits', job: true, charge: 'embezzlement' },
  heist: { name: 'Join a museum heist', min: 21, base: .22, loot: [120000, 1400000], years: [7, 16], stat: 'wits', charge: 'grand theft' },
};
export const crimeOdds = (s, c) => clamp(c.base + (s.stats[c.stat || 'health'] - 50) / 320 + (s.hidden.grit - 50) / 400 + Math.min(.1, (s.counts.crimes || 0) * .012), .05, .9);

export function commit(s, id, sys) {
  const c = CRIMES[id];
  s.counts.crimes = (s.counts.crimes || 0) + 1;
  s.hidden.karma = clamp(s.hidden.karma - (id === 'graffiti' ? 2 : 7));
  if (chance(s, crimeOdds(s, c))) {
    const loot = Math.round(range(s, c.loot[0], c.loot[1]));
    s.money += loot; s.counts.loot = (s.counts.loot || 0) + loot;
    const r = fx(s, { j: c.joy || -1 });
    return { text: loot ? `You got away with it, and ${money(s, loot)}. You also got a new habit of looking over your shoulder.` : 'You painted a very large duck on a very dull wall. Nobody saw.', deltas: r.deltas, tone: 1 };
  }
  sys(s, s.age < 18 ? 'youthcourt' : 'getaway', { crime: id });
  return { text: s.age < 18 ? 'It went wrong almost at once. A firm hand landed on your shoulder.' : 'It went wrong almost at once.', deltas: [], tone: -1 };
}

export const LAWYERS = {
  public: { name: 'the court-appointed lawyer', cost: 0, help: 0 },
  decent: { name: 'a decent local lawyer', cost: 6000, help: .16 },
  star: { name: 'a famous lawyer with famous shoes', cost: 48000, help: .34 },
};
export function verdictOdds(s, help) { return clamp(.24 + help + (s.stats.charm - 50) / 500 - s.record.length * .05, .05, .85); }

export function jail(s, crime, years) {
  s.record.push({ charge: crime, age: s.age, years });
  const sec = years >= 7 ? 3 : years >= 3 ? 2 : 1;
  s.prison = { charge: crime, years, served: 0, conduct: 50, sec, appealed: -9, asked: -9, studied: 0 };
  s.job = null; s.partTime = null;
  if (s.school) s.school = null;
  if (s.special && s.special.type !== 'creator') { if (s.special.type === 'business') s.money += Math.round(s.special.value * .5); s.special = null; }
  s.counts.jailed = (s.counts.jailed || 0) + 1;
  s.flags.fugitive = false;
  fx(s, { j: -18 });
}
export function release(s, how) {
  log(s, how, 1); s.prison = null; s.escape = null; fx(s, { j: 14 });
}
export function prisonYear(s) {
  const p = s.prison;
  p.served++; s.counts.prisonYears = (s.counts.prisonYears || 0) + 1;
  fx(s, { j: -4, h: -1.5 });
  p.conduct = clamp(p.conduct + int(s, -4, 6));
  if (p.served >= p.years) release(s, `You served your ${p.years === 1 ? 'year' : p.years + ' years'} and walked out into very bright daylight.`);
  else log(s, `Another year inside. ${p.years - p.served} to go.`);
}

// Escape: a push-your-luck dice game. Roll three dice each round. Fours and up move you
// forward, ones make noise. Reach the wall before the noise reaches the limit.
export const ESCAPE = { 1: { goal: 24, limit: 4 }, 2: { goal: 32, limit: 4 }, 3: { goal: 40, limit: 4 } };
export function startEscape(s) {
  const e = ESCAPE[s.prison.sec];
  s.escape = { goal: e.goal, limit: e.limit, at: 0, noise: 0, hides: 2, dice: [], note: 'The corridor is dark. Move when you are ready.' };
}
export function escapeStep(s, act) {
  const e = s.escape;
  if (act === 'hide') { e.hides--; e.noise = Math.max(0, e.noise - 1); e.dice = []; e.note = 'You stood very still inside a laundry cart. The footsteps moved on.'; return null; }
  if (act === 'quit') { s.escape = null; return { text: 'You crept back to bed. Nobody ever knew.', deltas: [], tone: 0 }; }
  const n = act === 'dash' ? 5 : 3;
  e.dice = Array.from({ length: n }, () => int(s, 1, 6));
  const go = e.dice.filter((d) => d > 3).reduce((t, d) => t + d, 0), loud = e.dice.filter((d) => d === 1).length;
  e.at = Math.min(e.goal, e.at + go); e.noise += loud;
  e.note = loud ? 'Something clattered. A torch swung your way.' : go ? 'You moved without a sound.' : 'You froze behind a bin. No progress.';
  if (e.noise >= e.limit) {
    const more = int(s, 1, 3); s.prison.years += more; s.prison.conduct = clamp(s.prison.conduct - 25); s.escape = null;
    log(s, `You were caught escaping. ${more === 1 ? 'One year was' : more + ' years were'} added to your sentence.`, -1);
    return { text: `Every light came on at once. Your sentence grew by ${more === 1 ? 'a year' : more + ' years'}.`, deltas: fx(s, { j: -8 }).deltas, tone: -1 };
  }
  if (e.at >= e.goal) {
    s.escape = null; s.prison = null; s.flags.fugitive = true; s.counts.escapes = (s.counts.escapes || 0) + 1;
    log(s, 'You escaped from prison. You are now a fugitive.', 1);
    return { text: 'You went over the wall and into a hedge. You are free, scratched and wanted.', deltas: fx(s, { j: 14 }).deltas, tone: 1 };
  }
  return null;
}
export const careCost = (s, base) => Math.round(base * (COUNTRY[s.country].care ? .12 : 1));
