# Game of Lyfe

An original life-simulation game for the browser. You are born, you make choices one year at a time, and every year leaves a ring in your tree.

**Play: https://joshuam0y.github.io/gameoflyfe/**

Plain HTML, CSS and JavaScript modules. No build step, no server, no dependencies, no trackers and no outside requests.

## Play locally

Modules do not load from `file://`, so serve the folder:

    python3 -m http.server 8092 --bind 127.0.0.1

Then open http://127.0.0.1:8092/. Every path is relative, so it also works from a subfolder such as `/gameoflyfe/` on GitHub Pages.

Keys: `N` to age a year, `1` to `5` for the sections, `Escape` to close a panel.

## Publishing

GitHub Pages serves `main`. Run `node tools/stamp.mjs` after changing any script or the stylesheet: it puts one version number on every file in `index.html`, so a refresh never mixes old and new cached files.

## Tests

    npm test              # unit tests, plus a bot that plays 1,500 lives (a few minutes)
    LIVES=100 npm test    # quicker
    STATS=1 npm test      # also prints causes of death

The bot presses random available buttons with several personas and checks every invariant after each step. It needs Node 20 or newer.

## Layout

| Path | What it holds |
| --- | --- |
| `js/engine/` | Rules, with no access to the page. All randomness comes from a seed kept in the life |
| `js/data/` | Countries, jobs, conditions, assets and events |
| `js/ui/`, `js/main.js` | Screens and input. `portrait.js` draws the people |
| `tools/stamp.mjs` | Versions the files before publishing |
| `test/` | Unit tests, bot and fuzz test |
| `docs/FEATURES.md` | Research sources, what is in and what is left out |

To add an event, add an `E(...)` or `A(...)` entry in `js/data/events/`. `dsl.js` explains the fields.

## Saves

Lives are stored in this browser's localStorage under `gameoflyfe:`, in five slots. Settings can export and import a file. Imported files are rebuilt field by field, and text from them is never used as markup.

The game's name appears in `js/ui/screens.js` (`TITLE`), `index.html`, `js/main.js` (export file name) and `js/engine/save.js` (`APP`).
