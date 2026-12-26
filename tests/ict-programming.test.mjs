// Unit tests for public/assets/js/lib/ict-programming.js: every function (normal, boundary, invalid),
// full sweeps of every lab's reachable states, printed truth tables, worked examples, CQs and MCQs.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { loadBrowserScript, ROOT } from './load.mjs';

const P = loadBrowserScript('public/assets/js/lib/ict-programming.js').IctProgramming;
const PAGE = readFileSync(join(ROOT, 'public/hsc/ict/programming-basics/index.html'), 'utf8');
const printed = (...parts) => parts.forEach(s => assert.ok(PAGE.includes(s), `page should print: ${s}`));

function permutations(arr) {
  if (arr.length <= 1) return [arr.slice()];
  const out = [];
  for (let i = 0; i < arr.length; i++) {
    const rest = arr.slice(0, i).concat(arr.slice(i + 1));
    for (const p of permutations(rest)) out.push([arr[i], ...p]);
  }
  return out;
}

test('tea robot: all 120 permutations are valid, deterministic and physically consistent', () => {
  const perms = permutations(P.TEA_DEFAULT_ORDER);
  assert.equal(perms.length, 120);
  let okCount = 0;
  for (const order of perms) {
    const res = P.simulateTea(order);
    assert.ok(res && Array.isArray(res.steps) && res.steps.length === 5);
    const idx = id => order.indexOf(id);
    const expectedOk = idx('fill') < idx('boil') && idx('boil') < idx('pour') && idx('pour') < idx('serve') && idx('cup') < idx('serve');
    assert.equal(res.ok, expectedOk, `order ${order.join(',')}`);
    if (res.ok) okCount++;
    else {
      assert.ok(res.failedAt >= 0 && res.failedAt < 5);
      assert.ok(res.errorCode && res.errorText.length > 0);
      assert.equal(res.steps[res.failedAt].status, 'fail');
      for (let k = res.failedAt + 1; k < 5; k++) assert.equal(res.steps[k].status, 'skipped');
    }
  }
  // fill < boil < pour < serve leaves 4 slots for cup before serve -> 4 valid orders
  assert.equal(okCount, 4);
  assert.equal(P.simulateTea(P.TEA_PRESETS.correct.order).ok, true);
  assert.equal(P.simulateTea(P.TEA_PRESETS.coldPour.order).errorCode, 'cold-pour');
  assert.equal(P.simulateTea(P.TEA_PRESETS.dryBoil.order).errorCode, 'dry-kettle');
  assert.equal(P.simulateTea(P.TEA_PRESETS.dryServe.order).errorCode, 'dry-serve');
  // invalid inputs
  for (const bad of [null, [], ['fill'], ['fill', 'fill', 'boil', 'cup', 'pour'], ['fill', 'boil', 'cup', 'pour', 'unknown']]) {
    assert.equal(P.simulateTea(bad), null);
  }
});

test('Python 3 arithmetic primitives: pyDiv, pyFloorDiv, pyMod, pyFormat', () => {
  assert.equal(P.pyDiv(7, 2), 3.5);
  assert.equal(P.pyDiv(8, 2), 4);
  assert.equal(P.pyFormat(P.pyDiv(8, 2), 'float'), '4.0');
  assert.equal(P.pyFormat(P.pyDiv(0, -2), 'float'), '-0.0');
  assert.equal(P.pyFormat(P.pyDiv(0, 2), 'float'), '0.0');
  assert.equal(P.pyFloorDiv(7, 2), 3);
  assert.equal(P.pyFloorDiv(-7, 2), -4);
  assert.equal(P.pyFloorDiv(7, -2), -4);
  assert.equal(P.pyFloorDiv(-7, -2), 3);
  assert.equal(P.pyMod(7, 2), 1);
  assert.equal(P.pyMod(-7, 2), 1);
  assert.equal(P.pyMod(7, -2), -1);
  assert.equal(P.pyMod(-7, -2), -1);
  assert.equal(P.pyMod(0, -2), 0);
  assert.ok(!Object.is(P.pyMod(0, -2), -0));
  assert.ok(!Object.is(P.pyFloorDiv(0, -2), -0));

  // Python invariant a == (a // b) * b + (a % b) for all a, b in [-20, 20], b != 0
  for (let a = -20; a <= 20; a++) {
    for (let b = -20; b <= 20; b++) {
      if (b === 0) {
        assert.equal(P.pyDiv(a, 0), null);
        assert.equal(P.pyFloorDiv(a, 0), null);
        assert.equal(P.pyMod(a, 0), null);
      } else {
        const q = P.pyFloorDiv(a, b);
        const r = P.pyMod(a, b);
        assert.equal(q * b + r, a);
        assert.ok(b > 0 ? (r >= 0 && r < b) : (r <= 0 && r > b));
      }
    }
  }
  for (const bad of [[1.5, 2], [2, 1.5], [NaN, 2], [2, Infinity], ['2', 2]]) {
    assert.equal(P.pyDiv(bad[0], bad[1]), null);
    assert.equal(P.pyFloorDiv(bad[0], bad[1]), null);
    assert.equal(P.pyMod(bad[0], bad[1]), null);
  }
  assert.equal(P.pyFormat(Infinity, 'float'), null);
  assert.equal(P.pyFormat(NaN, 'float'), null);
  assert.equal(P.pyFormat(1, 'unknown'), null);
});

