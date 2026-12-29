// The four mini-games. Each one draws into a box and reports a score from 0 to 1, once.
import { h } from './dom.js';

const PADS = ['Red', 'Blue', 'Green', 'Gold'];
export const HOW = {
  timing: ['Perfect timing', 'Tap Stop when the marker is in the green zone.'],
  memory: ['Remember this', 'Watch the colours light up, then tap them in the same order.'],
  tap: ['Tap fast', 'Tap the big button as fast as you can until time runs out.'],
  reaction: ['Quick reactions', 'Wait for green, then tap. Too early does not count.'],
};
const clamp = (x) => Math.max(0, Math.min(1, x));
// pointerdown is quicker than click on a phone. Click still covers keyboards and screen readers.
const press = (el, run) => { let at = -1e9; el.addEventListener('pointerdown', (e) => { if (e.button) return; at = performance.now(); run(); }); el.addEventListener('click', (e) => { if (e.detail === 0 || performance.now() - at > 900) run(); }); return el; };
const big = (label, run, cls = '') => press(h('button', { type: 'button', class: 'mg-big ' + cls }, label), run);
// Every timer stops by itself once its box has left the page.
const later = (box, ms, run) => setTimeout(() => { if (box.isConnected) run(); }, ms);
const frames = (box, step) => { const t0 = performance.now(); const go = (t) => { if (box.isConnected && step(Math.max(0, t - t0)) !== false) requestAnimationFrame(go); }; requestAnimationFrame(go); };

const GAMES = {
  timing(box, level, done) {
    const half = [.15, .11, .08][level - 1], mid = .3 + Math.random() * .4, lap = [1700, 1350, 1050][level - 1]; let x = 0, over = false;
    const mark = h('i', { class: 'mg-mark' }), end = () => { if (over) return; over = true; const off = Math.abs(x - mid); done(off <= half ? 1 - .3 * off / half : clamp(.6 - (off - half) * 3)); };
    box.append(h('div', { class: 'mg-track' }, h('b', { style: { left: (mid - half) * 100 + '%', width: half * 200 + '%' } }), mark), big('Stop', end));
    frames(box, (t) => { if (over) return false; const p = t / lap % 2; x = p < 1 ? p : 2 - p; mark.style.left = x * 100 + '%'; if (t > 15000) { x = 9; end(); return false; } });
  },
  memory(box, level, done) {
    const seq = []; while (seq.length < level + 2) seq.push(Math.floor(Math.random() * 4));
    let at = 0, open = false; const say = h('p', { class: 'mg-say', role: 'status' }, 'Watch');
    const lit = (i, ms) => { pads[i].classList.add('lit'); later(box, ms, () => pads[i].classList.remove('lit')); };
    const pads = PADS.map((name, i) => press(h('button', { type: 'button', class: 'mg-pad p' + i, 'aria-label': name }, name), () => {
      if (!open) return; lit(i, 160);
      if (i !== seq[at]) { open = false; return done(at / seq.length); }
      at++; say.textContent = `${at} of ${seq.length}`; if (at === seq.length) { open = false; done(1); }
    }));
    box.append(say, h('div', { class: 'mg-pads' }, pads));
    const gap = [720, 620, 520][level - 1]; seq.forEach((c, k) => later(box, 500 + k * gap, () => { lit(c, gap * .62); say.textContent = `Watch: ${PADS[c]}`; }));
    later(box, 500 + seq.length * gap, () => { open = true; say.textContent = 'Your turn'; });
  },
  tap(box, level, done) {
    const goal = [16, 21, 26][level - 1], time = 4000; let n = 0, from = 0, over = false;
    const fill = h('i', { style: { width: '0%' } }), left = h('p', { class: 'mg-say' }, 'Starts on your first tap'), end = () => { if (!over) { over = true; done(clamp(n / goal)); } };
    const b = big('Tap!', () => { if (over) return; n++; fill.style.width = clamp(n / goal) * 100 + '%'; if (!from) { from = 1; frames(box, (t) => { if (over) return false; left.textContent = `${Math.max(0, (time - t) / 1000).toFixed(1)} seconds`; if (t >= time) { end(); return false; } }); } if (n >= goal) end(); });
    box.append(left, h('div', { class: 'bar mg-fill' }, fill), b);
  },
  reaction(box, level, done) {
    let green = 0, over = false; const end = (s) => { if (!over) { over = true; done(s); } };
    const good = [420, 360, 310][level - 1], b = big('Wait', () => { if (!green) return end(0); const t = performance.now() - green; end(t <= good ? 1 : clamp(1 - (t - good) / 700)); }, 'wait');
    box.append(b); later(box, 1300 + Math.random() * 2400, () => { if (over) return; b.textContent = 'Now!'; b.classList.replace('wait', 'now'); requestAnimationFrame(() => { green = performance.now(); }); later(box, 2500, () => end(0)); });
  },
};
export const verdict = (s) => s >= .8 ? 'Brilliant!' : s >= .5 ? 'Not bad' : s >= .2 ? 'Shaky' : 'Oh dear';
export function play(mini, done) {
  const box = h('div', { class: 'mg' }); let said = false;
  // Starting a moment later means the tap on Start cannot also count in the game.
  later1(box, () => GAMES[mini.type](box, Math.max(1, Math.min(3, mini.level || 1)), (score) => { if (said) return; said = true; box.classList.add('over'); box.append(h('p', { class: 'mg-end', role: 'status' }, verdict(score))); later(box, 850, () => done(score)); }));
  return box;
}
const later1 = (box, run) => setTimeout(() => { if (box.isConnected) { run(); box.querySelector('button')?.focus({ preventScroll: true }); } }, 250);
