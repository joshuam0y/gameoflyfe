import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import * as G from '../js/engine/game.js';
import { EVENTS } from '../js/data/events/index.js';
import { COUNTRIES } from '../js/data/countries.js';
import { JOBS } from '../js/data/jobs.js';
import { ACHIEVEMENTS, DARES, EPITAPHS } from '../js/engine/ending.js';
import { exportText, importText, makeStore, blankProfile, sanitizeLife } from '../js/engine/save.js';
import { DO, SYS } from '../js/engine/prompts.js';
import { mortality } from '../js/engine/util.js';
import { startSpecial } from '../js/engine/special.js';
import { jail } from '../js/engine/crime.js';
import { play } from './bot.js';

const root = new URL('..', import.meta.url).pathname;
const settle = (s) => { while (s.pending.length) { const v = G.view(s); G.choose(s, v.choices.findIndex((c) => c.ok)); } };
const growTo = (age, seed = 4) => { for (let k = seed; ; k++) { const s = G.newLife({ seed: k }); while (s.age < age && !s.dead) { settle(s); if (!s.dead) G.ageUp(s); } settle(s); if (!s.dead) return s; } };
const files = (dir) => readdirSync(dir).flatMap((f) => { const p = join(dir, f); return f === 'node_modules' || f.startsWith('.git') ? [] : statSync(p).isDirectory() ? files(p) : [p]; });

