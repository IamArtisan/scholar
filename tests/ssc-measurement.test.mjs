// Unit tests for public/assets/js/lib/ssc-measurement.js: every formula, the printed worked-example, creative-question
// and MCQ answers, and sweeps over each lab's slider ranges for NaN / Infinity.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadBrowserScript } from './load.mjs';

const S = loadBrowserScript('public/assets/js/lib/ssc-measurement.js').SscMeasurement;
const M = loadBrowserScript('public/assets/js/lib/measurement.js').Measurement;
const near = (got, want, tol = 1e-9, msg = '') => assert.ok(Math.abs(got - want) <= tol, `${msg} expected ${want}, got ${got}`);
const finite = (obj, where) => { for (const [k, v] of Object.entries(obj)) if (typeof v === 'number') assert.ok(Number.isFinite(v), `${where}: ${k} = ${v}`); };

test('instrument readings: 12.346 mm on three instruments', () => {
  const at = (x, i) => S.instrumentReading(x, S.INSTRUMENTS[i].lc);
  assert.deepEqual([0, 1, 2].map(i => at(12.346, i).reading), [12, 12.3, 12.35]);
  assert.deepEqual([at(12.346, 1).lo, at(12.346, 1).hi], [12.25, 12.35]);
  assert.equal(at(2.5, 0).reading, 3); // half a division rounds up
  assert.equal(at(0, 0).pct, null);
  assert.equal(at(0.3, 0).lo, 0);
  assert.equal(S.instrumentReading(-1, 1), null);
  assert.equal(S.instrumentReading(1, 0), null);
  assert.equal(S.instrumentReading(NaN, 1), null);
});

test('zoom windows hold the value', () => {
  assert.deepEqual(S.zoomWindow(12.346, 0.1), { lo: 12, hi: 13, cell: 3 });
  assert.deepEqual(S.zoomWindow(12.346, 0.01), { lo: 12.3, hi: 12.4, cell: 4 });
  assert.deepEqual(S.zoomWindow(3, 0.1), { lo: 3, hi: 4, cell: 0 });
  assert.equal(S.zoomWindow(-1, 1), null);
});

test('three-instrument lab sweep (0.8 to 19.5 mm)', () => {
  for (let i = 800; i <= 19500; i++) {
    const x = i / 1000;
    for (const I of S.INSTRUMENTS) {
      const r = S.instrumentReading(x, I.lc), w = S.zoomWindow(x, I.lc);
      finite(r, `x=${x}`); finite(w, `x=${x}`);
      assert.ok(r.lo - 1e-9 <= x && x <= r.hi + 1e-9, `${x} outside ${r.lo}..${r.hi}`);
      assert.ok(w.lo - 1e-9 <= x && x < w.hi && w.cell >= 0 && w.cell <= 9, `window at ${x}`);
    }
  }
});

test('power errors: length, square, cube', () => {
  const c = S.powerError(10, 0.5, 3);
  near(c.v, 1000); near(c.hi, 1157.625); near(c.abs, 157.625); near(c.pct, 15.7625); near(c.quick, 15);
  near(S.powerError(1, 0.02, 2).pct, 4.04);
  near(S.powerError(12, 0.05, 1).pct, 0.4167, 1e-4);
  near(S.powerError(50, 0.5, 1).pct, 1);
  assert.equal(S.powerError(5, 0, 2).abs, 0);
  assert.equal(S.powerError(1, 2, 2).lo, 0);
  assert.equal(S.powerError(0, 0.1, 2), null);
  assert.equal(S.powerError(1, -0.1, 2), null);
  assert.equal(S.powerError(1, 0.1, 4), null);
});

test('error lab sweep', () => {
  for (let a = 2; a <= 20; a += 0.5) for (let k = 0; k <= 20; k++) for (const p of [1, 2, 3]) {
    const e = S.powerError(a, k * 0.05, p); finite(e, `a=${a}`);
    assert.ok(e.lo <= e.v && e.v <= e.hi && e.pct >= e.quick - 1e-9);
  }
});