test('expression evaluator: full sweep of all 10 expressions across a, b in [-20, 20]', () => {
  assert.equal(P.EXPRESSIONS.length, 10);
  let totalChecked = 0;
  for (const expr of P.EXPRESSIONS) {
    for (let a = -20; a <= 20; a++) {
      for (let b = -20; b <= 20; b++) {
        const ev = P.evalExpression(expr.id, a, b);
        assert.ok(ev, `${expr.id}(${a},${b})`);
        assert.ok(ev.steps.length >= 1);
        for (const st of ev.steps) {
          assert.ok(typeof st.display === 'string' && !/NaN|Infinity|undefined/.test(st.display));
          if (typeof st.value === 'number') assert.ok(Number.isFinite(st.value));
        }
        if ((expr.id === 'true_div' || expr.id === 'floor_div' || expr.id === 'modulo') && b === 0) {
          assert.equal(ev.error, 'ZeroDivisionError');
          assert.equal(ev.result, null);
        } else {
          assert.equal(ev.error, null);
          assert.ok(ev.result && typeof ev.result.display === 'string');
          assert.ok(!/NaN|Infinity|undefined/.test(ev.result.display));
        }
        totalChecked++;
      }
    }
  }
  assert.equal(totalChecked, 10 * 41 * 41);

  // Spot-check critical Python 3 edge cases
  assert.deepEqual(P.evalExpression('true_div', 7, 2).result, { value: 3.5, type: 'float', display: '3.5' });
  assert.deepEqual(P.evalExpression('true_div', 8, 2).result, { value: 4, type: 'float', display: '4.0' });
  assert.deepEqual(P.evalExpression('floor_div', 7, 2).result, { value: 3, type: 'int', display: '3' });
  assert.deepEqual(P.evalExpression('floor_div', -7, 2).result, { value: -4, type: 'int', display: '-4' });
  assert.deepEqual(P.evalExpression('modulo', -7, 2).result, { value: 1, type: 'int', display: '1' });
  assert.deepEqual(P.evalExpression('right_pow', 0, 0).result, { value: 512, type: 'int', display: '512' });
  assert.deepEqual(P.evalExpression('chained_cmp', 5, 0).result, { value: true, type: 'bool', display: 'True' });
  assert.deepEqual(P.evalExpression('chained_cmp', 0, 0).result, { value: false, type: 'bool', display: 'False' });
  assert.deepEqual(P.evalExpression('chained_cmp', 10, 0).result, { value: false, type: 'bool', display: 'False' });
  assert.deepEqual(P.evalExpression('add_mul', 3, 4).result, { value: 11, type: 'int', display: '11' });
  assert.deepEqual(P.evalExpression('paren_mul', 3, 4).result, { value: 14, type: 'int', display: '14' });
  assert.deepEqual(P.evalExpression('logic_and', 5, 4).result, { value: true, type: 'bool', display: 'True' });
  assert.deepEqual(P.evalExpression('logic_not_or', 5, 5).result, { value: false, type: 'bool', display: 'False' });
  assert.deepEqual(P.evalExpression('logic_not_or', 15, 15).result, { value: true, type: 'bool', display: 'True' });

  // Invalid inputs
  assert.equal(P.evalExpression('unknown', 1, 2), null);
  assert.equal(P.evalExpression('add_mul', -21, 0), null);
  assert.equal(P.evalExpression('add_mul', 21, 0), null);
  assert.equal(P.evalExpression('add_mul', 0, 21), null);
  assert.equal(P.evalExpression('add_mul', 1.5, 2), null);
  assert.equal(P.evalExpression('add_mul', NaN, 2), null);
});

