// Every button in the game is described here: { id, tab, group, label, desc, days, cost, why, target, run }.
// `why` is a reason the action is unavailable right now; it is shown on the disabled button.
import { COUNTRY } from '../data/countries.js';
import { CLUBS, GIGS, GRAD, JOB, MAJORS, PART_TIME } from '../data/jobs.js';
import { CREDS, WAY_NAME } from '../data/routes.js';
import { CONDITION } from '../data/conditions.js';
import { PETS, QUIZ, STOCKS, TRIPS } from '../data/assets.js';
import { chance, int, pick, range, sample } from './rng.js';
import { cap, clamp, fx, has, living, log, money, partner, person, relName } from './util.js';
import { CAR, HOME, LIFESTYLE, PET } from './finance.js';
import { hire, jobTitle, missing, pensionFor, postTitle, promote, refreshBoard, retire, terms } from './jobs.js';
import { campaignCost, auditionOdds, GENRES, INDUSTRIES, NICHES, OFFICE, SPORTS, startSpecial, subsText } from './special.js';
import { careCost, commit, crimeOdds, CRIMES, escapeStep, release, startEscape } from './crime.js';
import { DO, INTERVIEW, offerBaby, offerDate, sys, COUNTRY_IDS } from './prompts.js';
import { makePerson } from './people.js';
import { tradeFee } from './school.js';

const R = (text, e = {}) => ({ text, e });
const NAMES = ['mother', 'father', 'parent', 'guardian'];

export function buildActions(s) {
  const list = [];
  const add = (tab, group, id, label, desc, o, run) => list.push({ tab, group, id, label, desc, days: 1, cost: 0, why: '', ...o, run });
  const a = s.age, adult = a >= 18;
  if (s.dead) return list;
  if (s.escape) {
    const e = s.escape, step = (act) => () => { const r = escapeStep(s, act); return r ? { done: r } : { quiet: true }; };
    add('path', 'Escape', 'esc:creep', 'Creep (3 dice)', 'Fours and up move you on. Ones make noise.', { days: 0 }, step('creep'));
    add('path', 'Escape', 'esc:dash', 'Dash (5 dice)', 'Faster, and louder.', { days: 0 }, step('dash'));
    add('path', 'Escape', 'esc:hide', `Hide (${e.hides} left)`, 'Removes one noise.', { days: 0, why: e.hides < 1 ? 'No hiding places left' : e.noise < 1 ? 'You have made no noise' : '' }, step('hide'));
    add('path', 'Escape', 'esc:quit', 'Go back to bed', 'Give up quietly.', { days: 0 }, step('quit'));
    return list;
  }
  people(s, add, a, adult);
  if (s.prison) { prison(s, add); return list; }
  if (a < 5) tiny(s, add); else { school(s, add, a, adult); body(s, add, a, adult); }
  if (a >= 11) crime(s, add, a);
  if (a >= 13) work(s, add, a, adult);
  if (adult) wealth(s, add);
  return list;
}

function tiny(s, add) {
  add('do', 'Small person things', 'tiny:cry', 'Cry', 'A classic.', {}, () => chance(s, .6) ? R('You cried until somebody produced a biscuit.', { j: 5 }) : R('You cried, then forgot why, then cried about that.', { j: -1 }));
  if (s.age >= 1) {
    add('do', 'Small person things', 'tiny:explore', 'Explore under the sofa', 'Crumbs, mostly.', {}, () => chance(s, .8) ? R('You found a raisin of unknown age, and wonder.', { w: 2, j: 2 }) : R('You got stuck and had to be pulled out by the ankles.', { j: -2, w: 1 }));
    add('do', 'Small person things', 'tiny:word', 'Learn a new word', 'Results may vary.', {}, () => R(pick(s, ['You learned the word "no" and used it 400 times.', 'You can now say "digger". Everything is a digger.', 'You said "please" and the room went silent with awe.']), { w: 3 }));
  }
}

