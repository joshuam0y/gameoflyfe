import { h, rings, icon, ringColour } from './dom.js';
import { portrait } from './portrait.js';
import { COUNTRIES, COUNTRY } from '../data/countries.js';
import { CONDITION } from '../data/conditions.js';
import { ACHIEVEMENTS, DARES, DARE, EPITAPHS, EPITAPH } from '../engine/ending.js';
import { chapter, goalProgress, heirs, jobTitle, money, netWorth, living } from '../engine/game.js';
import { jobOf } from '../engine/people.js';
import { cap, relName } from '../engine/util.js';
import { eduText, STAGE } from '../engine/school.js';
import { SLOTS } from '../engine/save.js';
import { subsText, TIERS } from '../engine/special.js';

export const TITLE = 'Game of Lyfe';
export const btn = (label, onclick, cls = '', props = {}) => h('button', { type: 'button', class: 'btn ' + cls, onclick, ...props }, label);

// A locked page: the title and the buttons stay put, and only the middle scrolls.
const shell = (cls, head, body, foot) => h('main', { class: 'shell ' + cls }, head, h('div', { class: 'scroller', tabindex: '-1' }, body), foot ? h('div', { class: 'foot' }, foot) : null);
const bar1 = (app, title, to = 'home') => h('header', { class: 'top' }, btn('Back', () => app.go(app.life && to === 'game' ? (app.life.dead ? 'death' : 'game') : 'home'), 'quiet back'), h('h1', {}, title));

// Dropdowns: all closed at first, and opening one closes the others.
export function drop(app, key, title, meta, kids, cls = '') {
  const d = h('details', { class: 'group ' + cls }, h('summary', { 'data-id': 'drop:' + key, onclick: (e) => {
    e.preventDefault(); const open = !d.open;
    for (const o of d.parentElement.querySelectorAll(':scope > details.group')) o.open = false;
    d.open = open; app.openKey = open ? key : null; if (open) d.scrollIntoView({ block: 'nearest' });
  } }, h('span', {}, title), meta ? h('small', {}, meta) : null), h('div', { class: 'inside' }, kids));
  d.open = app.openKey === key; return d;
}
const face = (s, label, cls) => portrait({ first: s.first, last: s.last, gender: s.gender, age: s.dead ? s.dead.age : s.age, mood: s.dead ? 62 : s.stats.joy, health: s.dead ? 80 : s.stats.health }, label, cls);

export function home(app) {
  const lives = Array.from({ length: SLOTS }, (_, i) => [i, app.store.loadLife(i)]).filter((x) => x[1]);
  const slots = lives.map(([i, s]) => h('li', { class: 'slot' }, h('button', { type: 'button', class: 'slotmain', onclick: () => app.load(i) }, face(s), h('span', {}, h('strong', {}, `${s.first} ${s.last}`), h('small', {}, s.dead ? `Died at ${s.dead.age}. ${EPITAPH[s.dead.epitaph].name}` : `Age ${s.age}, ${s.city}. Generation ${s.gen}`))),
    btn('Delete', () => app.confirm(`Delete ${s.first} ${s.last}?`, 'This life will be gone for good.', 'Delete', () => { app.store.clear(i); app.go('home'); }), 'quiet small', { 'aria-label': `Delete ${s.first} ${s.last}` })));
  return shell('home', h('div', { class: 'hometop' },
    h('header', { class: 'hero' }, rings([62, 70, 78, 80, 74, 60, 52, 40, 30, 38, 50, 58, 66, 76, 82, 79, 70, 61, 55, 64, 72, 80], 'A cross-section of a tree'), h('div', {}, h('h1', {}, TITLE), h('p', {}, 'One life, a year at a time.'))),
    btn('New life', () => app.quick(), 'gold huge'), btn('Choose who you are', () => app.go('create'), 'big')),
    [slots.length ? [h('h2', {}, 'Your lives'), h('ul', { class: 'slots' }, slots)] : h('p', { class: 'hint mid' }, 'Tap New life and somebody is born. No typing needed.'),
      h('p', { class: 'hint mid' }, 'Made by ', h('a', { href: '../' }, 'Joshua Moy'))],
    h('nav', { class: 'homenav', 'aria-label': 'More' }, btn('Collection', () => app.go('collection'), 'small'), btn('Settings', () => app.go('settings'), 'small'), btn('How to play', () => app.help(), 'small')));
}

