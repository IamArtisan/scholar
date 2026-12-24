// Unit tests for public/assets/js/lib/loan-emi.js: every formula, the printed worked-example, table and MCQ answers,
// edge cases (zero rate, one-month tenure, zero and very large loans), and sweeps over each lab's ranges for NaN / Infinity.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadBrowserScript } from './load.mjs';

const L = loadBrowserScript('public/assets/js/lib/loan-emi.js').LoanEmi;
const near = (got, want, tol = 0.005, msg = '') => assert.ok(Math.abs(got - want) <= tol, `${msg} expected ${want}, got ${got}`);
const finite = (obj, where) => { for (const [k, v] of Object.entries(obj)) assert.ok(Number.isFinite(v) && v >= 0, `${where}: ${k} = ${v}`); };
const sum = (rows, k) => rows.reduce((s, r) => s + r[k], 0);

test('EMI matches the textbook formula', () => {
  for (const [P, r, n] of [[100000, 12, 12], [3000000, 10, 240], [200000, 14, 24], [30000, 15, 12], [1000000, 30, 360]]) {
    const i = r / 1200, f = (1 + i) ** n;
    near(L.emi(P, r, n), P * i * f / (f - 1), 1e-6 * P, `${P}, ${r}%, ${n}`);
  }
});

test('worked examples: EMI and total interest', () => {
  const a = L.summary(100000, 12, 12);
  near(a.emi, 8884.88); near(a.total, 106618.55); near(a.interest, 6618.55);
  near(1.01 ** 12, 1.126825, 5e-7);
  const first = L.schedule(1000000, 12, 120)[0]; // first instalment of the hero loan
  near(first.pay, 14347, 0.5); near(first.interest, 10000); near(first.principal, 4347, 0.5); near(first.balance, 995653, 0.5);
  near(1.01 ** 120, 3.300387, 5e-7); near(1.01 ** 60, 1.816697, 5e-7);
  near(L.balanceAfter(1000000, 12, 120, 60), 644974, 0.5);
});

test('printed three-month table', () => {
  const rows = L.schedule(60000, 12, 3);
  const want = [[600, 19801.33, 40198.67], [401.99, 19999.34, 20199.33], [201.99, 20199.33, 0]];
  assert.equal(rows.length, 3);
  rows.forEach((r, j) => { near(r.pay, 20401.33); near(r.interest, want[j][0], 0.0051); near(r.principal, want[j][1], 0.0051); near(r.balance, want[j][2], 0.0051); });
  near(sum(rows, 'pay'), 61203.98); near(sum(rows, 'interest'), 1203.98);
});

test('printed tenure table and home-loan note', () => {
  for (const [n, e, I] of [[60, 22244, 334667], [120, 14347, 721651], [240, 11011, 1642607]]) {
    const s = L.summary(1000000, 12, n); near(s.emi, e, 0.5); near(s.interest, I, 0.5);
  }
  near(L.emi(1000000, 12, 120) - L.emi(1000000, 12, 240), 3336, 0.5);
  const home = L.summary(3000000, 10, 240);
  near(home.interest, 3950000, 5000); assert.ok(home.interest > 3000000);
});

test('flat rate: formula, printed comparison and the shop-or-bank example', () => {
  assert.deepEqual(L.flat(120000, 10, 12), { emi: 11000, interest: 12000, total: 132000 }); // MCQ
  near(L.emi(120000, 10, 12), 10550, 0.5); // the MCQ's distractor
  near(L.flat(100000, 12, 12).emi, 9333.33); near(L.flat(100000, 12, 12).interest, 12000);
  near(L.flat(200000, 10, 24).emi, 10000); near(L.flat(200000, 10, 24).interest, 40000);
  near((1 + 0.14 / 12) ** 24, 1.320987, 5e-7);
  const bank = L.summary(200000, 14, 24);
  near(bank.emi, 9602.58); near(bank.interest, 30462, 0.5); near(40000 - bank.interest, 9538, 0.5);
  const rows = L.flatSchedule(100000, 12, 12);
  assert.equal(rows.length, 12); near(sum(rows, 'interest'), 12000); near(sum(rows, 'principal'), 100000); assert.equal(rows[11].balance, 0);
});

test('flat rate as a reducing-balance rate', () => {
  near(L.flatToReducing(12, 12), 21.5, 0.05); // printed
  assert.equal(L.flatToReducing(12, 1), 12);  // one month: the two methods agree
  assert.equal(L.flatToReducing(0, 24), 0);
  for (let r = 0.25; r <= 30; r += 0.25) for (const n of [2, 3, 12, 24, 60, 120, 240, 360]) {
    const q = L.flatToReducing(r, n);
    assert.ok(q > r && q < 2 * r, `${r}%, ${n} months: ${q}`);
    near(L.emi(100000, q, n), L.flat(100000, r, n).emi, 1e-3, `${r}%, ${n} months`);
  }
});

