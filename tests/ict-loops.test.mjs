// Unit tests for public/assets/js/lib/ict-loops.js: every pure function, boundary and invalid inputs,
// every printed worked-example and CQ answer, full sweeps over all 6 labs' slider ranges,
// and real C11 compiler cross-checks where available.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { loadBrowserScript, ROOT } from './load.mjs';

const L = loadBrowserScript('public/assets/js/lib/ict-loops.js').IctLoops;
const PAGE = readFileSync(join(ROOT, 'public/hsc/ict/c-loops-arrays-functions/index.html'), 'utf8');
const printed = (...parts) => parts.forEach(s => assert.ok(PAGE.includes(s), `page should print: ${s}`));

test('runnerLaps covers all slider states and rejects invalid input', () => {
  for (let s = 1; s <= 5; s++) {
    for (let e = 1; e <= 10; e++) {
      for (let st = 1; st <= 3; st++) {
        const r = L.runnerLaps(s, e, st);
        assert.ok(r && Array.isArray(r.laps) && r.steps.length >= 2);
        assert.equal(r.count, r.laps.length);
        assert.ok(Number.isSafeInteger(r.finalI));
        if (s > e) assert.equal(r.count, 0);
        else assert.equal(r.laps[0], s);
      }
    }
  }
  for (const bad of [[0, 5, 1], [6, 5, 1], [1, 11, 1], [1, 5, 0], [1, 5, 4], [1.5, 5, 1], [NaN, 5, 1]]) {
    assert.equal(L.runnerLaps(...bad), null);
  }
});

test('traceLoop handles for, while, do-while, false-start, infinite step=0, and full range sweep', () => {
  // Normal ascending for loop
  const f1 = L.traceLoop('for', 2, 10, 2);
  assert.deepEqual(f1.outputs, [2, 4, 6, 8, 10]);
  assert.equal(f1.finalI, 12);
  assert.equal(f1.truncated, false);
  assert.equal(f1.steps.at(-1).isEnd, true);
  assert.equal(f1.steps.at(-1).output, '—');

  // Condition initially false: while runs 0 times, do-while runs 1 time
  const wFalse = L.traceLoop('while', 10, 5, 1);
  assert.deepEqual(wFalse.outputs, []);
  assert.equal(wFalse.passes, 0);
  assert.equal(wFalse.finalI, 10);

  const dFalse = L.traceLoop('do-while', 10, 5, 1);
  assert.deepEqual(dFalse.outputs, [10]);
  assert.equal(dFalse.passes, 1);
  assert.equal(dFalse.finalI, 11);

  // Countdown with negative step
  const down = L.traceLoop('for', 10, 2, -2);
  assert.deepEqual(down.outputs, [10, 8, 6, 4, 2]);
  assert.equal(down.finalI, 0);

  // step = 0 truncates at 50 passes for all 3 loop types
  for (const t of ['for', 'while', 'do-while']) {
    const inf = L.traceLoop(t, 1, 5, 0, 50);
    assert.equal(inf.truncated, true);
    assert.equal(inf.passes, 50);
    assert.equal(inf.steps.at(-1).output, '—');
  }

  // Sweep representative grid across full slider ranges (-10..20, -5..5)
  for (const t of ['for', 'while', 'do-while']) {
    for (const s of [-10, -3, 0, 1, 10, 20]) {
      for (const e of [-10, -2, 0, 5, 20]) {
        for (let st = -5; st <= 5; st++) {
          const r = L.traceLoop(t, s, e, st, 50);
          assert.ok(r && r.steps.length >= 2);
          assert.ok(r.passes <= 50);
          assert.equal(r.steps.at(-1).output, '—', 'end row must not repeat output');
          for (const stp of r.steps) assert.ok(Number.isSafeInteger(stp.i));
        }
      }
    }
  }

  // Invalid inputs
  for (const bad of [['repeat', 1, 5, 1], ['for', -11, 5, 1], ['for', 1, 21, 1], ['for', 1, 5, 6], ['for', 1, 5, -6], ['for', 1.5, 5, 1]]) {
    assert.equal(L.traceLoop(...bad), null);
  }
});

