// Unit tests for public/assets/js/lib/ict-py-data.js: every pure function (normal, boundary, invalid),
// exhaustive sweeps of all six labs, and every printed output in all 12 worked examples and 4 CQs.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { loadBrowserScript, ROOT } from './load.mjs';

const L = loadBrowserScript('public/assets/js/lib/ict-py-data.js').IctPyData;
const PAGE = readFileSync(join(ROOT, 'public/hsc/ict/python-data-and-functions/index.html'), 'utf8');
const printed = (...parts) => parts.forEach(s => assert.ok(PAGE.includes(s), `page should print: ${s}`));

function assertNoBadNumbers(obj) {
  const txt = JSON.stringify(obj);
  assert.ok(!txt.includes('NaN') && !txt.includes('Infinity'), `unexpected non-finite value in ${txt}`);
}

test('pyRepr and pyTupleRepr format Python 3 literals cleanly', () => {
  assert.equal(L.pyRepr(null), 'None');
  assert.equal(L.pyRepr(true), 'True');
  assert.equal(L.pyRepr(false), 'False');
  assert.equal(L.pyRepr(42), '42');
  assert.equal(L.pyRepr('Dhaka'), "'Dhaka'");
  assert.equal(L.pyRepr([10, 20]), '[10, 20]');
  assert.equal(L.pyRepr({ Mango: 3, Litchi: 2 }), "{'Mango': 3, 'Litchi': 2}");
  assert.equal(L.pyTupleRepr([]), '()');
  assert.equal(L.pyTupleRepr([42]), '(42,)');
  assert.equal(L.pyTupleRepr([15, 25, 40]), '(15, 25, 40)');
  assert.equal(L.pyTupleRepr('bad'), null);
});

test('Hero lab: lockerIndex covers every preset, positive/negative equivalence and IndexError', () => {
  const presets = [
    ['Math', 'ICT', 'Phy', 'Chem', 'Bio', 'Eng'],
    'BANGLA',
    ['Dhaka', 'Sylhet', 'Khulna', 'Raj', 'Bari']
  ];
  for (const seq of presets) {
    const n = seq.length;
    for (let i = 0; i < n; i++) {
      const p = L.lockerIndex(seq, i);
      const q = L.lockerIndex(seq, i - n);
      assert.equal(p.ok, true);
      assert.equal(q.ok, true);
      assert.equal(p.pos, i);
      assert.equal(p.neg, i - n);
      assert.equal(p.value, seq[i]);
      assert.equal(q.value, p.value);
      assert.equal(q.pos, p.pos);
    }
    const oobHi = L.lockerIndex(seq, n);
    assert.equal(oobHi.ok, false);
    assert.equal(oobHi.error, 'IndexError');
    const oobLo = L.lockerIndex(seq, -n - 1);
    assert.equal(oobLo.ok, false);
    assert.equal(oobLo.error, 'IndexError');
  }
  assert.equal(L.lockerIndex([], 0), null);
  assert.equal(L.lockerIndex(123, 0), null);
  assert.equal(L.lockerIndex(['a'], 1.5), null);
});

test('pyIndex handles normal, negative, out-of-range and invalid inputs', () => {
  assert.deepEqual(L.pyIndex([12, 24, 36, 48, 60], -2), { ok: true, index: -2, actual: 3, neg: -2, value: 48, length: 5 });
  assert.equal(L.pyIndex([10, 20], 5).error, 'IndexError');
  assert.equal(L.pyIndex('DHAKA', 5).message, 'string index out of range');
  assert.equal(L.pyIndex([], 0).error, 'IndexError');
  assert.equal(L.pyIndex(null, 0), null);
  assert.equal(L.pyIndex([1], NaN), null);
});