test('zero rate: the principal split evenly, no interest', () => {
  assert.deepEqual(L.summary(60000, 0, 12), { emi: 5000, interest: 0, total: 60000 });
  assert.equal(L.emi(36000, 0, 9), 4000); // MCQ
  assert.deepEqual(L.summary(60000, 0, 12, 'flat'), { emi: 5000, interest: 0, total: 60000 });
  const rows = L.schedule(60000, 0, 12);
  assert.equal(rows.length, 12);
  rows.forEach(r => { assert.equal(r.interest, 0); near(r.principal, 5000, 1e-9); });
  assert.equal(L.balanceAfter(60000, 0, 12, 6), 30000);
  near(L.emi(60000, 1e-9, 12), 5000, 1e-4, 'a tiny rate approaches the zero-rate answer');
});

test('one-month tenure: principal plus one month of interest, same for both methods', () => {
  near(L.emi(50000, 12, 1), 50500, 1e-6); near(L.flat(50000, 12, 1).emi, 50500, 1e-6);
  const rows = L.schedule(50000, 12, 1);
  assert.equal(rows.length, 1); near(rows[0].interest, 500, 1e-9); assert.equal(rows[0].principal, 50000); assert.equal(rows[0].balance, 0);
  assert.equal(L.emi(50000, 0, 1), 50000);
});

test('other MCQ answers', () => {
  const r = L.schedule(500000, 12, 36)[0];
  near(r.interest, 5000); near(r.pay, 16607, 0.5); near(r.principal, 11607, 0.5);
  assert.ok(L.balanceAfter(1000000, 12, 120, 60) > 500000);
});

test('very large loans and tenures stay finite', () => {
  finite(L.summary(1e8, 30, 360), 'lab maximum');
  finite(L.summary(1e15, 100, 1200), 'far beyond the lab');
  near(L.emi(1e6, 1000, 100000), 1e6 * 1000 / 1200, 1e-6, 'an endless loan pays interest only');
  near(L.balanceAfter(1e6, 1000, 100000, 1), 1e6, 1e-3);
  near(L.emi(1e8, 12, 120), 1000 * L.emi(1e5, 12, 120), 1e-3, 'scales with the loan');
});

test('zero loan and bad input count as 0', () => {
  for (const bad of [0, -5, NaN, '', undefined, 'abc', Infinity]) {
    assert.deepEqual(L.summary(bad, 12, 12), { emi: 0, interest: 0, total: 0 }, String(bad));
    assert.deepEqual(L.schedule(bad, 12, 12), []); assert.deepEqual(L.flatSchedule(bad, 12, 12), []);
    assert.equal(L.emi(12000, bad, 12), 1000, String(bad));
  }
  assert.equal(L.emi(1000, 0, 0), 1000); // tenure is at least one month
});

test('sweep over the calculator: the table adds up and ends at zero', () => {
  for (const P of [1, 1000, 200000, 1e8]) for (let r = 0; r <= 30; r += 0.75) for (const n of [1, 2, 11, 12, 24, 60, 119, 240, 360]) {
    const at = `${P}, ${r}%, ${n}`, s = L.summary(P, r, n), f = L.flat(P, r, n), rows = L.schedule(P, r, n), tol = 1e-6 * P;
    finite(s, at); finite(f, at + ' flat');
    assert.equal(rows.length, n, at); assert.equal(rows[n - 1].balance, 0, at);
    near(sum(rows, 'principal'), P, tol, at); near(sum(rows, 'interest'), s.interest, tol, at);
    rows.forEach((q, j) => {
      finite(q, at); near(q.pay, s.emi, tol, at);
      near(q.balance, L.balanceAfter(P, r, n, q.k), tol, at);
      if (j) assert.ok(q.interest <= rows[j - 1].interest + 1e-9, at + ': interest never rises');
    });
    assert.ok(f.interest >= s.interest - tol, at + ': flat costs at least as much');
  }
});

test('extra payments', () => {
  const a = L.prepay(1000000, 12, 120, 2000); // MCQ and lab default
  assert.equal(a.monthsSaved, 24); near(a.interestSaved, 167404, 0.5);
  assert.deepEqual(L.prepay(1000000, 12, 120, 0).monthsSaved, 0);
  assert.equal(L.prepay(1000000, 12, 120, 0).interestSaved, 0);
  assert.equal(L.prepay(1000000, 0, 120, 5000).interestSaved, 0); // zero rate: ends sooner, saves nothing
  for (let P = 1e5; P <= 5e6; P += 7e5) for (let r = 0; r <= 20; r += 2.5) for (const y of [1, 5, 10, 25]) for (let x = 0; x <= 20000; x += 2500) {
    const s = L.prepay(P, r, y * 12, x), rows = L.schedule(P, r, y * 12, x);
    finite(s, `${P}, ${r}%, ${y} years, +${x}`);
    assert.equal(rows[rows.length - 1].balance, 0); near(sum(rows, 'principal'), P, 1e-3);
  }
});
