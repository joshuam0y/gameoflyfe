// The careers, events, goals and mini-games update.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as G from '../js/engine/game.js';
import { EVENTS } from '../js/data/events/index.js';
import { JOB, JOBS } from '../js/data/jobs.js';
import { APPRENTICE, BOTTOM, CREDS, TALENT } from '../js/data/routes.js';
import { ACHIEVEMENTS, DARES } from '../js/engine/ending.js';
import { GOALS, refreshGoals, settleGoals } from '../js/engine/goals.js';
import { SYS, sys } from '../js/engine/prompts.js';
import { hire, missing, refreshWays, terms } from '../js/engine/jobs.js';
import { makePerson } from '../js/engine/people.js';
import { startSpecial } from '../js/engine/special.js';
import { jail } from '../js/engine/crime.js';
import { blankProfile, exportText, importText } from '../js/engine/save.js';
import { check, goals } from './bot.js';

const settle = (s) => { while (s.pending.length) { const v = G.view(s); G.choose(s, v.choices.findIndex((c) => c.ok && !c.mini)); } };
const growTo = (age, seed = 4) => { for (let k = seed; ; k++) { const s = G.newLife({ seed: k }); while (s.age < age && !s.dead) { settle(s); if (!s.dead) G.ageUp(s); } settle(s); if (!s.dead) return s; } };
const clone = (x) => JSON.parse(JSON.stringify(x));
const adult = growTo(30, 6); Object.assign(adult, { money: 5e6, school: null, special: null, job: null, prison: null }); adult.flags = {}; adult.record = [];

test('there is a lot of it', () => {
  assert.ok(JOBS.length >= 130, 'jobs ' + JOBS.length); assert.ok(EVENTS.length >= 357, 'events ' + EVENTS.length);
  assert.ok(DARES.length >= 25); assert.ok(ACHIEVEMENTS.length >= 70); assert.ok(GOALS.length >= 40);
  for (const e of EVENTS) assert.ok(!/[\u2014\u2013]/.test(JSON.stringify([e.title, e.text])), e.id);
  for (const id of [...APPRENTICE, ...BOTTOM.map((b) => b.job), ...TALENT.map((t) => t.job), ...Object.values(CREDS).flatMap((c) => c.jobs)]) assert.ok(JOB[id], id);
  for (const j of JOBS) { assert.ok(j.ranks.length >= 3 && j.ranks.every(Boolean), j.id); assert.ok(j.pay >= 20000 && j.pay <= 150000 && j.stress >= 1 && j.stress <= 5, j.id); }
});