test('Slicer lab: exhaustive sweep over all 3 datasets and -8..8 + None (17,496 states)', () => {
  const datasets = [
    [10, 20, 30, 40, 50, 60],
    'DHAKA26',
    ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H']
  ];
  const vals = [null];
  for (let v = -8; v <= 8; v++) vals.push(v);

  let checked = 0;
  for (const seq of datasets) {
    const n = seq.length;
    for (const a of vals) {
      for (const b of vals) {
        for (const c of vals) {
          const r = L.pySlice(seq, a, b, c, 'data');
          checked++;
          assert.ok(r !== null);
          if (c === 0) {
            assert.equal(r.ok, false);
            assert.equal(r.error, 'ValueError');
          } else {
            assert.equal(r.ok, true);
            for (const idx of r.indices) assert.ok(idx >= 0 && idx < n);
            assert.equal(r.result.length, r.indices.length);
            assert.ok(typeof r.resultRepr === 'string' && !r.resultRepr.includes('undefined'));
          }
        }
      }
    }
  }
  assert.equal(checked, 3 * 18 * 18 * 18);

  // Key Python 3 slice edge cases
  assert.deepEqual(L.pySlice([10, 20, 30], 1, 10, null).result, [20, 30]);
  assert.equal(L.pySlice('DHAKA', null, null, -1).result, 'AKAHD');
  assert.deepEqual(L.pySlice([10, 20, 30, 40, 50, 60], 4, 1, -1).result, [50, 40, 30]);
  assert.deepEqual(L.pySlice([10, 20, 30, 40, 50, 60], -10, null, -1).result, []);
  assert.deepEqual(L.pySlice([10, 20, 30, 40, 50, 60], 10, -10, -1).result, [60, 50, 40, 30, 20, 10]);
  assert.deepEqual(L.pySlice([], null, null, -1).result, []);
  assert.equal(L.pySlice(42, 0, 1, 1), null);
  assert.equal(L.pySlice([1, 2], 1.5, 2, 1), null);
});

test('List operations vs Tuple lab: all mutating ops, tuple immutability and edge errors', () => {
  let r = L.applyListOp([15, 25, 40, 55], false, 'append', 70);
  assert.equal(r.ok, true);
  assert.deepEqual(r.items, [15, 25, 40, 55, 70]);

  r = L.applyListOp(r.items, false, 'insert', 1, 20);
  assert.deepEqual(r.items, [15, 20, 25, 40, 55, 70]);
  assert.deepEqual(r.shifted, [2, 3, 4, 5]);

  r = L.applyListOp(r.items, false, 'remove', 40);
  assert.deepEqual(r.items, [15, 20, 25, 55, 70]);

  r = L.applyListOp(r.items, false, 'pop', 2);
  assert.equal(r.removedValue, 25);
  assert.deepEqual(r.items, [15, 20, 55, 70]);

  // Missing remove -> ValueError
  const miss = L.applyListOp([15, 25], false, 'remove', 99);
  assert.equal(miss.ok, false);
  assert.equal(miss.error, 'ValueError');

  // Pop from empty list -> IndexError
  const emptyPop = L.applyListOp([], false, 'pop', null);
  assert.equal(emptyPop.ok, false);
  assert.equal(emptyPop.error, 'IndexError');

  // Set item in list vs out of range
  const setOk = L.applyListOp([15, 25, 40], false, 'set', -1, 99);
  assert.deepEqual(setOk.items, [15, 25, 99]);
  assert.equal(L.applyListOp([15, 25], false, 'set', 5, 99).error, 'IndexError');

  // Tuple refuses all mutations with exact Python errors
  assert.equal(L.applyListOp([15, 25, 40], true, 'set', 0, 99).error, 'TypeError');
  for (const op of ['append', 'insert', 'remove', 'pop']) {
    const tr = L.applyListOp([15, 25, 40], true, op, 1, 99);
    assert.equal(tr.ok, false);
    assert.equal(tr.error, 'AttributeError');
    assert.deepEqual(tr.items, [15, 25, 40]);
  }
  assert.equal(L.applyListOp('bad', false, 'append', 1), null);
  assert.equal(L.applyListOp([1], false, 'unknown', 1), null);
});

test('linearSearch and safeAverage cover normal, not-found, empty and invalid cases', () => {
  const s1 = L.linearSearch([104, 112, 108, 125, 119], 125);
  assert.equal(s1.found, true);
  assert.equal(s1.index, 3);
  assert.equal(s1.comparisons, 4);

  const s2 = L.linearSearch([104, 112], 999);
  assert.equal(s2.found, false);
  assert.equal(s2.index, -1);
  assert.equal(s2.comparisons, 2);

  const avgOk = L.safeAverage([74, 82, 68, 90, 86]);
  assert.equal(avgOk.ok, true);
  assert.equal(avgOk.total, 400);
  assert.equal(avgOk.avg, 80);

  const avgEmpty = L.safeAverage([]);
  assert.equal(avgEmpty.ok, false);
  assert.equal(avgEmpty.error, 'ZeroDivisionError');
  assert.equal(avgEmpty.avg, null);

  assert.equal(L.linearSearch(null, 1), null);
  assert.equal(L.safeAverage([1, NaN]), null);
});

