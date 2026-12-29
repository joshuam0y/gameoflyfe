import { COUNTRY } from '../data/countries.js';
import { CLUBS, GRAD, MAJORS } from '../data/jobs.js';
import { chance, int, range } from './rng.js';
import { clamp, fx, log, parents, cap } from './util.js';

export const STAGE = { primary: 'Primary school', middle: 'Middle school', high: 'High school', uni: 'University', grad: 'Graduate school' };
export const EDU_NAME = { none: 'No diploma', hs: 'High school diploma', uni: 'University degree' };
export const UNI_COST = 21000;
export const uniFee = (s) => Math.round(UNI_COST * COUNTRY[s.country].uni);
export const gradFee = (s, g) => Math.round(GRAD[g].cost * Math.max(.25, COUNTRY[s.country].uni));

export function enrol(s, stage, extra = {}) {
  const base = s.stats.wits * .7 + int(s, 8, 32);
  s.school = { stage, year: 1, grades: clamp(Math.round(base)), pop: s.school ? s.school.pop : clamp(Math.round(s.stats.charm * .5 + int(s, 10, 45))), club: s.school && stage !== 'uni' && stage !== 'grad' ? s.school.club : null, major: null, prog: null, funding: null, studied: 0, warn: 0, ...extra };
}

export function schoolYear(s, sys) {
  const a = s.age;
  if (a === 5) { enrol(s, 'primary'); log(s, 'You started primary school. The coat hooks have animals on them. Yours is a newt.'); return; }
  const k = s.school;
  if (!k) return;
  k.year++;
  const target = s.stats.wits * .75 + 18 + k.studied * 9 - (k.funding === 'work' ? 5 : 0);
  k.grades = clamp(Math.round(k.grades + (target - k.grades) * .45 + range(s, -7, 7)));
  k.studied = 0;
  if (k.club) fx(s, CLUBS[k.club].fx);
  if (a < 18) s.stats.wits = clamp(s.stats.wits + range(s, .2, 1.4));
  else s.stats.wits = clamp(s.stats.wits + range(s, .6, 2));
  if (k.stage === 'primary' && a >= 11) { k.stage = 'middle'; k.year = 1; log(s, 'You moved up to middle school, where everyone is suddenly taller.'); }
  else if (k.stage === 'middle' && a >= 14) { k.stage = 'high'; k.year = 1; log(s, 'You started high school.'); }
  else if (k.stage === 'high' && a >= 18) graduateHigh(s, sys);
  else if (k.stage === 'uni') {
    if (k.grades < 25 && !k.warn) { k.warn = 1; log(s, 'The university sent a letter about your grades. It used the word "disappointed" twice.', -1); }
    else if (k.grades < 25) { s.school = null; log(s, 'You failed too many courses and were asked to leave university.', -1); s.stats.joy = clamp(s.stats.joy - 10); return; }
    if (k.year > 4) graduateUni(s);
  } else if (k.stage === 'grad' && k.year > GRAD[k.prog].years) graduateGrad(s);
}
function graduateHigh(s, sys) {
  const g = s.school.grades;
  s.hsGrades = g;
  if (g < 22) { log(s, 'You left school without a diploma. You can still take the exam later.', -1); }
  else { s.edu.push('hs'); log(s, `You graduated from high school with grades of ${g}. Hats were thrown.`, 1); s.stats.joy = clamp(s.stats.joy + 6); }
  s.wasPopular = s.school.pop;
  s.school = null;
  if (g >= 22) sys(s, 'leaving', {});
}
function graduateUni(s) {
  const k = s.school;
  s.edu.push('uni'); if (!s.majors.includes(k.major)) s.majors.push(k.major);
  s.uniGrades = k.grades;
  log(s, `You graduated from university in ${MAJORS[k.major]}${k.grades > 85 ? ' with top honours' : ''}.`, 1);
  fx(s, { j: 9, w: 3 });
  s.school = null;
}
function graduateGrad(s) {
  const g = GRAD[s.school.prog];
  s.edu.push(s.school.prog);
  log(s, `You finished ${g.name}. ${g.degree} in hand, you slept for two days.`, 1);
  fx(s, { j: 10, w: 4 });
  s.school = null;
}

// Works out who pays. Returns null if nobody can.
export function fundingOptions(s, fee, years) {
  const out = [];
  const grades = s.hsGrades ?? s.stats.wits;
  const rich = parents(s).filter((p) => p.bond > 45).reduce((t, p) => t + p.wealth, 0);
  if (fee === 0) out.push({ id: 'free', label: 'It is free here. Enrol' });
  if (fee > 0) {
    if (grades >= 82) out.push({ id: 'scholar', label: 'Apply for a scholarship' });
    if (rich > fee * years * 1.5) out.push({ id: 'parents', label: 'Ask your family to pay' });
    out.push({ id: 'cash', label: 'Pay it yourself', cost: fee * years });
    out.push({ id: 'loan', label: 'Take a student loan' });
  }
  return out;
}
export function studentLoan(s, total) {
  const l = s.loans.find((x) => x.type === 'student');
  if (l) { l.left += total; l.pay = Math.round(l.left / 14); } else s.loans.push({ type: 'student', left: total, rate: .035, pay: Math.round(total / 14) });
}
export const eduText = (s) => {
  const top = ['phd', 'med', 'law', 'mba'].filter((g) => s.edu.includes(g)).map((g) => GRAD[g].degree);
  if (s.edu.includes('uni')) top.push('Degree in ' + s.majors.map((m) => MAJORS[m]).join(' and '));
  else if (!top.length) top.push(s.edu.includes('hs') ? 'High school diploma' : 'No diploma');
  return cap(top.join(', '));
};
export { chance };
