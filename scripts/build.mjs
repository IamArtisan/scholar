// Generates the browse pages (home, level, subject, paper), 404.html and sitemap.xml
// from public/assets/data/catalog.json. Chapter pages are hand-written and never touched.
// Usage: node scripts/build.mjs
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const PUB = join(ROOT, 'public');
const cat = JSON.parse(readFileSync(join(PUB, 'assets/data/catalog.json'), 'utf8'));
const SITE = cat.site.url.replace(/\/$/, '');
const FONTS = 'https://fonts.googleapis.com/css2?family=Baloo+Da+2:wght@500..800&family=Anek+Bangla:wght@400..700&display=swap';

const bn = s => String(s).replace(/[0-9]/g, d => '০১২৩৪৫৬৭৮৯'[d]);
const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
// A chapter is readable once it is published: hand-made ('ready'), auto-published by the content agent, or verified after review.
const PUBLISHED = new Set(['ready', 'auto-published', 'verified']);
const isReady = n => PUBLISHED.has(n.status) || (n.children || []).some(isReady);
const chapters = n => (n.kind === 'chapter' ? [n] : (n.children || []).flatMap(chapters));
const href = path => '/' + (path.length ? path.join('/') + '/' : '');

const ARROW = '<svg class="arr" viewBox="0 0 24 24" aria-hidden="true"><path d="M7 17 17 7M9 7h8v8"/></svg>';
const TONES = ['sky', 'mint', 'butter', 'rose', 'lilac'];

// Attach path, parent chain and colour tone to every node.
// Levels and subjects each take the next tone; papers and chapters inherit their subject's.
const nodes = [];
(function walk(list, path, chain) {
  list.forEach((n, i) => {
    n.path = [...path, n.slug];
    n.chain = chain;
    n.tone = n.kind === 'level' ? TONES[(i + 1) % TONES.length]
      : n.kind === 'subject' ? TONES[i % TONES.length]
      : chain.at(-1).tone;
    nodes.push(n);
    if (n.children) walk(n.children, n.path, [...chain, n]);
  });
})(cat.tree, [], []);

const fullTitle = n => (n.kind === 'paper' ? `${n.chain.at(-1).title} ${n.title}` : n.title);
const levelOf = n => (n.kind === 'level' ? n : n.chain[0]);

function searchBox(id, big) {
  return `<form class="search${big ? ' big' : ''}" role="search" data-search action="/" method="get">
  <label class="sr" for="q-${id}">অধ্যায় বা টপিক খোঁজো</label>
  <svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.6-3.6"/></svg>
  <input id="q-${id}" name="q" type="search" autocomplete="off" role="combobox" aria-expanded="false" aria-controls="r-${id}" aria-autocomplete="list" placeholder="${big ? 'অধ্যায় বা টপিকের নাম লেখো, যেমন ডট গুণন' : 'অধ্যায় বা টপিক খোঁজো'}">
  <ul class="results" id="r-${id}" role="listbox" hidden></ul>
</form>`;
}

function layout({ path, title, desc, body, home = false, noindex = false }) {
  const url = SITE + href(path);
  return `<!doctype html>
<html lang="bn">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>${esc(title)}</title>
<meta name="description" content="${esc(desc)}">
${noindex ? '<meta name="robots" content="noindex">' : `<link rel="canonical" href="${url}">`}
<link rel="icon" href="/assets/img/favicon.svg" type="image/svg+xml">
<meta property="og:site_name" content="${esc(cat.site.name)}">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(desc)}">
<meta property="og:type" content="website">
<meta property="og:url" content="${url}">
<script src="/assets/js/theme.js"></script>
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="${FONTS}">
<link rel="stylesheet" href="/assets/css/tokens.css">
<link rel="stylesheet" href="/assets/css/site.css">
<script src="/assets/js/site.js" defer></script>
</head>
<body>
<header class="site-head"><div class="wrap head-in">
  <a class="logo" href="/"><img src="/assets/img/favicon.svg" alt="" width="34" height="34"><span>Scholar</span></a>
  ${home ? '' : searchBox('top', false)}
  <button class="theme-btn" id="themeBtn" type="button">◐ সিস্টেম</button>
</div></header>
<main class="wrap">
${body}
</main>
<footer class="site-foot"><div class="wrap">
  <span>${esc(cat.site.name)}, অধ্যায়ভিত্তিক পাঠ সহায়িকা</span>
  <span>${cat.tree.filter(isReady).map(l => `<a href="${href(l.path)}">${esc(l.title)}</a>`).join(' ')}</span>
</div></footer>
</body>
</html>
`;
}

function crumbs(n) {
  const items = [`<li><a href="/">হোম</a></li>`]
    .concat(n.chain.map(p => `<li><a href="${href(p.path)}">${esc(fullTitle(p))}</a></li>`))
    .concat(`<li aria-current="page">${esc(fullTitle(n))}</li>`);
  return `<nav aria-label="অবস্থান"><ol class="crumbs">${items.join('')}</ol></nav>`;
}

