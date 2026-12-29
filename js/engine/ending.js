import { CONDITION } from '../data/conditions.js';
import { COUNTRY } from '../data/countries.js';
import { netWorth } from './finance.js';
import { jobTitle } from './jobs.js';
import { eduText } from './school.js';
import { cap, living, money } from './util.js';
import { JOB } from '../data/jobs.js';
import { goalList } from './goals.js';

const n = (s, k) => s.counts[k] || 0;
const kids = (s) => s.people.filter((p) => p.rel === 'child').length;
const grand = (s) => s.people.filter((p) => p.rel === 'grandchild').length;

// One epitaph per life. The first match wins, so rarer ones come first.
export const EPITAPHS = [
  { id: 'blink', name: 'Brief Blossom', line: 'Gone far too soon.', hint: 'Die before 13.', if: (s) => s.age < 13 },
  { id: 'rings', name: 'One Hundred Rings', line: 'Outlasted three sofas and several governments.', hint: 'Reach 100.', if: (s) => s.age >= 100 },
  { id: 'overwall', name: 'Over the Wall', line: 'No building could hold this one.', hint: 'Escape prison and die free.', if: (s) => n(s, 'escapes') > 0 && !s.prison },
  { id: 'lastcell', name: 'Room Without a View', line: 'Checked in, never checked out.', hint: 'Die in prison.', if: (s) => !!s.prison },
  { id: 'gavel', name: 'Head of the Table', line: 'Ran the whole country, and still lost the remote.', hint: 'Lead a government.', if: (s) => !!s.flags.topOffice },
  { id: 'chart', name: 'Stuck in Every Head', line: 'You are humming one of these songs right now.', hint: 'Release a number one album.', if: (s) => !!s.flags.numberOne },
  { id: 'marquee', name: 'Name in Lights', line: 'Took a bow, then another, then another.', hint: 'Die with 60 fame after working as an actor.', if: (s) => s.flags.was_actor && s.fame >= 60 },
  { id: 'cabinet', name: 'Full Trophy Cabinet', line: 'Had to buy a second cabinet.', hint: 'Win four trophies in sport.', if: (s) => n(s, 'trophies') >= 4 },
  { id: 'signal', name: 'Known by Strangers', line: 'Everyone waved. Nobody had met them.', hint: 'Die with 50 fame.', if: (s) => s.fame >= 50 },
  { id: 'empire', name: 'Built It Up', line: 'Started with a ribbon and a pigeon.', hint: 'Own a business worth a million.', if: (s) => !!s.flags.bigBiz || !!s.flags.bigSale },
  { id: 'vault', name: 'Counted Twice', line: 'Had enough. Kept going.', hint: 'Die with five million.', if: (s) => s.dead.worth >= 5e6 },
  { id: 'ticket', name: 'Six Lucky Numbers', line: 'Beat odds that nobody should play.', hint: 'Win the lottery.', if: (s) => !!s.flags.jackpot },
  { id: 'dice', name: 'One More Bet', line: 'The house sends flowers.', hint: 'Place 15 bets.', if: (s) => n(s, 'bets') >= 15 },
  { id: 'crooked', name: 'Sticky Fingers', line: 'Check your pockets.', hint: 'Commit eight crimes.', if: (s) => n(s, 'crimes') >= 8 },
  { id: 'hearth', name: 'Warm Kitchen', line: 'There was always one more chair.', hint: 'Die surrounded by people who love you.', if: (s) => living(s).filter((p) => p.bond >= 65 && p.rel !== 'pet').length >= 3 },
  { id: 'green', name: 'Good Soil', line: 'Things grew better nearby.', hint: 'Volunteer ten times and live kindly.', if: (s) => s.hidden.karma >= 80 && n(s, 'volunteer') >= 10 },
  { id: 'scrub', name: 'Steady Hands', line: 'Hundreds of people are still here because of them.', hint: 'Give 20 years to a health job.', if: (s) => s.fields.includes('Health') && s.workYears >= 20 },
  { id: 'chalk', name: 'Always Learning', line: 'Asked one more question.', hint: 'Finish two graduate degrees, or a doctorate.', if: (s) => s.edu.includes('phd') || s.edu.filter((e) => ['med', 'law', 'mba'].includes(e)).length > 1 },
  { id: 'phoenix', name: 'Came Back', line: 'Fell down properly, got up properly.', hint: 'Recover from an addiction or from bankruptcy, and live past 60.', if: (s) => (n(s, 'recovered') > 0 || n(s, 'bankrupt') > 0) && s.age >= 60 && s.dead.worth > 0 },
  { id: 'forest', name: 'A Small Forest', line: 'The family photo needs a wide lens.', hint: 'Have five children, or six grandchildren.', if: (s) => kids(s) >= 5 || grand(s) >= 6 },
  { id: 'suitcase', name: 'Always Packed', line: 'Home was a verb.', hint: 'Live in three countries, or take 12 trips.', if: (s) => s.countries.length >= 3 || n(s, 'trips') >= 12 },
  { id: 'aisle', name: 'Repeat Romantic', line: 'Kept the cake knife handy.', hint: 'Marry three times.', if: (s) => n(s, 'weddings') >= 3 },
  { id: 'menagerie', name: 'Covered in Fur', line: 'Survived by a very confused tortoise.', hint: 'Care for five pets.', if: (s) => n(s, 'pets') >= 5 },
  { id: 'empty', name: 'Pockets Inside Out', line: 'Left behind a fascinating pile of letters from the bank.', hint: 'Die in debt.', if: (s) => s.dead.worth < -5000 },
  { id: 'half', name: 'Unfinished Tune', line: 'There was going to be a second verse.', hint: 'Die before 40.', if: (s) => s.age < 40 },
  { id: 'clock', name: 'Clocked Out', line: 'Never once late. Never once left early.', hint: 'Work for 40 years.', if: (s) => s.workYears >= 40 },
  { id: 'lone', name: 'Own Best Company', line: 'Liked the quiet. Said so, once.', hint: 'Never marry and never have children.', if: (s) => !n(s, 'weddings') && !kids(s) },
  { id: 'steady', name: 'Ordinary, Beautifully', line: 'Paid the bills, fed the birds, waved at the neighbours.', hint: 'Live a full and quiet life.', if: () => true },
];
export const EPITAPH = Object.fromEntries(EPITAPHS.map((e) => [e.id, e]));
export const epitaphFor = (s) => EPITAPHS.find((e) => e.if(s));

