import childhood from './childhood.js';
import teen from './teen.js';
import adult from './adult.js';
import work from './work.js';
import family from './family.js';
import later from './later.js';
import trouble from './trouble.js';

export const EVENTS = [...childhood, ...teen, ...adult, ...work, ...family, ...later, ...trouble];
export const EVENT = Object.fromEntries(EVENTS.map((e) => [e.id, e]));
