# Mini-games

The engine decides *when* a mini-game is offered and what a score does. The page draws it, plays it and reports one number.

## What the page receives

`G.view(life)` returns the current decision, or `null`:

```js
{
  id: 'spider', title: 'A large spider', text: '...',
  mini: { type: 'reaction', level: 1 },   // or null: most decisions have none
  choices: [
    { label: 'Glass, card, window', ok: true, why: '', cost: 0, odds: 60, mini: true },
    { label: 'Give it the bath',    ok: true, why: '', cost: 0, odds: null, mini: false },
  ],
}
```

- `mini.type` is one of `G.MINI_TYPES`: `'timing'`, `'memory'`, `'tap'`, `'reaction'`.
- `mini.level` is 1 (easy), 2 or 3 (hard).
- `choice.mini` marks the choices the game is played for. There is at least one whenever `mini` is set, and never one when it is `null`.
- At least one choice without `mini` is always available and free, so a mini-game can always be skipped.
- `choice.odds` on a mini choice is the chance of its win with an average score.

| type | What the player does | Suggested score |
| --- | --- | --- |
| `timing` | Stop a moving marker inside a zone | 1 in the centre, falling to 0 away from the zone |
| `memory` | Repeat a short sequence | Correct steps divided by all steps |
| `tap` | Tap fast for a few seconds | Taps divided by the target, at most 1 |
| `reaction` | Tap when it turns green | 1 when quick, 0 when too early or very late |

## What the page calls

```js
G.chooseMini(life, choiceIndex, score)   // after playing; score from 0 to 1
G.choose(life, choiceIndex)              // for any choice, played or not
```

Both return the same result, `{ title, text, deltas, tone, goals? }`, or `null` if the choice is not available. Both change `life` in place, like the rest of the engine, and use no page, clock or outside randomness: the same life and the same score always give the same result.

- `G.choose` also works on a choice marked `mini`. It rolls the plain odds, which suits a "skip the game" button or a player who cannot play it.
- `G.chooseMini` on a choice without `mini` is the same as `G.choose`.
- A score that is not a number counts as 0. Scores outside 0 to 1 are clamped.
- `G.canReroll` and `G.reroll` work as usual. A reroll keeps the score.

## What a score does

`G.miniOdds(p, score)` turns the plain chance `p` (0 to 1) into the played one:

| score | chance of the win |
| --- | --- |
| 0 | a fifth of `p` |
| .5 | `p` |
| 1 | .96, or `p` if that is already higher |

A score of .8 or more adds to `life.counts.miniWins`; every play adds to `life.counts.minis`.

## Where they appear

Engine decisions (`js/engine/prompts.js`): job interview, tryout, basic training, internship, practical driving and pilot test, audition, the big match, running from a crime, the knock at the door.

Events (`js/data/events/young.js`, `grown.js`, `careers.js`): everything with a `mini:` option, such as sports day, the oral exam, surgery, the dinner rush, landing in a crosswind and the laundry van.

## Adding one

```js
E('spider', [18, 90], { mini: mini('reaction', 1) }, 'A large spider', '...', [
  m2('Glass, card, window', 60, 'It worked.', { j: 4 }, 'It did not.', { j: -3 }),
  c1('Give it the bath', 'You shower at the gym now.', { j: 2 }),
]),
```

`m2` is `c2` for a mini-game choice. Its first outcome is the win. Leave at least one ordinary, free choice beside it. In `prompts.js`, set `mini` on the prompt (an object or `(s, c) => ({ type, level })`) and `{ mini: true }` on the choice.