export function create(app, slot) {
  const any = (list) => list[Math.floor(Math.random() * list.length)];
  const sel = (id, label, opts, wide) => { const e = h('select', { id }); fill(e, opts); return [e, h('div', { class: wide ? 'wide' : '' }, h('label', { for: id }, label), e)]; };
  const fill = (e, opts, val) => { e.replaceChildren(...opts.map(([v, t]) => h('option', { value: v }, t ?? v))); if (val != null) e.value = val; };
  const names = (list) => [...new Set(list)].sort((a, b) => a.localeCompare(b)).map((x) => [x, x]);
  const [gender, gr] = sel('gender', 'Gender', [['f', 'Girl'], ['m', 'Boy'], ['n', 'Nonbinary']]);
  const [likes, lr] = sel('likes', 'Attracted to', [['f', 'Women'], ['m', 'Men'], ['all', 'Everyone']]);
  const [first, fr] = sel('first', 'First name', []), [last, sr] = sel('last', 'Last name', []);
  const [country, cr] = sel('country', 'Country', COUNTRIES.map((c) => [c.id, c.name])), [city, ir] = sel('city', 'City', []);
  const [dare, dr] = sel('dare', 'Dare (optional goal)', [['', 'None'], ...DARES.map((d) => [d.id, d.name + (app.profile.dares[d.id] ? ' (done)' : '')])], true);
  const faces = h('div', { class: 'ages', role: 'img' }), note = h('p', { class: 'hint wide' });
  const draw = () => { faces.replaceChildren(...[1, 9, 27, 72].map((age) => portrait({ first: first.value, last: last.value, gender: gender.value, age, mood: 74 }))); faces.setAttribute('aria-label', `${first.value} ${last.value} as a baby, a child, an adult and in old age`); note.textContent = dare.value ? DARE[dare.value].desc : 'Dares are optional goals for one life.'; };
  const pool = (f, l, c) => { const k = COUNTRY[country.value]; fill(first, names(k[gender.value]), f ?? any(k[gender.value])); if (l !== false) { fill(last, names(k.last), l ?? any(k.last)); fill(city, names(k.cities), c ?? any(k.cities)); } draw(); };
  const shuffle = () => { const s = app.roll(); country.value = s.country; gender.value = s.gender; likes.value = s.likes; pool(s.first, s.last, s.city); };
  country.addEventListener('change', () => pool()); gender.addEventListener('change', () => pool(null, false)); for (const e of [first, last, dare]) e.addEventListener('change', draw);
  shuffle();
  const start = () => app.start(slot, { first: first.value, last: last.value, gender: gender.value, likes: likes.value, country: country.value, city: city.value, challenge: dare.value || null });
  return shell('create', bar1(app, 'Choose who you are', app.life?.dead ? 'game' : 'home'), [faces, h('div', { class: 'form' }, fr, sr, gr, lr, cr, ir, dr, note)], [btn('Shuffle', shuffle, 'big'), btn('Be born', start, 'gold big')]);
}

export function collection(app) {
  const p = app.profile, card = (name, text, n, extra) => h('li', { class: n ? 'got' : 'not' }, h('strong', {}, name), h('span', {}, text), h('small', {}, n ? extra || (n > 1 ? `Earned ${n} times` : 'Earned') : 'Not yet'));
  const count = (o) => Object.keys(o).length, cards = (list) => h('ul', { class: 'cards' }, list);
  return shell('', bar1(app, 'Collection', 'game'), [h('p', { class: 'left' }, `Lives finished: ${p.lives}. Longest life: ${p.best} years.`),
    drop(app, 'epi', 'Epitaphs', `${count(p.epitaphs)} of ${EPITAPHS.length}`, cards(EPITAPHS.map((e) => card(e.name, p.epitaphs[e.id] ? e.line : e.hint, p.epitaphs[e.id])))),
    drop(app, 'dares', 'Dares', `${count(p.dares)} of ${DARES.length}`, cards(DARES.map((e) => card(e.name, e.desc, p.dares[e.id])))),
    drop(app, 'ach', 'Achievements', `${count(p.achievements)} of ${ACHIEVEMENTS.length}`, cards(ACHIEVEMENTS.map((e) => card(e.name, e.desc, p.achievements[e.id], 'Earned'))))]);
}

