// Static hosting, no build step. Update cache keys only for changed sources.
import { createHash } from 'node:crypto';
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';

function version(path) {
  const hash = createHash('sha256').update(readFileSync(path)).digest('hex');
  return path + '?v=' + hash.slice(0, 12);
}

const sources = readdirSync('src', { recursive: true })
  .map(file => 'src/' + file.replaceAll('\\', '/')).sort();
const entry = 'src/game.js';
const imports = {};
for (const path of sources) {
  if (path.endsWith('.js') && path !== entry) imports['./' + path] = './' + version(path);
}

const filename = 'index.html';
const original = readFileSync(filename, 'utf8');
const map = JSON.stringify({ imports }, null, 2).replaceAll('\n', '\n      ');
const pattern = /(<script type="importmap">)[\s\S]*?(<\/script>)/;
if (!pattern.test(original)) throw new Error('Missing import map');
const linked = new Set();
const updated = original
  .replace(pattern, '$1\n      ' + map + '\n    $2')
  .replace(/(href|src)="(src\/[^"?]+)(?:\?[^"]*)?"/g, (_, attr, path) => {
    linked.add(path);
    return attr + '="' + version(path) + '"';
  });

for (const path of [entry, ...sources.filter(path => path.endsWith('.css'))]) {
  if (!linked.has(path)) throw new Error('Missing HTML link: ' + path);
}
if (original !== updated) {
  if (process.argv.includes('--check')) throw new Error('Run node tools/versions.mjs before publishing');
  writeFileSync(filename, updated);
}
console.log('Verified module map, styles and preload URLs');
