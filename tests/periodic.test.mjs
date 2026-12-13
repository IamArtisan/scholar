// Unit tests for public/assets/js/lib/periodic.js: every formula, the printed worked-example and CQ answers,
// and sweeps over each lab's slider ranges for NaN / Infinity.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadBrowserScript } from './load.mjs';

const P = loadBrowserScript('public/assets/js/lib/periodic.js').Periodic;
const near = (got, want, tol = 0.01, msg = '') => assert.ok(Math.abs(got - want) <= tol, `${msg} expected ${want}, got ${got}`);
const finite = (obj, where) => { for (const [k, v] of Object.entries(obj)) if (typeof v === 'number') assert.ok(Number.isFinite(v), `${where}: ${k} = ${v}`); };
const range = (a, b, s) => { const out = []; for (let v = a; v <= b + 1e-9; v += s) out.push(+v.toFixed(6)); return out; };
const PI = Math.PI;

test('library loads', () => { assert.equal(typeof P, 'object'); assert.equal(P.G, 9.8); });

test('period, frequency and angular frequency', () => {
  near(P.omegaFromPeriod(0.5), 4 * PI, 1e-9);
  assert.equal(P.freqFromPeriod(0.5), 2);
  near(P.periodFromOmega(10), 0.628, 0.001);
  assert.equal(P.omegaFromPeriod(0), 0);
  assert.equal(P.freqFromPeriod(-1), 0);
  assert.equal(P.periodFromOmega(0), Infinity);
});

test('SHM: x, v, a and their extremes', () => {
  const s = P.shm(0.05, 10, PI / 6, 0);
  near(s.x, 0.025, 1e-9); near(s.v, 0.433, 0.001); near(s.a, -2.5, 1e-9);
  const c = P.shm(1, 2, 0, 0);
  assert.equal(c.x, 0); assert.equal(c.v, 2); assert.equal(c.a, 0);
  const e = P.shm(1, 2, PI / 2, 0);
  assert.equal(e.v, 0); near(e.a, -4, 1e-12);
  assert.equal(P.maxSpeed(0.05, 10), 0.5); near(P.maxAccel(0.05, 10), 5, 1e-12);
  assert.equal(P.maxSpeed(0.1, 10), 1);
  assert.equal(P.accelAt(5, 0), 0);
});

test('v = ω√(A² − x²) and its boundaries', () => {
  near(P.speedAt(0.1, PI, 0.06), 0.251, 0.001);
  near(P.accelAt(PI, 0.06), -0.592, 0.001);
  assert.equal(P.speedAt(0.1, 5, 0.1), 0);
  assert.equal(P.speedAt(0.1, 5, 0), 0.5);
  assert.equal(P.speedAt(0.1, 5, 0.2), null);
});

test('time from centre and phase difference', () => {
  near(P.timeFromCentre(0.1, P.omegaFromPeriod(2.4), 0.05), 0.2, 1e-9);
  near(P.timeFromCentre(1, 1, 1), PI / 2, 1e-12);
  assert.equal(P.timeFromCentre(1, 1, 2), null);
  assert.equal(P.timeFromCentre(0, 1, 0), null);
  near(P.phaseDiff(0, PI / 2), PI / 2, 1e-12);
  near(P.phaseDiff(PI / 3, PI / 2), PI / 6, 1e-12);
  near(P.phaseDiff(0, 3 * PI / 2), -PI / 2, 1e-12);
  near(P.phaseDiff(0, PI), PI, 1e-12);
  assert.equal(P.phaseDiff(1, 1 + 2 * PI), 0);
});

test('spring–mass, vertical spring, series and parallel', () => {
  assert.equal(P.springOmega(0.5, 200), 20);
  near(P.springPeriod(0.5, 200), 0.314, 0.001);
  near(P.periodFromExtension(0.049), 0.444, 0.001);
  assert.equal(P.seriesK(100, 100), 50); assert.equal(P.parallelK(100, 100), 200);
  near(P.springPeriod(1, P.seriesK(100, 100)), 0.889, 0.001);
  near(P.springPeriod(1, P.parallelK(100, 100)), 0.444, 0.001);
  near(P.springPeriod(4, 50) / P.springPeriod(1, 50), 2, 1e-12);
  near(P.staticExtension(0.5, 100), 0.049, 1e-12);
  assert.equal(P.springPeriod(0, 10), 0); assert.equal(P.springOmega(1, 0), 0);
  assert.equal(P.seriesK(0, 0), 0); assert.equal(P.staticExtension(1, 0), 0); assert.equal(P.periodFromExtension(0), 0);
});