function people(s, add, a, adult) {
  for (const p of s.people) {
    if (!p.alive) continue;
    const g = 'Together', t = (id, label, desc, o, run) => add('people', g, `${id}:${p.id}`, label, desc, { target: p.id, ...o }, run);
    const rel = (text, e) => ({ text, e, c: { who: p.id } });
    const warm = () => { const f = p.acts++ ? .5 : 1; return Math.max(1, Math.round(int(s, 5, 10) * f)); };
    if (p.rel === 'pet') {
      if (s.prison) continue;
      t('play', 'Play', `Spend time with ${p.first}.`, {}, () => rel(`You and ${p.first} the ${p.species} had a very good afternoon.`, { j: 4, rel: warm() }));
      if (a >= 13) t('vet', 'Visit the vet', 'A check-up, against strong objections.', { cost: 90 }, () => rel(`${p.first} is fine, and furious.`, { rel: 3, k: 1 }));
      continue;
    }
    const inJail = !!s.prison;
    t('talk', inJail ? 'Write a letter' : a < 5 ? 'Babble at' : 'Talk', 'Catch up properly.', {}, () => chance(s, .85) ? rel(pick(s, [`You and ${p.first} talked about nothing for two hours. It was great.`, `${p.first} told you a story you had heard before. You let it run.`, `You asked ${p.first} a real question and got a real answer.`]), { j: 2, rel: warm() }) : rel(`You and ${p.first} talked about money by accident.`, { j: -2, rel: -4 }));
    if (inJail) continue;
    if (a >= 5) {
      t('fun', 'Do something fun', 'A film, a walk, a bad museum.', { cost: a < 13 ? 0 : 30 }, () => rel(pick(s, [`You took ${p.first} to a museum of spoons. Neither of you will forget it.`, `You and ${p.first} saw a film and disagreed about the ending.`, `You and ${p.first} got lost and found a good sandwich.`]), { j: 4, rel: warm() + 2 }));
      if (p.age >= 5) t('argue', 'Start an argument', 'Clear the air, or fill it.', {}, () => chance(s, .3) ? rel(`You argued with ${p.first}, and it actually cleared something up.`, { j: 2, rel: 3 }) : rel(`You brought up the thing from years ago. ${p.first} brought up a worse one.`, { j: -3, rel: -int(s, 7, 14) }));
    }
    if (a >= 10) t('gift', 'Give a gift', 'Something thoughtful.', { cost: adult ? 120 : 15 }, () => rel(pick(s, [`${p.first} loved the gift and is already using it wrong.`, `You gave ${p.first} a plant. No pressure.`]), { k: 1, rel: warm() + 4 }));
    if (NAMES.includes(p.rel) && a >= 6) t('ask', 'Ask for money', 'Practise the face first.', { why: s.asked === a ? 'You already asked this year' : '' }, () => {
      s.asked = a;
      if (chance(s, p.bond / 130)) { const m = Math.round(clamp(p.wealth * .004, 10, adult ? 5000 : 400) * range(s, .5, 1.3)); return rel(`${p.first} gave you ${money(s, m)} and a look.`, { m, rel: -2 }); }
      return rel(`${p.first} said money does not grow on trees, and pointed at a tree.`, { j: -2, rel: -3 });
    });
    if (adult && p.age >= 18 && p.wealth < 20000 && s.money > 1000) t('lend', 'Help with money', 'Give 500, no strings.', { cost: 500 }, () => { p.wealth += 500; return rel(`${p.first} hugged you for slightly too long.`, { k: 5, rel: 9 }); });
    if (p.rel === 'sweetheart') t('split', 'Break up', 'Be kind about it.', { days: 0 }, () => { DO.breakup(s, 0, { who: p.id }); return rel(`You and ${p.first} are friends now, in theory.`, { j: -4 }); });
    if (p.rel === 'partner' || p.rel === 'spouse') {
      t('romance', 'Plan a romantic evening', 'Candles, within fire regulations.', { cost: 90 }, () => rel(pick(s, [`You cooked for ${p.first}. The smoke alarm sang along.`, `You and ${p.first} danced in the kitchen with the lights off.`]), { j: 6, rel: warm() + 5 }));
      const hasF = s.gender !== 'm' || p.gender !== 'm', carrier = s.gender === 'f' ? a : p.gender === 'f' ? p.age : Math.min(a, p.age);
      const pair = s.gender !== p.gender && hasF;
      const kids = living(s, 'child').filter((k) => k.age < 18).length;
      if (pair) t('baby', 'Try for a child', 'A big decision, made together.', { why: s.expecting ? 'A baby is already on the way' : carrier > 45 ? 'It is too late for this, but you could adopt' : kids >= 6 ? 'The house is full' : p.bond < 35 ? 'You two should get along better first' : '' }, () => chance(s, clamp(.72 - Math.max(0, carrier - 30) * .04, .06, .72)) ? (s.expecting = true, rel(`You and ${p.first} are expecting a baby.`, { j: 9, rel: 6 })) : rel('No luck this year. You held hands in a waiting room.', { j: -3, rel: 2 }));
      else t('clinic', 'Have a child through a clinic', 'Donor or surrogate, with a lot of forms.', { cost: 16000, why: s.expecting ? 'A baby is already on the way' : kids >= 6 ? 'The house is full' : a > 55 ? 'The clinic has an age limit of 55' : '' }, () => chance(s, .75) ? (s.expecting = true, rel(`Good news from the clinic. You and ${p.first} are expecting.`, { j: 11, rel: 7 })) : rel('It did not work this time.', { j: -7 }));
      if (p.rel === 'partner') {
        t('propose', 'Propose', 'Bring a ring.', { why: p.bond < 40 ? 'You should be closer first' : '' }, () => { sys(s, 'ring', { who: p.id }); return { quiet: true }; });
        t('split', 'Break up', 'It is not working.', { days: 0 }, () => { DO.breakup(s, 0, { who: p.id }); return rel(`You and ${p.first} broke up in a car park.`, { j: -6 }); });
      } else t('divorce', 'File for divorce', 'Lawyers, boxes, a lot of tape.', { days: 0 }, () => { sys(s, 'divorce', { who: p.id }); return { quiet: true }; });
    }
    if (p.rel === 'ex') t('makeup', 'Apologise', 'Better late.', {}, () => chance(s, .55) ? rel(`${p.first} accepted the apology. You are on good terms.`, { j: 4, k: 3, rel: 15 }) : rel(`${p.first} replied with a thumbs up. Devastating.`, { j: -3 }));
    if (p.rel === 'child' && p.age >= 4 && p.age < 18) {
      t('homework', 'Help with homework', 'You will learn fractions together.', {}, () => { p.wits = clamp(p.wits + 3); return rel(`You helped ${p.first} with fractions. You both know slightly more now.`, { rel: 4, w: .5 }); });
      t('allow', 'Give pocket money', 'It will be spent on slime.', { cost: 200 }, () => rel(`${p.first} spent it all on slime.`, { rel: 6 }));
    }
    if (p.rel === 'child' && adult && a > 25) {
      const only = s.will === p.id;
      t('will', only ? 'Undo sole heir' : 'Make sole heir', only ? 'Share the estate equally again.' : 'Leave everything to one child. The others will find out.', { days: 0, why: living(s, 'child').length < 2 && !only ? 'You only have one child' : '' }, () => {
        s.will = only ? null : p.id;
        if (!only) for (const q of living(s, 'child')) if (q !== p) q.bond = clamp(q.bond - 12);
        return R(only ? 'Your estate will be shared equally.' : `${p.first} will inherit everything. Word got around.`);
      });
    }
  }
  if (s.prison) return;
  if (a >= 5) add('people', 'Meet people', 'meet', 'Make a new friend', 'Say hello to someone.', { target: null, why: living(s, 'friend').length >= 8 ? 'You can barely keep up with the friends you have' : '' }, () => {
    if (!chance(s, clamp(.45 + s.stats.charm / 250, .3, .9))) return R('You said hello. They said "you too". It ended there.', { j: -2 });
    DO.newFriend(s); const f = s.people[s.people.length - 1];
    return R(`You got talking to ${f.first} about something silly, and now you are friends.`, { j: 4 });
  });
  const mate = partner(s);
  if (a >= 13 && a < 18) add('people', 'Meet people', 'crush', 'Ask your crush to the dance', 'Sweaty hands guaranteed.', { target: null, why: mate ? 'You are already going out with someone' : '' }, () => {
    if (chance(s, clamp(.3 + s.stats.charm / 220, .2, .75))) { DO.sweetheart(s); return R('They said yes. You walked into a door on the way out.', { j: 8 }); }
    return R('They said they were washing their hair. On every day.', { j: -6 });
  });
  if (adult) {
    add('people', 'Meet people', 'date', 'Go on a date', 'A friend of a friend, or an app.', { target: null, why: mate ? `You are with ${mate.first}` : '' }, () => { offerDate(s); return { quiet: true }; });
    add('people', 'Meet people', 'adopt', 'Adopt a child', 'Home visits, forms, hope.', { target: null, days: 2, cost: 9000, why: a < 25 ? 'You must be 25' : a > 60 ? 'The agency has an age limit of 60' : s.record.length ? 'You need a clean record' : s.flags.fugitive ? 'You are wanted by the police' : living(s, 'child').filter((k) => k.age < 18).length >= 6 ? 'The house is full' : '' }, () => chance(s, .8) ? (offerBaby(s, true, int(s, 0, 9)), { quiet: true }) : R('The agency needs another year of paperwork.', { j: -4 }));
  }
  if (a >= 8) for (const k of PETS) add('people', 'Pets', 'pet:' + k.id, `Adopt a ${k.name}`, 'From the shelter.', { target: null, cost: k.cost, why: living(s, 'pet').length >= 4 ? 'Four pets is plenty' : '' }, () => { const p = DO.addPet(s, k.id); return R(`You brought home a ${k.name} called ${p.first}.`, { j: 9 }); });
}
DO.addPet = (s, id) => {
  const k = PET[id];
  const p = makePerson(s, { rel: 'pet', species: id, first: pick(s, k.names), last: '', age: int(s, 0, 3), bond: 60, health: 90 });
  p.span = k.life; s.counts.pets = (s.counts.pets || 0) + 1; return p;
};

function school(s, add, a, adult) {
  const k = s.school, T = 'path';
  if (k) {
    const G = 'School';
    add(T, G, 'sch:study', 'Study hard', 'Better grades, less fun.', { days: 2, why: k.studied >= 3 ? 'You have studied everything there is' : '' }, () => { k.studied++; return R(pick(s, ['You revised until the words went wobbly.', 'You made a colour-coded timetable and then actually used it.', 'You read the chapter and the footnotes.']), { gr: int(s, 3, 7), w: 1, j: -2, g: 1 }); });
    add(T, G, 'sch:hang', 'Hang out with classmates', 'Lunch-table diplomacy.', {}, () => chance(s, .75) ? R('You did an impression of the head teacher. It was cruelly accurate.', { pop: int(s, 3, 7), j: 3 }) : R('You laughed at the wrong moment and it echoed.', { pop: -5, j: -3 }));
    add(T, G, 'sch:teacher', ['uni', 'grad', 'trade'].includes(k.stage) ? 'Visit a professor' : 'Chat to a teacher', 'They are people, it turns out.', {}, () => chance(s, .8) ? R('You asked a good question and got an extra hour of help.', { gr: 4, pop: -1 }) : R('You asked if this would be in the exam. A small silence fell.', { gr: -2 }));
    add(T, G, 'sch:skip', 'Skip class', 'The park is right there.', {}, () => chance(s, .6) ? R('You fed ducks instead of learning about ducks.', { j: 6, gr: -4 }) : (!['uni', 'grad', 'trade'].includes(k.stage) ? DO.family(s, -5) : 0, R('You were spotted by a teacher who was also skipping.', { j: -3, gr: -5 })));
    if (['middle', 'high', 'uni'].includes(k.stage)) for (const [id, c] of Object.entries(CLUBS)) add(T, 'Clubs', 'club:' + id, k.club === id ? `Leave: ${c.name}` : `Join: ${c.name}`, k.club === id ? 'You are a member. Skills grow every year.' : 'One club at a time.', { days: k.club === id ? 0 : 1, why: k.club !== id && c.need && c.need(s) !== true ? c.need(s) : '' }, () => { if (k.club === id) { k.club = null; return R('You handed back the badge.'); } k.club = id; return R(`You joined: ${c.name}. There is a group chat already.`, { j: 3, pop: 1 }); });
    if (a >= 16) add(T, G, 'sch:drop', 'Drop out', 'Leave without finishing.', { days: 0 }, () => { s.hsGrades = s.hsGrades ?? k.grades; const st = k.stage; s.school = null; if (st === 'high') DO.family(s, -15); s.counts.dropouts = (s.counts.dropouts || 0) + 1; return R('You walked out with a bag of pens and no plan.', { j: 2 }); });
    if (k.stage === 'uni' || k.stage === 'grad') for (const f of k.stage === 'grad' ? [GRAD_FIELD[k.prog]] : MAJOR_FIELDS[k.major] || ['Office']) {
      const have = s.creds.includes('in_' + f);
      add(T, 'Internships', 'intern:' + f, `Internship: ${f.toLowerCase()}`, have ? 'You have done this one.' : 'Three free days. Better odds and pay in this field for life.', { days: 3, why: have ? 'You have already done this' : s.asked5 === a ? 'One application a year' : '' }, () => { s.asked5 = a; sys(s, 'internship', { field: f, q: int(s, 0, 2) }); return { quiet: true }; });
    }
  } else if (a >= 16) {
    const G = 'Education';
    if (!s.edu.includes('hs')) add(T, G, 'edu:hs', 'Take the high school exam', 'A second chance at a diploma.', { days: 2, cost: 150 }, () => { if (chance(s, clamp(.25 + s.stats.wits / 130, .1, .95))) { s.edu.push('hs'); s.flags.lateDiploma = true; s.hsGrades = Math.max(s.hsGrades || 0, 50); return R('You passed. The certificate went on the fridge.', { j: 10, g: 4 }); } return R('You missed it by a few marks.', { j: -5, w: 2 }); });
    else {
      add(T, G, 'edu:uni', s.edu.includes('uni') ? 'Study for another degree' : 'Apply to university', 'Four years. You will leave your job.', { days: 0, why: (s.hsGrades || 0) < 40 && s.stats.wits < 60 ? 'Needs school grades of 40 or 60 smarts' : s.special && s.special.type !== 'creator' ? 'Leave your current career first' : '' }, () => { DO.pickMajor(s); return { quiet: true }; });
      if (s.edu.includes('uni')) for (const [id, g] of Object.entries(GRAD)) if (!s.edu.includes(id)) {
        const why = (s.uniGrades || 0) < g.grades ? `Needs university grades of ${g.grades}` : g.majors && !g.majors.some((m) => s.majors.includes(m)) ? `Needs a degree in ${g.majors.map((m) => MAJORS[m]).join(' or ')}` : s.special && s.special.type !== 'creator' ? 'Leave your current career first' : '';
        add(T, G, 'edu:' + id, `Apply for ${g.name}`, `${g.years} years.`, { days: 0, why }, () => { sys(s, 'fund', { prog: id }); return { quiet: true }; });
      }
    }
    for (const c of Object.values(CREDS)) if (c.kind === 'trade' && !s.creds.includes(c.id)) add(T, 'Trade school', 'ts:' + c.id, c.name, `${c.years === 1 ? 'One year' : 'Two years'}, ${money(s, tradeFee(s, c.id))} a year. Opens: ${c.jobs.slice(0, 4).map((j) => JOB[j].ranks[Math.min(1, JOB[j].ranks.length - 1)].toLowerCase()).join(', ')}. You start one step up.`, { days: 0, why: s.special && s.special.type !== 'creator' ? 'Leave your current career first' : '' }, () => { sys(s, 'tradefund', { id: c.id }); return { quiet: true }; });
  }
}

