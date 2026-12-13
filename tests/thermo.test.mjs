// Unit tests for public/assets/js/lib/thermo.js: every formula the Thermodynamics page and its labs use,
// the printed worked-example and CQ answers, and sweeps over each lab's slider ranges for NaN / Infinity.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadBrowserScript } from './load.mjs';

const L = loadBrowserScript('public/assets/js/lib/thermo.js').Thermo;
const near = (got, want, tol = 0.01, msg = '') => assert.ok(Math.abs(got - want) <= tol, `${msg} expected ${want}, got ${got}`);
const finite = (obj, where) => { for (const [k, v] of Object.entries(obj)) if (typeof v === 'number') assert.ok(Number.isFinite(v), `${where}: ${k} = ${v}`); };

test('gases: Cv, Cp, γ for mono / di / poly and Mayer', () => {
  near(L.cv('mono'), 12.471, 1e-3); near(L.cp('mono'), 20.785, 1e-3);
  near(L.cv('di'), 20.785, 1e-3); near(L.cp('di'), 29.099, 1e-3);
  near(L.gamma('mono'), 5 / 3, 1e-12); near(L.gamma('di'), 1.4, 1e-12); near(L.gamma('poly'), 4 / 3, 1e-12);
  for (const g of ['mono', 'di', 'poly']) { near(L.cp(g) - L.cv(g), L.R, 1e-9); assert.ok(L.gamma(g) > 1); }
  near(L.mayer(29.1, 20.786), 8.314, 1e-9);
  near(L.gammaFromCp(29.1), 1.4, 1e-3);           // worked example
  assert.equal(L.gammaFromCp(5), null);
  assert.equal(L.cToK(27), 300); assert.equal(L.kToC(273), 0);
});

test('first law and internal energy', () => {
  assert.equal(L.firstLawDU(500, 200), 300);       // worked example
  assert.equal(L.firstLawDU(-15, -60), 45);        // pump example
  assert.equal(L.firstLawDU(800, 300), 500);       // MCQ
  assert.equal(L.firstLawQ(300, 200), 500);
  near(L.deltaU(2, 'mono', 100), 2494.2, 0.01);    // isochoric heating example
  assert.equal(L.deltaU(1, 'di', 0), 0);
});

test('work in each process', () => {
  near(L.workIsobaric(2e5, 2e-3, 5e-3), 600, 1e-9); // worked example
  near(L.workIsothermal(2, 300, 0.01, 0.02), 3457.7, 0.05);
  assert.equal(L.workIsothermal(1, 300, 0.01, 0.01), 0);
  assert.ok(L.workIsothermal(1, 300, 0.02, 0.01) < 0);
  assert.equal(L.workIsothermal(1, 300, 0, 0.01), null);   // V → 0 guarded
  assert.equal(L.workIsothermal(1, 0, 0.01, 0.02), null);
  near(L.workAdiabatic(2e5, 1e-3, 1e5, 1.5e-3, 1.4), (200 - 150) / 0.4, 1e-9);
  assert.equal(L.workAdiabatic(1, 1, 1, 1, 1), null);
  near(L.adiabaticT(300, 10, 1, 1.4), 753.57, 0.01);       // diesel example
  near(L.adiabaticP(1, 10, 1, 1.4), 25.12, 0.01);
  assert.equal(L.adiabaticP(1e5, 1, 0, 1.4), null);
  near(L.adiabaticTfromP(300, 1, 25.1189, 1.4), 753.57, 0.05);
  near(L.pressure(1, 300, 0.01), 249420, 1e-6);
  assert.equal(L.pressure(1, 300, 0), null);
});

