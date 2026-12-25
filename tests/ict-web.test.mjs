// Unit tests for public/assets/js/lib/ict-web.js: every function (normal, boundary, invalid),
// full sweeps over every lab's reachable states, every printed worked-example and CQ calculation,
// and page safety invariants for public/hsc/ict/web-design-and-html/index.html.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { loadBrowserScript, ROOT } from './load.mjs';

const W = loadBrowserScript('public/assets/js/lib/ict-web.js').IctWeb;
const PAGE = readFileSync(join(ROOT, 'public/hsc/ict/web-design-and-html/index.html'), 'utf8');
const printed = (...parts) => parts.forEach(s => assert.ok(PAGE.includes(s), `page should print: ${s}`));

test('escapeHtml escapes all five HTML characters and rejects invalid types', () => {
  assert.equal(W.escapeHtml('<a href="x&y">\'hi\'</a>'), '&lt;a href=&quot;x&amp;y&quot;&gt;&#39;hi&#39;&lt;/a&gt;');
  assert.equal(W.escapeHtml(''), '');
  assert.equal(W.escapeHtml(443), '443');
  for (const bad of [null, undefined, {}, [], true]) assert.equal(W.escapeHtml(bad), null);
});

test('hero hook presets cover valid items and reject unknown preset ids', () => {
  for (const id of ['notice', 'routine', 'card']) {
    const pre = W.getHookPreset(id);
    assert.ok(pre && pre.items.length >= 2);
    for (const it of pre.items) {
      assert.ok(it.id && it.tag && it.code && it.roleBn && it.explainBn);
      assert.equal(typeof it.isVoid, 'boolean');
    }
  }
  assert.equal(W.getHookPreset('missing'), null);
  assert.equal(W.getHookPreset(null), null);
});

test('parseUrl handles all sample URLs, default/explicit ports, long URLs and invalid inputs', () => {
  assert.equal(W.URL_SAMPLES.length, 5);
  for (const s of W.URL_SAMPLES) {
    assert.ok(s.url.includes('example.com'), `sample must use example.com: ${s.url}`);
    const p = W.parseUrl(s.url);
    assert.ok(p, `failed to parse sample ${s.url}`);
    assert.ok(p.parts.length >= 3);
    assert.ok(p.port >= 1 && p.port <= 65535);
    assert.equal(p.defaultPort, p.isSecure ? 443 : 80);
  }

  // Worked example 1 & CQ 1 URL
  const ex1 = W.parseUrl('https://result.example.com/hsc/2026/marksheet.html');
  assert.equal(ex1.protocol, 'https');
  assert.equal(ex1.isSecure, true);
  assert.equal(ex1.defaultPort, 443);
  assert.equal(ex1.explicitPort, null);
  assert.equal(ex1.port, 443);
  assert.equal(ex1.domain, 'result.example.com');
  assert.equal(ex1.tld, '.com');
  assert.equal(ex1.dirPath, '/hsc/2026/');
  assert.equal(ex1.file, 'marksheet.html');
  assert.equal(ex1.extension, 'html');
  printed('https://result.example.com/hsc/2026/marksheet.html', '443', '/hsc/2026/', 'marksheet.html');

  // Explicit port, query, fragment
  const qp = W.parseUrl('https://portal.example.com:8443/student/profile.html?roll=1042#marks');
  assert.equal(qp.explicitPort, 8443);
  assert.equal(qp.port, 8443);
  assert.equal(qp.query, 'roll=1042');
  assert.equal(qp.fragment, 'marks');
  assert.deepEqual(qp.parts.map(x => x.key), ['protocol', 'domain', 'port', 'path', 'file', 'query', 'fragment']);

  // Root homepage URL (no file)
  const root = W.parseUrl('https://www.example.com/');
  assert.equal(root.dirPath, '/');
  assert.equal(root.file, '');

  // Longest 120-char URL accepted by input maxlength="120"
  const longUrl = 'https://sub.example.com/' + 'a'.repeat(85) + '/p.html';
  assert.ok(longUrl.length <= 120);
  const lp = W.parseUrl(longUrl);
  assert.ok(lp && lp.file === 'p.html');

  // Invalid inputs -> null
  for (const bad of [
    '', '   ', null, 123,
    'example.com', 'ftp://example.com/a', 'javascript:alert(1)',
    'https://', 'https://localhost', 'https://bad..example.com/',
    'https://.example.com/', 'https://example.com./',
    'https://user@example.com/', 'https://example.com:0/',
    'https://example.com:65536/', 'https://example.com:abc/',
    'https://example.com/has space.html'
  ]) {
    assert.equal(W.parseUrl(bad), null, `expected null for ${String(bad)}`);
  }
});