const MAJOR_FIELDS = { biology: ['Health', 'Science'], chemistry: ['Science', 'Food'], physics: ['Science', 'Technology'], maths: ['Finance', 'Technology'], computing: ['Technology', 'Creative'], engineering: ['Technology', 'Trades'], economics: ['Finance', 'Sales'], psychology: ['Health', 'Community'], politics: ['Civil service', 'Community'], history: ['Education', 'Creative'], literature: ['Creative', 'Education'], art: ['Creative', 'Technology'], music: ['Creative', 'Education'], drama: ['Creative', 'Education'] };
const GRAD_FIELD = { med: 'Health', law: 'Law', mba: 'Finance', phd: 'Science' };
function courses(s, add, a) {
  for (const c of Object.values(CREDS)) if (c.kind === 'online' && !s.creds.includes(c.id)) {
    const on = s.course && s.course.id === c.id;
    add('path', 'Evening and online courses', 'crs:' + c.id, on ? `Studying: ${c.name}` : c.name, `${c.years === 1 ? 'One year' : 'Two years'}, beside your job or school. Opens: ${c.jobs.slice(0, 3).map((j) => JOB[j].ranks[0].toLowerCase()).join(', ')}. No degree needed, but the pay starts lower.`, { cost: on ? 0 : c.cost, days: 2, why: on ? 'You are on this course now' : s.course ? 'One course at a time' : '' }, () => { s.course = { id: c.id, left: c.years }; return R('You signed up and watched the welcome video twice.', { w: 1, j: 1 }); });
  }
}
// How likely a way in is to work, before you open your mouth. Used for the interview and shown on the button.
export const wayBoost = (s, w) => ({ apprentice: .14, bottom: .16, service: .22, scheme: .1 }[w.kind] || 0) + clamp((s.hidden.grit - 50) / 500, -.08, .08);
const WAY_TEXT = { apprentice: (w) => `Learn on the job for ${w.years} years, then qualify. No diploma needed.`, bottom: (w) => `No degree needed. ${w.years} years of proving yourself, then the real title.`, service: () => 'Your four years in uniform put you one step up.', scheme: () => 'For people with a record. Nobody will ask twice.', enlist: () => 'Four years in uniform open many other doors.', talent: (w) => `They will judge your ${w.skill}, not your papers.`, kin: () => 'They could put in a word.' };
function ways(s, add, a) {
  const k = s.job, x = s.special;
  s.ways.forEach((w, i) => {
    const j = JOB[w.job], who = w.who != null ? person(s, w.who) : null; if (w.kind === 'kin' && !(who && who.alive)) return;
    const rank = w.kind === 'service' ? Math.min(1, j.ranks.length - 1) : 0, title = w.title || j.ranks[rank];
    const odds = w.kind === 'kin' ? clamp(who.bond / 115, .1, .9) : w.kind === 'talent' ? clamp(.35 + (s.skills[w.skill] - 30) / 130, .2, .9) : w.kind === 'enlist' ? clamp(.45 + (s.stats.health - 50) / 110, .15, .92) : clamp(.7 + wayBoost(s, w), .1, .95);
    const why = s.flags.fugitive ? 'You are wanted by the police' : k && k.id === w.job ? 'You already do this' : x && x.type !== 'creator' ? 'Leave your current career first' : w.done ? 'You already tried this year' : '';
    const later = w.goal ? `, then about ${money(s, w.goal)}` : '';
    add('path', 'Other ways in', 'way:' + i, `${WAY_NAME[w.kind]}: ${title}`, `${who ? `${who.first}, your ${relName(who)}, works there. ` : ''}${WAY_TEXT[w.kind](w)} ${money(s, w.pay)} a year${later}. Chance: about ${Math.round(odds * 100)}%.`, { why, route: { via: w.kind, field: j.field, odds: Math.round(odds * 100), pay: w.pay, start: title } }, () => {
      w.done = true;
      const c = { job: w.job, pay: w.pay, via: w.kind, rank, title: w.title || null, years: w.years || 0, goal: w.goal || 0 };
      if (w.kind === 'talent') sys(s, 'tryout', { ...c, skill: w.skill });
      else if (w.kind === 'enlist') sys(s, 'bootcamp', c);
      else if (w.kind === 'kin') { if (!chance(s, odds)) return { text: `${who.first} said it would be "awkward", which it now is.`, e: { j: -3, rel: -4 }, c: { who: who.id } }; sys(s, 'favour', { ...c, who: who.id }); }
      else sys(s, 'interview', { ...c, q: int(s, 0, INTERVIEW.length - 1), boost: wayBoost(s, w) });
      return { quiet: true };
    });
  });
}

