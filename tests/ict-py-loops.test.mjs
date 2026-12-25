// Unit tests for public/assets/js/lib/ict-py-loops.js: every function (normal, boundary, invalid),
// real Python 3 cross-checks of generated lab code, worked examples, CQs and MCQs,
// and full sweeps over every lab's controls with no NaN / Infinity / undefined.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { execFileSync } from 'node:child_process';
import { loadBrowserScript, ROOT } from './load.mjs';

const L = loadBrowserScript('public/assets/js/lib/ict-py-loops.js').IctPyLoops;
const PAGE = readFileSync(join(ROOT, 'public/hsc/ict/python-conditions-and-loops/index.html'), 'utf8');

const pyRun = code => execFileSync('python3', ['-c', code], { encoding: 'utf8' });
const printed = (...parts) => parts.forEach(s => assert.ok(PAGE.includes(s), `page should print: ${s}`));

function assertNoBadValues(obj, path = 'root') {
  if (typeof obj === 'number') {
    assert.ok(Number.isFinite(obj), `${path} must be finite, got ${obj}`);
  } else if (Array.isArray(obj)) {
    obj.forEach((v, i) => assertNoBadValues(v, `${path}[${i}]`));
  } else if (obj && typeof obj === 'object') {
    for (const [k, v] of Object.entries(obj)) {
      assert.notEqual(v, undefined, `${path}.${k} must not be undefined`);
      assertNoBadValues(v, `${path}.${k}`);
    }
  }
}

test('escapeHtml handles strings, numbers and invalid inputs', () => {
  assert.equal(L.escapeHtml('<a href="x">&'), '&lt;a href=&quot;x&quot;&gt;&amp;');
  assert.equal(L.escapeHtml(42), '42');
  for (const bad of [null, undefined, {}, []]) assert.equal(L.escapeHtml(bad), null);
});

test('rangeValues matches real Python 3 range() including empty ranges and step=0 ValueError', () => {
  const cases = [
    [0, 5, 1], [4, 9, 1], [3, 16, 3], [12, 2, -3], [8, 3, 1],
    [0, 0, 1], [5, 5, -1], [-10, 20, 5], [20, -10, -4], [2, 8, -1]
  ];
  for (const [start, stop, step] of cases) {
    const r = L.rangeValues(start, stop, step);
    assert.equal(r.ok, true);
    const pyOut = JSON.parse(pyRun(`import json; print(json.dumps(list(range(${start}, ${stop}, ${step}))))`));
    assert.deepEqual(r.values, pyOut, `range(${start}, ${stop}, ${step})`);
    assert.equal(r.count, pyOut.length);
    assert.equal(r.empty, pyOut.length === 0);
  }
  const zero = L.rangeValues(1, 5, 0);
  assert.equal(zero.ok, false);
  assert.equal(zero.error, 'ValueError');
  assert.match(zero.message, /arg 3 must not be zero/);

  for (const args of [[1.5, 5, 1], [1, NaN, 1], [1, 5, Infinity], ['1', 5, 1]]) {
    assert.equal(L.rangeValues(...args), null);
  }
});

test('hero track runner sweep: all 4 presets, laps 1..8, progress 0..laps, zero NaN/undefined', () => {
  for (const pre of L.RUNNER_PRESETS) {
    for (let laps = 1; laps <= 8; laps++) {
      const cfg = L.runnerConfig(pre.id, laps);
      assert.equal(cfg.totalLaps, laps);
      const pyVals = JSON.parse(pyRun(`import json; print(json.dumps(list(${cfg.expr})))`));
      assert.deepEqual(cfg.values, pyVals);

      for (const frac of [0, 0.25, 0.5, 1, laps - 0.1, laps]) {
        const st = L.runnerState(pre.id, laps, frac);
        assertNoBadValues(st);
        if (frac === 0) {
          assert.equal(st.started, false);
          assert.deepEqual(st.printedSoFar, []);
        }
        if (frac === laps) {
          assert.equal(st.finished, true);
          assert.deepEqual(st.printedSoFar, cfg.values);
        }
      }
      // Stepping integer by integer shows bib matching the pass just finished
      for (let k = 1; k <= laps; k++) {
        const st = L.runnerState(pre.id, laps, k);
        assert.equal(st.bib, cfg.values[k - 1]);
        assert.deepEqual(st.printedSoFar, cfg.values.slice(0, k));
      }
    }
  }
  assert.equal(L.runnerConfig('unknown', 5), null);
  assert.equal(L.runnerConfig('zero', 0), null);
  assert.equal(L.runnerConfig('zero', 9), null);
  assert.equal(L.runnerState('zero', 5, NaN), null);
});