test('simple and seconds pendulum', () => {
  near(P.pendulumPeriod(1), 2.007, 0.001);
  near(P.pendulumPeriod(1, 1.62), 4.937, 0.001);
  near(P.pendulumPeriod(1, 9.8 / 6) / P.pendulumPeriod(1), Math.sqrt(6), 1e-9);
  near(P.secondsLength(), 0.993, 0.001);
  near(P.pendulumPeriod(P.secondsLength()), 2, 1e-12);
  near(P.gFromPendulum(0.6, 1.55), 9.86, 0.005);
  near(P.pendulumPeriod(1.21) / P.pendulumPeriod(1), 1.1, 1e-9);
  near(P.pendulumLength(2, 1.62), 1.62 / PI ** 2, 1e-12);
  assert.equal(P.pendulumPeriod(0), 0); assert.equal(P.pendulumPeriod(1, 0), 0); assert.equal(P.gFromPendulum(1, 0), 0);
});

test('large-amplitude period and small-angle error', () => {
  near(P.smallAngleError(10), 0.19, 0.005);
  near(P.smallAngleError(30), 1.74, 0.01);
  near(P.smallAngleError(60), 7.32, 0.01);
  near(P.smallAngleError(0), 0, 1e-12);
  near(P.pendulumPeriodExact(1, 9.8, 0), P.pendulumPeriod(1), 1e-12);
  assert.ok(Number.isFinite(P.pendulumPeriodExact(1, 9.8, 180)));
  near(P.agm(1, 1), 1, 1e-15);
});

test('RK4 pendulum keeps its energy and period', () => {
  const L = 1, g = 9.8, th0 = 30 * PI / 180, dt = 0.001;
  let th = th0, om = 0, t = 0, crossings = [];
  const E = (a, w) => 0.5 * L * L * w * w + g * L * (1 - Math.cos(a));
  const E0 = E(th, om);
  while (crossings.length < 3) {
    const prev = th;
    [th, om] = P.pendulumStep(th, om, dt, L, g); t += dt;
    if (prev > 0 && th <= 0) crossings.push(t - dt * th / (th - prev));
  }
  near(E(th, om), E0, 1e-6);
  near(crossings[2] - crossings[1], P.pendulumPeriodExact(L, g, 30), 1e-4);
  assert.deepEqual(P.pendulumStep(0.3, 0, 0.01, 0), [0.3, 0]);
});

test('clock drift: seconds pendulum taken to g = 9.78 (CQ 3)', () => {
  const L = P.secondsLength();
  const T = P.pendulumPeriod(L, 9.78);
  near(L, 0.9929, 0.0001); near(T, 2.002, 0.0005);
  near(P.clockDrift(2, T), -88, 0.5);
  near((L - P.secondsLength(9.78)) * 1000, 2.0, 0.05);
  assert.equal(P.clockDrift(2, 2), 0); assert.equal(P.clockDrift(2, 0), 0);
});

test('energy in SHM', () => {
  assert.deepEqual(P.energy(200, 0.1, 0.05), { E: 1, U: 0.25, K: 0.75 });
  const e = P.energy(80, 0.05, 0.025);
  near(e.E, 0.1, 1e-12); near(e.U, 0.025, 1e-12); near(e.K / e.U, 3, 1e-9);
  near(P.xWhereKisNtimesU(0.1, 1), 0.0707, 0.0001);
  near(P.xWhereKisNtimesU(0.1, 3), 0.05, 1e-12);
  assert.equal(P.energy(200, 0.1, 0.1).K, 0);
  assert.equal(P.energy(200, 0.1, 0).U, 0);
});

test('damping and resonance', () => {
  near(P.gammaFromHalfLife(5), 0.139, 0.001);
  near(P.envelope(1, P.gammaFromHalfLife(5), 10), 0.25, 1e-12);
  assert.equal(P.gammaFromHalfLife(0), 0);
  assert.equal(P.damped(1, 5, 0, 0).type, 'under');
  near(P.damped(1, 5, 0, 2 * PI / 5).x, 1, 1e-9);
  assert.equal(P.damped(1, 5, 5, 0).type, 'critical');
  assert.equal(P.damped(1, 5, 8, 0).type, 'over');
  for (const g of [0.5, 5, 8]) near(P.damped(1, 5, g, 0).x, 1, 1e-9, `x(0) at γ=${g}`);
  assert.equal(P.resonanceRatio(0, 0.3), 1);
  near(P.resonanceRatio(1, 0.1), 5, 1e-9);
  assert.equal(P.resonanceRatio(1, 0), Infinity);
  near(P.resonancePeak(0.1), 0.98995, 1e-5);
  assert.equal(P.resonancePeak(1), 0);
});

