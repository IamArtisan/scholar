// Unit tests for public/assets/js/lib/compound-interest.js: every formula, the printed worked-example answers,
// and sweeps over each lab's slider ranges for NaN / Infinity.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadBrowserScript } from './load.mjs';

const L = loadBrowserScript('public/assets/js/lib/compound-interest.js').CompoundInterest;
const near = (got, want, tol = 0.01, msg = '') => assert.ok(Math.abs(got - want) <= tol, `${msg} expected ${want}, got ${got}`);
const finite = (obj, where) => { for (const [k, v] of Object.entries(obj)) if (typeof v === 'number') assert.ok(Number.isFinite(v), `${where}: ${k} = ${v}`); };

test('library loads', () => { assert.equal(typeof L, 'object'); assert.equal(L.PERIODS.monthly, 12); });

test('simple interest: I = Prt (worked example ৳50,000, 8%, 3 years)', () => {
  assert.deepEqual(L.simple(50000, 8, 3), { interest: 12000, amount: 62000 });
  assert.deepEqual(L.simple(20000, 5, 2), { interest: 2000, amount: 22000 });  // MCQ 1
  assert.deepEqual(L.simple(1000, 0, 10), { interest: 0, amount: 1000 });
  assert.deepEqual(L.simple(1000, 10, 0), { interest: 0, amount: 1000 });
});

test('compound interest yearly: worked example and table', () => {
  const c = L.compound(100000, 10, 3);
  near(c.amount, 133100, 1e-6); near(c.interest, 33100, 1e-6);
  near(c.amount - L.simple(100000, 10, 3).amount, 3100, 1e-6);  // difference, MCQ 13
  const rows = L.yearTable(100000, 10, 3);
  assert.equal(rows.length, 3);
  near(rows[0].end, 110000, 1e-6); near(rows[1].interest, 11000, 1e-6); near(rows[2].interest, 12100, 1e-6); near(rows[2].end, 133100, 1e-6);
  near(L.compound(10000, 10, 2).amount, 12100, 1e-6);           // MCQ 2
  assert.equal(L.compound(50000, 0, 10).amount, 50000);          // MCQ 7, rate 0
  assert.equal(L.compound(50000, 10, 0).amount, 50000);          // years 0
  assert.deepEqual(L.yearTable(1000, 5, 0), []);
});

test('first year: simple and compound agree; split adds up', () => {
  near(L.compound(70000, 9, 1).amount, L.simple(70000, 9, 1).amount, 1e-6);
  for (const [P, r, t] of [[100000, 10, 20], [5000, 3.5, 7], [100000, 0, 5]]) {
    const s = L.split(P, r, t);
    near(s.principal + s.simplePart + s.onInterest, s.amount, 1e-6);
    assert.ok(s.onInterest >= 0);
  }
  assert.equal(L.split(100000, 10, 1).onInterest, 0);
});

test('compounding frequency table (৳1,00,000, 12%, 1 year)', () => {
  const want = { 1: 112000, 2: 112360, 4: 112550.88, 12: 112682.50, 365: 112747.46 };
  for (const [n, a] of Object.entries(want)) near(L.compound(100000, 12, 1, +n).amount, a, 0.005, `n = ${n}`);
  near(L.compound(100000, 12, 1, Infinity).amount, 112749.69, 0.005, 'continuous');
  near(L.effectiveRate(12, 12), 12.68, 0.005);
  near(L.effectiveRate(12, 365), 12.75, 0.005);
  near(L.effectiveRate(12, 1), 12, 1e-9);
  near(L.effectiveRate(10, 2), 10.25, 1e-9);                     // MCQ 6
  near(L.effectiveRate(12.5, 1), 12.5, 1e-9);                    // bank B in the worked example
  assert.ok(L.effectiveRate(12, 12) > L.effectiveRate(12.5, 1)); // bank A wins
});

test('very large n tends to e^(rt) without overflow', () => {
  for (const n of [1e6, 1e9, 1e12, 1e18, Infinity]) {
    const a = L.compound(100000, 10, 1, n).amount;
    assert.ok(Number.isFinite(a)); near(a, 100000 * Math.exp(0.1), 0.05, `n = ${n}`);
  }
  // larger n never gives less money
  let prev = 0;
  for (const n of [1, 2, 4, 12, 365, 1e6, Infinity]) { const a = L.compound(1, 20, 40, n).amount; assert.ok(a >= prev - 1e-9); prev = a; }
});

test('doubling time and the rule of 72', () => {
  near(L.doublingTime(9), 8.04, 0.005); assert.equal(L.rule72(9), 8);
  near(L.doublingTime(6), 11.90, 0.005); assert.equal(L.rule72(6), 12);
  near(L.doublingTime(3), 23.45, 0.005);
  near(L.doublingTime(12), 6.12, 0.005);
  near(L.doublingTime(18), 4.19, 0.005);
  assert.equal(L.rule72(8), 9); assert.equal(L.rule72(12), 6);   // MCQs 8, 12
  assert.equal(L.doublingTime(0), null); assert.equal(L.rule72(0), null); assert.equal(L.rule70(0), null);
  assert.equal(L.doublingTime(-2), null);
  near(L.doublingTime(10, Infinity), Math.LN2 / 0.1, 1e-9);
  assert.equal(L.rule70(7), 10);
});