test('flowchart runner: full sweeps across -99..99 with valid lines and no hidden tie-breaking', () => {
  assert.equal(P.FLOWCHART_PROBLEMS.length, 3);
  const lineCount = Object.fromEntries(P.FLOWCHART_PROBLEMS.map(pr => [pr.id, pr.codeLines.length]));

  // Parity: all 199 integers -99..99
  for (let n = -99; n <= 99; n++) {
    const r = P.runFlowchart('parity', { n });
    assert.ok(r && r.steps.length === 6);
    assert.equal(r.isEven, n % 2 === 0);
    assert.equal(r.rem, ((n % 2) + 2) % 2);
    assert.equal(r.output, n % 2 === 0 ? 'জোড়' : 'বিজোড়');
    for (const s of r.steps) {
      for (const ln of s.pyLines) assert.ok(ln >= 1 && ln <= lineCount.parity);
    }
  }
  assert.equal(P.runFlowchart('parity', { n: 0 }).output, 'জোড়');
  assert.equal(P.runFlowchart('parity', { n: -7 }).output, 'বিজোড়');
  assert.equal(P.runFlowchart('parity', { n: -7 }).rem, 1);

  // Rectangle & max2: dense grid including -99, -1, 0, 1, 99 and equal pairs
  const sample = [-99, -50, -14, -9, -1, 0, 1, 7, 10, 12, 18, 25, 99];
  for (const x of sample) {
    for (const y of sample) {
      const rect = P.runFlowchart('rect', { length: x, width: y });
      assert.ok(rect);
      if (x > 0 && y > 0) {
        assert.equal(rect.valid, true);
        assert.equal(rect.output, `ক্ষেত্রফল = ${x * y}`);
        assert.equal(rect.steps.length, 6);
      } else {
        assert.equal(rect.valid, false);
        assert.equal(rect.output, 'দৈর্ঘ্য ও প্রস্থ ধনাত্মক হতে হবে');
        assert.equal(rect.steps.length, 5);
      }
      for (const s of rect.steps) for (const ln of s.pyLines) assert.ok(ln >= 1 && ln <= lineCount.rect);

      const mx = P.runFlowchart('max2', { a: x, b: y });
      assert.ok(mx);
      if (x > y) { assert.equal(mx.branch, 'a'); assert.equal(mx.output, `বড় সংখ্যা = ${x}`); }
      else if (y > x) { assert.equal(mx.branch, 'b'); assert.equal(mx.output, `বড় সংখ্যা = ${y}`); }
      else { assert.equal(mx.branch, 'eq'); assert.equal(mx.output, 'দুটি সংখ্যা সমান'); }
      for (const s of mx.steps) for (const ln of s.pyLines) assert.ok(ln >= 1 && ln <= lineCount.max2);
    }
  }

  // Invalid inputs
  assert.equal(P.runFlowchart('unknown', { n: 1 }), null);
  assert.equal(P.runFlowchart('rect', null), null);
  assert.equal(P.runFlowchart('rect', { length: 100, width: 5 }), null);
  assert.equal(P.runFlowchart('rect', { length: -100, width: 5 }), null);
  assert.equal(P.runFlowchart('max2', { a: 1.5, b: 2 }), null);
  assert.equal(P.runFlowchart('parity', { n: 100 }), null);
});

