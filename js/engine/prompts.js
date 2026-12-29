// System prompts: decisions the engine itself raises (offers, trials, weddings and so on).
// Same shape as data events: { title, text(s,c), choices(s,c) } where a choice is
// [label, outcomes, { cost, need, mini }] and an outcome is [weight, text, effects].
// `mini` on the prompt ({ type, level } or a function) names a mini-game; { mini: true } marks the choices it can be played for.
import { COUNTRY, COUNTRIES } from '../data/countries.js';
import { MAJORS, GRAD, JOB } from '../data/jobs.js';
import { QUIZ } from '../data/assets.js';
import { APPRENTICE, CREDS } from '../data/routes.js';
import { chance, int, pick, range, sample } from './rng.js';
import { cap, clamp, fx, living, log, money, partner, person, relName } from './util.js';
import { enrol, fundingOptions, gradFee, studentLoan, tradeFee, uniFee } from './school.js';
import { hire, jobTitle, missing, pensionFor, postTitle, promote, retire } from './jobs.js';
import { auditionOdds, campaignCost, OFFICE, TIERS, TIER_PAY, voteOdds, athleteLevel, startSpecial } from './special.js';
import { CRIMES, LAWYERS, careCost, jail, verdictOdds } from './crime.js';
import { makePerson, firstName, jobOf } from './people.js';

export function sys(s, id, c = {}, front = false) {
  const p = { id: 'sys_' + id, c };
  if (front) s.pending.unshift(p); else s.pending.push(p);
}
const ok = (label, text, e = {}) => [label, [[1, text, e]]];

const INTERVIEW = [
  ['"Tell us about a weakness."', [['Name a real one and how you handle it', 'wits', 10], ['"I care too much"', 'charm', -4], ['Weep softly', 'charm', -25]]],
  ['"Why do you want this job?"', [['Talk about the work itself', 'wits', 8], ['Praise the interviewer\'s shoes', 'charm', 3], ['"Rent."', 'charm', -8]]],
  ['"Where do you see yourself in five years?"', [['Growing in the role', 'wits', 6], ['In your chair', 'charm', -3], ['Describe a dream you had about otters', 'charm', -9]]],
  ['"How do you deal with difficult colleagues?"', [['Listen first, then talk', 'charm', 10], ['Avoid them until one of us retires', 'wits', -8], ['Win them over with baking', 'charm', 5]]],
  ['"There is a gap in your history. What happened?"', [['Explain it plainly', 'wits', 7], ['"Classified."', 'charm', -5], ['Blame a goose', 'charm', -2]]],
];
const BILLS = [
  ['Free bus travel', 'Commuters love it. The treasury does not.', 9, -4], ['A tax on second homes', 'Popular on the street, unpopular at the golf club.', 6, -7],
  ['Longer school holidays', 'Children cheer. Parents stare.', 4, -6], ['A ban on leaf blowers', 'A surprisingly emotional debate.', 7, -5],
  ['Cuts to the library budget', 'It balances the books by removing them.', -9, 5], ['A new hospital wing', 'Costly, useful and slow.', 8, -3],
  ['A giant statue of a potato', 'It honours local farming, allegedly.', 3, -8], ['A higher minimum wage', 'Workers are pleased. Some owners are not.', 7, -5],
];
const GOLD = { none: 0, simple: 600, nice: 4500, absurd: 38000 };

