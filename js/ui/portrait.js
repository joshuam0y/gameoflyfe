// Original portraits drawn as SVG. The look comes from the name, so the same person always looks the same and simply gets older.
import { svg } from './dom.js';

const hash = (t) => { let h = 2166136261; for (const c of t) { h ^= c.codePointAt(0); h = Math.imul(h, 16777619); } h ^= h >>> 15; h = Math.imul(h, 2246822507); return (h ^ h >>> 13) >>> 0; };
const mix = (a, b, t) => '#' + [1, 3, 5].map((i) => Math.round(parseInt(a.slice(i, i + 2), 16) * (1 - t) + parseInt(b.slice(i, i + 2), 16) * t).toString(16).padStart(2, '0')).join('');
const SKIN = ['#fbdcc4', '#f5cba7', '#eab98e', '#d9a072', '#c08457', '#a26a43', '#7f4f31', '#5f3a25'];
const HAIR = ['#2a1f1c', '#3b2a20', '#5a3a25', '#7d4e2a', '#a86b32', '#d3a24a', '#b5522b', '#1d1b22'];
const BACK = ['#bfe6d2', '#f8e2a6', '#bfe0ef', '#f7cfbf', '#d9d2f3', '#d5eab5'];
const SHIRT = ['#e0694f', '#2f8f83', '#4f74c4', '#e0a02f', '#8a62b8', '#d1628f', '#4e9a51', '#3d5a6b'];
const STYLES = { m: ['short', 'swept', 'curly', 'spiky', 'buzz', 'afro', 'short', 'swept'], f: ['long', 'bob', 'bun', 'pony', 'afro', 'long', 'curly', 'bob'], n: ['short', 'swept', 'curly', 'bob', 'bun', 'afro'] };
//            head: rx, ry, cy   eyes: y, gap, r   shoulders
const SHAPE = { baby: [27, 25, 53, 58, 11, 3.6, 25], toddler: [25, 25, 49, 54, 10.5, 3.4, 24], child: [22.5, 24.5, 46, 50, 9.5, 3, 27], teen: [20.5, 25, 44, 46, 8.7, 2.6, 32], adult: [20.5, 26, 43, 44, 8.6, 2.4, 37], middle: [21.5, 26, 43, 44, 8.7, 2.3, 39], elder: [20.5, 26, 45, 46, 8.5, 2.2, 34] };
export const stageOf = (age) => age < 2 ? 'baby' : age < 5 ? 'toddler' : age < 13 ? 'child' : age < 18 ? 'teen' : age < 42 ? 'adult' : age < 63 ? 'middle' : 'elder';

const p = (d, fill, more = {}) => svg('path', { d, fill, ...more });
const line = (d, stroke, w = 1.6, more = {}) => p(d, 'none', { stroke, 'stroke-width': w, 'stroke-linecap': 'round', 'stroke-linejoin': 'round', ...more });
const oval = (cx, cy, rx, ry, fill, more = {}) => svg('ellipse', { cx, cy, rx, ry, fill, ...more });
const frame = (cls, label, kids) => svg('svg', { viewBox: '0 0 100 100', class: 'face ' + cls, ...(label ? { role: 'img', 'aria-label': label } : { 'aria-hidden': 'true' }) }, kids);