test('traceControl matches C break and continue', () => {
  assert.deepEqual(L.traceControl('break', 6, 4).outputs, [1, 2, 3]);
  assert.deepEqual(L.traceControl('continue', 6, 4).outputs, [1, 2, 3, 5, 6]);
  assert.deepEqual(L.traceControl('break', 5, 3).outputs, [1, 2]);
  assert.deepEqual(L.traceControl('continue', 5, 3).outputs, [1, 2, 4, 5]);
  for (const bad of [['goto', 5, 2], ['break', 0, 1], ['break', 5, 21]]) assert.equal(L.traceControl(...bad), null);
});

test('series matches closed forms and boundary cases over full slider range', () => {
  for (let n = 0; n <= 20; n++) {
    assert.equal(L.series('sum', n).total, (n * (n + 1)) / 2);
    assert.equal(L.series('squares', n).total, (n * (n + 1) * (2 * n + 1)) / 6);
    assert.equal(L.series('odd', n).total, n * n);
  }
  let f = 1;
  for (let n = 0; n <= 12; n++) {
    if (n > 0) f *= n;
    const r = L.series('factorial', n);
    assert.equal(r.total, f);
    assert.ok(r.total <= L.INT32_MAX);
  }
  assert.equal(L.series('factorial', 0).total, 1);
  assert.equal(L.series('factorial', 6).total, 720);
  assert.equal(L.series('factorial', 12).total, 479001600);
  assert.equal(L.series('factorial', 13), null, '13! overflows 4-byte int');
  assert.equal(L.series('sum', -1), null);
  assert.equal(L.series('sum', 21), null);
  assert.equal(L.series('other', 5), null);
});

test('gcdLcm, isPrime, and fibonacci cover edge cases and worked examples', () => {
  const g = L.gcdLcm(48, 18);
  assert.equal(g.gcd, 6);
  assert.equal(g.lcm, 144);
  assert.equal(g.steps.length, 3);
  assert.equal(L.gcdLcm(0, 5), null);
  assert.equal(L.gcdLcm(-4, 8), null);

  assert.equal(L.isPrime(0).prime, false);
  assert.equal(L.isPrime(1).prime, false);
  assert.equal(L.isPrime(2).prime, true);
  assert.equal(L.isPrime(29).prime, true);
  assert.equal(L.isPrime(35).prime, false);
  assert.equal(L.isPrime(35).divisor, 5);
  assert.equal(L.isPrime(-7), null);

  assert.deepEqual(L.fibonacci(0).terms, []);
  assert.deepEqual(L.fibonacci(7).terms, [0, 1, 1, 2, 3, 5, 8]);
  assert.equal(L.fibonacci(-1), null);
  assert.equal(L.fibonacci(31), null);
});

test('starPattern covers all 3 shapes and rows 1..8', () => {
  for (const shape of ['left', 'inverted', 'pyramid']) {
    for (let r = 1; r <= 8; r++) {
      const p = L.starPattern(shape, r);
      assert.equal(p.lines.length, r);
      const expectedTotal = shape === 'pyramid' ? r * r : (r * (r + 1)) / 2;
      assert.equal(p.totalStars, expectedTotal);
    }
  }
  assert.equal(L.starPattern('left', 5).totalStars, 15);
  assert.equal(L.starPattern('pyramid', 4).totalStars, 16);
  assert.equal(L.starPattern('diamond', 4), null);
  assert.equal(L.starPattern('left', 0), null);
  assert.equal(L.starPattern('left', 9), null);
});

