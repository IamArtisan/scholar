// Unit tests for public/assets/js/lib/probability.js: every formula, every printed worked-example, table and MCQ answer,
// seeded simulator runs, and sweeps over each lab's slider ranges for NaN / Infinity.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadBrowserScript } from './load.mjs';

const L = loadBrowserScript('public/assets/js/lib/probability.js').Probability;
const near = (got, want, tol = 1e-4, msg = '') => assert.ok(Math.abs(got - want) <= tol, `${msg} expected ${want}, got ${got}`);
const prob = (p, where) => assert.ok(Number.isFinite(p) && p >= 0 && p <= 1, `${where}: ${p} is not a probability`);
const { coin, die } = L.experiments;

test('classical probability, in lowest terms', () => {
  assert.deepEqual(L.classical(3, 6), { p: 0.5, n: 1, d: 2 });        // MCQ 1
  assert.deepEqual(L.classical(4, 10), { p: 0.4, n: 2, d: 5 });       // sweets example
  assert.deepEqual(L.classical(0, 6), { p: 0, n: 0, d: 1 });          // impossible
  assert.deepEqual(L.classical(6, 6), { p: 1, n: 1, d: 1 });          // certain
  assert.equal(L.classical(1, 0), null);
  assert.equal(L.classical(7, 6), null);
  assert.equal(L.classical(-1, 6), null);
});

test('complement, union and product rules', () => {
  near(L.complement(0.3), 0.7, 1e-12);                                 // MCQ 7
  near(L.complement(0.4), 0.6, 1e-12);                                 // sweets example
  near(L.union(4 / 52, 13 / 52, 1 / 52), 4 / 13, 1e-12);               // MCQ 9
  near(L.union(1 / 6, 1 / 6), 1 / 3, 1e-12);                           // 5 or 6, no overlap
  near(L.both(1 / 2, 1 / 6), 1 / 12, 1e-12);                           // head and six
  near(L.both(3 / 5, 2 / 4), 0.3, 1e-12);                              // MCQ 10, second factor already conditional
  near(L.both(3 / 5, 3 / 5), 9 / 25, 1e-12);                           // same draw with replacement
  assert.equal(L.union(1, 1, 1), 1);
  assert.equal(L.both(0, 1), 0);
});

test('conditional probability', () => {
  near(L.conditional(2 / 6, 3 / 6), 2 / 3, 1e-12);                     // even given more than 3, MCQ 11
  assert.equal(L.conditional(0, 0), null);                             // impossible condition
  assert.equal(L.conditional(0, 0.5), 0);
});

test('at least one success', () => {
  near(L.atLeastOne(1 / 6, 4), 0.5177);                                // de Méré example, MCQ 16
  near(Math.pow(5 / 6, 4), 0.4823);
  near(L.atLeastOne(0.3, 3), 0.657, 1e-9);                             // three days of rain
  near(L.atLeastOne(0.5, 2), 0.75, 1e-12);                             // MCQ 8
  assert.equal(L.atLeastOne(0.5, 0), 0);
  assert.equal(L.atLeastOne(0, 50), 0);
  assert.equal(L.atLeastOne(1, 1), 1);
  assert.equal(L.atLeastOne(1, 0), 0);
});

test('tries needed for a target chance agree with atLeastOne', () => {
  assert.equal(L.triesNeeded(1 / 6, 0.5), 4);
  assert.equal(L.triesNeeded(0.5, 0.75), 2);
  assert.equal(L.triesNeeded(0, 0.5), null);
  assert.equal(L.triesNeeded(1, 0.5), 1);
  assert.equal(L.triesNeeded(0.5, 1), null);
  assert.equal(L.triesNeeded(0.5, 0), 0);
  for (let p = 1; p < 100; p++) {
    const n = L.triesNeeded(p / 100, 0.5);
    assert.ok(L.atLeastOne(p / 100, n) >= 0.5 - 1e-9 && L.atLeastOne(p / 100, n - 1) < 0.5, `p = ${p}%`);
  }
});

test('binomial range: the law-of-large-numbers table and MCQ 17', () => {
  near(L.binomialRange(10, 4, 6, 0.5), 672 / 1024, 1e-9);
  near(L.binomialRange(100, 40, 60, 0.5), 0.9648);
  const big = L.binomialRange(1000, 400, 600, 0.5);
  assert.ok(big > 0.999999 && big <= 1);
  near(L.binomialRange(10, 7, 10, 0.5), 176 / 1024, 1e-9);
  assert.ok(L.binomialRange(1000, 700, 1000, 0.5) < 1e-30);
  near(L.binomialRange(20, 0, 20, 0.3), 1, 1e-9);
  assert.equal(L.binomialRange(5, 0, 0, 0), 1);
  assert.equal(L.binomialRange(5, 5, 5, 1), 1);
  assert.equal(L.binomialRange(5, 0, 4, 1), 0);
  near(L.both(1 / 32, 1 / 2), 1 / 64, 1e-12);                          // six heads in a row, from the start
});

