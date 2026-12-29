// A bot that plays by pressing random available buttons, and complains when something is off.
import { actions, ageUp, canReroll, choose, chooseMini, continueAs, goalProgress, MINI_TYPES, heirs, jobTitle, newLife, perform, reroll, view, defOf } from '../js/engine/game.js';
import { earned } from '../js/engine/ending.js';
import { COUNTRY } from '../js/data/countries.js';

export function rnd(seed) { let a = seed | 0; return () => { a = (a + 0x9e3779b9) | 0; let t = a ^ (a >>> 16); t = Math.imul(t, 0x21f0aaad); t ^= t >>> 15; t = Math.imul(t, 0x735a2d97); return ((t ^ (t >>> 15)) >>> 0) / 4294967296; }; }

const ADULT = /^(date|adopt|romance|baby|clinic|propose|divorce|night|lottery|casino|cut|emigrate|trip|donate)/;
const ADULT_PROMPT = /^sys_(date|ring|wedding|prenup|divorce|dumped|baby|dice|surgery|move|arrest)$/;
export function check(s) {
  const bad = (m) => { throw new Error(`${m} (age ${s.age}, ${s.first})`); };
  for (const g of ['stats', 'hidden', 'skills']) for (const [k, v] of Object.entries(s[g])) if (!(v >= 0 && v <= 100)) bad(`${k} is ${v}`);
  for (const k of ['money', 'savings', 'fame', 'pension', 'workYears']) if (!Number.isFinite(s[k])) bad(`${k} is ${s[k]}`);
  if (s.savings < 0) bad('negative savings');
  if (s.fame < 0 || s.fame > 100) bad('fame ' + s.fame);
  if (s.special) for (const [k, v] of Object.entries(s.special)) if (typeof v === 'number' && !Number.isFinite(v)) bad(`special.${k}`);
  for (const v of Object.values(s.prices)) if (!(v > 0 && Number.isFinite(v))) bad('price');
  if (s.job && (!jobTitle(s) || !Number.isFinite(s.job.pay) || s.job.pay <= 0)) bad('job ' + JSON.stringify(s.job));
  if (new Set(s.creds).size !== s.creds.length) bad('duplicate certificate');
  const ids = new Set();
  for (const p of s.people) {
    if (ids.has(p.id)) bad('duplicate person'); ids.add(p.id);
    if (!(p.bond >= 0 && p.bond <= 100)) bad(`bond ${p.bond}`);
    if (!Number.isFinite(p.wealth) || !Number.isInteger(p.age)) bad('person numbers');
    if (!p.alive) continue;
    if (p.age > 122) bad(`${p.rel} is ${p.age}`);
    if (['mother', 'father'].includes(p.rel) && p.age - s.age < 16) bad(`${p.rel} only ${p.age - s.age} years older`);
    if (p.rel === 'child' && s.age - p.age < 16) bad(`child only ${s.age - p.age} years younger`);
    if (p.rel === 'grandparent' && p.age - s.age < 32) bad(`grandparent gap ${p.age - s.age}`);
    if (['partner', 'spouse'].includes(p.rel) && (p.age < 18 || s.age < 18)) bad(`${p.rel} involves a minor`);
    if (p.rel === 'sweetheart' && (p.age !== s.age || s.age < 13 || s.age > 17)) bad(`sweetheart ages ${s.age}/${p.age}`);
  }
  if (s.people.filter((p) => p.alive && ['partner', 'spouse', 'sweetheart'].includes(p.rel)).length > 1) bad('two partners');
  if (s.age < 18) {
    if (s.prison) bad('minor in prison');
    if (s.conditions.some((c) => ['drink', 'smoke', 'gamble', 'pills'].includes(c.id))) bad('minor with an addiction');
    for (const p of s.pending) if (defOf(p.id).adult || ADULT_PROMPT.test(p.id)) bad('minor in ' + p.id);
    if (!s.dead && !s.people.some((p) => p.alive && ['mother', 'father', 'parent', 'guardian'].includes(p.rel))) bad('child without a guardian');
  }
}

