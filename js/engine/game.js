// Public engine API: newLife, actions, perform, view (current prompt), choose, reroll, ageUp, continueAs.
import { COUNTRY, COUNTRIES } from '../data/countries.js';
import { CONDITIONS, CONDITION } from '../data/conditions.js';
import { STOCKS } from '../data/assets.js';
import { JOB, PART_TIME } from '../data/jobs.js';
import { EVENTS, EVENT } from '../data/events/index.js';
import { chance, hashSeed, int, pick, range, weighted } from './rng.js';
import { clamp, fill, fx, has, living, log, money, mortality, parents, partner, person } from './util.js';
import { agePeople, causeFor, ensureGuardian, makePerson, randomGender, salary } from './people.js';
import { netWorth, refreshMarkets, settleDebts, stepPrices, yearMoney } from './finance.js';
import { schoolYear } from './school.js';
import { hire, jobTitle, jobYear, refreshBoard } from './jobs.js';
import { specialYear } from './special.js';
import { prisonYear } from './crime.js';
import { DO, offerBaby, sys, SYS } from './prompts.js';
import { buildActions } from './actions.js';
import { epitaphFor, obituary } from './ending.js';
import { refreshGoals, settleGoals } from './goals.js';

export const VERSION = 1;

function blank(seed) {
  return {
    v: VERSION, rng: typeof seed === 'number' ? seed | 0 : hashSeed(seed), age: 0, gen: 1, first: '', last: '', gender: 'n', likes: 'all', country: 'gb', city: '', birthplace: '',
    stats: { joy: 70, health: 85, wits: 50, charm: 50 }, hidden: { karma: 50, grit: 50, fit: 50 }, skills: { acting: 0, music: 0, sport: 0 },
    money: 0, savings: 0, stocks: {}, prices: {}, moves: {}, luck: 3, days: 2, fame: 0, people: [], nextId: 1, school: null, edu: [], majors: [], hsGrades: null, uniGrades: null,
    job: null, special: null, partTime: null, pension: 0, retired: false, workYears: 0, fields: [], board: [], homes: [], cars: [], loans: [], credit: 0, homeMarket: [], carMarket: [], lifestyle: 'normal',
    conditions: [], record: [], prison: null, escape: null, licences: {}, countries: [], prenup: false, will: null, expecting: false,
    log: [], rings: [], pending: [], seen: {}, flags: {}, counts: {}, bill: [], result: null, dead: null, lineage: [], challenge: null, creds: [], ways: [], course: null, goals: { active: [], done: {} },
  };
}

export function newLife(o = {}) {
  const s = blank(o.seed ?? 1);
  s.country = o.country && COUNTRY[o.country] ? o.country : pick(s, COUNTRIES).id;
  const c = COUNTRY[s.country];
  s.city = c.cities.includes(o.city) ? o.city : pick(s, c.cities); s.birthplace = s.city;
  s.gender = o.gender || randomGender(s);
  s.first = o.first || pick(s, c[s.gender]); s.last = o.last || pick(s, c.last);
  s.likes = o.likes || (s.gender === 'm' ? weighted(s, ['f', 'm', 'all'], (x) => ({ f: 86, m: 7, all: 7 })[x]) : s.gender === 'f' ? weighted(s, ['m', 'f', 'all'], (x) => ({ m: 86, f: 7, all: 7 })[x]) : 'all');
  s.challenge = o.challenge || null; s.countries = [s.country];
  s.stats = { joy: int(s, 60, 95), health: int(s, 70, 100), wits: int(s, 15, 92), charm: int(s, 15, 92) };
  s.hidden = { karma: 50, grit: int(s, 25, 80), fit: int(s, 30, 75) };
  s.skills = { acting: int(s, 0, 14), music: int(s, 0, 14), sport: int(s, 0, 22) };
  for (const k of STOCKS) { s.prices[k.id] = range(s, 20, 120); s.stocks[k.id] = 0; }
  const ma = int(s, 19, 41);
  const solo = chance(s, .14);
  const mum = makePerson(s, { rel: 'mother', gender: 'f', age: ma, last: s.last, bond: int(s, 60, 95) });
  const dad = solo ? null : makePerson(s, { rel: 'father', gender: 'm', age: clamp(ma + int(s, -3, 9), 18, 60), last: s.last, bond: int(s, 50, 95) });
  const tier = weighted(s, [0, 1, 2, 3], (x) => [30, 50, 17, 3][x]);
  for (const p of [mum, dad]) if (p) p.wealth = Math.round([1500, 28000, 190000, 2600000][tier] * range(s, .5, 1.6));
  const sibs = chance(s, .6) ? int(s, 1, 3) : 0;
  for (let i = 0; i < sibs; i++) { const g = int(s, 1, Math.min(11, Math.max(1, ma - 18))); if (ma - g >= 18) makePerson(s, { rel: 'sibling', age: g, last: s.last, bond: int(s, 35, 80), health: int(s, 75, 100) }); }
  if (chance(s, .75)) makePerson(s, { rel: 'grandparent', gender: 'f', age: ma + int(s, 20, 32), last: s.last, bond: int(s, 55, 90) });
  if (chance(s, .6)) makePerson(s, { rel: 'grandparent', gender: 'm', age: ma + int(s, 21, 34), last: s.last, bond: int(s, 50, 90) });
  finishStart(s);
  log(s, `You were born in ${s.city}, ${c.name}. ${mum.first} ${dad ? `and ${dad.first} ` : ''}named you ${s.first}, after a short argument.`, 1);
  log(s, ['Money is tight at home, but there is always soup.', 'Your family gets by comfortably.', 'Your family has a nice car and a second fridge.', 'Your family owns a fountain. It is shaped like your family.'][tier]);
  return s;
}
function finishStart(s) {
  refreshMarkets(s); refreshBoard(s); s.days = maxDays(s); refreshGoals(s);
}
export const maxDays = (s) => s.age < 5 ? 2 : s.age < 13 ? 4 : s.age < 18 ? 6 : s.prison ? 5 : s.age > 80 ? 5 : s.retired ? 9 : 7;