test('expected value: lottery examples', () => {
  near(L.expected([[50000, 1 / 10000], [1000, 10 / 10000]]), 6, 1e-9);
  near(L.expected([[10000, 1 / 1000]]) - 20, -10, 1e-9);               // MCQ 15
  near(L.expected([1, 2, 3, 4, 5, 6].map(v => [v, 1 / 6])), 3.5, 1e-9);
  assert.equal(L.expected([]), 0);
});

test('seeded generator: repeatable, in range, seed-dependent', () => {
  const a = L.uniforms(7, 5000);
  assert.deepEqual(a, L.uniforms(7, 5000));
  assert.notDeepEqual(a.slice(0, 10), L.uniforms(8, 10));
  assert.ok(a.every(u => u >= 0 && u < 1));
  near(a.reduce((s, u) => s + u, 0) / a.length, 0.5, 0.02);
  assert.deepEqual(L.uniforms(7, 10), a.slice(0, 10));                 // more throws never change earlier ones
  assert.deepEqual(L.uniforms(1, 0), []);
});

test('pick maps u to outcomes and never picks weight 0', () => {
  assert.equal(L.pick(coin, 0), 0); assert.equal(L.pick(coin, 0.4999), 0); assert.equal(L.pick(coin, 0.5), 1);
  assert.equal(L.pick(die, 0.999999999), 5);
  assert.equal(L.pick([0, 1], 0), 1);
  assert.equal(L.pick([1, 0], 0.999999), 0);
});

test('simulate: counts add up, running share matches, large runs approach p', () => {
  for (const [w, hits] of [[coin, [0]], [die, [5]], [die, [1, 3, 5]], [die, [4, 5]], [[0.25, 0.75], [0]]]) {
    const p = L.chance(w, hits);
    for (let seed = 1; seed <= 10; seed++) {
      const s = L.simulate(w, hits, 5000, seed);
      assert.equal(s.counts.reduce((x, y) => x + y, 0), 5000);
      assert.equal(s.running.length, 5000);
      assert.equal(s.running[4999], s.freq);
      assert.equal(hits.reduce((x, i) => x + s.counts[i], 0), s.hitCount);
      near(s.freq, p, 0.03, `seed ${seed}`);
      s.running.forEach((f, i) => prob(f, `running ${i}`));
    }
  }
  near(L.chance(die, [1, 3, 5]), 0.5, 1e-12);
  near(L.chance(die, [4, 5]), 1 / 3, 1e-12);
});

test('simulate: boundary states', () => {
  const none = L.simulate(coin, [0], 0, 1);
  assert.equal(none.freq, null); assert.equal(none.last, null); assert.deepEqual(none.counts, [0, 0]);
  assert.equal(L.simulate([0, 1], [0], 500, 3).freq, 0);               // spinner red share 0%
  assert.equal(L.simulate([1, 0], [0], 500, 3).freq, 1);               // spinner red share 100%
});

test('95% band: narrows as 1/√n, stays in 0 to 1, holds most seeded runs', () => {
  near(L.band(0.5, 100).half, 0.098, 1e-9);
  near(L.band(0.5, 10000).half, 0.0098, 1e-9);
  near(L.band(0.5, 400).half * 2, L.band(0.5, 100).half, 1e-9);        // 4× throws, half the wobble
  assert.equal(L.band(0.5, 0), null);
  assert.equal(L.band(0, 10).half, 0); assert.equal(L.band(1, 10).lo, 1);
  let inside = 0;
  for (let seed = 1; seed <= 200; seed++) { const b = L.band(0.5, 1000), f = L.simulate(coin, [0], 1000, seed).freq; if (f >= b.lo && f <= b.hi) inside++; }
  assert.ok(inside >= 180, `${inside} of 200 inside`);
});

test('two dice: exact counts for every sum and mode', () => {
  assert.deepEqual([2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].map(s => L.waysForSum(s)), [1, 2, 3, 4, 5, 6, 5, 4, 3, 2, 1]);
  for (let s = 1; s <= 13; s++) {
    assert.equal(L.twoDice(s).ways, L.waysForSum(s), `sum ${s}`);
    assert.equal(L.twoDice(s, 'min').ways + L.twoDice(s, 'max').ways - L.twoDice(s).ways, 36, `sum ${s} modes`);
    for (const m of ['exact', 'min', 'max']) prob(L.twoDice(s, m).p, `sum ${s} ${m}`);
  }
  assert.deepEqual(L.twoDice(7), { ways: 6, p: 6 / 36, n: 1, d: 6 });  // MCQ 5, 6
  assert.deepEqual(L.twoDice(10, 'min'), { ways: 6, p: 6 / 36, n: 1, d: 6 }); // worked example
  assert.equal(L.twoDice(1).p, 0); assert.equal(L.twoDice(1, 'min').p, 1); assert.equal(L.twoDice(13, 'max').p, 1); assert.equal(L.twoDice(13, 'min').p, 0);
});

