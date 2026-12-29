import { JOB, JOBS, MAJORS, GRAD, PART_TIME } from '../data/jobs.js';
import { chance, int, range, sample } from './rng.js';
import { clamp, fx, has, log, money, setJobTitle } from './util.js';

export const jobTitle = (s) => s.special ? specialTitle(s) : s.job ? JOB[s.job.id].ranks[s.job.rank] : s.retired ? 'Retired' : s.school ? 'Student' : s.age < 5 ? 'Small child' : 'Between jobs';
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

export function missing(s, j) {
  const r = j.req, out = [];
  if (r.age && s.age < r.age) out.push(`age ${r.age}`);
  if (r.e && !s.edu.includes(r.e)) out.push({ hs: 'a high school diploma', uni: 'a university degree' }[r.e] || GRAD[r.e].degree.toLowerCase());
  if (r.m && !r.m.some((m) => s.majors.includes(m))) out.push('a degree in ' + r.m.map((m) => MAJORS[m]).join(' or '));
  if (r.w && s.stats.wits < r.w) out.push(`${r.w} smarts`);
  if (r.c && s.stats.charm < r.c) out.push(`${r.c} looks`);
  if (r.h && s.stats.health < r.h) out.push(`${r.h} health`);
  if (r.sport && s.skills.sport < r.sport) out.push(`${r.sport} sport skill`);
  if (r.lic && !s.licences[r.lic]) out.push({ car: 'a driving licence', pilot: "a pilot's licence", boat: 'a boat licence' }[r.lic]);
  if (r.clean && s.record.length) out.push('a clean record');
  return out;
}
export function refreshBoard(s) {
  const fits = JOBS.filter((j) => !missing(s, j).length), rest = JOBS.filter((j) => missing(s, j).length);
  const ids = sample(s, fits, 6).concat(sample(s, rest, 3));
  s.board = ids.map((j) => ({ id: j.id, pay: Math.round(j.pay * range(s, .88, 1.18) / 100) * 100 }));
}
export function hire(s, id, pay, rank = 0) {
  s.job = { id, rank, pay, perf: int(s, 45, 60), years: 0, boss: int(s, 35, 65), effort: 0, inRank: 0 };
  s.partTime = null; s.retired = false;
  s.counts.jobs = (s.counts.jobs || 0) + 1;
  if (!s.fields.includes(JOB[id].field)) s.fields.push(JOB[id].field);
}
export function jobYear(s, sys) {
  const k = s.job; if (!k) return 0;
  const j = JOB[k.id], gross = k.pay;
  k.years++; k.inRank++; s.workYears++;
  const able = (s.stats.wits - (j.req.w || 30)) * .12 + (s.stats.health - 55) * .08 + (s.hidden.grit - 50) * .1;
  const drinkPenalty = s.conditions.some((c) => ['drink', 'pills', 'burnout'].includes(c.id)) ? 12 : 0;
  k.perf = clamp(Math.round(k.perf + (52 + able - k.perf) * .3 + k.effort * 9 - drinkPenalty + range(s, -8, 8)));
  s.stats.joy = clamp(s.stats.joy - Math.max(0, j.stress - 2) * .8);
  if (k.effort >= 2 && j.stress >= 4 && chance(s, .09) && !has(s, 'burnout')) { s.conditions.push({ id: 'burnout', years: 0 }); log(s, 'You stared at a spreadsheet until it stared back. This is burnout.', -1); }
  k.effort = 0;
  k.pay = Math.round(k.pay * range(s, 1.0, 1.03));
  if (k.perf < 18 && chance(s, .7)) { log(s, `You were fired from your job as ${jobTitle(s)}.`, -1); fx(s, { j: -12 }); s.counts.fired = (s.counts.fired || 0) + 1; s.job = null; return gross; }
  if (chance(s, .013)) { const pay = Math.round(k.pay * .4); log(s, `Your workplace closed and everyone was let go. You left with ${money(s, pay)} and a stapler.`, -1); s.money += pay; fx(s, { j: -8 }); s.job = null; return gross; }
  if (k.rank < j.ranks.length - 1 && k.inRank >= 2 && k.perf > 62 && chance(s, .16 + (k.perf - 62) / 110)) promote(s);
  if (s.job && k.perf > 80 && chance(s, .4)) { const b = Math.round(k.pay * .06); s.money += b; log(s, `Your work earned a bonus of ${money(s, b)}.`, 1); }
  if (s.age >= 60 && s.workYears >= 10 && !s.flags.askedRetire && s.age % 5 === 0) sys(s, 'retire', {});
  return gross;
}
export function promote(s) {
  const k = s.job; k.rank++; k.inRank = 0; k.pay = Math.round(k.pay * range(s, 1.22, 1.42)); k.perf = clamp(k.perf - 8);
  s.counts.promotions = (s.counts.promotions || 0) + 1;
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