test('process(): first law holds and states are consistent', () => {
  for (const kind of ['isobaric', 'isothermal', 'adiabatic', 'isochoric']) for (const g of ['mono', 'di']) {
    const r = L.process(kind, 1.5, 320, 0.008, 1.7, g);
    near(r.Q, r.dU + r.W, 1e-6, kind);
    near(r.P2 * r.V2, 1.5 * L.R * r.T2, 1e-6, kind + ' ideal gas end state');
    assert.equal(r.path.length, 61);
    near(r.path[0][0], r.V1, 1e-12); near(r.path[60][0], r.V2, 1e-12);
    near(r.path[60][1], r.P2, 1e-6);
  }
  const ib = L.process('isobaric', 1, 300, 0.01, 350 / 300, 'di');  // worked example
  near(ib.W, 415.7, 0.01); near(ib.Q, 1454.95, 0.01); near(ib.dU, 1039.25, 0.01);
  const it = L.process('isothermal', 2, 300, 0.02, 2, 'mono');
  assert.equal(it.dU, 0); near(it.W, 3457.7, 0.05); assert.equal(it.Q, it.W);
  const ad = L.process('adiabatic', 2, 300, 0.02, 2, 'mono');
  assert.equal(ad.Q, 0); near(ad.T2, 188.99, 0.01); near(ad.W, 2768.86, 0.05);
  assert.ok(it.W > ad.W);                                         // CQ 1 (ঘ)
  near(it.P1, 2.4942e5, 1); near(it.P2, 1.2471e5, 1); near(ad.P2, 0.7856e5, 10);
  const ic = L.process('isochoric', 1, 300, 0.01, 2, 'mono');
  assert.equal(ic.W, 0); assert.equal(ic.V2, ic.V1); near(ic.P2, 2 * ic.P1, 1e-6);
  // r = 1 is no change at all
  for (const kind of ['isobaric', 'isothermal', 'adiabatic', 'isochoric']) { const z = L.process(kind, 1, 300, 0.01, 1, 'di'); assert.equal(z.W, 0); assert.equal(z.dU, 0); assert.equal(z.Q, 0); }
  // guards
  assert.equal(L.process('isobaric', 1, 300, 0, 2, 'mono'), null);
  assert.equal(L.process('isobaric', 1, 0, 0.01, 2, 'mono'), null);
  assert.equal(L.process('isobaric', 1, 300, 0.01, 0, 'mono'), null);
  assert.equal(L.process('isobaric', 0, 300, 0.01, 2, 'mono'), null);
  assert.equal(L.process('nope', 1, 300, 0.01, 2, 'mono'), null);
});

test('heat engines and Carnot efficiency', () => {
  near(L.efficiency(2000, 1400), 0.3, 1e-12);       // worked example
  near(L.efficiency(1200, 900), 0.25, 1e-12);       // MCQ
  assert.equal(L.efficiency(0, 0), null);
  assert.equal(L.efficiency(100, 200), null);
  near(L.carnotEff(500, 300), 0.4, 1e-12);          // worked example and CQ 2 (গ)
  near(L.carnotEff(600, 300), 0.5, 1e-12);          // CQ 2 (ঘ)
  near(L.carnotEff(500, 200), 0.6, 1e-12);
  near(L.carnotEff(500, 400), 0.2, 1e-12);          // MCQ
  near(L.sourceForEff(300, 0.5), 600, 1e-9);        // worked example
  assert.equal(L.sourceForEff(300, 1), null);
  // T_cold = 0 K and T_c ≥ T_h are rejected
  assert.equal(L.carnotEff(500, 0), null);
  assert.equal(L.carnotEff(500, 500), null);
  assert.equal(L.carnotEff(300, 500), null);
  assert.equal(L.carnotEff(0, 0), null);
  assert.equal(L.validPair(500, 300), true); assert.equal(L.validPair(500, 0), false);
});

test('refrigerator and heat pump COP', () => {
  near(L.copFridge(300, 270), 9, 1e-9);             // worked example and CQ 3
  near(L.copFridge(300, 250), 5, 1e-9);             // MCQ
  near(L.copHeatPump(300, 270), 10, 1e-9);
  near(L.copFromHeat(900, 100), 9, 1e-12);
  assert.equal(L.copFromHeat(900, 0), null);
  assert.equal(L.copFridge(300, 300), null); assert.equal(L.copFridge(300, 0), null);
  // K = (1 − η)/η for the same pair
  near(L.copFridge(500, 300), (1 - L.carnotEff(500, 300)) / L.carnotEff(500, 300), 1e-12);
  near(3.36e5 / (9 * 150), 248.89, 0.01);           // CQ 3 (ঘ)
});

