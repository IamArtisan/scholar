// Unit tests for public/assets/js/lib/atomic-nuclear.js: every formula, the printed worked-example answers,
// and sweeps over each lab's slider ranges for NaN / Infinity.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadBrowserScript } from './load.mjs';

const L = loadBrowserScript('public/assets/js/lib/atomic-nuclear.js').AtomicNuclear;
const NM = 1e-9, ANG = 1e-10;
const near = (got, want, tol = 0.01, msg = '') => assert.ok(typeof got === 'number' && Math.abs(got - want) <= tol, `${msg} expected ${want}, got ${got}`);
const finite = (v, where) => assert.ok(Number.isFinite(v), `${where} = ${v}`);
const range = (a, b, s) => { const out = []; for (let x = a; x <= b + 1e-9; x += s) out.push(+x.toFixed(6)); return out; };
const nuclide = (s, A) => L.NUCLIDES.find(q => q[0] === s && q[2] === A);
const lam = (a, b, Z = 1) => L.transition(a, b, Z).lambda / NM;

test('Rutherford: closest approach and deflection', () => {
  near(L.closest(79, 5.5), 41.4, 0.05);                                             // worked example
  near((9e9 * 2 * 79 * L.QE ** 2) / (5.5e6 * L.QE) / 1e-14, 4.14, 0.005);           // the same in SI units
  near(L.closest(79, 11), L.closest(79, 5.5) / 2, 1e-12);                           // MCQ
  const D = L.closest(79, 5.5);
  near(L.scatterAngle(79, 5.5, D / 2), 90, 1e-9);
  near(L.scatterAngle(79, 5.5, 0), 180, 1e-9);
  near(L.closestAt(79, 5.5, 0), D, 1e-9);
  // energy and angular momentum at the turning point: v²/v0² = 1 − D/r and v r = v0 b
  const r = L.closestAt(79, 5.5, 20);
  near(1 - D / r, (20 / r) ** 2, 1e-9);
  assert.equal(L.closest(79, 0), null);
  assert.equal(L.scatterAngle(0, 5, 10), null);
});

test('Rutherford: drawn path agrees with the formulas over the lab ranges', () => {
  for (const [Z, A] of [[79, 197], [47, 107], [29, 63]]) for (const K of range(2, 10, 0.5)) {
    assert.ok(L.closest(Z, K) > L.nuclearRadius(A) + L.nuclearRadius(4), `Z=${Z} K=${K} stays outside the nucleus`);
    for (const b of [0, 0.5, 1, 20, 50, 100, -12, -96]) {
      const p = L.path(Z, K, b, 260, 400), at = `Z=${Z} K=${K} b=${b}`;
      assert.ok(p.length > 2, at);
      p.flat().forEach(v => finite(v, at));
      const rm = L.closestAt(Z, K, b), got = Math.min(...p.map(q => Math.hypot(...q)));
      assert.ok(got >= rm - 1e-6 && got < rm * 1.02, `${at}: path comes to ${got}, formula ${rm}`);
      finite(L.scatterAngle(Z, K, b), at);
    }
  }
  // far away the direction of travel matches θ
  const p = L.path(79, 5.5, 20, 1e6, 200000), n = p.length, dir = (Math.atan2(p[n - 1][1] - p[n - 2][1], p[n - 1][0] - p[n - 2][0]) * 180) / Math.PI;
  near(dir, L.scatterAngle(79, 5.5, 20), 0.1);
  assert.equal(L.path(79, 0, 10, 100), null);
});

test('Bohr model: radius, speed, energy, angular momentum', () => {
  [[1, 0.53, 2.19, -13.6], [2, 2.12, 1.095, -3.4], [3, 4.77, 0.73, -1.51], [4, 8.48, 0.5475, -0.85]].forEach(([n, r, v, E]) => { // table
    near(L.radius(n) / ANG, r, 1e-9); near(L.speed(n) / 1e6, v, 1e-9); near(L.energy(n), E, 0.002);
  });
  near(L.angularMomentum(2) / 1e-34, 2.11, 0.005);                                  // worked example
  // the rounded constants agree with the first-principles formulas within 1%
  const k = 9e9, hb = L.H / (2 * Math.PI);
  near(hb ** 2 / (L.ME * k * L.QE ** 2) / L.A0, 1, 0.01);
  near((k * L.QE ** 2) / hb / L.V1, 1, 0.01);
  near((k * L.QE) / (2 * L.A0) / L.E1, 1, 0.01);
  for (const n of [1, 2, 5]) near((L.ME * L.speed(n) * L.radius(n)) / L.angularMomentum(n), 1, 0.01);
  near(L.energy(2, 2), L.energy(1), 1e-12);
  near(L.energy(3) + 13.6, 12.09, 0.005);                                           // worked example
  near(13.6 / 2.6, 5.23, 0.005);                                                    // 11 eV reaches no level
  for (const bad of [0, -1, 1.5]) { assert.equal(L.energy(bad), null); assert.equal(L.radius(bad), null); assert.equal(L.speed(bad), null); }
});