test('seeded two-dice throws', () => {
  const c = L.throwTwoDice(3600, 5);
  assert.equal(c.length, 13); assert.equal(c[0] + c[1], 0);
  assert.equal(c.reduce((a, b) => a + b, 0), 3600);
  assert.deepEqual(c, L.throwTwoDice(3600, 5));
  for (let s = 2; s <= 12; s++) near(c[s] / 3600, L.waysForSum(s) / 36, 0.03, `sum ${s}`);
});

test('birthday problem: table, MCQs and boundaries', () => {
  near(L.birthday(10), 0.1169); near(L.birthday(23), 0.5073); near(L.birthday(30), 0.7063);
  near(L.birthday(50), 0.9704); near(L.birthday(70), 0.9992);
  assert.equal(L.birthdayPeople(0.5), 23);                             // MCQ 12
  assert.equal(L.birthdayPeople(0.99), 57);
  assert.equal(L.birthday(0), 0); assert.equal(L.birthday(1), 0);
  near(L.birthday(2), 1 / 365, 1e-12);
  assert.equal(L.birthday(366), 1); assert.equal(L.birthday(1000), 1);
  assert.equal(L.pairs(23), 253); assert.equal(L.pairs(1), 0); assert.equal(L.pairs(0), 0); // MCQ 13
  assert.equal(L.pairs(5), 10); near(L.birthday(5), 0.0271);           // worked example
  near(L.birthdayYours(23), 0.0586); assert.equal(L.birthdayYours(1), 0);
  assert.equal(L.triesNeeded(1 / 365, 0.5), 253);                      // others needed to match yours
  for (let n = 1; n <= 100; n++) { prob(L.birthday(n), `n=${n}`); assert.ok(L.birthday(n) >= L.birthday(n - 1)); assert.ok(L.birthdayYours(n) <= L.birthday(n) + 1e-12); }
});

test('seeded birthdays and the calendar', () => {
  assert.equal(L.MONTHS.reduce((a, b) => a + b, 0), 365);
  assert.deepEqual(L.dayToDate(0), [0, 1]); assert.deepEqual(L.dayToDate(31), [1, 1]);
  assert.deepEqual(L.dayToDate(58), [1, 28]); assert.deepEqual(L.dayToDate(59), [2, 1]); assert.deepEqual(L.dayToDate(364), [11, 31]);
  let matched = 0;
  for (let seed = 1; seed <= 1000; seed++) {
    const b = L.randomBirthdays(23, seed);
    assert.equal(b.days.length, 23);
    assert.ok(b.days.every(d => Number.isInteger(d) && d >= 0 && d < 365));
    assert.equal(b.shared.length > 0, new Set(b.days).size < 23);
    if (b.shared.length) matched++;
  }
  near(matched / 1000, L.birthday(23), 0.05, 'share of classes with a match');
});

test('medical-test tree: worked example, second test and MCQ 14', () => {
  const t = L.testTree(1, 90, 10);
  near(t.ill, 10, 1e-9); near(t.well, 990, 1e-9); near(t.tp, 9, 1e-9); near(t.fn, 1, 1e-9); near(t.fp, 99, 1e-9); near(t.tn, 891, 1e-9);
  near(t.positive, 108, 1e-9);
  near(t.ppv, 1 / 12, 1e-9);
  near(t.npv, 891 / 892, 1e-9);
  near(L.testTree(t.ppv * 100, 90, 10).ppv, 0.45, 1e-9);               // second independent positive
  near(L.testTree(20, 90, 10).ppv, 180 / 260, 1e-9);                   // same test, common illness
  assert.equal(L.testTree(0, 90, 0).ppv, null);                        // nobody tests positive
  assert.equal(L.testTree(0, 90, 10).ppv, 0);
  assert.equal(L.testTree(1, 90, 0).ppv, 1);
  assert.equal(L.testTree(100, 100, 10).npv, null);                    // nobody tests negative
});

test('sweeps over every slider range stay finite', () => {
  for (let v = 0; v <= 50; v += 0.5) for (let s = 50; s <= 100; s += 5) for (let f = 0; f <= 50; f += 1) {
    const t = L.testTree(v, s, f), at = `prev ${v} sens ${s} false ${f}`;
    for (const k of ['ill', 'well', 'tp', 'fn', 'fp', 'tn', 'positive', 'negative']) assert.ok(Number.isFinite(t[k]) && t[k] >= 0, `${at}: ${k}`);
    near(t.tp + t.fn + t.fp + t.tn, 1000, 1e-6, at);
    for (const k of ['ppv', 'npv']) if (t[k] !== null) prob(t[k], `${at}: ${k}`);
  }
  for (let p = 0; p <= 100; p++) for (let n = 0; n <= 50; n++) prob(L.atLeastOne(p / 100, n), `p ${p} n ${n}`);
  for (let p = 0; p <= 100; p += 5) for (const n of [1, 10, 5000]) { const b = L.band(p / 100, n); prob(b.lo, 'lo'); prob(b.hi, 'hi'); assert.ok(b.lo <= b.hi); }
});