function work(s, add, a, adult) {
  const T = 'path', busy = s.school, k = s.job, x = s.special;
  if (k) {
    const G = 'Your job';
    add(T, G, 'job:hard', 'Work hard', 'Performance up, happiness down.', { days: 2, why: k.effort >= 2 ? 'You cannot work any harder this year' : '' }, () => { k.effort++; return R('You did your own job and half of somebody else\'s.', { perf: int(s, 5, 9), j: -3, g: 1 }); });
    add(T, G, 'job:slack', 'Take it easy', 'Long lunches.', {}, () => { k.effort = Math.max(-1, k.effort - 1); return R('You attended a meeting with yourself, on a bench.', { perf: -int(s, 5, 10), j: 5 }); });
    add(T, G, 'job:boss', 'Get on with the boss', 'Laugh at the joke about the printer.', {}, () => { if (chance(s, clamp(.4 + s.stats.charm / 200, .3, .9))) { k.boss = clamp(k.boss + 9); return R('You laughed at the printer joke. It was the right amount of laugh.', { perf: 3 }); } k.boss = clamp(k.boss - 5); return R('You called the boss "mum" in a meeting.', { j: -4 }); });
    add(T, G, 'job:raise', 'Ask for a raise', 'Know your worth. Say it calmly.', { why: s.asked2 === a ? 'You already asked this year' : k.years < 1 ? 'You only just started' : '' }, () => { s.asked2 = a; if (chance(s, clamp((k.perf - 35) / 95 + (k.boss - 50) / 200, .03, .8))) { const f = range(s, 1.04, 1.12); k.pay = Math.round(k.pay * f); return R(`Your pay is now ${money(s, k.pay)} a year.`, { j: 7 }); } return R('You were offered a "wellness mug" instead.', { j: -4 }); });
    if (k.train > 0) add(T, G, 'job:learn', 'Learn from the old hands', `${k.train} year${k.train === 1 ? '' : 's'} until you qualify as ${JOB[k.id].ranks[k.via === 'apprentice' ? Math.min(1, JOB[k.id].ranks.length - 1) : k.rank].toLowerCase()}.`, { why: k.effort >= 2 ? 'You have asked every question there is' : '' }, () => { k.effort++; return R('They showed you the trick that is not in the manual, and then the manual.', { perf: int(s, 4, 8), w: 1, j: 1 }); });
    if (k.rank < JOB[k.id].ranks.length - 1) add(T, G, 'job:promo', 'Ask for a promotion', `Next: ${JOB[k.id].ranks[k.rank + 1]}.`, { why: k.train > 0 ? 'Finish your training first' : s.asked3 === a ? 'You already asked this year' : k.inRank < 2 ? 'You need two years in your current role' : '' }, () => { s.asked3 = a; if (chance(s, clamp((k.perf - 45) / 80 + (k.boss - 50) / 200, .02, .75))) { promote(s); return R(`You are now: ${jobTitle(s)}.`); } return R('They said "not yet" in nine paragraphs.', { j: -5 }); });
    add(T, G, 'job:quit', 'Resign', 'Walk out with dignity.', { days: 0 }, () => { log(s, `You resigned as ${jobTitle(s)}.`); s.job = null; return R('You handed in your notice and took the plant.', { j: 4 }); });
  }
  if (x) specials(s, add, x);
  if ((k || x) && a >= 60) add(T, 'Retirement', 'retire', 'Retire', `Pension: ${money(s, pensionFor(s))} a year.`, { days: 0 }, () => { retire(s); return R('You are retired. It is Tuesday. It will be Tuesday a lot.'); });
  if (!s.retired && !k && !x && a >= 60 && s.workYears >= 10) add(T, 'Retirement', 'retire', 'Claim your pension', `${money(s, pensionFor(s))} a year.`, { days: 0 }, () => { retire(s); return R('You filled in one form and became a retired person.'); });
  if (!busy) {
    const G = 'Job board';
    if (adult) {
      if (!s.board.length) refreshBoard(s);
      s.board.forEach((b, i) => {
        const j = JOB[b.id], miss = missing(s, j), t = terms(s, b.id, b.pay);
        const why = k && k.id === b.id ? 'You already do this' : s.flags.fugitive ? 'You are wanted by the police' : miss.length ? 'Needs ' + miss.join(', ') : x && x.type !== 'creator' ? 'Leave your current career first' : b.done ? 'You already applied' : '';
        add(T, G, 'apply:' + i, j.ranks[t.rank], `${j.field}. ${money(s, t.pay)} a year. Stress ${j.stress} of 5.${t.note && !miss.length ? ' ' + t.note : ''}`, { why, route: { via: t.via, field: j.field, pay: t.pay, start: j.ranks[t.rank] } }, () => {
          b.done = true;
          const need = j.req.w || (j.req.e ? 45 : 20);
          if (!chance(s, clamp(.72 + t.odds + (s.stats.wits - need) / 150 - (t.via === 'inside' ? 0 : s.record.length * .14) + s.workYears * .01, .12, .97))) return R('They did not reply. You practised your handwriting for nothing.', { j: -3 });
          sys(s, 'interview', { job: b.id, pay: t.pay, rank: t.rank, via: t.via, q: int(s, 0, INTERVIEW.length - 1), boost: clamp((s.stats.wits - need) / 260, -.1, .2) + t.odds / 2 });
          return { quiet: true };
        });
      });
      add(T, G, 'board', 'Look for other openings', 'A fresh list of jobs.', {}, () => { refreshBoard(s); return R('You went through the listings with a red pen.'); });
    }
  }
  if (a >= 16 && !busy) ways(s, add, a);
  if (a >= 16) courses(s, add, a);
  const G2 = 'Side money';
  if (!k && (!x || x.type === 'creator')) for (const p of PART_TIME) if (a >= p.min) {
    const on = s.partTime === p.id;
    add(T, G2, 'pt:' + p.id, on ? `Quit: ${p.label.toLowerCase()}` : p.label, on ? 'You do this part-time.' : `Part-time. ${money(s, p.pay)} a year.`, { days: on ? 0 : 1, why: on ? '' : s.partTime ? 'You already have a part-time job' : p.w && s.stats.wits < p.w ? `Needs ${p.w} smarts` : p.h && s.stats.health < p.h ? `Needs ${p.h} health` : '' }, () => { s.partTime = on ? null : p.id; return R(on ? 'You handed back the uniform.' : 'You start on Monday. Bring your own gloves.', { g: 1 }); });
  }
  for (const g of GIGS) if (a >= g.min) {
    const v = g.skill ? s.skills[g.skill] : s.stats[g.stat];
    add(T, G2, 'gig:' + g.id, g.label, `One-off. Up to ${money(s, g.pay * 1.6)}.`, { why: v < g.need ? `Needs ${g.need} ${g.skill || { health: 'health', wits: 'smarts', charm: 'looks' }[g.stat]}` : '' }, () => {
      s.counts.gigs = (s.counts.gigs || 0) + 1;
      if (chance(s, .12)) return R('It took three times as long as you said, and they paid you in soup.', { j: -3 });
      const m = Math.round(g.pay * range(s, .7, 1.1 + v / 200)); return R(`You earned ${money(s, m)}.`, { m, ...(g.skill === 'music' ? { mus: 1 } : g.skill === 'acting' ? { act: 1 } : {}) });
    });
  }
  if (!x && !(busy && a < 18)) {
    const G3 = 'Special careers', no = s.flags.fugitive ? 'You are wanted by the police' : '';
    const start = (id, label, desc, why, type, opt, text) => add(T, G3, id, label, desc, { why: no || why, days: 2 }, () => { startSpecial(s, type, opt); return R(text, { j: 6 }); });
    if (a >= 16) start('sp:actor', 'Become an actor', 'Auditions, reviews, residuals.', s.skills.acting < 12 ? 'Needs 12 acting. Try lessons or the drama society' : '', 'actor', null, 'You had headshots taken. In one of them you are blinking, and it is the best one.');
    if (a >= 16) GENRES.forEach((g) => start('sp:music:' + g, `${g} musician`, 'Write songs, record, tour.', s.skills.music < 18 ? 'Needs 18 music. Try lessons or the school band' : '', 'musician', g, 'You bought a van with a smell in it. You are a musician now.'));
    if (a >= 16 && a <= 32) SPORTS.forEach((g) => start('sp:sport:' + g, `${g} player`, 'A season every year until your knees object.', s.skills.sport < 32 ? 'Needs 32 sport. Try training or the sports team' : s.stats.health < 55 ? 'Needs 55 health' : '', 'athlete', g, 'You signed a contract on the bonnet of the coach\'s car.'));
    if (a >= 16) NICHES.forEach((g) => start('sp:create:' + g, `Channel: ${g.toLowerCase()}`, 'Videos on the side. You can keep a normal job.', '', 'creator', g, 'You posted your first video. It has eleven views, and nine are yours.'));
    if (a >= 21) start('sp:politics', 'Enter politics', 'Campaigns, votes and approval.', s.stats.charm < 35 ? 'Needs 35 looks' : '', 'politician', null, 'You bought a megaphone. The neighbours have been informed, by megaphone.');
    if (adult) for (const [id, i] of Object.entries(INDUSTRIES)) start('sp:biz:' + id, `Open: ${i.name.toLowerCase()}`, `Costs ${money(s, i.start)} to start.`, s.money < i.start ? `Needs ${money(s, i.start)}` : '', 'business', id, 'You cut a ribbon outside your own front door. A pigeon attended.');
  }
}