test('identify finds quantities by dimension', () => {
  const id = (...d) => S.identify(d, M.QUANTITIES);
  assert.deepEqual(id(1, 1, -2), ['force']);
  assert.deepEqual(id(1, 2, -2), ['energy']);
  assert.deepEqual(id(1, 2, -3), ['power']);
  assert.deepEqual(id(1, -1, -2), ['pressure']);
  assert.deepEqual(id(1, -3, 0), ['density']);
  assert.deepEqual(id(1, 1, -1), ['momentum']);
  assert.deepEqual(id(0, 0, 0), []);
  assert.ok(S.QUANTITY_IDS.every(i => M.QUANTITIES[i]), 'every id exists in measurement.js');
});

test('student readings are judged part by part', () => {
  assert.equal(S.checkReading(2.3, 4, 2.3, 4), 'ok');
  assert.equal(S.checkReading(2.3, 5, 2.3, 4), 'div');
  assert.equal(S.checkReading(2.4, 4, 2.3, 4), 'main');
  assert.equal(S.checkReading(2.4, 5, 2.3, 4), 'both');
  assert.equal(S.checkReading(null, 4, 2.3, 4), 'empty');
});

test('typed numbers', () => {
  assert.equal(S.parseNum('২.৫'), 2.5);
  assert.equal(S.parseNum(' −3 '), -3);
  assert.equal(S.parseNum('1,200'), 1200);
  assert.equal(S.parseNum('1e-3'), 0.001);
  for (const bad of ['', '.', 'abc', '1.2.3', '1e999', null, undefined]) assert.equal(S.parseNum(bad), null, String(bad));
});

test('printing', () => {
  assert.equal(S.pretty(2500), '2500');
  assert.equal(S.pretty(0), '0');
  assert.equal(S.pretty(-0.5), '−0.5');
  assert.equal(S.pretty(5e-4), '5 × 10⁻⁴');
  assert.equal(S.pretty(1.5e11), '1.5 × 10¹¹');
  assert.equal(S.pretty(null), '—');
  assert.equal(S.pretty(Infinity), '—');
});

test('unit staircase', () => {
  near(M.convertPrefix(2.5, 3, 0), 2500);
  near(M.convertPrefix(1, 0, -2, 2), 1e4);
  near(M.convertPrefix(1, 0, -2, 3), 1e6);
  near(M.convertPrefix(2, -1, 0, 3), 2e-3); // 2 L
  near(M.convertPrefix(0.5, -1, 0, 3), 5e-4);
  for (const pow of [1, 2, 3]) for (let f = -3; f <= 3; f++) for (let t = -3; t <= 3; t++) {
    const r = M.convertPrefix(2.5, f, t, pow); assert.ok(Number.isFinite(r) && r > 0);
    near(M.convertPrefix(r, t, f, pow), 2.5, 1e-9);
  }
});

test('vernier lab: every slider position reads back exactly', () => {
  for (let i = 50; i <= 450; i++) for (let k = -4; k <= 4; k++) {
    const x = i / 100, z = M.zeroError(k < 0 ? 10 + k : k, 10, 0.01, k < 0 ? -1 : 1);
    near(z, k * 0.01);
    const r = M.scaleReading(x + z, 0.1, 10); finite(r, `x=${x}`);
    assert.ok(Number.isInteger(r.div) && r.div >= 0 && r.div < 10);
    near(r.msr + r.div * 0.01, r.reading);
    near(M.corrected(r.reading, z), x, 1e-9, `x=${x} k=${k}`);
  }
});