test('hydrogen spectrum', () => {
  near(1 / L.transition(3, 2).lambda / 1e6, 1.524, 0.0005); near(lam(3, 2), 656.3, 0.05); near(L.transition(3, 2).dE, 1.89, 0.002); // worked example
  near(lam(2, 1), 121.5, 0.05); near(L.seriesLimit(1) / NM, 91.2, 0.05);            // worked example
  near(lam(3, 2, 2), 164.1, 0.05);                                                  // worked example
  // series table: first line and limit
  [[2, 656.3, 364.6], [3, 1875, 820], [4, 4051, 1459], [5, 7458, 2279]].forEach(([n, a, b]) => { near(lam(n + 1, n), a, 0.6); near(L.seriesLimit(n) / NM, b, 0.6); });
  near((L.H * L.C) / (L.transition(3, 2).dE * L.QE) / NM / lam(3, 2), 1, 0.005);     // E = hc/λ agrees with Rydberg
  // CQ 1
  near(L.energy(4) + 13.6, 12.75, 1e-9); near(L.radius(4) / ANG, 8.48, 1e-9);
  assert.equal(L.lineCount(4), 6); assert.equal(L.lineCount(5), 10); assert.equal(L.lineCount(1), 0);
  [[4, 1, 97.2, 'uv'], [3, 1, 102.6, 'uv'], [2, 1, 121.5, 'uv'], [3, 2, 656.3, 'visible'], [4, 2, 486.2, 'visible'], [4, 3, 1875, 'ir']].forEach(([a, b, w, g]) => {
    near(lam(a, b), w, 0.6); assert.equal(L.region(L.transition(a, b).lambda), g);
  });
  // the four visible Balmer lines, and the MCQ energies
  [[3, 656], [4, 486], [5, 434], [6, 410]].forEach(([n, w]) => { near(lam(n, 2), w, 0.6); assert.equal(L.region(L.transition(n, 2).lambda), 'visible'); });
  [[2, 1, 10.2], [6, 5, 0.17], [3, 2, 1.89], [4, 2, 2.55]].forEach(([a, b, E]) => near(L.transition(a, b).dE, E, 0.005));
});

test('Bohr lab: every pair of levels and every ion', () => {
  for (const Z of [1, 2, 3]) for (const a of range(1, 6, 1)) for (const b of range(1, 6, 1)) {
    const t = L.transition(a, b, Z), at = `Z=${Z} ${a}->${b}`;
    if (a === b) { assert.equal(t.type, 'none', at); assert.equal(t.lambda, null, at); continue; }
    assert.equal(t.type, a > b ? 'emit' : 'absorb', at);
    assert.ok(t.lambda >= 10 * NM && t.lambda <= 1e4 * NM, `${at}: ${t.lambda} fits the 10 nm to 10 µm axis`);
    finite(t.f, at); assert.ok(t.dE > 0, at);
    near(t.lambda, L.transition(b, a, Z).lambda, 1e-20, at);
  }
  assert.equal(L.transition(0, 2), null);
  assert.equal(L.region(null), null);
});

test('nucleus: size and density', () => {
  near(L.nuclearRadius(27), 3.6, 1e-9); near(L.nuclearRadius(216) / L.nuclearRadius(27), 2, 1e-9); // worked example
  near(L.nuclearRadius(197), 7, 0.05);
  near(L.nuclearRadius(27) / L.nuclearRadius(64), 0.75, 1e-9);                      // MCQ
  near(L.nuclearDensity() / 1e17, 2.3, 0.05);
  near((L.nuclearDensity() * 5e-6) / 1e12, 1, 0.2);                                 // a 5 cm³ teaspoon: about 10⁹ tonnes
  assert.equal(L.nuclearRadius(0), null);
});