function specials(s, add, k) {
  const T = 'path', G = 'Your career';
  const quit = (text) => add(T, G, 'sp:quit', 'Leave this career', 'You can always come back to it.', { days: 0 }, () => { if (k.type === 'business') { const v = Math.max(0, Math.round(k.value * range(s, .8, 1.15))); s.money += v; log(s, `You sold ${k.name} for ${money(s, v)}.`, 1); if (v > 1e6) s.flags.bigSale = true; } if (k.income) s.money += k.income; s.special = null; return R(text); });
  if (k.type === 'actor') {
    add(T, G, 'act:class', 'Take an acting class', 'Be a tree. Be a better tree.', { cost: 400 }, () => R('You were a convincing tree.', { act: int(s, 4, 8) }));
    if (k.agent < 2) add(T, G, 'act:agent', k.agent ? 'Move to a top agent' : 'Find an agent', 'Better roles find you.', { cost: k.agent ? 9000 : 600, why: s.fame < (k.agent ? 40 : 6) ? `Needs ${k.agent ? 40 : 6} fame` : '' }, () => { k.agent++; return R('Your agent has two phones and calls you "superstar".', { j: 5 }); });
    k.roles.forEach((r, i) => add(T, 'Auditions', 'aud:' + i, `${r.kind}: "${r.title}"`, `Pays ${money(s, r.pay)}. Your chance: ${Math.round(auditionOdds(s, r) * 100)}%.`, { days: 2 }, () => { k.roles.splice(i, 1); sys(s, 'audition', { role: r }); return { quiet: true }; }));
    add(T, G, 'act:press', 'Go on a talk show', 'Bring one good anecdote.', { why: s.fame < 15 ? 'Needs 15 fame' : '' }, () => chance(s, .7) ? R('Your story about the llama went everywhere.', { fame: 3, j: 4 }) : R('You insulted a small country by accident.', { fame: 1, j: -6, k: -2 }));
    quit('You put the headshots in a drawer.');
  }
  if (k.type === 'musician') {
    add(T, G, 'mus:practise', 'Practise', 'The same bar, forty times.', {}, () => R('You played it slowly, then properly.', { mus: int(s, 3, 6), j: -1 }));
    add(T, G, 'mus:write', 'Write a song', `${k.songs.length} ready. An album needs four.`, { why: k.songs.length >= 12 ? 'Record what you have first' : '' }, () => { const q = clamp(Math.round(s.skills.music * .72 + s.stats.wits * .1 + range(s, 0, 32))); k.songs.push(q); return R(q > 75 ? 'You wrote something special. You checked twice that it did not already exist.' : q > 45 ? 'You wrote a decent song about a bus stop.' : 'You rhymed "love" with "glove" and went for a lie-down.', { j: q > 60 ? 5 : 1, mus: 1 }); });
    add(T, G, 'mus:album', 'Record an album', 'Release it and watch the charts.', { days: 2, why: k.songs.length < 4 ? 'Needs four songs' : '' }, () => { sys(s, 'record', {}); return { quiet: true }; });
    add(T, G, 'mus:tour', 'Go on tour', 'Pick your venues.', { days: 3, why: k.albums < 1 ? 'Release an album first' : '' }, () => { sys(s, 'tour', {}); return { quiet: true }; });
    quit('You sold the van. The smell went with it.');
  }
  if (k.type === 'athlete') {
    for (const [id, l, d] of [['balance', 'Balanced training', 'A bit of everything.'], ['skill', 'Focus on technique', 'Skill grows faster.'], ['fitness', 'Focus on fitness', 'Stamina grows faster.'], ['rest', 'Focus on recovery', 'Form and health improve.']]) add(T, 'Season plan', 'ath:' + id, l, d, { days: 0, why: k.focus === id ? 'This is your current plan' : '' }, () => { k.focus = id; return R(`Season plan: ${l.toLowerCase()}.`); });
    add(T, G, 'ath:extra', 'Extra training', 'Before sunrise, in the rain.', { days: 2 }, () => R('You trained until the birds looked concerned.', { spo: 3, fit: 3, j: -2, cond: ['fracture', .025] }));
    add(T, G, 'ath:physio', 'See the physio', 'It hurts, but usefully.', { cost: 300 }, () => { k.form = clamp(k.form + 7); return R('The physio found a muscle you did not know about.', { h: 2 }); });
    add(T, G, 'ath:pay', 'Renegotiate your contract', 'Your agent wears sunglasses indoors.', { why: s.asked2 === s.age ? 'You already did this year' : '' }, () => { s.asked2 = s.age; if (chance(s, k.form / 130)) { k.pay = Math.round(k.pay * range(s, 1.08, 1.3)); return R(`You now earn ${money(s, k.pay)} a year.`, { j: 6 }); } return R('The club offered you a signed photo of yourself.', { j: -3 }); });
    quit('You hung up your boots. They fell down. You hung them up again.');
  }
  if (k.type === 'creator') {
    const post = (id, l, d, f) => add(T, G, 'post:' + id, l, d, { days: 1 }, () => { k.posts++; return f(); });
    const grow = (m) => { const before = k.subs; k.subs = Math.round(clamp(k.subs * m + int(s, 20, 260) * (1 + s.stats.charm / 60), 0, 9e7)); return k.subs - before; };
    post('steady', 'Post a careful video', `Reliable. ${subsText(k.subs)} followers now.`, () => { k.fatigue = clamp(k.fatigue + 9); const n = grow(range(s, 1.04, 1.22)); return R(`A solid video. You gained ${subsText(n)} followers.`, { j: 2 }); });
    post('trend', `Chase the trend: ${k.trend.toLowerCase()}`, k.trend === k.niche ? 'This is your own subject. Go.' : 'Not your subject, but it is hot.', () => { k.fatigue = clamp(k.fatigue + 12); const good = chance(s, k.trend === k.niche ? .8 : .45); const n = grow(good ? range(s, 1.3, 2.1) : range(s, .92, 1.03)); return R(good ? `It took off. You gained ${subsText(n)} followers.` : 'You were four days late, which online is a century.', { j: good ? 6 : -3 }); });
    post('stunt', 'Try a big stunt', 'Could be huge, could be the hospital.', () => { k.fatigue = clamp(k.fatigue + 20); const good = chance(s, .42); const n = grow(good ? range(s, 1.7, 3.4) : range(s, .75, 1)); return R(good ? `Everyone shared it. You gained ${subsText(n)} followers.` : 'The stunt went wrong in a way that was not even funny.', good ? { j: 8, h: -1 } : { j: -7, h: -6, cond: ['fracture', .12] }); });
    add(T, G, 'cr:sponsor', 'Look for a sponsor', 'Someone will pay for a mention.', { why: k.subs < 2000 ? 'Needs 2,000 followers' : s.asked4 === s.age ? 'You already looked this year' : '' }, () => { s.asked4 = s.age; const shady = chance(s, .4); sys(s, 'sponsor', { shady, pay: Math.round(Math.min(900000, Math.pow(k.subs, .85) * (shady ? 1.6 : .7))) }); return { quiet: true }; });
    if (!k.merch) add(T, G, 'cr:merch', 'Launch merchandise', 'Mugs, mostly.', { cost: 4000, why: k.subs < 10000 ? 'Needs 10,000 followers' : '' }, () => { k.merch = true; return R('Your face is on a mug now. Your family bought six.', { j: 5 }); });
    add(T, G, 'cr:break', 'Take a break from the internet', 'It will still be there.', {}, () => { k.fatigue = clamp(k.fatigue - 45); return R('You looked at a tree. It did not ask you to subscribe.', { j: 6, h: 1 }); });
    quit('You posted a goodbye video. The top comment was "who?"');
  }
  if (k.type === 'politician') {
    const next = k.office + 1;
    add(T, G, 'pol:rally', 'Hold a rally', 'Wave at the back row.', {}, () => { const d = chance(s, clamp(.45 + s.stats.charm / 220, .3, .9)) ? int(s, 3, 7) : -4; k.approval = clamp(k.approval + d); return R(d > 0 ? `They chanted your name, nearly correctly. Approval is ${Math.round(k.approval)}%.` : `The microphone screamed and so did a baby. Approval is ${Math.round(k.approval)}%.`, { j: d > 0 ? 3 : -3 }); });
    add(T, G, 'pol:fund', 'Raise campaign money', 'Dinner with people who own dinner.', {}, () => { const m = Math.round(range(s, 2500, 9000) * (1 + s.fame / 9 + k.office * 2.2)); k.chest += m; return R(`You raised ${money(s, m)} for your campaign.`, { j: -1 }); });
    add(T, G, 'pol:listen', 'Meet the locals', 'It is mostly about bins.', {}, () => { k.approval = clamp(k.approval + int(s, 1, 4)); return R('You talked about bins for three hours, and you now have opinions about bins.', { k: 2 }); });
    if (next <= 5) add(T, G, 'pol:run', `Run for: ${OFFICE[next].toLowerCase()}`, `Needs ${money(s, campaignCost[next - 1])} in the campaign fund. You have ${money(s, k.chest)}.`, { days: 3, why: k.chest < campaignCost[next - 1] ? 'Not enough campaign money' : s.ran === s.age ? 'One election a year is plenty' : k.office > 0 && k.term < 2 ? 'You have only just taken office' : '' }, () => { s.ran = s.age; k.chest -= campaignCost[next - 1]; sys(s, 'campaign', { target: next }); return { quiet: true }; });
    quit('You gave the megaphone to a grateful child.');
  }
  if (k.type === 'business') {
    add(T, G, 'biz:better', 'Improve the product', 'Costs company money.', { why: k.cash < 6000 ? 'The company needs more cash' : '' }, () => { k.cash -= 6000; k.quality = clamp(k.quality + int(s, 6, 12)); return R(`Quality is now ${k.quality} of 100.`, { w: 1 }); });
    add(T, G, 'biz:ads', 'Advertise', 'Costs company money.', { why: k.cash < 5000 ? 'The company needs more cash' : '' }, () => { k.cash -= 5000; const good = chance(s, .75); k.brand = clamp(k.brand + (good ? int(s, 6, 13) : 1)); return R(good ? 'People hum your jingle against their will.' : 'The poster was printed upside down.'); });
    add(T, G, 'biz:hire', 'Hire someone', `${k.staff} staff now. More staff can serve more customers.`, { days: 0, why: k.staff >= 60 ? 'You have run out of chairs' : '' }, () => { k.staff++; return R(`You now have ${k.staff} staff.`); });
    add(T, G, 'biz:fire', 'Let someone go', 'Lower costs, sad cake.', { days: 0, why: k.staff <= 1 ? 'You are the only one left' : '' }, () => { k.staff--; return R('There was a cake. Nobody ate it.', { j: -3, k: -2 }); });
    for (const [id, l] of [['low', 'Low prices'], ['mid', 'Fair prices'], ['high', 'High prices']]) add(T, 'Pricing', 'biz:p:' + id, l, { low: 'Sell more, earn less on each.', mid: 'A bit of both.', high: 'Only works with good quality.' }[id], { days: 0, why: k.price === id ? 'This is your current pricing' : '' }, () => { k.price = id; return R(`Pricing: ${l.toLowerCase()}.`); });
    add(T, G, 'biz:put', 'Put 10% of your cash in', 'From your account to the company.', { days: 0, why: s.money < 1000 ? 'You have too little cash' : '' }, () => { const m = Math.round(s.money * .1); s.money -= m; k.cash += m; return R(`You moved ${money(s, m)} into the company.`); });
    quit('The new owners have already changed the font.');
  }
}

