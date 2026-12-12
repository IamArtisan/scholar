// Unit tests for public/assets/js/lib/measurement.js: every formula, the printed worked-example answers,
// and sweeps over each lab's slider ranges for NaN / Infinity.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadBrowserScript } from './load.mjs';

const L = loadBrowserScript('public/assets/js/lib/measurement.js').Measurement;
const near = (got, want, tol = 1e-9, msg = '') => assert.ok(Math.abs(got - want) <= tol, `${msg} expected ${want}, got ${got}`);
const finite = (obj, where) => { for (const [k, v] of Object.entries(obj)) if (typeof v === 'number') assert.ok(Number.isFinite(v), `${where}: ${k} = ${v}`); };

test('library loads', () => { assert.equal(typeof L, 'object'); });

/* ---------- dimensions ---------- */
test('base and derived dimensions', () => {
  assert.equal(L.BASE.length, 7);
  assert.deepEqual(L.dim('force'), [1, 1, -2, 0, 0, 0, 0]);
  assert.equal(L.dim('nope'), null);
  assert.equal(L.dimStr(L.dim('force')), '[MLT⁻²]');
  assert.equal(L.dimStr(L.dim('energy')), '[ML²T⁻²]');
  assert.equal(L.dimStr(L.dim('strain')), '[M⁰L⁰T⁰]');
  assert.equal(L.dimStr(L.dim('charge')), '[TI]');
  assert.equal(L.dimStr(null), '—');
  assert.equal(L.dimStr(L.dimPow(L.dim('length'), 0.5)), '[L^(1/2)]');
  assert.equal(L.dimStr(L.dimPow(L.dim('time'), -0.5)), '[T^(−1/2)]');
  assert.ok(L.dimless(L.dim('angle')));
  // dim returns a copy
  const d = L.dim('mass'); d[0] = 9; assert.equal(L.dim('mass')[0], 1);
  // F = ma, p = mv, P = E/t
  assert.ok(L.dimEq(L.product([['mass', 1], ['acceleration', 1]]), L.dim('force')));
  assert.ok(L.dimEq(L.dimMul(L.dim('mass'), L.dim('velocity')), L.dim('momentum')));
  assert.ok(L.dimEq(L.dimDiv(L.dim('energy'), L.dim('time')), L.dim('power')));
  // unknown ids and zero exponents are skipped
  assert.ok(L.dimEq(L.product([['bogus', 2], ['mass', 0]]), L.dim('strain')));
  assert.ok(L.dimEq(L.product(null), L.dim('strain')));
});

test('every quantity has the dimensions of its SI unit', () => {
  const pairs = [['voltage', 'power', 'current', -1], ['resistance', 'voltage', 'current', -1], ['pressure', 'force', 'area', -1],
    ['density', 'mass', 'volume', -1], ['spring', 'force', 'length', -1], ['viscosity', 'pressure', 'time', 1], ['planck', 'energy', 'time', 1]];
  for (const [q, a, b, e] of pairs) assert.ok(L.dimEq(L.dim(q), L.product([[a, 1], [b, e]])), q);
  for (const [id, row] of Object.entries(L.QUANTITIES)) { assert.equal(row[2].length, 7, id); assert.equal(typeof row[3], 'string'); }
});

test('worked examples: dimensions of G and h', () => {
  // G = F r² / (m1 m2)
  const G = L.product([['force', 1], ['radius', 2], ['mass', -2]]);
  assert.equal(L.dimStr(G), '[M⁻¹L³T⁻²]');
  assert.ok(L.dimEq(G, L.dim('G')));
  // h = E / f, same as angular momentum m v r
  const h = L.product([['energy', 1], ['frequency', -1]]);
  assert.equal(L.dimStr(h), '[ML²T⁻¹]');
  assert.ok(L.dimEq(h, L.product([['mass', 1], ['velocity', 1], ['radius', 1]])));
});

