// Six special careers. Each one owns s.special and has its own yearly rhythm.
import { chance, int, pick, range } from './rng.js';
import { clamp, fx, log, money } from './util.js';
import { OFFICE } from './jobs.js';

export const SPORTS = ['Football', 'Basketball', 'Tennis', 'Cricket', 'Volleyball', 'Hockey'];
export const TIERS = ['Amateur side', 'Regional league', 'Second division', 'Top division', 'World-class club'];
const TIER_PAY = [4000, 26000, 95000, 620000, 3600000];
export const NICHES = ['Cooking disasters', 'Tiny woodworking', 'Honest reviews', 'Bird facts', 'Speed-cleaning', 'Retro gadgets', 'Long walks'];
export const GENRES = ['Folk', 'Indie rock', 'Synth pop', 'Jazz', 'Hip-hop', 'Country', 'Opera'];
export const INDUSTRIES = {
  bakery: { name: 'Bakery', start: 25000, size: 1, margin: .5, field: 'Food' },
  repair: { name: 'Bike repair shop', start: 18000, size: .8, margin: .55 },
  brew: { name: 'Ginger beer brewery', start: 60000, size: 2, margin: .45 },
  games: { name: 'Board game publisher', start: 45000, size: 2.2, margin: .5 },
  apps: { name: 'App studio', start: 80000, size: 5, margin: .6, field: 'Technology' },
  hotel: { name: 'Small hotel chain', start: 400000, size: 14, margin: .35 },
  stall: { name: 'Market stall', start: 4000, size: .5, margin: .55 },
  clean: { name: 'Cleaning company', start: 9000, size: .8, margin: .5, field: 'Service' },
  truck: { name: 'Food truck', start: 32000, size: 1.1, margin: .5, field: 'Food' },
  salon: { name: 'Hair salon', start: 30000, size: 1, margin: .52, field: 'Service' },
  build: { name: 'Building firm', start: 55000, size: 2, margin: .45, field: 'Trades' },
  garden: { name: 'Garden centre', start: 70000, size: 1.8, margin: .46, field: 'Outdoors' },
  shop: { name: 'Bookshop with a cat', start: 38000, size: 1, margin: .45, field: 'Retail' },
  gym: { name: 'Very friendly gym', start: 90000, size: 2.3, margin: .48, field: 'Sport' },
  studio: { name: 'Film studio', start: 220000, size: 7, margin: .42, field: 'Creative' },
  clinic: { name: 'Private clinic', start: 260000, size: 8, margin: .42, field: 'Health' },
  haul: { name: 'Haulage company', start: 150000, size: 5, margin: .38, field: 'Logistics' },
};
const A = ['The Last', 'Midnight', 'Seven', 'A Quiet', 'The Paper', 'Bicycle', 'My Cousin\'s', 'Under the', 'Almost', 'The Glass'];
const B = ['Orchard', 'Lighthouse', 'Accountants', 'Harbour', 'Tiger', 'Summer', 'Elevator', 'Verdict', 'Umbrella', 'Astronaut'];
const KIND = [['Advert', 0], ['Student film', 0], ['Stage play', 1], ['TV episode', 1], ['TV lead', 2], ['Indie film', 2], ['Studio film', 3], ['Blockbuster', 4]];
const ROLE_PAY = [1800, 9000, 48000, 380000, 2400000];

export function refreshRoles(s) {
  const reach = Math.min(4, Math.floor(s.fame / 22) + s.special.agent);
  s.special.roles = [0, 1, 2].map(() => {
    const kinds = KIND.filter((k) => k[1] <= reach + 1 && k[1] >= reach - 2);
    const [kind, size] = pick(s, kinds);
    return { title: `${pick(s, A)} ${pick(s, B)}`, kind, size, diff: clamp(size * 19 + int(s, 2, 22)), pay: Math.round(ROLE_PAY[size] * range(s, .6, 1.5) / 100) * 100 };
  });
}
export const auditionOdds = (s, r) => clamp(.38 + (s.skills.acting - r.diff) / 85 + s.special.agent * .07 + (s.stats.charm - 50) / 320 + s.fame / 400, .03, .93);

export function startSpecial(s, type, opt) {
  const k = { type, years: 0 };
  if (type === 'actor') Object.assign(k, { agent: 0, roles: [], credits: 0, awards: 0, income: 0 });
  if (type === 'musician') Object.assign(k, { genre: opt, songs: [], label: 0, albums: 0, hits: 0, income: 0, best: 0 });
  if (type === 'athlete') Object.assign(k, { sport: opt, tier: s.skills.sport > 72 ? 2 : s.skills.sport > 55 ? 1 : 0, form: 50, pay: 0, trophies: 0, injured: 0, focus: 'balance' });
  if (type === 'creator') Object.assign(k, { niche: opt, subs: int(s, 20, 200), fatigue: 0, posts: 0, trend: pick(s, NICHES), income: 0, merch: false });
  if (type === 'politician') Object.assign(k, { office: 0, approval: int(s, 35, 50), chest: 0, term: 0, promises: 0 });
  if (type === 'business') {
    const ind = INDUSTRIES[opt];
    s.money -= ind.start;
    Object.assign(k, { ind: opt, name: `${s.last} & ${pick(s, ['Co', 'Sons', 'Daughters', 'Friends', 'Nobody Else', 'Cat'])}`, cash: Math.round(ind.start * .6), staff: 2, quality: int(s, 35, 50) + (ind.field && s.fields.includes(ind.field) ? 12 : 0), brand: 10, price: 'mid', value: ind.start, last: 0 });
  }
  s.special = k;
  if (type !== 'creator') { s.job = null; }
  s.retired = false;
  if (type === 'athlete') k.pay = TIER_PAY[k.tier];
  if (type === 'actor') refreshRoles(s);
  s.counts.specials = (s.counts.specials || 0) + 1;
  s.flags['was_' + type] = true;
}