test('grade ladder: all marks 0..100 in normal and swapped order match real Python 3', () => {
  const pyCheck = pyRun(`
import json
def g_ok(m):
    if m >= 80: return "A+"
    elif m >= 70: return "A"
    elif m >= 60: return "A-"
    elif m >= 50: return "B"
    elif m >= 40: return "C"
    elif m >= 33: return "D"
    else: return "F"
def g_sw(m):
    if m >= 33: return "D"
    elif m >= 40: return "C"
    elif m >= 50: return "B"
    elif m >= 60: return "A-"
    elif m >= 70: return "A"
    elif m >= 80: return "A+"
    else: return "F"
print(json.dumps([[g_ok(m), g_sw(m)] for m in range(101)]))
`);
  const expected = JSON.parse(pyCheck);

  for (let m = 0; m <= 100; m++) {
    const ok = L.evaluateGrade(m, false);
    const sw = L.evaluateGrade(m, true);
    assertNoBadValues(ok);
    assertNoBadValues(sw);
    assert.equal(ok.grade, expected[m][0], `normal marks=${m}`);
    assert.equal(ok.isBug, false);
    assert.equal(sw.grade, expected[m][1], `swapped marks=${m}`);
    assert.equal(sw.isBug, m >= 40, `swapped bug flag at marks=${m}`);
    assert.equal(ok.checkedCount + ok.skippedCount, 7);
    assert.equal(sw.checkedCount + sw.skippedCount, 7);
  }
  // Invalid inputs
  for (const bad of [-1, 101, 50.5, NaN, Infinity, '80']) {
    assert.equal(L.evaluateGrade(bad, false), null);
  }
});

test('loop tracer: presets, finite sweeps, ValueError on step=0, infinite 50-pass guard, real Python 3 parity', () => {
  // Verify all presets
  for (const pre of L.TRACER_PRESETS) {
    const tr = L.traceLoop(pre);
    assertNoBadValues(tr);
    if (pre.id === 'for_zero') {
      assert.equal(tr.ok, false);
      assert.equal(tr.stoppedReason, 'error');
    } else if (pre.id === 'while_inf') {
      assert.equal(tr.ok, true);
      assert.equal(tr.infinite, true);
      assert.equal(tr.passes, 50);
    } else if (pre.id === 'for_empty') {
      assert.equal(tr.ok, true);
      assert.equal(tr.empty, true);
      assert.equal(tr.passes, 0);
    } else {
      // Execute the exact generated Python code and compare printed output!
      const pyOut = pyRun(tr.codeLines.join('\n')).trim();
      assert.equal(tr.output.join(' '), pyOut, `preset ${pre.id}`);
    }
  }

  // Sweep representative combinations over full slider bounds [-10, 20] x [-10, 20] x [-5, 5]
  const starts = [-10, -2, 0, 1, 10, 20];
  const stops = [-10, 0, 5, 12, 20];
  const steps = [-5, -2, -1, 0, 1, 2, 5];
  for (const start of starts) for (const stop of stops) for (const step of steps) {
    const rf = L.traceLoop({ kind: 'for', start, stop, step, continueVal: null, breakVal: null });
    assertNoBadValues(rf);
    if (step === 0) {
      assert.equal(rf.ok, false);
    } else {
      assert.equal(rf.ok, true);
      assert.equal(rf.infinite, false);
      assert.ok(rf.passes <= 30, `finite for loop max passes <= 30, got ${rf.passes}`);
    }

    for (const cmp of ['<', '>']) {
      const rw = L.traceLoop({ kind: 'while', start, stop, step, cmp, continueVal: null, breakVal: null });
      assertNoBadValues(rw);
      assert.equal(rw.ok, true);
      const initTrue = cmp === '<' ? start < stop : start > stop;
      const movesToward = cmp === '<' ? step > 0 : step < 0;
      if (!initTrue) {
        assert.equal(rw.empty, true);
        assert.equal(rw.infinite, false);
      } else if (!movesToward) {
        // Mathematically guaranteed infinite!
        assert.equal(rw.infinite, true);
        assert.equal(rw.passes, 50);
      } else {
        assert.equal(rw.infinite, false);
        assert.ok(rw.passes <= 30);
      }
    }
  }

  // Verify real Python 3 parity on while with continue & break
  const wb = L.traceLoop({ kind: 'while', start: 1, stop: 10, step: 2, cmp: '<', continueVal: 5, breakVal: 9 });
  assert.equal(wb.output.join(' '), pyRun(wb.codeLines.join('\n')).trim());
  assert.deepEqual(wb.output, [1, 3, 7]);

  // Invalid inputs
  for (const bad of [
    null,
    { kind: 'do-while', start: 0, stop: 5, step: 1 },
    { kind: 'for', start: -11, stop: 5, step: 1 },
    { kind: 'for', start: 0, stop: 21, step: 1 },
    { kind: 'for', start: 0, stop: 5, step: 6 },
    { kind: 'for', start: 0, stop: 5, step: 1, breakVal: 25 }
  ]) {
    assert.equal(L.traceLoop(bad), null);
  }
});