export const SYS = {
  funeral: {
    title: 'A funeral',
    text: (s, c) => { const p = person(s, c.who); return `It is time to say goodbye to ${p.first}, your ${relName(p)}.`; },
    choices: () => [
      ['Give a speech', [[(s) => 40 + s.stats.wits / 2, 'You told the story about the caravan. People laughed and cried in the right places.', { j: -2, k: 3 }], [25, 'Your voice gave out halfway, and someone held your hand until it was over.', { j: -5, k: 2 }]]],
      ok('Sit quietly at the back', 'You sat with your own memories. That counts too.', { j: -5 }),
      ok('Stay away', 'You could not face it. The day passed very slowly.', { j: -8, k: -3 }),
    ],
  },
  leaving: {
    title: 'School is over',
    text: () => 'The gates close behind you for the last time. What now?',
    choices: (s) => {
      const out = [];
      if (s.hsGrades >= 45) out.push(['Apply to university', [[1, 'You filled in the forms and only cried once.', { do: 'pickMajor' }]]]);
      out.push(ok('Learn a trade', 'You like it when things click, turn or hold up a roof.', { do: 'tradePick' }));
      out.push(ok('Find an apprenticeship', 'The school has a noticeboard, and the noticeboard has a phone number.', { do: 'placements' }));
      out.push(ok('Look for work', 'You put on a shirt with a collar and opened the job listings.', { g: 3 }));
      out.push(ok('Take a year off', 'You learned three chords and how to do laundry.', { j: 8, mus: 3 }));
      return out;
    },
  },
  major: {
    title: 'Choose a subject',
    text: (s) => `The university in ${s.city} has room for you. What will you study?`,
    choices: (s, c) => c.opts.map((m) => ok(MAJORS[m], `You signed up for ${MAJORS[m]}.`, { do: 'funding', arg: m })).concat([ok('Change your mind', 'You put the forms in a drawer.', {})]),
  },
  fund: {
    title: 'Paying for it',
    text: (s, c) => c.prog ? `Fees for ${GRAD[c.prog].name} are ${money(s, gradFee(s, c.prog))} a year for ${GRAD[c.prog].years} years.` : `Tuition is ${money(s, uniFee(s))} a year for four years.`,
    choices: (s, c) => {
      const fee = c.prog ? gradFee(s, c.prog) : uniFee(s), years = c.prog ? GRAD[c.prog].years : 4;
      const go = (how) => ({ do: 'startUni', arg: how });
      return fundingOptions(s, fee, years).map((o) => {
        if (o.id === 'free') return [o.label, [[1, 'You enrolled. The lecture hall smells of coffee and ambition.', go('free')]]];
        if (o.id === 'scholar') return [o.label, [[55, 'You won a scholarship. Every fee is covered.', { ...go('scholar'), j: 8 }], [45, 'The scholarship went to a cellist who also builds bridges.', { j: -4, do: 'askFund', arg: c }]]];
        if (o.id === 'parents') return [o.label, [[1, 'Your family agreed to pay, and will mention it at every dinner.', { ...go('parents'), j: 3 }]]];
        if (o.id === 'cash') return [o.label, [[1, 'You paid in full. Your account made a small whimper.', go('cash')]], { cost: o.cost }];
        return [o.label, [[1, 'You signed the loan papers without reading page nine.', go('loan')]]];
      }).concat([ok('Forget it', 'You decided against it.', {})]);
    },
  },
  interview: {
    title: 'Job interview', mini: (s, c) => ({ type: 'timing', level: c.pay > 80000 ? 3 : c.pay > 40000 ? 2 : 1 }),
    text: (s, c) => `${postTitle(c)}, ${money(s, c.pay)} a year${c.years ? `, then about ${money(s, c.goal)} once you qualify` : ''}. The interviewer asks: ${INTERVIEW[c.q][0]}`,
    choices: (s, c) => INTERVIEW[c.q][1].map(([label, stat, bonus]) => {
      const p = clamp(.5 + bonus / 40 + (s.stats[stat] - 50) / 180 + c.boost, .05, .95);
      return [label, [[p * 100, `They offered you the job. You are now working as: ${postTitle(c)}.`, { j: 7, do: 'hire', arg: c }], [100 - p * 100, pick({ rng: c.q * 7 + s.age }, ['They went with someone who had "more synergy".', 'They will keep your details on file, by which they mean a bin.', 'They chose the owner\'s nephew. He has a tie.']), { j: -4 }]]];
    }).concat([(() => { const p = clamp(.55 + c.boost, .1, .9) * 100; return ['Pause, then answer at exactly the right moment', [[p, `The pause was perfect. You are now working as: ${postTitle(c)}.`, { j: 8, do: 'hire', arg: c }], [100 - p, 'The pause went on for so long that they turned off the lights.', { j: -4 }]], { mini: true }]; })()]),
  },
  // Other ways into work
  tryout: {
    title: 'Show, do not tell', mini: (s, c) => ({ type: c.skill === 'sport' ? 'tap' : c.skill === 'music' ? 'memory' : 'timing', level: 2 }),
    text: (s, c) => `${postTitle(c)}, ${money(s, c.pay)} a year. Nobody has asked for a certificate. They have asked you to start.`,
    choices: (s, c) => { const p = clamp(.35 + (s.skills[c.skill] - 30) / 130, .2, .9) * 100; return [
      ['Give it everything', [[p, `There was a silence, and then a contract. You are now working as: ${postTitle(c)}.`, { j: 10, do: 'hire', arg: c }], [100 - p, 'You gave it everything. It turned out they had wanted about half.', { j: -5, g: 2 }]], { mini: true }],
      ['Play it safe', [[p * .85, `Solid, tidy, hired. You are now working as: ${postTitle(c)}.`, { j: 7, do: 'hire', arg: c }], [100 - p * .85, 'They called it "very correct", which is not a compliment here.', { j: -4 }]]],
      ok('Go home', 'You left before your name was called.', { j: -1 }),
    ]; },
  },
  bootcamp: {
    title: 'Basic training', mini: { type: 'tap', level: 2 },
    text: (s, c) => `A sergeant with no indoor voice is pointing at a wall. You are meant to be on the other side of it. ${postTitle(c)}, ${money(s, c.pay)} a year.`,
    choices: (s, c) => { const p = clamp(.45 + (s.stats.health - 50) / 110, .15, .92) * 100; return [
      ['Attack the obstacle course', [[p, 'Over, under, through. The sergeant nearly smiled. You are in.', { j: 8, h: 3, fit: 8, do: 'hire', arg: c }], [100 - p, 'The wall won. The wall always trains.', { j: -5, h: -3 }]], { mini: true }],
      ['Pace yourself', [[p * .92, 'You finished in the middle of the pack, where the sergeant could not see you. You are in.', { j: 5, fit: 5, do: 'hire', arg: c }], [100 - p * .92, 'You paced yourself into last place.', { j: -4 }]]],
      ok('Go home', 'You returned the boots. They had already moulded to somebody else.', { j: -1 }),
    ]; },
  },
  favour: {
    title: 'A good word',
    text: (s, c) => `${person(s, c.who).first} has spoken to the boss. There is a place for you: ${postTitle(c)}, ${money(s, c.pay)} a year.`,
    choices: (s, c) => [
      ok('Take the job', 'You are in. A few colleagues call you "the relative".', { rel: 4, j: 5, do: 'hire', arg: c }),
      ['Ask to be interviewed like anybody else', [[70, 'You earned it, and everybody saw you earn it. They added a little to the pay.', { j: 8, k: 3, g: 3, do: 'hire', arg: { ...c, pay: Math.round(c.pay * 1.1) } }], [30, 'You were interviewed like anybody else, and turned down like anybody else.', { j: -5, rel: -3 }]]],
      ok('Find your own way', 'You said thank you, and no thank you.', { g: 4 }),
    ],
  },
  offer: {
    title: 'An offer',
    text: (s, c) => `They want you: ${postTitle(c)}, ${money(s, c.pay)} a year. No application, no form, just a handshake.`,
    choices: (s, c) => [
      ok('Shake on it', `You start on Monday as: ${postTitle(c)}.`, { j: 9, do: 'hire', arg: c }),
      ['Ask for more money', [[clamp(35 + s.stats.charm / 2.5, 20, 85), 'They laughed, then paid it.', { j: 11, do: 'hire', arg: { ...c, pay: Math.round(c.pay * 1.18) } }], [45, 'They laughed, then left.', { j: -6 }]]],
      ok('Turn it down', 'You kept the business card, for the story.', { j: 1 }),
    ],
  },
  internship: {
    title: 'The internship', mini: { type: 'memory', level: 1 },
    text: (s, c) => `A summer place in ${c.field.toLowerCase()}. ${['The coffee order is for eleven people and three of them are lying about milk.', 'The filing system was designed by someone who has since fled.', 'Your supervisor has forgotten your name but remembers your shoes.'][c.q]}`,
    choices: (s, c) => { const p = clamp(.5 + ((s.school ? s.school.grades : 50) - 45) / 110, .2, .9) * 100, win = { do: 'interned', arg: c.field }; return [
      ['Remember every single detail', [[p, 'Not one mistake. They wrote you a letter of reference with adjectives in it.', { m: 1800, w: 2, j: 6, ...win }], [100 - p, 'You brought the director a hot chocolate with a straw. You were thanked for your time.', { j: -4 }]], { mini: true }],
      ['Write it all down', [[p * .95, 'Your notebook is now the filing system.', { m: 1500, w: 3, j: 4, ...win }], [100 - p * .95, 'You were so busy writing that nobody saw you do anything.', { j: -3 }]]],
      ok('Keep your summer', 'You lay on some grass and regret very little of it.', { j: 5 }),
    ]; },
  },
  tradepick: {
    title: 'Which trade?',
    text: () => 'The prospectus smells of sawdust. Each course opens real jobs and starts you one step up.',
    choices: (s, c) => c.opts.map((id) => ok(CREDS[id].name, `You ticked: ${CREDS[id].name.toLowerCase()}.`, { do: 'tradeFund', arg: id })).concat([ok('Change your mind', 'You put the prospectus under a wobbly table. Practical already.', {})]),
  },
  tradefund: {
    title: 'Trade school',
    text: (s, c) => `${CREDS[c.id].name}: ${CREDS[c.id].years === 1 ? 'one year' : CREDS[c.id].years + ' years'} at ${money(s, tradeFee(s, c.id))} a year.${s.job ? ' You would leave your job.' : ''}`,
    choices: (s, c) => { const fee = tradeFee(s, c.id) * CREDS[c.id].years; return [
      ['Pay in full', [[1, 'You paid, and were handed a pair of enormous gloves.', { j: 3, do: 'startTrade', arg: { id: c.id, how: 'cash' } }]], { cost: fee }],
      ok('Take a small student loan', 'You signed for the loan with a carpenter\'s pencil.', { do: 'startTrade', arg: { id: c.id, how: 'loan' } }),
      ok('Not now', 'You went home and took apart a toaster, to keep the dream alive.', {}),
    ]; },
  },
  placement: {
    title: 'The noticeboard',
    text: () => 'Three employers will take a school leaver with no experience and train them properly. The pay is small until you qualify.',
    choices: (s, c) => c.opts.map((o) => ok(`${JOB[o.job].ranks[Math.min(1, JOB[o.job].ranks.length - 1)]}: ${money(s, o.pay)}, later ${money(s, o.goal)}`, `You start on Monday as: ${postTitle(o)}.`, { j: 6, do: 'hire', arg: o })).concat([ok('None of these', 'You took a photo of the noticeboard and never looked at it again.', {})]),
  },
  roadtest: {
    title: 'The practical test', mini: (s, c) => c.lic === 'pilot' ? { type: 'memory', level: 3 } : { type: 'timing', level: 2 },
    text: (s, c) => c.lic === 'pilot' ? 'The examiner reads out eleven checks in one breath and nods at the switches.' : 'You passed the questions. Now the examiner points at a gap between two very expensive cars. "In there, please."',
    choices: (s, c) => { const p = clamp((c.lic === 'pilot' ? .72 : .78) + (s.stats.wits - 50) / 300, .4, .95) * 100, win = { j: 7, do: 'licence', arg: c.lic }, lose = { j: -5, do: 'failedTest', arg: c.licName }; return [
      [c.lic === 'pilot' ? 'Do the checks from memory' : 'Reverse in, in one go', [[p, 'Perfect. The examiner checked twice and wrote "hm!".', win], [100 - p, 'There was a small noise. It was an expensive small noise.', lose]], { mini: true }],
      ['Take it slowly and carefully', [[p, 'It took four minutes, but nobody could fault it. You passed.', win], [100 - p, 'You ran out of time, and then out of road.', lose]]],
    ]; },
  },
  getaway: {
    title: 'It went wrong', mini: { type: 'reaction', level: 2 },
    text: () => 'A torch, a shout, and a firm hand reaching for your shoulder.',
    choices: (s, c) => { const p = clamp(.16 + (s.stats.health - 50) / 250 + (s.hidden.fit - 50) / 300, .05, .4) * 100, caught = { do: 'arrest', arg: c.crime }; return [
      ['Run the moment they blink', [[p, 'You ran until your lungs wrote a complaint. Nobody followed. You came away with nothing except your freedom.', { j: 2, h: -2, count: 'getaways' }], [100 - p, 'You ran directly into a second officer, who said "oof".', { h: -3, ...caught }]], { mini: true }],
      ok('Put your hands up', 'You went quietly. The officer said it made a nice change.', { k: 2, ...caught }),
    ]; },
  },
  audition: {
    title: 'Audition', mini: (s, c) => ({ type: 'memory', level: Math.min(3, 1 + Math.floor(c.role.size / 2)) }),
    text: (s, c) => `${c.role.kind}: "${c.role.title}". Three people sit behind a table with one shared sandwich. "Whenever you are ready."`,
    choices: (s, c) => { const p = auditionOdds(s, c.role) * 100, win = { do: 'gotRole', arg: c.role }; return [
      ['Do the whole speech from memory', [[p, 'The sandwich was put down. The part is yours.', { j: 7, act: 1, ...win }], [100 - p, 'You forgot a line and replaced it with a shopping list. They said "thank you" in the voice that means "next".', { j: -4, act: 1 }]], { mini: true }],
      ['Read it from the page', [[p, 'You held the page like you did not need it. The part is yours.', { j: 5, ...win }], [100 - p, 'They said "thank you" in the voice that means "next".', { j: -4, act: 1 }]]],
      ok('Leave quietly', 'You bowed, for some reason, and left.', { j: -1 }),
    ]; },
  },
  retire: {
    title: 'Time to stop?',
    text: (s) => `You have worked for ${s.workYears} years. You could retire on ${money(s, pensionFor(s))} a year.`,
    choices: () => [ok('Retire', 'You cleared your desk and found a sandwich from another decade.', { do: 'retire' }), ok('Keep working', 'You are not done yet.', { g: 2 }), ok('Keep working and stop asking', 'You told them to stop asking.', { g: 2, flag: 'askedRetire' })],
  },
  // Romance
  date: {
    title: 'A date',
    text: (s, c) => `${c.first}, ${c.age}. Works as: ${c.job}. ${c.bio}`,
    choices: (s, c) => {
      const p = clamp(.45 + (s.stats.charm - 50) / 160 + (s.stats.joy - 50) / 400 + s.fame / 400, .1, .92);
      return [
        ['Suggest dinner', [[p * 100, `Dinner became dessert, and dessert became a long walk. You and ${c.first} are together.`, { j: 10, do: 'couple', arg: c }], [100 - p * 100, `${c.first} got a phone call from a very sick goldfish and had to leave.`, { j: -4 }]], { cost: 70 }],
        ['Suggest a walk', [[p * 85, `You talked until the street lights came on. You and ${c.first} are together.`, { j: 9, do: 'couple', arg: c }], [100 - p * 85, 'It rained sideways. The conversation did too.', { j: -3 }]]],
        ok('Politely pass', 'You wished each other well.', {}),
      ];
    },
  },
  ring: {
    title: 'The question',
    text: (s, c) => `You want to ask ${person(s, c.who).first} to marry you. Which ring?`,
    choices: (s, c) => {
      const p = person(s, c.who);
      const yes = (b) => clamp((p.bond + b - 25) / 65, .03, .97) * 100;
      const row = (label, id, b) => [`${label}`, [[yes(b), `${p.first} said yes before you finished the sentence.`, { j: 12, rel: 10, do: 'engage' }], [100 - yes(b), `${p.first} looked at the ring, then at the exit.`, { j: -14, rel: -18 }]], { cost: GOLD[id] }];
      return [row('A ring made from a bottle top', 'none', -8), row('A simple band', 'simple', 0), row('A handsome ring', 'nice', 7), row('A ring visible from space', 'absurd', 13), ok('Lose your nerve', 'You proposed ordering pizza instead.', { j: -2 })];
    },
  },
  wedding: {
    title: 'Wedding plans',
    text: (s, c) => `You and ${person(s, c.who).first} are engaged. How will you do it?`,
    choices: (s, c) => [
      ['Town hall, then sandwiches', [[1, 'Four guests, excellent sandwiches, zero regrets.', { j: 9, rel: 5, do: 'prenupAsk' }]], { cost: 300 }],
      ['A proper party', [[80, 'Your aunt won the dance floor. Everybody else was a runner-up.', { j: 13, rel: 8, do: 'prenupAsk' }], [20, 'The cake slid off the table during the speeches. People still talk about it, fondly.', { j: 8, rel: 6, do: 'prenupAsk' }]], { cost: 12000 }],
      ['Doves, fireworks, a string quartet', [[75, 'It was ridiculous and perfect.', { j: 18, rel: 11, do: 'prenupAsk' }], [25, 'The doves met the fireworks. The doves are fine. The quartet needed a moment.', { j: 9, rel: 4, do: 'prenupAsk' }]], { cost: 75000 }],
      ok('Elope', 'You married on a Tuesday and told people on Wednesday.', { j: 8, rel: 4, do: 'prenupAsk' }),
    ],
  },
  prenup: {
    title: 'One more signature',
    text: (s, c) => `A cousin who watches legal dramas asks if you and ${person(s, c.who).first} want a prenuptial agreement.`,
    choices: () => [
      ['Ask for a prenup', [[(s, c) => person(s, c.who).bond, 'You both signed it over tea. Very grown-up.', { do: 'wed', arg: true }], [30, 'The question landed badly, but the wedding went ahead without one.', { rel: -12, do: 'wed', arg: false }]]],
      ok('No need', 'You signed one paper only, the good one.', { rel: 4, do: 'wed', arg: false }),
    ],
  },
  divorce: {
    title: 'Divorce',
    text: (s, c) => { const p = person(s, c.who); return `Your marriage to ${p.first} is ending. ${s.prenup ? 'There is a prenup.' : 'There is no prenup.'}`; },
    choices: () => [
      ok('Settle it fairly', 'You divided the plates and the money and shook hands.', { j: -10, do: 'split', arg: .4 }),
      ['Hire a lawyer and fight', [[50, 'The judge took your side on most things, including the kettle.', { j: -13, do: 'split', arg: .2 }], [50, 'The judge did not care for your tone.', { j: -17, do: 'split', arg: .55 }]], { cost: 8000 }],
      ['Try counselling first', [[(s, c) => 20 + person(s, c.who).bond, 'You talked, properly, for the first time in ages. You are staying together.', { j: 6, rel: 25 }], [50, 'You both learned a lot, mainly that it was over.', { j: -9, do: 'split', arg: .4 }]], { cost: 900 }],
    ],
  },
  dumped: {
    title: 'We need to talk',
    text: (s, c) => `${person(s, c.who).first} feels that the two of you have drifted apart, and wants to end it.`,
    choices: (s, c) => {
      const p = person(s, c.who), married = p.rel === 'spouse';
      return [
        ['Ask for another chance', [[25 + s.stats.charm / 3, `${p.first} agreed to try again.`, { rel: 24, j: 3 }], [50, `${p.first} had already packed.`, { j: -12, do: married ? 'split' : 'breakup', arg: .45 }]]],
        ok('Let it end', married ? 'You called the lawyers, then a friend.' : 'You parted on decent terms.', { j: -8, do: married ? 'split' : 'breakup', arg: .4 }),
      ];
    },
  },
  baby: {
    title: 'A new arrival',
    text: (s, c) => c.adopt ? `You are adopting a ${c.age === 0 ? 'baby' : c.age + '-year-old'}. What should your child be called?` : `A healthy baby ${c.g === 'm' ? 'boy' : c.g === 'f' ? 'girl' : ''} has arrived, already furious. What is the name?`,
    choices: (s, c) => c.names.map((n) => ok(n, `Welcome, ${n}. Nobody in this house will sleep again.`, { j: 13, do: 'child', arg: { ...c, first: n } })),
  },
  // Law
  arrest: {
    title: 'Under arrest',
    text: (s, c) => `You are charged with ${CRIMES[c.crime].charge}. Who will defend you?`,
    choices: (s, c) => Object.entries(LAWYERS).map(([id, l]) => {
      const p = verdictOdds(s, l.help) * 100;
      return [`Trust ${l.name}`, [[p, 'The jury believed you. You walked out through the front door.', { j: 8 }], [100 - p, 'Guilty. The gavel was louder than you expected.', { do: 'sentence', arg: { crime: c.crime, cut: l.help } }]], { cost: l.cost }];
    }).concat([ok('Plead guilty', 'You admitted it, and the judge took that into account.', { k: 3, do: 'sentence', arg: { crime: c.crime, cut: .5 } })]),
  },
  youthcourt: {
    title: 'Youth court',
    text: (s, c) => `You were caught (${CRIMES[c.crime].charge}). A tired magistrate and your family are all looking at you.`,
    choices: () => [
      ok('Apologise and mean it', 'You got a stern talk and a month of picking up litter. You found a nice stick.', { j: -5, k: 5, do: 'family', arg: -6 }),
      ['Deny everything', [[30, 'The shop\'s camera was broken. You were sent home.', { j: 2, k: -4 }], [70, 'They had it on video, in colour. Community service, and a very quiet car ride.', { j: -10, k: -3, do: 'family', arg: -14 }]]],
    ],
  },
  wanted: {
    title: 'A knock at the door', mini: { type: 'reaction', level: 2 },
    text: () => 'Two police officers are outside, comparing you with a photograph.',
    choices: () => [
      ['Climb out of the window', [[45, 'You reached the next town with one shoe.', { j: -4, h: -3 }], [55, 'The third officer was waiting under the window.', { do: 'recapture', arg: 3 }]], { mini: true }],
      ['Act confused in an accent', [[(s) => s.stats.charm / 2, 'They apologised for disturbing you, and you nearly apologised back.', { j: 5 }], [60, 'It was not a good accent.', { do: 'recapture', arg: 2 }]]],
      ok('Give yourself up', 'You held out your wrists. In a way it was a relief.', { k: 8, do: 'recapture', arg: 1 }),
    ],
  },
  // Special careers
  role: {
    title: 'You got the part',
    text: (s, c) => `${c.role.kind}: "${c.role.title}". How will you play it?`,
    choices: (s, c) => [
      ['Stick to the script', [[1, 'A solid, dependable performance.', { do: 'perform', arg: { r: c.role, add: 2, spread: 10 } }]]],
      ['Take big risks', [[1, 'You made choices. So many choices.', { do: 'perform', arg: { r: c.role, add: 4, spread: 30 } }]]],
      ['Live as the character for months', [[1, 'You answered only to the character\'s name, even at the dentist.', { j: -5, h: -2, do: 'perform', arg: { r: c.role, add: 10, spread: 15 } }]]],
    ],
  },
  record: {
    title: 'In the studio',
    text: (s) => `You have ${s.special.songs.length} finished songs. How do you want to record the album?`,
    choices: () => [
      ['In a wardrobe full of coats', [[1, 'The coats gave it warmth.', { do: 'album', arg: 0 }]]],
      ['A real studio', [[1, 'The engineer nodded once. High praise.', { do: 'album', arg: 9 }]], { cost: 7000 }],
      ['A famous producer', [[1, 'The producer added a gong. It was the right call.', { do: 'album', arg: 20 }]], { cost: 70000 }],
      ok('Not yet', 'You went back to tuning.', {}),
    ],
  },
  label: {
    title: 'A record label calls',
    text: (s, c) => `A label offers ${money(s, c.adv)} up front, more reach, and a ${c.cut}% share of everything you earn for them.`,
    choices: (s, c) => [
      ok('Sign', 'You signed with a pen worth more than your guitar.', { m: c.adv, j: 6, do: 'signLabel', arg: c.cut }),
      ['Negotiate', [[(q) => q.stats.wits, 'They blinked first and gave you a better share.', { m: c.adv, j: 8, do: 'signLabel', arg: Math.round(c.cut * .6) }], [50, 'They stopped calling.', { j: -5 }]]],
      ok('Stay independent', 'You kept your songs, and your van.', { g: 3 }),
    ],
  },
  tour: {
    title: 'Plan a tour',
    text: () => 'Bigger rooms pay more, if anyone comes.',
    choices: (s) => [['Cafes and back rooms', 0, 400], ['Theatres', 1, 9000], ['Arenas', 2, 140000]].map(([label, size, cost]) => {
      const p = clamp([.8, .1 + s.fame / 55, -.35 + s.fame / 75][size] + s.skills.music / 400, .03, .95) * 100;
      const take = [3500, 60000, 1500000][size];
      return [label, [[p, 'Sold out most nights. Somebody threw a sock, kindly.', { j: 9, h: -3, fame: [2, 5, 9][size], do: 'earn', arg: take }], [100 - p, 'You played to the staff, a dog and a man looking for the toilet.', { j: -9, h: -3, do: 'earn', arg: take * .12 }]], { cost }];
    }).concat([ok('Stay home', 'You unpacked the van.', {})]),
  },
  bigmatch: {
    title: 'The match that matters', mini: (s) => ({ type: 'timing', level: Math.min(3, 1 + Math.floor(s.special.tier / 2)) }),
    text: (s) => `${TIERS[s.special.tier]}. Ten minutes left in the decider, the scores are level, and the chance falls to you.`,
    choices: (s) => {
      const l = athleteLevel(s) - s.special.tier * 13;
      const w = (b) => clamp(35 + l * .8 + b, 5, 92);
      return [
        ['Go for glory', [[w(-10), 'It worked. You were carried off by people you had never met.', { j: 12, fame: 3, do: 'season', arg: 16 }], [100 - w(-10), 'It ended up in the car park.', { j: -8, do: 'season', arg: -10 }]], { mini: true }],
        ['Set up a teammate', [[w(14), 'The perfect pass. Your teammate scored and remembered to point at you.', { j: 7, fame: 1, do: 'season', arg: 9 }], [100 - w(14), 'Your teammate was tying a shoe.', { j: -5, do: 'season', arg: -6 }]]],
        ['Play through the pain', [[w(4), 'You won it on one good leg.', { j: 9, h: -6, fame: 2, do: 'season', arg: 12 }], [100 - w(4), 'Something in your knee said no.', { j: -10, h: -10, do: 'injury' }]]],
      ];
    },
  },
  bill: {
    title: 'A vote is coming',
    text: (s, c) => `${BILLS[c.bill][0]}. ${BILLS[c.bill][1]}`,
    choices: (s, c) => { const [, , up, dn] = BILLS[c.bill]; return [
      ok('Support it', 'You voted for it and explained why, more than once.', { do: 'approval', arg: up }),
      ok('Oppose it', 'You voted against it. Someone made a puppet of you.', { do: 'approval', arg: dn }),
      ['Be in the toilet during the vote', [[60, 'Nobody noticed.', { k: -2 }], [40, 'Everybody noticed.', { do: 'approval', arg: -9 }]]],
    ]; },
  },
  campaign: {
    title: 'Campaign',
    text: (s, c) => `You are running for: ${OFFICE[c.target].toLowerCase()}. What kind of campaign?`,
    choices: (s, c) => {
      const p = voteOdds(s, c.target);
      const row = (label, b, win, lose, e) => { const q = clamp(p + b, .03, .95) * 100; return [label, [[q, win, { j: 14, do: 'elected', arg: c.target, ...e }], [100 - q, lose, { j: -11, ...e }]]]; };
      return [
        row('Knock on every door', .05, 'You won, and wore out two pairs of shoes.', 'You lost, but you met some excellent dogs.', { h: -3, k: 2 }),
        row('Attack your opponent', .09, 'You won an ugly race.', 'It backfired. Your opponent had a very nice grandmother.', { k: -9 }),
        row('Promise everything to everyone', .13, 'You won. Now about those promises.', 'Nobody believed the bit about free ponies.', { k: -5, do2: 'promise' }),
      ];
    },
  },
  reelection: {
    title: 'Your term is over',
    text: (s) => `Your term as ${OFFICE[s.special.office].toLowerCase()} has ended. Your approval is ${Math.round(s.special.approval)}%.`,
    choices: (s) => {
      const p = clamp(voteOdds(s, s.special.office) + .22 - s.special.promises * .08, .05, .95) * 100;
      return [['Stand again', [[p, 'The voters kept you.', { j: 8, do: 'reelected' }], [100 - p, 'The voters have spoken, and what they said was "no thank you".', { j: -12, do: 'voteOut' }]]], ok('Leave politics', 'You left on your own terms and took the good stapler.', { j: 3, do: 'leaveSpecial' })];
    },
  },
  sponsor: {
    title: 'A sponsor writes',
    text: (s, c) => `${c.shady ? 'A company selling "miracle knee water"' : 'A maker of sturdy socks'} offers ${money(s, c.pay)} for one mention.`,
    choices: (s, c) => [
      c.shady ? ['Take the money', [[45, 'Your viewers rolled their eyes and moved on.', { m: c.pay, k: -6 }], [55, 'A viewer tested the knee water. It was water. The comments were not kind.', { m: c.pay, j: -10, k: -8, do: 'subs', arg: .7 }]]] : ok('Take the deal', 'The socks were genuinely good.', { m: c.pay, j: 4 }),
      ok('Decline', 'You said no, and your viewers noticed.', { k: 4, do: 'subs', arg: 1.04 }),
    ],
  },
  bankrupt: {
    title: 'Bankrupt',
    text: () => 'The letters stopped being polite some time ago. You are bankrupt. The debts are cleared, and so is nearly everything else.',
    choices: () => [ok('Start again', 'You made tea in your last mug and wrote a list called "Plan B".', { g: 10 }), ok('Ask for free debt advice', 'A kind adviser helped you make a budget. It has colours.', { g: 5, j: 6, w: 1 })],
  },
  exam: {
    title: 'Licence test',
    text: (s, c) => `Question ${c.n} of 3. ${QUIZ[c.q[c.n - 1]][0]}:`,
    choices: (s, c) => QUIZ[c.q[c.n - 1]][1].map((a, i) => ok(a, i === QUIZ[c.q[c.n - 1]][2] ? 'Correct.' : 'The examiner wrote something down and sighed.', { do: 'exam', arg: { ...c, right: c.right + (i === QUIZ[c.q[c.n - 1]][2] ? 1 : 0) } })),
  },
  dice: {
    title: 'Over or under',
    text: (s, c) => `The table is green, the clock is missing. You are betting ${money(s, c.bet)}. Two dice. Is the total over or under seven? On an exact seven the house wins.`,
    choices: (s, c) => {
      const row = (l) => [l, [[15, 'You called it. The chips slid towards you.', { m: c.bet * 2, j: 5, do: 'bet', arg: c.bet }], [21, 'Not this time. The dealer did not even look up.', { j: -4, do: 'bet', arg: -c.bet }]], { cost: c.bet }];
      return [row('Over seven'), row('Under seven'), ok('Walk away', 'You left with your money, which is the rarest win in the building.', { g: 3, j: 1 })];
    },
  },
  move: {
    title: 'Emigrate',
    text: () => 'You have packed one suitcase and one box marked "cables". Where to?',
    choices: (s, c) => c.opts.map((id) => {
      const n = COUNTRY[id].name;
      if (s.flags.fugitive) return [n, [[60, `You crossed into ${n} under a different name.`, { do: 'move', arg: id }], [40, 'The border officer turned the screen towards you. It was your face.', { do: 'recapture', arg: 2 }]]];
      return [n, [[s.record.length ? 45 : 85, `${n} let you in. You already miss the bread.`, { j: 6, do: 'move', arg: id }], [s.record.length ? 55 : 15, 'Your visa was refused on page 40.', { j: -6 }]]];
    }).concat([ok('Stay', 'You unpacked the cables.', {})]),
  },
  surgery: {
    title: 'The consultation',
    text: (s, c) => `The surgeon draws on your face with a felt pen. The ${c.name} costs ${money(s, c.cost)}.`,
    choices: (s, c) => [
      ['Go ahead', [[82, 'It healed well. People say you look "rested".', { ch: c.gain, j: 5 }], [18, 'It did not heal well. You look permanently surprised.', { ch: -c.gain - 4, h: -6, j: -10, do: 'botch' }]], { cost: c.cost }],
      ok('Keep your own face', 'You washed off the pen. Mostly.', { j: 3, g: 2 }),
    ],
  },
  rehab: {
    title: 'Asking for help',
    text: (s, c) => `You tell someone the truth about ${c.name}. That was the hardest part. What next?`,
    choices: (s, c) => {
      const p = (b) => clamp(b + (s.hidden.grit - 50) / 200 + living(s).filter((x) => x.bond > 60 && x.rel !== 'pet').length * .03, .1, .92) * 100;
      const row = (label, b, cost, text) => [label, [[p(b), text, { j: 10, h: 5, g: 8, do: 'recover', arg: c.id }], [100 - p(b), 'It did not hold this time. Relapse is common, and it is not the end. You can try again.', { j: -3, g: 4 }]], { cost }];
      return [row('Join a free support group', .38, 0, 'Week after week, in a room with bad coffee and good people, it got easier. You are in recovery.'), row('Residential programme', .66, careCost(s, 14000), 'Two hard months and a lot of honesty. You came home in recovery.')];
    },
  },
  lowjoy: {
    title: 'A heavy year',
    text: () => 'Everything has felt grey for a while. Getting out of bed takes planning. This happens to a lot of people, and it can get better.',
    choices: (s) => {
      const friend = living(s).filter((p) => p.rel !== 'pet').sort((a, b) => b.bond - a.bond)[0];
      const out = [ok('See a doctor about it', 'You said it out loud, and the doctor listened. There is a plan now.', { j: 16, g: 4, do: 'helped' })];
      if (friend) out.push(ok(`Tell ${friend.first} how you feel`, `${friend.first} came round with soup and stayed until late.`, { j: 13, do: 'bondWith', arg: friend.id }));
      out.push(ok('Rest and take it slowly', 'You cancelled everything that could be cancelled. It helped a bit.', { j: 8 }));
      return out;
    },
  },
};

