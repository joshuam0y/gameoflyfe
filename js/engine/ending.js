import { CONDITION } from '../data/conditions.js';
import { COUNTRY } from '../data/countries.js';
import { netWorth } from './finance.js';
import { jobTitle } from './jobs.js';
import { eduText } from './school.js';
import { cap, living, money } from './util.js';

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
].map(([id, name, desc, test]) => ({ id, name, desc, test }));

export const DARES = [
  { id: 'scratch', name: 'From Nothing', desc: 'Be worth a million without ever inheriting money.', test: (s) => s.age >= 18 && netWorth(s) >= 1e6 && !n(s, 'inherited') },
  { id: 'honest', name: 'Spotless', desc: 'Reach 75 without committing a single crime or being fired.', test: (s) => s.age >= 75 && !n(s, 'crimes') && !n(s, 'fired') && !s.record.length },
  { id: 'stage', name: 'Triple Threat', desc: 'Reach 60 in acting, music and sport in one life.', test: (s) => s.skills.acting >= 60 && s.skills.music >= 60 && s.skills.sport >= 60 },
  { id: 'dropout', name: 'Who Needs Hats', desc: 'Drop out of education, then be worth half a million.', test: (s) => n(s, 'dropouts') > 0 && netWorth(s) >= 5e5 },
  { id: 'nomad', name: 'Four Passports', desc: 'Live in four different countries.', test: (s) => s.countries.length >= 4 },
  { id: 'zoo', name: 'Small Zoo', desc: 'Have four pets of four different kinds at once.', test: (s) => new Set(living(s, 'pet').map((p) => p.species)).size >= 4 },
  { id: 'redeem', name: 'Second Chapter', desc: 'Go to prison, then earn a university degree.', test: (s) => n(s, 'jailed') > 0 && s.edu.includes('uni') && s.record.length > 0 && !s.prison && s.age > s.record[0].age + 3 },
  { id: 'tunnel', name: 'Slippery', desc: 'Escape from prison twice.', test: (s) => n(s, 'escapes') >= 2 },
  { id: 'clan', name: 'Long Table', desc: 'Have four children, all alive and close to you, after 60.', test: (s) => s.age >= 60 && living(s, 'child').filter((p) => p.bond >= 50).length >= 4 },
  { id: 'gold', name: 'Golden Years', desc: 'Stay with the same spouse for 45 years.', test: (s) => s.people.some((p) => p.rel === 'spouse' && p.alive && p.years >= 45) },
  { id: 'saint', name: 'Give It Away', desc: 'Give 100,000 to charity.', test: (s) => n(s, 'donated') >= 100000 },
  { id: 'brains', name: 'All the Hats', desc: 'Hold a medical degree and a law degree.', test: (s) => s.edu.includes('med') && s.edu.includes('law') },
  { id: 'mayor', name: 'Local Legend', desc: 'Win an election before you turn 30.', test: (s) => s.age < 30 && s.special && s.special.type === 'politician' && s.special.office > 0 },
];
export const DARE = Object.fromEntries(DARES.map((d) => [d.id, d]));
export const describeAge = (s) => cap(String(s.age));

// Returns ids that are true now. The caller compares them with the profile.
export function earned(s) {
  return { achievements: ACHIEVEMENTS.filter((a) => a.test(s)).map((a) => a.id), dare: s.challenge && DARE[s.challenge] && DARE[s.challenge].test(s) ? s.challenge : null };
}
