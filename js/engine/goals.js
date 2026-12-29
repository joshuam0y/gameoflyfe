// Short-term goals: three at a time, picked to suit the age and the situation.
// The life keeps { active: [{ id, at, b, won? }], done: { id: age } }. `b` holds the counters as they
// were when the goal was set, so "talk to family three times" counts from now, not from birth.
import { sample } from './rng.js';
import { clamp, living, log, partner } from './util.js';
import { netWorth } from './finance.js';
import { CREDS } from '../data/routes.js';

const have = (label, now, want) => [`${label} (${Math.max(0, Math.min(want, Math.floor(now)))} of ${want})`, now >= want];
const flag = (label, done) => [label, !!done];
// G(id, ages, name, description, counters it watches, steps(s, n), { if, again }). n(key) = growth of a counter since the goal was set.
const G = (id, [min, max], name, desc, watch, steps, o = {}) => ({ id, min, max, name, desc, watch: watch.split(' ').filter(Boolean), steps, if: o.if || null, again: !!o.again });
const free = (s) => !s.prison, sch = (s) => !!s.school && !s.prison, job = (s) => !!s.job && !s.prison;
const family = (s) => living(s, 'mother', 'father', 'parent', 'guardian', 'sibling', 'grandparent');
const close = (s, b) => living(s).filter((p) => p.rel !== 'pet' && p.bond >= b).length;

