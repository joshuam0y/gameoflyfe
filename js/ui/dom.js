// Tiny DOM helper. Strings always become text nodes, so nothing from a save can turn into markup.
export function h(tag, props, ...kids) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(props || {})) {
    if (v == null || v === false) continue;
    if (k === 'class') el.className = v;
    else if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else if (k === 'style') for (const [a, b] of Object.entries(v)) el.style.setProperty(a, b);
    else if (k === 'value') el.value = v;
    else el.setAttribute(k, v === true ? '' : v);
  }
  add(el, kids); return el;
}
function add(el, kids) { for (const k of kids.flat(3)) if (k != null && k !== false) el.append(k instanceof Node ? k : document.createTextNode(String(k))); }
const NS = 'http://www.w3.org/2000/svg';
export function svg(tag, props, ...kids) {
  const el = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(props || {})) if (v != null) el.setAttribute(k, v);
  for (const k of kids.flat(3)) if (k) el.append(k); return el;
}
const PATHS = {
  path: 'M4 19V8l8-4 8 4v11M9 19v-6h6v6M2 19h20', people: 'M8 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7zM2 20c0-4 2.5-6 6-6s6 2 6 6M16 11a3 3 0 1 0-1-5.8M16 14c3.500 0 6 2 6 6',
  do: 'M12 3v18M12 9c0-3 3-5 7-5 0 4-3 6-7 6M12 14c0-3-3-5-7-5 0 4 3 6 7 6', money: 'M3 7h18v11H3zM12 15.500a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM6 10v0M18 15v0', me: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 16.500a4.500 4.500 0 1 0 0-9 4.500 4.500 0 0 0 0 9zM12 12v0',
};
export const icon = (name) => svg('svg', { viewBox: '0 0 24 24', class: 'ico', 'aria-hidden': 'true' }, svg('path', { d: PATHS[name] }));

// Rings: one per year, coloured by that year's happiness, with a slightly wobbly edge.
export const ringColour = (j) => j < 25 ? '#4a5d8a' : j < 42 ? '#4f8a94' : j < 58 ? '#5fa777' : j < 74 ? '#b5b04a' : '#e9b949';
export function rings(list, label) {
  const n = list.length, R = 96, core = 7, step = (R - core) / Math.max(18, n);
  const g = [];
  for (let i = 0; i < n; i++) {
    const r = core + step * (i + .5), pts = [];
    for (let k = 0; k < 40; k++) { const a = k / 40 * Math.PI * 2, w = 1 + .035 * Math.sin(a * 2 + 1.3) + .018 * Math.sin(a * 5 + i * .16); pts.push(`${(100 + Math.cos(a) * r * w).toFixed(1)},${(100 + Math.sin(a) * r * w).toFixed(1)}`); }
    g.push(svg('polygon', { points: pts.join(' '), fill: 'none', stroke: ringColour(list[i]), 'stroke-width': Math.max(.7, step * .68).toFixed(2), 'stroke-linejoin': 'round' }));
  }
  return svg('svg', { viewBox: '-4 -4 208 208', class: 'rings', role: 'img', 'aria-label': label || `${n} rings, one for each year` }, svg('circle', { cx: 100, cy: 100, r: core - 2, class: 'core' }), g);
}