function body(s, add, a, adult) {
  const T = 'do';
  if (a >= 5) {
    add(T, 'Mind and body', 'run', a < 13 ? 'Run around outside' : 'Go for runs', 'Free, and only slightly awful.', { why: s.conditions.some((c) => c.id === 'fracture') ? 'Not with a broken bone' : '' }, () => R('You ran until a snail overtook you, then ran a little more.', { h: 2.5, fit: 4, j: 1, spo: 1 }));
    add(T, 'Mind and body', 'read', 'Read a book', 'From the library.', {}, () => R(pick(s, ['You read a history of bridges. You now look at bridges differently.', 'You read a mystery and guessed the ending. It was not the ending.', 'You read poetry on a bus and felt mysterious.']), { w: 2.5, j: 1 }));
  }
  if (a >= 12) add(T, 'Mind and body', 'meditate', 'Meditate', 'Sit. Breathe. Do not think about lunch.', {}, () => R(chance(s, .7) ? 'For eleven seconds your mind was completely clear.' : 'You thought about lunch.', { j: 4, g: 2, h: .5 }));
  if (a >= 14) add(T, 'Mind and body', 'gym', 'Train at the gym', 'Heavy things, up and down.', { cost: adult ? 240 : 40, why: s.conditions.some((c) => c.id === 'fracture') ? 'Not with a broken bone' : '' }, () => R('You lifted it. You put it down. You told people.', { h: 3, fit: 7, ch: 1.2, spo: 1, cond: ['back', a > 40 ? .03 : .004] }));
  if (a >= 12) add(T, 'Mind and body', 'style', 'New haircut and clothes', 'A small reinvention.', { cost: adult ? 140 : 25 }, () => chance(s, .8) ? R('It suits you. Even the mirror nodded.', { ch: 2, j: 3 }) : R('The hairdresser said "oh" halfway through.', { ch: -2, j: -4 }));
  if (a >= 8) {
    const lesson = (id, l, sk) => add(T, 'Lessons', 'les:' + id, l, `Skill: ${Math.round(s.skills[{ act: 'acting', mus: 'music', spo: 'sport' }[sk]])} of 100.`, { cost: adult ? 220 : 20 }, () => R({ act: 'You cried on command and could not stop.', mus: 'You played a whole tune. The dog left, but slowly.', spo: 'You practised until it stopped looking like an accident.' }[sk], { [sk]: int(s, 3, 7), ...(sk === 'spo' ? { fit: 2 } : {}) }));
    lesson('act', 'Acting lesson', 'act'); lesson('mus', 'Music lesson', 'mus'); lesson('spo', 'Sports coaching', 'spo');
  }
  // Health
  const H = 'Health';
  const cost = careCost(s, 150);
  if (a >= 5) add(T, H, 'checkup', 'Have a check-up', 'Finds small problems early.', { cost: adult ? cost : 0 }, () => { const w = s.conditions.length; return R(w ? 'The doctor listed what is wrong. See the treatment buttons.' : 'All clear. The doctor gave you a sticker, for bravery.', { h: 2, j: 1 }); });
  for (const c of s.conditions) {
    const d = CONDITION[c.id];
    if (d.kind === 'addiction') { add(T, H, 'rehab:' + c.id, `Get help with ${d.name}`, 'Groups and programmes work better with support around you.', { days: 2 }, () => { sys(s, 'rehab', { id: c.id, name: d.name }); return { quiet: true }; }); continue; }
    const tried = c.tried === a, treat = (id, label, desc, p, price) => add(T, H, `${id}:${c.id}`, label, desc, { cost: adult ? careCost(s, price) : 0, why: tried ? 'You already had treatment this year' : '' }, () => { c.tried = a; if (chance(s, p)) { DO.cure(s, c.id); return R(`Treatment worked. You have recovered from ${d.name}.`, { h: 6, j: 6 }); } return R(`You are still living with ${d.name}. You can try again next year.`, { j: -2, h: 1 }); });
    treat('treat', `See a doctor about ${d.name}`, 'The first place to go.', d.gp, Math.max(80, d.cost * .15));
    treat('spec', `See a specialist about ${d.name}`, 'Better odds, bigger bill.', d.spec, d.cost);
  }
  if (a >= 12) add(T, H, 'therapy', 'Talk to a therapist', 'A quiet room and good questions.', { cost: adult ? careCost(s, 700) : 0 }, () => { const m = s.conditions.find((c) => CONDITION[c.id].kind === 'mental'); if (m && chance(s, .4)) { DO.cure(s, m.id); return R(`Something shifted. You feel free of ${CONDITION[m.id].name}.`, { j: 10, g: 4 }); } return R('You said the thing you had been stepping around. It was smaller out loud.', { j: 6, g: 3 }); });
  if (adult) for (const [id, l, c, g] of [['teeth', 'teeth straightening', 4000, 5], ['nose', 'nose job', 9000, 8], ['lift', 'facelift', 16000, 11], ['hair', 'hair transplant', 7000, 6]]) add(T, 'Cosmetic surgery', 'cut:' + id, cap(l), 'There are risks.', { days: 0, why: s.cut === a ? 'One procedure a year' : '' }, () => { s.cut = a; sys(s, 'surgery', { name: l, cost: c, gain: g }); return { quiet: true }; });
  // Fun
  const F = 'Out and about';
  if (a >= 5) add(T, F, 'film', 'See a film', 'With an unreasonable amount of popcorn.', { cost: a < 13 ? 0 : 15 }, () => R('It was the sequel to a sequel. You loved it.', { j: 4 }));
  if (a >= 12) add(T, F, 'volunteer', 'Volunteer', 'Soup kitchen, shelter or beach clean.', { days: 2 }, () => { s.counts.volunteer = (s.counts.volunteer || 0) + 1; return R(pick(s, ['You served soup to ninety people and learned ten names.', 'You picked up litter and found a single, perfect marble.']), { j: 4, k: 7 }); });
  if (adult) {
    add(T, F, 'donate', 'Give 5% of your cash to charity', 'Quietly, or not.', { days: 0, why: s.money < 1000 ? 'You have too little cash' : s.gave === a ? 'You already gave this year' : '' }, () => { s.gave = a; const m = Math.round(s.money * .05); s.money -= m; s.counts.donated = (s.counts.donated || 0) + m; return R(`You gave away ${money(s, m)}.`, { j: 3, k: 8 }); });
    for (const t of TRIPS) add(T, 'Travel', 'trip:' + t.id, t.name, 'A proper break.', { cost: t.cost, days: t.days || 2 }, () => { s.counts.trips = (s.counts.trips || 0) + 1; if (chance(s, .12)) return R('Your luggage had a lovely time in another country. You wore a borrowed poncho.', { j: 2 }); const m = partner(s); if (m) m.bond = clamp(m.bond + 5); return R(`${t.name}: exactly what you needed.`, { j: t.joy, h: t.h || 0 }); });
    add(T, F, 'night', 'Go out dancing', 'Your knees will send a message.', { cost: 60 }, () => { s.counts.nights = (s.counts.nights || 0) + 1; return chance(s, .8) ? R('You danced next to a stranger in perfect silence and perfect time.', { j: 6, h: -1, cond: ['drink', .012] }) : R('You lost a shoe and an argument with a taxi.', { j: -3, h: -2, cond: ['drink', .02] }); });
    if (s.stats) add(T, F, 'lottery', 'Buy a lottery ticket', 'The odds are terrible. That is the business model.', { cost: 20, days: 0, why: (s.lotto || 0) >= 3 && s.lottoAge === a ? 'Three a year is enough' : '' }, () => { s.lotto = s.lottoAge === a ? s.lotto + 1 : 1; s.lottoAge = a; if (chance(s, .00004)) { s.flags.jackpot = true; const m = int(s, 4, 30) * 1e6; log(s, `You won the lottery: ${money(s, m)}!`, 1); return R(`Your numbers came up. All of them. ${money(s, m)}.`, { m, j: 25 }); } if (chance(s, .06)) return R('A small win. You bought a very nice cheese.', { m: 90, j: 3 }); return R('Not a single number. Impressive, in a way.', { j: -1 }); });
    for (const b of [100, 1000, 10000]) add(T, 'Casino', 'casino:' + b, `Bet ${money(s, b)}`, 'Over or under seven. The house has the edge.', { cost: 0, why: s.money < b ? 'You do not have that much' : '' }, () => { sys(s, 'dice', { bet: b }); return { quiet: true }; });
  }
  // Papers
  const L = 'Paperwork', test = (id, name, c, min, extra = '') => { if (a >= min && !s.licences[id]) add(T, L, 'lic:' + id, `Take the ${name} test`, 'Three questions, two to pass.', { cost: c, why: extra }, () => { sys(s, 'exam', { lic: id, licName: name, n: 1, right: 0, q: sample(s, QUIZ.map((_, i) => i), 3) }); return { quiet: true }; }); };
  test('car', 'driving', 80, 17); test('boat', 'boat licence', 600, 18); test('pilot', "pilot's licence", 12000, 21, s.stats.wits < 50 ? 'Needs 50 smarts' : '');
  if (adult) add(T, L, 'emigrate', 'Move to another country', 'A new passport photo, sadly.', { days: 2, cost: 2500 }, () => { sys(s, 'move', { opts: sample(s, COUNTRY_IDS.filter((c) => c !== s.country), 5) }); return { quiet: true }; });
}