export const CHAPTERS = [[0, 'Seedling'], [5, 'Sapling'], [13, 'Growing wild'], [18, 'Branching out'], [30, 'Full leaf'], [45, 'Broad trunk'], [60, 'Golden canopy'], [75, 'Old growth']];
export const chapter = (age) => CHAPTERS.filter((c) => age >= c[0]).pop()[1];

// ---- Actions
export const actions = (s) => {
  if (s.pending.length || s.dead) return [];
  return buildActions(s).map((a) => {
    if (!a.why && a.cost > 0 && s.money < a.cost) a.why = `Costs ${money(s, a.cost)}`;
    if (!a.why && a.days > s.days) a.why = `Needs ${a.days} free day${a.days > 1 ? 's' : ''}`;
    a.ok = !a.why; return a;
  });
};
// `list` lets a caller that has just called actions(s) avoid building the list twice.
export function perform(s, id, list = actions(s)) {
  const a = list.find((x) => x.id === id);
  if (!a || !a.ok) return null;
  s.days -= a.days; s.money -= a.cost; s.undo = null; s.result = null;
  // Goals count what you did, so 'talk:12' is remembered as 'talk'.
  const kind = 'did_' + id.replace(/:\d+$/, ''); s.counts[kind] = (s.counts[kind] || 0) + 1;
  const r = a.run();
  prune(s);
  if (r.quiet) { settleGoals(s); return { quiet: true }; }
  let out;
  if (r.done) out = { text: r.done.text, deltas: r.done.deltas, tone: r.done.tone };
  else { const f = fx(s, r.e, r.c || {}); out = { text: r.text, deltas: f.deltas, tone: f.tone }; if (a.days > 0) log(s, r.text, f.tone); }
  const goals = settleGoals(s); if (goals.length) out.goals = goals;
  return out;
}

