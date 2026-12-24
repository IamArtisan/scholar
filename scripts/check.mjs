// Pre-publish gate: validates the catalog and every deployed page. Exits 1 if anything is wrong.
//   - catalog.json schema: kinds, slugs, statuses, required fields for published chapters
//   - each published chapter: page exists, topic anchors exist, section count matches, <body data-chapter> matches
//   - every internal link and #anchor in public/**/*.html points at something that exists
//   - no raw "<" + letter inside \( \) or \[ \] maths (the browser would read it as a tag)
//   - no {{placeholder}} left over from templates/chapter.html
//   - Bengali inside maths is wrapped in \text{}, where chapter.js can shape it
// Usage: node scripts/check.mjs   (run `npm run build` first so browse pages are fresh)
import { readFileSync, readdirSync, existsSync, statSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const PUB = join(ROOT, 'public');
const errors = [];
const err = (where, msg) => errors.push(`${where}: ${msg}`);

/* ---------- catalog schema ---------- */
const STATUSES = new Set(['soon', 'ready', 'auto-published', 'verified']);
const PUBLISHED = new Set(['ready', 'auto-published', 'verified']);
// A subject holds papers (HSC physics) or chapters directly (SSC physics, explore topics).
const KIND_CHILD = { level: ['subject'], subject: ['paper', 'chapter'], paper: ['chapter'] };
const DATE = /^\d{4}-\d{2}-\d{2}$/;
const SLUG = /^[a-z0-9]+(-[a-z0-9]+)*$/;
let cat;
try { cat = JSON.parse(readFileSync(join(PUB, 'assets/data/catalog.json'), 'utf8')); }
catch (e) { console.error('catalog.json does not parse: ' + e.message); process.exit(1); }

if (!cat.site || typeof cat.site.url !== 'string' || typeof cat.site.name !== 'string') err('catalog.site', 'needs name and url');
if (!Array.isArray(cat.tree)) err('catalog.tree', 'must be an array');
const published = [];
(function walk(list, path, kind) {
  const seen = new Set();
  const kinds = new Set((list || []).map(n => n.kind));
  if (kinds.size > 1) err('catalog ' + (path.join('/') || 'tree'), `children mix kinds: ${[...kinds].join(', ')}`);
  (list || []).forEach((n, i) => {
    const where = 'catalog ' + [...path, n.slug || `#${i}`].join('/');
    if (!kind.includes(n.kind)) err(where, `kind is "${n.kind}", expected ${kind.join(' or ')}`);
    if (typeof n.slug !== 'string' || !SLUG.test(n.slug)) err(where, 'slug must be lowercase-with-dashes');
    if (seen.has(n.slug)) err(where, 'duplicate slug'); seen.add(n.slug);
    for (const f of ['title', 'en']) if (typeof n[f] !== 'string' || !n[f].trim()) err(where, `missing ${f}`);
    if (n.status !== undefined && !STATUSES.has(n.status)) err(where, `unknown status "${n.status}"`);
    if (n.kind === 'chapter') {
      if (!Number.isInteger(n.n) || n.n < 1) err(where, 'chapter needs a whole number n');
      if (n.children) err(where, 'a chapter has no children');
      if (!n.status) err(where, 'chapter needs a status');
      if (PUBLISHED.has(n.status)) {
        if (typeof n.summary !== 'string' || !n.summary.trim()) err(where, 'published chapter needs a summary');
        if (!Number.isInteger(n.sections) || n.sections < 1) err(where, 'published chapter needs sections (a count)');
        if (!Array.isArray(n.topics) || !n.topics.length) err(where, 'published chapter needs topics');
        else n.topics.forEach((t, j) => {
          if (typeof t.t !== 'string' || !t.t.trim() || typeof t.a !== 'string' || !t.a.trim()) err(where, `topic ${j} needs t and a`);
          if (t.k !== undefined && typeof t.k !== 'string') err(where, `topic ${j}: k must be a string`);
        });
      }
      if (n.status === 'auto-published') {
        if (typeof n.publishedAt !== 'string' || !DATE.test(n.publishedAt) || isNaN(Date.parse(n.publishedAt))) err(where, 'auto-published chapter needs publishedAt YYYY-MM-DD');
      }
      if (PUBLISHED.has(n.status)) published.push({ n, path: [...path, n.slug], where });
    } else if (n.children) {
      walk(n.children, [...path, n.slug], KIND_CHILD[n.kind]);
    } else if (n.status !== 'soon') {
      err(where, 'a level, subject or paper with no children must be "soon"');
    }
  });
})(cat.tree, [], ['level']);

/* ---------- pages ---------- */
function htmlFiles(dir) {
  return readdirSync(dir).flatMap(f => {
    const p = join(dir, f);
    return statSync(p).isDirectory() ? htmlFiles(p) : f.endsWith('.html') ? [p] : [];
  });
}
const files = htmlFiles(PUB);
const pageCache = new Map();
const page = file => {
  if (!pageCache.has(file)) {
    const html = readFileSync(file, 'utf8');
    const ids = new Set([...html.matchAll(/\sid="([^"]+)"/g)].map(m => m[1]));
    pageCache.set(file, { html, ids });
  }
  return pageCache.get(file);
};
const lineOf = (s, i) => s.slice(0, i).split('\n').length;

for (const { n, path, where } of published) {
  const file = join(PUB, ...path, 'index.html');
  if (!existsSync(file)) { err(where, `page public/${path.join('/')}/index.html is missing`); continue; }
  const { html, ids } = page(file);
  for (const t of n.topics || []) if (!ids.has(t.a)) err(where, `topic "${t.t}" points at #${t.a}, which the page lacks`);
  const secs = (html.match(/<section class="chap"/g) || []).length;
  if (secs !== n.sections) err(where, `catalog says ${n.sections} sections, page has ${secs}`);
  const dc = (html.match(/<body[^>]*\sdata-chapter="([^"]+)"/) || [])[1];
  if (dc && dc !== path.join('/')) err(where, `<body data-chapter="${dc}"> should be "${path.join('/')}"`);
}

/* ---------- links, anchors, maths ---------- */
const target = urlPath => {
  const clean = decodeURI(urlPath);
  const p = join(PUB, clean);
  if (clean.endsWith('/')) return join(p, 'index.html');
  if (existsSync(p) && statSync(p).isDirectory()) return join(p, 'index.html');
  return p;
};
for (const file of files) {
  const rel = relative(PUB, file);
  const { html, ids } = page(file);
  // Maths is blanked first, since TeX may nest braces; scripts are included, as the template has placeholders there too.
  const noMaths = html.replace(/\\\([\s\S]*?\\\)|\\\[[\s\S]*?\\\]/g, m => m.replace(/[^\n]/g, ''));
  for (const m of noMaths.matchAll(/\{\{[^\n]{0,40}/g)) err(`${rel}:${lineOf(noMaths, m.index)}`, `unfilled template placeholder: ${m[0]}`);
  const noScript = html.replace(/<script[\s\S]*?<\/script>/g, s => s.replace(/[^\n]/g, ''));
  for (const m of noScript.matchAll(/\s(?:href|src)="([^"]*)"/g)) {
    const url = m[1];
    if (!url || /^(https?:|mailto:|tel:|data:|javascript:)/.test(url)) continue;
    const at = `${rel}:${lineOf(noScript, m.index)}`;
    const [p, hash] = url.split('#');
    if (!p) { if (hash && !ids.has(hash)) err(at, `#${hash} has no matching id on this page`); continue; }
    if (!p.startsWith('/')) { err(at, `use a root-relative link, not "${url}"`); continue; }
    const f = target(p);
    if (!existsSync(f)) { err(at, `link ${url} points at a missing file`); continue; }
    if (hash && f.endsWith('.html') && !page(f).ids.has(hash)) err(at, `link ${url}: #${hash} is not on that page`);
  }
  for (const m of noScript.matchAll(/\\\(([\s\S]*?)\\\)|\\\[([\s\S]*?)\\\]/g)) {
    if (/<[A-Za-z!\/?]/.test(m[0])) err(`${rel}:${lineOf(noScript, m.index)}`, `write "<" as "&lt;" inside maths: ${m[0].slice(0, 60)}`);
    // Outside \text{} MathJax makes every Bengali letter its own symbol, which splits conjuncts and vowel signs.
    if (/[\u0980-\u09ff]/.test(m[0].replace(/\\text(?:bf|it|rm)?\{[^{}]*\}/g, ''))) err(`${rel}:${lineOf(noScript, m.index)}`, `put Bengali inside \\text{} in maths: ${m[0].slice(0, 60)}`);
  }
}

if (errors.length) {
  console.error(errors.map(e => '✗ ' + e).join('\n'));
  console.error(`\n${errors.length} problem(s) found.`);
  process.exit(1);
}
console.log(`check passed: catalog, ${published.length} published chapter(s), ${files.length} page(s)`);