test('Carnot cycle: Q2/Q1 = T2/T1, closed loop, ΔS balances', () => {
  for (const g of ['mono', 'di']) {
    const c = L.carnotCycle(500, 300, 1, 0.001, 2, g);
    near(c.eta, 0.4, 1e-12);
    near(c.Q2 / c.Q1, 0.6, 1e-12);
    near(c.Q1 / 500, c.Q2 / 300, 1e-9);
    near(c.Q1, 2881.41, 0.01);
    near(c.A.P * Math.pow(c.A.V, c.gamma), c.D.P * Math.pow(c.D.V, c.gamma), 1e-6 * c.A.P * Math.pow(c.A.V, c.gamma));
    near(c.B.P * Math.pow(c.B.V, c.gamma), c.C.P * Math.pow(c.C.V, c.gamma), 1e-6 * c.B.P * Math.pow(c.B.V, c.gamma));
    const last = c.branches[3][c.branches[3].length - 1];
    near(last[0], c.A.V, 1e-12); near(last[1], c.A.P, 1e-6 * c.A.P);
  }
  assert.equal(L.carnotCycle(500, 0, 1, 0.001, 2, 'mono'), null);
  assert.equal(L.carnotCycle(500, 500, 1, 0.001, 2, 'mono'), null);
  assert.equal(L.carnotCycle(500, 300, 1, 0, 2, 'mono'), null);
  assert.equal(L.carnotCycle(500, 300, 1, 0.001, 1, 'mono'), null);
});

test('entropy', () => {
  near(L.entropyPhase(1, 3.36e5, 273), 1230.77, 0.01);   // worked example
  near(L.entropyHeating(1, 4200, 300, 350), 647.43, 0.01); // worked example
  assert.equal(L.entropyHeating(1, 4200, 300, 300), 0);
  near(L.entropyIsothermal(1, 1, 2), 8.314 * Math.LN2, 1e-9);
  near(L.entropyQT(600, 300), 2, 1e-12);
  assert.equal(L.entropyQT(600, 0), null);
  assert.equal(L.entropyHeating(1, 4200, 0, 300), null);
  const m = L.mixEntropy(0.5, 4200, 353, 0.5, 4200, 293);  // CQ 4
  near(m.Tf, 323, 1e-9); near(m.s1, -186.51, 0.01); near(m.s2, 204.71, 0.01); near(m.total, 18.19, 0.01);
  assert.ok(m.total > 0);
  assert.equal(L.mixTemp(0, 1, 300, 0, 1, 400), null);
});

test('seeded RNG is deterministic and in [0, 1)', () => {
  const a = L.randoms(7, 104), b = L.randoms(7, 104);
  assert.deepEqual(a, b);
  assert.notDeepEqual(a, L.randoms(8, 104));
  for (const x of a) assert.ok(x >= 0 && x < 1);
});

test('PV lab sweep: every slider combination stays finite', () => {
  for (const kind of ['isobaric', 'isothermal', 'adiabatic', 'isochoric']) for (const g of ['mono', 'di'])
    for (let n = 0.5; n <= 4; n += 0.5) for (let T1 = 100; T1 <= 800; T1 += 70) for (let V = 1; V <= 20; V += 3.8)
      for (let r = 0.2; r <= 3.0001; r += 0.05) {
        const pr = L.process(kind, n, T1, V / 1000, r, g);
        assert.ok(pr, `${kind} ${n} ${T1} ${V} ${r}`);
        finite(pr, kind);
        assert.ok(pr.T2 > 0 && pr.P2 > 0 && pr.V2 > 0);
        for (const [x, y] of pr.path) assert.ok(Number.isFinite(x) && Number.isFinite(y) && x > 0);
      }
});

test('Carnot lab sweep: valid pairs finite, invalid pairs rejected', () => {
  for (const g of ['mono', 'di']) for (let Th = 200; Th <= 1200; Th += 10) for (let Tc = 0; Tc <= 1200; Tc += 10) {
    const c = L.carnotCycle(Th, Tc, 1, 0.001, 2, g);
    if (Tc <= 0 || Tc >= Th) { assert.equal(c, null); assert.equal(L.carnotEff(Th, Tc), null); assert.equal(L.copFridge(Th, Tc), null); continue; }
    finite({ Q1: c.Q1, Q2: c.Q2, W: c.W, eta: c.eta, dS: c.dS, K: L.copFridge(Th, Tc) }, `${Th}/${Tc}`);
    for (const s of ['A', 'B', 'C', 'D']) finite(c[s], s);
    assert.ok(c.eta > 0 && c.eta < 1 && c.W > 0);
    for (const br of c.branches) for (const [x, y] of br) assert.ok(Number.isFinite(x) && Number.isFinite(y));
  }
});