// ---- Prompts
export const defOf = (id) => id.startsWith('sys_') ? SYS[id.slice(4)] : EVENT[id];
const val = (x, s, c) => typeof x === 'function' ? x(s, c) : x;
export function choicesOf(s, def, c) { return typeof def.choices === 'function' ? def.choices(s, c) : def.choices; }
function toneOf(e = {}) {
  if (['sentence', 'recapture', 'split', 'breakup', 'injury', 'voteOut', 'losePartner', 'loseJob', 'arrest', 'addYears'].includes(e.do)) return -10;
  return (e.j || 0) + (e.h || 0) + (e.w || 0) + (e.ch || 0) + (e.rel || 0) / 2 + (e.pop || 0) / 2 + (e.gr || 0) / 2 + (e.perf || 0) / 2 + (e.fame || 0) + (e.m ? (e.m > 0 ? 3 : -2) : 0) - (e.cond ? 4 : 0) + (e.luck ? 5 : 0);
}
// Mini-games: see docs/MINIGAMES.md. The page plays them; the engine only hears a score from 0 to 1.
export const MINI_TYPES = ['timing', 'memory', 'tap', 'reaction'];
function miniOf(s, def, c) {
  const m = def.mini && val(def.mini, s, c); if (!m || !MINI_TYPES.includes(m.type)) return null;
  return { type: m.type, level: clamp(Math.round(m.level || 1), 1, 3) };
}
// A score of .5 leaves the odds alone; a perfect one nearly guarantees it, and a zero leaves a fifth of the chance.
export function miniOdds(p, score) {
  const q = clamp(Number.isFinite(score) ? score : 0, 0, 1);
  return q >= .5 ? p + Math.max(0, .96 - p) * (q - .5) * 2 : p * (.2 + 1.6 * q);
}
export function view(s) {
  const p = s.pending[0]; if (!p) return null;
  const def = defOf(p.id), mini = miniOf(s, def, p.c);
  return {
    id: p.id, title: fill(s, def.title, p.c), text: fill(s, val(def.text, s, p.c), p.c),
    choices: choicesOf(s, def, p.c).map(([label, outs, x = {}]) => {
      const cost = x.cost || 0; let why = '';
      if (x.need) { const n = x.need(s, p.c); if (n !== true) why = n || 'Not available'; }
      if (!why && cost > 0 && cost > s.money) why = `Costs ${money(s, cost)}`;
      let odds = null;
      if (outs.length > 1) { const w = outs.map((o) => Math.max(0, val(o[0], s, p.c))), t = w.reduce((a, b) => a + b, 0) || 1; odds = Math.round(outs.reduce((a, o, i) => a + ((mini && x.mini ? i === 0 : toneOf(o[2]) >= 0) ? w[i] : 0), 0) / t * 100); }
      return { label: fill(s, label, p.c), ok: !why, why, cost, odds, mini: !!(mini && x.mini) };
    }),
    mini,
  };
}
// Decisions that no longer make sense (the career ended, the person is gone) are dropped.
const NEEDS = { bigmatch: 'athlete', bill: 'politician', reelection: 'politician', campaign: 'politician', record: 'musician', label: 'musician', tour: 'musician', role: 'actor', audition: 'actor', sponsor: 'creator' };
export function prune(s) {
  s.pending = s.pending.filter((p) => {
    const k = p.id.startsWith('sys_') ? p.id.slice(4) : '';
    if (NEEDS[k] && (!s.special || s.special.type !== NEEDS[k])) return false;
    if (k === 'retire' && !s.job) return false;
    if (k === 'reelection' && !s.special.office) return false;
    if (s.prison && ['interview', 'fund', 'major', 'leaving', 'move', 'date', 'wanted', 'arrest', 'getaway', 'tryout', 'bootcamp', 'favour', 'offer', 'internship', 'tradepick', 'tradefund', 'placement', 'roadtest'].includes(k)) return false;
    if (p.c.who == null || k === 'funeral') return true;
    const w = person(s, p.c.who);
    if (!w || !w.alive) return false;
    if (['ring', 'wedding', 'prenup'].includes(k)) return w.rel === 'partner';
    if (k === 'divorce') return w.rel === 'spouse';
    if (k === 'dumped') return ['partner', 'spouse'].includes(w.rel);
    return true;
  });
}
export const choose = (s, i) => resolve(s, i, null);
// The same as choose, for a choice marked `mini`: the score moves the odds of that choice.
export const chooseMini = (s, i, score) => resolve(s, i, clamp(Number.isFinite(score) ? score : 0, 0, 1));
function resolve(s, i, score) {
  const p = s.pending[0]; if (!p) return null;
  const def = defOf(p.id), ch = choicesOf(s, def, p.c)[i], shown = view(s), v = shown.choices[i], title = shown.title;
  if (!ch || !v.ok) return null;
  const outs = ch[1];
  let snap = null;
  if (outs.length > 1 && s.luck > 0) { const keep = s.undo; s.undo = null; const r = s.result; s.result = null; snap = JSON.stringify(s); s.undo = keep; s.result = r; }
  s.pending.shift();
  if (v.cost) s.money -= v.cost;
  let ws = outs.map((x) => Math.max(0, val(x[0], s, p.c)));
  if (score !== null && v.mini) {
    // In a mini-game choice the first outcome is the win.
    const good = outs.map((_, n) => n === 0), total = ws.reduce((a, b) => a + b, 0), g = ws.reduce((a, w, n) => a + (good[n] ? w : 0), 0) / (total || 1);
    if (g > 0 && g < 1) { const q = miniOdds(g, score); ws = ws.map((w, n) => w * (good[n] ? q / g : (1 - q) / (1 - g))); }
    s.counts.minis = (s.counts.minis || 0) + 1; if (score >= .8) s.counts.miniWins = (s.counts.miniWins || 0) + 1;
  } else score = null;
  const o = outs.length === 1 ? outs[0] : outs[weighted(s, outs.map((_, n) => n), (n) => ws[n])];
  const text = fill(s, o[1], p.c), e = o[2] || {};
  const f = fx(s, e, p.c);
  if (p.id !== 'sys_exam') log(s, /[.?!]$/.test(title) ? `${title} ${text}` : `${title}: ${text}`, f.tone + (toneOf(e) === -10 ? -10 : 0));
  if (e.do) DO[e.do](s, e.arg, p.c);
  if (e.do2) DO[e.do2](s, e.arg2, p.c);
  prune(s);
  const bad = toneOf(e) < 0;
  s.undo = bad && snap ? { snap, i, score } : null;
  s.result = { title, text, deltas: f.deltas, tone: bad ? -1 : 1 };
  const goals = settleGoals(s); if (goals.length) s.result.goals = goals;
  return s.result;
}
export const canReroll = (s) => !!(s.undo && s.luck > 0);
// Luck: rewind the last bad outcome and roll again. The dice move on, so the result can differ.
export function reroll(s) {
  if (!canReroll(s)) return null;
  const { snap, i, score } = s.undo, old = JSON.parse(snap), nextRng = (s.rng ^ 0x5bd1e995) | 0;
  for (const k of Object.keys(s)) delete s[k];
  Object.assign(s, old); s.luck--; s.rng = nextRng; s.undo = null;
  s.counts.rerolls = (s.counts.rerolls || 0) + 1;
  return resolve(s, i, score ?? null);
}