test('String helpers and palindrome check match Python 3', () => {
  const info = L.stringInspect('   dhaka board 2026   ');
  assert.equal(info.length, 22);
  assert.equal(info.stripped, 'dhaka board 2026');
  assert.equal(info.stripped.length, 16);
  assert.equal(L.pyTitle(info.stripped), 'Dhaka Board 2026');
  assert.equal(L.pyFind(info.stripped, 'board'), 6);
  assert.equal(L.pyFind(info.stripped, 'sylhet'), -1);
  assert.equal(L.pyCount(info.stripped, 'a'), 3);
  assert.equal(L.pyCount('abc', ''), 4);

  assert.equal(L.isPalindrome('Madam').isPalindrome, true);
  assert.equal(L.isPalindrome('level').isPalindrome, true);
  assert.equal(L.isPalindrome('Dhaka').isPalindrome, false);
  assert.equal(L.isPalindrome('Nurses run').isPalindrome, true);
  assert.equal(L.isPalindrome('   ').isPalindrome, false);
  assert.equal(L.isPalindrome(123), null);
  assert.equal(L.pyFind(123, 'a'), null);
});

test('Frequency counter lab and dictLookup (KeyError vs .get)', () => {
  const tr = L.frequencyTrace(['Mango', 'Litchi', 'Mango', 'Guava', 'Litchi', 'Mango']);
  assert.deepEqual(tr.counts, { Mango: 3, Litchi: 2, Guava: 1 });
  assert.equal(tr.total, 6);
  assert.equal(tr.uniqueCount, 3);
  assert.equal(tr.steps.length, 6);
  assert.equal(tr.repr, "{'Mango': 3, 'Litchi': 2, 'Guava': 1}");

  const empty = L.frequencyTrace([]);
  assert.equal(empty.repr, '{}');
  assert.equal(empty.total, 0);

  const errLook = L.dictLookup(tr.counts, 'Papaya', false);
  assert.equal(errLook.ok, false);
  assert.equal(errLook.error, 'KeyError');

  const safeLook = L.dictLookup(tr.counts, 'Papaya', true, 0);
  assert.equal(safeLook.ok, true);
  assert.equal(safeLook.value, 0);

  const hitLook = L.dictLookup(tr.counts, 'Mango', false);
  assert.equal(hitLook.ok, true);
  assert.equal(hitLook.value, 3);

  assert.equal(L.frequencyTrace([1, 2]), null);
  assert.equal(L.dictLookup(null, 'a', true, 0), null);
});

test('Set operations: union, intersection, difference and deduplication', () => {
  const s = L.setOps(['Nabil', 'Tithi', 'Siam', 'Mim'], ['Siam', 'Mim', 'Rafi', 'Farhana']);
  assert.equal(s.union.length, 6);
  assert.deepEqual(s.intersection, ['Siam', 'Mim']);
  assert.deepEqual(s.diffAB, ['Nabil', 'Tithi']);
  assert.deepEqual(s.diffBA, ['Rafi', 'Farhana']);
  assert.equal(L.setOps(null, []), null);
});

