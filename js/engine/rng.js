// Seedable RNG (mulberry32). The whole generator state is one integer, s.rng,
// so a saved life continues with exactly the same dice.
export function next(s) {
  s.rng = (s.rng + 0x6d2b79f5) | 0;
  let t = s.rng;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
export const chance = (s, p) => next(s) < p;
export const int = (s, a, b) => a + Math.floor(next(s) * (b - a + 1));
export const range = (s, a, b) => a + next(s) * (b - a);
export const pick = (s, arr) => arr[Math.floor(next(s) * arr.length)];
export function weighted(s, items, weightOf) {
  const ws = items.map((x) => Math.max(0, weightOf(x)));
  const total = ws.reduce((a, b) => a + b, 0);
  if (!(total > 0)) return items[items.length - 1];
  let r = next(s) * total;
  for (let i = 0; i < items.length; i++) if ((r -= ws[i]) < 0) return items[i];
  return items[items.length - 1];
}
export function sample(s, arr, n) {
  const a = arr.slice(), out = [];
  while (a.length && out.length < n) out.push(a.splice(Math.floor(next(s) * a.length), 1)[0]);
  return out;
}
export function hashSeed(text) {
  let h = 2166136261;
  for (const ch of String(text)) h = Math.imul(h ^ ch.codePointAt(0), 16777619);
  return h | 0;
}
