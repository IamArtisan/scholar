// Checks the practice data inside every published chapter page: each MCQ has a question, four options,
// a valid answer index and an explanation, and no question repeats. Runs the page's own Q array.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import { join } from 'node:path';
import { ROOT } from './load.mjs';

const cat = JSON.parse(readFileSync(join(ROOT, 'public/assets/data/catalog.json'), 'utf8'));
const PUBLISHED = new Set(['ready', 'auto-published', 'verified']);
const chapters = [];
(function walk(list, path) {
  for (const n of list || []) {
    if (n.kind === 'chapter' && PUBLISHED.has(n.status)) chapters.push([...path, n.slug].join('/'));
    walk(n.children, [...path, n.slug]);
  }
})(cat.tree, []);

// The MCQ array is written as `const Q = [ ... ];` (rows may use R`...` for raw TeX).
function readQuestions(html) {
  const start = html.indexOf('const Q = [');
  if (start < 0) return null;
  const end = html.indexOf('\n  ];', start);
  assert.ok(end > start, 'could not find the end of the Q array');
  const src = html.slice(start + 'const Q = '.length, end + '\n  ]'.length);
  return runInNewContext('(' + src + ')', { R: String.raw });
}

for (const path of chapters) {
  test(`MCQs in ${path}`, () => {
    const file = join(ROOT, 'public', path, 'index.html');
    assert.ok(existsSync(file), 'page missing');
    const Q = readQuestions(readFileSync(file, 'utf8'));
    if (!Q) return; // a chapter without a quiz is allowed
    assert.ok(Q.length >= 10, `only ${Q.length} questions`);
    const seen = new Set();
    Q.forEach((q, i) => {
      const at = `question ${i + 1}`;
      assert.equal(q.length, 4, `${at}: needs [question, options, answer, why]`);
      const [stem, opts, ans, why] = q;
      assert.ok(typeof stem === 'string' && stem.trim(), `${at}: empty question`);
      assert.ok(!seen.has(stem), `${at}: repeats an earlier question`); seen.add(stem);
      assert.ok(Array.isArray(opts) && opts.length === 4, `${at}: needs 4 options`);
      opts.forEach((o, j) => assert.ok(typeof o === 'string' && o.trim(), `${at}: option ${j + 1} empty`));
      assert.equal(new Set(opts).size, 4, `${at}: options repeat`);
      assert.ok(Number.isInteger(ans) && ans >= 0 && ans < 4, `${at}: answer index ${ans}`);
      assert.ok(typeof why === 'string' && why.trim().length > 10, `${at}: explanation too short`);
      // '\\text' in a plain string turns into a tab and loses its backslash: use R`...` for TeX
      for (const s of [stem, why, ...opts]) assert.ok(!/[\t\f\v\b\r]/.test(s), `${at}: broken escape in ${JSON.stringify(s)}`);
      // The quiz is drawn as HTML, so an unescaped <math.h> would vanish from the screen.
      const hidden = [stem, ...opts, why].join('\n').match(/<\/?[a-zA-Z][\w-]*\.\w+[^>\n]*>/);
      assert.ok(!hidden, `${at}: write ${hidden?.[0]} with &lt; and &gt;`);
    });
  });
}

// Scholar.loop() only builds an animation; without start() its button does nothing.
for (const path of chapters) {
  test(`animations start in ${path}`, () => {
    const html = readFileSync(join(ROOT, 'public', path, 'index.html'), 'utf8');
    if (/\bScholar\.loop\(/.test(html)) assert.match(html, /\.start\(\)/, 'Scholar.loop is never started');
  });
}