// Named effects, called by outcomes through { do: name, arg }.
export const DO = {
  pickMajor(s) { sys(s, 'major', { opts: sample(s, Object.keys(MAJORS), 6) }, true); },
  funding(s, m) { if (uniFee(s) === 0) { DO.startUni(s, 'free', { major: m }); log(s, `You enrolled to study ${MAJORS[m]}.`, 1); } else sys(s, 'fund', { major: m }, true); },
  askFund(s, c) { s.hsGrades = Math.min(s.hsGrades ?? 0, 81); sys(s, 'fund', c, true); },
  startUni(s, how, c) {
    const fee = c.prog ? gradFee(s, c.prog) : uniFee(s), years = c.prog ? GRAD[c.prog].years : 4;
    if (how === 'loan') studentLoan(s, fee * years);
    enrol(s, c.prog ? 'grad' : 'uni', { major: c.major || null, prog: c.prog || null, funding: how });
    if (s.job) { log(s, `You left your job as ${jobTitle(s)} to study.`); s.job = null; }
    s.retired = false;
  },
  hire(s, c) { hire(s, c.job, c.pay, c.rank || 0, c); },
  interned(s, f) { const id = 'in_' + f; if (CREDS[id] && !s.creds.includes(id)) s.creds.push(id); s.counts.interns = (s.counts.interns || 0) + 1; log(s, `You finished an internship in ${f.toLowerCase()}. It will open doors.`, 1); },
  tradePick(s) { sys(s, 'tradepick', { opts: sample(s, Object.values(CREDS).filter((c) => c.kind === 'trade' && !s.creds.includes(c.id)).map((c) => c.id), 5) }, true); },
  tradeFund(s, id) { sys(s, 'tradefund', { id }, true); },
  startTrade(s, a) {
    if (a.how === 'loan') studentLoan(s, tradeFee(s, a.id) * CREDS[a.id].years);
    if (s.job) { log(s, `You left your job as ${jobTitle(s)} to learn a trade.`); s.job = null; }
    enrol(s, 'trade', { trade: a.id, funding: a.how }); s.retired = false;
  },
  placements(s) {
    const near = (id, f) => Math.round(JOB[id].pay * f * range(s, .94, 1.08) / 100) * 100;
    const opts = sample(s, APPRENTICE.filter((id) => !missing(s, JOB[id], ['school']).length), 3).map((job) => ({ job, pay: near(job, .6), goal: near(job, 1.1), years: 2, via: 'apprentice', rank: 0 }));
    if (opts.length) sys(s, 'placement', { opts }, true);
  },
  // Somebody noticed you. arg: { job, rank, mul }.
  scouted(s, a) { const j = JOB[a.job], rank = Math.min(a.rank || 0, j.ranks.length - 1); sys(s, 'offer', { job: a.job, rank, via: 'scout', pay: Math.round(j.pay * (a.mul || 1.05) * (1 + rank * .3) / 100) * 100 }, true); },
  goPro(s, sport) { if (s.special && s.special.type !== 'creator') return; s.school = null; startSpecial(s, 'athlete', sport); s.flags.via_scout = true; log(s, `You signed your first professional contract: ${sport.toLowerCase()}.`, 1); },
  licence(s, id) { s.licences[id] = true; log(s, `You passed your ${{ car: 'driving', pilot: "pilot's licence", boat: 'boat licence' }[id]} test.`, 1); },
  failedTest(s, name) { log(s, `You failed your ${name} test.`, -1); },
  gotRole(s, role) { sys(s, 'role', { role }, true); },
  breakout(s) { s.escape = null; s.prison = null; s.flags.fugitive = true; s.counts.escapes = (s.counts.escapes || 0) + 1; log(s, 'You escaped from prison. You are now a fugitive.', 1); },
  addYears(s, n) { if (s.prison) { s.prison.years += n; s.prison.conduct = clamp(s.prison.conduct - 20); log(s, `${n === 1 ? 'A year was' : n + ' years were'} added to your sentence.`, -1); } },
  promoteNow(s) { const k = s.job; if (k && !k.train && k.rank < JOB[k.id].ranks.length - 1) promote(s); else if (k) DO.raise(s, 1.1); },
  retire,
  couple(s, c) {
    if (partner(s)) return;
    const p = makePerson(s, { rel: 'partner', gender: c.g, first: c.first, age: Math.max(18, c.age), bond: int(s, 52, 72), charm: c.charm });
    if (c.jobId) { p.job = c.jobId; p.rank = c.rank; p.edu = c.edu; }
    s.counts.loves = (s.counts.loves || 0) + 1;
  },
  engage(s, _, c) { sys(s, 'wedding', { who: c.who }, true); },
  prenupAsk(s, _, c) { sys(s, 'prenup', { who: c.who }, true); },
  wed(s, prenup, c) {
    const p = person(s, c.who); p.rel = 'spouse'; p.years = 0; s.prenup = !!prenup; s.counts.weddings = (s.counts.weddings || 0) + 1;
    log(s, `You married ${p.first} ${p.last}.`, 1);
  },
  split(s, share, c) {
    const p = person(s, c.who); if (!p) return;
    const pool = Math.max(0, s.money) + s.savings, lose = Math.round(pool * (s.prenup ? share * .2 : share));
    const fromCash = Math.min(Math.max(0, s.money), lose); s.money -= fromCash; s.savings = Math.max(0, s.savings - (lose - fromCash));
    p.rel = 'ex'; p.years = 0; p.bond = clamp(p.bond - 20); s.prenup = false; s.counts.divorces = (s.counts.divorces || 0) + 1;
    log(s, `You and ${p.first} divorced.${lose ? ` The settlement cost you ${money(s, lose)}.` : ''}`, -1);
  },
  breakup(s, _, c) { const p = person(s, c.who); if (p) { p.rel = 'ex'; p.years = 0; p.bond = clamp(p.bond - 15); } },
  child(s, c) {
    const mate = partner(s);
    const p = makePerson(s, { rel: 'child', gender: c.g, first: c.first, last: s.last, age: c.age, bond: c.adopt ? 60 : 78, health: int(s, 75, 100),
      wits: c.adopt ? int(s, 15, 95) : clamp(Math.round((s.stats.wits + (mate ? mate.wits : 50)) / 2 + int(s, -18, 18))), charm: c.adopt ? int(s, 15, 95) : clamp(Math.round((s.stats.charm + (mate ? mate.charm : 50)) / 2 + int(s, -18, 18))) });
    p.other = mate && mate.age >= 18 ? mate.id : null; p.adopted = !!c.adopt; p.bornAt = s.age - c.age;
    s.counts.kids = (s.counts.kids || 0) + 1; if (c.adopt) s.flags.adopted = true;
  },
  sentence(s, a) {
    const r = CRIMES[a.crime].years;
    const y = Math.round(range(s, r[0], r[1]) * (1 - a.cut * .6) + s.record.length * .7);
    if (y < 1) { s.record.push({ charge: CRIMES[a.crime].charge, age: s.age, years: 0 }); const f = 1500; s.money -= f; log(s, `You were fined ${money(s, f)} for ${CRIMES[a.crime].charge}.`, -1); return; }
    jail(s, CRIMES[a.crime].charge, y);
    log(s, `You were sentenced to ${y} year${y === 1 ? '' : 's'} for ${CRIMES[a.crime].charge}.`, -1);
  },
  recapture(s, extra) { s.flags.fugitive = false; jail(s, 'escape from custody', extra + int(s, 1, 3)); log(s, 'You are back in prison.', -1); },
  family(s, d) { for (const p of living(s, 'mother', 'father', 'parent', 'guardian')) p.bond = clamp(p.bond + d); },
  perform(s, a) {
    const k = s.special; if (!k || k.type !== 'actor') return;
    const q = clamp(Math.round(s.skills.acting * .75 + 14 + a.add + range(s, -a.spread, a.spread)));
    k.credits++; k.income += a.r.pay; s.skills.acting = clamp(s.skills.acting + 2 + a.r.size);
    const up = (q - 45) / 12 * (1 + a.r.size * .75);
    s.fame = clamp(s.fame + Math.max(-4, up));
    log(s, `"${a.r.title}" came out. ${q > 82 ? 'Critics called it extraordinary.' : q > 60 ? 'The reviews were warm.' : q > 38 ? 'The reviews mentioned the lighting.' : 'One review was just the word "why".'} You earned ${money(s, a.r.pay)}.`, q > 50 ? 1 : -1);
    if (q > 84 && a.r.size >= 2 && chance(s, .45)) { k.awards++; s.counts.awards = (s.counts.awards || 0) + 1; s.fame = clamp(s.fame + 8); log(s, 'You won a Golden Curtain award and thanked your dentist by mistake.', 1); }
  },
  album(s, prod) {
    const k = s.special; if (!k || k.type !== 'musician' || !k.songs.length) return;
    const avg = k.songs.reduce((a, b) => a + b, 0) / k.songs.length;
    const score = clamp(avg * .72 + prod + s.fame * .22 + (k.label ? 7 : 0) + range(s, -12, 14));
    const peak = score > 88 ? 1 : Math.max(2, Math.round(Math.pow((100 - score) / 11, 2.4)));
    const pay = Math.round(Math.pow(score / 100, 5) * 3200000 * (k.label ? 1 - k.label / 100 : .55));
    k.albums++; k.songs = []; k.income += pay; k.best = k.best ? Math.min(k.best, peak) : peak;
    s.fame = clamp(s.fame + Math.max(0, (score - 38) / 3.2)); if (peak <= 10) k.hits++; if (peak === 1) s.flags.numberOne = true;
    log(s, peak > 200 ? `Your ${k.genre.toLowerCase()} album came out. Your neighbour bought it. Twice, by accident.` : `Your ${k.genre.toLowerCase()} album peaked at number ${peak} and earned ${money(s, pay)}.`, peak < 60 ? 1 : 0);
    if (!k.label && score > 46 && chance(s, .6)) sys(s, 'label', { adv: Math.round(score * score * 14), cut: int(s, 35, 60) });
  },
  signLabel(s, cut) { if (s.special) s.special.label = cut; },
  earn(s, a) { a = Math.round(a * range(s, .8, 1.25)); if (s.special) s.special.income += a; log(s, `The tour brought in ${money(s, a)}.`); },
  season(s, d) {
    const k = s.special; if (!k || k.type !== 'athlete') return;
    k.form = clamp(k.form + d);
    const l = athleteLevel(s);
    if (d > 0 && chance(s, .3)) { k.trophies++; s.counts.trophies = (s.counts.trophies || 0) + 1; log(s, `Your side won the ${TIERS[k.tier].toLowerCase()} title.`, 1); }
    if (l > 48 + k.tier * 11 && k.tier < 4 && s.age < 35) { k.tier++; k.pay = Math.round(TIER_PAY[k.tier] * range(s, .7, 1.3)); s.fame = clamp(s.fame + k.tier * 5); log(s, `You signed for a new team: ${TIERS[k.tier].toLowerCase()}, ${money(s, k.pay)} a year.`, 1); }
    s.fame = clamp(s.fame + k.tier - 1.5);
  },
  injury(s) { const k = s.special; if (k) { k.injured = 1; k.form = clamp(k.form - 12); } fx(s, { cond: 'fracture' }); },
  approval(s, d) { if (s.special && s.special.type === 'politician') s.special.approval = clamp(s.special.approval + d); },
  promise(s) { if (s.special) s.special.promises = (s.special.promises || 0) + 1; },
  elected(s, t) { const k = s.special; if (!k) return; k.office = t; k.term = 0; k.approval = clamp(k.approval + 6); s.fame = clamp(s.fame + t * 5); log(s, `You were elected: ${OFFICE[t].toLowerCase()}.`, 1); if (t === 5) s.flags.topOffice = true; },
  reelected(s) { s.special.term = 0; s.special.promises = 0; },
  voteOut(s) { s.special.office = 0; s.special.term = 0; s.special.approval = clamp(s.special.approval - 5); },
  leaveSpecial(s) { s.special = null; },
  subs(s, f) { if (s.special && s.special.type === 'creator') s.special.subs = Math.round(s.special.subs * f); },
  exam(s, c) {
    if (c.n < 3) { sys(s, 'exam', { ...c, n: c.n + 1 }, true); return; }
    if (c.right >= 2 && c.lic !== 'boat') { sys(s, 'roadtest', { lic: c.lic, licName: c.licName }, true); return; }
    if (c.right >= 2) { s.licences[c.lic] = true; log(s, `You passed your ${c.licName} test.`, 1); fx(s, { j: 7 }); } else { log(s, `You failed your ${c.licName} test.`, -1); fx(s, { j: -5 }); }
  },
  bet(s, d) {
    s.counts.bets = (s.counts.bets || 0) + 1; s.counts.betNet = (s.counts.betNet || 0) + d;
    if (s.counts.bets > 5) fx(s, { cond: ['gamble', .05] });
  },
  move(s, id) {
    const c = COUNTRY[id]; s.country = id; s.city = pick(s, c.cities); s.homes.forEach((h) => { h.let = true; });
    if (s.job) s.job = null; if (s.special && s.special.type !== 'creator') { if (s.special.type === 'business') s.money += Math.round(s.special.value * .7); s.special = null; }
    s.school = null; s.partTime = null; s.flags.fugitive = false; s.board = [];
    for (const p of living(s, 'friend')) p.bond = clamp(p.bond - 15);
    if (!s.countries.includes(id)) s.countries.push(id);
    log(s, `You moved to ${s.city}, ${c.name}.`, 1);
  },
  botch(s) { s.flags.botched = true; },
  recover(s, id) { s.conditions = s.conditions.filter((c) => c.id !== id); s.counts.recovered = (s.counts.recovered || 0) + 1; },
  helped(s) { s.conditions = s.conditions.filter((c) => c.id !== 'depression' || chance(s, .4)); },
  bondWith(s, id) { const p = person(s, id); if (p) p.bond = clamp(p.bond + 12); },
  cure(s, id) { s.conditions = s.conditions.filter((c) => c.id !== id); },
  newFriend(s) { makePerson(s, { rel: 'friend', age: clamp(s.age + int(s, s.age < 18 ? 0 : -4, s.age < 18 ? 1 : 4), s.age < 18 ? 3 : 18, 100), bond: int(s, 45, 70) }); },
  sweetheart(s) { if (!partner(s) && s.age >= 13 && s.age < 18) DO.makeSweet(s); },
  makeSweet(s) {
    const g = s.likes === 'all' ? pick(s, ['m', 'f', 'n']) : s.likes;
    const p = makePerson(s, { rel: 'sweetheart', gender: g, age: s.age, bond: int(s, 50, 70) });
    log(s, `You and ${p.first} are going out, which mostly means sharing chips.`, 1);
  },
  loseJob(s) { if (s.job) { log(s, `You lost your job as ${jobTitle(s)}.`, -1); s.job = null; s.counts.fired = (s.counts.fired || 0) + 1; } },
  losePartner(s) { const p = partner(s); if (!p) return; if (p.rel === 'spouse') sys(s, 'divorce', { who: p.id }); else DO.breakup(s, 0, { who: p.id }); },
  arrest(s, crime) { sys(s, s.age < 18 ? 'youthcourt' : 'arrest', { crime }); },
  pet(s, species) { DO.addPet(s, species); },
  none() {},
  raise(s, f) { if (s.job) { s.job.pay = Math.round(s.job.pay * f); log(s, `Your pay went up to ${money(s, s.job.pay)} a year.`, 1); } },
  conduct(s, d) { if (s.prison) s.prison.conduct = clamp(s.prison.conduct + d); },
  bakerJob(s) { hire(s, 'baker', 27000); },
  giveUpCar(s) { s.licences.car = false; const v = s.cars.filter((c) => !['boat', 'plane'].includes(c.type)); s.money += v.reduce((t, c) => t + Math.round(c.value * .85), 0); s.cars = s.cars.filter((c) => ['boat', 'plane'].includes(c.type)); },
};