test('content meets the promised size and ids are unique', () => {
  assert.ok(EVENTS.length >= 200, String(EVENTS.length)); assert.ok(JOBS.length >= 50); assert.ok(COUNTRIES.length >= 15); assert.ok(DARES.length >= 10);
  for (const list of [EVENTS, JOBS, COUNTRIES, DARES, EPITAPHS, ACHIEVEMENTS]) assert.equal(new Set(list.map((x) => x.id)).size, list.length);
  assert.ok(EVENTS.filter((e) => e.choices).length > EVENTS.length / 2);
});
test('every named effect exists and every event has a free way out', () => {
  for (const e of EVENTS) {
    const outs = e.auto || e.choices.flatMap((c) => c[1]);
    for (const o of outs) { assert.equal(typeof o[1], 'string'); if (o[2] && o[2].do) assert.ok(DO[o[2].do], `${e.id}: ${o[2].do}`); }
    if (e.choices) assert.ok(e.choices.some((c) => !c[2]), e.id + ' has no free choice');
  }
  for (const [k, d] of Object.entries(SYS)) assert.ok(d.title && d.text && d.choices, k);
});
test('the same seed gives the same life', () => {
  const run = () => { const { s } = play(12); return JSON.stringify([s.first, s.age, s.money, s.log]); };
  assert.equal(run(), run());
  assert.notEqual(G.newLife({ seed: 1 }).rng, G.newLife({ seed: 2 }).rng);
});
test('custom births are respected', () => {
  const s = G.newLife({ seed: 3, first: 'Wren', last: 'Vale', gender: 'n', country: 'jp', city: 'Osaka', likes: 'all' });
  assert.deepEqual([s.first, s.last, s.gender, s.country, s.city], ['Wren', 'Vale', 'n', 'jp', 'Osaka']);
  assert.match(G.money(s, 1000), /^¥150,000$/);
});
test('death gets more likely with age and worse health', () => {
  assert.ok(mortality(80, 60) > mortality(40, 60)); assert.ok(mortality(60, 20) > mortality(60, 90)); assert.equal(mortality(121, 100), 1); assert.ok(mortality(10, 90) < .001);
});
test('luck rewinds a bad outcome and costs one token', () => {
  let tried = 0;
  for (let i = 0; i < 400 && tried < 5; i++) {
    const s = growTo(6, i); s.pending = [{ id: 'snowday', c: {} }]; const luck = s.luck, h = s.stats.health;
    G.choose(s, 0); if (!G.canReroll(s)) continue;
    tried++; const r = G.reroll(s); assert.ok(r); assert.equal(s.luck, luck - 1); assert.ok(s.stats.health >= h - 12); assert.equal(s.counts.rerolls, 1);
  }
  assert.equal(tried, 5);
});
test('minors are never offered adult content', () => {
  for (let i = 0; i < 40; i++) { const s = growTo(17, i * 3); assert.ok(!G.actions(s).some((a) => /^(date|night|casino|lottery|adopt|cut|romance|baby)/.test(a.id))); for (const e of EVENTS) if (e.adult) assert.equal(G.eligible(s, e), false); }
});
test('special careers each run for years', () => {
  for (const [type, opt] of [['actor'], ['musician', 'Jazz'], ['athlete', 'Tennis'], ['creator', 'Bird facts'], ['politician'], ['business', 'bakery']]) {
    const s = growTo(22, 9); s.money = 500000; s.skills = { acting: 60, music: 60, sport: 60 }; s.school = null; startSpecial(s, type, opt);
    for (let y = 0; y < 5 && s.special && !s.dead; y++) { for (const a of G.actions(s).filter((x) => x.ok && /^(act|mus|ath|post|cr|pol|biz|aud):/.test(x.id)).slice(0, 5)) { G.perform(s, a.id); settle(s); if (!s.special) break; } s.stats.health = 90; G.ageUp(s); settle(s); }
    assert.ok(s.flags['was_' + type]); assert.ok(Number.isFinite(s.money));
  }
});
test('prison: a sentence ends, and the escape game can be won and lost', () => {
  let won = 0, lost = 0;
  for (let i = 0; i < 120 && !(won && lost); i++) {
    const s = growTo(25, i); jail(s, 'burglary', 3); settle(s); assert.ok(G.perform(s, 'in:escape'));
    assert.equal(G.ageUp(s), false, 'no ageing in the middle of an escape');
    while (s.escape) { const hide = G.actions(s).find((a) => a.id === 'esc:hide'); G.perform(s, s.escape.noise > 1 && hide.ok ? 'esc:hide' : 'esc:creep'); }
    if (s.prison) lost++; else { won++; assert.ok(s.flags.fugitive); }
  }
  assert.ok(won && lost);
  const s = growTo(30, 2); jail(s, 'fraud', 2); for (let i = 0; i < 3 && s.prison && !s.dead; i++) { G.ageUp(s); settle(s); } assert.ok(!s.prison || s.dead);
});
test('continuing as a child keeps the family coherent and pays the inheritance', () => {
  const s = growTo(50, 11); s.people = s.people.filter((p) => p.rel !== 'child'); s.money = 400000; s.homes = []; s.loans = []; s.pending = [];
  DO.child(s, { g: 'f', age: 0, first: 'Ada' }); DO.child(s, { g: 'm', age: 0, first: 'Bo' });
  const [a, b] = s.people.slice(-2); a.age = 24; b.age = 9; a.wits = 90; s.will = null; G.die(s, 'old age');
  assert.ok(s.dead.epitaph && s.dead.obit.length >= 3);
  const n = G.continueAs(s, b.id); assert.equal(n.age, 9); assert.equal(n.gen, 2); assert.ok(n.school); assert.ok(n.money > 0); assert.ok(n.people.some((p) => p.rel === 'sibling' && p.first === 'Ada')); assert.ok(n.people.some((p) => p.alive && ['mother', 'father', 'parent', 'guardian'].includes(p.rel)));
  s.will = a.id; assert.equal(G.continueAs(s, b.id).money, 0); assert.ok(G.continueAs(s, a.id).money > n.money);
});
test('a step-parent close to your own age is not called a mother', () => {
  const s = growTo(45, 3); s.people = s.people.filter((p) => !['partner', 'spouse', 'child'].includes(p.rel)); s.pending = [];
  DO.couple(s, { g: 'f', first: 'Mio', age: 24, charm: 50 }); DO.child(s, { g: 'm', age: 9, first: 'Bo', adopt: true });
  const mio = s.people.at(-2), bo = s.people.at(-1); G.die(s, 'old age'); const n = G.continueAs(s, bo.id);
  assert.equal(n.people.find((p) => p.id === mio.id).rel, 'guardian');
});
test('saves survive a round trip at any age, and play on identically', () => {
  for (const age of [0, 9, 16, 30, 55]) for (let i = 0; i < 4; i++) {
    const s = growTo(age, 20 + i), r = importText(exportText(s, blankProfile())); assert.equal(r.error, undefined);
    const a = JSON.parse(JSON.stringify(s)), b = r.life; assert.deepEqual([b.money, b.rng, b.people.length, b.log.length], [a.money, a.rng, a.people.length, a.log.length]);
    G.ageUp(a); G.ageUp(b); assert.equal(JSON.stringify([b.stats, b.money, b.pending, b.log]), JSON.stringify([a.stats, a.money, a.pending, a.log]));
  }
});
test('pending decisions survive a save', () => {
  let n = 0; for (let i = 0; i < 60; i++) { const s = growTo(19 + (i % 30), i); if (!G.ageUp(s) || !s.pending.length) continue; n++; const r = importText(exportText(s, null)); assert.deepEqual(r.life.pending, s.pending); } assert.ok(n > 10);
});
test('hostile and broken imports are refused or cleaned', () => {
  for (const t of ['', 'nope', '[]', '{}', '{"app":"gameoflyfe","v":1,"life":{"v":99}}', '{"app":"gameoflyfe","life":{"v":1}}', '{"app":"gameoflyfe","life":[1]}']) assert.ok(importText(t).error, t);
  const base = JSON.parse(exportText(growTo(30, 5), null)), hack = (f) => { const c = JSON.parse(JSON.stringify(base)); f(c.life); return importText(JSON.stringify(c)); };
  assert.equal(hack((l) => { l.first = '<img src=x onerror=alert(1)>'; }).life.first.includes('<'), false);
  assert.ok(hack((l) => { l.country = '__proto__'; }).error);
  assert.equal(hack((l) => { l.stats.joy = 1e9; l.stats.health = 'x'; }).life.stats.joy, 100);
  assert.equal(hack((l) => { l.job = { id: 'constructor', rank: 99 }; }).life.job, null);
  assert.equal(hack((l) => { l.pending = [{ id: 'sys_nothing', c: {} }, { id: 'sys_funeral', c: { who: 99999 } }]; }).life.pending.length, 0);
  assert.equal(hack((l) => { l.special = { type: 'business', ind: 'nope' }; }).life.special, null);
  assert.ok(!hack((l) => { l.people.push({ id: 5000, rel: 'spouse', first: 'X', age: 12, alive: true }); }).life.people.some((p) => p.id === 5000));
  importText('{"app":"gameoflyfe","life":null,"profile":{"__proto__":{"bad":1}}}'); assert.equal({}.bad, undefined);
  // Random damage must never throw.
  const keys = Object.keys(base.life); for (let i = 0; i < 300; i++) hack((l) => { l[keys[i % keys.length]] = [null, 'x', -1, [], {}, [null], [{}], { type: 'actor' }, 1e308][i % 9]; });
});
test('slots store, load and clear', () => {
  const m = new Map(), st = makeStore({ getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, v), removeItem: (k) => m.delete(k) });
  const s = growTo(12); assert.ok(st.saveLife(2, s)); assert.ok([...m.keys()].every((k) => k.startsWith('gameoflyfe:'))); assert.equal(st.loadLife(2).first, s.first); assert.equal(st.loadLife(0), null); st.clear(2); assert.equal(st.loadLife(2), null);
  m.set('gameoflyfe:slot1', '{broken'); assert.equal(st.loadLife(1), null); assert.throws(() => sanitizeLife(null));
  assert.equal(makeStore({ getItem: () => null, setItem: () => { throw new Error('full'); } }).saveLife(0, s), false);
});
test('the site is static, relative and free of innerHTML and outside requests', () => {
  for (const f of files(root).filter((x) => /\.(js|html|css)$/.test(x) && !x.includes('/test/'))) {
    const t = readFileSync(f, 'utf8'); assert.ok(!/innerHTML|insertAdjacentHTML|document\.write|eval\(/.test(t), f);
    assert.ok(!/https?:\/\/(?!www\.w3\.org\/)/.test(t), f + ' has an outside address'); assert.ok(!/(src|href)="\//.test(t), f + ' has an absolute path');
  }
});
test('a careful player rarely goes bankrupt and usually does fine', () => {
  let broke = 0, worth = [], ages = [];
  for (let i = 0; i < 60; i++) {
    const s = G.newLife({ seed: 900 + i, country: COUNTRIES[i % COUNTRIES.length].id });
    while (!s.dead) {
      settle(s); if (s.dead) break;
      const want = [/^(treat|spec):/, /^sch:study/, /^apply:/, /^job:hard/, /^run$/, /^talk:/, /^meditate/];
      for (const re of want) { if (re.source.includes('apply') && s.job) continue; const a = G.actions(s).find((x) => x.ok && re.test(x.id)); if (a) { G.perform(s, a.id); while (s.pending.length) { const v = G.view(s), best = v.choices.map((c, n) => [c.ok && !c.cost ? (c.odds ?? 70) : -1, n]).sort((x, y) => y[0] - x[0])[0][1]; G.choose(s, best); } } }
      G.ageUp(s);
    }
    broke += s.counts.bankrupt ? 1 : 0; worth.push(s.dead.worth); ages.push(s.age);
  }
  worth.sort((a, b) => a - b); console.log(`careful player: bankrupt ${broke} of 60, median worth ${worth[30]}, mean age ${(ages.reduce((a, b) => a + b) / 60).toFixed(1)}`);
  assert.ok(broke <= 15, broke + ' bankruptcies'); assert.ok(worth[30] > 50000, 'median worth ' + worth[30]);
});