export const GOALS = [
  // Very small
  G('g_noise', [0, 4], 'Make Yourself Heard', 'You are small, but you have lungs.', 'did_tiny:cry did_talk', (s, n) => [have('Cry about something', n('did_tiny:cry'), 1), have('Babble at somebody', n('did_talk'), 1)]),
  G('g_steps', [0, 4], 'First Steps', 'The world starts behind the sofa.', '', (s) => [have('Reach age', s.age, 2)]),
  G('g_dig', [1, 4], 'Explorer, Junior Grade', 'Somebody has to map the living room.', 'did_tiny:explore did_tiny:word', (s, n) => [have('Explore under the sofa', n('did_tiny:explore'), 2), have('Learn a new word', n('did_tiny:word'), 2)]),
  G('g_fans', [0, 4], 'A Loyal Following', 'Be adored by the people who feed you.', '', (s) => [have('Family members with 85 closeness', family(s).filter((p) => p.bond >= 85).length, 1)]),
  G('g_words', [2, 5], 'Say Something', 'Use your words.', 'did_talk did_tiny:word', (s, n) => [have('Talk to people', n('did_talk'), 3)], { again: true }),
  // Childhood
  G('g_reader', [5, 12], 'Under the Covers', 'Read until the torch gives up.', 'did_read', (s, n) => [have('Read books', n('did_read'), 3)]),
  G('g_pal', [5, 12], 'Best Friend', 'Find one and keep them.', 'did_meet', (s) => [flag('Have a friend', living(s, 'friend').length), flag('Be close to a friend (70)', living(s, 'friend').some((p) => p.bond >= 70))]),
  G('g_marks', [5, 11], 'Gold Star', 'It is only a sticker, but it is your sticker.', 'did_sch:study', (s, n) => [have('Study hard', n('did_sch:study'), 1), have('Grades', s.school ? s.school.grades : 0, 65)], { if: sch }),
  G('g_grubby', [5, 12], 'Grass Stains', 'Get properly outside.', 'did_run', (s, n) => [have('Run around', n('did_run'), 3)]),
  G('g_grandpa', [5, 14], 'Old Stories', 'Visit somebody who remembers everything.', '', (s) => [flag('Be close to a grandparent (80)', living(s, 'grandparent').some((p) => p.bond >= 80))], { if: (s) => free(s) && living(s, 'grandparent').length > 0 }),
  G('g_tryit', [8, 15], 'Try Everything Once', 'One lesson each. See what sticks.', 'did_les:act did_les:mus did_les:spo', (s, n) => [flag('Take an acting lesson', n('did_les:act')), flag('Take a music lesson', n('did_les:mus')), flag('Take sports coaching', n('did_les:spo'))]),
  G('g_petkid', [8, 14], 'Something With Fur', 'Ask nicely. Promise to do the walks.', '', (s) => [flag('Have a pet', living(s, 'pet').length)]),
  // Teens
  G('g_club', [12, 17], 'Joiner', 'Find your people. They have a noticeboard.', '', (s) => [flag('Join a school club', s.school && s.school.club), have('Popularity', s.school ? s.school.pop : 0, 50)], { if: sch }),
  G('g_exam', [14, 17], 'Exam Season', 'The highlighters are ready.', 'did_sch:study', (s, n) => [have('Study hard', n('did_sch:study'), 2), have('Grades', s.school ? s.school.grades : 0, 75)], { if: sch }),
  G('g_firstpay', [13, 17], 'Own Money', 'It feels different when you earned it.', 'gigs', (s, n) => [flag('Take a part-time job or do one odd job', s.partTime || n('gigs')), have('Cash saved up (hundreds)', s.money / 100, 5)], { if: free }),
  G('g_hobby', [12, 19], 'Getting Good at Something', 'Choose one thing and annoy the neighbours with it.', '', (s) => [have('Acting, music or sport', Math.max(...Object.values(s.skills)), 40)]),
  G('g_wheels', [17, 24], 'The Open Road', 'Freedom, plus insurance.', '', (s) => [flag('Pass the driving test', s.licences.car)], { if: free }),
  G('g_peace', [12, 17], 'Truce at Home', 'Nobody slams a door for a whole year.', '', (s) => { const p = living(s, 'mother', 'father', 'parent', 'guardian'); return [have('Everybody at home at 65 closeness', p.filter((x) => x.bond >= 65).length, Math.max(1, p.length))]; }),
  // Starting out
  G('g_plan', [18, 24], 'Any Plan At All', 'Study, train or work. Pyjamas do not count.', '', (s) => [flag('Be in education, on a course or in work', s.school || s.course || s.job || s.special)], { if: free }),
  G('g_sidedoor', [18, 35], 'The Side Door', 'Not everybody comes in through reception.', 'did_way', (s, n) => [flag('Try another way into work', n('did_way')), flag('Get a job through it', s.job && !['board', 'trade', 'intern', 'online', 'inside'].includes(s.job.via))], { if: (s) => free(s) && !s.job && !s.special && !s.school }),
  G('g_skillup', [18, 50], 'Certificate for the Wall', 'Learn something with a stamp on it.', '', (s) => [flag('Start a course or trade school', s.course || s.school || s.creds.length), flag('Finish it', s.creds.some((c) => CREDS[c] && ['trade', 'online'].includes(CREDS[c].kind)))], { if: free }),
  G('g_intern', [18, 28], 'Fetch the Coffee', 'The bottom rung is still a rung.', 'interns', (s, n) => [flag('Finish an internship', n('interns'))], { if: (s) => sch(s) && ['uni', 'grad'].includes(s.school.stage) }),
  G('g_cushion', [18, 40], 'A Small Cushion', 'For the day the boiler makes that noise.', '', (s) => [have('Savings (thousands)', s.savings / 1000, 5)], { if: free }),
  G('g_date', [18, 45], 'Table for Two', 'Meet somebody. Be yourself, but tidier.', 'did_date', (s, n) => [flag('Go on a date', n('did_date')), flag('Be in a relationship', partner(s))], { if: (s) => free(s) && !partner(s) }),
  G('g_qualify', [16, 40], 'Finish the Training', 'Tea first, then the real tools.', '', (s) => [flag('Keep the job', s.job), flag('Qualify', s.job && !s.job.train)], { if: (s) => job(s) && s.job.train > 0 }),
  G('g_firstjob', [18, 40], 'Name on the Rota', 'Send the letters. Wear the shoes.', 'did_apply did_way', (s, n) => [have('Apply for jobs', n('did_apply') + n('did_way'), 2), flag('Get hired', s.job)], { if: (s) => free(s) && !s.job && !s.special && !s.school }),
  // The working middle
  G('g_climb', [20, 60], 'One Rung Up', 'The view is better. The meetings are longer.', 'promotions did_job:hard', (s, n) => [have('Work hard', n('did_job:hard'), 2), flag('Get promoted', n('promotions'))], { if: (s) => job(s) && !s.job.train, again: true }),
  G('g_star', [20, 62], 'Employee of the Decade', 'Be alarmingly good at it.', '', (s) => [have('Work performance', s.job ? s.job.perf : 0, 85)], { if: job }),
  G('g_raise', [20, 60], 'Know Your Worth', 'Then say it out loud.', 'did_job:raise', (s, n) => [flag('Ask for a raise', n('did_job:raise')), have('Work performance', s.job ? s.job.perf : 0, 65)], { if: job, again: true }),
  G('g_keys', [22, 65], 'Front Door', 'A door, and it is yours. The rest is details.', '', (s) => [flag('Own a home', s.homes.length)], { if: free }),
  G('g_ring', [20, 70], 'For Keeps', 'You have found a good one. Say so.', 'did_romance', (s, n) => [have('Plan a romantic evening', n('did_romance'), 1), flag('Get married', living(s, 'spouse').length)], { if: (s) => free(s) && living(s, 'partner').length > 0 }),
  G('g_spark', [22, 95], 'Still Got It', 'Candles. Again. On purpose.', 'did_romance', (s, n) => [have('Plan romantic evenings', n('did_romance'), 2), flag('Be very close to your spouse (85)', living(s, 'spouse').some((p) => p.bond >= 85))], { if: (s) => free(s) && living(s, 'spouse').length > 0, again: true }),
  G('g_tribe', [20, 90], 'Circle of Chairs', 'Friends do not water themselves.', 'did_talk did_fun', (s, n) => [have('Talk or do something fun', n('did_talk') + n('did_fun'), 5), have('People at 60 closeness', close(s, 60), 4)], { again: true }),
  G('g_homework', [22, 65], 'Fractions Again', 'You did not enjoy them the first time either.', 'did_homework', (s, n) => [have('Help with homework', n('did_homework'), 3)], { if: (s) => free(s) && living(s, 'child').some((p) => p.age >= 5 && p.age < 16) }),
  G('g_nest', [30, 70], 'Six Figures, Quietly', 'Be worth a hundred thousand.', '', (s) => [have('Net worth (thousands)', netWorth(s) / 1000, 100)], { if: free }),
  G('g_million', [35, 80], 'Two Commas', 'Be worth a million.', '', (s) => [have('Halfway there (thousands)', netWorth(s) / 1000, 500), have('Net worth (thousands)', netWorth(s) / 1000, 1000)], { if: (s) => free(s) && netWorth(s) > 150000 }),
  G('g_shape', [25, 75], 'Touch Your Toes', 'Or at least wave at them.', 'did_run did_gym', (s, n) => [have('Run or train', n('did_run') + n('did_gym'), 4), have('Health', s.stats.health, 75)], { if: free, again: true }),
  G('g_debtfree', [25, 75], 'Nothing in Red', 'Open every envelope.', '', (s) => [flag('Owe the bank nothing', !s.loans.length), flag('Have money in your account', s.money > 0)], { if: (s) => free(s) && s.loans.length > 0 }),
  G('g_away', [20, 85], 'Somewhere Else', 'Bring back a magnet.', 'trips', (s, n) => [flag('Take a trip', n('trips'))], { if: free, again: true }),
  G('g_good', [14, 95], 'Useful to Somebody', 'Bring gloves.', 'did_volunteer', (s, n) => [have('Volunteer', n('did_volunteer'), 2)], { if: free, again: true }),
  G('g_fame', [18, 70], 'Recognised at the Bakery', 'Strangers nod. You nod back.', '', (s) => [have('Fame', s.fame, 25)], { if: (s) => free(s) && s.special && s.special.type !== 'business' }),
  G('g_boss', [20, 65], 'Keep the Lights On', 'A company is mostly teabags and nerve.', 'did_biz:better did_biz:ads', (s, n) => [flag('Improve the product', n('did_biz:better')), flag('Advertise', n('did_biz:ads')), have('Product quality', s.special && s.special.quality ? s.special.quality : 0, 65)], { if: (s) => free(s) && s.special && s.special.type === 'business' }),
  // Later
  G('g_finish', [58, 72], 'The Last Meeting', 'Leave while they are still clapping.', '', (s) => [have('Years of work', s.workYears, 25), flag('Retire', s.retired)], { if: free }),
  G('g_grand', [50, 95], 'Sweets in Every Pocket', 'Spoil somebody small.', '', (s) => [flag('Be close to a grandchild (75)', living(s, 'grandchild').some((p) => p.bond >= 75))], { if: (s) => living(s, 'grandchild').length > 0 }),
  G('g_mind', [60, 110], 'Sharp as a Tack', 'Use it. It enjoys being used.', 'did_read', (s, n) => [have('Read books', n('did_read'), 3)], { again: true }),
  G('g_mend', [50, 110], 'Mend Something Old', 'It is late, but it is not too late.', 'did_makeup did_talk', (s, n) => [have('Talk to people or make up with an ex', n('did_talk') + n('did_makeup'), 4)], { again: true }),
  G('g_calm', [60, 115], 'A Good Chair', 'Sit in it. Be pleased.', 'did_meditate', (s, n) => [have('Meditate', n('did_meditate'), 2), have('Happiness', s.stats.joy, 70)], { if: free, again: true }),
  G('g_ninety', [80, 89], 'Ninety Candles', 'Warn the fire brigade.', '', (s) => [have('Reach age', s.age, 90)]),
  G('g_century', [90, 99], 'Three Digits', 'Go on, then.', '', (s) => [have('Reach age', s.age, 100)]),
  // Inside
  G('g_behave', [18, 110], 'Model Resident', 'Fold the sheets. Say good morning.', 'did_in:work', (s, n) => [have('Work in the laundry', n('did_in:work'), 2), have('Conduct', s.prison ? s.prison.conduct : 0, 75)], { if: (s) => !!s.prison }),
  G('g_inside', [18, 110], 'Time Well Spent', 'Leave with more than you brought.', '', (s) => [flag('Earn a certificate in prison', s.creds.some((c) => CREDS[c] && CREDS[c].kind === 'inside'))], { if: (s) => !!s.prison }),
  G('g_daylight', [18, 110], 'Bright Daylight', 'Walk out of the front door, or some other door.', 'did_in:read', (s, n) => [have('Use the library', n('did_in:read'), 1), flag('Be free', !s.prison)], { if: (s) => !!s.prison || s.goals.active.some((g) => g.id === 'g_daylight') }),
  G('g_letters', [18, 110], 'Stamps', 'Somebody out there reads them twice.', 'did_talk did_in:gym', (s, n) => [have('Write letters', n('did_talk'), 2), have('Use the yard', n('did_in:gym'), 2)], { if: (s) => !!s.prison, again: true }),
  // Always possible, so there are always three
  G('g_happy', [5, 121], 'A Good Year', 'Do things that make you hum.', '', (s) => [have('Happiness', s.stats.joy, 80)], { again: true }),
  G('g_chat', [5, 121], 'Have You Eaten?', 'Check in on your people.', 'did_talk', (s, n) => [have('Talk to people or write to them', n('did_talk'), 3)], { again: true }),
  G('g_fresh', [5, 121], 'Fresh Air', 'It is free and there is a lot of it.', 'did_run did_in:gym', (s, n) => [have('Go for runs or use the yard', n('did_run') + n('did_in:gym'), 2)], { again: true }),
  G('g_page', [5, 121], 'One More Chapter', 'You were going to sleep an hour ago.', 'did_read did_in:read', (s, n) => [have('Read', n('did_read') + n('did_in:read'), 2)], { again: true }),
  G('g_toddle', [0, 4], 'Still Here', 'You have learned what a year is.', '', (s, n, g) => [have('Birthdays from now', s.age - g.at, 1)], { again: true }),
  G('g_adored', [0, 4], 'Charm Offensive', 'Babble until somebody melts.', 'did_talk', (s, n) => [have('Babble at people', n('did_talk'), 2)], { again: true }),
];
export const GOAL = Object.fromEntries(GOALS.map((g) => [g.id, g]));
export const goalSteps = (s, a) => GOAL[a.id].steps(s, (k) => (s.counts[k] || 0) - (a.b[k] || 0), a).map(([text, done]) => ({ text, done: !!done }));
const complete = (s, a) => goalSteps(s, a).every((x) => x.done);
const start = (s, g) => ({ id: g.id, at: s.age, b: Object.fromEntries(g.watch.map((k) => [k, s.counts[k] || 0])) });
const suits = (s, g) => s.age >= g.min && s.age <= g.max && (!g.if || !!g.if(s));