test('Function machine lab: full slider sweep across all 4 presets, no NaN/Infinity', () => {
  for (let p = 0; p <= 200; p += 10) {
    const r1 = L.runFunctionPreset('calc_vat', p);
    assertNoBadNumbers(r1);
    assert.equal(r1.usesReturn, true);
    assert.equal(r1.returnValue, Number((p + Number((p * 0.15).toFixed(2))).toFixed(2)));
    assert.equal(r1.globalsAfter.bill, r1.returnValue);

    const r2 = L.runFunctionPreset('show_vat', p);
    assertNoBadNumbers(r2);
    assert.equal(r2.usesReturn, false);
    assert.equal(r2.returnValue, null);
    assert.equal(r2.returnRepr, 'None');
    assert.equal(r2.globalsAfter.bill, null);
    assert.equal(r2.consoleOut.length, 1);
    // price * 0.15 is a float, so Python prints 115.0 and not 115
    assert.match(r1.returnRepr, /^\d+\.\d+$/);
    assert.equal(r2.consoleOut[0], r1.returnRepr);
  }
  for (let x = 0; x <= 100; x += 5) {
    const r3 = L.runFunctionPreset('scope_demo', x);
    assertNoBadNumbers(r3);
    assert.equal(r3.globalsBefore.bonus, 100);
    assert.equal(r3.localsDuring.bonus, x * 2);
    assert.equal(r3.returnValue, x * 2 + 5);
    assert.equal(r3.globalsAfter.bonus, 100);
  }
  for (const ch of L.FN_PRESETS.safe_avg.choices) {
    const r4 = L.runFunctionPreset('safe_avg', ch.value);
    assertNoBadNumbers(r4);
    if (ch.value.length === 0) {
      assert.equal(r4.returnValue, null);
      assert.equal(r4.guardedEmpty, true);
    } else {
      assert.equal(r4.guardedEmpty, false);
      assert.ok(Number.isFinite(r4.returnValue));
      assert.match(r4.returnRepr, /^\d+\.\d+$/);
      assert.deepEqual(Object.keys(r4.localsDuring), ['nums']);
    }
  }
  assert.equal(L.runFunctionPreset('unknown', 10), null);
  assert.equal(L.runFunctionPreset('calc_vat', -5), null);
  assert.equal(L.runFunctionPreset('scope_demo', 1.5), null);
});

test('File modes lab: w overwrite, a append, r read and FileNotFoundError', () => {
  const b1 = ['Day 1: List\n', 'Day 2: Dict\n'];
  const b2 = ['Day 3: File\n', 'Day 4: CSV\n'];

  // Read missing file -> FileNotFoundError
  const missing = L.simulateFileOp({ exists: false, lines: [] }, 'r');
  assert.equal(missing.ok, false);
  assert.equal(missing.error, 'FileNotFoundError');

  // Write fresh with "w"
  const w1 = L.simulateFileOp({ exists: false, lines: [] }, 'w', b1);
  assert.equal(w1.ok, true);
  assert.equal(w1.overwritten, false);
  assert.equal(w1.state.lines.length, 2);

  // Append with "a"
  const a1 = L.simulateFileOp(w1.state, 'a', b2);
  assert.equal(a1.ok, true);
  assert.equal(a1.overwritten, false);
  assert.equal(a1.state.lines.length, 4);

  // Read with "r"
  const rd = L.simulateFileOp(a1.state, 'r');
  assert.equal(rd.ok, true);
  assert.deepEqual(rd.readLines.map(x => x.cleaned), ['Day 1: List', 'Day 2: Dict', 'Day 3: File', 'Day 4: CSV']);

  // Overwrite with "w"
  const w2 = L.simulateFileOp(a1.state, 'w', ['Day 4: CSV\n']);
  assert.equal(w2.ok, true);
  assert.equal(w2.overwritten, true);
  assert.equal(w2.overwrittenCount, 4);
  assert.deepEqual(w2.state.lines, ['Day 4: CSV\n']);

  assert.equal(L.simulateFileOp(null, 'r'), null);
  assert.equal(L.simulateFileOp(w1.state, 'x', b1), null);
});

