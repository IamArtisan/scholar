// Unit tests for public/assets/js/lib/electricity-bill.js: every formula, the printed worked-example and
// MCQ answers, slab boundaries, and sweeps over each lab's input ranges for NaN / Infinity.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadBrowserScript } from './load.mjs';

const L = loadBrowserScript('public/assets/js/lib/electricity-bill.js').ElectricityBill;
const near = (got, want, tol = 1e-6, msg = '') => assert.ok(Math.abs(got - want) <= tol, `${msg} expected ${want}, got ${got}`);
const finite = (obj, where) => { for (const [k, v] of Object.entries(obj)) if (typeof v === 'number') assert.ok(Number.isFinite(v), `${where}: ${k} = ${v}`); };

test('example tariff is the one printed on the page', () => {
  assert.deepEqual(structuredClone(L.EXAMPLE), { lifeline: 5, rates: [6, 8, 9, 10, 15, 17], demand: 40, vat: 5 });
  assert.deepEqual(structuredClone(L.LIMITS), [75, 200, 300, 400, 600, Infinity]);
});

test('energy: E = P × qty × h × days / 1000', () => {
  near(L.energy(1000, 1, 1), 1);            // definition of one unit
  near(L.energy(10, 24, 30), 7.2);          // router
  near(L.energy(75, 12, 30, 3), 81);        // worked example: three fans
  near(L.energy(1000, 0.25, 30), 7.5);      // iron, 15 minutes a day: about the same as the router
  near(L.energy(1500, 6, 30), 270);         // calculator note: AC
  near(L.energy(100, 10, 1), 1);            // MCQ: 100 W for 10 h
  near(L.energy(2000, 0.5, 30), 30);        // MCQ: 2000 W geyser
  assert.equal(L.energy(1000, 0), 0);
  assert.equal(L.energy(0, 24), 0);
  assert.equal(L.energy(1000, 5, 30, 0), 0);
  near(L.energy(100, 30, 1), 2.4);          // a day has 24 hours
  for (const bad of [NaN, -5, '', undefined, 'abc', Infinity]) assert.equal(L.energy(bad, 5), 0, String(bad));
});

test('meter readings', () => {
  assert.equal(L.meterUnits(12340, 12590), 250);
  assert.equal(L.meterUnits(4820, 5015), 195); // MCQ
  assert.equal(L.meterUnits(500, 500), 0);
  assert.equal(L.meterUnits(600, 500), null);
});

test('zero usage: no energy charge, only demand charge and VAT', () => {
  assert.deepEqual(L.slabs(0), []);
  assert.equal(L.energyCharge(0), 0);
  assert.equal(L.topRate(0), 0);
  assert.deepEqual(L.bill(0, 2), { units: 0, energy: 0, demand: 80, subtotal: 80, vat: 4, total: 84, average: null });
  assert.equal(L.bill(0, 0).total, 0);
});

test('energy charge at, just below and just above every slab boundary', () => {
  const want = { 1: 5, 49: 245, 50: 250, 51: 306, 74: 444, 75: 450, 76: 458, 199: 1442, 200: 1450, 201: 1459,
    299: 2341, 300: 2350, 301: 2360, 399: 3340, 400: 3350, 401: 3365, 599: 6335, 600: 6350, 601: 6367, 700: 8050 };
  for (const [u, c] of Object.entries(want)) near(L.energyCharge(+u), c, 1e-6, `${u} units`);
});

test('the top rate changes only after a boundary is passed', () => {
  const want = [[50, 5], [51, 6], [75, 6], [76, 8], [200, 8], [201, 9], [300, 9], [301, 10], [400, 10], [401, 15], [600, 15], [601, 17]];
  for (const [u, r] of want) assert.equal(L.topRate(u), r, `${u} units`);
});

test('slab rows add up to the usage and never overlap', () => {
  for (let u = 1; u <= 1000; u++) {
    const rows = L.slabs(u);
    near(rows.reduce((s, r) => s + r.units, 0), u);
    rows.forEach((r, i) => { assert.ok(r.units > 0); if (i) assert.equal(r.from, rows[i - 1].to); });
  }
});