export function settings(app) {
  const t = app.profile.settings, set = (k, v) => { t[k] = v; app.saveProfile(); app.applySettings(); };
  const pick = (k, label, opts) => { const e = h('select', { id: 's-' + k, onchange: () => set(k, e.value) }, opts.map(([v, x]) => h('option', { value: v }, x))); e.value = t[k]; return h('div', {}, h('label', { for: 's-' + k }, label), e); };
  const check = (k, label) => { const e = h('input', { type: 'checkbox', id: 's-' + k, onchange: () => set(k, e.checked) }); e.checked = t[k]; return h('div', { class: 'check' }, e, h('label', { for: 's-' + k }, label)); };
  const file = h('input', { type: 'file', id: 'file', accept: 'application/json,.json', onchange: async () => { if (file.files[0]) { app.importFile(await file.files[0].text()); file.value = ''; } } });
  return shell('', bar1(app, 'Settings', 'game'), [
    drop(app, 'look', 'Look and text size', '', h('div', { class: 'form pad' }, pick('theme', 'Theme', [['auto', 'Match my device'], ['light', 'Light'], ['dark', 'Dark']]), pick('text', 'Text size', [['normal', 'Normal'], ['large', 'Large']]))),
    drop(app, 'play', 'Animations and odds', '', h('div', { class: 'form pad' }, check('motion', 'Animations'), check('odds', 'Show the odds on risky choices'))),
    drop(app, 'saves', 'Saves', '', h('div', { class: 'pad stack' }, h('p', {}, 'The game saves by itself in this browser. Export a file to keep a copy or to move to another device.'), btn(app.life ? 'Export this life and my collection' : 'Export my collection', () => app.exportFile(), 'primary'), h('div', {}, h('label', { for: 'file' }, 'Import a save file'), file, h('p', { class: 'hint' }, 'The life goes into the first empty slot. Files are checked before use.')))) ]);
}

export function tree(app) {
  const s = app.life, line = s.lineage.map((l) => h('li', {}, h('span', { class: 'gen' }, `Generation ${l.gen}`), h('strong', {}, l.name), h('span', {}, `Lived ${l.age} years. ${EPITAPH[l.epitaph].name}.`), l.kids.length ? h('small', {}, `Children: ${l.kids.join(', ')}`) : null));
  const list = (label, rels) => { const p = s.people.filter((x) => rels.includes(x.rel)); return p.length ? h('div', { class: 'branch' }, h('h3', {}, label), h('ul', {}, p.map((x) => h('li', { class: x.alive ? '' : 'gone' }, h('strong', {}, `${x.first} ${x.last}`), h('small', {}, `${cap(relName(x))}, ${x.alive ? x.age : `died at ${x.age}`}`))))) : null; };
  return shell('', bar1(app, 'Family tree', 'game'), [
    line.length ? h('ol', { class: 'line' }, line) : null,
    h('div', { class: 'treegrid' }, list('Grandparents', ['grandparent']), list('Parents', ['mother', 'father', 'parent', 'guardian']), h('div', { class: 'branch you' }, h('h3', {}, 'You'), h('p', {}, h('strong', {}, `${s.first} ${s.last}`), h('small', {}, `Generation ${s.gen}, age ${s.age}`))), list('Brothers and sisters', ['sibling']), list('Partner', ['spouse', 'partner', 'sweetheart']), list('Children and their partners', ['child', 'inlaw']), list('Grandchildren', ['grandchild']))]);
}

export function death(app) {
  const s = app.life, e = EPITAPH[s.dead.epitaph], kids = heirs(s), full = app.freeSlot() == null;
  return shell('death', h('div', { class: 'deathtop' }, face(s, `${s.first} at ${s.dead.age}`), h('div', {}, h('p', { class: 'kick' }, `${s.first} ${s.last}, ${s.dead.age} rings`), h('h1', {}, e.name), h('p', { class: 'epi' }, e.line))),
    [drop(app, 'obit', 'Obituary', '', h('div', { class: 'pad stack' }, s.dead.obit.map((t) => h('p', {}, t)))),
      kids.length ? drop(app, 'heirs', 'Continue the family', kids.length === 1 ? '1 child' : `${kids.length} choices`, kids.map((k) => h('button', { type: 'button', class: 'act', onclick: () => app.continueAs(k.id) }, look(k), h('span', { class: 'al' }, h('strong', {}, `Continue as ${k.first}`), h('small', {}, `${cap(relName(k))}, ${k.age}. ${jobOf(k)}.${s.will === k.id ? ' Sole heir.' : ''}`)))), 'hot') : null,
      drop(app, 'log', 'The whole story', `${s.dead.age} years`, h('div', { class: 'pad' }, logView(s, 200))), h('div', { class: 'endrings' }, rings(s.rings))],
    [btn(full ? 'New life (replaces this one)' : 'New life', () => app.quick(full ? app.slot : null), 'gold big wide'), btn('Choose', () => app.go('create', full ? app.slot : null), '', { 'aria-label': 'Choose who you are next' }), btn('Family tree', () => app.go('tree')), btn('Menu', () => app.go('home'))]);
}