test('buildTag full sweep across all tags, attributes, void tags and broken image edge case', () => {
  let count = 0;
  for (const [tag, spec] of Object.entries(W.ALLOWED_TAGS)) {
    const texts = W.ALLOWED_TEXTS[tag];
    for (let ti = 0; ti < texts.length; ti++) {
      if (tag === 'a') {
        for (const hrefKey of Object.keys(W.ALLOWED_HREFS)) {
          for (const target of ['_self', '_blank']) {
            const r = W.buildTag({ tag, textIdx: ti, hrefKey, target });
            assert.ok(r);
            assert.equal(r.isVoid, false);
            assert.ok(r.rawCode.includes('href="https://example.com/'));
            assert.equal(r.rawCode.includes('target="_blank"'), target === '_blank');
            assert.ok(!r.srcdoc.includes('<script'));
            count++;
          }
        }
      } else if (tag === 'img') {
        for (const w of [60, 180, 320]) {
          for (const h of [40, 90, 180]) {
            for (const broken of [false, true]) {
              const r = W.buildTag({ tag, textIdx: ti, width: w, height: h, broken });
              assert.ok(r);
              assert.equal(r.isVoid, true);
              assert.ok(!r.rawCode.includes('</img>'), 'void tag must not have end tag');
              assert.ok(r.rawCode.includes(`width="${w}" height="${h}"`));
              assert.ok(!r.rawCode.includes('px"'), 'HTML img width/height attributes must not include px');
              assert.ok(r.rawCode.includes(`alt="${texts[ti]}"`));
              assert.ok(r.srcdoc.includes(`alt="${W.escapeHtml(texts[ti])}"`));
              assert.ok(!r.srcdoc.includes('http://') && !r.srcdoc.includes('https://'), 'no external image URL in srcdoc');
              count++;
            }
          }
        }
      } else if (spec.supportsStyle) {
        for (const colorKey of Object.keys(W.ALLOWED_COLORS)) {
          for (const bgKey of Object.keys(W.ALLOWED_BGS)) {
            for (const alignKey of Object.keys(W.ALLOWED_ALIGNS)) {
              const r = W.buildTag({ tag, textIdx: ti, colorKey, bgKey, alignKey });
              assert.ok(r);
              assert.equal(r.isVoid, false);
              assert.ok(r.rawCode.startsWith(`<${tag}`) && r.rawCode.endsWith(`</${tag}>`));
              assert.ok(!r.srcdoc.includes('<script'));
              count++;
            }
          }
        }
      } else {
        const r = W.buildTag({ tag, textIdx: ti });
        assert.ok(r);
        assert.equal(r.isVoid, spec.isVoid);
        if (spec.isVoid) assert.ok(!r.rawCode.includes(`</${tag}>`));
        assert.ok(!r.srcdoc.includes('<script'));
        count++;
      }
    }
  }
  assert.ok(count > 800, `expected thorough tag sweep, got ${count}`);

  // sup/sub: the text around the raised or lowered part must stay true for every menu choice
  const line = (tag, textIdx) => W.buildTag({ tag, textIdx }).rawCode;
  assert.equal(line('sup', 0), '<p>(a + b)<sup>2</sup> = a² + 2ab + b²</p>');
  assert.equal(line('sup', 1), '<p>10<sup>3</sup> = 1000</p>');
  assert.equal(line('sup', 2), '<p>x<sup>n</sup> হলো x-এর n-তম ঘাত</p>');
  assert.equal(line('sub', 0), '<p>H<sub>2</sub>O হলো পানির সংকেত</p>');
  assert.equal(line('sub', 1), '<p>(45)<sub>10</sub> একটি দশমিক সংখ্যা</p>');
  assert.equal(line('sub', 2), '<p>(2D)<sub>16</sub> একটি হেক্সাডেসিমেল সংখ্যা</p>');
  for (const tag of ['sup', 'sub']) assert.equal(W.ALLOWED_TAGS[tag].around.length, W.ALLOWED_TEXTS[tag].length);

  // Invalid inputs -> null
  for (const bad of [
    null, {}, { tag: 'script' }, { tag: 'iframe' },
    { tag: 'p', textIdx: -1 }, { tag: 'p', textIdx: 99 },
    { tag: 'p', colorKey: 'neon' }, { tag: 'p', bgKey: 'neon' }, { tag: 'p', alignKey: 'justify' },
    { tag: 'a', hrefKey: 'evil' }, { tag: 'a', target: '_top' },
    { tag: 'img', width: 59, height: 90 }, { tag: 'img', width: 321, height: 90 },
    { tag: 'img', width: 180, height: 39 }, { tag: 'img', width: 180, height: 181 }
  ]) {
    assert.equal(W.buildTag(bad), null);
  }
});