test('mass defect and binding energy', () => {
  const per = q => L.bindingPer(q[1], q[2], q[3]), He = nuclide('He', 4);
  near(L.massDefect(2, 4, He[3]), 0.030378, 1e-9); near(L.binding(2, 4, He[3]), 28.3, 0.005); near(per(He), 7.07, 0.005); // worked example
  near(per(nuclide('Fe', 56)), 8.79, 0.005); near(per(nuclide('Au', 197)), 7.92, 0.005); near(per(nuclide('U', 238)), 7.57, 0.005); // MCQ
  near(per(nuclide('U', 235)), 7.591, 0.0005); near(L.binding(92, 235, 235.04393), 1783.9, 0.05); // CQ 3
  near(0.02 * L.U_MEV, 18.63, 1e-9);
  near((L.U_KG * L.C ** 2) / L.QE / 1e6 / L.U_MEV, 1, 0.005);
  near(L.binding(1, 1, L.MH), 0, 1e-9);                                             // a single proton is not bound
  assert.equal(L.massDefect(5, 4, 4), null);
  // lab: slider 0..31, presets, and the shape described in the text
  assert.equal(L.NUCLIDES.length, 32);
  assert.deepEqual([0, 3, 18, 30].map(i => L.NUCLIDES[i][0] + L.NUCLIDES[i][2]), ['H2', 'He4', 'Fe56', 'U235']);
  L.NUCLIDES.forEach((q, i) => { const e = per(q); assert.ok(e > 1 && e < 8.8, `${q[0]}-${q[2]}: ${e}`); if (i) assert.ok(q[2] >= L.NUCLIDES[i - 1][2]); });
  const top = L.NUCLIDES.reduce((a, b) => (per(b) > per(a) ? b : a));
  assert.ok(top[2] >= 50 && top[2] <= 62);
  assert.ok(per(He) > per(nuclide('Li', 6)) && per(nuclide('C', 12)) > per(nuclide('N', 14)) && per(nuclide('O', 16)) > per(nuclide('F', 19)));
});

test('decay: daughters, counts and the uranium series', () => {
  assert.deepEqual(L.decayCount(92, 238, 82, 206), { alpha: 8, beta: 6 });          // worked example
  assert.equal(L.decayCount(92, 238, 82, 207), null);
  assert.deepEqual(L.daughter(88, 226, 1, 0), { Z: 86, A: 222 });                   // MCQ
  assert.deepEqual(L.daughter(92, 238, 3, 2), { Z: 88, A: 226 });                   // MCQ: Z falls by 4
  assert.equal(L.daughter(2, 4, 2, 0), null);
  near(L.qValue([238.050788], [234.043601, 4.002602]), 4.27, 0.005);                // worked example
  const S = L.U_SERIES;
  assert.equal(S.length, 15);
  S.forEach((q, i) => {
    if (i === S.length - 1) { assert.equal(q[3], null); assert.equal(q[4], null); return; }
    const d = L.daughter(q[1], q[2], q[4] === 'a' ? 1 : 0, q[4] === 'b' ? 1 : 0);
    assert.deepEqual(d, { Z: S[i + 1][1], A: S[i + 1][2] }, `step ${i}`);
    assert.ok(q[3] > 0);
  });
  assert.equal(S.filter(q => q[4] === 'a').length, 8);
});

