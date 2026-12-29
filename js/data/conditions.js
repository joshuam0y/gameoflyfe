// p = yearly chance inside the age window. dh/dj = yearly health/joy change while it lasts.
// mort = extra yearly death risk. gp/spec = cure chance at the doctor / specialist. fade = chance it passes by itself.
const D = (id, name, kind, ages, p, dh, dj, mort, gp, spec, cost, fade) => ({ id, name, kind, min: ages[0], max: ages[1], p, dh, dj, mort, gp, spec, cost, fade });
export const CONDITIONS = [
  D('flu', 'the flu', 'illness', [1, 120], .06, -4, -3, .001, .95, 1, 90, .9),
  D('chickenpox', 'chickenpox', 'illness', [2, 14], .05, -3, -4, 0, .9, 1, 80, 1),
  D('ear', 'an ear infection', 'illness', [0, 12], .06, -3, -3, 0, .95, 1, 70, .8),
  D('asthma', 'asthma', 'chronic', [3, 30], .006, -2, -1, .001, .15, .5, 700, .03),
  D('allergy', 'a dramatic pollen allergy', 'chronic', [5, 60], .01, -1, -2, 0, .3, .7, 300, .05),
  D('acne', 'stubborn acne', 'chronic', [12, 20], .1, 0, -4, 0, .5, .9, 220, .35),
  D('migraine', 'migraines', 'chronic', [14, 65], .01, -2, -4, 0, .3, .6, 450, .08),
  D('back', 'a bad back', 'chronic', [28, 95], .025, -2, -3, 0, .25, .6, 900, .1),
  D('pressure', 'high blood pressure', 'chronic', [38, 110], .025, -2, 0, .006, .5, .75, 400, .02),
  D('diabetes', 'type 2 diabetes', 'chronic', [35, 100], .009, -3, -2, .008, .2, .45, 1500, .01),
  D('arthritis', 'arthritis', 'chronic', [50, 120], .025, -2, -3, 0, .1, .35, 1100, 0),
  D('heart', 'heart disease', 'serious', [45, 120], .008, -6, -4, .03, .15, .55, 18000, 0),
  D('cancer', 'cancer', 'serious', [30, 120], .0045, -9, -8, .07, .1, .6, 32000, .01),
  D('stroke', 'the effects of a stroke', 'serious', [55, 120], .006, -8, -8, .035, .15, .5, 15000, .05),
  D('pneumonia', 'pneumonia', 'illness', [0, 120], .006, -8, -5, .015, .75, .95, 1400, .4),
  D('kidney', 'kidney stones', 'illness', [25, 80], .008, -5, -7, 0, .7, .98, 1200, .4),
  D('dementia', 'memory loss', 'serious', [70, 120], .011, -5, -5, .05, .02, .12, 6000, 0),
  D('cataract', 'cataracts', 'chronic', [60, 120], .025, -1, -4, 0, .1, .95, 2400, 0),
  D('depression', 'depression', 'mental', [13, 120], 0, -2, -7, 0, .3, .55, 900, .12),
  D('anxiety', 'anxiety', 'mental', [12, 120], .008, -1, -5, 0, .3, .55, 700, .1),
  D('burnout', 'burnout', 'mental', [20, 75], 0, -3, -7, 0, .3, .6, 600, .2),
  D('fracture', 'a broken bone', 'injury', [3, 120], .012, -6, -5, .001, .85, 1, 900, .7),
  D('concussion', 'a concussion', 'injury', [5, 90], .003, -5, -4, .002, .7, .95, 800, .7),
  D('drink', 'alcohol addiction', 'addiction', [18, 120], 0, -5, -5, .015, .05, .2, 1200, .03),
  D('smoke', 'nicotine addiction', 'addiction', [18, 120], 0, -3, -2, .01, .15, .35, 300, .04),
  D('gamble', 'gambling addiction', 'addiction', [18, 120], 0, -1, -6, 0, .08, .3, 700, .04),
  D('pills', 'painkiller addiction', 'addiction', [18, 120], 0, -7, -6, .025, .05, .25, 1400, .02),
];
export const CONDITION = Object.fromEntries(CONDITIONS.map((c) => [c.id, c]));
