// Unit tests for public/assets/js/lib/circuits.js: every formula, the printed worked-example and CQ answers,
// and sweeps over each lab's slider ranges for NaN / Infinity.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadBrowserScript } from './load.mjs';

const L = loadBrowserScript('public/assets/js/lib/circuits.js').Circuits;
const near = (got, want, tol = 0.01, msg = '') => assert.ok(got !== null && Math.abs(got - want) <= tol, `${msg} expected ${want}, got ${got}`);
const finiteDeep = (v, where) => {
  if (typeof v === 'number') assert.ok(Number.isFinite(v), `${where} = ${v}`);
  else if (v && typeof v === 'object') for (const [k, x] of Object.entries(v)) finiteDeep(x, where + '.' + k);
};

test('library loads', () => { assert.equal(typeof L, 'object'); });

test('current, charge and drift velocity', () => {
  assert.equal(L.current(600, 300), 2);
  // worked example: 2 A for 5 min → 600 C → 3.75 × 10²¹ electrons
  near(2 * 300 / L.E_CHARGE / 1e21, 3.75, 1e-9);
  // worked example: 1.6 A in 1 mm² copper, n = 8.5 × 10²⁸ → 1.18 × 10⁻⁴ m/s
  near(L.driftVelocity(1.6, 8.5e28, 1e-6) * 1e4, 1.18, 0.005);
  assert.equal(L.current(5, 0), null);
  assert.equal(L.driftVelocity(1, 8.5e28, 0), null);
  assert.equal(L.driftVelocity(-1, 8.5e28, 1e-6), null);
  assert.equal(L.currentDensity(2, 1e-6), 2e6);
});

test("Ohm's law and resistivity", () => {
  assert.equal(L.resistanceFromVI(12, 0.5), 24);
  assert.equal(L.ohmCurrent(12, 24), 0.5);
  assert.equal(L.ohmCurrent(12, 0), null);
  assert.equal(L.resistanceFromVI(12, 0), null);
  assert.equal(L.voltage(2, 5), 10);
  // worked example: 2 m copper wire, 0.5 mm diameter → 0.173 Ω
  near(L.resistance(1.7e-8, 2, Math.PI * 0.25e-3 ** 2), 0.173, 0.001);
  assert.equal(L.resistance(1e-8, 1, 0), null);
  assert.equal(L.resistance(-1, 1, 1), null);
  assert.equal(L.stretched(5, 2), 20);
  near(L.resistivity(L.resistance(1.1e-6, 3, 2e-7), 2e-7, 3), 1.1e-6, 1e-15);
  assert.equal(L.reciprocal(0), null);
  assert.equal(L.reciprocal(4), 0.25);
});

test('resistance and temperature', () => {
  near(L.rAtTemp(10, 0.004, 100), 14, 1e-9);
  assert.equal(L.rAtTemp(10, 0.004, 0), 10);
  // worked example: 10 Ω at 20 °C, 12 Ω at 70 °C → α = 0.00435 /°C
  near(L.alphaFrom(10, 20, 12, 70), 0.00435, 0.00001);
  assert.equal(L.alphaFrom(10, 20, 10, 20), null);
  near(L.r0From(14, 0.004, 100), 10, 1e-9);
  assert.equal(L.rAtTemp(-1, 0.004, 10), null);
  assert.equal(L.rAtTemp(10, -0.01, 200), null); // would go negative
});

test('series and parallel', () => {
  assert.equal(L.series([2, 3, 6]), 11);
  near(L.parallel([2, 3, 6]), 1, 1e-12);
  near(L.series([4, L.parallel([6, 3])]), 6, 1e-12);
  assert.equal(L.parallel([0, 5]), 0);
  assert.equal(L.parallel([]), null);
  assert.equal(L.series([1, -2]), null);
  assert.deepEqual(L.divide(3, [3, 6]).map(x => +x.toFixed(9)), [2, 1]);
  assert.deepEqual(L.divide(4, [0, 0, 5]), [2, 2, 0]);
});

