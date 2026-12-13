// Unit tests for public/assets/js/lib/ideal-gas.js: every formula, the printed worked-example answers,
// and sweeps over each lab's slider ranges for NaN / Infinity.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadBrowserScript } from './load.mjs';

const L = loadBrowserScript('public/assets/js/lib/ideal-gas.js').IdealGas;
const near = (got, want, tol = 0.01, msg = '') => assert.ok(Math.abs(got - want) <= tol, `${msg} expected ${want}, got ${got}`);
const rel = (got, want, r = 1e-3, msg = '') => assert.ok(Math.abs(got - want) <= Math.abs(want) * r, `${msg} expected ${want}, got ${got}`);
const fin = (x, where) => assert.ok(Number.isFinite(x), `${where}: ${x}`);
const range = (a, b, s) => { const out = []; for (let v = a; v <= b + 1e-9; v += s) out.push(+v.toFixed(6)); return out; };
const A = L.ATM;

test('library loads with constants', () => {
  assert.equal(typeof L, 'object');
  rel(L.kB, 1.38e-23, 2e-3);
  assert.equal(L.cToK(27), 300); assert.equal(L.kToC(0), -273);
  for (const g of Object.values(L.GASES)) assert.ok(g.M > 0 && [3, 5, 6].includes(g.f));
});

test('gas laws: standard values and guards', () => {
  assert.equal(L.boyle(100, 2, 0.5), 400);              // worked example
  assert.equal(L.charles(300, 300, 400), 400);          // worked example
  near(L.pressureLaw(200, 300, 320), 213.33);           // worked example
  near(L.combinedV2(1.5, 600, 300, 1, 273), 819, 1e-9); // worked example
  assert.equal(L.boyle(1, 1, 0), null); assert.equal(L.boyle(1, 1, -2), null);
  assert.equal(L.charles(1, 0, 300), null); assert.equal(L.pressureLaw(1, 0, 300), null);
  assert.equal(L.combinedV2(1, 1, 300, 0, 300), null);
});

test('ideal gas equation PV = nRT', () => {
  const n = L.moles(A, 0.01, 300);
  near(n, 0.406, 5e-4);                                  // worked example
  rel(L.molecules(A, 0.01, 300), 2.45e23, 2e-3);
  rel(L.molecules(A, 0.01, 300), n * L.NA, 1e-9);
  near(L.density(A, 0.032, 273), 1.43, 0.005);           // worked example
  near(L.volume(1, 273, A) * 1000, 22.4, 0.05);          // molar volume at STP
  near(L.pressure(0.1, 300, 0.002), 124710, 1e-6);
  near(L.temperature(L.pressure(2, 350, 0.01), 0.01, 2), 350, 1e-9);
  assert.equal(L.pressure(1, 300, 0), null); assert.equal(L.volume(1, 300, 0), null);
  assert.equal(L.moles(1, 1, 0), null); assert.equal(L.temperature(1, 1, 0), null);
  assert.equal(L.molecules(1, 1, 0), null); assert.equal(L.density(1, 1, 0), null);
});

test('kinetic theory speeds', () => {
  near(L.rmsFromPressure(A, 0.09), 1837.57, 0.01);       // worked example
  near(L.vrms(300, 0.028), 516.95, 0.01);                // worked example
  near(L.vavg(300, 0.028), 476.27, 0.01);
  near(L.vmp(300, 0.028), 422.09, 0.01);
  near(L.rmsOf([1, 2, 3, 4, 5]), 3.317, 5e-4); assert.equal(L.meanOf([1, 2, 3, 4, 5]), 3);
  assert.equal(L.rmsOf([]), null); assert.equal(L.meanOf(null), null);
  near(L.tempForVrms(2 * L.vrms(300, 0.032), 0.032), 1200, 1e-6); // worked example: 927 °C
  // ordering and ratios
  for (const T of [50, 300, 1500]) { const M = 0.032; assert.ok(L.vmp(T, M) < L.vavg(T, M) && L.vavg(T, M) < L.vrms(T, M)); }
  near(L.vrms(300, 0.002) / L.vrms(300, 0.032), 4, 1e-12);
  // P = ⅓ρc² is consistent with PV = nRT
  const rho = L.density(A, 0.028, 300); near(L.kineticPressure(rho, L.vrms(300, 0.028)), A, 1e-6);
  assert.equal(L.vrms(0, 0.028), 0); assert.equal(L.vrms(300, 0), null); assert.equal(L.vrms(-1, 0.028), null);
  assert.equal(L.rmsFromPressure(A, 0), null);
});