test('pattern machine & series sum match real Python 3 including all-negative max bug and n=0', () => {
  for (const ds of L.PATTERN_DATASETS) {
    for (const mode of ['count', 'sum', 'max', 'min', 'search']) {
      const r = L.runPattern(mode, ds.nums, { threshold: ds.defaultThreshold, target: ds.defaultTarget });
      assertNoBadValues(r);
      const pyOut = pyRun(r.codeLines.join('\n')).trim();
      if (mode === 'search') {
        assert.equal(pyOut, r.result ? 'পাওয়া গেছে' : 'পাওয়া যায়নি');
      } else {
        assert.equal(pyOut, String(r.result), `${ds.id} ${mode}`);
      }
    }
  }

  // All-negative max bug demonstration
  const neg = [-14, -6, -21, -3, -11, -8];
  const goodMax = L.runPattern('max', neg, { buggyZeroInit: false });
  const badMax = L.runPattern('max', neg, { buggyZeroInit: true });
  assert.equal(goodMax.result, -3);
  assert.equal(goodMax.isBug, false);
  assert.equal(badMax.result, 0);
  assert.equal(badMax.trueResult, -3);
  assert.equal(badMax.isBug, true);
  assert.equal(pyRun(badMax.codeLines.join('\n')).trim(), '0');
  assert.equal(pyRun(goodMax.codeLines.join('\n')).trim(), '-3');

  // Series sum sweep n = 0..20 across all 3 series kinds
  for (const kind of ['natural', 'odd_upto', 'odd_first']) {
    for (let n = 0; n <= 20; n++) {
      const sr = L.seriesSum(kind, n);
      assertNoBadValues(sr);
      assert.equal(sr.total, sr.formulaVal, `${kind} n=${n}`);
      if (n === 0) {
        assert.equal(sr.total, 0);
        assert.equal(sr.empty, true);
      }
    }
    // Cross-check n=0 and n=15 in real Python 3
    for (const n of [0, 15]) {
      const sr = L.seriesSum(kind, n);
      assert.equal(pyRun(sr.codeLines.join('\n')).trim(), String(sr.total));
    }
  }

  // Invalid inputs
  assert.equal(L.runPattern('avg', [1, 2]), null);
  assert.equal(L.runPattern('sum', []), null);
  assert.equal(L.runPattern('sum', [1, 2.5]), null);
  assert.equal(L.seriesSum('natural', -1), null);
  assert.equal(L.seriesSum('natural', 21), null);
  assert.equal(L.seriesSum('even', 5), null);
});

