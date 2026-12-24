// Unit tests for public/assets/js/lib/induction.js: every formula, the printed worked-example, CQ and MCQ answers,
// and sweeps over each lab's slider ranges for NaN / Infinity.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadBrowserScript } from './load.mjs';

const L = loadBrowserScript('public/assets/js/lib/induction.js').Induction;
const near = (got, want, tol = 0.005, msg = '') => assert.ok(got !== null && Math.abs(got - want) <= Math.max(Math.abs(want) * tol, 1e-12), `${msg} expected ${want}, got ${got}`);
const finite = (obj, where) => { for (const [k, v] of Object.entries(obj)) if (typeof v === 'number') assert.ok(Number.isFinite(v), `${where}: ${k} = ${v}`); };

test('flux: worked example and boundary angles', () => {
  near(L.flux(0.4, 0.05, 60), 0.01);
  near(L.flux(0.4, 0.05, 0), 0.02);
  assert.equal(L.flux(0.4, 0.05, 90), 0);
  near(L.flux(0.4, 0.05, 180), -0.02);
  assert.equal(L.flux(0.4, -1, 0), null);
  assert.equal(L.flux(NaN, 1, 0), null);
});

test("Faraday's law: worked examples, sign and invalid time", () => {
  near(L.faradayEmf(200, 0.06, 0.02, 0.1), 80);
  near(L.faradayEmf(200, 0.02, 0.06, 0.1), -80);
  assert.equal(L.faradayEmf(200, 0.02, 0.02, 0.1), 0);
  assert.equal(L.faradayEmf(200, 0.06, 0.02, 0), null);
  near(L.inducedCharge(200, 0.06, 0.02, 40), 0.2);
  near((80 / 40) * 0.1, L.inducedCharge(200, 0.06, 0.02, 40)); // q = I t agrees
  assert.equal(L.inducedCharge(200, 0.06, 0.02, 0), null);
  // Φ = (5t² + 3t + 2) mWb at t = 2 s: 23 mV
  const phi = t => (5 * t * t + 3 * t + 2) * 1e-3;
  near(Math.abs(L.faradayEmf(1, phi(2 - 1e-4), phi(2 + 1e-4), 2e-4)), 0.023, 1e-6);
});

test('magnet and coil: emf is −N dΦ/dt, zero at the centre and at rest, largest at R/2', () => {
  const N = 200, m = 1, R = 0.04, v = 1, h = 1e-7;
  for (const x of [-0.12, -0.05, -0.02, 0.01, 0.03, 0.1]) {
    const num = L.faradayEmf(N, L.magnetCoil(x - v * h, v, N, m, R).phi, L.magnetCoil(x + v * h, v, N, m, R).phi, 2 * h);
    near(num, L.magnetCoil(x, v, N, m, R).emf, 1e-4, `x=${x}`);
  }
  assert.ok(L.magnetCoil(-0.05, 1, N, m, R).emf < 0);  // N pole coming in: flux grows, emf negative
  assert.ok(L.magnetCoil(0.05, 1, N, m, R).emf > 0);
  assert.equal(L.magnetCoil(0, 1, N, m, R).emf, 0);
  assert.equal(L.magnetCoil(0.05, 0, N, m, R).emf, 0);
  assert.equal(L.magnetCoil(0.05, 1, N, 0, R).emf, 0);
  const at = L.magnetCoil(0.02, 1, N, m, R);
  near(at.emf, at.peak, 1e-9);
  near(at.peak, 0.0674, 0.005);
  for (let x = -0.15; x <= 0.15; x += 0.001) assert.ok(Math.abs(L.magnetCoil(x, 1, N, m, R).emf) <= at.peak * (1 + 1e-9));
  assert.equal(L.magnetCoil(0, 1, N, m, 0), null);
});