test('type casting and concat-vs-add match Python 3 rules', () => {
  // str
  assert.deepEqual(P.castInput('5', 'str').display, '"5"');
  assert.deepEqual(P.castInput('', 'str').display, '""');

  // int
  assert.equal(P.castInput('5', 'int').value, 5);
  assert.equal(P.castInput(' -12 ', 'int').value, -12);
  assert.equal(P.castInput('0', 'int').value, 0);
  assert.equal(P.castInput('3.5', 'int').ok, false);
  assert.equal(P.castInput('3.5', 'int').error, 'ValueError');
  assert.equal(P.castInput('abc', 'int').error, 'ValueError');
  assert.equal(P.castInput('', 'int').error, 'ValueError');
  // Whole numbers of any length stay exact, as in Python
  assert.equal(P.castInput('9'.repeat(24), 'int').display, '9'.repeat(24));
  assert.equal(P.compareConcatVsAdd('9'.repeat(24), '1').numeric.display, '1' + '0'.repeat(24));
  // Python also reads Bengali digits and an underscore between digits
  assert.equal(P.castInput('৫', 'int').value, 5);
  assert.equal(P.castInput('-১২.৫', 'float').display, '-12.5');
  assert.equal(P.castInput('1_000', 'int').value, 1000);
  for (const bad of ['_1', '1_', '1__0', '+-5', '5 5']) assert.equal(P.castInput(bad, 'int').error, 'ValueError');
  assert.equal(P.castInput('a'.repeat(40), 'str').ok, true);
  assert.equal(P.castInput('a'.repeat(41), 'str'), null);

  // float
  assert.equal(P.castInput('3.5', 'float').value, 3.5);
  assert.equal(P.castInput('12', 'float').display, '12.0');
  assert.equal(P.castInput('-0.75', 'float').value, -0.75);
  assert.equal(P.castInput('abc', 'float').error, 'ValueError');
  assert.equal(P.castInput('', 'float').error, 'ValueError');
  // Expected texts are real Python 3.13 output of repr(float(...))
  for (const [raw, shown] of [
    ['1e400', 'inf'], ['-inf', '-inf'], ['nan', 'nan'], ['0.00001', '1e-05'], ['0.0001', '0.0001'], ['1e16', '1e+16'],
    ['1e15', '1000000000000000.0'], ['123456789012345678', '1.2345678901234568e+17'], ['2.3333333333333335', '2.3333333333333335'], ['-0', '-0.0']
  ]) {
    const r = P.castInput(raw, 'float');
    assert.equal(r.ok, true);
    assert.equal(r.display, shown);
    assert.ok(r.value === null || Number.isFinite(r.value));
  }
  assert.equal(P.compareConcatVsAdd('0.1', '0.2').numeric.display, '0.30000000000000004');
  assert.equal(P.evalExpression('true_div', 7, 3).result.display, '2.3333333333333335');

  // bool
  assert.equal(P.castInput('', 'bool').value, false);
  assert.equal(P.castInput('', 'bool').display, 'False');
  assert.equal(P.castInput('False', 'bool').value, true);
  assert.equal(P.castInput('False', 'bool').display, 'True');
  assert.equal(P.castInput('0', 'bool').value, true);
  assert.equal(P.castInput(' ', 'bool').value, true);

  // concat vs add
  const c5 = P.compareConcatVsAdd('5', '5');
  assert.equal(c5.concat.display, '"55"');
  assert.equal(c5.numeric.display, '10');
  assert.equal(c5.numeric.type, 'int');
  const cf = P.compareConcatVsAdd('3.5', '1.5');
  assert.equal(cf.concat.display, '"3.51.5"');
  assert.equal(cf.numeric.display, '5.0');
  assert.equal(cf.numeric.type, 'float');
  const ce = P.compareConcatVsAdd('abc', '5');
  assert.equal(ce.numeric.ok, false);

  // invalid calls
  assert.equal(P.castInput(123, 'int'), null);
  assert.equal(P.castInput('5', 'list'), null);
  assert.equal(P.compareConcatVsAdd(5, '5'), null);
});