test('nested loop grid: all 4 shapes x rows 1..6 x cols 1..6 match real Python 3', () => {
  for (const kind of ['rect', 'tri', 'inv_tri', 'times']) {
    for (let rows = 1; rows <= 6; rows++) {
      for (let cols = 1; cols <= 6; cols++) {
        const g = L.nestedGrid(kind, rows, cols);
        assertNoBadValues(g);
        const expectedTotal = (kind === 'rect' || kind === 'times')
          ? rows * cols
          : (rows * (rows + 1)) / 2;
        assert.equal(g.totalInnerPasses, expectedTotal);
        assert.equal(g.cells.length, expectedTotal);
        assert.equal(g.lines.length, rows);
      }
    }
    // Cross-check representative size (4x5) against real Python 3 output!
    const g45 = L.nestedGrid(kind, 4, 5);
    const pyLines = pyRun(g45.codeLines.join('\n')).trimEnd().split('\n').map(s => s.trimEnd());
    assert.deepEqual(pyLines, g45.lines, `nestedGrid ${kind} 4x5`);
  }

  for (const args of [['pyramid', 3, 3], ['rect', 0, 3], ['rect', 7, 3], ['times', 3, 0], ['times', 3, 7]]) {
    assert.equal(L.nestedGrid(...args), null);
  }
});

test('classic algorithms: factorial (0!=1), Euclid GCD, prime check (1 is not prime)', () => {
  assert.equal(L.factorial(0).value, 1);
  assert.equal(L.factorial(1).value, 1);
  assert.equal(L.factorial(5).value, 120);
  assert.equal(L.factorial(10).value, 3628800);
  assert.equal(L.factorial(-1), null);
  assert.equal(L.factorial(21), null);

  assert.equal(L.gcdEuclid(48, 18).gcd, 6);
  assert.equal(L.gcdEuclid(48, 18).steps.length, 3);
  assert.equal(L.gcdEuclid(36, 15).gcd, 3);
  assert.equal(L.gcdEuclid(7, 0).gcd, 7);
  assert.equal(L.gcdEuclid(0, 0), null);
  assert.equal(L.gcdEuclid(-4, 2), null);

  assert.equal(L.isPrimeCheck(1).isPrime, false);
  assert.equal(L.isPrimeCheck(0).isPrime, false);
  assert.equal(L.isPrimeCheck(-7).isPrime, false);
  assert.equal(L.isPrimeCheck(2).isPrime, true);
  assert.equal(L.isPrimeCheck(19).isPrime, true);
  assert.equal(L.isPrimeCheck(29).isPrime, true);
  assert.equal(L.isPrimeCheck(27).isPrime, false);
  assert.equal(L.isPrimeCheck(27).divisor, 3);
  assert.equal(L.isPrimeCheck(3.5), null);
});