test('checkEquation: s = ut + ½at² and wrong formulas', () => {
  assert.ok(L.checkEquation('length', [['velocity', 1], ['time', 1]]).ok);
  assert.ok(L.checkEquation('length', [['acceleration', 1], ['time', 2]]).ok);
  assert.ok(L.checkEquation('period', [['length', 0.5], ['gravity', -0.5]]).ok);
  assert.ok(L.checkEquation('energy', [['mass', 1], ['light', 2]]).ok);
  const bad = L.checkEquation('velocity', [['acceleration', 1], ['time', 2]]);
  assert.equal(bad.ok, false); assert.equal(bad.rhsStr, '[L]'); assert.equal(bad.lhsStr, '[LT⁻¹]');
  assert.equal(L.checkEquation('nope', []).ok, false);
});

test('worked example: v = at + b/(t + c)', () => {
  // c added to t; at and b/t must have the dimensions of v
  assert.equal(L.dimStr(L.dimDiv(L.dim('velocity'), L.dim('time'))), '[LT⁻²]');
  assert.equal(L.dimStr(L.dimMul(L.dim('velocity'), L.dim('time'))), '[L]');
  assert.equal(L.dimStr(L.dim('time')), '[T]');
});

test('solveExponents: pendulum period and wave on a string (CQ 3)', () => {
  const T = L.solveExponents(L.dim('period'), [L.dim('mass'), L.dim('length'), L.dim('gravity')]);
  assert.deepEqual(T, [0, 0.5, -0.5]);
  const f = L.solveExponents(L.dim('frequency'), [L.dim('length'), L.dim('tension'), L.dim('lineDensity')]);
  assert.deepEqual(f, [-1, 0.5, -0.5]);
  // CQ 3 (গ): the student's formula f = (1/2l)√(Fμ) gives [ML⁻¹T⁻¹]
  const s = L.checkEquation('frequency', [['length', -1], ['tension', 0.5], ['lineDensity', 0.5]]);
  assert.equal(s.ok, false); assert.equal(s.rhsStr, '[ML⁻¹T⁻¹]');
  assert.ok(L.checkEquation('frequency', [['length', -1], ['tension', 0.5], ['lineDensity', -0.5]]).ok);
  // E ∝ m^x c^y: dependent bases (v, l, t) → null; wrong count → null
  assert.equal(L.solveExponents(L.dim('energy'), [L.dim('velocity'), L.dim('length'), L.dim('time')]), null);
  assert.equal(L.solveExponents(L.dim('energy'), [L.dim('mass')]), null);
  assert.equal(L.solveExponents(null, []), null);
  // current cannot be built from M, L, T bases
  assert.equal(L.solveExponents(L.dim('current'), [L.dim('mass'), L.dim('length'), L.dim('time')]), null);
});

test('change of unit system: N → dyn, J → erg, density g cm⁻³ → kg m⁻³', () => {
  assert.equal(L.convertSystem(1, L.dim('force')), 1e5);
  assert.equal(L.convertSystem(1, L.dim('energy')), 1e7);
  near(L.convertSystem(13.6, L.dim('density'), [1e-3, 1e-2, 1]), 13600, 1e-6);
  near(L.convertSystem(9.8, L.dim('acceleration')), 980, 1e-9);
  // 72 km/h → m/s (worked example)
  near(72 * 1000 / 3600, 20);
  near(L.convertSystem(72, L.dim('velocity'), [1, 1000, 3600]), 20, 1e-9);
});

/* ---------- SI prefixes ---------- */
test('prefix table and conversion', () => {
  assert.equal(L.PREFIXES.length, 17);
  assert.deepEqual([...L.PREFIXES.map(p => p[1])], [18, 15, 12, 9, 6, 3, 2, 1, 0, -1, -2, -3, -6, -9, -12, -15, -18]);
  assert.equal(L.convertPrefix(5, -9, -6), 0.005);            // 5 nm = 0.005 μm (worked example)
  assert.equal(L.convertPrefix(5, -9, 0), 5e-9);
  assert.equal(L.convertPrefix(1, -2, 0, 2), 1e-4);           // 1 cm² = 10⁻⁴ m²
  assert.equal(L.convertPrefix(1, -2, 0, 3), 1e-6);           // 1 cm³ = 10⁻⁶ m³
  assert.equal(L.convertPrefix(2.5, 3, 0), 2500);
  assert.equal(L.convertPrefix(0, 18, -18, 3), 0);
  assert.equal(L.convertPrefix(-3, 0, 3), -0.003);
  assert.equal(L.convertPrefix(NaN, 0, 3), null);
  assert.equal(L.convertPrefix(Infinity, 0, 3), null);
});