test('whole circuit with internal resistance', () => {
  // worked example: E = 12, r = 1, R = 5 → 2 A, 10 V, 2 V lost
  const a = L.circuit({ E: 12, r: 1, R: [5, 0, 0], mode: 'series' });
  near(a.I, 2, 1e-12); near(a.V, 10, 1e-12); near(a.lost, 2, 1e-12);
  // CQ 1: 2 Ω + (3 Ω ‖ 6 Ω), E = 12, r = 1
  const m = L.circuit({ E: 12, r: 1, R: [2, 3, 6], mode: 'mixed' });
  near(m.Rext, 4, 1e-12); near(m.I, 2.4, 1e-12); near(m.V, 9.6, 1e-12); near(m.Pext, 23.04, 1e-9);
  near(m.parts[1].I, 1.6, 1e-9); near(m.parts[2].I, 0.8, 1e-9); near(m.parts[1].V, 4.8, 1e-9);
  const s = L.circuit({ E: 12, r: 1, R: [2, 3, 6], mode: 'series' });
  near(s.I, 1, 1e-12); near(s.Pext, 11, 1e-9);
  // energy is conserved: EI = I²r + Σ parts
  for (const c of [m, s, L.circuit({ E: 9, r: 0.5, R: [4, 4, 8], mode: 'parallel' })]) {
    near(c.Ptotal, c.Pint + c.parts.reduce((t, q) => t + q.P, 0), 1e-9, 'energy');
  }
});

test('short and open circuits never give Infinity', () => {
  const sc = L.circuit({ E: 6, r: 0.5, R: [0, 0, 0], mode: 'series' });
  assert.equal(sc.short, true); assert.equal(sc.I, 12); assert.equal(sc.V, 0); assert.equal(sc.Pext, 0);
  const ideal = L.circuit({ E: 6, r: 0, R: [0, 0, 0], mode: 'series' });
  assert.equal(ideal.short, true); assert.equal(ideal.ideal, true); assert.equal(ideal.I, null);
  const p0 = L.circuit({ E: 6, r: 0.5, R: [0, 5, 5], mode: 'parallel' });
  assert.equal(p0.short, true); assert.equal(p0.parts[0].I, 12); assert.equal(p0.parts[1].I, 0);
  const op = L.circuit({ E: 6, r: 0, R: [0, 0, 0], mode: 'series', open: true });
  assert.equal(op.I, 0); assert.equal(op.V, 6);
  assert.equal(L.circuit({ E: -1, r: 0, R: [1, 1, 1] }), null);
  assert.equal(L.circuit({ E: 1, r: -1, R: [1, 1, 1] }), null);
  assert.equal(L.circuit({ E: 1, r: 0, R: [1, 1] }), null);
  assert.equal(L.circuit({ E: 1, r: 0, R: [1, 1, 1], mode: 'star' }), null);
  assert.equal(L.circuit(), null);
});

test('cells, terminal voltage and maximum power', () => {
  assert.equal(L.terminal(12, 2, 1), 10);
  near(L.internalR(1.5, 1.2, 4), 1, 1e-12);       // worked example
  assert.equal(L.internalR(1.5, 0, 4), null);
  near(L.cells(4, 1, 1.5, 0.5, 10), 0.5, 1e-12);  // worked example: 4 cells in series
  near(L.cells(1, 4, 1.5, 0.5, 10), 1.5 / 10.125, 1e-12);
  assert.equal(L.cells(0, 1, 1.5, 0.5, 10), null);
  assert.equal(L.cells(1, 1, 1.5, 0, 0), null);
  assert.equal(L.cellCurrent(6, 0, 0), null);
  assert.equal(L.maxPower(12, 2), 18);
  assert.equal(L.maxPower(12, 0), null);
});

test("Kirchhoff's two-loop circuit", () => {
  assert.deepEqual(L.twoLoop(6, 2, 4, 4, 4), { V: 4, I1: 1, I2: 0, I3: 1 });
  const k = L.twoLoop(12, 2, 6, 3, 6);
  near(k.I1, 2, 1e-9); near(k.I2, -2 / 3, 1e-9); near(k.I3, 4 / 3, 1e-9);
  near(k.I1 + k.I2, k.I3, 1e-12, 'junction rule');
  assert.equal(L.twoLoop(6, 0, 4, 4, 4), null);
});