test('identifier checker validates all 35 Python 3 keywords and naming rules', () => {
  assert.equal(P.checkIdentifier('নাম').reason, 'non-english');
  assert.equal(P.checkIdentifier('total@').reason, 'bad-char');
  assert.equal(P.PYTHON_KEYWORDS.length, 35);
  for (const kw of P.PYTHON_KEYWORDS) {
    const r = P.checkIdentifier(kw);
    assert.equal(r.valid, false, `keyword ${kw} must be invalid`);
    assert.equal(r.reason, 'keyword');
  }
  for (const ok of ['_roll', 'total_marks', 'Age', 'student_age', '_score', 'x1', '_2marks']) {
    const r = P.checkIdentifier(ok);
    assert.equal(r.valid, true, ok);
    assert.equal(r.warning, null);
  }
  assert.equal(P.checkIdentifier('2marks').reason, 'starts-digit');
  assert.equal(P.checkIdentifier('3rd_term').reason, 'starts-digit');
  assert.equal(P.checkIdentifier('total-bill').reason, 'bad-char');
  assert.equal(P.checkIdentifier('student-id').reason, 'bad-char');
  assert.equal(P.checkIdentifier('my score').reason, 'space');
  assert.equal(P.checkIdentifier('').reason, 'empty');
  // builtin shadowing warning
  const pWarn = P.checkIdentifier('print');
  assert.equal(pWarn.valid, true);
  assert.equal(pWarn.warning, 'builtin');
  // invalid call
  assert.equal(P.checkIdentifier(123), null);
  assert.equal(P.checkIdentifier('a'.repeat(41)), null);
});

test('logical truth table matches the printed #logicTT table row by row', () => {
  const andTT = P.logicalTruthTable('and');
  const orTT = P.logicalTruthTable('or');
  const notTT = P.logicalTruthTable('not');
  assert.equal(andTT.length, 4);
  assert.equal(orTT.length, 4);
  assert.equal(notTT.length, 2);
  assert.equal(P.logicalTruthTable('xor'), null);

  const table = PAGE.match(/<table class="t c" id="logicTT">([\s\S]*?)<\/table>/)[1];
  const rows = [...table.matchAll(/<tr>((?:<td class="mono">(?:True|False)<\/td>)+)<\/tr>/g)]
    .map(m => m[1].match(/True|False/g).map(s => s === 'True'));
  assert.equal(rows.length, 4);
  rows.forEach(([p, q, pAndQ, pOrQ, notP], i) => {
    assert.deepEqual([p, q], andTT[i].in);
    assert.equal(pAndQ, andTT[i].out);
    assert.equal(pOrQ, orTT[i].out);
    assert.equal(notP, !p);
  });
});