// ---- The game screen
const STATS = [['joy', 'Happiness'], ['health', 'Health'], ['wits', 'Smarts'], ['charm', 'Looks']];
const tone = (v) => v < 25 ? 'low' : v < 50 ? 'mid' : '';
const float = (d, text) => d ? h('em', { class: 'float ' + (d > 0 ? 'plus' : 'minus'), 'aria-hidden': 'true' }, text ?? (d > 0 ? '+' : '') + d) : null;
const bar = (label, v, from = v) => h('div', { class: 'stat' }, h('span', {}, label), h('div', { class: 'bar', role: 'meter', 'aria-label': label, 'aria-valuemin': 0, 'aria-valuemax': 100, 'aria-valuenow': Math.round(v) }, h('i', { style: { width: `${Math.round(from)}%` }, 'data-to': `${Math.round(v)}%`, class: tone(v) })), h('b', {}, Math.round(v), float(Math.round(v) - Math.round(from))));
const look = (q) => portrait({ ...q, mood: q.bond });

export function head(app, was) {
  const s = app.life, now = s.prison ? `In prison for ${s.prison.charge}` : s.school ? `${STAGE[s.school.stage]}, year ${s.school.year}` : jobTitle(s), d = was ? Math.round(s.money - was.money) : 0;
  return h('section', { class: 'who', 'aria-label': 'You' }, h('div', { class: 'me', style: { '--ring': ringColour(s.stats.joy) } }, face(s, `${s.first}, ${chapter(s.age).toLowerCase()}`)),
    h('div', { class: 'id' }, h('h1', {}, `${s.first} ${s.last}`), h('p', { class: 'now' }, h('b', { class: 'agenow' }, `Age ${s.age}`), h('span', {}, now)), h('p', { class: 'place' }, `${s.city}, ${COUNTRY[s.country].name}`)),
    h('button', { type: 'button', class: 'mebtn t-me', 'data-id': 'me', onclick: () => app.openTab('me') }, icon('me'), h('span', {}, 'Me')),
    h('div', { class: 'tokens' }, h('span', { class: 'cash' + (s.money < 0 ? ' neg' : '') }, h('small', {}, 'Cash '), h('b', {}, money(s, s.money)), float(d, (d > 0 ? '+' : '') + money(s, d))), h('span', {}, h('b', {}, s.days), s.days === 1 ? ' free day' : ' free days'), h('span', {}, h('b', {}, s.luck), ' luck'), h('button', { type: 'button', class: 'goalbtn', 'data-id': 'goals', onclick: () => app.openGoals() }, 'Goals')));
}
export const statBars = (s, was) => h('section', { class: 'stats', 'aria-label': 'How you are' }, STATS.map(([k, l]) => bar(l, s.stats[k], was ? was[k] : undefined)));
export function details(app) {
  const s = app.life, row = (k, v) => v == null || v === '' ? null : h('div', {}, h('dt', {}, k), h('dd', {}, v)), x = s.special;
  const career = !x ? null : x.type === 'actor' ? `${x.credits} credits, ${x.awards} awards` : x.type === 'musician' ? `${x.albums} albums, best chart place ${x.best || 'none yet'}` : x.type === 'athlete' ? `${TIERS[x.tier]}, form ${Math.round(x.form)}, ${x.trophies} trophies` : x.type === 'creator' ? `${subsText(x.subs)} followers, tiredness ${Math.round(x.fatigue)}` : x.type === 'politician' ? `Approval ${Math.round(x.approval)}%` : `${x.name}: ${money(s, x.cash)} in the bank, ${x.staff} staff, quality ${x.quality}, brand ${Math.round(x.brand)}, last year ${money(s, x.last)}`;
  const goals = goalProgress(s), left = goals.filter((g) => !g.done).length;
  return h('div', { class: 'details' },
    goals.length ? drop(app, 'me:goals', 'Goals', left ? `${left} to do` : 'All done', h('ul', { class: 'goals' }, goals.map((g) => h('li', { class: g.done ? 'done' : '' }, h('strong', {}, g.name, g.kind === 'dare' ? h('em', {}, 'Dare') : null), h('small', {}, g.desc), h('ul', {}, g.steps.map((t) => h('li', { class: t.done ? 'done' : '' }, h('i', { 'aria-hidden': 'true' }, t.done ? '✓' : ''), h('span', {}, t.text, t.done ? h('span', { class: 'sr' }, ' (done)') : null)))), g.reward ? h('small', { class: 'rew' }, `Reward: ${typeof g.reward === 'string' ? g.reward : ''}`) : null))), 'hot') : null,
    drop(app, 'me:life', 'Life so far', '', h('dl', {}, row('Chapter', chapter(s.age)), row('Net worth', money(s, netWorth(s))), s.savings ? row('Savings', money(s, s.savings)) : null, row('Education', eduText(s)), s.school ? row('Grades', Math.round(s.school.grades)) : null, s.school ? row('Popularity', Math.round(s.school.pop)) : null, s.job ? row('Pay', `${money(s, s.job.pay)} a year`) : null, s.job ? row('Performance', Math.round(s.job.perf)) : null, row('Career', career), s.pension ? row('Pension', `${money(s, s.pension)} a year`) : null, s.fame >= 1 ? row('Fame', Math.round(s.fame)) : null)),
    drop(app, 'me:body', 'Skills, health and record', '', h('dl', {}, row('Skills', `Acting ${Math.round(s.skills.acting)}, music ${Math.round(s.skills.music)}, sport ${Math.round(s.skills.sport)}`), s.conditions.length ? row('Living with', s.conditions.map((c) => CONDITION[c.id].name).join(', ')) : null, s.record.length ? row('Record', s.record.map((r) => r.charge).join(', ')) : null, s.flags.fugitive ? row('Status', 'Wanted by the police') : null, s.prison ? row('Sentence', `${s.prison.served} of ${s.prison.years} years served, conduct ${Math.round(s.prison.conduct)}`) : null, s.challenge ? row('Dare', `${DARE[s.challenge].name}: ${DARE[s.challenge].desc}`) : null)),
    s.bill.length ? drop(app, 'me:bill', 'Last year in money', '', h('dl', {}, s.bill.map((b) => row(b.label, money(s, b.amount))))) : null,
    drop(app, 'me:rings', 'My rings', s.age === 1 ? '1 year' : `${s.age} years`, h('div', { class: 'myrings' }, rings(s.rings, `${s.age} rings`), h('p', { class: 'hint' }, 'Blue rings are sad years. Gold rings are happy ones.'))),
    h('div', { class: 'menu' }, btn('Family tree', () => app.go('tree'), 'small'), btn('Collection', () => app.go('collection'), 'small'), btn('Settings', () => app.go('settings'), 'small'), btn('How to play', () => app.help(), 'small'), btn('Main menu', () => app.go('home'), 'small wide')));
}
export function logView(s, limit = 60) {
  return h('ol', { class: 'log', reversed: true }, s.log.slice(-limit).reverse().map((y) => h('li', {}, h('div', { class: 'yr' }, h('i', { style: { 'border-color': ringColour(s.rings[y.age] ?? s.stats.joy) }, 'aria-hidden': 'true' }), h('b', {}, y.age === 0 ? 'Birth' : `Age ${y.age}`)), h('div', { class: 'lines' }, y.lines.map((l) => h('p', { class: l.k > 0 ? 'good' : l.k < 0 ? 'bad' : '' }, l.t))))));
}
const TABS = [['path', 'School', 'Work'], ['people', 'People'], ['do', 'Activities'], ['money', 'Money'], ['me', 'Me']];
export const tabName = (s, id) => id === 'path' ? (s.prison ? 'Prison' : s.age < 16 ? 'School' : 'Work') : TABS.find((t) => t[0] === id)[1];
const tab = (app, id) => h('button', { type: 'button', class: 'tab t-' + id + (app.tab === id ? ' on' : ''), 'data-id': 'tab:' + id, 'aria-pressed': app.tab === id ? 'true' : 'false', onclick: () => app.openTab(id) }, icon(id), h('span', {}, tabName(app.life, id)));
export const tabBar = (app) => h('nav', { class: 'dock', 'aria-label': 'Sections' }, tab(app, 'path'), tab(app, 'people'),
  h('button', { type: 'button', class: 'year', 'data-id': 'age', 'aria-label': `Age one year, turn ${app.life.age + 1}`, onclick: () => app.nextYear() }, h('span', { class: 'plus', 'aria-hidden': 'true' }, '+'), h('strong', {}, 'Age')), tab(app, 'do'), tab(app, 'money'));