test('moving rod: worked examples, energy balance', () => {
  near(L.motionalEmf(0.5, 0.4, 6), 1.2);
  near(L.motionalEmf(4e-5, 50, 250), 0.5);
  assert.equal(L.motionalEmf(0.5, 0.4, 6, 0), 0);
  assert.equal(L.motionalEmf(0.5, 0.4, 6, 180), 0);
  near(L.motionalEmf(0.5, 0.4, 6, 30), 0.6);
  const r = L.rail(0.5, 0.4, 6, 2);
  near(r.I, 0.6); near(r.F, 0.12); near(r.pMech, 0.72); near(r.pHeat, r.pMech, 1e-12);
  assert.equal(L.rail(0.5, 0.4, 6, 0), null);
  near(L.rotatingRod(0.5, 1, 10), 15.71);
});

test('self and mutual induction: worked examples', () => {
  near(L.inductance(500, 4e-3, 2), 1);
  assert.equal(L.inductance(500, 4e-3, 0), null);
  near(L.inducedByCurrent(0.5, 4, 0, 0.05), 40);
  near(L.inducedByCurrent(0.5, 0, 4, 0.05), -40);
  assert.equal(L.inducedByCurrent(0.5, 4, 0, 0), null);
  near(L.inductorEnergy(0.5, 4), 4);
  near(L.solenoidL(1000, 1e-3, 0.5), 2.513e-3);
  near(L.solenoidL(2000, 1e-3, 0.5) / L.solenoidL(1000, 1e-3, 0.5), 4, 1e-9);
  assert.equal(L.solenoidL(1000, 1e-3, 0), null);
  near(L.inducedByCurrent(0.2, 5, 1, 0.02), 40);
  near(L.solenoidM(1000, 200, 1e-3, 0.5), 5.03e-4);
  // perfectly coupled coils: M = √(L1 L2)
  near(L.solenoidM(1000, 200, 1e-3, 0.5), Math.sqrt(L.solenoidL(1000, 1e-3, 0.5) * L.solenoidL(200, 1e-3, 0.5)), 1e-9);
});

test('transformer and power line: worked examples and edge cases', () => {
  const t = L.transformer({ Vp: 220, Np: 2000, Ns: 100, RL: 5.5 });
  near(t.Vs, 11); near(t.Is, 2); near(t.Ip, 0.1); assert.equal(t.kind, 'down');
  near(L.transformer({ Vp: 220, Np: 200, Ns: 10000, RL: 1000 }).Vs, 11000);
  near((12 * 5) / (220 * 0.3), 0.909);
  const e = L.transformer({ Vp: 220, Np: 1000, Ns: 500, RL: 110, eff: 0.8 });
  near(e.Pout, 110); near(e.Pin, 137.5); near(e.loss, 27.5); near(e.Ip, 0.625);
  const dc = L.transformer({ Vp: 12, Np: 100, Ns: 1000, RL: 10, ac: false });
  assert.equal(dc.Vs, 0); assert.equal(dc.Is, 0); assert.equal(dc.Ip, null);
  assert.equal(L.transformer({ Vp: 220, Np: 0, Ns: 100, RL: 10 }), null);
  assert.equal(L.transformer({ Vp: 220, Np: 10, Ns: 100, RL: 0 }), null);
  assert.equal(L.transformer({ Vp: 220, Np: 10, Ns: 100, RL: 10, eff: 0 }), null);
  assert.equal(L.transformer({ Vp: 0, Np: 10, Ns: 100, RL: 10 }).Ip, 0);
  near(L.lineLoss(10000, 250, 2).loss, 3200);
  near(L.lineLoss(10000, 5000, 2).loss, 8);
  assert.equal(L.lineLoss(10000, 0, 2), null);
});