test('Maxwell distribution integrates to 1 and peaks at vmp', () => {
  for (const [T, M] of [[300, 0.028], [50, 0.002], [1500, 0.044]]) {
    const vp = L.vmp(T, M), top = 8 * vp, n = 4000; let s = 0;
    for (let i = 0; i < n; i++) s += L.maxwell((i + 0.5) * top / n, T, M) * top / n;
    near(s, 1, 1e-3, `area T=${T}`);
    assert.ok(L.maxwell(vp, T, M) > L.maxwell(vp * 0.95, T, M) && L.maxwell(vp, T, M) > L.maxwell(vp * 1.05, T, M));
  }
  assert.equal(L.maxwell(100, 0, 0.028), 0); assert.equal(L.maxwell(-1, 300, 0.028), 0);
});

test('kinetic energy, degrees of freedom and equipartition', () => {
  rel(L.meanKE(300), 6.21e-21, 2e-3);                    // worked example
  near(L.translationalKE(2, 300), 7482.6, 1e-6);         // worked example and CQ 4(c)
  near(L.internalEnergy(5, 1, 300), 6235.5, 1e-6);       // worked example
  assert.equal(L.gamma(5), 1.4); near(L.gamma(3), 1.667, 1e-3); near(L.gamma(6), 1.333, 1e-3);
  assert.equal(L.gamma(0), null);
  assert.deepEqual([L.dof('mono'), L.dof('di'), L.dof('poly'), L.dof('x')], [3, 5, 6, null]);
  near(L.cp(5) - L.cv(5), L.R, 1e-12); near(L.cp(3) / L.cv(3), L.gamma(3), 1e-12);
  near(3 * L.energyPerDof(300), L.meanKE(300), 1e-30);
});

test('mean free path', () => {
  const lam = L.meanFreePath(3.7e-10, 300, A);
  rel(lam, 6.72e-8, 2e-3);                               // worked example
  near(lam / 3.7e-10, 182, 1);
  rel(L.meanFreePathN(3.7e-10, A / (L.kB * 300)), lam, 1e-9);
  rel(L.meanFreePath(3.7e-10, 300, 2 * A), lam / 2, 1e-9);
  assert.equal(L.meanFreePath(0, 300, A), null); assert.equal(L.meanFreePath(3e-10, 300, 0), null);
  assert.equal(L.meanFreePathN(3e-10, 0), null); assert.equal(L.collisionRate(3e-10, 300, 0, 0.028), null);
  rel(L.collisionRate(3.7e-10, 300, A, 0.028), L.vavg(300, 0.028) / lam, 1e-9);
});

test('humidity and dew point', () => {
  near(L.relHumidity(17.5, 31.8), 55.03, 0.01);          // worked example
  near(L.dewFromTable(14.5, [[16, 13.6], [18, 15.5]]), 16.95, 0.01); // worked example
  assert.equal(L.dewFromTable(20, [[16, 13.6], [18, 15.5]]), null);
  assert.equal(L.relHumidity(1, 0), null);
  // the table values in CQ 3 match the Magnus approximation used by the lab
  near(L.svpMmHg(16), 13.6, 0.1); near(L.svpMmHg(18), 15.5, 0.1); near(L.svpMmHg(30), 31.8, 0.1);
  near(L.rhFromDew(25, 25), 100, 1e-9);
  near(L.rhFromDew(30, L.dewPoint(30, 50)), 50, 1e-6);
  assert.equal(L.dewPoint(30, 0), null);
});

test('creative questions', () => {
  // CQ 1: oxygen cylinder
  const n1 = L.moles(5 * A, 0.02, 300), n2 = L.moles(3 * A, 0.02, 290);
  near(n1, 4.061, 1e-3); near(n1 * 32, 130, 0.1); near(n2, 2.521, 1e-3);
  near(n1 - n2, 1.541, 1e-3); near(100 * (n1 - n2) / n1, 37.93, 0.01); assert.ok((n1 - n2) / n1 < 0.5);
  // CQ 2: H2 vs O2
  near(L.vrms(300, 0.002), 1934.24, 0.01); near(L.vrms(300, 0.032), 483.56, 0.01);
  near(L.tempForVrms(L.vrms(300, 0.002), 0.032), 4800, 1e-6);
  // CQ 3: humidity
  near(L.relHumidity(15.5, 31.8), 48.74, 0.01);
  // CQ 4: equal heat at constant volume
  near(L.cv(3), 12.471, 1e-9); near(L.cv(5), 20.785, 1e-9);
  near(500 / (2 * L.cv(3)), 20.05, 0.01); near(500 / (2 * L.cv(5)), 12.03, 0.01);
});