export const subsText = (n) => n >= 1e6 ? (n / 1e6).toFixed(1) + 'm' : n >= 1e4 ? Math.round(n / 1000) + 'k' : String(Math.round(n));

export function specialYear(s, sys) {
  const k = s.special; if (!k) return 0;
  k.years++;
  if (k.type !== 'creator') s.workYears++;
  let gross = 0;
  if (k.type === 'actor') {
    gross = k.income; k.income = Math.round(k.income * .06); // residuals
    s.fame = clamp(s.fame - 2.5);
    refreshRoles(s);
  }
  if (k.type === 'musician') {
    gross = k.income; k.income = Math.round(k.income * .18); // royalties
    s.fame = clamp(s.fame - 2);
  }
  if (k.type === 'athlete') {
    gross = k.pay;
    const age = Math.max(0, s.age - 31);
    s.skills.sport = clamp(s.skills.sport + (k.focus === 'skill' ? 4 : 1.5) - age * .7);
    s.hidden.fit = clamp(s.hidden.fit + (k.focus === 'fitness' ? 7 : 2) - age);
    if (k.focus === 'rest') { k.form = clamp(k.form + 8); s.stats.health = clamp(s.stats.health + 3); }
    if (k.injured) { k.injured--; k.form = clamp(k.form - 15); log(s, 'You watched the season from a very comfortable bench.', -1); }
    else sys(s, 'bigmatch', {});
    if (s.age > 33 && s.skills.sport < 45 + k.tier * 8 && k.tier > 0) { k.tier--; k.pay = Math.round(TIER_PAY[k.tier] * .9); log(s, `The club moved you down to the ${TIERS[k.tier].toLowerCase()}.`, -1); }
    if (s.age >= 42) { log(s, `Your knees held a meeting and voted for retirement. Your ${k.sport.toLowerCase()} career is over.`); s.special = null; s.fame = clamp(s.fame - 3); s.retired = false; }
  }
  if (k.type === 'creator') {
    if (!k.posts) k.subs *= .9;
    k.fatigue = clamp(k.fatigue - (k.posts ? 6 : 35)); k.posts = 0;
    k.trend = pick(s, NICHES);
    gross = Math.round(Math.pow(k.subs, .93) * .32 * (k.merch ? 1.35 : 1)) + k.income; k.income = 0;
    gross = Math.min(gross, 9e6);
    s.fame = clamp(s.fame + (Math.log10(Math.max(1, k.subs)) * 11 - 22 - s.fame) * .25);
    if (k.fatigue > 75 && chance(s, .4)) { fx(s, { cond: 'burnout' }); log(s, 'You filmed an apology video about being tired, and were too tired to upload it.', -1); }
  }
  if (k.type === 'politician') {
    gross = [0, 28000, 74000, 118000, 165000, 260000][k.office];
    k.approval = clamp(k.approval + range(s, -7, 5)); k.term++;
    s.fame = clamp(Math.max(s.fame - 1, k.office * 13));
    if (k.office > 0) { if (k.term >= 4) sys(s, 'reelection', {}); else sys(s, 'bill', { bill: int(s, 0, 7) }); }
  }
  if (k.type === 'business') gross = businessYear(s, k);
  return Math.max(0, Math.round(gross));
}

export function businessYear(s, k) {
  const ind = INDUSTRIES[k.ind];
  const price = { low: 1.35, mid: 1, high: .62 }[k.price], unit = { low: .72, mid: 1, high: 1.5 }[k.price];
  const want = 34000 * ind.size * price * (.35 + k.quality / 75 + k.brand / 60) * (k.price === 'high' ? .4 + k.quality / 80 : 1) * range(s, .7, 1.3);
  const canMake = k.staff * 62000 * Math.sqrt(ind.size);
  const sales = Math.min(want * (1 + k.brand / 25), canMake) * unit;
  const costs = sales * (1 - ind.margin) + k.staff * 21000 + 4000 * ind.size;
  const profit = Math.round(sales - costs);
  k.last = profit; k.cash += profit;
  k.quality = clamp(k.quality - int(s, 2, 6)); k.brand = clamp(k.brand + (k.quality - 50) / 12 + 1);
  k.value = Math.max(0, Math.round(k.cash + Math.max(0, profit) * 4.2 + k.brand * 400 * ind.size));
  let pay = 0;
  if (profit > 0) { pay = Math.round(profit * .5); k.cash -= pay; log(s, `${k.name} made ${money(s, profit)} and paid you half.`, 1); }
  else log(s, `${k.name} lost ${money(s, -profit)} this year.`, -1);
  if (k.cash < -ind.start * .8) {
    log(s, `${k.name} ran out of money and closed. You kept the sign.`, -1);
    s.money -= Math.round(ind.start * .2); fx(s, { j: -14 }); s.counts.failedBiz = (s.counts.failedBiz || 0) + 1; s.special = null;
  } else if (k.value > 1e6) s.flags.bigBiz = true;
  return pay;
}
export const campaignCost = [3000, 15000, 60000, 180000, 400000];
export const voteOdds = (s, target) => {
  const k = s.special;
  return clamp(.42 + (k.approval - 50) / 90 + (s.stats.charm - 50) / 400 + (s.stats.wits - 50) / 400 + s.fame / 500 - target * .045 - s.record.length * .1 + (s.hidden.karma - 50) / 500, .04, .9);
};
export const athleteLevel = (s) => s.skills.sport * .65 + s.hidden.fit * .2 + s.special.form * .15;
export { OFFICE, TIER_PAY };
