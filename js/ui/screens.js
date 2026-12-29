import { h, rings, icon, ringColour } from './dom.js';
import { COUNTRIES, COUNTRY } from '../data/countries.js';
import { CONDITION } from '../data/conditions.js';
import { ACHIEVEMENTS, DARES, DARE, EPITAPHS, EPITAPH } from '../engine/ending.js';
import { chapter, heirs, jobTitle, money, netWorth, living } from '../engine/game.js';
import { jobOf } from '../engine/people.js';
import { cap, relName } from '../engine/util.js';
import { eduText, STAGE } from '../engine/school.js';
import { SLOTS } from '../engine/save.js';
import { subsText, TIERS } from '../engine/special.js';

export const TITLE = 'Game of Lyfe';
export const btn = (label, onclick, cls = '', props = {}) => h('button', { type: 'button', class: 'btn ' + cls, onclick, ...props }, label);

export function home(app) {
  const slots = Array.from({ length: SLOTS }, (_, i) => {
    const s = app.store.loadLife(i);
    if (!s) return h('li', { class: 'slot empty' }, h('button', { type: 'button', class: 'slotmain', onclick: () => app.go('create', i) }, h('span', { class: 'plus', 'aria-hidden': 'true' }, '+'), h('span', {}, h('strong', {}, 'New life'), h('small', {}, `Slot ${i + 1} is empty`))));
    return h('li', { class: 'slot' }, h('button', { type: 'button', class: 'slotmain', onclick: () => app.load(i) }, rings(s.rings, `${s.rings.length} rings`), h('span', {}, h('strong', {}, `${s.first} ${s.last}`), h('small', {}, s.dead ? `Died at ${s.dead.age}. ${EPITAPH[s.dead.epitaph].name}` : `Age ${s.age}, ${s.city}. Generation ${s.gen}`))),
      btn('Delete', () => app.confirm(`Delete ${s.first} ${s.last}?`, 'This life will be gone for good.', 'Delete', () => { app.store.clear(i); app.go('home'); }), 'quiet small', { 'aria-label': `Delete ${s.first} ${s.last}` }));
  });
  return h('main', { class: 'home' },
    h('header', { class: 'hero' }, rings([62, 70, 78, 80, 74, 60, 52, 40, 30, 38, 50, 58, 66, 76, 82, 79, 70, 61, 55, 64, 72, 80], 'A cross-section of a tree'), h('div', {}, h('h1', {}, TITLE), h('p', {}, 'One life, a year at a time. Every year leaves a ring.'))),
    h('section', {}, h('h2', {}, 'Your lives'), h('ul', { class: 'slots' }, slots)),
    h('nav', { class: 'homenav', 'aria-label': 'More' }, btn('Collection', () => app.go('collection')), btn('Settings and saves', () => app.go('settings')), btn('How to play', () => app.help())));
}