function countMeta(n) {
  const all = chapters(n), ready = all.filter(isReady).length;
  if (!ready) return `<span class="pill">শীঘ্রই আসছে</span>`;
  return `<span>${bn(all.length)}টি অধ্যায়ের ${bn(ready)}টি পড়া যাবে</span>${ARROW}`;
}

function card(n, extra = '') {
  const ready = isReady(n);
  const t = esc(n.title);
  return `<article class="card ${ready ? `ready tone-${n.tone}` : 'soon'}">
  <span class="en">${esc(n.en)}</span>
  <h3>${ready ? `<a href="${href(n.path)}">${t}</a>` : t}</h3>
  ${n.desc ? `<p>${esc(n.desc)}</p>` : ''}
  ${extra}
  <div class="meta">${countMeta(n)}</div>
</article>`;
}

// ctx: extra line of context (level, subject, paper) for lists where the chapter number alone is ambiguous.
function chapterItem(c, ctx = '') {
  const ready = isReady(c), h = href(c.path);
  const sub = `<span class="ctx">${esc(ctx ? `${ctx}, অধ্যায় ${bn(c.n)}` : c.en)}</span>`;
  if (!ready) {
    return `<li class="ch soon"><span class="cn">${bn(c.n)}</span><div><span class="ct">${esc(c.title)}</span>${sub}</div><span class="pill">শীঘ্রই</span></li>`;
  }
  const chips = (c.topics || []).slice(1, 9).map(t => `<a href="${h}#${t.a}">${esc(t.t)}</a>`).join('');
  return `<li class="ch ready tone-${c.tone}"><span class="cn">${bn(c.n)}</span><div>
    <a class="ct" href="${h}">${esc(c.title)}</a>${sub}
    ${c.summary ? `<p>${esc(c.summary)}</p>` : ''}
    ${chips ? `<div class="chips">${chips}</div>` : ''}
    <div class="progress" data-progress="${c.path.join('/')}" hidden></div>
  </div><a class="go" href="${h}" aria-label="${esc(c.title)} পড়ো">পড়ো ${ARROW}</a></li>`;
}

const context = c => `${levelOf(c).title} ${fullTitle(c.chain.at(-1))}`;

const pages = [];
function out(path, html) {
  const dir = join(PUB, ...path);
  mkdirSync(dir, { recursive: true });
  writeFileSync(join(dir, 'index.html'), html);
  pages.push(path);
}

/* ---------- home ---------- */
const readyChapters = nodes.filter(n => n.kind === 'chapter' && isReady(n));
const sample = readyChapters[0];
const quick = sample ? (sample.topics || []).filter(t => ['products', 'river', 'operators'].includes(t.a))
  .map(t => `<a href="${href(sample.path)}#${t.a}">${esc(t.t)}</a>`).join('') : '';
// The hero tile opens the first ready chapter; site.js swaps in "where you left off" for returning readers.
const feature = sample ? `<a class="feature" id="continue" href="${href(sample.path)}">
  <svg class="art" viewBox="130 28 242 207" preserveAspectRatio="xMaxYMid meet" aria-hidden="true" fill="none" stroke-linecap="round" stroke-linejoin="round">
    <path d="M150 215 L352 175" stroke="#fff" stroke-opacity=".55" stroke-width="7"/><path d="M329 164 L352 175 L333 192" stroke="#fff" stroke-opacity=".55" stroke-width="7"/>
    <path d="M352 175 L300 48" stroke="#fff" stroke-opacity=".55" stroke-width="7"/><path d="M293 73 L300 48 L321 62" stroke="#fff" stroke-opacity=".55" stroke-width="7"/>
    <path d="M150 215 L300 48" stroke="#ffd84d" stroke-width="10"/><path d="M266 55 L300 48 L297 83" stroke="#ffd84d" stroke-width="10"/>
    <circle cx="150" cy="215" r="13" fill="#ffd84d"/>
  </svg>
  <span class="f-label">এখান থেকে শুরু করো</span>
  <span class="f-title">${esc(sample.title)}</span>
  <span class="f-sub">${esc(context(sample))}, অধ্যায় ${bn(sample.n)}</span>
  <span class="progress" hidden></span>
  <span class="f-go"><span class="f-cta">পড়া শুরু করো</span>${ARROW}</span>
</a>` : '';
out([], layout({
  path: [], home: true,
  title: `${cat.site.name} · অধ্যায়ভিত্তিক পাঠ সহায়িকা`,
  desc: cat.site.tagline,
  body: `<section class="hero">
  <div>
    <h1>${esc(cat.site.headline || cat.site.name)}</h1>
    <p class="tag">${esc(cat.site.tagline)}</p>
    ${searchBox('hero', true)}
    ${quick ? `<p class="quick"><span>অনেকে খোঁজে</span>${quick}</p>` : ''}
  </div>
  ${feature}
</section>
<section class="block"><h2>তুমি কোন ক্লাসে পড়ো?</h2>
<div class="grid">${cat.tree.map(l => card(l)).join('')}</div></section>
${readyChapters.length ? `<section class="block"><h2>এখন পড়া যাবে</h2><ol class="chapters">${readyChapters.map(c => chapterItem(c, context(c))).join('')}</ol></section>` : ''}`
}));