test('years to a target, rate needed, present value', () => {
  near(L.yearsToTarget(50000, 100000, 8), 9.01, 0.005);          // worked example
  assert.equal(L.yearsToTarget(50000, 40000, 8), 0);
  assert.equal(L.yearsToTarget(50000, 100000, 0), null);
  assert.equal(L.yearsToTarget(0, 100000, 8), null);
  near(L.rateNeeded(100000, 200000, 10), 7.18, 0.005);           // "double in 10 years"
  near(L.rateNeeded(100000, 133100, 3), 10, 1e-9);
  near(L.rateNeeded(1, Math.E, 1, Infinity), 100, 1e-9);
  assert.equal(L.rateNeeded(100000, 200000, 0), null);
  near(L.presentValue(161051, 10, 5), 100000, 1e-6);             // MCQ 14
  near(L.presentValue(100000, 9, 10), 42241, 0.5);               // inflation worked example
  // quadruple in 20 years -> 16 times in 40 years (MCQ 15)
  const r = L.rateNeeded(1, 4, 20);
  near(L.compound(1, r, 40).amount, 16, 1e-9);
});

test('real rate after inflation', () => {
  near(L.realRate(7, 9), -1.83, 0.005);
  assert.equal(L.realRate(6, 6), 0);                             // MCQ 9
  near(L.realRate(10, 0), 10, 1e-9);
});

test('credit card worked example and MCQ', () => {
  const c = L.compound(20000, 30, 1, 12);                        // 2.5% a month = 30% a year, monthly
  near(c.amount, 26897.78, 0.005);
  near(L.effectiveRate(30, 12), 34.49, 0.005);
  near(L.effectiveRate(36, 12), 42.58, 0.005);                   // 3% a month
});

test('monthly deposit (DPS) worked example and edge cases', () => {
  const m = L.monthlyDeposit(2000, 8, 5);
  assert.equal(m.months, 60); assert.equal(m.paid, 120000);
  near(m.amount, 147933, 0.5); near(m.profit, 27933, 0.5);
  assert.deepEqual(L.monthlyDeposit(1000, 0, 1), { months: 12, paid: 12000, amount: 12000, profit: 0 });  // MCQ 16
  assert.deepEqual(L.monthlyDeposit(2000, 8, 0), { months: 0, paid: 0, amount: 0, profit: 0 });
  // the month-by-month series ends at the closed-form value
  const s = L.depositSeries(2000, 8, 5);
  assert.equal(s.length, 61); near(s[60][2], m.amount, 1e-6); assert.equal(s[60][1], 120000);
  assert.deepEqual(L.depositSeries(2000, 8, 0), [[0, 0, 0]]);
});

test('formatting: Bangladeshi grouping, taka, লাখ / কোটি', () => {
  assert.equal(L.groupIN(133100), '1,33,100');
  assert.equal(L.groupIN(1234567.891, 2), '12,34,567.89');
  assert.equal(L.groupIN(999), '999');
  assert.equal(L.groupIN(0), '0');
  assert.equal(L.groupIN(-1500), '−1,500');
  assert.equal(L.groupIN(-0.2), '0');
  assert.equal(L.groupIN(Infinity), '∞');
  assert.equal(L.taka(147933.4), '৳1,47,933');
  assert.equal(L.words(2500000), '25 লাখ');
  assert.equal(L.words(31000000), '3.1 কোটি');
  assert.equal(L.words(29744339158), '2974 কোটি');
  assert.equal(L.words(5000), '5 হাজার');
  assert.equal(L.words(500), '500');
  assert.deepEqual(L.axisUnit(500), [1, '৳']);
  assert.deepEqual(L.axisUnit(150000), [1e5, 'লাখ ৳']);
  assert.deepEqual(L.axisUnit(3e9), [1e7, 'কোটি ৳']);
});

test('sweep: hero snowball lab (rate 0–20%, years 1–30)', () => {
  for (let r = 0; r <= 20; r += 0.5) for (let t = 1; t <= 30; t++) {
    const s = L.split(100000, r, t); finite(s, `r=${r} t=${t}`);
    assert.ok(s.onInterest >= -1e-6);
  }
});

test('sweep: growth-curve lab (P 1,000–10,00,000, rate 0–20%, years 0–40, every frequency)', () => {
  for (const P of [1000, 50000, 1000000]) for (let r = 0; r <= 20; r += 0.5) for (let t = 0; t <= 40; t += 1) for (const n of [1, 4, 12, 365, Infinity]) {
    const c = L.compound(P, r, t, n), s = L.simple(P, r, t);
    finite(c, 'compound'); finite(s, 'simple');
    assert.ok(c.amount >= s.amount - 1e-6, 'compound is never below simple');
    assert.ok(Number.isFinite(L.effectiveRate(r, n)));
    const d = L.doublingTime(r, n), q = L.rule72(r);
    if (r === 0) { assert.equal(d, null); assert.equal(q, null); } else { assert.ok(Number.isFinite(d) && d > 0); assert.ok(Number.isFinite(q)); }
    assert.ok(Number.isFinite(c.amount / P));
    for (const v of L.axisUnit(Math.max(c.amount, P) * 1.1)) assert.ok(v);
  }
});

test('sweep: DPS lab (deposit 500–20,000, rate 0–15%, years 0–20)', () => {
  for (let D = 500; D <= 20000; D += 2500) for (let r = 0; r <= 15; r += 0.5) for (let t = 0; t <= 20; t++) {
    const m = L.monthlyDeposit(D, r, t); finite(m, `D=${D} r=${r} t=${t}`);
    assert.ok(m.amount >= m.paid - 1e-6);
    for (const q of L.depositSeries(D, r, t)) q.forEach(v => assert.ok(Number.isFinite(v)));
  }
});