export function create(app, slot) {
  const f = { country: '', dare: '' };
  const sel = (id, label, opts, val = '') => { const e = h('select', { id }, opts.map(([v, t]) => h('option', { value: v }, t))); e.value = val; return [h('label', { for: id }, label), e]; };
  const first = h('input', { id: 'first', maxlength: 20, autocomplete: 'off', placeholder: 'Random' }), last = h('input', { id: 'last', maxlength: 20, autocomplete: 'off', placeholder: 'Random' });
  const [gl, gender] = sel('gender', 'Gender', [['', 'Random'], ['f', 'Girl'], ['m', 'Boy'], ['n', 'Nonbinary']]);
  const [ll, likes] = sel('likes', 'Attracted to, as an adult', [['', 'Random'], ['f', 'Women'], ['m', 'Men'], ['all', 'Everyone']]);
  const [cl, country] = sel('country', 'Country', [['', 'Random'], ...COUNTRIES.map((c) => [c.id, `${c.name} (${c.cur})`])]);
  const [il, city] = sel('city', 'City', [['', 'Random']]);
  country.addEventListener('change', () => { city.replaceChildren(...['', ...(COUNTRY[country.value]?.cities || [])].map((c) => h('option', { value: c }, c || 'Random'))); });
  const note = h('p', { class: 'hint' }, 'Dares are optional goals for one life.');
  const [dl, dare] = sel('dare', 'Dare', [['', 'None'], ...DARES.map((d) => [d.id, d.name + (app.profile.dares[d.id] ? ' (done)' : '')])]);
  dare.addEventListener('change', () => { note.textContent = dare.value ? DARE[dare.value].desc : 'Dares are optional goals for one life.'; });
  const seed = h('input', { id: 'seed', maxlength: 40, autocomplete: 'off', placeholder: 'Random' });
  const name = (e) => e.value.replace(/[<>\u0000-\u001f]/g, '').trim().slice(0, 20) || undefined;
  const start = (e) => { e.preventDefault(); app.start(slot, { first: name(first), last: name(last), gender: gender.value || undefined, likes: likes.value || undefined, country: country.value || undefined, city: city.value || undefined, challenge: dare.value || null, seed: seed.value.trim() || undefined }); };
  return h('main', { class: 'page' }, back(app), h('h1', {}, 'A new life'), h('p', {}, 'Choose what you like. Anything left on random is up to fate.'),
    h('form', { class: 'form', onsubmit: start }, h('div', {}, h('label', { for: 'first' }, 'First name'), first), h('div', {}, h('label', { for: 'last' }, 'Last name'), last), h('div', {}, gl, gender), h('div', {}, ll, likes), h('div', {}, cl, country), h('div', {}, il, city), h('div', { class: 'wide' }, dl, dare, note),
      h('details', { class: 'wide' }, h('summary', {}, 'Advanced'), h('label', { for: 'seed' }, 'Seed'), seed, h('p', { class: 'hint' }, 'The same seed and choices always give the same start.')),
      h('div', { class: 'wide actions' }, h('button', { type: 'submit', class: 'btn primary big' }, 'Be born'))));
}
const back = (app, to = 'home') => btn('Back', () => app.go(app.life && to === 'game' ? 'game' : to), 'quiet back');

export function collection(app) {
  const p = app.profile, card = (name, text, n, extra) => h('li', { class: n ? 'got' : 'not' }, h('strong', {}, name), h('span', {}, text), h('small', {}, n ? extra || (n > 1 ? `Earned ${n} times` : 'Earned') : 'Not yet'));
  const count = (o) => Object.keys(o).length;
  return h('main', { class: 'page wide' }, back(app, app.life ? 'game' : 'home'), h('h1', {}, 'Collection'), h('p', {}, `Lives finished: ${p.lives}. Longest life: ${p.best} years.`),
    h('h2', {}, `Epitaphs, ${count(p.epitaphs)} of ${EPITAPHS.length}`), h('ul', { class: 'cards' }, EPITAPHS.map((e) => card(e.name, p.epitaphs[e.id] ? e.line : e.hint, p.epitaphs[e.id]))),
    h('h2', {}, `Dares, ${count(p.dares)} of ${DARES.length}`), h('ul', { class: 'cards' }, DARES.map((e) => card(e.name, e.desc, p.dares[e.id]))),
    h('h2', {}, `Achievements, ${count(p.achievements)} of ${ACHIEVEMENTS.length}`), h('ul', { class: 'cards' }, ACHIEVEMENTS.map((e) => card(e.name, e.desc, p.achievements[e.id], 'Earned'))));
}

export function settings(app) {
  const t = app.profile.settings, set = (k, v) => { t[k] = v; app.saveProfile(); app.applySettings(); };
  const pick = (k, label, opts) => { const e = h('select', { id: 's-' + k, onchange: () => set(k, e.value) }, opts.map(([v, x]) => h('option', { value: v }, x))); e.value = t[k]; return h('div', {}, h('label', { for: 's-' + k }, label), e); };
  const check = (k, label) => { const e = h('input', { type: 'checkbox', id: 's-' + k, onchange: () => set(k, e.checked) }); e.checked = t[k]; return h('div', { class: 'check' }, e, h('label', { for: 's-' + k }, label)); };
  const file = h('input', { type: 'file', id: 'file', accept: 'application/json,.json', onchange: async () => { if (file.files[0]) { app.importFile(await file.files[0].text()); file.value = ''; } } });
  return h('main', { class: 'page' }, back(app, app.life ? 'game' : 'home'), h('h1', {}, 'Settings and saves'),
    h('section', { class: 'form' }, pick('theme', 'Theme', [['auto', 'Match my device'], ['light', 'Light'], ['dark', 'Dark']]), pick('text', 'Text size', [['normal', 'Normal'], ['large', 'Large']]), check('motion', 'Animations'), check('odds', 'Show the odds on risky choices')),
    h('h2', {}, 'Saves'), h('p', {}, 'The game saves by itself in this browser. Export a file to keep a copy or to move to another device.'),
    h('div', { class: 'row' }, btn(app.life ? 'Export this life and my collection' : 'Export my collection', () => app.exportFile(), 'primary')),
    h('div', { class: 'form' }, h('div', { class: 'wide' }, h('label', { for: 'file' }, 'Import a save file'), file, h('p', { class: 'hint' }, 'The life goes into the first empty slot. Files are checked before use.'))));
}

