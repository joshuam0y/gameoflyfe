import { COUNTRY } from '../data/countries.js';
import { JOBS, JOB } from '../data/jobs.js';
import { chance, int, pick, range, weighted } from './rng.js';
import { clamp, log, mortality, person, living, parents, relName, cap, money } from './util.js';

const EDU_RANK = { none: 0, hs: 1, uni: 2, med: 3, law: 3, mba: 3, phd: 3 };

export function randomGender(s) { return chance(s, .03) ? 'n' : chance(s, .5) ? 'm' : 'f'; }
export function firstName(s, gender, country = s.country) { return pick(s, COUNTRY[country][gender]); }

export function makePerson(s, o) {
  const gender = o.gender || randomGender(s);
  const age = o.age ?? 30;
  const p = {
    id: s.nextId++, rel: o.rel, gender, age, alive: true,
    first: o.first || firstName(s, gender), last: o.last || pick(s, COUNTRY[s.country].last),
    bond: o.bond ?? int(s, 40, 70), health: o.health ?? clamp(int(s, 65, 100) - Math.max(0, age - 45) * .6),
    wits: o.wits ?? int(s, 20, 95), charm: o.charm ?? int(s, 20, 95),
    edu: 'none', job: null, rank: 0, wealth: 0, of: o.of ?? null, with: null, acts: 0, years: 0,
  };
  if (o.species) p.species = o.species;
  if (age >= 18 && p.rel !== 'pet') { setCareer(s, p); p.wealth = Math.round(salary(p) * range(s, .1, .25) * Math.max(0, age - 22)); }
  s.people.push(p);
  return p;
}

export function setCareer(s, p) {
  p.edu = p.wits > 78 && chance(s, .45) ? pick(s, ['med', 'law', 'mba', 'phd']) : p.wits > 48 && chance(s, .6) ? 'uni' : 'hs';
  if (p.age < 22 && p.edu !== 'hs') p.edu = 'hs';
  if (chance(s, .07)) { p.job = null; return; }
  const ok = JOBS.filter((j) => {
    const need = j.req.e || 'none';
    if (j.req.age && p.age < j.req.age) return false;
    if (j.req.sport || j.req.mus || j.req.act) return false;
    return EDU_RANK[need] < 3 ? EDU_RANK[p.edu] >= EDU_RANK[need] : p.edu === need;
  });
  const j = weighted(s, ok, (x) => EDU_RANK[x.req.e || 'none'] === EDU_RANK[p.edu] ? 4 : 1);
  p.job = j.id;
  p.rank = Math.min(j.ranks.length - 1, Math.floor(Math.max(0, p.age - 22) / 11));
}
export function salary(p) { return p.job && p.age >= 18 && p.age < 67 ? Math.round(JOB[p.job].pay * (1 + p.rank * .45)) : 0; }
export function jobOf(p) {
  if (p.rel === 'pet') return cap(p.species);
  if (p.age < 5) return 'Small child';
  if (p.age < 18) return 'At school';
  if (p.age >= 67) return 'Retired';
  return p.job ? JOB[p.job].ranks[p.rank] : 'Between jobs';
}

export function ensureGuardian(s) {
  if (s.age >= 18 || parents(s).length) return;
  const gp = living(s, 'grandparent').sort((a, b) => a.age - b.age)[0];
  if (gp && gp.age < 85) { gp.rel = 'guardian'; log(s, `${gp.first}, your grandparent, moved in to look after you.`); return; }
  const g = makePerson(s, { rel: 'guardian', age: int(s, 32, 55), last: s.last, bond: 55 });
  log(s, `A relative called ${g.first} took you in. The house smells of toast.`);
}

