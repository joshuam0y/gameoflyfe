import { h } from './ui/dom.js';
import * as V from './ui/screens.js';
import { play, HOW } from './ui/mini.js';
import * as G from './engine/game.js';
import { earned, ACHIEVEMENTS, DARE } from './engine/ending.js';
import { exportText, importText, makeStore, SLOTS } from './engine/save.js';

const memory = () => { const m = {}; return { getItem: (k) => m[k] ?? null, setItem: (k, v) => { m[k] = v; }, removeItem: (k) => { delete m[k]; } }; };
let storage; try { storage = window.localStorage; storage.getItem('x'); } catch { storage = memory(); }

const root = document.getElementById('app'), modal = document.getElementById('modal'), toastBox = document.getElementById('toast');
const wide = window.matchMedia('(min-width: 960px)');
const app = {
  store: makeStore(storage), profile: null, life: null, slot: null, screen: 'home', arg: null, tab: 'path', sheetOpen: false, person: null, openKey: null, was: null, warned: false,

  go(screen, arg = null) { this.screen = screen; this.arg = arg; this.sheetOpen = false; this.openKey = null; this.was = null; clearTimeout(waiting); if (screen === 'home') this.life = null; closeModal(); clearTimeout(timer); toastBox.className = ''; this.render(true); root.focus({ preventScroll: true }); },
  load(i) { const s = this.store.loadLife(i); if (!s) return this.go('home'); this.life = s; this.slot = i; this.store.setCurrent(i); this.person = null; this.tab = s.age < 5 ? 'do' : 'path'; if (s.dead) return this.finish(); this.go('game'); this.next(); },
  start(slot, o) {
    const to = slot ?? this.freeSlot(); if (to == null) return this.full();
    this.life = o.v ? o : G.newLife({ ...o, seed: seed() }); this.slot = to; this.store.setCurrent(this.slot); this.person = null; this.tab = 'do'; this.save(); this.go('game');
  },
  roll: () => G.newLife({ seed: seed() }),
  quick(slot = null) { this.start(slot, this.roll()); },
  full() { openModal('All five lives are taken', [h('p', { class: 'ptext' }, 'Delete one of your saved lives to make room for a new one.'), h('div', { class: 'row end' }, V.btn('OK', () => { closeModal(); if (this.screen !== 'home') this.go('home'); }, 'primary'))], '', true); },
  freeSlot() { for (let i = 0; i < SLOTS; i++) if (!this.store.loadLife(i)) return i; return null; },
  save() { if (this.life && !this.store.saveLife(this.slot, this.life) && !this.warned) { this.warned = true; toast('This browser is not saving the game. Export a file from Settings to keep it.', [], -1); } },
  saveProfile() { this.store.saveProfile(this.profile); },
  applySettings() { const t = this.profile.settings, d = document.documentElement; d.dataset.theme = t.theme; d.dataset.text = t.text; d.dataset.motion = t.motion ? 'on' : 'off'; },

  act(id) {
    const r = G.perform(this.life, id); if (!r) return;
    if (r.text) toast(r.text, r.deltas, r.tone);
    this.after(false, r);
  },
  nextYear() { if (!G.ageUp(this.life)) return this.next(); if (!wide.matches) this.sheetOpen = false; this.grew = true; this.after(true); },
  after(year = false, r = null) { this.award(r); this.save(); if (this.life.dead && this.screen === 'game') { this.finish(); return; } this.render(); clearTimeout(waiting); if (year && moving()) waiting = setTimeout(() => this.next(), 480); else this.next(); },
  award(r = null) {
    const news = r?.goals?.length ? ['Goal done: ' + r.goals.join(', ')] : [], e = earned(this.life), p = this.profile, fresh = e.achievements.filter((a) => !p.achievements[a]);
    for (const a of fresh) p.achievements[a] = 1;
    if (fresh.length) news.push('Achievement: ' + fresh.map((a) => ACHIEVEMENTS.find((x) => x.id === a).name).join(', '));
    if (e.dare && !this.life.flags.dareDone) { this.life.flags.dareDone = true; p.dares[e.dare] = (p.dares[e.dare] || 0) + 1; news.push('Dare complete: ' + DARE[e.dare].name); }
    if (news.length) badge(news.join('. '));
    if (fresh.length || e.dare) this.saveProfile();
  },
  finish() {
    const s = this.life, p = this.profile;
    if (!s.flags.counted) { s.flags.counted = true; p.lives++; p.best = Math.max(p.best, s.dead.age); p.epitaphs[s.dead.epitaph] = (p.epitaphs[s.dead.epitaph] || 0) + 1; this.saveProfile(); this.save(); }
    this.go('death');
  },
  continueAs(id) { const n = G.continueAs(this.life, id); if (!n) return; this.life = n; this.person = null; this.tab = 'people'; this.save(); this.award(); this.go('game'); },

  // Shows whatever decision is waiting.
  next() {
    const s = this.life; clearTimeout(waiting); if (!s || this.screen !== 'game') return;
    if (s.escape) return showEscape(s);
    const v = G.view(s); if (!v) { closeModal(); return; }
    openModal(v.title, [h('p', { class: 'ptext' }, v.text), h('div', { class: 'choices' }, v.choices.map((c, i) => h('button', { type: 'button', class: 'choice', disabled: !c.ok, onclick: () => c.mini ? this.mini(v, i) : this.settle(G.choose(s, i)) }, h('span', {}, c.label, c.mini ? h('em', { class: 'mg-tag' }, 'Mini-game') : null), c.ok ? (c.odds != null && this.profile.settings.odds) || c.cost ? h('small', {}, [c.cost ? G.money(s, c.cost) : null, c.odds != null && this.profile.settings.odds ? `${c.odds}% good` : null].filter(Boolean).join(', ')) : null : h('small', {}, c.why))))]);
  },
  settle(r) { if (r) { this.award(r); this.save(); this.render(); this.showResult(r); } },
  // A mini-game first, then the same result as any other choice. Skipping it uses the plain odds.
  mini(v, i) {
    const s = this.life, [name, how] = HOW[v.mini.type];
    openModal(name, [h('p', { class: 'ptext' }, how), h('p', { class: 'hint' }, `For: ${v.choices[i].label}`), h('div', { class: 'row end' }, V.btn('Skip, just try it', () => this.settle(G.choose(s, i))), V.btn('Start', () => {
      const box = play(v.mini, (score) => this.settle(G.chooseMini(s, i, score))); openModal(name, [h('p', { class: 'ptext' }, how), box]);
    }, 'primary'))]);
    modal.querySelector('.primary').focus();
  },
  openGoals() { this.openTab('me'); this.openKey = 'me:goals'; this.render(true); },
  showResult(r) {
    const s = this.life, kids = [h('p', { class: 'ptext' }, r.text), deltas(r.deltas)];
    const go = V.btn('Continue', () => { s.undo = null; s.result = null; closeModal(); if (s.dead) this.finish(); else { this.save(); this.render(); this.next(); } }, 'primary');
    const again = G.canReroll(s) ? V.btn(`Try your luck again (${s.luck} left)`, () => { const n = G.reroll(s); this.award(n); this.save(); this.render(); this.showResult(n); }, 'luck') : null;
    openModal(r.title, [...kids, h('div', { class: 'row end' }, again, go)], r.tone < 0 ? 'bad' : 'good'); go.focus();
  },

  openTab(id) { unbadge(); this.tab = id; this.person = null; this.openKey = null; this.sheetOpen = !wide.matches; this.render(true); if (this.sheetOpen) document.querySelector('.panel')?.focus(); },
  closeSheet() { const t = this.tab; this.sheetOpen = false; this.openKey = null; this.render(); document.querySelector('.t-' + t)?.focus(); },
  confirm(title, text, yes, run) { openModal(title, [h('p', { class: 'ptext' }, text), h('div', { class: 'row end' }, V.btn('Cancel', closeModal), V.btn(yes, () => { closeModal(); run(); }, 'danger'))], '', true); },
  help() {
    openModal('How to play', [h('div', { class: 'help' }, h('p', {}, 'You are born, and then it is up to you. Spend your free days on people, school, work and activities, then press the round Age button to grow a year older.'), h('p', {}, 'The buttons beside Age open school or work, people, activities and money. Me, at the top, has your details, settings and the main menu.'), h('p', {}, 'Every year adds a ring to your tree. Blue rings are sad years and gold rings are happy ones.'), h('p', {}, 'Luck is special: when a risky choice goes badly, you can spend one luck to roll again. You start with three and get one more every ten years.'), h('p', {}, 'When a life ends you get an epitaph. If you have children, you can carry on as one of them.'), h('p', {}, 'The game touches on illness, addiction, crime and loss. Romance is for adults, apart from innocent school crushes. If any of it feels close to home, talking to somebody you trust can help.')), h('div', { class: 'row end' }, V.btn('Got it', closeModal, 'primary'))], '', true);
  },

  exportFile() {
    const s = this.life, a = h('a', { href: URL.createObjectURL(new Blob([exportText(s, this.profile)], { type: 'application/json' })), download: `gameoflyfe-${s ? s.first.toLowerCase().replace(/[^a-z0-9]+/g, '') || 'life' : 'collection'}.json` });
    document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); toast('Saved to your downloads.');
  },
  importFile(text) {
    const r = importText(text); if (r.error) return toast(r.error, [], -1);
    for (const k of ['achievements', 'epitaphs', 'dares']) for (const [id, n] of Object.entries(r.profile[k])) this.profile[k][id] = Math.max(this.profile[k][id] || 0, n);
    this.profile.lives = Math.max(this.profile.lives, r.profile.lives); this.profile.best = Math.max(this.profile.best, r.profile.best); this.saveProfile();
    if (!r.life) return toast('Your collection was imported.');
    const i = this.freeSlot(); if (i == null) return toast('All slots are full. Delete a life first.', [], -1);
    if (!this.store.saveLife(i, r.life)) return toast('This browser could not store the save.', [], -1);
    this.load(i); toast(`${r.life.first} ${r.life.last} is now in slot ${i + 1}.`);
  },

  render(reset = false) {
    if (this.screen !== 'game') { root.className = 'screen'; root.replaceChildren(V[this.screen](this, this.arg)); return; }
    const s = this.life, big = wide.matches, sheet = this.sheetOpen && !big, had = !!root.querySelector('.panel'), focus = document.activeElement?.dataset?.id, year = this.grew; this.grew = false;
    const keep = (q) => reset ? 0 : root.querySelector(q)?.scrollTop || 0, tops = { '.pbody': keep('.pbody'), '.center': year ? 0 : keep('.center') };
    if (big && this.tab === 'me') this.tab = 'do';
    const was = this.was; this.was = { ...s.stats, money: s.money };
    const [title, extra, kids] = big || sheet ? V.panel(this, G.actions(s)) : [];
    const panel = title ? h('section', { class: 'panel' + (sheet && !had ? ' enter' : ''), tabindex: '-1', 'aria-label': title, ...(sheet ? { role: 'dialog', 'aria-modal': 'true' } : {}) },
      h('header', { class: 'phead' }, h('div', {}, h('h2', {}, title), h('p', {}, extra)), sheet ? h('button', { type: 'button', class: 'btn small', 'data-id': 'close', onclick: () => this.closeSheet() }, 'Close') : null), h('div', { class: 'pbody' }, kids)) : null;
    const stats = V.statBars(s, was), under = [h('div', { class: 'side' }, V.head(this, was), big ? [stats, V.details(this)] : null), h('main', { class: 'center', tabindex: '0', 'aria-label': 'Your story' }, V.logView(s)), V.tabBar(this), big ? null : stats].filter(Boolean);
    if (sheet) for (const e of under) e.inert = true;
    root.className = 'game' + (sheet ? ' sheet' : '') + (year ? ' grew' : '');
    root.replaceChildren(...under, ...(sheet ? [h('div', { class: 'shade', onclick: () => this.closeSheet() })] : []), ...(panel ? [panel] : []));
    for (const [q, y] of Object.entries(tops)) { const e = root.querySelector(q); if (e && y) e.scrollTop = y; }
    void root.offsetWidth; for (const i of stats.querySelectorAll('i')) i.style.width = i.dataset.to;
    if (focus && !modal.open) { const e = root.querySelector(`[data-id="${CSS.escape(focus)}"]`); if (e && !e.disabled) e.focus({ preventScroll: true }); else if (sheet) panel.focus({ preventScroll: true }); }
  },
};