test('buildTableModel full sweep (all 2,025 grid × position × span states) and span-overflow clamping', () => {
  let states = 0;
  let overflowCount = 0;
  for (let rows = 1; rows <= 5; rows++) {
    for (let cols = 1; cols <= 5; cols++) {
      for (let spanRow = 1; spanRow <= rows; spanRow++) {
        for (let spanCol = 1; spanCol <= cols; spanCol++) {
          for (let colspan = 1; colspan <= 3; colspan++) {
            for (let rowspan = 1; rowspan <= 3; rowspan++) {
              const m = W.buildTableModel({ rows, cols, spanRow, spanCol, colspan, rowspan, border: true, cellspacing: 0, cellpadding: 6 });
              assert.ok(m);
              assert.equal(m.totalGridCells, rows * cols);
              assert.equal(m.effColspan, Math.min(colspan, cols - spanCol + 1));
              assert.equal(m.effRowspan, Math.min(rowspan, rows - spanRow + 1));
              assert.equal(m.disappearedCount, m.effColspan * m.effRowspan - 1);
              assert.equal(m.emittedTdCount + m.disappearedCount, m.totalGridCells);
              assert.equal(m.absorbedCoords.length, m.disappearedCount);
              assert.equal(m.rowTdCounts.length, rows);
              assert.equal(m.rowTdCounts.reduce((a, b) => a + b, 0), m.emittedTdCount);

              // Check generated HTML matches exact tr and td counts
              const trMatches = m.rawHtml.match(/<tr>/g) || [];
              const tdMatches = m.rawHtml.match(/<td[\s>]/g) || [];
              assert.equal(trMatches.length, rows);
              assert.equal(tdMatches.length, m.emittedTdCount);

              const expectedOverflow = (spanCol + colspan - 1 > cols) || (spanRow + rowspan - 1 > rows);
              assert.equal(m.overflows, expectedOverflow);
              if (expectedOverflow) overflowCount++;
              states++;
            }
          }
        }
      }
    }
  }
  assert.equal(states, 2025);
  assert.ok(overflowCount > 0);

  // Border off & spacing/padding variations
  const noBdr = W.buildTableModel({ rows: 2, cols: 2, border: false, cellspacing: 0, cellpadding: 0 });
  assert.ok(noBdr && !noBdr.rawHtml.includes('border="1"'));

  // Worked example 8 & CQ 3 (4×4 grid with rowspan=2 in R1C1 and colspan=3 in R1C2 -> 16 - 1 - 2 = 13 cells)
  const rSpan = W.buildTableModel({ rows: 4, cols: 4, spanRow: 1, spanCol: 1, colspan: 1, rowspan: 2 });
  const cSpan = W.buildTableModel({ rows: 4, cols: 4, spanRow: 1, spanCol: 2, colspan: 3, rowspan: 1 });
  assert.equal(rSpan.disappearedCount, 1);
  assert.equal(cSpan.disappearedCount, 2);
  assert.equal(16 - rSpan.disappearedCount - cSpan.disappearedCount, 13);
  printed('16 − (1 + 2) = 13', '16 − 3 = 13');

  // MCQ 16: 3×4 grid with colspan=2, rowspan=2 -> 3 disappeared cells
  const mcq16 = W.buildTableModel({ rows: 3, cols: 4, spanRow: 1, spanCol: 1, colspan: 2, rowspan: 2 });
  assert.equal(mcq16.disappearedCount, 3);
  assert.equal(mcq16.emittedTdCount, 9);

  // Invalid inputs -> null
  for (const bad of [
    null, {}, { rows: 0, cols: 3 }, { rows: 6, cols: 3 }, { rows: 3, cols: 0 }, { rows: 3, cols: 6 },
    { rows: 3, cols: 3, spanRow: 4, spanCol: 1 }, { rows: 3, cols: 3, spanRow: 1, spanCol: 0 },
    { rows: 3, cols: 3, colspan: 0 }, { rows: 3, cols: 3, colspan: 4 },
    { rows: 3, cols: 3, rowspan: 0 }, { rows: 3, cols: 3, rowspan: 4 },
    { rows: 3, cols: 3, cellspacing: -1 }, { rows: 3, cols: 3, cellpadding: 25 }
  ]) {
    assert.equal(W.buildTableModel(bad), null);
  }
});