test('screw gauge lab: every slider position reads back exactly', () => {
  for (const [pitch, N] of [[1, 100], [0.5, 50]]) for (let i = 30; i <= 480; i++) for (let k = -5; k <= 5; k++) {
    const x = i / 100, lc = M.leastCount(pitch, N), z = M.zeroError(k < 0 ? N + k : k, N, lc, k < 0 ? -1 : 1);
    near(lc, 0.01); near(z, k * 0.01);
    const r = M.scaleReading(x + z, pitch, N); finite(r, `x=${x}`);
    assert.ok(Number.isInteger(r.div) && r.div >= 0 && r.div < N);
    near(r.msr + r.div * lc, r.reading);
    near(M.corrected(r.reading, z), x, 1e-9, `x=${x} k=${k}`);
  }
});

test('worked examples', () => {
  assert.equal(S.kmhToMs(90), 25);
  assert.equal(S.msToKmh(25), 90);
  near(S.density(1e-3, 1e-6), 1000, 1e-6);
  assert.equal(S.density(1, 0), null);
  assert.equal(S.perItem(15, 300 / 2), 0.1);       // book page, mm
  assert.equal(S.perItem(36, 20), 1.8);            // pendulum
  assert.equal(S.perItem(0.2, 20), 0.01);
  assert.equal(S.perItem(1, 0), null);
  near(M.leastCount(1, 20), 0.05);
  near(M.vernierConstant(1, 20), 0.05);
  near(M.reading(3.2, 7, 0.01), 3.27);
  near(M.corrected(1.56, -0.02), 1.58);
  near(M.leastCount(0.5, 50), 0.01);
  near(M.corrected(M.reading(3, 42, 0.01), 0.04), 3.38);
  assert.ok(M.checkEquation('length', [['velocity', 1], ['time', 1]]).ok);
  assert.ok(M.checkEquation('length', [['acceleration', 1], ['time', 2]]).ok);
  assert.ok(M.checkEquation('pressure', [['force', 1], ['area', -1]]).ok);
});

test('creative question 1: aluminium cylinder', () => {
  const d = M.reading(2.4, 5, 0.01), h = M.reading(7.9, 8, 0.01);
  near(d, 2.45); near(h, 7.98);
  const V = S.cylinderVolume(d, h);
  near(V, 37.62, 0.005); near(S.density(101.6, V), 2.70, 0.005);
});
test('creative question 2: copper wire', () => {
  near(M.corrected(M.reading(1, 27, 0.01), 0.03), 1.24);
  assert.equal(S.perItem(25, 20), 1.25); assert.equal(S.perItem(0.5, 20), 0.025);
  near(0.025 / 1.25 * 100, 2); near(0.005 / 1.24 * 100, 0.40, 0.005);
  assert.ok(1.24 > 1.25 - 0.025 && 1.24 < 1.25 + 0.025);
});
test('creative question 3: card', () => {
  const e = S.areaError(20, 0.5, 10, 0.5);
  near(e.v, 200); near(e.hi, 215.25); near(e.abs, 15.25); near(e.pct, 7.6, 0.05); near(e.quick, 7.5);
  const len = S.areaError(20, 0.05, 10, 0.5), wid = S.areaError(20, 0.5, 10, 0.05);
  near(len.hi, 210.525); near(len.pct, 5.26, 0.005);
  near(wid.hi, 206.025); near(wid.pct, 3.01, 0.005);
  assert.equal(S.areaError(0, 0.1, 1, 0.1), null);
});
test('creative question 4: car and a wrong formula', () => {
  assert.equal(S.kmhToMs(54), 15);
  assert.equal(S.kineticEnergy(1200, 15), 135000);
  const c = M.checkEquation('length', [['acceleration', 1], ['time', 1]]);
  assert.equal(c.ok, false); assert.equal(c.rhsStr, '[LT⁻¹]');
});
test('MCQ numbers', () => {
  assert.equal(S.kmhToMs(72), 20);
  near(M.reading(4.5, 6, 0.01), 4.56); near(M.corrected(3.48, 0.02), 3.46);
  near(M.leastCount(1, 100), 0.01); near(M.pitch(2.5, 5), 0.5);
});