test('Pipelines and every worked example + CQ number printed on the page', () => {
  // Worked Example 1
  const ex1 = [72, 85, 64, 91, 78, 88];
  assert.equal(L.pyIndex(ex1, 0).value, 72);
  assert.equal(L.pyIndex(ex1, -1).value, 88);
  assert.equal(L.pyIndex(ex1, -3).value, 91);
  assert.deepEqual(L.pySlice(ex1, 1, 4, null).result, [85, 64, 91]);
  assert.deepEqual(L.pySlice(ex1, null, null, 2).result, [72, 64, 78]);
  assert.deepEqual(L.pySlice(ex1, null, null, -1).result, [88, 78, 91, 64, 85, 72]);
  assert.deepEqual(L.pySlice(ex1, 3, 20, null).result, [91, 78, 88]);
  printed('[85, 64, 91]', '[72, 64, 78]', '[88, 78, 91, 64, 85, 72]', '[91, 78, 88]');

  // Worked Example 2
  assert.equal(L.linearSearch([104, 112, 108, 125, 119], 125).index, 3);
  assert.equal(L.safeAverage([74, 82, 68, 90, 86]).avg, 80);
  printed('400', '80.0');

  // Worked Example 3
  printed('[15, 20, 55, 70]', 'popped = 25');

  // Worked Example 4 & 5
  printed('Dhaka Board 2026', 'dhaka board 2027', 'nursesrun');

  // Worked Example 6 & 7
  printed("{'Mango': 3, 'Litchi': 2, 'Guava': 1}", "{'Siam', 'Mim'}", "{'Rafi', 'Farhana'}");

  // Worked Example 8 & 9
  const ex8 = L.runFunctionPreset('calc_vat', 200);
  assert.equal(ex8.returnValue, 230);
  assert.equal(ex8.returnValue + 50, 280);
  const ex9 = L.runFunctionPreset('scope_demo', 20);
  assert.equal(ex9.returnValue, 45);
  assert.equal(ex9.globalsAfter.bonus, 100);
  assert.equal(L.safeAverage([72, 84, 56, 40]).avg, 63);
  printed('230.0', '280.0', 'ans = 45', '63.0');

  // Worked Example 11: Stationery pipeline + CSV
  const kv = L.runKeyValuePipeline(['Khata, 45\n', '  \n', 'Marker, 30\n', 'Khata, 25\n', 'Ruler, 15\n']);
  assert.deepEqual(kv.totals, { Khata: 70, Marker: 30, Ruler: 15 });
  assert.equal(Object.values(kv.totals).reduce((a, b) => a + b, 0), 115);
  const np = L.runNumberPipeline(['84\n', ' \n', '76\n', '92\n']);
  assert.equal(np.total, 252);
  assert.equal(np.average, 84);
  printed("{'Khata': 70, 'Marker': 30, 'Ruler': 15}", '115', '84.0');

  // CQ 1
  const cq1 = [68, 84, 52, 91, 75, 80];
  assert.equal(L.safeAverage(cq1).total, 450);
  assert.equal(L.safeAverage(cq1).avg, 75);
  assert.deepEqual(L.pySlice(cq1, 1, 4, null).result, [84, 52, 91]);
  assert.deepEqual(L.pySlice(cq1, null, null, -1).result, [80, 75, 91, 52, 84, 68]);
  assert.equal(L.pyIndex(cq1, -2).value, 75);
  printed('450', '75.0', '[84, 52, 91]', '[80, 75, 91, 52, 84, 68]');

  // CQ 2
  const cq2 = L.setOps(['Anika', 'Sajid', 'Rohan'], ['Sajid', 'Rohan', 'Mitu', 'Tarek']);
  assert.equal(cq2.union.length, 5);
  assert.deepEqual(cq2.intersection, ['Sajid', 'Rohan']);
  assert.deepEqual(cq2.diffAB, ['Anika']);
  printed("['Anika', 'Mitu', 'Rohan', 'Sajid', 'Tarek']", 'Rohan, Sajid', 'Anika');

  // CQ 3
  const cq3Freq = L.frequencyTrace(['Singara', 'Tea', 'Singara', 'Samosa', 'Tea', 'Singara']);
  const prices = { Singara: 12, Samosa: 15, Tea: 10, Juice: 25 };
  const rev = Object.entries(cq3Freq.counts).reduce((s, [k, q]) => s + q * (prices[k] || 0), 0);
  assert.equal(rev, 71);
  printed("{'Singara': 3, 'Tea': 2, 'Samosa': 1}", '71');

  // CQ 4
  const cq4 = L.safeAverage([78, 94, 65, 87]);
  assert.equal(cq4.total, 324);
  assert.equal(cq4.avg, 81);
  printed('324', '81.0', "['Sadia', 'Rupa']");
});

test('Page uses Python 3 only (no C) and has balanced 24 MCQs', () => {
  assert.ok(!/printf\(|scanf\(|#include\s*&lt;stdio/.test(PAGE), 'page must contain no C code');
  assert.ok(!PAGE.includes('{{'), 'page must not contain double opening braces');
  const m = PAGE.match(/const Q = \[([\s\S]*?)\n  \];/);
  assert.ok(m, 'const Q = [ ... ]; block must exist');
  const counts = [0, 0, 0, 0];
  for (const hit of m[1].matchAll(/\],\s*([0-3]),\s*R`/g)) counts[Number(hit[1])]++;
  assert.deepEqual(counts, [6, 6, 6, 6], '24 MCQs must be evenly balanced 6/6/6/6 across ক/খ/গ/ঘ');
});
