import { JOB, JOBS, MAJORS, GRAD, PART_TIME } from '../data/jobs.js';
import { APPRENTICE, BOTTOM, CREDS, TALENT } from '../data/routes.js';
import { chance, int, range, sample } from './rng.js';
import { clamp, fx, has, living, log, money, setJobTitle } from './util.js';

export const jobTitle = (s) => s.special ? specialTitle(s) : s.job ? s.job.title || JOB[s.job.id].ranks[s.job.rank] : s.retired ? 'Retired' : s.school ? 'Student' : s.age < 5 ? 'Small child' : 'Between jobs';
const OFFICE = ['Activist', 'City councillor', 'Mayor', 'Member of parliament', 'Minister', 'Head of government'];
export function specialTitle(s) {
  const k = s.special;
  if (k.type === 'actor') return s.fame > 70 ? 'Film star' : s.fame > 30 ? 'Known actor' : 'Jobbing actor';
  if (k.type === 'musician') return s.fame > 70 ? 'Music legend' : s.fame > 30 ? 'Recording artist' : 'Struggling musician';
  if (k.type === 'athlete') return `${k.sport} player`;
  if (k.type === 'creator') return 'Online creator';
  if (k.type === 'politician') return OFFICE[k.office];
  return `Owner of ${k.name}`;
}
setJobTitle(jobTitle);

