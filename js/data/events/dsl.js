// E = a decision, A = something that simply happens and goes into the log.
// A choice is [label, outcomes, { cost, need }]. Outcomes are [weight, text, effects].
// Effects: j happiness, h health, w smarts, ch looks, m money, k karma, g willpower, rel bond with {who},
// pop popularity, gr grades, perf work performance, fame, luck, act/mus/spo skills, fit, cond [id, chance], do/arg named effect.
const base = (id, [min, max], o) => ({ id, min, max, w: o.w ?? 1, if: o.if || null, who: o.who || null, adult: !!o.adult, once: o.gap == null, gap: o.gap || 0, prison: !!o.prison });
export const E = (id, ages, o, title, text, choices) => ({ ...base(id, ages, o), title, text, choices });
export const A = (id, ages, o, auto) => ({ ...base(id, ages, o), auto });
export const c1 = (label, text, e = {}, x) => x ? [label, [[1, text, e]], x] : [label, [[1, text, e]]];
export const c2 = (label, p, good, ge, bad, be, x) => { const outs = [[p, good, ge], [typeof p === 'function' ? (s) => Math.max(5, 100 - p(s)) : 100 - p, bad, be]]; return x ? [label, outs, x] : [label, outs]; };
export const by = (stat, base = 0) => (s) => Math.max(5, Math.min(95, base + s.stats[stat]));