function crime(s, add, a) {
  for (const [id, c] of Object.entries(CRIMES)) if (a >= c.min) add('do', 'Bad ideas', 'crime:' + id, c.name, `Chance of getting away with it: ${Math.round(crimeOdds(s, c) * 100)}%.${a >= 18 ? ` Up to ${c.years[1]} years inside.` : ''}`, { why: c.job && !s.job ? 'You need a job to steal from' : s.did === a + id ? 'Not twice in one year' : '' }, () => { s.did = a + id; return { done: commit(s, id, sys) }; });
}

function prison(s, add) {
  const p = s.prison, T = 'path', G = 'Inside';
  add(T, G, 'in:gym', 'Use the yard', 'Laps, clockwise.', {}, () => R('You did laps with a man who used to be a clown.', { h: 3, fit: 5 }));
  add(T, G, 'in:read', 'Work through the library', 'It has nine books. Eight have endings.', {}, () => R('You read the one without an ending and wrote your own.', { w: 3, j: 1 }));
  add(T, G, 'in:work', 'Work in the laundry', 'Good for your record.', {}, () => { p.conduct = clamp(p.conduct + 9); return R('You folded four hundred sheets. Conduct improved.', { m: 180, g: 1 }); });
  add(T, G, 'in:friend', 'Make a friend', 'Everyone has a story.', { why: living(s, 'friend').length >= 8 ? 'You have enough friends' : '' }, () => { if (chance(s, .7)) { DO.newFriend(s); return R(`You and ${s.people[s.people.length - 1].first} play cards for biscuits.`, { j: 5 }); } return R('You sat at the wrong table. You will not do that again.', { h: -4, j: -4 }); });
  add(T, G, 'in:trouble', 'Cause trouble', 'It passes the time.', {}, () => { p.conduct = clamp(p.conduct - 15); return chance(s, .5) ? R('You started a food fight and became briefly beloved.', { j: 7 }) : R('You spent a week alone with your thoughts, who were not impressed.', { j: -6, h: -3 }); });
  if (!s.edu.includes('hs')) add(T, G, 'in:study', 'Study for a diploma', 'Takes about three sessions.', { days: 2 }, () => { p.studied++; if (p.studied >= 3) { s.edu.push('hs'); s.flags.lateDiploma = true; s.hsGrades = Math.max(55, s.hsGrades || 0); return R('You passed the exam in a room with bars on the windows. It counts just the same.', { j: 12, w: 4, g: 5 }); } return R('Algebra, with a pencil you had to give back.', { w: 2 }); });
  for (const c of Object.values(CREDS)) if (c.kind === 'inside' && !s.creds.includes(c.id)) add(T, 'Learn a trade', 'in:learn:' + c.id, c.name, `Two sessions. Opens: ${c.jobs.slice(0, 3).map((j) => JOB[j].ranks[0].toLowerCase()).join(', ')}, record or not.`, { days: 2 }, () => {
    const n = s.counts['learn_' + c.id] = (s.counts['learn_' + c.id] || 0) + 1; p.conduct = clamp(p.conduct + 4);
    if (n < 2) return R('You did the first half. The teacher has seen worse, and said so warmly.', { g: 2, j: 2 });
    s.creds.push(c.id); return R(`You earned it: ${c.name.toLowerCase()}. It says your name and nothing about the building.`, { j: 9, g: 5, w: 2 });
  });
  add(T, 'Getting out', 'in:appeal', 'Appeal your conviction', 'A new lawyer and an old argument.', { cost: 5000, days: 2, why: p.served - p.appealed < 2 ? 'You must wait two years between appeals' : p.charge === 'escape from custody' ? 'There is little to argue about' : '' }, () => { p.appealed = p.served; if (chance(s, .2 + s.stats.wits / 700)) { release(s, 'Your conviction was overturned on appeal. You are free.'); s.record.pop(); s.counts.appeals = (s.counts.appeals || 0) + 1; return R('Three judges agreed with you. You are free.'); } return R('The appeal was turned down in a single paragraph.', { j: -6 }); });
  add(T, 'Getting out', 'in:parole', 'Ask for parole', `Conduct: ${Math.round(p.conduct)} of 100.`, { why: p.served < p.years / 2 ? 'You must serve half of your sentence first' : p.asked === p.served ? 'You already asked this year' : '' }, () => { p.asked = p.served; if (chance(s, clamp((p.conduct - 25) / 80, .02, .85))) { release(s, 'You were granted parole and walked out early.'); return R('The board said yes. Somebody handed you a bag with your old shoes in it.'); } return R('The board said not yet.', { j: -5 }); });
  add(T, 'Getting out', 'in:escape', 'Plan an escape', 'A dice game. If you are caught, your sentence grows.', { days: 2, why: s.tried === s.age ? 'The guards are watching you this year' : '' }, () => { s.tried = s.age; startEscape(s); return { quiet: true }; });
}