test('seeded RNG and particles are deterministic', () => {
  const a = L.makeParticles(40, 7, 190, 190), b = L.makeParticles(40, 7, 190, 190);
  assert.deepEqual(a, b);
  assert.notDeepEqual(a, L.makeParticles(40, 8, 190, 190));
  const ms = a.reduce((s, p) => s + p.vx * p.vx + p.vy * p.vy, 0) / a.length;
  near(ms, 2, 1e-9);
  for (const p of a) assert.ok(p.x >= 0 && p.x <= 190 && p.y >= 0 && p.y <= 190);
  assert.deepEqual(L.randomWalk(20, 10, 3, 340, 200), L.randomWalk(20, 10, 3, 340, 200));
  assert.deepEqual(L.makeParticles(0, 1, 10, 10), []);
});

test('simulated wall pressure agrees with kinetic theory', () => {
  // stepParticles moves the list in place, as the page does (the loader only clones return values)
  const lib = L;
  const W = 190, H = 190, N = 120, sc = 40;
  const ps = lib.makeParticles(N, 7, W, H);
  let imp = 0, t = 0;
  for (let i = 0; i < 6000; i++) { const r = lib.stepParticles(ps, 0.02, sc, W, H); imp += r.impulse; t += 0.02; }
  const measured = imp / (t * 2 * (W + H)), theory = lib.boxPressure2D(N, sc, W, H);
  near(measured / theory, 1, 0.05);
  for (const p of ps) assert.ok(p.x >= 0 && p.x <= W && p.y >= 0 && p.y <= H);
  assert.deepEqual(lib.stepParticles(ps, 0, sc, W, H), { hits: 0, impulse: 0 });
  assert.equal(lib.boxPressure2D(1, 1, 0, 1), null);
});

test('lab sweeps stay finite', () => {
  // hero box: T 100–1000 K, V 1–4 L, N 10–150
  for (const T of range(100, 1000, 50)) for (const V of range(1, 4, 0.5)) for (const N of range(10, 150, 20)) {
    fin(L.pressure(N / 1000, T, V / 1000), 'pb P'); fin(L.vrms(T, 0.028), 'pb c'); fin(L.meanKE(T), 'pb E');
    fin(L.boxPressure2D(N, 40 * Math.sqrt(T / 300), 380 * V / 4, 190), 'pb theory');
  }
  // gas-law lab: n 0.05–0.5, T 100–800, V 0.5–5
  for (const n of range(0.05, 0.5, 0.05)) for (const T of range(100, 800, 50)) for (const V of range(0.5, 5, 0.25)) fin(L.pressure(n, T, V / 1000), 'gl');
  // absolute zero lab: V0 100–500, t −200…300
  for (const V0 of range(100, 500, 50)) for (const t of range(-200, 300, 10)) { const V = L.charles(V0, 273, L.cToK(t)); fin(V, 'cz'); assert.ok(V > 0); }
  // Maxwell lab: every gas, T 50–1500
  for (const g of Object.values(L.GASES)) for (const T of range(50, 1500, 50)) {
    for (const f of [L.vrms, L.vavg, L.vmp]) fin(f(T, g.M), 'mx');
    fin(L.maxwell(L.vmp(T, g.M), T, g.M), 'mx f');
  }
  // random walk lab: P 10–200 kPa, T 100–1000, d 1–5 Å
  for (const P of range(10, 200, 10)) for (const T of range(100, 1000, 100)) for (const d of range(1, 5, 0.5)) {
    fin(L.meanFreePath(d * 1e-10, T, P * 1000), 'rw λ'); fin(L.collisionRate(d * 1e-10, T, P * 1000, 0.028), 'rw rate');
  }
  for (const s of [1, 11, 99]) for (const p of L.randomWalk(60, 80, s, 340, 200)) { assert.ok(p[0] >= 0 && p[0] <= 340 && p[1] >= 0 && p[1] <= 200); }
  // humidity lab: t 0–45, dew point −10…t
  for (const t of range(0, 45, 1)) for (const td of range(-10, t, 1)) { const rh = L.rhFromDew(t, td); fin(rh, 'hm'); assert.ok(rh > 0 && rh <= 100 + 1e-9); }
});