test('every printed worked example, four-views trace, CQ and MCQ output matches real Python 3', () => {
  // Ex 1: bus fare
  const ex1 = pyRun(`
def f(age):
    if age < 5: return "ফ্রি (0 টাকা)"
    elif age <= 18: return "হাফ ভাড়া (25 টাকা)"
    else: return "পূর্ণ ভাড়া (50 টাকা)"
print(f(4), "|", f(16), "|", f(24))
`).trim();
  assert.equal(ex1, 'ফ্রি (0 টাকা) | হাফ ভাড়া (25 টাকা) | পূর্ণ ভাড়া (50 টাকা)');
  printed('ফ্রি (0 টাকা)', 'হাফ ভাড়া (25 টাকা)', 'পূর্ণ ভাড়া (50 টাকা)');

  // Ex 2: largest of 42, 67, 55
  assert.equal(pyRun('a,b,c=42,67,55\nprint(a if (a>=b and a>=c) else (b if b>=c else c))').trim(), '67');
  printed('বৃহত্তম: 67');

  // Ex 3: range forms
  assert.deepEqual(L.rangeValues(0, 5, 1).values, [0, 1, 2, 3, 4]);
  assert.deepEqual(L.rangeValues(4, 9, 1).values, [4, 5, 6, 7, 8]);
  assert.deepEqual(L.rangeValues(3, 16, 3).values, [3, 6, 9, 12, 15]);
  assert.deepEqual(L.rangeValues(12, 2, -3).values, [12, 9, 6, 3]);
  assert.deepEqual(L.rangeValues(8, 3, 1).values, []);
  printed('3, 6, 9, 12, 15', '12, 9, 6, 3');

  // Ex 4: break & continue
  const ex4 = L.traceLoop({ kind: 'for', start: 2, stop: 14, step: 2, continueVal: 6, breakVal: 10 });
  assert.equal(ex4.output.join(' '), '2 4 8');
  printed('চূড়ান্ত আউটপুট: 2 4 8');

  // Ex 5: all-negative max [-8, -3, -15, -2, -11]
  assert.equal(L.runPattern('max', [-8, -3, -15, -2, -11], { buggyZeroInit: false }).result, -2);
  assert.equal(L.runPattern('max', [-8, -3, -15, -2, -11], { buggyZeroInit: true }).result, 0);
  printed('সঠিক সর্বোচ্চ তাপমাত্রা: -2');

  // Sec 5.5 Four Views: even numbers 1..8
  const fv = pyRun(`
total = 0
count = 0
for i in range(1, 9):
    if i % 2 == 0:
        total += i
        count += 1
print(count, total)
`).trim();
  assert.equal(fv, '4 20');
  printed('জোড় সংখ্যা: 4 টি, যোগফল: 20');

  // Ex 6: 1..15 and 1..19 odd
  assert.equal(L.seriesSum('natural', 15).total, 120);
  assert.equal(L.seriesSum('odd_upto', 19).total, 100);
  printed('(ক) 120 এবং (খ) 100');

  // Ex 7, 8, 9, 10
  assert.equal(L.factorial(5).value, 120);
  assert.equal(L.factorial(0).value, 1);
  assert.equal(L.gcdEuclid(48, 18).gcd, 6);
  assert.equal(L.isPrimeCheck(29).isPrime, true);
  assert.equal(L.isPrimeCheck(27).isPrime, false);
  assert.equal(L.isPrimeCheck(1).isPrime, false);
  assert.equal(L.nestedGrid('tri', 4, 4).totalInnerPasses, 10);
  assert.equal(L.nestedGrid('inv_tri', 4, 4).totalInnerPasses, 10);
  printed('5! = 120 এবং 0! = 1', 'গ.সা.গু.: 6', '29 → মৌলিক, 27 → মৌলিক নয়, 1 → মৌলিক নয়', 'মোট 10টি তারা');

  // CQ 1..4
  assert.equal(L.evaluateGrade(84, false).grade, 'A+');
  assert.equal(L.evaluateGrade(84, true).grade, 'D');
  assert.equal(L.seriesSum('odd_upto', 15).total, 64);
  const cq3 = [-4, -1, -7, -2, -9, -3];
  assert.equal(L.runPattern('max', cq3).result, -1);
  assert.equal(cq3.filter(x => x <= -5).length, 2);
  assert.equal(L.runPattern('search', cq3, { target: -2 }).foundIdx, 3);
  assert.equal(L.isPrimeCheck(19).isPrime, true);
  printed('যোগফল = 64', 'সর্বোচ্চ: -1, কনকনে রাত: 2টি');
});