test('shortestClicks full sweep across all 4 site structures and all 36 page pairs', () => {
  const ids = W.SITE_NODES.map(n => n.id);
  for (const key of ['linear', 'tree', 'network', 'hybrid']) {
    const st = W.SITE_STRUCTURES[key];
    const edgeSet = new Set(st.edges.flatMap(([u, v]) => [`${u}-${v}`, `${v}-${u}`]));
    for (const a of ids) {
      for (const b of ids) {
        const r = W.shortestClicks(key, a, b);
        const rev = W.shortestClicks(key, b, a);
        assert.ok(r && r.reachable);
        assert.equal(r.clicks, rev.clicks, `distance must be symmetric for ${key} ${a}<->${b}`);
        assert.equal(r.path[0], a);
        assert.equal(r.path.at(-1), b);
        assert.equal(r.path.length - 1, r.clicks);
        assert.ok(Number.isInteger(r.pathCount) && r.pathCount >= 1);
        for (const [u, v] of r.edgesUsed) assert.ok(edgeSet.has(`${u}-${v}`));
        if (a === b) assert.equal(r.clicks, 0);
        if (key === 'network' && a !== b) assert.equal(r.clicks, 1);
        if (key === 'linear') assert.equal(r.clicks, Math.abs(ids.indexOf(a) - ids.indexOf(b)));
      }
    }
  }

  // Network link count n(n-1)/2 for 6 pages = 15
  assert.equal(W.SITE_STRUCTURES.network.edges.length, 6 * 5 / 2);

  // Worked example 11 (Extra): D -> F across all 4 structures
  assert.equal(W.shortestClicks('linear', 'D', 'F').clicks, 2);
  assert.equal(W.shortestClicks('linear', 'A', 'F').clicks, 5);
  assert.equal(W.shortestClicks('tree', 'D', 'F').clicks, 4);
  assert.equal(W.shortestClicks('hybrid', 'D', 'F').clicks, 2);
  assert.equal(W.shortestClicks('network', 'D', 'F').clicks, 1);
  printed('লিনিয়ার: ২, ট্রি: ৪, হাইব্রিড: ২, নেটওয়ার্ক: ১ ক্লিক');

  // Invalid inputs -> null
  assert.equal(W.shortestClicks('star', 'A', 'B'), null);
  assert.equal(W.shortestClicks('tree', 'A', 'Z'), null);
  assert.equal(W.shortestClicks('tree', 'Z', 'A'), null);
  assert.equal(W.shortestClicks(null, 'A', 'B'), null);
});

test('BUG_CASES and checkBugAnswer cover all 6 HTML bug challenges cleanly', () => {
  assert.equal(W.BUG_CASES.length, 6);
  for (const c of W.BUG_CASES) {
    assert.ok(c.lines.length >= 1 && c.fixedLines.length >= 1);
    assert.ok(c.bugLine >= 1 && c.bugLine <= c.lines.length);
    assert.notEqual(c.lines[c.bugLine - 1], c.fixedLines[c.bugLine - 1], `case ${c.id}: bugLine must point at the changed line`);
    assert.equal(c.options.length, 4);
    for (let opt = 0; opt < 4; opt++) {
      const res = W.checkBugAnswer(c.id, opt);
      assert.ok(res);
      assert.equal(res.correct, opt === c.answer);
      assert.equal(res.fixedCode, c.fixedLines.join('\n'));
    }
  }
  for (const [id, opt] of [[0, 0], [7, 0], [1, -1], [1, 4], [null, 0]]) {
    assert.equal(W.checkBugAnswer(id, opt), null);
  }
});

