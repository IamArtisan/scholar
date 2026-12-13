// Unit tests for public/assets/js/lib/gps.js: every formula, the printed worked-example answers,
// and sweeps over each lab's slider ranges for NaN / Infinity.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadBrowserScript } from './load.mjs';

const L = loadBrowserScript('public/assets/js/lib/gps.js').Gps;
const near = (got, want, tol = 0.01, msg = '') => assert.ok(Math.abs(got - want) <= tol, `${msg} expected ${want}, got ${got}`);
const finite = (obj, where) => { for (const [k, v] of Object.entries(obj)) if (typeof v === 'number') assert.ok(Number.isFinite(v), `${where}: ${k} = ${v}`); };
const CKM = L.C / 1000;

test('library loads with its constants', () => {
  assert.equal(typeof L, 'object');
  assert.equal(L.C, 299792458);
  assert.equal(L.DAY, 86400);
});

test('d = cΔt and Δt = d/c', () => {
  assert.equal(L.distance(1), L.C);
  assert.equal(L.distance(0), 0);
  assert.equal(L.delay(L.C), 1);
  near(L.delay(2.02e7) * 1000, 67.4, 0.05, 'worked example: 20,200 km overhead');
  near(L.distance(0.07) / 1000, 21000, 30, 'MCQ: 0.07 s');
  assert.equal(L.distance(5, 340), 1700); // thunder analogy with the speed of sound
});

test('clock error to range error: 1 µs ≈ 300 m, 1 ms ≈ 300 km, 1 ns ≈ 30 cm', () => {
  near(L.rangeError(1e-6), 300, 0.3);
  near(L.rangeError(1e-3) / 1000, 300, 0.3, 'worked example 1 ms');
  near(L.rangeError(1e-9), 0.3, 0.001);
  assert.equal(L.rangeError(-1e-6), L.rangeError(1e-6));
  assert.equal(L.rangeError(0), 0);
});

test('pseudoranges add the same clock term to every range', () => {
  const sats = [{ x: 0, y: 0 }, { x: 60, y: 0 }, { x: 30, y: 100 }];
  assert.deepEqual(L.pseudoranges(sats, { x: 30, y: 40 }), [50, 50, 60]);
  assert.deepEqual(L.pseudoranges(sats, { x: 30, y: 40 }, 3), [53, 53, 63]);
});

test('trilateration worked example: (30, 40)', () => {
  const sats = [{ x: 0, y: 0 }, { x: 60, y: 0 }, { x: 30, y: 100 }];
  const [l1, l2] = L.lines(sats, [50, 50, 60]);
  assert.deepEqual([l1.a, l1.b, l1.k], [120, 0, 3600]);
  assert.deepEqual([l2.a, l2.b, l2.k], [60, 200, 9800]);
  const r = L.trilaterate(sats, [50, 50, 60]);
  near(r.x, 30, 1e-9); near(r.y, 40, 1e-9);
});

test('trilateration recovers random receivers exactly when the clock is perfect', () => {
  const R = L.randoms(7, 400);
  for (let i = 0; i < 400; i += 8) {
    const sats = [0, 1, 2].map(j => ({ x: R[i + 2 * j] * 100, y: R[i + 2 * j + 1] * 75 }));
    const rx = { x: R[i + 6] * 100, y: R[i + 7] * 75 };
    const r = L.trilaterate(sats, L.pseudoranges(sats, rx));
    if (!r) continue; // nearly collinear draw
    near(r.x, rx.x, 1e-5); near(r.y, rx.y, 1e-5);
  }
});

test('trilateration boundaries: collinear satellites, bad input', () => {
  const line = [{ x: 10, y: 10 }, { x: 50, y: 40 }, { x: 90, y: 70 }];
  assert.equal(L.trilaterate(line, [10, 20, 30]), null);
  assert.equal(L.trilaterate(line.slice(0, 2), [10, 20]), null);
  assert.equal(L.trilaterate([{ x: 0, y: 0 }, { x: 1, y: 0 }, { x: 0, y: 1 }], [1, NaN, 1]), null);
  assert.equal(L.solveWithClock(line, [10, 20, 30]), null);
  assert.equal(L.solveWithClock([{ x: 0, y: 0 }, { x: 1, y: 0 }, { x: 0, y: 1 }], [1, Infinity, 1]), null);
});

test('solving for the clock bias too: worked lab geometry with s = 3 km', () => {
  const sats = [{ x: 0, y: 0 }, { x: 60, y: 0 }, { x: 30, y: 100 }];
  const r = L.solveWithClock(sats, [53, 53, 63]);
  near(r.x, 30, 1e-6); near(r.y, 40, 1e-6); near(r.s, 3, 1e-6);
  // ignoring the bias gives a wrong point
  const n = L.trilaterate(sats, [53, 53, 63]);
  near(n.y, 39.7, 1e-6);
  // zero bias: s comes out zero
  const z = L.solveWithClock(sats, [50, 50, 60]);
  near(z.s, 0, 1e-6); near(z.x, 30, 1e-6); near(z.y, 40, 1e-6);
});

