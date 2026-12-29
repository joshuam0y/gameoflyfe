// Saves: versioned, validated and never trusted. An imported file is rebuilt field by field
// from a known-good shape; unknown fields are dropped and every id must exist in the data.
import { COUNTRY } from '../data/countries.js';
import { CLUBS, GRAD, JOB, MAJORS, PART_TIME } from '../data/jobs.js';
import { CREDS, WAY_NAME } from '../data/routes.js';
import { CONDITION } from '../data/conditions.js';
import { STOCKS } from '../data/assets.js';
import { CAR, HOME, LIFESTYLE, PET } from './finance.js';
import { INDUSTRIES } from './special.js';
import { ACHIEVEMENTS, DARE, EPITAPH } from './ending.js';
import { GOAL, refreshGoals } from './goals.js';
import { actions, ageUp, defOf, newLife, VERSION, view } from './game.js';

// Lookups below use ids from untrusted files, so the tables must not inherit names like "constructor".
for (const table of [COUNTRY, CLUBS, GRAD, JOB, MAJORS, CONDITION, CAR, HOME, LIFESTYLE, PET, INDUSTRIES, DARE, EPITAPH, CREDS, GOAL]) Object.setPrototypeOf(table, null);

export const APP = 'gameoflyfe';
const BAD_KEYS = new Set(['__proto__', 'constructor', 'prototype']);
class SaveError extends Error {}
const fail = (m) => { throw new SaveError(m); };

// Copies plain data only: no odd keys, finite numbers, short strings, limited size and depth.
function plain(v, depth = 0) {
  if (v === null || typeof v === 'boolean') return v;
  if (typeof v === 'number') return Number.isFinite(v) ? Math.max(-1e15, Math.min(1e15, v)) : 0;
  if (typeof v === 'string') return v.slice(0, 600);
  if (depth > 7 || typeof v !== 'object') return null;
  if (Array.isArray(v)) return v.slice(0, 1500).map((x) => plain(x, depth + 1));
  const out = {};
  for (const k of Object.keys(v).slice(0, 600)) if (!BAD_KEYS.has(k)) out[k] = plain(v[k], depth + 1);
  return out;
}
const isObj = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
const num = (v, a, b, d = a) => typeof v === 'number' ? Math.max(a, Math.min(b, v)) : d;
const cleanName = (v) => { const t = typeof v === 'string' ? v.replace(/[\u0000-\u001f<>]/g, '').trim().slice(0, 24) : ''; return t; };
const RELS = ['mother', 'father', 'parent', 'guardian', 'sibling', 'grandparent', 'friend', 'sweetheart', 'partner', 'spouse', 'ex', 'child', 'grandchild', 'inlaw', 'pet'];