const chip = (s, a) => h('span', { class: 'chips' }, a.cost ? h('span', { class: 'chip' }, money(s, a.cost)) : null, a.days ? h('span', { class: 'chip day' }, `${a.days} day${a.days > 1 ? 's' : ''}`) : null);
const actRow = (app, a) => h('button', { type: 'button', class: 'act', disabled: !a.ok, 'data-id': a.id, onclick: () => app.act(a.id) }, h('span', { class: 'al' }, h('strong', {}, a.label), h('small', {}, a.ok ? a.desc : a.why)), chip(app.life, a));
function groups(app, list, tab) {
  return [...new Set(list.map((a) => a.group))].map((g) => { const items = list.filter((a) => a.group === g), can = items.filter((a) => a.ok).length; return drop(app, tab + ':' + g, g, can === 1 ? '1 option' : `${can} options`, items.map((a) => actRow(app, a))); });
}
const FOLK = [['Love', ['sweetheart', 'partner', 'spouse']], ['Family', ['child', 'mother', 'father', 'parent', 'guardian', 'sibling', 'grandchild', 'inlaw', 'grandparent']], ['Friends', ['friend']], ['Pets', ['pet']], ['Exes', ['ex']]];
// Returns [title, extra line, contents].
export function panel(app, list) {
  const s = app.life, tab = app.tab;
  if (tab === 'me') return ['Me', `${s.first}, age ${s.age}`, details(app)];
  const mine = list.filter((a) => a.tab === tab), left = s.days === 1 ? '1 free day left this year' : `${s.days} free days left this year`;
  if (tab !== 'people') return [tabName(s, tab), left, mine.length ? groups(app, mine, tab) : h('p', { class: 'none' }, s.pending.length ? 'There is a decision to make first.' : s.prison ? 'Not while you are in prison.' : tab === 'money' ? 'Money becomes your problem at 18.' : tab === 'path' ? 'School starts at 5. For now, enjoy the puddles.' : 'Nothing here yet.')];
  const p = app.person != null && s.people.find((x) => x.id === app.person && x.alive);
  if (p) return [`${p.first} ${p.last}`.trim(), left, [btn('All people', () => { app.person = null; app.render(true); }, 'small backto', { 'data-id': 'all' }), h('div', { class: 'pcard' }, h('div', { class: 'pc' }, look(p), h('p', {}, h('strong', {}, `${cap(relName(p))}, ${p.age}`), h('span', {}, jobOf(p)), p.rel !== 'pet' && p.age >= 18 && p.wealth > 0 ? h('small', {}, `Worth about ${money(s, Math.round(p.wealth / 1000) * 1000)}`) : null)), h('div', { class: 'pstats' }, bar('Closeness', p.bond), p.rel === 'pet' ? null : [bar('Health', p.health), bar('Smarts', p.wits), bar('Looks', p.charm)])), h('div', { class: 'acts' }, mine.filter((a) => a.target === p.id).map((a) => actRow(app, a)))]];
  const alive = living(s), known = FOLK.flatMap((f) => f[1]);
  const row = (q) => h('li', {}, h('button', { type: 'button', 'data-id': 'p:' + q.id, onclick: () => { app.person = q.id; app.render(true); document.querySelector('.panel')?.focus(); } }, look(q), h('span', { class: 'fn' }, h('strong', {}, q.first), h('small', {}, `${cap(relName(q))}, ${q.age}`)), h('span', { class: 'mini', role: 'img', 'aria-label': `Closeness ${Math.round(q.bond)} of 100` }, h('i', { style: { width: q.bond + '%' }, class: tone(q.bond) }))));
  return ['People', left, [FOLK.map(([name, rels]) => { const g = alive.filter((q) => rels.includes(q.rel) || (name === 'Friends' && !known.includes(q.rel))).sort((a, b) => rels.indexOf(a.rel) - rels.indexOf(b.rel) || b.age - a.age); return g.length ? drop(app, 'folk:' + name, name, String(g.length), h('ul', { class: 'folk' }, g.map(row))) : null; }), groups(app, mine.filter((a) => a.target == null), tab)]];
}