test('scientific notation', () => {
  assert.deepEqual(L.sci(13600), { m: 1.36, e: 4 });
  assert.deepEqual(L.sci(0.00052), { m: 5.2, e: -4 });
  assert.deepEqual(L.sci(-300), { m: -3, e: 2 });
  assert.deepEqual(L.sci(0), { m: 0, e: 0 });
  assert.deepEqual(L.sci(NaN), { m: null, e: 0 });
  assert.equal(L.sci(1e-12).e, -12);
});

/* ---------- significant figures ---------- */
test('counting significant figures (worked example and edge cases)', () => {
  assert.equal(L.sigFigs('0.004050').n, 4);
  const big = L.sigFigs('3.00e8'); assert.equal(big.n, 3); assert.equal(big.value, 3e8);
  assert.equal(L.sigFigs('3.00×10^8').n, 3);
  assert.equal(L.sigFigs('3.00 x 10^8').n, 3);
  const amb = L.sigFigs('2500'); assert.equal(amb.n, 2); assert.equal(amb.nMax, 4); assert.ok(amb.ambiguous);
  assert.equal(L.sigFigs('2500.').n, 4);
  assert.equal(L.sigFigs('1002').n, 4);
  assert.equal(L.sigFigs('−1.20').n, 3);
  assert.equal(L.sigFigs('−1.20').value, -1.2);
  assert.equal(L.sigFigs('১২.০').n, 3);
  assert.equal(L.sigFigs('.50').n, 2);
  const z = L.sigFigs('0.00'); assert.ok(z.zero); assert.equal(z.n, 2);
  assert.equal(L.sigFigs('0').n, 1);
  for (const bad of ['', '   ', 'abc', '1.2.3', '.', '-', null, undefined, '5e']) assert.equal(L.sigFigs(bad).ok, false, String(bad));
  assert.equal(L.sigFigs('12.11').decimals, 2);
  assert.equal(L.sigFigs('1.5e-2').decimals, 3);
  assert.deepEqual(L.sigFigs('0.40').digits.map(d => d.kind), ['lead', 'sig', 'sig']);
});

test('rounding to n significant figures', () => {
  assert.equal(L.toSig(9.96, 2), '10');
  assert.equal(L.toSig(9.96, 3), '9.96');
  assert.equal(L.toSig(9.995, 3), '10.0');
  assert.equal(L.toSig(0.0004567, 2), '0.00046');
  assert.equal(L.toSig(2.345, 3), '2.35');
  assert.equal(L.toSig(-2.345, 3), '-2.35');
  assert.equal(L.toSig(52.92, 2), '53');
  assert.equal(L.toSig(0, 3), '0.00');
  assert.equal(L.toSig(0, 1), '0');
  assert.equal(L.toSig(NaN, 3), '—');
  assert.equal(L.toSig(123456, 0), '100000');                 // n clamped to 1
  assert.equal(L.roundSig(3.14159, 3), 3.14);
  assert.equal(L.toDecimals(31.123, 1), '31.1');
  assert.equal(L.toDecimals(-0.004, 2), '0.00');
  assert.equal(L.toDecimals(2.005, 2), '2.01');
});

test('worked examples: + − and × ÷ rules', () => {
  assert.equal(L.addSig(['12.11', '18.0', '1.013']).text, '31.1');
  assert.equal(L.mulSig(['4.52', '2.1']).text, '9.5');
  assert.equal(L.mulSig(['12.6', '4.2']).text, '53');
  assert.equal(L.mulSig(['9.0', '3.00'], ['/']).text, '3.0');
  assert.equal(L.mulSig(['1.0', '0'], ['/']), null);
  assert.equal(L.addSig(['1.0', 'x']), null);
  assert.equal(L.addSig([]), null);
  assert.equal(L.addSig(['10.5', '-0.25']).text, '10.3');
});

