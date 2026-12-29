import { COUNTRY } from '../data/countries.js';
import { HOME_TYPES, HOME_QUIRKS, CAR_TYPES, STOCKS, PETS } from '../data/assets.js';
import { int, next, pick, range, sample } from './rng.js';
import { clamp, living, log, money, parents, partner } from './util.js';
import { salary } from './people.js';

const by = (arr) => Object.fromEntries(arr.map((x) => [x.id, x]));
export const HOME = by(HOME_TYPES), CAR = by(CAR_TYPES), STOCK = by(STOCKS), PET = by(PETS);
export const LIFESTYLE = {
  frugal: { name: 'Frugal', cost: 9000, share: .3, joy: -2 },
  normal: { name: 'Comfortable', cost: 15000, share: .5, joy: 0 },
  lavish: { name: 'Lavish', cost: 32000, share: .72, joy: 4 },
};
export const RENT = 9500;

export const stockValue = (s) => STOCKS.reduce((t, k) => t + (s.stocks[k.id] || 0) * s.prices[k.id], 0);
export const debt = (s) => s.loans.reduce((t, l) => t + l.left, 0) + s.homes.reduce((t, h) => t + h.owed, 0);
export function netWorth(s) {
  const biz = s.special && s.special.type === 'business' ? s.special.value : 0;
  return Math.round(s.money + s.savings + stockValue(s) + biz - debt(s) + s.homes.reduce((t, h) => t + h.value, 0) + s.cars.reduce((t, c) => t + c.value, 0));
}
export function refreshMarkets(s) {
  s.homeMarket = sample(s, HOME_TYPES, 5).map((t) => ({ type: t.id, quirk: pick(s, HOME_QUIRKS), price: Math.round(range(s, t.price[0], t.price[1])) * 1000, cond: int(s, 35, 100) }));
  s.carMarket = sample(s, CAR_TYPES, 5).map((t) => ({ type: t.id, price: Math.round(range(s, t.price[0], t.price[1]) * 10) * 100, cond: int(s, 30, 100) }));
}
export function stepPrices(s) {
  for (const k of STOCKS) {
    const n = (next(s) + next(s) + next(s) - 1.5) / .75; // roughly bell shaped, -2..2
    const f = Math.exp(k.drift - (k.swing * k.swing) / 4 + n * k.swing * .75);
    s.moves[k.id] = f - 1;
    s.prices[k.id] = clamp(s.prices[k.id] * f, .01, 1e5);
  }
}
export function taxOn(s, income) {
  const t = COUNTRY[s.country].tax, free = 9000;
  let tax = Math.max(0, Math.min(income, 60000) - free) * t;
  tax += Math.max(0, Math.min(income, 200000) - 60000) * (t + .08);
  tax += Math.max(0, income - 200000) * (t + .15);
  return Math.round(tax);
}
export const livesAtHome = (s) => !s.homes.length && s.age < 24 && parents(s).some((p) => p.bond > 20) && !living(s, 'spouse').length;

