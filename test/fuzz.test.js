import test from 'node:test';
import assert from 'node:assert/strict';
import { play, continueAs, heirs, check } from './bot.js';
import { EVENTS } from '../js/data/events/index.js';
import { SYS } from '../js/engine/prompts.js';
import { netWorth } from '../js/engine/finance.js';
import { DARES, EPITAPHS } from '../js/engine/ending.js';

const LIVES = Number(process.env.LIVES || 1500), FROM = Number(process.env.FROM || 0); // FROM lets a long run be split into chunks

test(`fuzz: ${LIVES} random lives hold every invariant`, () => {
  const seen = new Map(), acts = new Map(), ages = [], worth = [], joy = [], ends = new Map(), causes = new Map(), fact = {};
  const auto = new Set(), via = new Map(), jobs = new Set(); let gens = 0, minis = 0, goals = 0, dares = 0;
  const add = (k, v) => { fact[k] = (fact[k] || 0) + (v ? 1 : 0); };
  for (let i = FROM; i < FROM + LIVES; i++) {
    let run; try { run = play(i, { seen, acts, challenge: DARES[i % DARES.length].id }); } catch (e) { e.message = `seed ${i}: ${e.message}`; throw e; }
    const { s, stat } = run;
    for (const id of Object.keys(s.seen)) auto.add(id);
    ages.push(s.age); worth.push(netWorth(s)); joy.push(stat.joy / Math.max(1, stat.years));
    ends.set(s.dead.epitaph, (ends.get(s.dead.epitaph) || 0) + 1);
    causes.set(s.dead.cause, (causes.get(s.dead.cause) || 0) + 1);
    add('married', s.counts.weddings); add('children', s.counts.kids); add('job', s.counts.jobs); add('degree', s.edu.includes('uni')); add('jailed', s.counts.jailed);
    add('bankrupt', s.counts.bankrupt); add('home', s.counts.homes); add('fame50', s.fame >= 50); add('millionaire', netWorth(s) >= 1e6); add('escaped', s.counts.escapes); add('retired', s.retired); add('addiction', s.conditions.some((c) => ['drink', 'smoke', 'gamble', 'pills'].includes(c.id)) || s.counts.recovered);
    minis += stat.minis; goals += s.counts.goals || 0; dares += stat.dare ? 1 : 0; for (const [k, n] of stat.via) via.set(k, (via.get(k) || 0) + n); for (const j of stat.jobs) jobs.add(j);
    if (i % 5 === 0 && heirs(s).length) { const n = continueAs(s, heirs(s)[0].id); check(n); play(i + 9e5, { life: n, seen, acts }); gens++; }
  }
  const sorted = (a) => a.slice().sort((x, y) => x - y), q = (a, p) => Math.round(sorted(a)[Math.floor(a.length * p)]), mean = (a) => a.reduce((x, y) => x + y, 0) / a.length;
  console.log(`age: mean ${mean(ages).toFixed(1)}, p10 ${q(ages, .1)}, median ${q(ages, .5)}, p90 ${q(ages, .9)}, max ${Math.max(...ages)}`);
  console.log(`net worth: p10 ${q(worth, .1)}, median ${q(worth, .5)}, p90 ${q(worth, .9)}; mean happiness ${mean(joy).toFixed(1)}; next generations played ${gens}`);
  console.log('share of lives:', Object.fromEntries(Object.entries(fact).map(([k, v]) => [k, (v / LIVES * 100).toFixed(1) + '%'])));
  console.log('epitaphs:', Object.fromEntries([...ends].sort((a, b) => b[1] - a[1])));
  console.log(`action kinds used: ${acts.size}; mini-games ${(minis / LIVES).toFixed(1)}, goals ${(goals / LIVES).toFixed(1)} a life; dares met ${dares}; different jobs held ${jobs.size}; hired via`, Object.fromEntries(via));
  const never = EVENTS.filter((e) => !seen.has(e.id) && !auto.has(e.id)).map((e) => e.id), neverSys = Object.keys(SYS).filter((k) => !seen.has('sys_' + k));
  console.log('never seen:', never, neverSys, 'epitaphs never:', EPITAPHS.filter((e) => !ends.has(e.id)).map((e) => e.id));
  if (process.env.STATS) console.log(Object.fromEntries([...causes].sort((a, b) => b[1] - a[1])));
  assert.equal(ages.length, LIVES);
  if (LIVES >= 1000) {
    assert.ok(mean(ages) > 62 && mean(ages) < 82, 'average age ' + mean(ages));
    assert.ok(mean(joy) > 40 && mean(joy) < 75, 'average happiness');
    assert.ok(never.length <= EVENTS.length * .03, 'events nobody reached: ' + never); // each one is also forced in content.test.js
    assert.deepEqual(neverSys, [], 'system prompts nobody reached');
  }
});