/* ---------- errors ---------- */
test('worked example: pendulum readings, mean and mean absolute error', () => {
  const s = L.stats([2.03, 2.05, 1.98, 2.01, 2.03]);
  assert.equal(s.mean, 2.02); assert.equal(s.mae, 0.02);
  assert.deepEqual(s.devs, [0.01, 0.03, 0.04, 0.01, 0.01]);
  near(s.pct, 0.99, 0.005);
  assert.equal(L.stats([]), null);
  assert.equal(L.stats([NaN, Infinity]), null);
  assert.equal(L.stats([0, 0]).rel, null);
  assert.equal(L.stats([5]).mae, 0);
});

test('error of a single reading', () => {
  const e = L.errorOf(9.6, 9.8);
  near(e.abs, 0.2, 1e-12); near(e.pct, 2.0408, 1e-3);
  assert.deepEqual(L.errorOf(0.1, 0), { abs: 0.1, rel: null, pct: null });
});

test('worked examples: error propagation (sphere and g)', () => {
  // V = 4/3 π r³, r = 2.00 ± 0.02 cm → 3 %
  const r = L.relErrProduct([[2.0, 0.02, 3]]);
  near(r, 0.03, 1e-12);
  const V = L.sphereVolume(2.0);
  near(V, 33.5, 0.02); near(V * r, 1.0, 0.01);
  // g = 4π² l / T², l = 1.000 ± 0.001 m, T = 2.00 ± 0.01 s
  near(L.gFromPendulum(1.0, 2.0), 9.87, 0.005);
  near(L.relErrProduct([[1.0, 0.001, 1], [2.0, 0.01, -2]]) * 100, 1.1, 1e-9);
  assert.equal(L.relErrProduct([[0, 0.1, 1]]), null);
  assert.equal(L.absErrSum([0.1, -0.2]), 0.30000000000000004);
});

test('seeded readings are deterministic and finite', () => {
  const a = L.simulateReadings(15, 0.1, 0.05, 8, 3), b = L.simulateReadings(15, 0.1, 0.05, 8, 3);
  assert.deepEqual([...a], [...b]);
  assert.notDeepEqual([...a], [...L.simulateReadings(15, 0.1, 0.05, 8, 4)]);
  // no spread: every reading is the true value + bias
  assert.deepEqual([...L.simulateReadings(15, -0.2, 0, 4, 9)], [14.8, 14.8, 14.8, 14.8]);
  // rng/gauss return closures, which the test loader cannot clone, so check them through many readings:
  // seed 0 falls back to 1, and a large sample stays finite and centred on the true value
  assert.deepEqual([...L.simulateReadings(10, 0, 1, 5, 0)], [...L.simulateReadings(10, 0, 1, 5, 1)]);
  const many = L.simulateReadings(10, 0, 1, 2000, 42, 0.001);
  assert.ok(many.every(Number.isFinite));
  near(many.reduce((s, x) => s + x, 0) / many.length, 10, 0.1);
  // readings land on the least count
  for (const x of L.simulateReadings(15, 0.07, 0.13, 12, 11, 0.01)) near(Math.round(x * 100) / 100, x, 1e-9);
});

/* ---------- vernier calipers and screw gauge ---------- */
test('least count, vernier constant and pitch', () => {
  assert.equal(L.vernierConstant(1, 20, 19), 0.05);             // worked example
  assert.equal(L.vernierConstant(1, 10), 0.1);
  assert.equal(L.vernierConstant(1, 0), null);
  assert.equal(L.leastCount(0.1, 10), 0.01);
  assert.equal(L.leastCount(0.1, 20), 0.005);
  assert.equal(L.leastCount(1, 0), null);
  assert.equal(L.pitch(2.5, 5), 0.5);                          // worked example
  assert.equal(L.leastCount(0.5, 50), 0.01);
  assert.equal(L.pitch(1, 0), null);
});

test('zero error signs, including negative zero error', () => {
  assert.equal(L.zeroError(0, 10, 0.01, 1), 0);
  assert.equal(L.zeroError(3, 10, 0.01, 1), 0.03);
  assert.equal(L.zeroError(7, 10, 0.01, -1), -0.03);           // worked example
  assert.equal(L.zeroError(97, 100, 0.01, -1), -0.03);         // screw gauge worked example
  assert.equal(L.zeroError(46, 50, 0.01, -1), -0.04);          // CQ 2
  assert.equal(L.zeroError(2, 20, 0.005, 1), 0.01);            // CQ 1
});

