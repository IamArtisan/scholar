// Unit tests for public/assets/js/lib/ict-c.js: every function, boundary/invalid input,
// every printed worked-example and CQ number, full lab sweeps, and C11 cross-checks.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { loadBrowserScript, ROOT } from './load.mjs';

const L = loadBrowserScript('public/assets/js/lib/ict-c.js').IctC;
const PAGE = readFileSync(join(ROOT, 'public/hsc/ict/c-programming-basics/index.html'), 'utf8');
const printed = (...parts) => parts.forEach(s => assert.ok(PAGE.includes(s), `page should print: ${s}`));

test('fmtCFloat formats finite numbers like C %f and rejects invalid input', () => {
  assert.equal(L.fmtCFloat(0), '0.000000');
  assert.equal(L.fmtCFloat(-0), '0.000000');
  assert.equal(L.fmtCFloat(145.678, 2), '145.68');
  assert.equal(L.fmtCFloat(582.712, 2), '582.71');
  assert.equal(L.fmtCFloat(98.6, 2), '98.60');
  assert.equal(L.fmtCFloat(78.6666667, 2), '78.67');
  for (const bad of [NaN, Infinity, -Infinity, '3.14', null, undefined]) {
    assert.equal(L.fmtCFloat(bad), null);
  }
});

test('Hero block stack: all 64 combinations and invalid inputs', () => {
  const ids = L.BLOCKS.map(b => b.id);
  for (let mask = 0; mask < 64; mask++) {
    const present = {};
    ids.forEach((id, i) => { present[id] = Boolean(mask & (1 << i)); });
    const res = L.analyzeProgram(present);
    assert.ok(res && typeof res.ok === 'boolean');
    assert.ok(['ok', 'warn', 'error'].includes(res.status));
    assert.ok(Array.isArray(res.steps) && res.steps.length >= 2);
    assert.equal(res.lines.length, 6);
  }
  const allOn = Object.fromEntries(ids.map(id => [id, true]));
  const okRes = L.analyzeProgram(allOn);
  assert.equal(okRes.status, 'ok');
  assert.equal(okRes.output, 'Sum = 20');

  const noRet = Object.assign({}, allOn, { ret: false });
  assert.equal(L.analyzeProgram(noRet).status, 'warn');
  assert.equal(L.analyzeProgram(noRet).output, 'Sum = 20');

  for (const key of ['include', 'main', 'decl', 'semi', 'brace']) {
    const missing = Object.assign({}, allOn, { [key]: false });
    const r = L.analyzeProgram(missing);
    assert.equal(r.status, 'error');
    assert.equal(r.output, null);
  }
  for (const bad of [null, undefined, {}, { include: true }, { include: 1, main: true, decl: true, semi: true, ret: true, brace: true }]) {
    assert.equal(L.analyzeProgram(bad), null);
  }
});

test('Memory boxes: int, float, double, char and invalid inputs', () => {
  const i1 = L.inspectType('int', 7.9);
  assert.equal(i1.stored, 7);
  assert.equal(i1.truncated, true);
  assert.equal(i1.byteCells.length, 4);

  const i2 = L.inspectType('int', -7.9);
  assert.equal(i2.stored, -7);
  assert.equal(i2.truncated, true);

  const i3 = L.inspectType('int', 0);
  assert.equal(i3.stored, 0);
  assert.equal(i3.truncated, false);

  const f1 = L.inspectType('float', 3.14);
  assert.equal(f1.byteCells.length, 4);
  assert.equal(f1.printfOut.endsWith('| 3.14'), true);

  assert.equal(L.inspectType('float', 12).decl, 'float y = 12.0f;'); // 12f does not compile
  assert.equal(L.inspectType('float', -0.5).decl, 'float y = -0.5f;');
  assert.equal(L.evalExpression('castDiv', 0, -5).formatted, '-0.000000'); // as printed by gcc

  const d1 = L.inspectType('double', 145.678);
  assert.equal(d1.byteCells.length, 8);
  assert.equal(d1.printfOut, '145.678000 | 145.68');

  for (let code = 32; code <= 126; code++) {
    const ch = String.fromCharCode(code);
    const c1 = L.inspectType('char', ch);
    assert.equal(c1.ascii, code);
    assert.equal(c1.stored, ch);
    assert.equal(c1.byteCells.length, 1);
    assert.equal(c1.binary.length, 8);
    assert.equal(L.inspectType('char', code).stored, ch);
  }

  assert.equal(L.inspectType('char', 'A').ascii, 65);
  assert.equal(L.inspectType('char', 'A').binary, '01000001');

  for (const [t, v] of [
    ['unknown', 5],
    ['int', NaN],
    ['int', Infinity],
    ['int', 3000000000],
    ['float', '3.14'],
    ['char', ''],
    ['char', 'AB'],
    ['char', 31],
    ['char', 127]
  ]) {
    assert.equal(L.inspectType(t, v), null);
  }
});