const seed = () => crypto.getRandomValues(new Int32Array(1))[0];
const still = window.matchMedia('(prefers-reduced-motion: reduce)'), moving = () => app.profile.settings.motion && !still.matches;
let waiting;
function deltas(list) { return list && list.length ? h('ul', { class: 'deltas' }, list.map((d) => h('li', { class: d.d > 0 ? 'up' : 'down' }, `${d.label} ${d.text || (d.d > 0 ? '+' : '') + Math.round(d.d)}`))) : null; }
let timer;
function toast(text, list = [], tone = 0) { toastBox.className = 'show ' + (tone < 0 ? 'bad' : 'good'); toastBox.replaceChildren(h('p', {}, text), ...[deltas(list)].filter(Boolean)); clearTimeout(timer); timer = setTimeout(() => { toastBox.className = ''; }, 2600 + text.length * 28); }
const unbadge = () => document.querySelectorAll('.badge').forEach((b) => b.remove());
function badge(text) { unbadge(); const b = h('div', { class: 'badge', role: 'status' }, text); document.body.append(b); setTimeout(() => b.remove(), 2800); }
let canCancel = false;
function openModal(title, kids, cls = '', cancel = false) { canCancel = cancel; modal.className = cls; modal.replaceChildren(h('h2', { id: 'modal-title' }, title), ...kids.filter(Boolean)); if (!modal.open) modal.showModal(); modal.scrollTop = 0; if (!modal.contains(document.activeElement)) modal.querySelector('button:not([disabled])')?.focus(); }
function closeModal() { if (modal.open) modal.close(); }
modal.addEventListener('cancel', (e) => { if (!canCancel) e.preventDefault(); });
modal.addEventListener('close', () => { if (!canCancel && app.life && app.screen === 'game' && (app.life.pending.length || app.life.escape)) setTimeout(() => { if (!modal.open) app.next(); }); });