export function obituary(s) {
  const c = COUNTRY[s.country].name, out = [];
  out.push(`${s.first} ${s.last}, ${s.age}, died in ${s.city}, ${c}. The cause was ${s.dead.cause}.`);
  if (s.age >= 18) {
    const was = [['actor', 'an actor'], ['musician', 'a musician'], ['athlete', 'a professional athlete'], ['creator', 'an online creator'], ['politician', 'a politician'], ['business', 'a business owner']].filter(([k]) => s.flags['was_' + k]).map((x) => x[1]);
    const title = jobTitle(s);
    out.push(s.prison ? `At the time of death ${s.first} was serving a sentence for ${s.prison.charge}.` : was.length ? `${s.first} will be remembered as ${was.join(' and ')}.` : s.retired ? `${s.first} worked for ${s.workYears} years before retiring.` : title === 'Between jobs' ? `${s.first} was between jobs, and at peace with that.` : `Last occupation: ${title.toLowerCase()}.`);
    out.push(`Education: ${eduText(s).toLowerCase()}.`);
  } else out.push(`${s.first} liked ${s.age < 5 ? 'puddles, spoons and shouting' : 'drawing, running and asking why'}.`);
  const mate = living(s, 'spouse', 'partner')[0], k = living(s, 'child'), g = living(s, 'grandchild');
  const left = [];
  if (mate) left.push(mate.first); if (k.length) left.push(k.length === 1 ? `one child (${k[0].first})` : `${k.length} children (${k.map((p) => p.first).join(', ')})`);
  if (g.length) left.push(`${g.length} grandchild${g.length > 1 ? 'ren' : ''}`);
  const pets = living(s, 'pet'); if (pets.length) left.push(pets.map((p) => `${p.first} the ${p.species}`).join(' and '));
  if (left.length) out.push(`${s.first} leaves behind ${left.length > 1 ? left.slice(0, -1).join(', ') + ' and ' + left[left.length - 1] : left[0]}.`);
  out.push(s.dead.worth >= 0 ? `The estate was valued at ${money(s, s.dead.worth)}.` : `The estate owed ${money(s, -s.dead.worth)}.`);
  const sick = s.conditions.find((x) => CONDITION[x.id].kind === 'serious'); if (sick && s.age > 30) out.push('Nurses described a patient with very good jokes.');
  return out;
}