export function tree(app) {
  const s = app.life, line = s.lineage.map((l) => h('li', {}, h('span', { class: 'gen' }, `Generation ${l.gen}`), h('strong', {}, l.name), h('span', {}, `Lived ${l.age} years. ${EPITAPH[l.epitaph].name}.`), l.kids.length ? h('small', {}, `Children: ${l.kids.join(', ')}`) : null));
  const list = (label, rels) => { const p = s.people.filter((x) => rels.includes(x.rel)); return p.length ? h('div', { class: 'branch' }, h('h3', {}, label), h('ul', {}, p.map((x) => h('li', { class: x.alive ? '' : 'gone' }, h('strong', {}, `${x.first} ${x.last}`), h('small', {}, `${cap(relName(x))}, ${x.alive ? x.age : `died at ${x.age}`}`))))) : null; };
  return h('main', { class: 'page wide' }, back(app, 'game'), h('h1', {}, 'Family tree'),
    line.length ? h('ol', { class: 'line' }, line) : null,
    h('div', { class: 'treegrid' }, list('Grandparents', ['grandparent']), list('Parents', ['mother', 'father', 'parent', 'guardian']), h('div', { class: 'branch you' }, h('h3', {}, 'You'), h('p', {}, h('strong', {}, `${s.first} ${s.last}`), h('small', {}, `Generation ${s.gen}, age ${s.age}`))), list('Brothers and sisters', ['sibling']), list('Partner', ['spouse', 'partner', 'sweetheart']), list('Children and their partners', ['child', 'inlaw']), list('Grandchildren', ['grandchild'])));
}

export function death(app) {
  const s = app.life, e = EPITAPH[s.dead.epitaph], kids = heirs(s);
  return h('main', { class: 'page death' }, h('div', { class: 'deathtop' }, rings(s.rings), h('div', {}, h('p', { class: 'kick' }, `${s.first} ${s.last}, ${s.dead.age} rings`), h('h1', {}, e.name), h('p', { class: 'epi' }, e.line))),
    h('section', { class: 'obit' }, h('h2', {}, 'Obituary'), s.dead.obit.map((t) => h('p', {}, t))),
    kids.length ? h('section', {}, h('h2', {}, 'Continue the family'), h('ul', { class: 'heirs' }, kids.map((k) => h('li', {}, h('button', { type: 'button', class: 'heir', onclick: () => app.continueAs(k.id) }, h('strong', {}, `Continue as ${k.first}`), h('small', {}, `${cap(relName(k))}, ${k.age}. ${jobOf(k)}.${s.will === k.id ? ' Sole heir.' : ''}`)))))) : null,
    h('div', { class: 'row' }, btn('Start a new life in this slot', () => app.go('create', app.slot), kids.length ? '' : 'primary'), btn('Family tree', () => app.go('tree')), btn('Read the whole log', () => app.showLog()), btn('Main menu', () => app.go('home'))));
}

// ---- The game screen
const STATS = [['joy', 'Happiness'], ['health', 'Health'], ['wits', 'Smarts'], ['charm', 'Looks']];
const bar = (label, v, cls = '') => h('div', { class: 'stat ' + cls }, h('span', {}, label), h('div', { class: 'bar', role: 'meter', 'aria-label': label, 'aria-valuemin': 0, 'aria-valuemax': 100, 'aria-valuenow': Math.round(v) }, h('i', { style: { width: `${Math.round(v)}%` }, class: v < 25 ? 'low' : v < 50 ? 'mid' : '' })), h('b', {}, Math.round(v)));