export function sanitizeLife(raw) {
  if (!isObj(raw)) fail('This is not a saved life.');
  if (raw.v !== VERSION) fail(`This save was made by a different version (${String(raw.v).slice(0, 8)}).`);
  const r = plain(raw), s = newLife({ seed: 1 });
  // Same type as the fresh life, or the fresh life's value stays.
  const nullable = ['school', 'job', 'special', 'partTime', 'prison', 'escape', 'will', 'dead', 'challenge', 'hsGrades', 'uniGrades', 'result', 'undo', 'course'];
  for (const k of Object.keys(s)) {
    if (k in r && !nullable.includes(k) && typeof r[k] === typeof s[k] && Array.isArray(r[k]) === Array.isArray(s[k]) && r[k] !== null) s[k] = r[k];
  }
  for (const k of ['asked', 'asked2', 'asked3', 'asked4', 'asked5', 'ran', 'tried', 'cut', 'gave', 'lotto', 'lottoAge', 'lowAge', 'wasPopular']) if (typeof r[k] === 'number') s[k] = r[k];
  if (typeof r.did === 'string') s.did = r.did;
  s.v = VERSION; s.rng = Math.trunc(num(s.rng, -2147483648, 2147483647, 1)) | 0;
  s.age = Math.trunc(num(s.age, 0, 122)); s.gen = Math.trunc(num(s.gen, 1, 999)); s.days = Math.trunc(num(s.days, 0, 9)); s.luck = Math.trunc(num(s.luck, 0, 9)); s.fame = num(s.fame, 0, 100);
  s.first = cleanName(r.first) || fail('The save has no name.'); s.last = cleanName(r.last) || 'Nobody';
  if (!COUNTRY[s.country] || !Object.hasOwn(COUNTRY, s.country)) fail('Unknown country.');
  s.city = COUNTRY[s.country].cities.includes(s.city) ? s.city : COUNTRY[s.country].cities[0];
  if (!['m', 'f', 'n'].includes(s.gender)) s.gender = 'n';
  if (!['m', 'f', 'all'].includes(s.likes)) s.likes = 'all';
  for (const [g, keys] of [['stats', ['joy', 'health', 'wits', 'charm']], ['hidden', ['karma', 'grit', 'fit']], ['skills', ['acting', 'music', 'sport']]]) { const o = {}; for (const k of keys) o[k] = num(s[g][k], 0, 100, 50); s[g] = o; }
  for (const o of [s.counts, s.seen]) for (const k of Object.keys(o)) if (typeof o[k] !== 'number') delete o[k];
  s.flags = Object.fromEntries(Object.entries(s.flags).map(([k, v]) => [k, !!v]));
  s.licences = { car: !!s.licences.car, boat: !!s.licences.boat, pilot: !!s.licences.pilot };
  for (const k of STOCKS) { s.stocks[k.id] = num(s.stocks[k.id], 0, 1e12); s.prices[k.id] = num(s.prices[k.id], .01, 1e5, 50); s.moves[k.id] = num(s.moves[k.id], -1, 100, 0); }
  if (!LIFESTYLE[s.lifestyle]) s.lifestyle = 'normal';
  s.edu = s.edu.filter((e) => ['hs', 'uni', 'med', 'law', 'mba', 'phd'].includes(e)); s.majors = s.majors.filter((m) => MAJORS[m]);
  s.hsGrades = typeof r.hsGrades === 'number' ? num(r.hsGrades, 0, 100) : null; s.uniGrades = typeof r.uniGrades === 'number' ? num(r.uniGrades, 0, 100) : null;
  s.countries = s.countries.filter((c) => COUNTRY[c]); s.fields = s.fields.filter((f) => typeof f === 'string');
  s.people = s.people.filter((p) => isObj(p) && Number.isInteger(p.id) && RELS.includes(p.rel) && cleanName(p.first) && (p.rel !== 'pet' || PET[p.species])).slice(0, 400).map((p) => ({
    id: p.id, rel: p.rel, gender: ['m', 'f', 'n'].includes(p.gender) ? p.gender : 'n', age: Math.trunc(num(p.age, 0, 130)), alive: p.alive === true, first: cleanName(p.first), last: cleanName(p.last), bond: num(p.bond, 0, 100, 50), health: num(p.health, 0, 100, 50), wits: num(p.wits, 0, 100, 50), charm: num(p.charm, 0, 100, 50),
    edu: ['none', 'hs', 'uni', 'med', 'law', 'mba', 'phd'].includes(p.edu) ? p.edu : 'hs', job: JOB[p.job] ? p.job : null, rank: JOB[p.job] ? Math.trunc(num(p.rank, 0, JOB[p.job].ranks.length - 1)) : 0, wealth: num(p.wealth, -1e12, 1e12, 0),
    of: Number.isInteger(p.of) ? p.of : null, with: Number.isInteger(p.with) ? p.with : null, other: Number.isInteger(p.other) ? p.other : null, acts: num(p.acts, 0, 99), years: num(p.years, 0, 130), adopted: !!p.adopted, ...(p.rel === 'pet' ? { species: p.species, span: num(p.span, 1, 100, 12) } : {}), ...(p.alive !== true ? { diedAt: num(p.diedAt, 0, 122), cause: String(p.cause || '') } : {}),
  }));
  // Romance under 18 is a sweetheart of the same age, and adults only pair with adults.
  s.people = s.people.filter((p) => !(['partner', 'spouse'].includes(p.rel) && p.alive && (p.age < 18 || s.age < 18)) && !(p.rel === 'sweetheart' && p.alive && (p.age !== s.age || s.age < 13 || s.age > 17)));
  s.nextId = Math.max(1, ...s.people.map((p) => p.id + 1));
  s.will = Number.isInteger(r.will) ? r.will : null;
  s.school = isObj(r.school) && ['primary', 'middle', 'high', 'uni', 'grad', 'trade'].includes(r.school.stage) && (r.school.stage !== 'trade' || isKind(r.school.trade, 'trade')) && (r.school.stage !== 'grad' || GRAD[r.school.prog]) && (r.school.stage !== 'uni' || MAJORS[r.school.major])
    ? { stage: r.school.stage, year: num(r.school.year, 1, 12), grades: num(r.school.grades, 0, 100, 50), pop: num(r.school.pop, 0, 100, 50), club: CLUBS[r.school.club] ? r.school.club : null, major: MAJORS[r.school.major] ? r.school.major : null, prog: GRAD[r.school.prog] ? r.school.prog : null, funding: typeof r.school.funding === 'string' ? r.school.funding : null, studied: num(r.school.studied, 0, 3), warn: r.school.warn ? 1 : 0, ...(r.school.stage === 'trade' ? { trade: r.school.trade } : {}) } : null;
  s.job = isObj(r.job) && JOB[r.job.id] ? { id: r.job.id, rank: Math.trunc(num(r.job.rank, 0, JOB[r.job.id].ranks.length - 1)), pay: num(r.job.pay, 0, 1e9), perf: num(r.job.perf, 0, 100, 50), years: num(r.job.years, 0, 120), boss: num(r.job.boss, 0, 100, 50), effort: num(r.job.effort, -1, 2, 0), inRank: num(r.job.inRank, 0, 120),
    via: typeof r.job.via === 'string' && Object.hasOwn(WAY_NAME, r.job.via) || VIA.includes(r.job.via) ? r.job.via : 'board', title: typeof r.job.title === 'string' ? cleanLine(r.job.title) || null : null, train: Math.trunc(num(r.job.train, 0, 6)), goal: num(r.job.goal, 0, 1e8) } : null;
  // Added in the careers update. Saves from before it have none of these, and simply start with empty ones.
  s.creds = Array.isArray(r.creds) ? [...new Set(r.creds.filter((c) => typeof c === 'string' && CREDS[c]))] : [];
  s.course = isObj(r.course) && isKind(r.course.id, 'online') ? { id: r.course.id, left: Math.trunc(num(r.course.left, 1, 4)) } : null;
  s.ways = (Array.isArray(r.ways) ? r.ways : []).filter((w) => isObj(w) && Object.hasOwn(WAY_NAME, String(w.kind)) && JOB[w.job]).slice(0, 14).map((w) => ({
    kind: w.kind, job: w.job, pay: num(w.pay, 1000, 1e8), ...(typeof w.goal === 'number' ? { goal: num(w.goal, 0, 1e8), years: Math.trunc(num(w.years, 1, 6)) } : {}), ...(typeof w.title === 'string' ? { title: cleanLine(w.title) } : {}),
    ...(['music', 'acting', 'sport'].includes(w.skill) ? { skill: w.skill } : {}), ...(Number.isInteger(w.who) ? { who: w.who } : {}), ...(w.done ? { done: true } : {}) })).filter((w) => (w.kind !== 'talent' || w.skill) && (w.kind !== 'kin' || w.who != null));
  s.partTime = PART_TIME.some((p) => p.id === r.partTime) ? r.partTime : null;
  s.special = isObj(r.special) && ['actor', 'musician', 'athlete', 'creator', 'politician', 'business'].includes(r.special.type) && (r.special.type !== 'business' || INDUSTRIES[r.special.ind]) ? r.special : null;
  s.prison = isObj(r.prison) && typeof r.prison.years === 'number' ? { charge: String(r.prison.charge || 'theft'), years: num(r.prison.years, 1, 99), served: num(r.prison.served, 0, 99), conduct: num(r.prison.conduct, 0, 100, 50), sec: Math.trunc(num(r.prison.sec, 1, 3)), appealed: num(r.prison.appealed, -9, 99), asked: num(r.prison.asked, -9, 99), studied: num(r.prison.studied, 0, 9) } : null;
  s.escape = s.prison && isObj(r.escape) ? { goal: num(r.escape.goal, 10, 60, 24), limit: num(r.escape.limit, 1, 6, 4), at: num(r.escape.at, 0, 60), noise: num(r.escape.noise, 0, 3), hides: num(r.escape.hides, 0, 2), dice: Array.isArray(r.escape.dice) ? r.escape.dice.filter((d) => d >= 1 && d <= 6).slice(0, 5) : [], note: String(r.escape.note || '') } : null;
  s.conditions = s.conditions.filter((c) => isObj(c) && CONDITION[c.id]).map((c) => ({ id: c.id, years: num(c.years, 0, 120), ...(typeof c.tried === 'number' ? { tried: c.tried } : {}) }));
  s.record = s.record.filter(isObj).map((c) => ({ charge: String(c.charge || ''), age: num(c.age, 0, 122), years: num(c.years, 0, 99) }));
  s.homes = s.homes.filter((h) => isObj(h) && HOME[h.type]).slice(0, 5).map((h) => ({ type: h.type, quirk: String(h.quirk || ''), value: num(h.value, 0, 1e12), owed: num(h.owed, 0, 1e12), pay: num(h.pay, 0, 1e12), cond: num(h.cond, 0, 100, 50), let: !!h.let }));
  s.cars = s.cars.filter((c) => isObj(c) && CAR[c.type]).slice(0, 6).map((c) => ({ type: c.type, value: num(c.value, 0, 1e12), cond: num(c.cond, 0, 100, 50) }));
  s.homeMarket = s.homeMarket.filter((h) => isObj(h) && HOME[h.type]).map((h) => ({ type: h.type, quirk: String(h.quirk || ''), price: num(h.price, 1000, 1e10), cond: num(h.cond, 0, 100, 50) }));
  s.carMarket = s.carMarket.filter((h) => isObj(h) && CAR[h.type]).map((h) => ({ type: h.type, price: num(h.price, 100, 1e9), cond: num(h.cond, 0, 100, 50) }));
  s.board = s.board.filter((b) => isObj(b) && JOB[b.id]).map((b) => ({ id: b.id, pay: num(b.pay, 1000, 1e8), done: !!b.done }));
  s.loans = s.loans.filter(isObj).slice(0, 6).map((l) => ({ type: l.type === 'student' ? 'student' : 'bank', left: num(l.left, 0, 1e12), rate: num(l.rate, 0, .3), pay: num(l.pay, 0, 1e12) }));
  s.log = s.log.filter((y) => isObj(y) && Array.isArray(y.lines)).slice(-130).map((y) => ({ age: num(y.age, 0, 122), lines: y.lines.filter((l) => isObj(l) && typeof l.t === 'string').slice(0, 80).map((l) => ({ t: l.t, k: Math.sign(num(l.k, -1, 1, 0)) })) }));
  if (!s.log.length) s.log = [{ age: s.age, lines: [] }];
  s.rings = s.rings.filter((x) => typeof x === 'number').slice(0, 125).map((x) => num(x, 0, 100));
  s.bill = s.bill.filter((b) => isObj(b) && typeof b.label === 'string' && typeof b.amount === 'number');
  s.lineage = s.lineage.filter(isObj).slice(-40).map((l) => ({ name: cleanLine(l.name), gen: num(l.gen, 1, 999), age: num(l.age, 0, 122), cause: cleanLine(l.cause), epitaph: EPITAPH[l.epitaph] ? l.epitaph : 'steady', worth: num(l.worth, -1e15, 1e15, 0), job: String(l.job || ''), kids: Array.isArray(l.kids) ? l.kids.filter((k) => typeof k === 'string').slice(0, 20) : [] }));
  s.challenge = DARE[r.challenge] ? r.challenge : null;
  s.dead = isObj(r.dead) ? { age: num(r.dead.age, 0, 122), cause: String(r.dead.cause || ''), worth: num(r.dead.worth, -1e15, 1e15, 0), epitaph: EPITAPH[r.dead.epitaph] ? r.dead.epitaph : 'steady', obit: Array.isArray(r.dead.obit) ? r.dead.obit.filter((x) => typeof x === 'string').slice(0, 12) : [] } : null;
  s.pending = (Array.isArray(r.pending) ? r.pending : []).filter((p) => isObj(p) && typeof p.id === 'string' && isObj(p.c)).slice(0, 12).filter((p) => { try { return !!defOf(p.id) && !((defOf(p.id).adult || p.id === 'sys_date') && s.age < 18); } catch { return false; } });
  s.pending = s.pending.filter((p) => { try { const v = view({ ...s, pending: [p] }); return v.choices.length > 0 && typeof v.text === 'string'; } catch { return false; } });
  const g = isObj(r.goals) ? r.goals : {};
  s.goals = { active: (Array.isArray(g.active) ? g.active : []).filter((a) => isObj(a) && typeof a.id === 'string' && GOAL[a.id]).slice(0, 3).map((a) => ({ id: a.id, at: num(a.at, 0, 122), b: Object.fromEntries(GOAL[a.id].watch.map((k) => [k, num(isObj(a.b) ? a.b[k] : 0, 0, 1e9, 0)])), ...(typeof a.won === 'number' ? { won: num(a.won, 0, 122) } : {}) })),
    done: Object.fromEntries(Object.entries(isObj(g.done) ? g.done : {}).filter(([k, v]) => GOAL[k] && typeof v === 'number')) };
  if (!s.goals.active.length && !s.dead) refreshGoals(s);
  s.result = null; s.undo = null; s.jobField = s.job ? JOB[s.job.id].field : null;
  // Last check: the engine must be able to continue from here.
  try {
    actions(s); const t = JSON.parse(JSON.stringify(s)); t.pending = []; t.escape = null; if (!t.dead) for (let i = 0; i < 2 && !t.dead; i++) { ageUp(t); t.pending = []; }
    const flat = JSON.stringify([t.stats, t.money, t.special]); if (/null/.test(JSON.stringify([t.stats, t.money])) || !flat) throw new Error('numbers');
  } catch { fail('This save is damaged.'); }
  return s;
}
const VIA = ['trade', 'online', 'inside', 'intern'];
const isKind = (id, kind) => typeof id === 'string' && !!CREDS[id] && CREDS[id].kind === kind;
const cleanLine = (v) => String(v || '').replace(/[\u0000-\u001f<>]/g, '').slice(0, 60);