// One year passes for everybody else.
export function agePeople(s, sys) {
  const life = COUNTRY[s.country].life;
  for (const p of s.people.slice()) {
    if (!p.alive) continue;
    p.age++; p.years++; p.acts = 0;
    if (p.rel === 'pet') {
      if (p.age > 2 && chance(s, clamp(Math.pow(p.age / (p.span || 13), 5) * .35, 0, .95))) petDies(s, p, sys);
      else p.bond = clamp(p.bond - 1);
      continue;
    }
    if (p.age > 40) p.health = clamp(p.health - range(s, 0, 1.5));
    const care = { spouse: 1.5, partner: 2.5, sweetheart: 2.5, friend: 3, child: s.age < 18 ? 0 : 1.3, sibling: 1.2, ex: 1 }[p.rel] ?? 1;
    p.bond = clamp(p.bond - range(s, 0, care * 1.6));
    if (p.age === 18) setCareer(s, p);
    if (p.age === 23 || p.age === 27) { if (p.edu === 'hs' && p.wits > 55 && chance(s, .5)) { p.edu = 'uni'; p.job = null; } if (!p.job) setCareer(s, p); }
    if (p.job && p.age < 67) {
      if (chance(s, .08)) p.rank = Math.min(JOB[p.job].ranks.length - 1, p.rank + 1);
      p.wealth += Math.round(salary(p) * range(s, 0, .16));
    } else if (p.age >= 18 && p.age < 60 && chance(s, .3)) setCareer(s, p);
    if (p.rel === 'child') childYear(s, p);
    if (chance(s, mortality(p.age, p.health, life))) personDies(s, p, sys);
  }
  // Friends that fade away, so the list stays readable.
  for (const p of s.people.slice()) {
    if (p.alive && p.rel === 'friend' && p.bond < 8) { log(s, `You and ${p.first} stopped replying to each other.`, -1); s.people.splice(s.people.indexOf(p), 1); }
    if (p.alive && p.rel === 'ex' && p.years > 12 && !s.people.some((k) => k.with === p.id || k.rel === 'child' && k.other === p.id)) s.people.splice(s.people.indexOf(p), 1);
  }
}

function childYear(s, p) {
  if (p.age === 1) log(s, `${p.first} took a first step, then immediately sat down on the cat's dinner.`, 1);
  if (p.age === 5) log(s, `${p.first} started school with a bag bigger than ${p.first}.`);
  if (p.age === 18) log(s, `${p.first} turned 18 and explained the world to you at length.`);
  if (p.age === 23 && p.job) log(s, `${p.first} is now working as: ${jobOf(p)}.`);
  if (p.age >= 24 && p.age <= 45 && !p.with && chance(s, .1)) {
    const w = makePerson(s, { rel: 'inlaw', age: clamp(p.age + int(s, -4, 4), 21, 60), bond: int(s, 35, 65), of: p.id });
    p.with = w.id;
    log(s, `${p.first} married ${w.first}. You danced. There is footage.`, 1);
  }
  const kids = s.people.filter((g) => g.rel === 'grandchild' && g.of === p.id).length;
  if (p.with && p.age <= 43 && kids < 3 && chance(s, .17)) {
    const g = makePerson(s, { rel: 'grandchild', age: 0, last: p.last, bond: 60, of: p.id, health: int(s, 80, 100) });
    log(s, `You have a new ${relName(g)}: ${g.first}.`, 1);
    s.stats.joy = clamp(s.stats.joy + 6);
  }
}

function petDies(s, p, sys) {
  p.alive = false; p.diedAt = s.age;
  s.stats.joy = clamp(s.stats.joy - Math.round(p.bond / 8));
  log(s, `${p.first} the ${p.species} died at the age of ${p.age}. The house is very quiet.`, -1);
}

const CAUSES = ['a long illness', 'a heart attack', 'old age', 'a short illness', 'a stroke', 'pneumonia'];
export function causeFor(s, age) {
  if (age < 45) return pick(s, ['a road accident', 'a sudden illness', 'an accident at home']);
  if (age > 88) return pick(s, ['old age', 'old age', 'a short illness']);
  return pick(s, CAUSES);
}
export function personDies(s, p, sys) {
  p.alive = false; p.diedAt = s.age; p.cause = causeFor(s, p.age);
  const close = ['mother', 'father', 'parent', 'guardian', 'spouse', 'partner', 'child', 'sibling', 'grandparent', 'grandchild'].includes(p.rel);
  log(s, `${cap(relName(p) === 'ex' ? 'your ex' : 'your ' + relName(p))}, ${p.first} ${p.last}, died at ${p.age} of ${p.cause}.`, -1);
  let share = 0;
  if (['mother', 'father', 'parent'].includes(p.rel)) {
    const other = parents(s).length > 0;
    const heirs = 1 + living(s, 'sibling').length;
    share = Math.round(p.wealth * (other ? .15 : .85) / heirs * (p.bond < 15 ? 0 : p.bond < 35 ? .5 : 1));
  } else if (p.rel === 'spouse') share = Math.round(p.wealth * .8);
  else if (p.rel === 'grandparent' && p.bond > 40) share = Math.round(p.wealth * .1);
  if (share > 0) { s.money += share; s.counts.inherited = (s.counts.inherited || 0) + share; log(s, `${p.first} left you ${money(s, share)}.`, 1); }
  if (p.rel === 'spouse') s.counts.widowed = (s.counts.widowed || 0) + 1;
  if (close && !s.dead) sys(s, 'funeral', { who: p.id });
  ensureGuardian(s);
}

export { person };