test('1D clock worked example: x = 40 km, s = 3 km, Δt = 10 µs', () => {
  // x + s = 43, (100 − x) + s = 63
  const s = (43 + 63 - 100) / 2, x = 43 - s;
  assert.equal(s, 3); assert.equal(x, 40);
  near(L.delay(s * 1000) * 1e6, 10, 0.01);
});

test('clock solve recovers receiver and bias for the lab presets', () => {
  const pre = { good: [[[15, 60], [85, 62], [50, 8]], [45, 40]], bad: [[[38, 66], [50, 70], [62, 66]], [50, 15]] };
  for (const [name, [S, P]] of Object.entries(pre)) {
    const sats = S.map(([x, y]) => ({ x, y })), rx = { x: P[0], y: P[1] };
    for (const us of [0, 10, 25, 40]) {
      const s = CKM * us * 1e-6;
      const r = L.solveWithClock(sats, L.pseudoranges(sats, rx, s));
      assert.ok(r, `${name} ${us} µs`);
      const hit = [r, r.alt].filter(Boolean).some(c => Math.hypot(c.x - rx.x, c.y - rx.y) < 1e-4 && Math.abs(c.s - s) < 1e-4);
      assert.ok(hit, `${name} ${us} µs: one solution is the truth`);
    }
  }
});

test('DOP: spread geometry is small, clustered is large, degenerate is null', () => {
  const sats = [{ x: 0, y: 0 }, { x: 60, y: 0 }, { x: 30, y: 100 }];
  near(L.dop(sats, { x: 30, y: 40 }), 1.352, 0.001);
  near(L.dop(sats, { x: 30, y: 40 }, true), 1.361, 0.001);
  const good = [[15, 60], [85, 62], [50, 8]].map(([x, y]) => ({ x, y }));
  const bad = [[38, 66], [50, 70], [62, 66]].map(([x, y]) => ({ x, y }));
  assert.ok(L.dop(bad, { x: 50, y: 15 }, true) > 3 * L.dop(good, { x: 45, y: 40 }, true));
  assert.equal(L.dop(sats, { x: 0, y: 0 }), null); // receiver on a satellite
  // satellites in a line seen from a receiver on that line: every direction is the same line
  assert.equal(L.dop([{ x: 10, y: 10 }, { x: 50, y: 40 }, { x: 90, y: 70 }], { x: 30, y: 25 }, true), null);
  // off the line the fix is locally determined (only a mirror twin is ambiguous), so DOP is finite
  assert.ok(Number.isFinite(L.dop([{ x: 10, y: 10 }, { x: 50, y: 40 }, { x: 90, y: 70 }], { x: 70, y: 25 }, true)));
});

test('posError = DOP × range error (worked example 4.5 m vs 18 m)', () => {
  assert.equal(L.posError(1.5, 3), 4.5);
  assert.equal(L.posError(6, 3), 18);
  assert.equal(L.posError(null, 3), null);
  assert.equal(L.posError(Infinity, 3), null);
});

test('invert: identity, a known matrix, singular', () => {
  assert.deepEqual(L.invert([[1, 0], [0, 1]]), [[1, 0], [0, 1]]);
  const q = L.invert([[4, 7], [2, 6]]);
  near(q[0][0], 0.6, 1e-12); near(q[0][1], -0.7, 1e-12); near(q[1][0], -0.2, 1e-12); near(q[1][1], 0.4, 1e-12);
  assert.equal(L.invert([[1, 2], [2, 4]]), null);
});

test('orbit worked example: GPS r = 26,560 km', () => {
  const o = L.orbit(L.R_GPS);
  near(o.v, 3874, 1);
  near(o.T, 43078, 2);
  near(o.T / 3600, 11.97, 0.01);
  near(o.alt / 1000, 20189, 1);
  near(L.orbit(L.RE + 400e3).v / 1000, 7.67, 0.01);
  near(L.orbit(L.RE + 400e3).T / 60, 92, 1);
  near(L.orbit(L.RE + 35786e3).T / 3600, 23.93, 0.01);
  near(L.orbit(L.RE + 35786e3).v / 1000, 3.07, 0.01);
  assert.equal(L.orbit(0), null);
  assert.equal(L.orbit(-5), null);
});