test('C integer division and modulo follow C99/C11 truncation toward zero', () => {
  assert.equal(L.cDiv(7, 2), 3);
  assert.equal(L.cDiv(-7, 2), -3);
  assert.equal(L.cDiv(7, -2), -3);
  assert.equal(L.cDiv(-7, -2), 3);
  assert.equal(L.cMod(7, 2), 1);
  assert.equal(L.cMod(-7, 2), -1);
  assert.equal(L.cMod(7, -2), 1);
  assert.equal(L.cMod(-7, -2), -1);
  assert.equal(L.cDiv(5, 0), null);
  assert.equal(L.cMod(5, 0), null);
  assert.equal(L.cDiv(5.5, 2), null);
  assert.equal(L.cMod(5, 2.5), null);

  for (let a = -20; a <= 20; a++) {
    for (let b = -20; b <= 20; b++) {
      if (b === 0) {
        assert.equal(L.cDiv(a, b), null);
        assert.equal(L.cMod(a, b), null);
      } else {
        const q = L.cDiv(a, b);
        const r = L.cMod(a, b);
        assert.equal(q * b + r, a);
        assert.ok(Math.abs(r) < Math.abs(b));
        if (r !== 0) assert.equal(Math.sign(r), Math.sign(a));
      }
    }
  }
});

test('Expression evaluator full sweep across a, b in [-20, 20] for all 10 expressions', () => {
  assert.equal(L.EXPRESSIONS.length, 10);
  for (const e of L.EXPRESSIONS) {
    for (let a = -20; a <= 20; a++) {
      for (let b = -20; b <= 20; b++) {
        const res = L.evalExpression(e.id, a, b);
        assert.ok(res !== null);
        assert.ok(Array.isArray(res.steps) && res.steps.length >= 1);
        assert.ok(typeof res.formatted === 'string' && !res.formatted.includes('NaN') && !res.formatted.includes('undefined'));
        if (b === 0 && (e.id === 'intDiv' || e.id === 'mod' || e.id === 'castDiv')) {
          assert.equal(res.ok, false);
          assert.equal(res.result, null);
        } else {
          assert.equal(res.ok, true);
          assert.ok(Number.isFinite(res.result));
        }
      }
    }
  }
  assert.equal(L.evalExpression('mulAdd', 4, 3).result, 10);
  assert.equal(L.evalExpression('parenMul', 4, 3).result, 14);
  assert.equal(L.evalExpression('mixArith', 10, 7).result, 12);
  assert.equal(L.evalExpression('ternary', -9, 0).result, 9);
  assert.equal(L.evalExpression('ternary', 9, 0).result, 9);
  assert.equal(L.evalExpression('relAnd', 5, 2).result, 1);
  assert.equal(L.evalExpression('relAnd', 2, 5).result, 0);

  for (const [id, a, b] of [['bad', 1, 2], ['mulAdd', 21, 0], ['mulAdd', 0, -21], ['mulAdd', 1.5, 2], ['mulAdd', NaN, 2]]) {
    assert.equal(L.evalExpression(id, a, b), null);
  }
});

test('Grade ladder full sweep 0..100 for correct and wrong order', () => {
  const expected = m => (m >= 80 ? 'A+' : m >= 70 ? 'A' : m >= 60 ? 'A-' : m >= 50 ? 'B' : m >= 40 ? 'C' : m >= 33 ? 'D' : 'F');
  for (let m = 0; m <= 100; m++) {
    const ok = L.gradeMarks(m, false);
    assert.equal(ok.grade, expected(m));
    assert.equal(ok.bugDetected, false);
    assert.equal(ok.checks.length, 7);

    const bad = L.gradeMarks(m, true);
    assert.equal(bad.grade, m >= 33 ? 'D' : 'F');
    assert.equal(bad.bugDetected, m >= 40);
  }
  for (const bad of [-1, 101, 50.5, NaN, '80']) {
    assert.equal(L.gradeMarks(bad, false), null);
  }
  assert.equal(L.gradeMarks(50, 'false'), null);
});