// ---- Events
function whoFor(s, kind) {
  if (!kind) return undefined;
  const pool = kind === 'parent' ? parents(s) : kind === 'partner' ? [partner(s)].filter((p) => p && p.age >= 18 && s.age >= 18) : kind === 'spouse' ? living(s, 'spouse') : kind === 'kid' ? living(s, 'child').filter((p) => p.age >= 4 && p.age < 13) : kind === 'teen' ? living(s, 'child').filter((p) => p.age >= 13 && p.age < 18) : kind === 'grown' ? living(s, 'child').filter((p) => p.age >= 18) : living(s, kind);
  return pool.length ? pick(s, pool).id : null;
}
export function eligible(s, e) {
  if (s.age < e.min || s.age > e.max || (e.adult && s.age < 18)) return false;
  if (e.once ? s.seen[e.id] != null : s.seen[e.id] != null && s.age - s.seen[e.id] < e.gap) return false;
  if (!!s.prison !== !!e.prison) return false;
  return !e.if || !!e.if(s);
}
function drawEvent(s, auto) {
  s.jobField = s.job ? JOB[s.job.id].field : null;
  const pool = EVENTS.filter((e) => !!e.auto === auto && eligible(s, e));
  for (let n = 0; n < 6 && pool.length; n++) {
    const e = weighted(s, pool, (x) => x.w * (x.if || x.who ? 1.6 : 1));
    pool.splice(pool.indexOf(e), 1);
    const who = whoFor(s, e.who);
    if (who === null) continue;
    s.seen[e.id] = s.age;
    const c = who === undefined ? {} : { who };
    if (!auto) { s.pending.push({ id: e.id, c }); return true; }
    const o = weighted(s, e.auto, (x) => val(x[0], s, c)), f = fx(s, o[2], c);
    log(s, fill(s, o[1], c), f.tone);
    if (o[2] && o[2].do) DO[o[2].do](s, o[2].arg, c);
    return true;
  }
  return false;
}