test('relativity worked example: +45.7, −7.2, net +38.5 µs/day, ≈ 11.5 km/day', () => {
  const q = L.driftPerDay(L.R_GPS);
  near(q.gr, 45.7, 0.05); near(q.sr, -7.2, 0.05); near(q.net, 38.5, 0.05);
  near(q.error / 1000, 11.5, 0.1);
  near(L.driftPerDay(L.R_GPS, 2).error, 2 * q.error, 1e-6);
  // ISS: speed wins, the clock falls behind
  assert.ok(L.driftPerDay(L.RE + 400e3).net < 0);
  // at the surface gravity term is zero
  near(L.driftPerDay(L.RE).gr, 0, 1e-12);
  assert.equal(L.relativity(0), null);
  assert.equal(L.driftPerDay(-1), null);
});

test('the two effects cancel at r = 1.5 R', () => {
  assert.equal(L.balanceRadius(), 1.5 * L.RE);
  near(L.relativity(L.balanceRadius()).net, 0, 1e-20);
  near((L.balanceRadius() - L.RE) / 1000, 3185.5, 0.1);
});

test('degrees to metres: 1° ≈ 111 km, Dhaka longitude ≈ 101.7 km', () => {
  near(L.degToMeters(1) / 1000, 111.19, 0.01);
  near(L.degToMeters(0.00001), 1.11, 0.01);
  near(L.lonDegToMeters(1, 23.8) / 1000, 101.7, 0.05);
  near(L.lonDegToMeters(1, 90), 0, 1e-9);
  near(40000 / 360, 111, 0.2); // MCQ rounding
});

test('seeded random numbers are deterministic and in [0, 1)', () => {
  const a = L.randoms(42, 50), b = L.randoms(42, 50);
  assert.deepEqual(a, b);
  assert.notDeepEqual(a, L.randoms(43, 50));
  for (const v of a) assert.ok(v >= 0 && v < 1);
});

test('hero sweep: phone −10,000…10,000 km, every delay and range finite', () => {
  const HS = [{ x: -14000, y: 19800 }, { x: 1500, y: 21200 }, { x: 15500, y: 19000 }];
  for (let px = -10000; px <= 10000; px += 500) {
    for (const s of HS) {
      const d = Math.hypot(s.x - px, s.y);
      const dt = L.delay(d * 1000);
      assert.ok(Number.isFinite(dt) && dt > 0.06 && dt < 0.12, `px ${px}`);
      near(L.distance(dt) / 1000, d, 1e-6);
    }
  }
});

test('trilateration lab sweep: drag positions on the 100 × 75 km map, bias 0–40 µs', () => {
  const R = L.randoms(2026, 6000);
  const pts = [];
  // random spots plus the corners and the presets, including a receiver right on a satellite
  for (let i = 0; i + 1 < R.length; i += 2) pts.push({ x: Math.round(R[i] * 100), y: Math.round(R[i + 1] * 75) });
  let k = 0;
  const take = () => pts[k++ % pts.length];
  const cases = [];
  for (let n = 0; n < 700; n++) cases.push([[take(), take(), take()], take()]);
  cases.push([[{ x: 0, y: 0 }, { x: 100, y: 0 }, { x: 0, y: 75 }], { x: 0, y: 0 }]);
  cases.push([[{ x: 10, y: 10 }, { x: 50, y: 40 }, { x: 90, y: 70 }], { x: 70, y: 25 }]);
  cases.push([[{ x: 50, y: 50 }, { x: 50, y: 50 }, { x: 20, y: 10 }], { x: 30, y: 30 }]);
  for (const [sats, rx] of cases) {
    for (let us = 0; us <= 40; us += 8) {
      const s = CKM * us * 1e-6;
      const rho = L.pseudoranges(sats, rx, s);
      rho.forEach(v => assert.ok(Number.isFinite(v) && v >= 0));
      L.lines(sats, rho).forEach(l => finite(l, 'lines'));
      const n = L.trilaterate(sats, rho);
      if (n) finite(n, 'trilaterate');
      const c = L.solveWithClock(sats, rho);
      if (c) { finite({ x: c.x, y: c.y, s: c.s }, 'solveWithClock'); if (c.alt) finite(c.alt, 'alt'); }
      const d = L.dop(sats, rx, true);
      assert.ok(d === null || (Number.isFinite(d) && d >= 0), `dop ${d}`);
      const e = L.posError(d, 1);
      assert.ok(e === null || Number.isFinite(e));
    }
  }
});

test('relativity lab sweep: altitude 0–40,000 km', () => {
  for (let h = 0; h <= 40000; h += 100) {
    const r = L.RE + h * 1000;
    finite(L.orbit(r), `orbit ${h}`);
    finite(L.driftPerDay(r), `drift ${h}`);
    assert.ok(L.driftPerDay(r).gr >= 0 && L.driftPerDay(r).sr < 0);
  }
  // the plotted curve in thousands of km
  for (let x = 0; x <= 40; x += 0.2) finite(L.driftPerDay(L.RE + x * 1e6), `plot ${x}`);
});