export function sheet(s) {
  const now = s.prison ? `In prison for ${s.prison.charge}` : s.school ? `${STAGE[s.school.stage]}, year ${s.school.year}` : jobTitle(s);
  return h('section', { class: 'who', 'aria-label': 'You' }, h('div', { class: 'ringwrap' }, rings(s.rings, `${s.age} rings`), h('span', { class: 'age' }, h('b', {}, s.age), h('small', {}, s.age === 1 ? 'year' : 'years'))),
    h('div', { class: 'id' }, h('h1', {}, `${s.first} ${s.last}`), h('p', {}, chapter(s.age), h('span', { class: 'sep' }, ' / '), now), h('p', { class: 'place' }, `${s.city}, ${COUNTRY[s.country].name}`)),
    h('p', { class: 'cash' + (s.money < 0 ? ' neg' : '') }, h('small', {}, 'Cash'), money(s, s.money)));
}
export const statBars = (s) => h('div', { class: 'stats' }, STATS.map(([k, l]) => bar(l, s.stats[k])));
export function details(app) {
  const s = app.life, row = (k, v) => v == null || v === '' ? null : h('div', {}, h('dt', {}, k), h('dd', {}, v)), x = s.special;
  const career = !x ? null : x.type === 'actor' ? `${x.credits} credits, ${x.awards} awards` : x.type === 'musician' ? `${x.albums} albums, best chart place ${x.best || 'none yet'}` : x.type === 'athlete' ? `${TIERS[x.tier]}, form ${Math.round(x.form)}, ${x.trophies} trophies` : x.type === 'creator' ? `${subsText(x.subs)} followers, tiredness ${Math.round(x.fatigue)}` : x.type === 'politician' ? `Approval ${Math.round(x.approval)}%` : `${x.name}: ${money(s, x.cash)} in the bank, ${x.staff} staff, quality ${x.quality}, brand ${Math.round(x.brand)}, last year ${money(s, x.last)}`;
  return h('div', { class: 'details' },
    h('dl', {}, row('Net worth', money(s, netWorth(s))), s.savings ? row('Savings', money(s, s.savings)) : null, row('Education', eduText(s)), s.school ? row('Grades', Math.round(s.school.grades)) : null, s.school ? row('Popularity', Math.round(s.school.pop)) : null, s.job ? row('Pay', `${money(s, s.job.pay)} a year`) : null, s.job ? row('Performance', Math.round(s.job.perf)) : null, row('Career', career), s.pension ? row('Pension', `${money(s, s.pension)} a year`) : null, s.fame >= 1 ? row('Fame', Math.round(s.fame)) : null,
      row('Skills', `Acting ${Math.round(s.skills.acting)}, music ${Math.round(s.skills.music)}, sport ${Math.round(s.skills.sport)}`), s.conditions.length ? row('Living with', s.conditions.map((c) => CONDITION[c.id].name).join(', ')) : null, s.record.length ? row('Record', s.record.map((r) => r.charge).join(', ')) : null, s.flags.fugitive ? row('Status', 'Wanted by the police') : null, s.prison ? row('Sentence', `${s.prison.served} of ${s.prison.years} years served, conduct ${Math.round(s.prison.conduct)}`) : null, s.challenge ? row('Dare', `${DARE[s.challenge].name}: ${DARE[s.challenge].desc}`) : null),
    s.bill.length ? h('details', { class: 'bill' }, h('summary', {}, 'Last year in money'), h('dl', {}, s.bill.map((b) => row(b.label, money(s, b.amount))))) : null,
    h('div', { class: 'row' }, btn('Family tree', () => app.go('tree'), 'small'), btn('Collection', () => app.go('collection'), 'small'), btn('Settings', () => app.go('settings'), 'small'), btn('Main menu', () => app.go('home'), 'small')));
}
export function logView(s, limit = 60) {
  return h('ol', { class: 'log', reversed: true }, s.log.slice(-limit).reverse().map((y) => h('li', {}, h('div', { class: 'yr' }, h('i', { style: { 'border-color': ringColour(s.rings[y.age] ?? s.stats.joy) }, 'aria-hidden': 'true' }), h('b', {}, y.age === 0 ? 'Birth' : `Age ${y.age}`)), h('div', { class: 'lines' }, y.lines.map((l) => h('p', { class: l.k > 0 ? 'good' : l.k < 0 ? 'bad' : '' }, l.t))))));
}
const TABS = [['path', 'School', 'Work'], ['people', 'People'], ['do', 'Activities'], ['money', 'Money'], ['me', 'Me']];
export const tabName = (s, id) => id === 'path' ? (s.prison ? 'Prison' : s.age < 16 ? 'School' : 'Work') : TABS.find((t) => t[0] === id)[1];
export const tabBar = (app) => h('nav', { class: 'tabs', 'aria-label': 'Sections' }, TABS.map(([id]) => h('button', { type: 'button', class: 'tab t-' + id + (app.tab === id ? ' on' : ''), 'aria-pressed': app.tab === id ? 'true' : 'false', onclick: () => app.openTab(id) }, icon(id), h('span', {}, tabName(app.life, id)))));