export const blankProfile = () => ({ v: 1, achievements: {}, epitaphs: {}, dares: {}, lives: 0, best: 0, settings: { theme: 'auto', text: 'normal', motion: true, odds: true } });
export function sanitizeProfile(raw) {
  const p = blankProfile(); if (!isObj(raw)) return p;
  for (const [k, ok] of [['achievements', (id) => ACHIEVEMENTS.some((a) => a.id === id)], ['epitaphs', (id) => Object.hasOwn(EPITAPH, id)], ['dares', (id) => Object.hasOwn(DARE, id)]]) if (isObj(raw[k])) for (const id of Object.keys(raw[k])) if (ok(id)) p[k][id] = num(raw[k][id], 1, 1e6, 1);
  p.lives = Math.trunc(num(raw.lives, 0, 1e6)); p.best = Math.trunc(num(raw.best, 0, 122));
  const t = isObj(raw.settings) ? raw.settings : {};
  if (['auto', 'light', 'dark'].includes(t.theme)) p.settings.theme = t.theme;
  if (['normal', 'large'].includes(t.text)) p.settings.text = t.text;
  for (const k of ['motion', 'odds']) if (typeof t[k] === 'boolean') p.settings[k] = t[k];
  return p;
}
export const packLife = (s) => ({ ...s, undo: null, result: null });
export const exportText = (s, profile) => JSON.stringify({ app: APP, v: VERSION, life: s ? packLife(s) : null, profile });
export function importText(text) {
  if (typeof text !== 'string' || text.length > 6e6) return { error: 'That file is too large.' };
  let raw; try { raw = JSON.parse(text); } catch { return { error: 'That file is not valid JSON.' }; }
  if (!isObj(raw) || raw.app !== APP) return { error: 'That file is not a Game of Lyfe save.' };
  try { return { life: raw.life ? sanitizeLife(raw.life) : null, profile: sanitizeProfile(raw.profile) }; } catch (e) { return { error: e instanceof SaveError ? e.message : 'This save is damaged.' }; }
}

// Slots in localStorage (or anything with the same three methods).
export const SLOTS = 5;
export function makeStore(storage) {
  const key = (k) => `${APP}:${k}`;
  const read = (k) => { try { return JSON.parse(storage.getItem(key(k))); } catch { return null; } };
  const write = (k, v) => { try { storage.setItem(key(k), JSON.stringify(v)); return true; } catch { return false; } };
  return {
    loadLife(i) { const raw = read('slot' + i); if (!raw) return null; try { return sanitizeLife(raw); } catch { return null; } },
    saveLife: (i, s) => write('slot' + i, packLife(s)),
    clear(i) { try { storage.removeItem(key('slot' + i)); } catch { /* storage unavailable */ } },
    profile: () => sanitizeProfile(read('profile')),
    saveProfile: (p) => write('profile', p),
    current: () => { const n = read('current'); return Number.isInteger(n) && n >= 0 && n < SLOTS ? n : null; },
    setCurrent: (i) => write('current', i),
  };
}