test('generator: worked example, quarter turns, emf = −N dΦ/dt', () => {
  const g = L.generator(100, 0.5, 0.02, 50);
  near(g.E0, 314.16); near(g.Erms, 222.1); near(g.T, 0.02); assert.equal(g.emf, 0);
  near(L.generator(100, 0.5, 0.02, 50, 0.005).emf, 314.16);
  assert.ok(Math.abs(L.generator(100, 0.5, 0.02, 50, 0.01).emf) < 1e-9);
  near(L.generator(100, 0.5, 0.02, 50, 0.015).emf, -314.16);
  const h = 1e-7, t = 0.003;
  near(L.faradayEmf(100, L.generator(100, 0.5, 0.02, 50, t - h).phi, L.generator(100, 0.5, 0.02, 50, t + h).phi, 2 * h), L.generator(100, 0.5, 0.02, 50, t).emf, 1e-5);
  const still = L.generator(100, 0.5, 0.02, 0);
  assert.equal(still.E0, 0); assert.equal(still.T, null);
});

test('AC peak, rms, mean: worked examples, and rms checked by averaging the square', () => {
  const s = L.acSummary(311);
  near(s.rms, 219.9, 1e-3); near(s.halfMean, 198, 1e-3); near(s.peakToPeak, 622);
  near(L.peakFromRms(220), 311.1, 1e-3);
  near(L.peakFromRms(100 / 220), 0.643, 1e-3);
  near(L.acValue(311, 50, 1 / 600), 155.5, 1e-6);
  near(L.acValue(311, 50, 0.005), 311);
  let sq = 0, half = 0; const n = 10000;
  for (let i = 0; i < n; i++) { sq += L.acValue(311, 50, 0.02 * (i + 0.5) / n) ** 2; half += L.acValue(311, 50, 0.01 * (i + 0.5) / n); }
  near(Math.sqrt(sq / n), s.rms, 1e-6); near(half / n, s.halfMean, 1e-6);
  assert.equal(L.acSummary(0).rms, 0);
  assert.equal(L.acSummary(-1), null);
  near(314 / (2 * Math.PI), 49.97, 1e-3);
});

test('reactance and series circuit: worked examples', () => {
  near(L.reactanceL(50, 0.1), 31.42); near(220 / L.reactanceL(50, 0.1), 7.0);
  near(L.reactanceC(50, 1e-4), 31.83); near(220 / L.reactanceC(50, 1e-4), 6.91);
  const s = L.series({ V: 220, f: 50, R: 40, L: 0.2, C: 1e-4 });
  near(s.XL, 62.83); near(s.X, 31.0); near(s.Z, 50.61); near(s.I, 4.35); near(s.phiDeg, 37.8); near(s.pf, 0.79); near(s.P, 756);
  near(Math.hypot(s.VR, s.VL - s.VC), 220, 1e-9);
  near(s.P, 220 * s.I * s.pf, 1e-9);
  near(L.resonance(0.2, 1e-4), 35.59);
  const r = L.series({ V: 220, f: L.resonance(0.2, 1e-4), R: 40, L: 0.2, C: 1e-4 });
  assert.equal(r.X, 0); near(r.I, 5.5, 1e-9); assert.equal(r.phiDeg, 0);
});

test('series circuit: single parts and edge cases', () => {
  near(L.series({ V: 100, f: 50, R: 0, L: 0.1 }).phiDeg, 90);
  near(L.series({ V: 100, f: 50, R: 0, C: 1e-4 }).phiDeg, -90);
  assert.equal(L.series({ V: 100, f: 50, R: 0, L: 0.1 }).P, 0);
  assert.equal(L.series({ V: 100, f: 50, R: 20 }).phiDeg, 0);
  const dcC = L.series({ V: 100, f: 0, R: 20, C: 1e-4 });
  assert.equal(dcC.state, 'blocked'); assert.equal(dcC.I, 0); assert.equal(dcC.XC, null);
  assert.equal(L.series({ V: 100, f: 0, R: 0, L: 0.1 }).state, 'short');
  assert.equal(L.series({ V: 100, f: 0, R: 0, L: 0.1 }).I, null);
  near(L.series({ V: 100, f: 0, R: 20, L: 0.1 }).I, 5);
  assert.equal(L.series({ V: 100, f: 50, R: -1 }), null);
  assert.equal(L.series({ V: 100, f: 50, R: 1, C: 0 }), null);
  assert.equal(L.reactanceC(0, 1e-4), null);
  assert.equal(L.resonance(0, 1e-4), null);
});