test('worked examples: vernier and screw gauge readings', () => {
  assert.equal(L.corrected(L.reading(2.3, 6, 0.01), 0.03), 2.33);
  assert.equal(L.corrected(1.84, -0.03), 1.87);
  assert.equal(L.reading(2, 37, 0.01), 2.37);
  assert.equal(L.corrected(2.37, -0.03), 2.4);
});

test('scale reading rounds to a whole number of least counts', () => {
  assert.deepEqual(L.scaleReading(2.347, 0.1, 10), { lc: 0.01, count: 235, main: 23, div: 5, msr: 2.3, reading: 2.35 });
  assert.equal(L.scaleReading(2.344, 0.1, 10).reading, 2.34);
  assert.equal(L.scaleReading(2.347, 0.1, 20).reading, 2.345);
  assert.equal(L.scaleReading(1.734, 1, 100).reading, 1.73);
  assert.equal(L.scaleReading(1.734, 0.5, 50).reading, 1.73);
  const s = L.scaleReading(1.73, 0.5, 50); assert.equal(s.main, 3); assert.equal(s.div, 23); assert.equal(s.msr, 1.5);
  // jaws closed with a negative zero error of 3 divisions: the vernier zero is left of the main zero
  const neg = L.scaleReading(-0.03, 0.1, 10);
  assert.equal(neg.main, -1); assert.equal(neg.div, 7); assert.equal(neg.msr, -0.1); assert.equal(neg.reading, -0.03);
  assert.equal(L.scaleReading(0, 0.1, 10).reading, 0);
});

test('CQ 1: cylinder diameter with vernier, and which error dominates', () => {
  const vc = L.vernierConstant(1, 20, 19) / 10;                // cm
  assert.equal(vc, 0.005);
  const e = L.zeroError(2, 20, vc, 1);
  const d = L.corrected(L.reading(2.1, 8, vc), e);
  assert.equal(L.reading(2.1, 8, vc), 2.14); assert.equal(d, 2.13);
  near(L.cylinderVolume(d, 5.0), 17.82, 0.005);
  const dPart = 2 * vc / d, hPart = 0.1 / 5.0;
  near(dPart * 100, 0.47, 0.005); near(hPart * 100, 2, 1e-9);
  near(L.relErrProduct([[d, vc, 2], [5.0, 0.1, 1]]) * 100, 2.47, 0.005);
  assert.ok(hPart > dPart);
});

test('CQ 2: wire diameter with screw gauge, metre scale comparison', () => {
  const lc = L.leastCount(0.5, 50);
  const z = L.zeroError(46, 50, lc, -1);
  const d = L.corrected(L.reading(1.5, 23, lc), z);
  assert.equal(L.reading(1.5, 23, lc), 1.73); assert.equal(d, 1.77);
  near(L.circleArea(d), 2.46, 0.005);
  near(L.relErrProduct([[d, 0.01, 2]]) * 100, 1.13, 0.005);
  near(L.relErrProduct([[d, 1, 2]]) * 100, 113, 0.5);
});

test('CQ 4: g from a pendulum with repeated timings', () => {
  const s = L.stats([39.6, 39.8, 39.7, 39.5, 39.9]);
  assert.equal(s.mean, 39.7); assert.equal(s.mae, 0.12);
  const T = s.mean / 20; near(T, 1.985, 1e-12);
  near(L.gFromPendulum(0.98, T), 9.82, 0.005);
  near(s.rel * 100, 0.30, 0.005);
  near(L.relErrProduct([[98.0, 0.1, 1], [s.mean, s.mae, 2]]) * 100, 0.71, 0.005);
  near(L.pendulumPeriod(0.98, L.gFromPendulum(0.98, T)), T, 1e-12);
});

test('example formula guards', () => {
  assert.equal(L.pendulumPeriod(-1), null);
  assert.equal(L.pendulumPeriod(1, 0), null);
  assert.equal(L.pendulumPeriod(0), 0);
  assert.equal(L.gFromPendulum(1, 0), null);
  near(L.circleArea(2), Math.PI);
  near(L.cylinderVolume(2, 1), Math.PI);
});