/* ---------- level / subject / paper ---------- */
for (const n of nodes) {
  if (n.kind === 'chapter' || !isReady(n)) continue;
  const level = levelOf(n);
  let body = `<header class="page-h tone-${n.tone}">${crumbs(n)}<h1>${esc(fullTitle(n))}</h1><span class="en">${esc(level === n ? n.en : `${level.en} ${n.en}`)}</span>${n.desc ? `<p>${esc(n.desc)}</p>` : ''}</header>`;
  if (n.kind === 'level') {
    body += `<section><div class="grid">${(n.children || []).map(s => card(s,
      s.children && s.children[0].kind === 'paper' ? `<ul class="sub">${s.children.map(p => `<li><span>${esc(p.title)}</span><span class="pill${isReady(p) ? ' ok' : ''}">${isReady(p) ? 'পড়া যাবে' : 'শীঘ্রই'}</span></li>`).join('')}</ul>` : '')).join('')}</div></section>`;
  } else if (n.kind === 'subject' && (n.children || [])[0]?.kind === 'chapter') {
    body += `<section><ol class="chapters">${n.children.map(c => chapterItem(c)).join('')}</ol></section>`;
  } else if (n.kind === 'subject') {
    body += `<section><div class="grid">${(n.children || []).map(p => card(p)).join('')}</div></section>`;
  } else if (n.kind === 'paper') {
    body += `<section><ol class="chapters">${n.children.map(c => chapterItem(c)).join('')}</ol></section>`;
  }
  const t = [fullTitle(n), ...n.chain.slice().reverse().filter(p => p.kind === 'level').map(p => p.en)].join(' · ');
  out(n.path, layout({
    path: n.path,
    title: `${t} | ${cat.site.name}`,
    desc: `${fullTitle(n)}${n.desc ? ` (${n.desc})` : ''}: অধ্যায়ভিত্তিক নোট, সূত্র, সমাধানসহ অঙ্ক ও অনুশীলন।`,
    body
  }));
}

/* ---------- 404 ---------- */
writeFileSync(join(PUB, '404.html'), layout({
  path: [], home: true, noindex: true,
  title: `পাতাটি পাওয়া যায়নি | ${cat.site.name}`,
  desc: 'এই ঠিকানায় কোনো পাতা নেই।',
  body: `<section class="notfound"><div class="code" aria-hidden="true">৪০৪</div><h1>পাতাটি পাওয়া যায়নি</h1>
<p>ঠিকানাটা হয়তো বদলেছে, বা অধ্যায়টি এখনো যোগ হয়নি। নিচে খুঁজে দেখো, অথবা <a href="/">হোমে ফিরে যাও</a>।</p>
${searchBox('nf', true)}</section>`
}));

/* ---------- sitemap + robots ---------- */
const today = new Date().toISOString().slice(0, 10);
const urls = [...pages.map(p => href(p)), ...readyChapters.map(c => href(c.path))];
for (const c of readyChapters) {
  const file = join(PUB, ...c.path, 'index.html');
  if (!existsSync(file)) { console.warn(`! catalog marks ${c.path.join('/')} ready, but public/${c.path.join('/')}/index.html is missing`); continue; }
  // In HTML, "<" followed by a letter starts a tag, so maths like \(t_2<t_1\) silently swallows the text after it.
  const html = readFileSync(file, 'utf8').replace(/<script[\s\S]*?<\/script>/g, s => s.replace(/[^\n]/g, ''));
  for (const m of html.matchAll(/\\\(([\s\S]*?)\\\)|\\\[([\s\S]*?)\\\]/g)) {
    if (/<[A-Za-z!\/?]/.test(m[0])) {
      const line = html.slice(0, m.index).split('\n').length;
      console.warn(`! ${c.path.join('/')}/index.html:${line}: write "<" as "&lt;" inside maths: ${m[0].slice(0, 60)}`);
    }
  }
}
writeFileSync(join(PUB, 'sitemap.xml'), `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls.map(u => `  <url><loc>${SITE}${u}</loc><lastmod>${today}</lastmod></url>`).join('\n')}
</urlset>
`);
writeFileSync(join(PUB, 'robots.txt'), `User-agent: *\nAllow: /\n\nSitemap: ${SITE}/sitemap.xml\n`);

console.log(`built ${pages.length} browse pages, 404.html, sitemap.xml (${urls.length} urls)`);