// Achievements are checked after every step; dares are chosen at the start of a life.
export const ACHIEVEMENTS = [
  ['first', 'First Ring', 'Finish your first year.', (s) => s.age >= 1],
  ['ten', 'Double Figures', 'Reach 10.', (s) => s.age >= 10 && s.gen === 1],
  ['grown', 'Allegedly an Adult', 'Reach 18.', (s) => s.age >= 18],
  ['sixty', 'Free Bus Pass', 'Reach 65.', (s) => s.age >= 65],
  ['ninety', 'Tough Bark', 'Reach 90.', (s) => s.age >= 90],
  ['century', 'Letter From Someone Important', 'Reach 100.', (s) => s.age >= 100],
  ['grade', 'Apple for the Teacher', 'Have grades of 95.', (s) => s.school && s.school.grades >= 95],
  ['popular', 'Best Table in the Canteen', 'Have popularity of 95.', (s) => s.school && s.school.pop >= 95],
  ['degree', 'Square Hat', 'Graduate from university.', (s) => s.edu.includes('uni')],
  ['doctorate', 'Is There a Doctor?', 'Earn a doctorate or a medical degree.', (s) => s.edu.includes('phd') || s.edu.includes('med')],
  ['late', 'Better Late', 'Get your diploma after leaving school.', (s) => s.edu.includes('hs') && s.flags.lateDiploma],
  ['job', 'Name on a Badge', 'Get a full-time job.', (s) => n(s, 'jobs') > 0],
  ['boss', 'Corner Office', 'Earn three promotions.', (s) => n(s, 'promotions') >= 3],
  ['hop', 'Serial Lanyard Collector', 'Have six different jobs.', (s) => n(s, 'jobs') >= 6],
  ['pension', 'Every Day Is Sunday', 'Retire.', (s) => s.retired && s.gen === 1],
  ['wed', 'Something Borrowed', 'Get married.', (s) => n(s, 'weddings') > 0],
  ['silver', 'Silver Spoon Drawer', 'Stay married for 25 years.', (s) => s.people.some((p) => p.rel === 'spouse' && p.alive && p.years >= 25)],
  ['parent', 'No More Lie-ins', 'Become a parent.', (s) => n(s, 'kids') > 0],
  ['adopt', 'Room for One More', 'Adopt a child.', (s) => !!s.flags.adopted],
  ['grand', 'Sweets in the Pocket', 'Become a grandparent.', (s) => grand(s) > 0],
  ['pets', 'Lint Roller', 'Care for three pets.', (s) => n(s, 'pets') >= 3],
  ['friends', 'Group Chat', 'Have five good friends at once.', (s) => living(s, 'friend').filter((p) => p.bond >= 60).length >= 5],
  ['home', 'Keys, Finally', 'Buy a home.', (s) => n(s, 'homes') > 0],
  ['castle', 'Moat Not Included', 'Own a castle.', (s) => s.homes.some((h) => h.type === 'castle')],
  ['million', 'Seven Digits', 'Be worth a million.', (s) => s.age >= 18 && netWorth(s) >= 1e6],
  ['tens', 'Eight Digits', 'Be worth ten million.', (s) => s.age >= 18 && netWorth(s) >= 1e7],
  ['broke', 'Plan B', 'Go bankrupt.', (s) => n(s, 'bankrupt') > 0],
  ['wheels', 'Mirror, Signal', 'Pass your driving test.', (s) => !!s.licences.car && s.gen === 1],
  ['wings', 'Tray Tables Up', "Earn a pilot's licence.", (s) => !!s.licences.pilot],
  ['mover', 'New Phrasebook', 'Emigrate.', (s) => s.countries.length > 1],
  ['trips', 'Fridge Magnets', 'Take six trips.', (s) => n(s, 'trips') >= 6],
  ['kind', 'Quietly Decent', 'Volunteer five times.', (s) => n(s, 'volunteer') >= 5],
  ['jail', 'Striped Pyjamas', 'Go to prison.', (s) => n(s, 'jailed') > 0],
  ['escape', 'Laundry Day', 'Escape from prison.', (s) => n(s, 'escapes') > 0],
  ['appeal', 'Three Judges Agreed', 'Win an appeal.', (s) => n(s, 'appeals') > 0],
  ['clean', 'One Day at a Time', 'Recover from an addiction.', (s) => n(s, 'recovered') > 0],
  ['famous', 'Sunglasses Indoors', 'Reach 60 fame.', (s) => s.fame >= 60],
  ['award', 'Thanked the Dentist', 'Win a Golden Curtain.', (s) => n(s, 'awards') > 0],
  ['number1', 'Top of the Pile', 'Release a number one album.', (s) => !!s.flags.numberOne],
  ['trophy', 'Silverware', 'Win a trophy.', (s) => n(s, 'trophies') > 0],
  ['viral', 'Eleven Views No More', 'Reach a million followers.', (s) => s.special && s.special.type === 'creator' && s.special.subs >= 1e6],
  ['leader', 'Bins, but National', 'Lead a government.', (s) => !!s.flags.topOffice],
  ['ceo', 'And Co', 'Own a business worth a million.', (s) => !!s.flags.bigBiz],
  ['luck', 'Try That Again', 'Use luck to reroll an outcome.', (s) => n(s, 'rerolls') > 0],
  ['gen3', 'Family Tree', 'Reach the third generation.', (s) => s.gen >= 3],
  ['trade', 'Handy', 'Finish trade school.', (s) => s.creds.some((c) => c.startsWith('ts_'))],
  ['apprentice', 'Tea First, Tools Later', 'Qualify through an apprenticeship.', (s) => !!s.flags.via_apprentice && n(s, 'qualified') > 0],
  ['coffee', 'Eleven Coffees', 'Finish an internship.', (s) => n(s, 'interns') > 0],
  ['pyjamas', 'Degree in Pyjamas', 'Finish an online course.', (s) => n(s, 'courses') > 0],
  ['nepo', 'The Relative', 'Get a job through your family.', (s) => !!s.flags.via_kin],
  ['spotted', 'You There', 'Get scouted.', (s) => !!s.flags.via_scout],
  ['talent', 'No Certificate Required', 'Get a job on talent alone.', (s) => !!s.flags.via_talent],
  ['barsoap', 'Learned Inside', 'Earn a certificate in prison.', (s) => s.creds.some((c) => c.startsWith('pr_'))],
  ['fresh', 'Nobody Asked Twice', 'Get a job through the fresh start scheme.', (s) => !!s.flags.via_scheme],
  ['veteran', 'At Ease', 'Serve four years in uniform.', (s) => n(s, 'service') >= 4],
  ['mail', 'Started in the Mailroom', 'Reach the top of a ladder you joined at the bottom.', (s) => !!s.flags.bottomToTop],
  ['summit', 'Top of the Ladder', 'Reach the highest rank in any job.', (s) => n(s, 'tops') > 0],
  ['fields', 'Jack of Five Trades', 'Work in five different fields.', (s) => s.fields.length >= 5],
  ['space', 'Very Far From Home', 'Work as an astronaut.', (s) => !!s.job && s.job.id === 'astronaut'],
  ['bench2', 'Order, Order', 'Sit as a judge.', (s) => !!s.job && s.job.id === 'judge'],
  ['scalpel', 'Steady Hand', 'Work as a surgeon.', (s) => !!s.job && s.job.id === 'surgeon'],
  ['lamp', 'Do Not Turn It Off', 'Keep a lighthouse.', (s) => !!s.job && s.job.id === 'lighthouse'],
  ['bees', 'On First-Name Terms With 40,000', 'Keep bees for a living.', (s) => !!s.job && s.job.id === 'beekeeper'],
  ['goal1', 'Ticked', 'Reach a short-term goal.', (s) => n(s, 'goals') > 0],
  ['goal10', 'Ticked, Ticked, Ticked', 'Reach ten goals in one life.', (s) => n(s, 'goals') >= 10],
  ['goal30', 'Laminated List', 'Reach thirty goals in one life.', (s) => n(s, 'goals') >= 30],
  ['mini1', 'Good Reflexes', 'Do brilliantly in a mini-game.', (s) => n(s, 'miniWins') > 0],
  ['mini10', 'Nerves of Tin', 'Do brilliantly in ten mini-games in one life.', (s) => n(s, 'miniWins') >= 10],
  ['runner', 'Oof', 'Outrun the consequences.', (s) => n(s, 'getaways') > 0],
  ['donor', 'Large Cheque, Small Fuss', 'Give 10,000 to charity.', (s) => n(s, 'donated') >= 10000],
  ['goldring', 'Fifty Years of Toast', 'Stay married for 50 years.', (s) => s.people.some((p) => p.rel === 'spouse' && p.alive && p.years >= 50)],
  ['estate2', 'Spare Kettle', 'Own two homes at once.', (s) => s.homes.length >= 2],
  ['debtless', 'Every Creaking Inch', 'Own a home with no mortgage.', (s) => s.homes.some((h) => h.owed <= 0)],
  ['iron', 'Nought to Sixty', 'Be 60 or older with 85 health.', (s) => s.age >= 60 && s.stats.health >= 85],
  ['bigfamily', 'Two Tables Pushed Together', 'Have four living children.', (s) => living(s, 'child').length >= 4],
].map(([id, name, desc, test]) => ({ id, name, desc, test }));

