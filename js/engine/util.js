import { COUNTRY } from '../data/countries.js';
import { CONDITION } from '../data/conditions.js';
import { chance } from './rng.js';

export const clamp = (n, a = 0, b = 100) => Math.max(a, Math.min(b, n));
export const cap = (t) => t.charAt(0).toUpperCase() + t.slice(1);
export const isAdult = (s) => s.age >= 18;

export function money(s, amount) {
  const c = COUNTRY[s.country];
  const v = Math.round(amount * c.rate);
  const a = Math.abs(v);
  const text = a >= 1e12 ? (a / 1e12).toFixed(2) + 'tn' : a >= 1e9 ? (a / 1e9).toFixed(2) + 'bn' : a >= 1e7 ? (a / 1e6).toFixed(1) + 'm' : String(a).replace(/\B(?=(\d{3})+$)/g, ',');
  return (v < 0 ? '-' : '') + c.cur + text;
}

export const person = (s, id) => s.people.find((p) => p.id === id) || null;
export const living = (s, ...rels) => s.people.filter((p) => p.alive && (!rels.length || rels.includes(p.rel)));
export const partner = (s) => s.people.find((p) => p.alive && (p.rel === 'spouse' || p.rel === 'partner' || p.rel === 'sweetheart')) || null;
export const parents = (s) => living(s, 'mother', 'father', 'parent', 'guardian');
export const has = (s, id) => s.conditions.some((c) => c.id === id);

export const REL_NAME = {
  mother: 'mother', father: 'father', parent: 'parent', guardian: 'guardian', sibling: 'sibling', grandparent: 'grandparent',
  friend: 'friend', sweetheart: 'sweetheart', partner: 'partner', spouse: 'spouse', ex: 'ex', child: 'child',
  grandchild: 'grandchild', inlaw: 'child-in-law', pet: 'pet',
};
export function relName(p) {
  const g = p.gender;
  if (p.rel === 'sibling') return g === 'm' ? 'brother' : g === 'f' ? 'sister' : 'sibling';
  if (p.rel === 'child') return g === 'm' ? 'son' : g === 'f' ? 'daughter' : 'child';
  if (p.rel === 'spouse') return g === 'm' ? 'husband' : g === 'f' ? 'wife' : 'spouse';
  if (p.rel === 'grandparent') return g === 'm' ? 'grandfather' : g === 'f' ? 'grandmother' : 'grandparent';
  if (p.rel === 'grandchild') return g === 'm' ? 'grandson' : g === 'f' ? 'granddaughter' : 'grandchild';
  if (p.rel === 'pet') return p.species;
  return REL_NAME[p.rel];
}
const THEM = { m: 'him', f: 'her', n: 'them' }, THEIR = { m: 'his', f: 'her', n: 'their' };

export function fill(s, text, c = {}) {
  const p = c.who != null ? person(s, c.who) : null;
  return text.replace(/\{(\$?)([^}]+)\}/g, (_, d, k) => {
    if (d) return money(s, Number(k) || 0);
    if (k === 'me') return s.first;
    if (k === 'city') return s.city;
    if (k === 'country') return COUNTRY[s.country].name;
    if (k === 'job') return jobTitleHook(s);
    if (p) {
      if (k === 'who') return p.first;
      if (k === 'rel') return 'your ' + relName(p);
      if (k === 'Rel') return 'Your ' + relName(p);
      if (k === 'them') return THEM[p.gender];
      if (k === 'their') return THEIR[p.gender];
    }
    return c[k] != null ? String(c[k]) : '';
  });
}
let jobTitleHook = () => 'job';
export const setJobTitle = (f) => { jobTitleHook = f; };

export function log(s, text, tone = 0) {
  let y = s.log[s.log.length - 1];
  if (!y || y.age !== s.age) s.log.push((y = { age: s.age, lines: [] }));
  y.lines.push({ t: text, k: tone > 0 ? 1 : tone < 0 ? -1 : 0 });
}

const STAT = { j: 'joy', h: 'health', w: 'wits', ch: 'charm' };
const LABEL = { joy: 'Happiness', health: 'Health', wits: 'Smarts', charm: 'Looks' };
const SKILL = { act: 'acting', mus: 'music', spo: 'sport' };

export const HOOKS = {};

// Applies an effect object and returns the visible changes. Hidden stats stay hidden.
export function fx(s, e = {}, c = {}) {
  const out = [];
  let tone = 0;
  const show = (label, d, text) => { if (d) out.push({ label, d, text }); };
  for (const k in STAT) if (e[k]) {
    const id = STAT[k], before = s.stats[id];
    s.stats[id] = clamp(before + e[k]);
    show(LABEL[id], Math.round(e[k]));
    tone += e[k];
  }
  for (const k in SKILL) if (e[k]) { s.skills[SKILL[k]] = clamp(s.skills[SKILL[k]] + e[k]); show(cap(SKILL[k]), Math.round(e[k])); tone += e[k] / 2; }
  if (e.k) s.hidden.karma = clamp(s.hidden.karma + e.k);
  if (e.g) s.hidden.grit = clamp(s.hidden.grit + e.g);
  if (e.fit) s.hidden.fit = clamp(s.hidden.fit + e.fit);
  if (e.fame) { s.fame = clamp(s.fame + e.fame); show('Fame', e.fame); tone += e.fame; }
  if (e.m) { s.money += e.m; show('Money', e.m, (e.m > 0 ? '+' : '') + money(s, e.m)); tone += e.m > 0 ? 3 : -2; }
  if (e.rel && c.who != null) {
    const p = person(s, c.who);
    if (p) { p.bond = clamp(p.bond + e.rel); show(p.first, e.rel); tone += e.rel / 2; }
  }
  if (e.pop && s.school) { s.school.pop = clamp(s.school.pop + e.pop); show('Popularity', e.pop); tone += e.pop / 2; }
  if (e.gr && s.school) { s.school.grades = clamp(s.school.grades + e.gr); show('Grades', e.gr); tone += e.gr / 2; }
  if (e.perf && s.job) { s.job.perf = clamp(s.job.perf + e.perf); show('Performance', e.perf); tone += e.perf / 2; }
  if (e.luck) { s.luck = Math.min(9, s.luck + e.luck); show('Luck', e.luck); tone += 5; }
  if (e.flag) s.flags[e.flag] = true;
  if (e.count) s.counts[e.count] = (s.counts[e.count] || 0) + 1;
  if (e.cond) {
    const list = Array.isArray(e.cond) ? e.cond : [e.cond, 1];
    if (chance(s, list[1])) { const t = catchCondition(s, list[0]); if (t) { show(t, -1, 'New'); tone -= 8; } }
  }
  return { deltas: out, tone };
}

export function catchCondition(s, id) {
  const d = CONDITION[id];
  if (!d || has(s, id) || s.age < d.min || s.age > d.max) return null;
  s.conditions.push({ id, years: 0 });
  return cap(d.name);
}

export function mortality(age, health, life = 1) {
  if (age >= 121) return 1;
  let p = 3e-5 * Math.exp(0.0945 * age) * life;
  p *= Math.exp((58 - health) / 24);
  if (age < 18) p = Math.min(p, health < 10 ? 0.05 : 0.0006);
  if (health <= 0) p = Math.max(p, 0.5);
  return clamp(p, 0, 0.75);
}