// The best certificate a person holds for a job, if any.
const CRED_ORDER = ['trade', 'service', 'inside', 'online'];
export function credFor(s, id) {
  const held = s.creds.filter((c) => CREDS[c] && CREDS[c].jobs.includes(id)).map((c) => CREDS[c]);
  return held.sort((a, b) => CRED_ORDER.indexOf(a.kind) - CRED_ORDER.indexOf(b.kind))[0] || null;
}
// `free` lists requirements a route ignores: 'school' (education and majors), 'skill', 'clean', 'lic'.
export function missing(s, j, free = credFor(s, j.id) ? ['school'] : []) {
  const r = j.req, out = [], school = !free.includes('school'), skill = !free.includes('skill');
  if (r.age && s.age < r.age) out.push(`age ${r.age}`);
  if (school && r.e && !s.edu.includes(r.e)) out.push({ hs: 'a high school diploma', uni: 'a university degree' }[r.e] || GRAD[r.e].degree.toLowerCase());
  if (school && r.m && !r.m.some((m) => s.majors.includes(m))) out.push('a degree in ' + r.m.map((m) => MAJORS[m]).join(' or '));
  if (r.w && s.stats.wits < r.w) out.push(`${r.w} smarts`);
  if (r.c && s.stats.charm < r.c) out.push(`${r.c} looks`);
  if (r.h && s.stats.health < r.h) out.push(`${r.h} health`);
  if (skill) for (const [k, n] of [['sport', 'sport'], ['mus', 'music'], ['act', 'acting']]) if (r[k] && s.skills[n] < r[k]) out.push(`${r[k]} ${n} skill`);
  if (r.lic && !free.includes('lic') && !s.licences[r.lic]) out.push({ car: 'a driving licence', pilot: "a pilot's licence", boat: 'a boat licence' }[r.lic]);
  if (r.clean && !free.includes('clean') && s.record.length) out.push('a clean record');
  return out;
}
export function refreshBoard(s) {
  const fits = JOBS.filter((j) => !missing(s, j).length), rest = JOBS.filter((j) => missing(s, j).length);
  const ids = sample(s, fits, 7).concat(sample(s, rest, 3));
  s.board = ids.map((j) => ({ id: j.id, pay: Math.round(j.pay * range(s, .88, 1.18) / 100) * 100 }));
  refreshWays(s);
}
// Odds, pay and starting step for a job on the board, given the certificates held.
export function terms(s, id, pay) {
  const j = JOB[id], cred = credFor(s, id), plain = !missing(s, j, []).length, up = Math.min(1, j.ranks.length - 1);
  const t = { odds: 0, pay, rank: 0, via: 'board', note: '' };
  if (cred && ['trade', 'service'].includes(cred.kind)) Object.assign(t, { odds: .1, pay: pay * 1.15, rank: up, via: cred.kind, note: cred.kind === 'trade' ? 'Your trade school certificate starts you one step up.' : 'Your service record starts you one step up.' });
  else if (cred && !plain) Object.assign(t, cred.kind === 'inside' ? { odds: 0, pay: pay * .95, via: 'inside', note: 'Your prison certificate counts here.' } : { odds: -.12, pay: pay * .84, via: 'online', note: 'Your course gets you in, at lower pay.' });
  if (s.creds.includes('in_' + j.field)) { t.odds += .12; t.pay *= 1.06; if (!t.note) Object.assign(t, { via: 'intern', note: 'Your internship helps here.' }); }
  t.pay = Math.round(t.pay / 100) * 100;
  return t;
}
// Other ways in, drawn once a year with the board: { kind, job, pay, ... }.
export function refreshWays(s) {
  const out = [], fair = (id, f, a = .92, b = 1.1) => Math.round(JOB[id].pay * f * range(s, a, b) / 100) * 100;
  s.ways = out;
  if (s.age < 16 || s.prison) return;
  const fits = (id, free) => !missing(s, JOB[id], free).length;
  if (s.age <= 35) for (const job of sample(s, APPRENTICE.filter((id) => fits(id, ['school'])), 3)) out.push({ kind: 'apprentice', job, pay: fair(job, .62), goal: fair(job, 1.12), years: 2 });
  if (s.age < 18) return;
  for (const b of sample(s, BOTTOM.filter((x) => fits(x.job, ['school']) && missing(s, JOB[x.job]).length), 2)) out.push({ kind: 'bottom', job: b.job, pay: Math.max(19000, Math.min(34000, fair(b.job, .5))), goal: fair(b.job, .88), years: b.years, title: b.title });
  for (const t of sample(s, TALENT.filter((x) => s.skills[x.skill] >= x.min && fits(x.job, ['school', 'skill'])), 2)) out.push({ kind: 'talent', job: t.job, pay: fair(t.job, 1), skill: t.skill });
  if (s.creds.includes('sv_mil')) for (const job of sample(s, CREDS.sv_mil.jobs.filter((id) => fits(id, ['school'])), 2)) out.push({ kind: 'service', job, pay: fair(job, 1.15) });
  if (s.record.length) for (const job of sample(s, JOBS.filter((j) => !j.req.clean && j.pay < 42000 && fits(j.id)).map((j) => j.id), 2)) out.push({ kind: 'scheme', job, pay: fair(job, .85) });
  if (s.age <= 34) for (const job of sample(s, ['army', 'navy', 'airforce', 'armymedic', 'sapper'].filter((id) => fits(id)), 1)) out.push({ kind: 'enlist', job, pay: fair(job, 1) });
  // Relatives can open a door where they work, though never into medicine, law or a cockpit.
  const kin = living(s, 'mother', 'father', 'parent', 'guardian', 'sibling', 'grandparent', 'spouse', 'child', 'inlaw').filter((p) => p.job && JOB[p.job] && p.age >= 18 && p.age < 67 && p.bond >= 35 && !['med', 'law', 'phd', 'mba'].includes(JOB[p.job].req.e) && fits(p.job, ['school', 'skill']));
  for (const p of sample(s, kin, 2)) out.push({ kind: 'kin', job: p.job, pay: fair(p.job, .9), who: p.id });
}
export const postTitle = (c) => c.title || JOB[c.job].ranks[c.rank || 0];
export function hire(s, id, pay, rank = 0, o = {}) {
  rank = clamp(Math.trunc(rank) || 0, 0, JOB[id].ranks.length - 1);
  s.job = { id, rank, pay, perf: int(s, 45, 60), years: 0, boss: int(s, 35, 65), effort: 0, inRank: 0, via: o.via || 'board', title: o.title || null, train: o.years || 0, goal: o.goal || 0 };
  s.partTime = null; s.retired = false;
  if (o.via) s.flags['via_' + o.via] = true;
  s.counts.jobs = (s.counts.jobs || 0) + 1;
  if (!s.fields.includes(JOB[id].field)) s.fields.push(JOB[id].field);
}
export function jobYear(s, sys) {
  const k = s.job; if (!k) return 0;
  const j = JOB[k.id], gross = k.pay;
  k.years++; k.inRank++; s.workYears++;
  if (j.field === 'Military') { s.counts.service = (s.counts.service || 0) + 1; if (s.counts.service >= 4 && !s.creds.includes('sv_mil')) { s.creds.push('sv_mil'); log(s, 'You have served for four years. Many employers will now open the door before you knock.', 1); } }
  const able = (s.stats.wits - (j.req.w || 30)) * .12 + (s.stats.health - 55) * .08 + (s.hidden.grit - 50) * .1;
  const drinkPenalty = s.conditions.some((c) => ['drink', 'pills', 'burnout'].includes(c.id)) ? 12 : 0;
  k.perf = clamp(Math.round(k.perf + (52 + able - k.perf) * .3 + k.effort * 9 - drinkPenalty + range(s, -8, 8)));
  s.stats.joy = clamp(s.stats.joy - Math.max(0, j.stress - 2) * .8);
  if (k.effort >= 2 && j.stress >= 4 && chance(s, .09) && !has(s, 'burnout')) { s.conditions.push({ id: 'burnout', years: 0 }); log(s, 'You stared at a spreadsheet until it stared back. This is burnout.', -1); }
  k.effort = 0;
  k.pay = Math.round(k.pay * range(s, 1.0, 1.03));
  if (k.perf < 18 && chance(s, .7)) { log(s, `You were fired from your job as ${jobTitle(s)}.`, -1); fx(s, { j: -12 }); s.counts.fired = (s.counts.fired || 0) + 1; s.job = null; return gross; }
  if (chance(s, .013)) { const pay = Math.round(k.pay * .4); log(s, `Your workplace closed and everyone was let go. You left with ${money(s, pay)} and a stapler.`, -1); s.money += pay; fx(s, { j: -8 }); s.job = null; return gross; }
  if (k.train > 0) { if (--k.train === 0) qualify(s); }
  else if (k.rank < j.ranks.length - 1 && k.inRank >= 2 && k.perf > 62 && chance(s, .16 + (k.perf - 62) / 110)) promote(s);
  if (s.job && k.perf > 80 && chance(s, .4)) { const b = Math.round(k.pay * .06); s.money += b; log(s, `Your work earned a bonus of ${money(s, b)}.`, 1); }
  if (s.age >= 60 && s.workYears >= 10 && !s.flags.askedRetire && s.age % 5 === 0) sys(s, 'retire', {});
  return gross;
}
// The training years are over: a proper title and proper pay.
export function qualify(s) {
  const k = s.job, was = jobTitle(s);
  k.title = null; k.train = 0; k.pay = Math.max(k.pay, k.goal); k.inRank = 0;
  if (k.via === 'apprentice') k.rank = Math.min(1, JOB[k.id].ranks.length - 1);
  s.counts.qualified = (s.counts.qualified || 0) + 1;
  log(s, `You started as ${was}. Now you are: ${jobTitle(s)}, on ${money(s, k.pay)} a year.`, 1); fx(s, { j: 9, g: 3 });
}
export function promote(s) {
  const k = s.job; k.rank++; k.inRank = 0; k.pay = Math.round(k.pay * range(s, 1.22, 1.42)); k.perf = clamp(k.perf - 8);
  s.counts.promotions = (s.counts.promotions || 0) + 1;
  if (k.rank === JOB[k.id].ranks.length - 1) { s.counts.tops = (s.counts.tops || 0) + 1; if (k.via === 'bottom') s.flags.bottomToTop = true; }
  log(s, `You were promoted to ${jobTitle(s)} on ${money(s, k.pay)} a year.`, 1); fx(s, { j: 7 });
}
export function pensionFor(s) {
  const pay = s.job ? s.job.pay : 26000;
  return Math.round(Math.min(120000, pay) * Math.min(.55, .12 + s.workYears * .011));
}
export function retire(s) {
  s.pension = Math.max(s.pension || 0, pensionFor(s)); s.job = null; s.partTime = null; s.special = null; s.retired = true;
  log(s, `You retired on a pension of ${money(s, s.pension)} a year.`, 1); fx(s, { j: 8 });
}
export const PT = Object.fromEntries(PART_TIME.map((p) => [p.id, p]));
export { OFFICE };