test('Wheatstone and metre bridge', () => {
  assert.equal(L.bridgeUnknown(10, 20, 15), 30);
  const b = L.wheatstone(10, 20, 15, 30);
  assert.equal(b.balanced, true); assert.equal(b.Ig, 0);
  // CQ 2: P = 5, Q = 10, R = 8, S = 12, E = 2 V, G = 50 Ω
  const u = L.wheatstone(5, 10, 8, 12, 2, 50);
  near(u.Vth, 0.1333, 0.0001); near(u.Ig * 1000, 2.29, 0.01); assert.equal(u.balanced, false);
  assert.equal(L.bridgeUnknown(5, 10, 8), 16);
  near(L.metreX(4, 40), 2.667, 0.001);
  near(L.metreX(3, 40), 2, 1e-12);                // CQ 3
  near(L.resistivity(2, Math.PI * 0.2e-3 ** 2, 0.5) * 1e7, 5.03, 0.01);
  assert.equal(L.metreX(3, 0), null); assert.equal(L.metreX(3, 100), null);
  near(L.balancePoint(2, 3), 40, 1e-9);
  assert.equal(L.balancePoint(0, 0), null);
  assert.equal(L.metreBridge(2, 3, 40).balanced, true);
  assert.equal(L.wheatstone(0, 0, 1, 1), null);
  assert.equal(L.wheatstone(-1, 1, 1, 1), null);
});

test('potentiometer', () => {
  near(L.compareEmf(1.5, 60, 40), 1, 1e-12);
  near(L.potInternalR(75, 60, 8), 2, 1e-12);
  assert.equal(L.potInternalR(60, 75, 8), null);
  near(L.gradient(2, 4, 1, 4, 0), 1, 1e-12);
  assert.equal(L.gradient(2, 0, 1), null);
  assert.equal(L.compareEmf(1.5, 0, 40), null);
});

test('energy and power', () => {
  assert.equal(L.kWh(100, 5 * 30), 15);
  const lamp = L.ratedOn(60, 220, 110);
  near(lamp.R, 806.67, 0.01); near(lamp.P, 15, 1e-9);
  assert.equal(L.heat(2, 10, 60), 2400);
  near(L.heat(2, 10, 60) / 4.2, 571.4, 0.1);
  assert.equal(L.power(220, 2), 440);
  assert.equal(L.powerIR(2, 5), 20);
  assert.equal(L.powerVR(220, 0), null);
  // CQ 4: iron 1000 W on 220 V, and the month's units
  const iron = L.ratedOn(1000, 220, 220);
  near(iron.I, 4.545, 0.001); near(iron.R, 48.4, 1e-9);
  near(L.kWh(1000, 30) + L.kWh(3 * 75, 8 * 30) + L.kWh(5 * 10, 6 * 30), 93, 1e-9);
  assert.equal(L.energy(220, 2, -1), null);
});

test('circuit-builder sweep: every slider combination stays finite', () => {
  for (const mode of ['series', 'parallel', 'mixed'])
    for (const E of [0, 1.5, 12, 24])
      for (const r of [0, 0.1, 2.5, 5])
        for (const R1 of [0, 1, 25, 50]) for (const R2 of [0, 7, 50]) for (const R3 of [0, 13, 50])
          for (const open of [false, true]) {
            const c = L.circuit({ E, r, R: [R1, R2, R3], mode, open });
            assert.ok(c, 'valid input gives a result');
            finiteDeep(c, `${mode} E=${E} r=${r} R=${R1},${R2},${R3}`);
            if (c.ideal) assert.equal(c.I, null);
          }
});

test('bridge-lab sweep: Ig is finite and zero at balance', () => {
  for (const P of [0, 1, 25, 50]) for (const Q of [0, 1, 25, 50]) for (const R of [0, 5, 50]) for (const S of [0, 5, 50]) {
    const b = L.wheatstone(P, Q, R, S);
    if (P + Q === 0 || R + S === 0) { assert.equal(b, null); continue; }
    finiteDeep(b, `bridge ${P},${Q},${R},${S}`);
  }
  for (const X of [2.5, 6, 12]) for (const Rk of [1, 5, 10, 20]) {
    for (let l = 0; l <= 100; l += 0.5) finiteDeep(L.metreBridge(X, Rk, l), `metre l=${l}`);
    const lb = L.balancePoint(X, Rk);
    near(L.metreBridge(X, Rk, lb).Ig, 0, 1e-12, 'balance');
  }
});

test('temperature-graph sweep', () => {
  for (const a of [0.0039, 0.0045, 0.0004, -0.0005]) for (const R0 of [1, 50, 100]) for (let t = 0; t <= 300; t += 10) {
    const R = L.rAtTemp(R0, a, t); assert.ok(Number.isFinite(R) && R >= 0);
  }
});