// ---- One year
export function ageUp(s) {
  if (s.dead || s.pending.length || s.escape) return false;
  s.result = null; s.undo = null;
  s.rings.push(Math.round(s.stats.joy));
  s.age++;
  s.log.push({ age: s.age, lines: [] });
  for (const k of ['asked', 'asked2', 'asked3', 'asked4', 'asked5']) delete s[k];
  if (s.credit > 0) s.credit--;
  if (s.expecting && !s.prison) { s.expecting = false; offerBaby(s); }
  agePeople(s, sys);
  bodyYear(s);
  const jailedAtStart = !!s.prison;
  let gross = 0;
  if (jailedAtStart) prisonYear(s);
  else {
    schoolYear(s, sys);
    gross += jobYear(s, sys);
    gross += specialYear(s, sys);
    if (s.partTime) { const p = PART_TIME.find((x) => x.id === s.partTime); gross += p.pay; s.stats.joy = clamp(s.stats.joy + p.joy); if (s.age >= 24 && s.job) s.partTime = null; }
  }
  if (s.age >= 67 && !s.pension && !s.job && !s.special && !s.prison) { s.pension = 15500; s.retired = true; log(s, `You now get a state pension of ${money(s, s.pension)} a year.`, 1); }
  if (s.age < 18) s.money += Math.round((s.age >= 6 ? 20 + s.age * 6 : 0) * (parents(s).some((p) => p.wealth > 100000) ? 4 : 1));
  if (s.savings || s.age >= 18 || gross) { yearMoney(s, gross); if (settleDebts(s)) { log(s, 'You were declared bankrupt.', -1); sys(s, 'bankrupt', {}); } }
  stepPrices(s); refreshMarkets(s); refreshBoard(s);
  partnerYear(s);
  if (s.flags.fugitive && !s.prison && chance(s, .13)) sys(s, 'wanted', {});
  if (s.age === 18) { for (const p of living(s, 'sweetheart')) { if (p.age >= 18) { p.rel = 'partner'; log(s, `You and ${p.first} are both 18 and still together. Your families have a bet on it.`); } else p.rel = 'friend'; } }
  if (s.age % 10 === 0) { s.luck = Math.min(9, s.luck + 1); log(s, `You turned ${s.age}. A little extra luck came your way.`, 1); }
  conditionsYear(s);
  s.days = maxDays(s);
  if (chance(s, mortality(s.age, s.stats.health, COUNTRY[s.country].life) + s.conditions.reduce((t, c) => t + CONDITION[c.id].mort, 0) * (s.age > 60 ? 1 : .6))) { die(s); return true; }
  if (s.pending.length < 3) { drawEvent(s, false); if (s.age > 5 && chance(s, .34)) drawEvent(s, false); }
  if (chance(s, .55)) drawEvent(s, true);
  prune(s); settleGoals(s); refreshGoals(s);
  if (s.log[s.log.length - 1].lines.length === 0) log(s, pick(s, ['A quiet year. You found a favourite chair.', 'Nothing much happened, pleasantly.', 'You had a year like a warm bath: calm, then slightly wrinkly.', 'You mostly thought about soup.']));
  return true;
}
function bodyYear(s) {
  const a = s.age, st = s.stats, h = s.hidden;
  h.karma = clamp(h.karma + (50 - h.karma) * .035);
  h.fit = clamp(h.fit - (a > 40 ? 2.4 : 1.4));
  if (a < 18) { st.health = clamp(st.health + range(s, -.5, 1.8)); st.wits = clamp(st.wits + range(s, -.4, 1)); st.charm = clamp(st.charm + range(s, -1.4, 1.8)); }
  else {
    // Health drifts towards what is normal for the age, shifted by fitness.
    const norm = 90 - Math.max(0, a - 32) * .52 - Math.max(0, a - 78) * .7 + (h.fit - 40) / 6;
    st.health = clamp(st.health + (norm - st.health) * .13 + range(s, -1.5, 1.2));
    st.charm = clamp(st.charm - (a > 35 ? range(s, 0, 1.1) : range(s, -.4, .6)));
    if (a > 72) st.wits = clamp(st.wits - range(s, 0, .9));
  }
  const home = s.homes.find((x) => !x.let);
  const friends = living(s).filter((p) => p.bond > 60).length;
  const base = 42 + Math.min(10, friends * 2) + (home ? 3 : 0) + (h.karma - 50) / 10 + { frugal: -3, normal: 0, lavish: 5 }[s.lifestyle] + (s.money < 0 ? -10 : 0);
  st.joy = clamp(st.joy + (base - st.joy) * .24 + range(s, -4, 4));
  if (st.joy < 18 && !s.prison && a >= 12) {
    if (!has(s, 'depression') && a >= 13 && chance(s, .5)) { s.conditions.push({ id: 'depression', years: 0 }); log(s, 'You have been low for a long time. A doctor would call it depression, and it can be treated.', -1); }
    if (s.lowAge == null || a - s.lowAge >= 4) { s.lowAge = a; sys(s, 'lowjoy', {}); }
  }
}
function conditionsYear(s) {
  for (const c of s.conditions.slice()) {
    const d = CONDITION[c.id]; c.years++;
    s.stats.health = clamp(s.stats.health + d.dh * .6); s.stats.joy = clamp(s.stats.joy + d.dj * .5);
    if (d.id === 'gamble' && s.money > 500) { const m = Math.round(Math.min(s.money * .12, 40000)); s.money -= m; log(s, `The gambling took ${money(s, m)} this year. Help is available under Health.`, -1); }
    if (chance(s, d.fade)) { s.conditions.splice(s.conditions.indexOf(c), 1); log(s, `You recovered from ${d.name}.`, 1); }
  }
  for (const d of CONDITIONS) {
    if (!d.p || s.age < d.min || s.age > d.max || has(s, d.id)) continue;
    const risk = d.p * (d.kind === 'serious' ? 1 + Math.max(0, s.age - 60) * .035 : 1) * (1 + (60 - s.stats.health) / 110) * (has(s, 'smoke') && ['cancer', 'heart'].includes(d.id) ? 2.5 : 1);
    if (chance(s, risk)) { s.conditions.push({ id: d.id, years: 0 }); log(s, `You now have ${d.name}.${d.kind === 'serious' ? ' See a doctor soon.' : ''}`, -1); }
  }
}
function partnerYear(s) {
  const p = partner(s); if (!p || s.pending.some((x) => x.c.who === p.id)) return;
  if (p.bond < 22 && chance(s, .45)) {
    if (p.rel === 'sweetheart') { p.rel = 'ex'; log(s, `${p.first} broke up with you by passing a note.`, -1); s.stats.joy = clamp(s.stats.joy - 6); } else sys(s, 'dumped', { who: p.id });
  }
}