export function portrait(o, label, cls = '') {
  if (o.species) return pet(o, label, cls);
  const { age = 30, gender = 'n', mood = 60, health = 80 } = o, key = `${o.first}|${gender}`, n = (salt, m) => hash(key + salt) % m;
  const stage = stageOf(age), [rx, ry, cy, ey, gap, er, sh] = SHAPE[stage], young = age < 13, ill = health < 30, cx = 50, top = cy - ry, L = cx - rx - 1.5, R = cx + rx + 1.5;
  let skin = SKIN[Math.max(0, Math.min(7, hash('tone' + (o.last || o.first)) % 8 + n('t', 3) - 1))]; if (ill) skin = mix(skin, '#a9c29a', .38);
  const shade = mix(skin, '#7a2f1c', .24), line1 = mix(skin, '#3a1a10', .42);
  const grey = Math.max(0, Math.min(1, (age - 40 - n('g', 9)) / 26)), hair = mix(HAIR[n('h', 8)], '#eceeec', grey * .93), brow = mix(hair, '#3a2a20', age > 62 ? .3 : .15);
  const set = STYLES[gender] || STYLES.n, style = set[n('s', set.length)], bald = gender === 'm' && age > 48 && n('b', 3) === 0;
  const shirt = SHIRT[n('c' + stage, 8)], dark = mix(shirt, '#10201f', .25), back = [], front = [];

  // Hair
  const skull = (hair1, hy, lean = 0, low = 0) => p(`M${L} ${cy + low} C${L - 1} ${top - 15} ${R + 1} ${top - 15} ${R} ${cy + low} C${R - 2} ${hy + 3} ${cx + 12 + lean} ${hy} ${cx + lean} ${hy} S${L + 2} ${hy + 4} ${L} ${cy + low}Z`, hair1);
  const hy = top + (young ? 8 : 9.5);
  if (stage === 'baby') front.push(line(`M${cx - 4} ${top + 3} q1 -8 7 -7 M${cx + 1} ${top + 2} q2 -6 7 -4`, hair, 2.6));
  else if (bald) front.push(p(`M${L} ${cy + 4} C${L - 4} ${cy - 10} ${L} ${cy - 16} ${L + 5} ${cy - 15} C${L + 3} ${cy - 8} ${L + 3} ${cy - 4} ${L} ${cy + 4}Z M${R} ${cy + 4} C${R + 4} ${cy - 10} ${R} ${cy - 16} ${R - 5} ${cy - 15} C${R - 3} ${cy - 8} ${R - 3} ${cy - 4} ${R} ${cy + 4}Z`, hair));
  else if (stage === 'toddler') { front.push(skull(hair, hy, 5, -4)); if (['long', 'bun', 'pony', 'bob'].includes(style)) back.push(oval(L - 1, top + 9, 7, 7, hair), oval(R + 1, top + 9, 7, 7, hair)); }
  else {
    if (style === 'long') back.push(p(`M${L - 2} ${cy - 6} C${L - 5} ${top - 14} ${R + 5} ${top - 14} ${R + 2} ${cy - 6} L${R + 5} ${cy + 36} Q${cx} ${cy + 44} ${L - 5} ${cy + 36}Z`, mix(hair, '#1a1010', .16)));
    if (style === 'bob') back.push(p(`M${L - 2} ${cy - 6} C${L - 4} ${top - 14} ${R + 4} ${top - 14} ${R + 2} ${cy - 6} L${R + 4} ${cy + 19} Q${cx} ${cy + 24} ${L - 4} ${cy + 19}Z`, mix(hair, '#1a1010', .16)));
    if (style === 'bun') back.push(oval(cx, top - 5, 10, 9, mix(hair, '#1a1010', .12)));
    if (style === 'pony') back.push(p(`M${R - 6} ${top + 4} C${R + 17} ${top + 2} ${R + 15} ${cy + 16} ${R + 5} ${cy + 27} C${R + 5} ${cy + 10} ${R + 2} ${cy} ${R - 6} ${top + 12}Z`, mix(hair, '#1a1010', .12)));
    if (style === 'afro') back.push(oval(cx, cy - 9, rx + 11, ry + 3, hair));
    if (style === 'buzz') front.push(p(`M${L + 1} ${cy - 5} C${L} ${top - 9} ${R} ${top - 9} ${R - 1} ${cy - 5} C${R - 3} ${hy} ${cx + 10} ${hy - 2} ${cx} ${hy - 2} S${L + 3} ${hy} ${L + 1} ${cy - 5}Z`, hair, { opacity: .82 }));
    else front.push(skull(hair, hy, style === 'swept' ? 9 : style === 'long' || style === 'bob' ? -7 : style === 'pony' ? 6 : 0));
    if (style === 'curly') for (let i = 0; i < 7; i++) { const a = Math.PI * (1.02 + i * .16); front.push(oval((cx + Math.cos(a) * (rx + 1)).toFixed(1), (cy - 4 + Math.sin(a) * (ry - 1)).toFixed(1), 7, 6.6, hair)); }
    if (style === 'spiky') front.push(p(`M${L + 1} ${top + 13} L${L + 1} ${top - 2} L${cx - 10} ${top + 2} L${cx - 7} ${top - 9} L${cx} ${top} L${cx + 6} ${top - 9} L${cx + 11} ${top + 2} L${R - 1} ${top - 2} L${R - 1} ${top + 13} Q${cx} ${top - 2} ${L + 1} ${top + 13}Z`, hair));
  }

  // Body
  const neck = cy + ry - 5, sy = stage === 'baby' ? 78 : neck + 10, body = [];
  if (stage !== 'baby') body.push(p(`M${cx - (young ? 6 : 8)} ${neck - 4} h${young ? 12 : 16} v16 h-${young ? 12 : 16}Z`, shade));
  body.push(p(`M${cx - sh} 102 C${cx - sh} ${sy + 5} ${cx - 16} ${sy + 1} ${cx - 8} ${sy} Q${cx} ${sy + 8} ${cx + 8} ${sy} C${cx + 16} ${sy + 1} ${cx + sh} ${sy + 5} ${cx + sh} 102Z`, shirt));
  if (stage === 'child' || stage === 'toddler') body.push(line(`M${cx - sh + 3} 92 Q${cx} 97 ${cx + sh - 3} 92`, mix(shirt, '#ffffff', .6), 4));
  if (stage === 'teen') body.push(line(`M${cx - 5} ${sy + 5} v12 M${cx + 5} ${sy + 5} v12`, '#ffffff', 1.8));
  if (stage === 'adult' || stage === 'middle') body.push(p(`M${cx - 9} ${sy - 1} L${cx - 14} ${sy + 5} L${cx - 5} ${sy + 14} L${cx} ${sy + 5} L${cx + 5} ${sy + 14} L${cx + 14} ${sy + 5} L${cx + 9} ${sy - 1} Q${cx} ${sy + 9} ${cx - 9} ${sy - 1}Z`, mix(shirt, '#ffffff', .72)));
  if (stage === 'elder') body.push(p(`M${cx - 9} ${sy - 1} L${cx} ${sy + 18} L${cx + 9} ${sy - 1} Q${cx} ${sy + 8} ${cx - 9} ${sy - 1}Z`, '#fbf6ea'), line(`M${cx} ${sy + 18} V101`, dark, 1.6));

  // Face
  const my = cy + ry * .56 + (young ? 1 : 0), face = [oval(L + 1.5, ey + 1, 4, 5, shade), oval(R - 1.5, ey + 1, 4, 5, shade), oval(cx, cy, rx, ry, skin)];
  if (gender === 'm' && age > 21 && n('beard', 4) === 0) face.push(p(`M${cx - rx} ${cy + 3} C${cx - rx + 1} ${cy + ry + 6} ${cx + rx - 1} ${cy + ry + 6} ${cx + rx} ${cy + 3} C${cx + rx - 4} ${cy + 10} ${cx + 9} ${my - 5} ${cx} ${my - 5} S${cx - rx + 4} ${cy + 10} ${cx - rx} ${cy + 3}Z`, hair), oval(cx, my + .8, 8, 4, skin));
  if (young || mood > 72) for (const d of [-1, 1]) face.push(oval(cx + d * (gap + 4), ey + 7.5, 4, 2.6, ill ? '#b9cba3' : '#ef7f6b', { opacity: .34 }));
  const sad = mood < 35, tilt = sad ? 2.4 : 0, by = ey - er - (young ? 5 : 4.4);
  for (const d of [-1, 1]) {
    const x = cx + d * gap;
    face.push(oval(x, ey, er, er * 1.18, '#2b2024'), oval(x + .9, ey - 1.1, er * .34, er * .34, '#fff'));
    if (ill) face.push(p(`M${x - er - 1} ${ey - er - 1.6} h${2 * er + 2} v${er + 1.4} h-${2 * er + 2}Z`, skin), line(`M${x - er - .6} ${ey - .2} h${2 * er + 1.2}`, line1, 1.3), line(`M${x - 3} ${ey + 5} q3 1.600 6 0`, line1, 1, { opacity: .7 }));
    if (stage !== 'baby') face.push(line(`M${x - d * 3.8} ${by - tilt} Q${x} ${by - 1.8} ${x + d * 3.8} ${by + tilt * .5 + .4}`, brow, young ? 1.5 : 1.9));
    if (gender === 'f' && age > 12 && !ill) face.push(line(`M${x + d * er * .7} ${ey - er * .9} l${d * 2.4} -1.500`, '#2b2024', 1.2));
    if (age > 47) face.push(line(`M${x + d * 6} ${ey + .5} l${d * 3} -1.200 M${x + d * 6} ${ey + 2.4} l${d * 3} .8`, line1, .9, { opacity: .7 }));
    if (age > 62) face.push(line(`M${cx + d * 6} ${my - 8} Q${cx + d * 11} ${my - 3} ${cx + d * 10} ${my + 2}`, line1, 1, { opacity: .7 }), line(`M${x - 3} ${ey + 5} q3 1.800 6 0`, line1, .9, { opacity: .6 }));
  }
  if (age > 66 && !ill) face.push(line(`M${cx - 8} ${top + 13} q8 -1.800 16 0`, line1, .9, { opacity: .55 }));
  face.push(line(`M${cx - 1.5} ${ey + 6.5} q1.800 1.500 3.300 0`, line1, 1.4));
  if (gender === 'm' && age > 28 && n('tash', 7) === 0) face.push(p(`M${cx} ${my - 4.6} q-5 -2 -9 2.400 q5 1.400 9 -.2 q4 1.600 9 .2 q-4 -4.400 -9 -2.400Z`, hair));
  if (mood > 76 && !ill) face.push(p(`M${cx - 7} ${my - 1} Q${cx} ${my} ${cx + 7} ${my - 1} Q${cx + 5} ${my + 7} ${cx} ${my + 7} T${cx - 7} ${my - 1}Z`, '#7b2b2c'), p(`M${cx - 5.8} ${my - .4} Q${cx} ${my + .4} ${cx + 5.8} ${my - .4} L${cx + 5} ${my + 1.8} H${cx - 5}Z`, '#fff'));
  else { const k = ill ? -3 : (mood - 46) / 30 * 7; face.push(line(`M${cx - 6} ${my + 1 - k * .3} Q${cx} ${my + 1 + k * .8} ${cx + 6} ${my + 1 - k * .3}`, '#8a3a34', 2)); }
  if (mood < 18 || ill) face.push(p(ill ? `M${R - 7} ${top + 9} q4.500 6 0 8 q-4.500 -2 0 -8Z` : `M${cx - gap - 1} ${ey + 5} q3.500 5 0 7 q-3.500 -2 0 -7Z`, '#7cc4e8'));
  if (age > 60 ? n('glasses', 9) < 5 : age > 7 && n('glasses', 9) === 0) for (const d of [-1, 1]) front.push(svg('circle', { cx: cx + d * gap, cy: ey + .3, r: 6.6, fill: '#ffffff30', stroke: '#33434a', 'stroke-width': 1.5 }), line(`M${cx + d * 2} ${ey} H${cx} M${cx + d * (gap + 6.6)} ${ey} L${cx + d * (rx + .5)} ${ey - 1}`, '#33434a', 1.4));
  return frame(cls, label, [svg('rect', { width: 100, height: 100, fill: BACK[n('back', 6)] }), back, body, face, front]);
}