// Yearly bills. `gross` is this year's taxable income.
export function yearMoney(s, gross) {
  const bill = [];
  const add = (label, amount) => { amount = Math.round(amount); if (amount) bill.push({ label, amount }); };
  add('Income', gross);
  add('Tax', -taxOn(s, gross));
  if (s.pension) add('Pension', s.pension);
  if (s.savings) { const i = Math.round(s.savings * .025); s.savings += i; }
  if (s.age >= 18 && !s.prison) {
    const life = LIFESTYLE[s.lifestyle], home = livesAtHome(s);
    const net = Math.max(0, gross - taxOn(s, gross) + (s.pension || 0));
    const studying = s.school && ['uni', 'grad', 'trade'].includes(s.school.stage);
    const mate = living(s, 'spouse')[0];
    const benefitsDue = !gross && !s.pension;
    let cost = Math.max(life.cost * (home || studying ? .35 : benefitsDue ? .7 : 1), 0) + Math.min(2e6, Math.max(0, net - 30000) * life.share);
    const benefits = !gross && !s.pension && !studying ? 14000 : 0; // a thin safety net
    if (benefits) add('Benefits', benefits);
    if (studying) add('Student support', 8500);
    if (mate) add(`${mate.first}'s share of the bills`, Math.min(salary(mate) * .45, 45000));
    add('Living costs', -cost);
    if (!s.homes.some((h) => !h.let) && !home) add('Rent', -RENT * (studying ? .5 : 1));
    const kids = living(s, 'child').filter((c) => c.age < 18).length;
    add('Raising children', -kids * 4200);
  }
  for (const h of s.homes) {
    if (h.owed > 0) {
      const interest = h.owed * .045, pay = Math.min(h.owed + interest, h.pay);
      h.owed = Math.max(0, Math.round(h.owed + interest - pay));
      add('Mortgage', -pay);
    }
    add('Home upkeep', -h.value * .011);
    if (h.let) add('Rent received', h.value * .052);
    h.value = Math.round(h.value * range(s, .97, 1.075));
    h.cond = clamp(h.cond - int(s, 1, 4));
    if (h.cond < 25) h.value = Math.round(h.value * .97);
  }
  for (const c of s.cars) {
    add(CAR[c.type].name + ' running costs', -(500 + c.value * .05));
    c.value = Math.round(c.value * (c.type === 'classic' ? range(s, .97, 1.08) : .87));
    c.cond = clamp(c.cond - int(s, 3, 9));
  }
  for (const p of living(s, 'pet')) add(p.first + "'s food and vet", s.age < 18 ? 0 : -PET[p.species].upkeep);
  for (const l of s.loans) {
    if (l.type === 'student' && gross < 28000) { l.left = Math.round(l.left * 1.01); continue; }
    const pay = Math.min(l.left * (1 + l.rate), l.pay);
    l.left = Math.max(0, Math.round(l.left * (1 + l.rate) - pay));
    add(l.type === 'student' ? 'Student loan' : 'Loan', -pay);
  }
  s.loans = s.loans.filter((l) => l.left > 0);
  const total = bill.reduce((t, b) => t + b.amount, 0);
  s.money = Math.round(s.money + total);
  s.bill = bill;
  return total;
}

// Runs after the bills. Savings go first, then shares, then cars, then the home.
export function settleDebts(s) {
  if (s.money >= 0) return false;
  if (s.age < 18) { s.money = 0; return false; }
  const take = Math.min(s.savings, -s.money);
  if (take > 0) { s.savings -= take; s.money += take; log(s, `You dipped into your savings: ${money(s, take)}.`, -1); }
  for (const k of STOCKS) if (s.money < 0 && s.stocks[k.id] > 0) {
    s.money += Math.round(s.stocks[k.id] * s.prices[k.id]); s.stocks[k.id] = 0;
    log(s, `You had to sell your shares in ${k.name}.`, -1);
  }
  while (s.money < -12000 && s.cars.length) {
    const c = s.cars.pop(); s.money += Math.round(c.value * .8);
    log(s, `The ${CAR[c.type].name.toLowerCase()} was sold to pay the bills.`, -1);
  }
  if (s.money >= -40000) return false;
  while (s.money < -40000 && s.homes.length) {
    const h = s.homes.pop(), got = Math.round(h.value * .85 - h.owed);
    s.money += got; s.counts.repossessed = (s.counts.repossessed || 0) + 1;
    s.stats.joy = clamp(s.stats.joy - 14);
    log(s, `The bank took back your ${HOME[h.type].name.toLowerCase()} to cover your debts.`, -1);
  }
  if (s.money >= -40000) return false;
  // Bankruptcy: debts are wiped apart from the student loan, and so is everything else.
  s.money = 0; s.loans = s.loans.filter((l) => l.type === 'student'); s.homes = [];
  s.counts.bankrupt = (s.counts.bankrupt || 0) + 1; s.credit = 7;
  s.stats.joy = clamp(s.stats.joy - 18);
  return true;
}
export const partnerIncome = (s) => { const p = partner(s); return p ? salary(p) : 0; };