export function die(s, cause) {
  const worst = s.conditions.filter((c) => CONDITION[c.id].mort >= .008).sort((a, b) => CONDITION[b.id].mort - CONDITION[a.id].mort)[0];
  cause = cause || (worst && chance(s, .75) ? CONDITION[worst.id].name.replace('the effects of ', '') : causeFor(s, s.age));
  s.pending = []; s.escape = null; s.undo = null; s.expecting = false;
  const worth = netWorth(s);
  s.dead = { age: s.age, cause, worth, epitaph: '', obit: [] };
  s.dead.epitaph = epitaphFor(s).id;
  s.dead.obit = obituary(s);
  log(s, `You died at the age of ${s.age}. Cause: ${cause}.`);
}
export const heirs = (s) => living(s, 'child');

// ---- Next generation
export function continueAs(s, childId) {
  const kid = person(s, childId);
  if (!s.dead || !kid || kid.rel !== 'child' || !kid.alive) return null;
  const n = blank(s.rng);
  Object.assign(n, { gen: s.gen + 1, first: kid.first, last: kid.last, gender: kid.gender, age: kid.age, country: s.country, city: s.city, birthplace: s.city, countries: [s.country], challenge: null });
  n.prices = { ...s.prices }; for (const k of STOCKS) n.stocks[k.id] = 0;
  n.stats = { joy: int(n, 50, 75), health: clamp(Math.round(kid.health)), wits: clamp(Math.round(kid.wits)), charm: clamp(Math.round(kid.charm)) };
  n.hidden = { karma: 50, grit: int(n, 30, 80), fit: int(n, 35, 70) };
  n.skills = { acting: Math.round(s.skills.acting * .25), music: Math.round(s.skills.music * .25), sport: Math.round(s.skills.sport * .25) };
  n.lineage = s.lineage.concat([{ name: `${s.first} ${s.last}`, gen: s.gen, age: s.age, cause: s.dead.cause, epitaph: s.dead.epitaph, worth: s.dead.worth, job: s.dead.obit[1] || '', kids: s.people.filter((p) => p.rel === 'child').map((p) => p.first) }]).slice(-40);
  n.nextId = s.nextId;
  const copy = (p, rel, o = {}) => { const q = { ...p, rel, acts: 0, years: 0, of: null, ...o }; n.people.push(q); return q; };
  const other = kid.other != null ? person(s, kid.other) : partner(s);
  if (other && other.alive && other.age >= 18 && ['spouse', 'partner', 'ex'].includes(other.rel)) copy(other, other.age - kid.age < 16 ? 'guardian' : other.gender === 'f' ? 'mother' : other.gender === 'm' ? 'father' : 'parent', { bond: int(n, 50, 85) });
  for (const p of living(s, 'child')) if (p.id !== kid.id) copy(p, 'sibling', { bond: s.will === kid.id ? 25 : int(n, 40, 75) });
  if (kid.with != null) { const w = person(s, kid.with); if (w && w.alive && kid.age >= 18 && w.age >= 18) copy(w, 'spouse', { bond: int(n, 55, 85) }); }
  for (const p of s.people) if (p.alive && p.rel === 'grandchild' && p.of === kid.id) copy(p, 'child', { bond: int(n, 60, 85), other: kid.with });
  for (const p of living(s, 'mother', 'father', 'parent')) if (kid.age < 50) copy(p, 'grandparent');
  const spouse = n.people.find((p) => p.rel === 'spouse');
  n.likes = spouse ? spouse.gender : pick(n, ['m', 'f', 'all']);
  // Estate: the debts are paid first, a spouse takes half, tax takes a slice, children share the rest.
  let pot = Math.max(0, s.dead.worth);
  const mate = living(s, 'spouse')[0]; if (mate) { const half = pot / 2; pot -= half; const m2 = n.people.find((p) => p.id === mate.id); if (m2) m2.wealth += Math.round(half); }
  const tax = Math.round(Math.max(0, pot - 300000) * .3), kids = living(s, 'child').length;
  const share = Math.round((pot - tax) * (s.will === kid.id ? 1 : s.will != null && person(s, s.will) && person(s, s.will).alive ? 0 : 1 / kids));
  n.money = share; if (share) n.counts.inherited = share;
  if (kid.age >= 18) {
    n.edu = ['hs']; n.hsGrades = clamp(Math.round(kid.wits)); n.licences.car = chance(n, .7);
    if (['uni', 'med', 'law', 'mba', 'phd'].includes(kid.edu)) { n.edu.push('uni'); n.uniGrades = clamp(Math.round(kid.wits + 10)); if (kid.edu !== 'uni') n.edu.push(kid.edu); }
    if (kid.job && kid.age < 67) { hire(n, kid.job, salary({ ...kid }), kid.rank); n.workYears = Math.max(0, kid.age - 22); if (n.edu.includes('uni')) { n.majors.push(majorFor(n, kid.job)); } } else if (n.edu.includes('uni')) n.majors.push('history');
    if (kid.age >= 67) { n.retired = true; n.pension = 16000; n.workYears = 35; }
  }
  if (n.age >= 5 && n.age < 18) { n.age--; schoolSeed(n); n.age++; }
  for (let i = 0; i < n.age; i++) n.rings.push(int(n, 45, 80));
  ensureGuardian(n); finishStart(n);
  log(n, `${s.first} ${s.last} is gone. The story continues with you, ${n.first}, age ${n.age}.`);
  if (share) log(n, `You inherited ${money(n, share)}.${tax ? ` The estate paid ${money(n, tax)} in tax.` : ''}`, 1);
  return n;
}
function schoolSeed(n) {
  const a = n.age + 1, stage = a < 11 ? 'primary' : a < 14 ? 'middle' : 'high';
  n.school = { stage, year: 1, grades: clamp(Math.round(n.stats.wits * .8 + 12)), pop: int(n, 25, 70), club: null, major: null, prog: null, funding: null, studied: 0, warn: 0 };
}
const MAJOR_FOR = { nurse: 'biology', therapist: 'psychology', pharmacist: 'chemistry', lab: 'biology', marine: 'biology', engineer: 'engineering', developer: 'computing', gamedev: 'computing', designer: 'art', journalist: 'literature', museum: 'history', accountant: 'economics', banker: 'economics', actuary: 'maths', diplomat: 'politics' };
const majorFor = (n, job) => MAJOR_FOR[job] || (JOB[job].req.m || ['history'])[0];
export { goalProgress } from './ending.js';
export { netWorth, jobTitle, money, partner, living, person };