function showEscape(s) {
  const e = s.escape, list = G.actions(s), pct = Math.round(e.at / e.goal * 100);
  openModal('Escape', [h('p', { class: 'ptext' }, e.note),
    h('div', { class: 'stat' }, h('span', {}, 'To the wall'), h('div', { class: 'bar', role: 'meter', 'aria-label': 'Distance covered', 'aria-valuemin': 0, 'aria-valuemax': 100, 'aria-valuenow': pct }, h('i', { style: { width: pct + '%' } })), h('b', {}, `${e.at}/${e.goal}`)),
    h('p', { class: 'noise' }, `Noise ${e.noise} of ${e.limit}`),
    h('div', { class: 'dice', 'aria-label': 'Dice: ' + (e.dice.join(', ') || 'none yet') }, e.dice.map((d) => h('span', { class: d === 1 ? 'loud' : d > 3 ? 'go' : '' }, d))),
    h('div', { class: 'choices' }, list.map((a) => h('button', { type: 'button', class: 'choice', disabled: !a.ok, onclick: () => { const r = G.perform(s, a.id); app.award(); app.save(); app.render(); if (r && r.text) app.showResult({ title: 'Escape', ...r }); else app.next(); } }, h('span', {}, a.label), h('small', {}, a.ok ? a.desc : a.why))))]);
}

document.addEventListener('keydown', (e) => {
  if (app.screen !== 'game' || modal.open || e.ctrlKey || e.metaKey || e.altKey || /INPUT|SELECT|TEXTAREA/.test(e.target.tagName)) return;
  if (e.key === 'Escape' && app.sheetOpen) app.closeSheet();
  if (e.key === 'n' || e.key === 'N') app.nextYear();
  if (/^[1-5]$/.test(e.key)) app.openTab(['path', 'people', 'do', 'money', 'me'][e.key - 1]);
});

// The page itself never moves: only lists that really have more to show may scroll.
document.addEventListener('touchmove', (e) => {
  if (e.touches.length > 1) return;
  for (let n = e.target; n instanceof Element && n !== document.body; n = n.parentElement) if (n.scrollHeight > n.clientHeight + 1 && /auto|scroll/.test(getComputedStyle(n).overflowY)) return;
  if (e.cancelable) e.preventDefault();
}, { passive: false });
wide.addEventListener('change', () => { if (app.screen === 'game') { app.sheetOpen = false; app.render(); } });

app.profile = app.store.profile(); app.applySettings(); app.render();