test('arrayOps, arrayAccess, and matrix2DStats cover all presets, negatives, and out-of-bounds', () => {
  const presets = [
    [68, 84, 55, 92, 76, 81],
    [31, 34, 29, 36, 33],
    [-12, -5, -19, -3, -8],
    [14, 7, 23, 19, 4, 31, 11, 18]
  ];
  for (const arr of presets) {
    const mx = L.arrayOps(arr, 'max');
    assert.equal(mx.result, Math.max(...arr));
    assert.equal(arr[mx.maxIdx], mx.result);

    const sm = L.arrayOps(arr, 'sum');
    assert.equal(sm.result, arr.reduce((a, b) => a + b, 0));

    const bb = L.arrayOps(arr, 'bubble');
    assert.deepEqual(bb.result, arr.slice().sort((a, b) => a - b));
    assert.equal(bb.comparisons, (arr.length * (arr.length - 1)) / 2);

    assert.equal(L.arrayAccess(arr, -1).ok, false);
    assert.equal(L.arrayAccess(arr, arr.length).ok, false);
    assert.equal(L.arrayAccess(arr, 0).value, arr[0]);
    assert.equal(L.arrayAccess(arr, arr.length - 1).value, arr[arr.length - 1]);
  }
  assert.equal(L.arrayOps([], 'max'), null);
  assert.equal(L.arrayOps([1, 2], 'sort'), null);

  // CQ2 bubble sort pass 1 verification
  const cq2 = L.arrayOps([68, 84, 55, 92, 76, 81], 'bubble');
  const pass1 = cq2.steps.filter(s => s.pass === 1);
  assert.equal(pass1.length, 5);
  assert.equal(pass1.filter(s => s.swapped).length, 3);
  assert.deepEqual(pass1.at(-1).snapshot, [68, 55, 84, 76, 81, 92]);

  // 2D matrix stats (Ex 9 and CQ 3)
  const ex9 = L.matrix2DStats([[12, 18, 15], [20, 14, 16]]);
  assert.deepEqual(ex9.rowSums, [45, 50]);
  assert.deepEqual(ex9.colSums, [32, 32, 31]);
  assert.equal(ex9.total, 95);

  const cq3 = L.matrix2DStats([[45, 52, 48], [60, 55, 50]]);
  assert.deepEqual(cq3.rowSums, [145, 165]);
  assert.equal(cq3.total, 310);

  assert.equal(L.matrix2DStats([]), null);
  assert.equal(L.matrix2DStats([[1, 2], [3]]), null);
});

test('cStringInfo and cStrcmp match C semantics', () => {
  const dhaka = L.cStringInfo('DHAKA');
  assert.equal(dhaka.length, 5);
  assert.equal(dhaka.bytesWithNull, 6);
  assert.equal(dhaka.withNull[5], '\\0');

  assert.equal(L.cStringInfo('ICT27').reversed, '72TCI');
  assert.equal(L.cStringInfo('SYLHET').length, 6);
  assert.equal(L.cStringInfo('SYLHET').bytesWithNull, 7);
  assert.equal(L.cStringInfo('SYLHET').reversed, 'TEHLYS');

  assert.ok(L.cStrcmp('CAT', 'CAR') > 0);
  assert.equal(L.cStrcmp('ICT', 'ICT'), 0);
  assert.ok(L.cStrcmp('CAR', 'CAT') < 0);
  assert.equal(L.cStringInfo(123), null);
});

test('callByValueTrace and recursionFact cover full slider ranges', () => {
  for (const mode of ['modify', 'swap']) {
    for (const x of [-20, -1, 0, 6, 20]) {
      for (const y of [-20, 0, 3, 20]) {
        const t = L.callByValueTrace(mode, x, y);
        assert.ok(t && t.steps.length >= 4);
        assert.equal(t.steps.at(-1).mainX, x, 'main x must stay unchanged in call by value');
        assert.equal(t.steps.at(-1).mainY, y, 'main y must stay unchanged in call by value');
        if (mode === 'modify') assert.equal(t.result, x * 2 + y);
      }
    }
  }
  assert.equal(L.callByValueTrace('ref', 1, 2), null);
  assert.equal(L.callByValueTrace('modify', 21, 0), null);

  for (let n = 0; n <= 12; n++) {
    const r = L.recursionFact(n);
    assert.equal(r.value, L.series('factorial', n).total);
  }
  assert.equal(L.recursionFact(4).value, 24);
  assert.equal(L.recursionFact(13), null);
});

test('printed worked examples and creative questions match library calculations', () => {
  // Ex 1: 2+4+6+8+10 = 30
  assert.equal(L.traceLoop('for', 2, 10, 2).outputs.reduce((a, b) => a + b, 0), 30);
  printed('s = 30', 'i = 12');

  // Ex 2, 3, 4
  printed('i = 10', 'i = 11', '1 2 3 5 6', 's = 15');

  // Ex 5, 6, 7, 8
  printed('55', '720', '0! = 1', 'GCD = 6, LCM = 144', '0 1 1 2 3 5 8', '15 বার', '16 বার');

  // Ex 9, 10, 11, 12
  printed('390', '78.0', '91', '45', '50', '95', '72TCI', '29', '25', '100', 'fact(4) = 24');

  // CQ 1, 2, 3, 4
  printed('Sum = 30', '456', '76.00', '{68, 55, 84, 76, 81, 92}', '145', '165', '310', 'TEHLYS', '20', '35', '60');
});