function pet(o, label, cls) {
  const eye = (y = 50, g = 11, r = 3.2) => [-1, 1].map((d) => [oval(50 + d * g, y, r, r * 1.15, '#2b2024'), oval(51 + d * g, y - 1.2, 1.1, 1.1, '#fff')]), smile = (y) => line(`M43 ${y} q3.500 4 7 0 q3.500 4 7 0`, '#3a2620', 1.8);
  const A = {
    dog: () => [oval(50, 54, 25, 26, '#c98f55'), oval(50, 65, 14, 12, '#f3dfc2'), oval(26, 50, 8, 19, '#8a5a30'), oval(74, 50, 8, 19, '#8a5a30'), eye(), oval(50, 59, 4.6, 3.4, '#2b2024'), smile(65)],
    cat: () => [p('M25 48 L25 20 L45 33Z M75 48 L75 20 L55 33Z', '#8d97a6'), oval(50, 55, 27, 24, '#8d97a6'), oval(50, 65, 11, 8, '#e9edf0'), eye(53), p('M47 61 h6 l-3 3.500Z', '#e58a86'), smile(66), line('M34 63 L18 60 M34 67 L19 70 M66 63 L82 60 M66 67 L81 70', '#5d6672', 1.2)],
    rabbit: () => [oval(40, 27, 7, 21, '#e8dccb'), oval(60, 27, 7, 21, '#e8dccb'), oval(40, 28, 3, 15, '#f0b7ad'), oval(60, 28, 3, 15, '#f0b7ad'), oval(50, 61, 23, 21, '#e8dccb'), eye(57), oval(50, 65, 3, 2.2, '#e58a86'), smile(69)],
    parrot: () => [oval(50, 60, 24, 34, '#3fa565'), oval(50, 40, 22, 21, '#4fbf77'), oval(39, 39, 8, 8, '#fff'), oval(61, 39, 8, 8, '#fff'), eye(39), p('M42 47 Q50 41 58 47 Q57 60 50 63 Q43 60 42 47Z', '#f0a93a'), p('M26 60 Q18 78 30 92 L36 70Z M74 60 Q82 78 70 92 L64 70Z', '#2d7fb8')],
    tortoise: () => [oval(27, 80, 8, 6, '#8fae5d'), oval(66, 80, 8, 6, '#8fae5d'), oval(80, 58, 12, 11, '#a5c46f'), p('M12 76 C12 38 72 34 76 76Z', '#8a6a3c'), line('M30 74 L36 52 L54 52 L60 74 M36 52 L30 45 M54 52 L60 47', '#c9a566', 2.6), oval(83, 55, 2.4, 2.8, '#2b2024'), line('M80 63 q5 2 8 -2', '#4c5e2c', 1.6)],
  };
  const paw = () => [oval(50, 63, 17, 14, '#8a6a4c'), oval(29, 46, 7, 9, '#8a6a4c'), oval(43, 34, 7, 10, '#8a6a4c'), oval(58, 34, 7, 10, '#8a6a4c'), oval(72, 46, 7, 9, '#8a6a4c')];
  return frame(cls, label, [svg('rect', { width: 100, height: 100, fill: BACK[hash(o.first || '') % 6] }), (A[o.species] || paw)()]);
}
