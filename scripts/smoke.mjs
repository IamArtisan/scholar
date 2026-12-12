// Pre-publish gate: opens every page in headless Chromium, at phone and desktop widths, and fails on
//   - any uncaught error or console error
//   - a page wider than the screen (horizontal scrolling on a phone)
//   - on chapter pages: an empty contents list, an empty widget stage, or an empty MCQ list
// External requests (fonts, MathJax CDN) are blocked so the result doesn't depend on the network.
// Usage: node scripts/smoke.mjs   (needs Playwright with Chromium)
import { createServer } from 'node:http';
import { readFileSync, existsSync, statSync, readdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join, extname, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const PUB = join(ROOT, 'public');
const require = createRequire(import.meta.url);
let chromium;
try { ({ chromium } = require('playwright')); }
catch (e) { console.error('smoke: Playwright is not installed (npm i --no-save playwright && npx playwright install chromium)'); process.exit(1); }

const TYPES = { '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript', '.json': 'application/json', '.svg': 'image/svg+xml', '.txt': 'text/plain', '.xml': 'application/xml' };
const server = createServer((req, res) => {
  let p = join(PUB, decodeURIComponent(new URL(req.url, 'http://x').pathname));
  if (existsSync(p) && statSync(p).isDirectory()) p = join(p, 'index.html');
  if (!p.startsWith(PUB) || !existsSync(p)) { res.writeHead(404); res.end('not found'); return; }
  res.writeHead(200, { 'content-type': TYPES[extname(p)] || 'application/octet-stream' });
  res.end(readFileSync(p));
});
await new Promise(r => server.listen(0, '127.0.0.1', r));
const base = `http://127.0.0.1:${server.address().port}`;

const pages = (function walk(dir) {
  return readdirSync(dir).flatMap(f => {
    const p = join(dir, f);
    if (statSync(p).isDirectory()) return walk(p);
    return f === 'index.html' ? ['/' + relative(PUB, dir).split('\\').join('/') + (dir === PUB ? '' : '/')] : [];
  });
})(PUB).map(u => u.replace('//', '/'))
  // SMOKE_ONLY=/hsc/physics/1st-paper/waves/,/explore/ checks only pages under those prefixes (used while building one module).
  .filter(u => !process.env.SMOKE_ONLY || process.env.SMOKE_ONLY.split(',').some(pre => u.startsWith(pre.trim())));

const browser = await chromium.launch();
const failures = [];
for (const width of [390, 1280]) {
  const ctx = await browser.newContext({ viewport: { width, height: 860 } });
  await ctx.route(url => !url.href.startsWith(base), r => r.abort());
  for (const url of pages) {
    const pg = await ctx.newPage();
    const errs = [];
    pg.on('pageerror', e => errs.push('uncaught: ' + e.message));
    pg.on('console', m => { if (m.type() === 'error' && !/net::ERR_FAILED|Failed to load resource/.test(m.text())) errs.push('console: ' + m.text()); });
    await pg.goto(base + url, { waitUntil: 'load' });
    await pg.waitForTimeout(300);
    const r = await pg.evaluate(() => {
      const out = [];
      if (document.documentElement.scrollWidth > window.innerWidth + 1) out.push(`page is ${document.documentElement.scrollWidth}px wide on a ${window.innerWidth}px screen`);
      if (document.body.dataset.chapter) {
        const toc = document.querySelector('#toc, #tocM');
        if (toc && !toc.children.length) out.push('contents list is empty');
        document.querySelectorAll('.stage svg').forEach(s => { if (!s.childElementCount) out.push(`widget #${s.id || '?'} drew nothing`); });
        const mcq = document.querySelector('#mcqList');
        if (mcq && !mcq.children.length) out.push('MCQ list is empty');
      }
      return out;
    });
    for (const e of [...errs, ...r]) failures.push(`${url} @${width}px: ${e}`);
    await pg.close();
  }
  await ctx.close();
}
await browser.close();
server.close();

if (failures.length) {
  console.error(failures.map(f => '✗ ' + f).join('\n'));
  console.error(`\n${failures.length} problem(s) found.`);
  process.exit(1);
}
console.log(`smoke passed: ${pages.length} page(s) at 390px and 1280px`);