test('Flowchart runner: largest3, evenOdd (-99..99), leapYear (1900..2100)', () => {
  // largest3 cases including ties and boundaries
  for (const [a, b, c] of [[15, 42, 27], [15, 15, 10], [-99, -99, -99], [99, 0, -99], [10, 20, 30], [30, 20, 10]]) {
    const r = L.runFlowchart('largest3', { a, b, c });
    assert.equal(r.result, Math.max(a, b, c));
    assert.equal(r.finalOutput, `Max = ${Math.max(a, b, c)}`);
    assert.equal(r.steps.at(-1).node, 'end');
    assert.equal(r.steps.at(-1).output, '—', 'End row must not repeat output');
  }

  // evenOdd full sweep -99..99
  for (let n = -99; n <= 99; n++) {
    const r = L.runFlowchart('evenOdd', { n });
    assert.equal(r.result, n % 2 === 0);
    assert.equal(r.finalOutput, n % 2 === 0 ? 'Even' : 'Odd');
    assert.equal(r.steps.at(-1).output, '—');
  }

  // leapYear full sweep 1900..2100
  for (let y = 1900; y <= 2100; y++) {
    const r = L.runFlowchart('leapYear', { y });
    const leap = (y % 400 === 0) || (y % 4 === 0 && y % 100 !== 0);
    assert.equal(r.result, leap);
    assert.equal(L.isLeapYear(y), leap);
    assert.equal(r.finalOutput, leap ? 'Leap Year' : 'Not Leap Year');
    assert.equal(r.steps.at(-1).output, '—');
  }
  assert.equal(L.isLeapYear(1900), false);
  assert.equal(L.isLeapYear(2000), true);
  assert.equal(L.isLeapYear(2024), true);
  assert.equal(L.isLeapYear(2027), false);
  assert.equal(L.isLeapYear(2100), false);

  // Invalid inputs
  assert.equal(L.runFlowchart('largest3', { a: 100, b: 0, c: 0 }), null);
  assert.equal(L.runFlowchart('evenOdd', { n: -100 }), null);
  assert.equal(L.runFlowchart('leapYear', { y: 1899 }), null);
  assert.equal(L.runFlowchart('leapYear', { y: 2101 }), null);
  assert.equal(L.runFlowchart('unknown', { n: 1 }), null);
  assert.equal(L.isLeapYear(0), null);
  assert.equal(L.largestOfThree(1, NaN, 3), null);
  assert.equal(L.isEven(2.5), null);
  assert.equal(L.celsiusToFahrenheit(NaN), null);
});

test('switch-case fall-through helper matches real C behavior', () => {
  assert.deepEqual(L.switchDemo(2, true), ['Two']);
  assert.deepEqual(L.switchDemo(2, false), ['Two', 'Three', 'Other']);
  assert.deepEqual(L.switchDemo(1, false), ['One', 'Two', 'Three', 'Other']);
  assert.deepEqual(L.switchDemo(9, true), ['Other']);
  assert.equal(L.switchDemo(1.5, true), null);
  assert.equal(L.switchDemo(2, 'no'), null);
});

test('Worked examples and CQ numbers printed on the page match library calculations', () => {
  // Ex 3: 'A' (65) + 3 = 'D' (68)
  assert.equal('A'.charCodeAt(0), 65);
  assert.equal(String.fromCharCode(65 + 3), 'D');
  printed('A (65), D (68)');

  // Ex 4: price = 145.678, qty = 4 -> 582.71
  assert.equal(L.fmtCFloat(145.678, 2), '145.68');
  assert.equal(L.fmtCFloat(4 * 145.678, 2), '582.71');
  printed('qty=    4 price=145.68 total=582.71');

  // Ex 5: C = 37.0 -> F = 98.60 (wrong 69.00)
  assert.equal(L.fmtCFloat(L.celsiusToFahrenheit(37.0), 2), '98.60');
  assert.equal(L.fmtCFloat(L.cDiv(9, 5) * 37.0 + 32, 2), '69.00');
  printed('98.60', '69.00');

  // Ex 6 & CQ 1: (75 + 82 + 79) = 236 -> int 78, float 78.67, Grade A
  assert.equal(75 + 82 + 79, 236);
  assert.equal(L.cDiv(236, 3), 78);
  assert.equal(L.fmtCFloat(236 / 3.0, 2), '78.67');
  assert.equal(L.gradeMarks(78, false).grade, 'A');
  printed('78.67', '236 / 3 = 78', '-7 / 2 = -3', '-7 % 2 = -1');

  // Ex 7: ++x + 2 = 8, y++ + 2 = 7, 10 + 7/2 - 10%3 = 12
  assert.equal(L.evalExpression('mixArith', 10, 7).result, 12);
  printed('p1 = 8, x = 6', 'p2 = 7, y = 6', '10 + 3 - 1 = 12');

  // Ex 8 & CQ 3: 1900 not leap, 2000 leap
  assert.equal(L.isLeapYear(1900), false);
  assert.equal(L.isLeapYear(2000), true);
  printed('1900 % 400 = 300', '2000 % 400 = 0');

  // Ex 9: switch fall-through
  assert.deepEqual(L.switchDemo(2, false), ['Two', 'Three', 'Other']);
  printed('Two', 'Three', 'Other');

  // Ex 10 & CQ 2: largest(15, 15, 10) = 15
  assert.equal(L.largestOfThree(15, 15, 10), 15);
  printed('Max = 15');
});
