// Scaffolds a chapter page from templates/chapter.html, filled in from its catalog entry, plus a formula
// library and a test file for it. It never overwrites a file that already exists.
// Usage: node scripts/new-chapter.mjs <route> <LibName>
//   e.g. node scripts/new-chapter.mjs /hsc/physics/1st-paper/waves/ Waves
//   -> public/hsc/physics/1st-paper/waves/index.html, public/assets/js/lib/waves.js, tests/waves.test.mjs
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const [route, lib] = process.argv.slice(2);
if (!route || !lib || !/^[A-Z][A-Za-z0-9]*$/.test(lib)) {
  console.error('usage: node scripts/new-chapter.mjs <route> <LibName>   (LibName in PascalCase, e.g. Waves)');
  process.exit(1);
}
const path = route.split('/').filter(Boolean);
const cat = JSON.parse(readFileSync(join(ROOT, 'public/assets/data/catalog.json'), 'utf8'));
const chain = [];
let list = cat.tree, node = null;
for (const slug of path) {
  node = (list || []).find(n => n.slug === slug);
  if (!node) { console.error(`no catalog entry for ${slug} in ${route}`); process.exit(1); }
  chain.push(node); list = node.children;
}
if (node.kind !== 'chapter') { console.error(`${route} is a ${node.kind}, not a chapter`); process.exit(1); }

const bn = s => String(s).replace(/[0-9]/g, d => '০১২৩৪৫৬৭৮৯'[d]);
const parents = chain.slice(0, -1);
const label = n => (n.kind === 'paper' ? `${chain[chain.indexOf(n) - 1].title} ${n.title}` : n.title);
const ctx = parents.map(label).join(' ').replace(/(\S+) (\S+) \2/, '$1 $2');
const sub = `${parents[0].title} ${parents.slice(1).map(label).at(-1)}, অধ্যায় ${bn(node.n)}`;
const up = '/' + path.slice(0, -1).join('/') + '/';
const crumbs = `<nav class="crumbs" aria-label="অবস্থান"><a class="home" href="/"><img src="/assets/img/favicon.svg" alt="" width="28" height="28">Scholar</a>` +
  parents.map((p, i) => `<span class="sep">/</span><a href="/${path.slice(0, i + 1).join('/')}/">${label(p)}</a>`).join('') +
  `<span class="sep">/</span><b aria-current="page">${bn(node.n)}. ${node.title}</b></nav>`;
const file = lib.replace(/([a-z0-9])([A-Z])/g, '$1-$2').toLowerCase();

let html = readFileSync(join(ROOT, 'templates/chapter.html'), 'utf8')
  .replace(/<!--\n  Starting point[\s\S]*?-->\n/, '')
  .replace(/<nav class="crumbs"[\s\S]*?<\/nav>/, crumbs)
  .replaceAll('{{level/subject/paper/slug}}', path.join('/'))
  .replaceAll('{{level/subject/paper}}', path.slice(0, -1).join('/'))
  .replaceAll('{{chapter title}}', node.title)
  .replaceAll('{{English title}}', node.en)
  .replaceAll('{{level subject paper, অধ্যায় N}}', sub)
  .replaceAll('{{level subject paper}}', parents.map(label).slice(-1)[0] === parents[0].title ? parents[0].title : `${parents[0].title} ${parents.slice(1).map(label).at(-1)}`)
  .replaceAll('অধ্যায় {{N}}', `অধ্যায় ${bn(node.n)}`)
  .replaceAll('{{paper}}ের সব অধ্যায়', `সব অধ্যায়: ${parents.slice(1).map(label).at(-1) || parents[0].title}`)
  .replace(`href="/${path.slice(0, -1).join('/')}/">←`, `href="${up}">←`)
  .replace('{{chapter title}} · {{subject}} {{paper}} · {{LEVEL}}', `${node.title} · ${ctx} · ${chain[0].en}`)
  .replace(/<title>[^<]*<\/title>/, `<title>${node.title} · ${ctx} · ${chain[0].en} | Scholar</title>`)
  .replace(/<meta property="og:title" content="[^"]*">/, `<meta property="og:title" content="${node.title} · ${ctx} · ${chain[0].en}">`)
  .replace('<script src="/assets/js/chapter.js"></script>', `<script src="/assets/js/lib/${file}.js"></script>\n<script src="/assets/js/chapter.js"></script>`);

const outs = [
  [join(ROOT, 'public', ...path, 'index.html'), html],
  [join(ROOT, 'public/assets/js/lib', file + '.js'), `// Formulas used by the ${node.en} page's labs and examples, checked by tests/${file}.test.mjs.
// Pure functions in SI units. Works in the browser (window.${lib}) and in Node.
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.${lib} = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  return {};
});
`],
  [join(ROOT, 'tests', file + '.test.mjs'), `// Unit tests for public/assets/js/lib/${file}.js: every formula, the printed worked-example answers,
// and sweeps over each lab's slider ranges for NaN / Infinity.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadBrowserScript } from './load.mjs';

const L = loadBrowserScript('public/assets/js/lib/${file}.js').${lib};

test('library loads', () => { assert.equal(typeof L, 'object'); });
`]
];
for (const [f, s] of outs) {
  if (existsSync(f)) { console.log(`kept   ${f.slice(ROOT.length + 1)} (already exists)`); continue; }
  mkdirSync(dirname(f), { recursive: true });
  writeFileSync(f, s);
  console.log(`wrote  ${f.slice(ROOT.length + 1)}`);
}
