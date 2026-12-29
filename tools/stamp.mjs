// Run before publishing: node tools/stamp.mjs
// Gives every script and the stylesheet the same ?v= so a refresh never mixes old and new cached files.
import { createHash } from 'node:crypto';
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
const root = new URL('../', import.meta.url), read = (f) => readFileSync(new URL(f, root), 'utf8');
const files = readdirSync(new URL('js/', root), { recursive: true }).map((f) => 'js/' + String(f).replaceAll('\\', '/')).filter((f) => f.endsWith('.js')).sort();
const v = createHash('sha256').update([...files, 'css/style.css'].map(read).join('\0')).digest('hex').slice(0, 10);
const map = JSON.stringify({ imports: Object.fromEntries(files.filter((f) => f !== 'js/main.js').map((f) => ['./' + f, `./${f}?v=${v}`])) });
const sum = createHash('sha256').update(map).digest('base64');
let html = read('index.html');
html = html.replace(/script-src 'self'[^;]*;/, `script-src 'self' 'sha256-${sum}';`)
  .replace(/css\/style\.css[^"]*/, `css/style.css?v=${v}`).replace(/js\/main\.js[^"]*/, `js/main.js?v=${v}`)
  .replace(/<script type="importmap">.*?<\/script>/s, () => `<script type="importmap">${map}</script>`);
writeFileSync(new URL('index.html', root), html); console.log('Version', v);