function wealth(s, add) {
  const T = 'money';
  for (const [id, l] of Object.entries(LIFESTYLE)) add(T, 'Lifestyle', 'life:' + id, l.name, { frugal: 'Low bills, a bit joyless.', normal: 'Sensible spending.', lavish: 'High bills, happier days.' }[id], { days: 0, why: s.lifestyle === id ? 'This is how you live now' : '' }, () => { s.lifestyle = id; return R(`Lifestyle: ${l.name.toLowerCase()}.`); });
  for (const f of [25, 50, 100]) {
    add(T, 'Savings', 'save:' + f, `Save ${f}% of your cash`, 'Earns 2.5% a year.', { days: 0, why: s.money < 100 ? 'No cash to save' : '' }, () => { const m = Math.floor(s.money * f / 100); s.money -= m; s.savings += m; return R(`You saved ${money(s, m)}.`); });
    add(T, 'Savings', 'draw:' + f, `Take out ${f}%`, 'Back to your account.', { days: 0, why: s.savings < 1 ? 'Your savings are empty' : '' }, () => { const m = Math.floor(s.savings * f / 100); s.savings -= m; s.money += m; return R(`You took out ${money(s, m)}.`); });
  }
  for (const k of STOCKS) {
    const q = s.stocks[k.id] || 0, v = q * s.prices[k.id], ch = Math.round((s.moves[k.id] || 0) * 100), info = `Last year ${ch >= 0 ? '+' : ''}${ch}%. You hold ${money(s, v)}.`;
    for (const f of [10, 50]) add(T, 'Shares: ' + k.name, `buy:${k.id}:${f}`, `Buy with ${f}% of cash`, info, { days: 0, why: s.money < 200 ? 'You have too little cash' : '' }, () => { const m = Math.floor(s.money * f / 100); s.money -= m; s.stocks[k.id] = q + m / s.prices[k.id]; return R(`You bought ${money(s, m)} of ${k.name}.`); });
    add(T, 'Shares: ' + k.name, `sell:${k.id}`, 'Sell all', info, { days: 0, why: v < 1 ? 'You hold none' : '' }, () => { s.money += Math.round(v); s.stocks[k.id] = 0; return R(`You sold for ${money(s, v)}.`); });
  }
  s.homes.forEach((h, i) => {
    const n = HOME[h.type].name, g = `${n} ${h.quirk}`;
    add(T, g, 'h:sell:' + i, 'Sell', `Worth ${money(s, h.value)}. Mortgage ${money(s, h.owed)}. Condition ${h.cond} of 100.`, { days: 0 }, () => { const got = Math.round(h.value * (.88 + h.cond / 900)) - h.owed; s.homes.splice(i, 1); s.money += got; log(s, `You sold your ${n.toLowerCase()}.`); return R(`After the mortgage and the fees you got ${money(s, got)}.`); });
    add(T, g, 'h:fix:' + i, 'Renovate', 'Raises condition and value.', { cost: Math.round(h.value * .05), why: h.cond >= 95 ? 'It is already lovely' : '' }, () => { h.cond = clamp(h.cond + 35); h.value = Math.round(h.value * range(s, 1.02, 1.1)); return R('There is dust in places dust should not reach, but it looks wonderful.', { j: 4 }); });
    add(T, g, 'h:let:' + i, h.let ? 'Move back in' : 'Rent it out', h.let ? 'End the tenancy.' : 'Earn rent. You live elsewhere.', { days: 0 }, () => { h.let = !h.let; return R(h.let ? 'You found a tenant with excellent references and a drum kit.' : 'You are home again.'); });
    if (h.owed > 0) add(T, g, 'h:pay:' + i, 'Pay 10% off the mortgage', 'Owe less, sooner.', { days: 0, cost: Math.ceil(Math.min(h.owed, Math.max(1000, h.owed * .1))) }, () => { h.owed = Math.max(0, h.owed - Math.ceil(Math.min(h.owed, Math.max(1000, h.owed * .1)))); return R(h.owed ? `You still owe ${money(s, h.owed)}.` : 'It is all yours, every creaking inch.', { j: h.owed ? 0 : 10 }); });
  });
  const income = (s.job ? s.job.pay : 0) + (s.pension || 0) + (s.special && s.special.pay ? s.special.pay : 0);
  s.homeMarket.forEach((h, i) => {
    const t = HOME[h.type], dep = Math.round(h.price * .15), g = 'Homes for sale', full = s.homes.length >= 5 ? 'Five homes is enough' : '';
    const own = (owed) => { s.homes.push({ type: h.type, quirk: h.quirk, value: h.price, owed, pay: Math.round(owed * .068), cond: h.cond, let: false }); s.homeMarket.splice(i, 1); s.counts.homes = (s.counts.homes || 0) + 1; log(s, `You bought a home: ${t.name.toLowerCase()} ${h.quirk}.`, 1); return R('You were handed the keys and a list of things that do not work.', { j: 6 + t.joy }); };
    add(T, g, 'home:cash:' + i, `${t.name}: buy outright`, `${cap(h.quirk)}. ${money(s, h.price)}. Condition ${h.cond} of 100.`, { cost: h.price, why: full }, () => own(0));
    const why = full || (s.credit > 0 ? `Your credit is damaged for ${s.credit} more years` : income * 5 < h.price - dep ? 'Your income is too low for this mortgage' : '');
    add(T, g, 'home:mort:' + i, `${t.name}: mortgage`, `Deposit ${money(s, dep)}, then about ${money(s, (h.price - dep) * .068)} a year.`, { cost: dep, why }, () => own(h.price - dep));
  });
  s.cars.forEach((c, i) => {
    const n = CAR[c.type].name;
    add(T, 'Your vehicles', 'c:drive:' + i, `Take a trip: ${n.toLowerCase()}`, `Worth ${money(s, c.value)}. Condition ${c.cond} of 100.`, {}, () => c.cond < 25 && chance(s, .5) ? R('It broke down in front of everyone you know.', { j: -4 }) : R('Windows down, bad singing, good road.', { j: 2 + CAR[c.type].joy }));
    add(T, 'Your vehicles', 'c:fix:' + i, `Service: ${n.toLowerCase()}`, 'Fewer breakdowns.', { cost: Math.round(200 + c.value * .03), why: c.cond >= 95 ? 'It is in top shape' : '' }, () => { c.cond = clamp(c.cond + 30); return R('The mechanic sucked air through their teeth, then fixed it.'); });
    add(T, 'Your vehicles', 'c:sell:' + i, `Sell: ${n.toLowerCase()}`, `Worth ${money(s, c.value)}.`, { days: 0 }, () => { s.cars.splice(i, 1); const m = Math.round(c.value * .92); s.money += m; return R(`You sold it for ${money(s, m)}.`); });
  });
  s.carMarket.forEach((c, i) => {
    const t = CAR[c.type], lic = t.lic || 'car';
    add(T, 'Vehicles for sale', 'car:' + i, t.name, `Condition ${c.cond} of 100.`, { cost: c.price, days: 0, why: !s.licences[lic] ? 'You need the right licence' : s.cars.length >= 6 ? 'The street is full' : '' }, () => { s.cars.push({ type: c.type, value: c.price, cond: c.cond }); s.carMarket.splice(i, 1); s.counts.cars = (s.counts.cars || 0) + 1; return R(`You bought a ${t.name.toLowerCase()} and sat in it for a while, just sitting.`, { j: 3 + t.joy }); });
  });
  for (const m of [5000, 25000, 100000]) add(T, 'Loans', 'loan:' + m, `Borrow ${money(s, m)}`, 'Eight years at 9% interest.', { days: 0, why: s.credit > 0 ? 'Your credit is damaged' : s.loans.filter((l) => l.type === 'bank').length >= 2 ? 'You already have two loans' : income * 1.2 < m ? 'Your income is too low' : '' }, () => { s.money += m; s.loans.push({ type: 'bank', left: m, rate: .09, pay: Math.round(m * .181) }); return R(`The bank lent you ${money(s, m)} and a branded pen.`); });
  s.loans.forEach((l, i) => add(T, 'Loans', 'repay:' + i, `Pay off the ${l.type === 'student' ? 'student' : 'bank'} loan`, `${money(s, l.left)} left.`, { days: 0, cost: l.left }, () => { s.loans.splice(i, 1); return R('You are free of that one. The bank sent a card.', { j: 8 }); }));
}