// Drops what was won in an earlier year or no longer applies, then fills up to three.
export function refreshGoals(s) {
  const o = s.goals;
  o.active = o.active.filter((a) => a.won != null ? a.won >= s.age : suits(s, GOAL[a.id]));
  const fits = GOALS.filter((g) => suits(s, g) && !o.active.some((a) => a.id === g.id) && !complete(s, start(s, g)));
  const fresh = fits.filter((g) => o.done[g.id] == null), old = fits.filter((g) => o.done[g.id] != null && g.again);
  // Specific goals first, the evergreen ones only when nothing better fits.
  const easy = ['g_happy', 'g_chat', 'g_fresh', 'g_page', 'g_toddle', 'g_adored'], rank = [fresh.filter((g) => !easy.includes(g.id)), old.concat(fresh.filter((g) => easy.includes(g.id)))];
  for (const list of rank) for (const g of sample(s, list, Math.max(0, 3 - o.active.length))) o.active.push(start(s, g));
}
// Pays out finished goals once. Returns their names.
export function settleGoals(s) {
  const won = [];
  if (s.dead) return won;
  for (const a of s.goals.active) if (a.won == null && complete(s, a)) {
    a.won = s.age; s.goals.done[a.id] = s.age; s.counts.goals = (s.counts.goals || 0) + 1; won.push(GOAL[a.id].name);
    const lucky = s.luck < 6; if (lucky) s.luck++; else s.stats.joy = clamp(s.stats.joy + 3);
    log(s, `Goal reached: ${GOAL[a.id].name}. ${lucky ? 'You feel a little luckier.' : 'You feel rather pleased.'}`, 1);
  }
  return won;
}
// What the page shows: reads the life, changes nothing.
export const goalList = (s) => s.goals.active.map((a) => { const g = GOAL[a.id], steps = goalSteps(s, a); return { id: g.id, kind: 'goal', name: g.name, desc: g.desc, steps, done: a.won != null || steps.every((x) => x.done), reward: 'A little luck' }; });