const chip = (s, a) => h('span', { class: 'chips' }, a.cost ? h('span', { class: 'chip' }, money(s, a.cost)) : null, a.days ? h('span', { class: 'chip day' }, `${a.days} day${a.days > 1 ? 's' : ''}`) : null);
const actRow = (app, a) => h('button', { type: 'button', class: 'act', disabled: !a.ok, 'data-id': a.id, onclick: () => app.act(a.id) }, h('span', { class: 'al' }, h('strong', {}, a.label), h('small', {}, a.ok ? a.desc : a.why)), chip(app.life, a));
function groups(app, list, tab) {
  const names = [...new Set(list.map((a) => a.group))];
  return names.map((g, i) => {
    const items = list.filter((a) => a.group === g), key = tab + ':' + g, open = app.open[key] ?? (i === 0 || names.length < 3), can = items.filter((a) => a.ok).length;
    const d = h('details', { class: 'group' }, h('summary', {}, h('span', {}, g), h('small', {}, can === 1 ? '1 option' : `${can} options`)), items.map((a) => actRow(app, a)));
    d.open = open; d.addEventListener('toggle', () => { app.open[key] = d.open; }); return d;
  });
}
const ORDER = ['sweetheart', 'partner', 'spouse', 'child', 'mother', 'father', 'parent', 'guardian', 'sibling', 'grandchild', 'inlaw', 'grandparent', 'friend', 'pet', 'ex'];
export function panel(app, list) {
  const s = app.life, tab = app.tab;
  if (tab === 'me') return [h('h2', {}, 'Me'), details(app)];
  const mine = list.filter((a) => a.tab === tab), left = h('p', { class: 'left' }, s.days === 1 ? '1 free day left this year' : `${s.days} free days left this year`);
  if (tab !== 'people') return [h('h2', {}, tabName(s, tab)), left, mine.length ? groups(app, mine, tab) : h('p', { class: 'none' }, s.pending.length ? 'There is a decision to make first.' : s.prison ? 'Not while you are in prison.' : tab === 'money' ? 'Money becomes your problem at 18.' : tab === 'path' ? 'School starts at 5. For now, enjoy the puddles.' : 'Nothing here yet.')];
  const p = app.person != null && s.people.find((x) => x.id === app.person && x.alive);
  if (p) return [btn('All people', () => { app.person = null; app.render(); }, 'quiet back small'), h('div', { class: 'pcard' }, h('h2', {}, `${p.first} ${p.last}`), h('p', {}, `${cap(relName(p))}, ${p.age}. ${jobOf(p)}.`), bar('Closeness', p.bond), p.rel === 'pet' ? null : [bar('Health', p.health), bar('Smarts', p.wits), bar('Looks', p.charm), p.age >= 18 && p.wealth > 0 ? h('p', { class: 'hint' }, `Worth about ${money(s, Math.round(p.wealth / 1000) * 1000)}`) : null]), left, mine.filter((a) => a.target === p.id).map((a) => actRow(app, a))];
  const alive = living(s).sort((a, b) => ORDER.indexOf(a.rel) - ORDER.indexOf(b.rel) || b.age - a.age);
  return [h('h2', {}, 'People'), left, h('ul', { class: 'folk' }, alive.map((q) => h('li', {}, h('button', { type: 'button', onclick: () => { app.person = q.id; app.render(true); } }, h('span', { class: 'fn' }, h('strong', {}, q.first), h('small', {}, `${cap(relName(q))}, ${q.age}`)), h('span', { class: 'mini', 'aria-label': `Closeness ${Math.round(q.bond)} of 100` }, h('i', { style: { width: q.bond + '%' }, class: q.bond < 25 ? 'low' : q.bond < 50 ? 'mid' : '' })))))), groups(app, mine.filter((a) => a.target == null), tab)];
}