test('resolveCssCascade matches Worked Example 9 and CQ 4', () => {
  // Worked Example 9: External blue/16px -> Internal green -> Inline red
  const ex9 = W.resolveCssCascade([
    { source: 'external', prop: 'color', value: 'blue' },
    { source: 'external', prop: 'font-size', value: '16px' },
    { source: 'internal', prop: 'color', value: 'green' },
    { source: 'inline', prop: 'color', value: 'red' }
  ]);
  assert.equal(ex9.color.value, 'red');
  assert.equal(ex9.color.source, 'inline');
  assert.equal(ex9['font-size'].value, '16px');
  assert.equal(ex9['font-size'].source, 'external');
  printed('color: red (Inline-এর জয়) এবং font-size: 16px (External থেকে)');

  // CQ 4: First <p> (External navy/8px, then Internal darkgreen) and Second <p> (+ Inline crimson)
  const cq4p1 = W.resolveCssCascade([
    { source: 'external', prop: 'color', value: 'navy' },
    { source: 'external', prop: 'padding', value: '8px' },
    { source: 'internal', prop: 'color', value: 'darkgreen' }
  ]);
  assert.equal(cq4p1.color.value, 'darkgreen');
  assert.equal(cq4p1.padding.value, '8px');

  const cq4p2 = W.resolveCssCascade([
    { source: 'external', prop: 'color', value: 'navy' },
    { source: 'external', prop: 'padding', value: '8px' },
    { source: 'internal', prop: 'color', value: 'darkgreen' },
    { source: 'inline', prop: 'color', value: 'crimson' }
  ]);
  assert.equal(cq4p2.color.value, 'crimson');
  assert.equal(cq4p2.padding.value, '8px');

  // Inline declared BEFORE internal/external still wins!
  const inlineFirst = W.resolveCssCascade([
    { source: 'inline', prop: 'color', value: 'red' },
    { source: 'internal', prop: 'color', value: 'blue' }
  ]);
  assert.equal(inlineFirst.color.value, 'red');

  // Invalid inputs -> null
  for (const bad of [null, [], [{ source: 'magic', prop: 'color', value: 'red' }], [{ source: 'inline', prop: '', value: 'red' }]]) {
    assert.equal(W.resolveCssCascade(bad), null);
  }
});

test('page safety invariants: sandboxed iframe, no double braces, no eval, balanced 24 MCQs', () => {
  assert.ok(PAGE.includes('<iframe id="tgFrame" class="pv-frame" sandbox=""'), 'preview iframe must have empty sandbox=""');
  assert.ok(!PAGE.includes('allow-scripts'), 'sandbox must not allow scripts');
  assert.ok(!PAGE.includes('allow-same-origin'), 'sandbox must not allow same-origin');
  assert.ok(!PAGE.includes('{{'), 'no {{ anywhere in page');
  assert.ok(!/\beval\s*\(|new\s+Function\b/.test(PAGE), 'no eval or new Function');
  assert.ok(!/<img[^>]+src="https?:\/\//.test(PAGE), 'no external image URLs on page');

  // Verify 24 MCQs with balanced answers (6 each of 0, 1, 2, 3)
  const start = PAGE.indexOf('const Q = [');
  const end = PAGE.indexOf('\n  ];', start);
  assert.ok(start > 0 && end > start, 'Q array must follow exact const Q = [ ... \\n  ]; format');
  const answers = [...PAGE.slice(start, end).matchAll(/\],\s*([0-3]),\s*'/g)].map(m => Number(m[1]));
  assert.equal(answers.length, 24);
  for (const k of [0, 1, 2, 3]) {
    assert.equal(answers.filter(a => a === k).length, 6, `expected 6 MCQs with answer ${k}`);
  }
});