/* ---------- lab sweeps ---------- */
// mirrors the page: zero error from the zDiv slider (−5…5), reading of jaw + z, corrected reading
function instrument(jaw, zDiv, unit, n) {
  const lc = L.leastCount(unit, n);
  const z = L.zeroError(zDiv > 0 ? zDiv : zDiv < 0 ? n + zDiv : 0, n, lc, zDiv < 0 ? -1 : 1);
  const R = L.scaleReading(jaw + z, unit, n);
  return { lc, z, R, cor: L.corrected(R.reading, z) };
}

test('vernier lab sweep: n = 10/20, jaw 0…5.5 cm, zero error −5…5 divisions', () => {
  for (const n of [10, 20]) for (let z = -5; z <= 5; z++) for (let j = 0; j <= 5.5 + 1e-9; j += 0.0137) {
    const o = instrument(+j.toFixed(4), z, 0.1, n);
    finite(o.R, `vernier n=${n} z=${z} j=${j}`); assert.ok(Number.isFinite(o.cor));
    assert.ok(o.R.div >= 0 && o.R.div < n && Number.isInteger(o.R.div));
    near(o.z, z * o.lc, 1e-9, 'zero error = zDiv × LC');
    assert.ok(Math.abs(o.cor - j) <= o.lc / 2 + 1e-9, `rounding n=${n} z=${z} j=${j}`);
  }
});

test('screw gauge lab sweep: pitch 1 / 0.5 mm, jaw 0…5 mm, zero error −5…5 divisions', () => {
  for (const [p, N] of [[1, 100], [0.5, 50]]) for (let z = -5; z <= 5; z++) for (let j = 0; j <= 5 + 1e-9; j += 0.0071) {
    const o = instrument(+j.toFixed(4), z, p, N);
    finite(o.R, `screw p=${p} z=${z} j=${j}`);
    assert.ok(o.R.div >= 0 && o.R.div < N);
    assert.ok(Math.abs(o.cor - j) <= o.lc / 2 + 1e-9);
  }
});

test('error lab sweep: bias −0.3…0.3, spread 0…0.3, n 3…12, many seeds', () => {
  for (let b = -0.3; b <= 0.3 + 1e-9; b += 0.05) for (let s = 0; s <= 0.3 + 1e-9; s += 0.02) for (let n = 3; n <= 12; n += 3) for (let seed = 1; seed <= 6; seed++) {
    const xs = L.simulateReadings(15, b, s, n, seed, 0.01);
    assert.equal(xs.length, n);
    const st = L.stats(xs), e = L.errorOf(st.mean, 15);
    finite(st, 'stats'); finite(e, 'error');
    assert.ok(st.devs.every(Number.isFinite));
  }
});

test('significant-figure lab sweep: round to 1…6 figures', () => {
  for (const s of ['0.004050', '2500', '3.00e8', '-1.20', '0', '0.00', '9.995', '123456', '1e-20', '6.02e23']) {
    const p = L.sigFigs(s); assert.ok(p.ok, s);
    for (let n = 1; n <= 6; n++) {
      const t = L.toSig(p.value, n); assert.ok(Number.isFinite(Number(t)), `${s} → ${t}`);
      const sc = L.sci(Number(t)); assert.ok(Number.isFinite(sc.m) && Number.isFinite(sc.e));
    }
  }
});

test('prefix lab sweep: every prefix pair and power', () => {
  for (const v of [2.5, -1, 0, 1e-6]) for (const a of L.PREFIXES) for (const b of L.PREFIXES) for (const pw of [1, 2, 3]) {
    const r = L.convertPrefix(v, a[1], b[1], pw);
    assert.ok(Number.isFinite(r), `${v} ${a[0]}→${b[0]}^${pw}`);
    near(L.convertPrefix(r, b[1], a[1], pw), v, Math.abs(v) * 1e-9);
  }
});

test('dimension checker sweep: every quantity and exponent', () => {
  const ids = Object.keys(L.QUANTITIES), exps = [-3, -2, -1, -0.5, 0.5, 1, 2, 3];
  for (const lhs of ids) for (const q of ids) for (const e of exps) {
    const r = L.checkEquation(lhs, [[q, e], ['', 1]]);
    assert.ok(r.rhs.every(Number.isFinite));
    assert.ok(!/NaN|undefined|Infinity/.test(r.lhsStr + r.rhsStr), r.rhsStr);
  }
});