test('every worked example, CQ and code-based MCQ number printed on the page is verified', () => {
  // Worked example 3: 60 * 5 = 300, 10% discount = 30.0, final = 270.0
  assert.equal(60 * 5, 300);
  assert.equal(300 * 10 / 100, 30);
  assert.equal(300 - 30, 270);
  printed('60 * 5 = 300', '300 - 30.0 = 270.0');

  // Worked example 4: triangle area 0.5 * 12 * 7 = 42.0
  assert.equal(0.5 * 12 * 7, 42);
  printed('area = 0.5 * 12 * 7 = 42.0');

  // Worked example 5: max2(-14, -9) = -9
  assert.equal(P.runFlowchart('max2', { a: -14, b: -9 }).output, 'বড় সংখ্যা = -9');
  printed('বড় সংখ্যা = -9');

  // Worked example 6: identifier validity
  assert.equal(P.checkIdentifier('_roll').valid, true);
  assert.equal(P.checkIdentifier('3rd_term').valid, false);
  assert.equal(P.checkIdentifier('total_marks').valid, true);
  assert.equal(P.checkIdentifier('for').valid, false);
  assert.equal(P.checkIdentifier('student-id').valid, false);
  assert.equal(P.checkIdentifier('Age').valid, true);
  printed('বৈধ: _roll, total_marks, Age · অবৈধ: 3rd_term, for, student-id');

  // Worked example 8: "15" + "25" -> "1525", int sum -> 40, int("7.5") -> ValueError
  const ex8 = P.compareConcatVsAdd('15', '25');
  assert.equal(ex8.concat.display, '"1525"');
  assert.equal(ex8.numeric.display, '40');
  assert.equal(P.castInput('7.5', 'int').error, 'ValueError');
  assert.equal(Math.trunc(P.castInput('7.5', 'float').value), 7);
  printed('&quot;1525&quot;', '15 + 25 = 40', 'int(float(&quot;7.5&quot;)) = 7');

  // Worked example 9: -7//2=-4, -7%2=1, 7/2=3.5, 8/2=4.0, 2**3**2=512
  assert.equal(P.evalExpression('floor_div', -7, 2).result.display, '-4');
  assert.equal(P.evalExpression('modulo', -7, 2).result.display, '1');
  assert.equal(P.evalExpression('true_div', 7, 2).result.display, '3.5');
  assert.equal(P.evalExpression('true_div', 8, 2).result.display, '4.0');
  assert.equal(P.evalExpression('right_pow', 0, 0).result.display, '512');
  printed('-4 (int), 1 (int), 3.5 (float), 4.0 (float), 512 (int)');

  // Worked example 10: a = 6, b = -3 -> 0 < a < 10 and not (b > 0) = True
  assert.equal(P.evalExpression('chained_cmp', 6, 0).result.value && !(-3 > 0), true);
  printed('True (bool)');

  // CQ 2: (180, 3) -> 540, 54.0, 486.0; (200, 2) -> 400, 0, 400
  assert.equal(180 * 3, 540);
  assert.equal(540 * 0.10, 54);
  assert.equal(540 - 54, 486);
  assert.equal(200 * 2, 400);
  printed('486.0 টাকা (ছাড় 54.0)', 'দ্বিতীয় ক্রয়ে 400 টাকা (ছাড় 0)');

  // CQ 3: "75"+"80"="7580", 75+80=155, avg=77.5; 82.5+77.5=160.0, avg=80.0
  const cq3a = P.compareConcatVsAdd('75', '80');
  assert.equal(cq3a.concat.display, '"7580"');
  assert.equal(cq3a.numeric.value, 155);
  assert.equal(P.pyFormat(P.pyDiv(155, 2), 'float'), '77.5');
  const cq3b = P.compareConcatVsAdd('82.5', '77.5');
  assert.equal(cq3b.numeric.display, '160.0');
  assert.equal(P.pyFormat(cq3b.numeric.value / 2, 'float'), '80.0');
  assert.equal(P.castInput('82.5', 'int').error, 'ValueError');
  assert.equal(P.castInput('False', 'bool').value, true);
  printed('মোট 155 (int), গড় 77.5 (float)', 'মোট 160.0 (float), গড় 80.0 (float)');

  // CQ 4: x = -13, y = 4, z = 2
  assert.equal(P.evalExpression('true_div', -13, 4).result.display, '-3.25');
  assert.equal(P.evalExpression('floor_div', -13, 4).result.display, '-4');
  assert.equal(P.evalExpression('modulo', -13, 4).result.display, '3');
  assert.equal(P.evalExpression('right_pow', 0, 0).result.display, '512');
  assert.equal(P.evalExpression('chained_cmp', 4, 0).result.value && !(-13 > 0), true);
  assert.equal(P.evalExpression('true_div', -13, 0).error, 'ZeroDivisionError');
  assert.equal(P.evalExpression('floor_div', -13, 0).error, 'ZeroDivisionError');
  assert.equal(P.evalExpression('modulo', -13, 0).error, 'ZeroDivisionError');
  printed('-3.25 (float), -4 (int), 3 (int), 512 (int)');

  // Code-based MCQs
  assert.equal(P.compareConcatVsAdd('8', '4').concat.display, '"84"');
  assert.equal(P.castInput('3.5', 'int').error, 'ValueError');
  assert.equal(P.castInput('False', 'bool').display, 'True');
  assert.equal(P.castInput('', 'bool').display, 'False');
  assert.equal(P.evalExpression('true_div', 8, 2).result.display, '4.0');
  assert.equal(P.evalExpression('floor_div', 10, 0).error, 'ZeroDivisionError');
  assert.equal(P.evalExpression('chained_cmp', 5, 0).result.display, 'True');
  assert.equal((3 + 4 * 2 === 14) || !(5 > 2), false);
});