// Builds a life in which this event could happen, then tries every choice, with and without a mini-game.
function stageFor(e) {
  const s = clone(adult); s.age = Math.max(e.min, Math.min(e.max, 30));
  s.age = Math.max(s.age, { kid: 28, teen: 36, grown: 46, grandchild: 60 }[e.who] || 0);
  s.people = [makePerson(s, { rel: 'father', gender: 'm', age: Math.min(115, s.age + 27), bond: 60 })]; if (s.age > 85) s.people = [];
  s.pending = []; s.special = null; s.job = null; s.goals = { active: [], done: {} };
  if (s.age < 18) s.school = { stage: s.age < 11 ? 'primary' : s.age < 14 ? 'middle' : 'high', year: 1, grades: 60, pop: 50, club: null, major: null, prog: null, funding: null, studied: 0, warn: 0 };
  else if (e.if && !e.prison && /school/.test(String(e.if)) || ['viva', 'lecturewrong', 'studentkitchen'].includes(e.id)) s.school = { stage: 'uni', year: 2, grades: 60, pop: 50, club: null, major: 'history', prog: null, funding: null, studied: 0, warn: 0 };
  if (e.prison) jail(s, 'burglary', 5);
  let who;
  if (e.who) { const rel = { kid: 'child', teen: 'child', grown: 'child', parent: 'mother' }[e.who] || e.who; const age = { kid: 7, teen: 15, grown: 24, parent: s.age + 25, grandparent: s.age + 50, sweetheart: s.age, grandchild: 6, pet: 3 }[e.who] ?? Math.max(18, s.age); const p = makePerson(s, { rel, age, bond: 60, ...(e.who === 'pet' ? { species: 'dog', first: 'Moss' } : {}) }); if (e.who === 'pet') p.span = 13; who = p.id; }
  return { s, c: who === undefined ? {} : { who } };
}
test('every event can be shown, and every choice in it resolves', () => {
  for (const e of EVENTS) {
    if (e.auto) continue;
    for (let i = 0; i < e.choices.length; i++) for (const score of [null, 0, 1]) for (let roll = 0; roll < 3; roll++) {
      const { s, c } = stageFor(e); s.rng = roll * 7919 + i; if (/goodbye|perf/.test(JSON.stringify(e.choices)) && s.age >= 18 && !s.prison) hire(s, 'cook', 30000);
      s.pending = [{ id: e.id, c }]; const v = G.view(s);
      assert.ok(!/undefined|NaN|\{|null/.test(v.title + v.text + v.choices.map((x) => x.label).join()), e.id + ': ' + v.text);
      if (!v.choices[i].ok) continue;
      const r = score === null ? G.choose(s, i) : G.chooseMini(s, i, score);
      assert.ok(r && r.text && !/undefined|NaN|\{/.test(r.text), e.id); check(s);
      while (s.pending.length) { const w = G.view(s); assert.ok(!/undefined|NaN|null/.test(w.text), w.id); G.choose(s, w.choices.findIndex((x) => x.ok)); }
    }
  }
});

test('mini-games: shape, skipping, odds and seeds', () => {
  const withMini = EVENTS.filter((e) => e.mini), sysMini = Object.entries(SYS).filter(([, d]) => d.mini);
  assert.ok(withMini.length + sysMini.length >= 12);
  assert.deepEqual([...new Set(withMini.map((e) => e.mini.type))].sort(), [...G.MINI_TYPES].sort());
  for (const e of withMini) {
    const { s, c } = stageFor(e); s.pending = [{ id: e.id, c }]; const v = G.view(s);
    assert.deepEqual(v.mini, e.mini, e.id); assert.ok(v.choices.some((x) => x.mini), e.id); assert.ok(v.choices.some((x) => !x.mini && x.ok && !x.cost), e.id + ' cannot be skipped');
    for (const x of v.choices.filter((y) => y.mini)) assert.ok(x.odds > 0 && x.odds < 100, `${e.id}: a score must be able to change something`);
  }
  assert.equal(G.miniOdds(.4, .5), .4); assert.ok(G.miniOdds(.4, 1) > .9); assert.ok(G.miniOdds(.4, 0) < .1); assert.ok(G.miniOdds(.99, 1) <= .99 + 1e-9);
  const rate = (score) => { let won = 0; for (let i = 0; i < 400; i++) { const s = clone(adult); s.rng = i * 991; s.pending = [{ id: 'spider', c: {} }]; const r = score === null ? G.choose(s, 0) : G.chooseMini(s, 0, score); if (r.tone > 0) won++; } return won / 400; };
  assert.ok(rate(1) > .88, 'perfect ' + rate(1)); assert.ok(rate(0) < .25, 'zero ' + rate(0)); assert.ok(Math.abs(rate(.5) - .6) < .1); assert.ok(Math.abs(rate(null) - .6) < .1);
  // Same life, same score, same result. A nonsense score counts as zero and never throws.
  const once = (score) => { const s = clone(adult); s.rng = 77; s.pending = [{ id: 'quiznight', c: {} }]; G.chooseMini(s, 0, score); return JSON.stringify(s); };
  assert.equal(once(.7), once(.7)); assert.equal(once(NaN), once(0)); assert.equal(once('x'), once(0)); assert.equal(once(50), once(1));
  // On a choice without a mini-game it is just choose.
  const a = clone(adult), b = clone(adult); a.pending = [{ id: 'spider', c: {} }]; b.pending = [{ id: 'spider', c: {} }]; G.choose(a, 1); G.chooseMini(b, 1, .9); assert.equal(JSON.stringify(a), JSON.stringify(b));
});
test('a lost mini-game can still be rerolled with luck, keeping its score', () => {
  let tried = 0;
  for (let i = 0; i < 60 && tried < 5; i++) { const s = clone(adult); s.rng = i * 31; s.luck = 3; s.pending = [{ id: 'spider', c: {} }]; G.chooseMini(s, 0, .1); if (!G.canReroll(s)) continue; tried++; assert.equal(s.undo.score, .1); assert.ok(G.reroll(s)); assert.equal(s.luck, 2); assert.equal(s.counts.minis, 1); }
  assert.equal(tried, 5);
});
test('interviews, driving tests, auditions and getaways carry a mini-game', () => {
  const s = clone(adult); const see = (id, c) => { s.pending = []; sys(s, id, c); return G.view(s); };
  const w = { job: 'cook', pay: 30000, rank: 0, via: 'bottom', title: 'Pan Watcher', years: 2, goal: 40000 };
  for (const [id, c] of [['interview', { ...w, q: 1, boost: 0 }], ['interview', { job: 'cook', pay: 30000, q: 0, boost: 0 }], ['tryout', { ...w, skill: 'music' }], ['bootcamp', { ...w, job: 'army', title: null }], ['roadtest', { lic: 'car', licName: 'driving' }], ['roadtest', { lic: 'pilot', licName: 'x' }], ['getaway', { crime: 'burglary' }], ['internship', { field: 'Law', q: 0 }], ['wanted', {}]]) { const v = see(id, c); assert.ok(v.mini && v.choices.some((x) => x.mini) && v.choices.some((x) => !x.mini && x.ok), id); assert.ok(!/undefined|null|NaN/.test(v.text + v.choices.map((x) => x.label)), v.text); }
  startSpecial(s, 'actor'); assert.ok(see('audition', { role: s.special.roles[0] }).mini); startSpecial(s, 'athlete', 'Tennis'); assert.ok(see('bigmatch', {}).mini);
});

test('trade school, an online course and a prison certificate each open doors on different terms', () => {
  const s = clone(adult); s.edu = []; s.majors = []; s.stats = { joy: 60, health: 80, wits: 70, charm: 60 }; s.creds = [];
  assert.ok(missing(s, JOB.electrician).length); assert.equal(terms(s, 'cook', 30000).rank, 0);
  s.creds = ['ts_power']; assert.equal(missing(s, JOB.electrician).length, 0); const t = terms(s, 'electrician', 41000); assert.equal(t.rank, 1); assert.ok(t.pay > 41000);
  s.creds = ['oc_code']; assert.equal(missing(s, JOB.developer).length, 0); assert.ok(terms(s, 'developer', 74000).pay < 74000); assert.ok(missing(s, JOB.surgeon).length);
  s.creds = ['pr_code']; assert.equal(missing(s, JOB.webdev).length, 0); assert.equal(terms(s, 'webdev', 48000).rank, 0);
  s.creds = ['in_Health']; assert.ok(terms(s, 'carer', 27000).odds > 0);
  // The whole journey through trade school.
  const p = growTo(19, 12); p.school = null; p.job = null; p.special = null; p.creds = []; p.money = 50000; p.stats.health = 95;
  assert.ok(G.perform(p, 'ts:ts_build')); G.choose(p, 0); assert.equal(p.school.stage, 'trade');
  for (let i = 0; i < 2; i++) { G.ageUp(p); settle(p); } assert.ok(p.dead || p.creds.includes('ts_build')); assert.equal(p.school, null);
});
test('an apprentice earns little, qualifies, and is paid properly', () => {
  const s = growTo(18, 3); s.school = null; s.special = null; hire(s, 'plumber', 24000, 0, { via: 'apprentice', years: 2, goal: 43000 });
  s.job.perf = 90; assert.ok(!G.actions(s).some((a) => a.id === 'job:promo' && a.ok));
  for (let i = 0; i < 2 && s.job; i++) { s.job.perf = 90; s.stats.health = 95; G.ageUp(s); s.pending = []; }
  if (s.job && !s.dead) { assert.equal(s.job.train, 0); assert.equal(s.job.rank, 1); assert.ok(s.job.pay >= 43000); assert.equal(s.counts.qualified, 1); }
  const b = growTo(20, 3); b.special = null; hire(b, 'executive', 24000, 0, { via: 'bottom', title: 'Mailroom Clerk', years: 5, goal: 100000 }); assert.equal(G.jobTitle(b), 'Mailroom Clerk');
});
test('other ways in fit the person and describe their terms', () => {
  const kinds = new Set();
  for (let i = 0; i < 60; i++) {
    const s = clone(adult); s.age = 24; s.rng = i * 13; const aunt = makePerson(s, { rel: 'sibling', age: 30, bond: 80 }); aunt.job = 'baker'; aunt.rank = 1; s.skills = { acting: 60, music: 60, sport: 60 }; s.stats.health = 90; s.record = i % 2 ? [{ charge: 'x', age: 20, years: 1 }] : []; s.creds = i % 3 ? [] : ['sv_mil'];
    refreshWays(s); const list = G.actions(s).filter((a) => a.id.startsWith('way:')); assert.equal(list.length, s.ways.length);
    for (const a of list) { assert.ok(a.route && a.route.odds > 0 && a.route.odds < 100 && a.route.pay > 0 && a.route.start, a.id); assert.ok(!/undefined|NaN/.test(a.label + a.desc), a.desc); kinds.add(a.route.via); const t = clone(s); t.pending = []; assert.ok(G.perform(t, a.id)); check(t); settle(t); check(t); }
  }
  for (const k of ['apprentice', 'bottom', 'talent', 'service', 'scheme', 'enlist', 'kin']) assert.ok(kinds.has(k), k);
  const kid = growTo(12); refreshWays(kid); assert.equal(kid.ways.length, 0);
});
test('goals: three at every age, paid once, and pure to read', () => {
  const s = G.newLife({ seed: 41, challenge: 'toolbox' });
  assert.equal(G.goalProgress(s)[0].id, 'toolbox'); assert.equal(G.goalProgress(s).length, 4);
  while (s.age < 60 && !s.dead) { goals(s); settle(s); if (!s.dead) G.ageUp(s); }
  const t = clone(adult); t.age = 30; t.stats.joy = 50; t.luck = 2; t.goals = { active: [{ id: 'g_happy', at: 30, b: {} }], done: {} };
  assert.deepEqual(settleGoals(t), []); t.stats.joy = 90; assert.deepEqual(settleGoals(t), ['A Good Year']); assert.equal(t.luck, 3); assert.deepEqual(settleGoals(t), []); assert.equal(t.luck, 3);
  assert.equal(G.goalProgress(t).find((g) => g.id === 'g_happy').done, true);
  t.age++; refreshGoals(t); assert.ok(!t.goals.active.some((a) => a.id === 'g_happy' && a.won != null)); assert.equal(t.goals.active.length, 3);
  for (const d of DARES) { const steps = d.steps(clone(adult)); assert.ok(steps.length >= 1 && steps.every((x) => typeof x[0] === 'string' && typeof x[1] === 'boolean'), d.id); assert.equal(typeof d.test(adult), 'boolean'); }
  assert.ok(DARES.filter((d) => d.steps(adult).length > 1).length >= 15);
});
test('saves from before this update still load and play on', () => {
  for (const age of [3, 17, 34, 70]) {
    const s = growTo(age, 50); const old = JSON.parse(exportText(s, blankProfile()));
    for (const k of ['creds', 'ways', 'course', 'goals']) delete old.life[k];
    if (old.life.job) for (const k of ['via', 'title', 'train', 'goal']) delete old.life.job[k];
    old.life.pending = age >= 18 ? [{ id: 'sys_interview', c: { job: 'cook', pay: 27000, q: 0, boost: 0 } }] : [];
    const r = importText(JSON.stringify(old)); assert.equal(r.error, undefined); const l = r.life;
    assert.deepEqual([l.creds, l.ways, l.course], [[], [], null]); goals(l); if (l.job) assert.equal(l.job.via, 'board');
    settle(l); for (let i = 0; i < 4 && !l.dead; i++) { G.ageUp(l); settle(l); check(l); }
  }
});
test('new fields in a save survive, and nonsense in them is cleaned', () => {
  const s = growTo(25, 8); s.special = null; s.school = null; s.creds = ['ts_build', 'in_Law']; s.course = { id: 'oc_code', left: 1 }; hire(s, 'banker', 25000, 0, { via: 'bottom', title: 'Bank Teller', years: 4, goal: 80000 });
  const back = importText(exportText(s, null)).life; for (const k of ['creds', 'course', 'job', 'goals', 'ways']) assert.deepEqual(back[k], s[k], k);
  const base = JSON.parse(exportText(s, null)), hack = (f) => { const c = clone(base); f(c.life); return importText(JSON.stringify(c)); };
  assert.deepEqual(hack((l) => { l.creds = ['constructor', 'ts_build', 'ts_build', 4]; }).life.creds, ['ts_build']);
  assert.equal(hack((l) => { l.course = { id: 'ts_build', left: 1 }; }).life.course, null);
  assert.equal(hack((l) => { l.ways = [{ kind: 'toString', job: 'cook' }, { kind: 'kin', job: 'cook', pay: 1 }, null, { kind: 'bottom', job: 'nope' }]; }).life.ways.length, 0);
  assert.equal(hack((l) => { l.goals = { active: [{ id: '__proto__' }, { id: 'nope' }], done: { nope: 3 } }; }).life.goals.active.length, 3);
  assert.ok(!hack((l) => { l.job.title = '<b>x</b>'; }).life.job.title.includes('<'));
  assert.equal(hack((l) => { l.school = { stage: 'trade', trade: 'oc_code' }; }).life.school, null);
  for (const v of [null, 'x', -1, [], {}, [null], [{}], 1e308]) for (const k of ['creds', 'ways', 'course', 'goals', 'job']) { const r = hack((l) => { l[k] = v; }); assert.ok(r.life || r.error); }
});