test('all MCQ Python snippets match real Python 3', () => {
  // Q3: swapped order gives D for marks=82
  assert.equal(pyRun('marks = 82\nif marks >= 33: print("D")\nelif marks >= 80: print("A+")').trim(), 'D');
  // Q4: range(6)
  assert.equal(pyRun('print(list(range(6)))').trim(), '[0, 1, 2, 3, 4, 5]');
  // Q5: range(3, 12, 3)
  assert.equal(pyRun('for i in range(3, 12, 3): print(i, end=" ")').trim(), '3 6 9');
  // Q6: list(range(10, 2, -3))
  assert.equal(pyRun('print(list(range(10, 2, -3)))').trim(), '[10, 7, 4]');
  // Q7: empty range(7, 2, 1)
  assert.equal(pyRun('for i in range(7, 2, 1): print(i)'), '');
  // Q8: range(1, 10, 0) raises ValueError
  assert.equal(pyRun('try:\n list(range(1, 10, 0))\nexcept ValueError as e:\n print("ValueError", "zero" in str(e))').trim(), 'ValueError True');
  // Q12: continue at 3
  assert.equal(pyRun('for i in range(1, 6):\n if i == 3: continue\n print(i, end=" ")').trim(), '1 2 4 5');
  // Q13: break at 4
  assert.equal(pyRun('for i in range(1, 7):\n if i == 4: break\n print(i, end=" ")').trim(), '1 2 3');
  // Q14: buggy max_val = 0 on all negatives
  assert.equal(pyRun('nums = [-12, -5, -19, -3]\nmax_val = 0\nfor x in nums:\n if x > max_val: max_val = x\nprint(max_val)').trim(), '0');
  // Q17: n = 0 sum
  assert.equal(pyRun('n = 0\ns = 0\nfor i in range(1, n + 1): s += i\nprint(s)').trim(), '0');
  // Q18: 0! = 1
  assert.equal(pyRun('n = 0\nfact = 1\nfor i in range(1, n + 1): fact *= i\nprint(fact)').trim(), '1');
  // Q19: Euclid GCD(36, 15) = 3
  assert.equal(pyRun('a, b = 36, 15\nwhile b != 0: a, b = b, a % b\nprint(a)').trim(), '3');
  // Q22: triangle stars for range(1, 6) = 15
  assert.equal(pyRun('c = 0\nfor i in range(1, 6):\n for j in range(1, i + 1): c += 1\nprint(c)').trim(), '15');
  // Q23: end="" vs end=" "
  assert.equal(pyRun('for i in range(1, 4): print(i, end="")'), '123');
  assert.equal(pyRun('for i in range(1, 4): print(i, end=" ")'), '1 2 3 ');
  // Q24: if x = 10: is SyntaxError
  assert.equal(pyRun('try:\n compile("if x = 10: pass", "<t>", "exec")\nexcept SyntaxError:\n print("SyntaxError")').trim(), 'SyntaxError');
});

test('page hygiene: zero C code, escaped pre.code, exact const Q MCQ format, balanced 6/6/6/6 answers', () => {
  assert.doesNotMatch(PAGE, /#include|printf\s*\(|scanf\s*\(|int\s+main\s*\(/, 'must contain zero C code');
  assert.doesNotMatch(PAGE, /\{\{/, 'must contain no double opening braces');
  for (const m of PAGE.matchAll(/<pre class="code">([\s\S]*?)<\/pre>/g)) {
    assert.doesNotMatch(m[1], /[<>"]/, 'pre.code blocks must escape <, >, "');
    assert.doesNotMatch(m[1], /&(?!lt;|gt;|amp;|quot;)/, 'pre.code blocks must escape &');
  }
  const m = PAGE.match(/const Q = \[([\s\S]*?)\n  \];\n  Scholar\.mcq\(Q\);/);
  assert.ok(m, 'MCQs must use exact const Q = [ ... \\n  ];\\n  Scholar.mcq(Q); format');

  // Extract answer indices via Function on just the Q array
  const Q = new Function('return [' + m[1] + '];')();
  assert.equal(Q.length, 24);
  const counts = [0, 0, 0, 0];
  Q.forEach((q, idx) => {
    assert.equal(q[1].length, 4, `MCQ #${idx + 1} has 4 options`);
    assert.ok([0, 1, 2, 3].includes(q[2]), `MCQ #${idx + 1} valid answer index`);
    assert.ok(q[3].length > 30, `MCQ #${idx + 1} has thorough explanation`);
    counts[q[2]]++;
  });
  assert.deepEqual(counts, [6, 6, 6, 6]);
});