// Three short-term goals at every age, well formed, and looking at them changes nothing.
export function goals(s) {
  if (s.dead) return;
  const before = JSON.stringify(s), list = goalProgress(s), short = list.filter((g) => g.kind === 'goal');
  if (JSON.stringify(s) !== before) throw new Error('goalProgress changed the life');
  if (short.length !== 3) throw new Error(`${short.length} goals at ${s.age}`);
  for (const g of list) {
    if (!g.id || !g.name || !g.desc || !g.steps.length || typeof g.done !== 'boolean') throw new Error('bad goal ' + JSON.stringify(g));
    for (const x of g.steps) if (typeof x.done !== 'boolean' || /undefined|NaN|\[object|Infinity/.test(x.text)) throw new Error(`bad step in ${g.id}: ${x.text}`);
  }
}

// Personas: pure random play is one group in four; the others lean towards a kind of life, the way people do.
const HARM = /^(crime:|sp:quit|job:quit|job:slack|split|divorce|argue|sch:drop|sch:skip|retire|in:trouble|casino)/;
const FOCUS = ['sp:actor', 'sp:music', 'sp:sport', 'sp:create', 'sp:politics', 'sp:biz'], LESSON = { 'sp:actor': 'les:act', 'sp:music': 'les:mus', 'sp:sport': 'les:spo' };
function persona(seed) {
  const kind = ['chaos', 'family', 'career', 'healthy'][seed % 4], focus = FOCUS[Math.floor(seed / 4) % 6];
  return (can, s, r) => {
    if (kind === 'chaos') return can;
    let list = can.filter((a) => !HARM.test(a.id) || r() < .01); if (!list.length) return list;
    const want = (re) => list.filter((a) => re.test(a.id));
    const sick = want(/^(spec|treat|rehab):/); if (sick.length && r() < .5) return sick;
    let pickFrom = [];
    if (kind === 'family') pickFrom = want(/^(romance|propose|baby|clinic|date|adopt|homework|fun|talk|meet|home:|sch:study|apply|way|job:hard|ts:|crs:)/);
    if (kind === 'career') pickFrom = s.special ? want(/^(act|aud|mus|ath|post|cr|pol|biz):/) : s.age >= 16 && want(new RegExp('^' + focus)).length ? want(new RegExp('^' + focus)) : want(new RegExp('^(' + (LESSON[focus] || 'read') + '|sch:study|apply|way|intern|job:hard|save)'));
    if (kind === 'healthy') pickFrom = want(/^(run|gym|meditate|checkup|therapy|volunteer|talk|apply|way|read|job:hard|trip)/);
    return pickFrom.length && r() < .65 ? pickFrom : list;
  };
}

// style: 0 passive, 1 random, 2 ambitious
export function play(seed, o = {}) {
  const r = rnd(seed * 7919 + 13), s = o.life || newLife({ seed: seed * 101 + 5, country: Object.keys(COUNTRY)[seed % 22], challenge: o.challenge });
  const seen = o.seen || new Map(), acts = o.acts || new Map(), style = o.style ?? Math.floor(seed / 4) % 3, lean = persona(seed);
  const stat = { peak: 0, joy: 0, years: 0, minis: 0, dare: false, via: new Map(), jobs: new Set() };
  let steps = 0;
  while (!s.dead) {
    if (++steps > 20000) throw new Error('stuck');
    if (s.pending.length) {
      const v = view(s); seen.set(v.id, (seen.get(v.id) || 0) + 1);
      if (/undefined|NaN|\[object|\{|null/.test(v.title + v.text + v.choices.map((c) => c.label).join())) throw new Error(`bad text in ${v.id}: ${v.text}`);
      const ok = v.choices.map((c, i) => c.ok ? i : -1).filter((i) => i >= 0);
      if (!ok.length) throw new Error('no available choice in ' + v.id);
      if (v.mini) {
        if (!MINI_TYPES.includes(v.mini.type) || ![1, 2, 3].includes(v.mini.level)) throw new Error('bad mini in ' + v.id);
        if (!v.choices.some((c) => c.mini)) throw new Error('mini without a choice in ' + v.id);
        if (!v.choices.some((c) => !c.mini && c.ok)) throw new Error('mini cannot be skipped in ' + v.id);
      } else if (v.choices.some((c) => c.mini)) throw new Error('mini choice without a mini in ' + v.id);
      const at = ok[Math.floor(r() * ok.length)], mini = v.choices[at].mini && r() < .75;
      if (mini) stat.minis++;
      let res = mini ? chooseMini(s, at, r()) : choose(s, at);
      if (!res) throw new Error('choice did nothing in ' + v.id);
      if (canReroll(s) && r() < .3) res = reroll(s);
      if (/undefined|NaN|\[object|\{/.test(res.text)) throw new Error(`bad result in ${v.id}: ${res.text}`);
      check(s); continue;
    }
    const all = actions(s), can = lean(all.filter((a) => a.ok), s, r);
    if (new Set(all.map((a) => a.id)).size !== all.length) throw new Error('duplicate action id at ' + s.age);
    if (s.age < 18) for (const a of all) if (ADULT.test(a.id)) throw new Error(`minor offered ${a.id}`);
    const stop = s.escape ? 0 : style === 0 ? .5 : style === 1 ? .16 : .05;
    if (can.length && r() > stop && steps % 60) {
      // choose a group first so long lists do not crowd out short ones
      const groups = [...new Set(can.map((a) => a.group))], g = groups[Math.floor(r() * groups.length)], list = can.filter((a) => a.group === g);
      const a = list[Math.floor(r() * list.length)], key = a.id.replace(/:\d+$/, '');
      const probe = steps % 5 === 0, before = probe ? JSON.stringify(s) : '', res = perform(s, a.id, all);
      if (!res) throw new Error('action did nothing: ' + a.id);
      if (probe && JSON.stringify(s) === before) throw new Error('action changed nothing: ' + a.id);
      if (res.text && /undefined|NaN|\[object|\{/.test(res.text)) throw new Error(`bad action text ${a.id}: ${res.text}`);
      acts.set(key, (acts.get(key) || 0) + 1);
      check(s);
    } else if (s.escape) perform(s, 'esc:quit');
    else {
      if (!ageUp(s)) throw new Error('ageUp refused');
      check(s); if (earned(s).dare) stat.dare = true; goals(s); if (s.job) { stat.jobs.add(s.job.id); if (s.job.years === 1) stat.via.set(s.job.via, (stat.via.get(s.job.via) || 0) + 1); } stat.years++; stat.joy += s.stats.joy; stat.peak = Math.max(stat.peak, s.money + s.savings);
    }
  }
  for (const y of s.log) for (const l of y.lines) if (/undefined|NaN|\[object|\{/.test(l.t)) throw new Error('bad log: ' + l.t);
  return { s, stat, seen, acts };
}
export { continueAs, heirs };