test('each extra unit costs exactly its own slab rate, except at the lifeline edge', () => {
  for (let u = 1; u <= 1000; u++) {
    const step = L.energyCharge(u) - L.energyCharge(u - 1);
    if (u === 51) near(step, 56); else near(step, L.topRate(u), 1e-6, `unit ${u}`);
  }
});

test('full bill: worked examples and MCQs', () => {
  assert.deepEqual(L.slabs(250).map(r => r.cost), [450, 1000, 450]);
  const b = L.bill(250, 2);
  near(b.energy, 1900); near(b.demand, 80); near(b.subtotal, 1980); near(b.vat, 99); near(b.total, 2079); near(b.average, 8.316);
  near(L.energyCharge(120), 810);           // MCQ
  near(L.bill(100, 1).total, 724.5);        // MCQ: (650 + 40) × 1.05
  near(L.bill(202, 2).total, 1625.4); near(L.bill(472, 2).total, 4735.5); // calculator note: medium home, then with an AC
  near(L.bill(0, 3).total, 126);            // MCQ
  near(L.energyCharge(150), 1050);          // MCQ: doubling 150 to 300 units
  near(L.energyCharge(500) - L.energyCharge(480), 300); // MCQ
});

test('custom tariff, and blank or negative rates count as zero', () => {
  near(L.bill(100, 1, { lifeline: 1, rates: [2, 3, 0, 0, 0, 0], demand: 10, vat: 10 }).total, (150 + 75 + 10) * 1.1);
  const b = L.bill(700, 3, { lifeline: '', rates: ['', NaN, -4, undefined, 'x', ''], demand: '', vat: '' });
  finite(b, 'blank tariff'); assert.equal(b.total, 0);
  assert.equal(L.bill(250, 2, { ...structuredClone(L.EXAMPLE), vat: 0 }).total, 1980);
});

test('saving: the units come off the top slab', () => {
  near(L.saving(450, 240, 40, 5).money, 472.5); // worked example: 4 bulbs, 60 W -> 10 W, home at 450 units
  near(L.saving(150, 240, 40, 5).money, 252);   // same swap at 150 units
  assert.equal(L.saving(450, 240, 40, 5).saved, 30);
  assert.equal(L.saving(300, 100, 100, 5).money, 0);
  assert.equal(L.saving(300, 100, 100, 5).perUnit, null);
  assert.ok(L.saving(300, 100, 200, 5).money < 0);
  const all = L.saving(60, 2000, 0, 24);
  assert.equal(all.after, 0); assert.equal(all.capped, true); near(all.money, 360 * 1.05);
});

test('page presets: household totals', () => {
  const mid = [[10, 6, 6], [75, 3, 12], [150, 1, 10], [80, 1, 4], [60, 1, 5], [10, 1, 24], [700, 1, 1], [1000, 1, 0.25], [750, 1, 0.5], [1500, 0, 6]];
  const items = mid.map(([w, qty, h]) => ({ w, qty, h }));
  const u = L.usage(items);
  near(u.total, 202.35); assert.equal(u.units, 202); near(u.connectedKW, 3.035);
  items[9].qty = 1;
  assert.equal(L.usage(items).units, 472);
  assert.deepEqual(L.usage([]), { each: [], total: 0, units: 0, connectedKW: 0 });
});

test('no NaN or Infinity anywhere in the lab ranges', () => {
  for (let u = 0; u <= 700; u += 5) for (const kw of [0, 1, 10]) {
    const b = L.bill(u, kw); finite(b, `bill ${u}/${kw}`); assert.ok(b.total >= 0);
  }
  for (let u = 0; u <= 700; u += 50) for (let o = 0; o <= 2000; o += 250) for (let n = 0; n <= 2000; n += 250) for (const h of [0, 0.5, 12, 24]) {
    const s = L.saving(u, o, n, h); finite(s, `saving ${u}/${o}/${n}/${h}`); assert.ok(s.after >= 0);
  }
  finite(L.usage([{ w: 5000, qty: 20, h: 24 }], 31), 'largest input');
});

test('taka formatting', () => {
  assert.equal(L.taka(0), '৳0');
  assert.equal(L.taka(2079), '৳2,079');
  assert.equal(L.taka(3122.7), '৳3,122.70');
  assert.equal(L.taka(1234567.5), '৳12,34,567.50');
  assert.equal(L.taka(-252), '−৳252');
  assert.equal(L.taka(NaN), '—');
});