test('worked examples printed on the page', () => {
  near(P.omegaFromPeriod(60 / 120), 12.57, 0.005);
  near(P.freqFromPeriod(P.periodFromOmega(10)), 1.59, 0.005);
  near(P.springPeriod(0.2, 80), 0.314, 0.001); assert.equal(P.maxSpeed(0.05, P.springOmega(0.2, 80)), 1);
  near(1 * 1.62 / 9.8, 0.165, 0.001);
  const c4 = P.shm(0.04, 5 * PI, PI / 3, 0.1);
  near(c4.phase, 5 * PI / 6, 1e-12); near(c4.v, -0.544, 0.001);
  near(P.phaseDiff(PI / 3, PI / 2) * 180 / PI, 30, 1e-9);
});

test('hero lab sweep: m, k, A, t', () => {
  for (const m of range(0.1, 2, 0.1)) for (const k of range(10, 200, 5)) {
    const w = P.springOmega(m, k), T = P.springPeriod(m, k);
    assert.ok(w > 0 && T > 0 && Number.isFinite(1 / T));
    for (const A of [0.02, 0.12, 0.2]) for (const t of range(0, 3, 0.25)) {
      const s = P.shm(A, w, 0, t); finite(s, `m=${m} k=${k} A=${A} t=${t}`);
      assert.ok(Math.abs(s.x) <= A + 1e-12);
    }
  }
});

test('phase lab sweep: δ₁, δ₂, t', () => {
  const w = P.omegaFromPeriod(4);
  for (const d1 of range(0, 360, 15)) for (const d2 of range(0, 360, 15)) {
    const d = P.phaseDiff(d1 * PI / 180, d2 * PI / 180);
    assert.ok(Number.isFinite(d) && d > -PI - 1e-12 && d <= PI + 1e-12);
    for (const t of [0, 1.3, 4]) finite(P.shm(1, w, d1 * PI / 180, t), 'rc');
  }
});

test('pendulum lab sweep: L, θ₀, g', () => {
  for (const g of [9.8, 1.62, 3.71]) for (const L of range(0.1, 3, 0.05)) {
    const T0 = P.pendulumPeriod(L, g);
    assert.ok(Number.isFinite(T0) && T0 > 0 && Number.isFinite(1 / T0));
    for (const th of range(2, 80, 6)) {
      assert.ok(Number.isFinite(P.pendulumPeriodExact(L, g, th)) && Number.isFinite(P.smallAngleError(th)));
      let s = [th * PI / 180, 0];
      for (let i = 0; i < 400; i++) s = P.pendulumStep(s[0], s[1], 0.05 / 8, L, g);
      assert.ok(s.every(Number.isFinite) && Math.abs(s[0]) <= th * PI / 180 + 1e-6);
    }
    assert.ok(Number.isFinite(P.secondsLength(g)));
  }
});

test('energy lab sweep: k, A, x', () => {
  for (const k of range(50, 400, 10)) for (const A of range(0.05, 0.2, 0.01)) for (const pct of range(-100, 100, 5)) {
    const e = P.energy(k, A, A * pct / 100); finite(e, 'energy');
    assert.ok(e.K >= 0 && Math.abs(e.K + e.U - e.E) < 1e-12);
  }
});

test('damping lab sweep: γ, ω/ω₀ (Infinity only at γ = 0, r = 1)', () => {
  for (const g of range(0, 10, 0.25)) {
    for (const t of range(0, 6, 0.1)) finite(P.damped(1, 5, g, t), `γ=${g} t=${t}`);
    for (const r of range(0, 3, 0.05)) {
      const v = P.resonanceRatio(r, g / 5);
      if (g === 0 && Math.abs(r - 1) < 1e-9) assert.equal(v, Infinity);
      else assert.ok(Number.isFinite(v), `γ=${g} r=${r}`);
    }
    assert.ok(Number.isFinite(P.resonancePeak(g / 5)));
  }
});