test('creative question answers', () => {
  // 1: field removed, then coil flipped
  near(L.faradayEmf(50, L.flux(0.6, 0.02, 0), 0, 0.2), 3);
  near(L.faradayEmf(50, L.flux(0.6, 0.02, 0), L.flux(0.6, 0.02, 180), 0.2), 6);
  near(L.inducedCharge(50, 0.012, 0, 5), 0.12); near(L.inducedCharge(50, 0.012, -0.012, 5), 0.24);
  // 2: rod on rails
  const a = L.rail(0.8, 0.5, 5, 4), b = L.rail(0.8, 0.5, 10, 4);
  near(a.emf, 2); near(a.I, 0.5); near(a.F, 0.2); near(a.pMech, 1); near(b.F, 0.4); near(b.pHeat, 4);
  // 3: power line
  const lo = L.lineLoss(44000, 220, 0.1), hi = L.lineLoss(44000, 11000, 0.1);
  near(lo.I, 200); near(lo.loss, 4000); near(hi.I, 4); near(hi.loss, 1.6); near(lo.loss / hi.loss, 2500, 1e-9);
  // 4: generator feeding RL, then resonance
  const g = L.generator(200, 0.35, 0.01, 50);
  near(g.E0, 219.9, 1e-3); near(g.Erms, 155.5, 1e-3);
  const rl = L.series({ V: g.Erms, f: 50, R: 30, L: 0.1 });
  near(rl.Z, 43.44, 1e-3); near(rl.I, 3.58);
  const C = 1 / ((2 * Math.PI * 50) ** 2 * 0.1);
  near(C, 1.013e-4, 1e-3);
  const res = L.series({ V: g.Erms, f: 50, R: 30, L: 0.1, C });
  near(res.I, 5.18); near(res.I / rl.I, 1.448, 1e-3);
});

test('numeric MCQ answers', () => {
  near(Math.abs(L.faradayEmf(100, 0.01, 0.03, 0.5)), 4);
  near(L.motionalEmf(0.2, 0.5, 10), 1);
  near(Math.abs(L.inducedByCurrent(2, 0, 3, 0.1)), 60);
  near(L.transformer({ Vp: 220, Np: 1100, Ns: 60, RL: 10 }).Vs, 12);
  near(L.series({ V: 50, f: 50, R: 3, L: 4 / (2 * Math.PI * 50) }).Z, 5);
});

test('lab sweeps give no NaN or Infinity', () => {
  for (let v = -2; v <= 2; v += 0.5) for (let x = -0.15; x <= 0.1501; x += 0.03) for (const N of [10, 250, 500]) for (const m of [-2, 0, 2]) finite(L.magnetCoil(x, v, N, m, 0.04), 'magnet');
  for (const Np of [10, 500, 2000]) for (const Ns of [10, 500, 2000]) for (const Vp of [0, 220, 400]) for (const eff of [0.5, 1]) for (const ac of [true, false]) finite(L.transformer({ Vp, Np, Ns, RL: 1, eff, ac }), 'transformer');
  for (const N of [1, 200]) for (const B of [0, 1]) for (const A of [0.001, 0.05]) for (const f of [0, 1, 60]) for (const t of [0, 0.013, 1]) finite(L.generator(N, B, A, f, t), 'generator');
  for (let P = 0; P <= 400; P += 50) finite(L.acSummary(P), 'ac');
  for (const f of [0, 1, 50, 200]) for (const R of [0, 1, 200]) for (const l of [null, 0, 0.1, 1]) for (const c of [null, 1e-6, 2e-4]) for (const V of [0, 220]) finite(L.series({ V, f, R, L: l, C: c }), `series f=${f} R=${R} L=${l} C=${c}`);
});