const BIOS = ['Collects maps of places that do not exist.', 'Has strong views about soup.', 'Laughs like a door.', 'Once met a famous horse.', 'Reads the last page first.', 'Can fold a fitted sheet.', 'Claims to be "nearly fluent" in whale.', 'Owns eleven identical jumpers.', 'Makes excellent dumplings.', 'Is kind to waiters.', 'Is always seven minutes late.', 'Knows every bird by its call.'];
export function offerDate(s) {
  const g = s.likes === 'all' ? pick(s, ['m', 'f', 'm', 'f', 'n']) : s.likes;
  const age = Math.max(18, s.age + int(s, -Math.min(8, Math.floor(s.age / 6)), Math.min(8, Math.floor(s.age / 6))));
  const tmp = makePerson(s, { rel: 'friend', gender: g, age }); s.people.pop();
  sys(s, 'date', { first: tmp.first, g, age, bio: pick(s, BIOS), job: jobOf(tmp).toLowerCase(), jobId: tmp.job, rank: tmp.rank, edu: tmp.edu, charm: tmp.charm });
}
export function offerBaby(s, adopt = false, age = 0) {
  const g = chance(s, .5) ? 'm' : 'f';
  const names = []; while (names.length < 3) { const n = firstName(s, g); if (!names.includes(n)) names.push(n); }
  sys(s, 'baby', { g, age, adopt, names });
}
export const COUNTRY_IDS = COUNTRIES.map((c) => c.id);
export { INTERVIEW, cap };