// Every dare is a list of steps; it is met when all of them are done at the same time.
const have = (label, now, want) => [`${label} (${Math.max(0, Math.min(want, Math.floor(now)))} of ${want})`, now >= want];
const is = (label, done) => [label, !!done];
const D = (id, name, desc, steps) => ({ id, name, desc, steps, test: (s) => steps(s).every((x) => x[1]) });
const worth = (s, k) => have('Net worth (thousands)', s.age >= 18 ? netWorth(s) / 1000 : 0, k);
const spouse = (s) => Math.max(0, ...s.people.filter((p) => p.rel === 'spouse' && p.alive).map((p) => p.years));
const top = (s) => !!s.job && !s.job.train && s.job.rank === JOB[s.job.id].ranks.length - 1;
const wasJailed = (s) => n(s, 'jailed') > 0;
export const DARES = [
  D('scratch', 'From Nothing', 'Be worth a million without ever inheriting money.', (s) => [worth(s, 1000), is('Never inherit money', !n(s, 'inherited'))]),
  D('honest', 'Spotless', 'Reach 75 without committing a single crime or being fired.', (s) => [have('Reach age', s.age, 75), is('No crimes', !n(s, 'crimes') && !s.record.length), is('Never fired', !n(s, 'fired'))]),
  D('stage', 'Triple Threat', 'Reach 60 in acting, music and sport in one life.', (s) => [have('Acting', s.skills.acting, 60), have('Music', s.skills.music, 60), have('Sport', s.skills.sport, 60)]),
  D('dropout', 'Who Needs Hats', 'Drop out of education, then be worth half a million.', (s) => [is('Drop out', n(s, 'dropouts')), worth(s, 500)]),
  D('nomad', 'Four Passports', 'Live in four different countries.', (s) => [have('Countries', s.countries.length, 4)]),
  D('zoo', 'Small Zoo', 'Have four pets of four different kinds at once.', (s) => [have('Kinds of pet at home', new Set(living(s, 'pet').map((p) => p.species)).size, 4)]),
  D('redeem', 'Second Chapter', 'Go to prison, then earn a university degree.', (s) => [is('Serve time', wasJailed(s) && s.record.length > 0), is('Get out', wasJailed(s) && !s.prison), is('Hold a degree at least four years after the sentence', s.edu.includes('uni') && s.record.length > 0 && s.age > s.record[0].age + 3)]),
  D('tunnel', 'Slippery', 'Escape from prison twice.', (s) => [have('Escapes', n(s, 'escapes'), 2)]),
  D('clan', 'Long Table', 'Have four children, all alive and close to you, after 60.', (s) => [have('Reach age', s.age, 60), have('Children close to you', living(s, 'child').filter((p) => p.bond >= 50).length, 4)]),
  D('gold', 'Golden Years', 'Stay with the same spouse for 45 years.', (s) => [have('Years married', spouse(s), 45)]),
  D('saint', 'Give It Away', 'Give 100,000 to charity.', (s) => [have('Given (thousands)', n(s, 'donated') / 1000, 100)]),
  D('brains', 'All the Hats', 'Hold a medical degree and a law degree.', (s) => [is('First degree', s.edu.includes('uni')), is('Medical degree', s.edu.includes('med')), is('Law degree', s.edu.includes('law'))]),
  D('mayor', 'Local Legend', 'Win an election before you turn 30.', (s) => [is('Enter politics', s.flags.was_politician), is('Hold office', s.special && s.special.type === 'politician' && s.special.office > 0), is('Be under 30', s.age < 30)]),
  // Multi-step dares
  D('mailroom', 'Mailroom to Boardroom', 'Start at the bottom without a degree, and end up running the place.', (s) => [is('Get in at the bottom', s.flags.via_bottom), is('Earn the real title', s.flags.bottomToTop || (s.job && s.job.via === 'bottom' && !s.job.train)), is('Reach the top of that ladder', s.flags.bottomToTop)]),
  D('toolbox', 'Made With Hands', 'Learn a trade, reach the top of it, then open your own firm.', (s) => [is('Finish trade school or qualify as an apprentice', n(s, 'qualified') || s.creds.some((c) => c.startsWith('ts_'))), is('Work in the trades', s.fields.includes('Trades')), is('Reach the top of a ladder', n(s, 'tops')), is('Start a business', s.flags.was_business)]),
  D('sevenhats', 'Seven Hats', 'Work in seven different fields.', (s) => [have('Fields', s.fields.length, 7)]),
  D('uniform', 'Yes, Sergeant', 'Serve four years, then reach the top of a civilian career.', (s) => [have('Years of service', n(s, 'service'), 4), is('Leave the military', s.job && JOB[s.job.id].field !== 'Military'), is('Reach the top rank there', top(s) && JOB[s.job.id].field !== 'Military')]),
  D('comeback', 'Phoenix Accounting', 'Go bankrupt, then be worth a million.', (s) => [is('Go bankrupt', n(s, 'bankrupt')), worth(s, 1000)]),
  D('freshstart', 'Fresh Paint', 'Learn a trade in prison, get out, and earn two promotions.', (s) => [is('Earn a prison certificate', s.creds.some((c) => c.startsWith('pr_'))), is('Get out', wasJailed(s) && !s.prison), have('Promotions', n(s, 'promotions'), 2), is('Not on the run', !s.flags.fugitive)]),
  D('renaissance', 'Polymath', 'Hold a doctorate, play music at 60 and be fit at 60.', (s) => [is('Doctorate', s.edu.includes('phd')), have('Music', s.skills.music, 60), have('Reach age', s.age, 60), have('Health', s.stats.health, 70)]),
  D('fullhouse', 'Full House', 'A home that is paid off, a spouse, two children and a pet, all at once.', (s) => [is('A home with no mortgage', s.homes.some((h) => h.owed <= 0)), is('A spouse', living(s, 'spouse').length), have('Children', living(s, 'child').length, 2), is('A pet', living(s, 'pet').length)]),
  D('steadyhand', 'Steady Under Pressure', 'Do brilliantly in twelve mini-games.', (s) => [have('Mini-games at 80% or better', n(s, 'miniWins'), 12)]),
  D('planner', 'List Person', 'Reach 25 short-term goals.', (s) => [have('A good start', n(s, 'goals'), 10), have('Goals reached', n(s, 'goals'), 25)]),
  D('landlord', 'Four Kettles', 'Own four homes at the same time.', (s) => [have('Homes', s.homes.length, 4)]),
  D('unplugged', 'Simple Life', 'Reach 80, happy, without ever being rich or famous.', (s) => [have('Reach age', s.age, 80), have('Happiness', s.stats.joy, 70), is('Worth under 250,000', netWorth(s) < 250000), is('Fame under 10', s.fame < 10)]),
  D('twolives', 'Two Careers, One Life', 'Reach the top of two different career ladders.', (s) => [have('Ladders climbed to the top', n(s, 'tops'), 2)]),
  D('encore', 'Encore', 'Be a star in two different arts: an actor and a musician, with 50 fame.', (s) => [is('Work as an actor', s.flags.was_actor), is('Work as a musician', s.flags.was_musician), have('Fame', s.fame, 50)]),
  D('selftaught', 'Module Ten', 'No degree: three online courses and a career in technology.', (s) => [is('No university degree', !s.edu.includes('uni')), have('Courses finished', n(s, 'courses'), 3), is('Work in technology', s.fields.includes('Technology'))]),
];
export const DARE = Object.fromEntries(DARES.map((d) => [d.id, d]));
// For the page: the active dare first, then up to three short-term goals. Reads the life and changes nothing.
export function goalProgress(s) {
  const d = s.challenge && DARE[s.challenge], out = [];
  if (d) { const steps = d.steps(s).map(([text, done]) => ({ text, done })); out.push({ id: d.id, kind: 'dare', name: d.name, desc: d.desc, steps, done: steps.every((x) => x.done), reward: 'A place in your collection' }); }
  return out.concat(goalList(s));
}
export const describeAge = (s) => cap(String(s.age));

// Returns ids that are true now. The caller compares them with the profile.
export function earned(s) {
  return { achievements: ACHIEVEMENTS.filter((a) => a.test(s)).map((a) => a.id), dare: s.challenge && DARE[s.challenge] && DARE[s.challenge].test(s) ? s.challenge : null };
}