test('decay law, half-life, mean life and activity', () => {
  near(L.decayConstant(8), 0.0866, 0.00005); near(L.meanLife(8), 11.5, 0.05); near(L.remaining(24, 8), 0.125, 1e-12); // worked example
  near(L.halfLifeFrom(0.2, 10), 4.31, 0.005); near(Math.log(5) / 10, 0.161, 0.0005); // worked example
  const n = L.nucleiIn(1, 226), T = 1600 * L.YEAR;                                  // worked example: 1 g radium
  near(n / 1e21, 2.66, 0.005); near(T / 1e10, 5.05, 0.005); near(L.decayConstant(T) / 1e-11, 1.37, 0.005); near(L.activity(T, n) / 1e10, 3.66, 0.005);
  near(L.age(0.6, 5730), 4223, 0.5); near(5730 / Math.LN2, 8267, 0.6);              // worked example
  near(L.decayConstant(3.82), 0.1815, 0.0001); near(L.age(0.4, 3.82), 5.05, 0.005); near(L.remaining(7.64, 3.82), 0.25, 1e-12); near(L.remaining(38.2, 3.82) * 100, 0.098, 0.0005); // CQ 2
  near(L.remaining(20, 5), 1 / 16, 1e-12); near(L.decayConstant(10), 0.0693, 0.0001); near(L.meanLife(10), 14.43, 0.005); // MCQs
  near(L.remaining(L.meanLife(7), 7), 0.368, 0.0005); near(1 / Math.LN2, 1.443, 0.0005);
  near(L.remaining(3, 7), Math.exp(-L.decayConstant(7) * 3), 1e-12);
  assert.equal(L.remaining(0, 5), 1); assert.equal(L.age(1, 5), 0);
  for (const v of [L.decayConstant(0), L.remaining(1, 0), L.remaining(-1, 5), L.age(0, 5), L.halfLifeFrom(1, 5), L.activity(0, 5)]) assert.equal(v, null);
});

test('decay simulator: seeded, repeatable and close to the law', () => {
  const t = L.decayTimes(400, 2026);
  assert.deepEqual(t, L.decayTimes(400, 2026));
  assert.notDeepEqual(t, L.decayTimes(400, 2027));
  assert.deepEqual([0, 1, 2, 3, 4, 5, 6].map(x => L.alive(t, x)), [400, 193, 99, 59, 31, 11, 7]);
  for (let seed = 2026; seed < 2046; seed++) for (const n of range(20, 400, 20)) {
    const s = L.decayTimes(n, seed); let last = n;
    s.forEach(v => { finite(v, `seed ${seed}`); assert.ok(v >= 0); });
    for (const x of range(0, 6, 0.5)) { const k = L.alive(s, x); assert.ok(k <= last && k >= 0); last = k; }
  }
  const big = L.decayTimes(100000, 5);
  for (const x of [0.5, 1, 2, 3.5]) near(L.alive(big, x) / 100000, L.remaining(x, 1), 0.006, `t=${x}`);
  assert.deepEqual(L.decayTimes(0, 1), []); assert.equal(L.decayTimes(-1, 1), null);
});

test('fission, fusion and power', () => {
  const Ba = 140.914411, Kr = 91.926156, U = 235.04393;
  near(U - Ba - Kr - 2 * L.MN, 0.186033, 1e-9); near(L.qValue([U, L.MN], [Ba, Kr, 3 * L.MN]), 173.3, 0.05); // worked example
  near(L.qValue([2.014102, 3.016049], [4.002602, L.MN]), 17.59, 0.005);             // CQ 4
  near(17.59 / 5, 3.52, 0.005); near(173.3 / 236, 0.734, 0.0005); near(3.52 / 0.734, 4.8, 0.05);
  near(L.bindingPer(56, 141, Ba), 8.326, 0.0006); near(L.bindingPer(36, 92, Kr), 8.513, 0.0006); // CQ 3: Q equals the gain in binding energy
  const after = L.binding(56, 141, Ba) + L.binding(36, 92, Kr);
  near(after, 1957.2, 0.05); near(after - L.binding(92, 235, U), L.qValue([U, L.MN], [Ba, Kr, 3 * L.MN]), 1e-6);
  near(L.fissionRate(1e6) / 1e16, 3.125, 1e-9);                                     // worked example
  assert.equal(L.fissionRate(1, 0), null);
});

test('chain reaction lab', () => {
  near(L.chain(100, 1.5, 5), 759.375, 1e-9); near(L.chainTotal(100, 1.5, 5), 2078.125, 1e-9);
  assert.equal(L.chain(100, 1, 10), 100); assert.equal(L.chainTotal(100, 1, 10), 1100); assert.equal(L.chain(100, 0.5, 0), 100);
  for (const k of range(0.5, 2.5, 0.05)) for (const g of range(0, 10, 1)) {
    finite(L.chain(100, k, g), `k=${k} g=${g}`);
    near(L.chainTotal(100, k, g), k === 1 ? 100 * (g + 1) : (100 * (k ** (g + 1) - 1)) / (k - 1), 1e-4 * L.chainTotal(100, k, g));
  }
});
