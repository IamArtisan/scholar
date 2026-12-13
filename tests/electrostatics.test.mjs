// Unit tests for public/assets/js/lib/electrostatics.js: every formula, the printed worked-example and CQ answers,
// and sweeps over each lab's slider ranges for NaN / Infinity.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadBrowserScript } from './load.mjs';

const L = loadBrowserScript('public/assets/js/lib/electrostatics.js').Electrostatics;
const near = (got, want, tol = 1e-6, msg = '') => assert.ok(got !== null && Math.abs(got - want) <= tol, `${msg} expected ${want}, got ${got}`);
const rel = (got, want, r = 1e-3, msg = '') => assert.ok(got !== null && Math.abs(got - want) <= Math.abs(want) * r, `${msg} expected ${want}, got ${got}`);
const finiteDeep = (v, where) => {
  if (typeof v === 'number') assert.ok(Number.isFinite(v), `${where} = ${v}`);
  else if (v && typeof v === 'object') for (const [k, x] of Object.entries(v)) finiteDeep(x, `${where}.${k}`);
};

test('constants and charge quantisation', () => {
  assert.equal(L.K, 9e9); assert.equal(L.EPS0, 8.854e-12);
  near(L.electrons(1.6e-19), 1, 1e-9);
  rel(L.electrons(-1e-6), 6.25e12);
  assert.equal(L.electrons(NaN), null);
  near(5e13 * L.E_CHARGE, 8e-6, 1e-15);                     // worked example: +8 µC
  rel(1 / L.E_CHARGE, 6.25e18);
});

test("Coulomb's law: sign, medium, r = 0 guard", () => {
  near(L.coulomb(2e-6, -3e-6, 0.3), -0.6, 1e-9);           // worked example: 0.6 N attraction
  near(L.coulomb(2e-6, -3e-6, 0.3, 3), -0.2, 1e-9);        // same in κ = 3
  near(L.coulomb(2e-6, -8e-6, 0.3), -1.6, 1e-9);           // CQ 1 (গ)
  assert.ok(L.coulomb(1e-6, 1e-6, 1) > 0);                 // like charges repel
  assert.equal(L.coulomb(1e-6, 1e-6, 0), null);
  assert.equal(L.coulomb(1e-6, 1e-6, -1), null);
  assert.equal(L.coulomb(1e-6, 1e-6, 1, 0), null);
  assert.equal(L.coulomb(0, 1e-6, 1), 0);
  // inverse square: doubling r quarters F
  near(L.coulomb(1e-6, 1e-6, 2) * 4, L.coulomb(1e-6, 1e-6, 1), 1e-12);
});

test('field and potential of a point charge', () => {
  near(L.pointField(5e-9, 0.3), 500, 1e-9);     // worked example
  near(L.pointPotential(5e-9, 0.3), 150, 1e-9);
  near(L.E_CHARGE * L.pointField(5e-9, 0.3), 8e-17, 1e-25); // force on an electron there
  near(L.pairEnergy(2e-6, 5e-9, 0.3), 3e-4, 1e-12); // work to bring 2 µC from infinity
  near(L.workMove(2e-6, 0, 150), 3e-4, 1e-12);
  assert.equal(L.pointField(1e-9, 0), null);
  assert.equal(L.pointPotential(1e-9, 0), null);
  assert.equal(L.pairEnergy(1, 1, 0), null);
  assert.ok(L.pointField(-1e-9, 1) < 0);
});

test('superposition, null point and the equal-and-opposite case', () => {
  // worked example: +4 µC and +9 µC, 50 cm apart → 20 cm from the 4 µC charge
  near(L.nullPoint(4e-6, 9e-6, 0.5), 0.2, 1e-12);
  const f = L.fieldAt([{ x: 0, y: 0, q: 4e-6 }, { x: 0.5, y: 0, q: 9e-6 }], 0.2, 0);
  near(f.E, 0, 1e-6);
  // CQ 1 (ঘ): +2 µC and −8 µC, 30 cm → 30 cm beyond the 2 µC charge
  near(L.nullPoint(2e-6, -8e-6, 0.3), -0.3, 1e-12);
  near(L.fieldAt([{ x: 0, y: 0, q: 2e-6 }, { x: 0.3, y: 0, q: -8e-6 }], -0.3, 0).E, 0, 1e-6);
  // smaller charge second: null point beyond it
  assert.ok(L.nullPoint(-8e-6, 2e-6, 0.3) > 0.3);
  // dipole: no null point at a finite distance
  assert.equal(L.nullPoint(3e-9, -3e-9, 0.2), null);
  assert.equal(L.nullPoint(1, 1, 0), null);
  assert.equal(L.nullPoint(0, 1, 1), null);
  // on a charge
  assert.equal(L.fieldAt([{ x: 0, y: 0, q: 1 }], 0, 0), null);
  assert.equal(L.potentialAt([{ x: 0, y: 0, q: 1 }], 0, 0), null);
  // zero charges are ignored, empty set gives 0
  assert.deepEqual(L.fieldAt([{ x: 0, y: 0, q: 0 }], 0, 0), { Ex: 0, Ey: 0, E: 0 });
  assert.equal(L.potentialAt([], 1, 1), 0);
});

test('CQ 2: dipole midpoint and bisector', () => {
  const D = [{ x: -0.1, y: 0, q: 3e-9 }, { x: 0.1, y: 0, q: -3e-9 }];
  const O = L.fieldAt(D, 0, 0);
  near(O.E, 5400, 1e-6); near(O.Ex, 5400, 1e-6);
  const P = L.fieldAt(D, 0, 0.1);
  near(P.E, 1909.188, 1e-3); near(P.Ey, 0, 1e-9);
  near(L.potentialAt(D, 0, 0), 0, 1e-9);
  near(L.potentialAt(D, 0, 0.1), 0, 1e-9);
  near(L.dipoleEquatorial(3e-9, 0.1, 0.1), 1909.188, 1e-3);
});

test('dipole formulas', () => {
  near(L.dipoleMoment(2e-9, 4e-3), 8e-12, 1e-20);
  near(L.shortAxial(8e-12, 0.2), 18, 1e-9);      // worked example
  near(L.shortEquatorial(8e-12, 0.2), 9, 1e-9);
  near(L.dipoleTorque(8e-12, 1e4, 30), 4e-8, 1e-15);
  near(L.dipoleTorque(8e-12, 1e4, 0), 0, 1e-20);
  near(L.dipoleEnergy(8e-12, 1e4, 0), -8e-8, 1e-18);
  near(L.dipoleEnergy(8e-12, 1e4, 90), 0, 1e-18);
  near(L.dipolePotential(8e-12, 0.2, 90), 0, 1e-12);
  // exact axial field approaches the short-dipole value far away
  rel(L.dipoleAxial(2e-9, 2e-3, 0.2), 18, 1e-3);
  rel(L.dipoleEquatorial(2e-9, 2e-3, 0.2), 9, 1e-3);
  assert.equal(L.dipoleAxial(1e-9, 0.1, 0.1), null);   // on a charge
  assert.equal(L.dipoleAxial(1e-9, 0.1, 0.05), null);
  assert.equal(L.shortAxial(1e-12, 0), null);
  assert.equal(L.dipoleEquatorial(1e-9, 0, 0), null);
  near(L.dipoleEquatorial(1e-9, 0.1, 0), 2 * 9e9 * 1e-9 * 0.1 / 1e-3, 1e-6);
});

test("Gauss's law and the charged sphere", () => {
  rel(L.flux(8.85e-9), 999.55, 1e-4);
  near(L.flux(0), 0);
  near(L.sphereField(2e-9, 0.1, 0.2), 450, 1e-9);     // worked example
  near(L.sphereField(2e-9, 0.1, 0.1), 1800, 1e-9);
  assert.equal(L.sphereField(2e-9, 0.1, 0.05), 0);
  near(L.sphereField(2e-9, 0.1, 0.05, 'solid'), 900, 1e-9);
  assert.equal(L.sphereField(2e-9, 0.1, 0, 'solid'), 0);
  assert.equal(L.sphereField(2e-9, 0, 0, 'solid'), 0);  // R = 0, r = 0
  // CQ 5
  near(L.sphereField(10e-9, 0.05, 0.05), 36000, 1e-6);
  near(L.sphereField(10e-9, 0.05, 0.1), 9000, 1e-9);
  near(L.sphereV(10e-9, 0.05, 0), 1800, 1e-9);
  near(L.sphereV(10e-9, 0.05, 0.05), 1800, 1e-9);
  near(L.sphereV(10e-9, 0.05, 0.1), 900, 1e-9);
  near(L.sphereV(1e-9, 1, 0, 'solid'), 13.5, 1e-9);
  assert.equal(L.sphereV(1e-9, 0, 1), null);
  assert.equal(L.enclosed(2e-9, 0.1, 0.05), 0);
  near(L.enclosed(8e-9, 0.2, 0.1, 'solid'), 1e-9, 1e-20);
  assert.equal(L.enclosed(2e-9, 0.1, 0.3, 'solid'), 2e-9);
  assert.equal(L.enclosed(2e-9, 0, 0, 'solid'), 2e-9);
  // Gauss: flux of the enclosed charge equals E × 4πr² outside
  near(L.flux(L.enclosed(2e-9, 0.1, 0.3)), L.sphereField(2e-9, 0.1, 0.3) * 4 * Math.PI * 0.09, 0.5);
  rel(L.lineField(1e-9, 0.1), 179.75, 1e-3);
  assert.equal(L.lineField(1e-9, 0), null);
  near(L.conductorSurfaceField(1e-6) / L.sheetField(1e-6), 2, 1e-12);
});

test('capacitance of plates and spheres', () => {
  rel(L.parallelPlate(0.02, 1e-3), 177.08e-12, 1e-4);   // worked example: 177 pF
  rel(L.parallelPlate(0.02, 1e-3, 5), 885.4e-12, 1e-4);
  rel(L.parallelPlate(0.05, 2e-3), 221.35e-12, 1e-4);   // CQ 4
  assert.equal(L.parallelPlate(0.02, 0), null);
  assert.equal(L.parallelPlate(0.02, -1), null);
  rel(L.sphereC(6.4e6), 7.12e-4, 2e-3);                 // the Earth ≈ 711 µF
});

test('series and parallel, zero capacitance guard', () => {
  near(L.series([2, 3, 6]), 1, 1e-12);
  near(L.parallel([2, 3, 6]), 11, 1e-12);
  assert.equal(L.series([2, 0, 6]), 0);
  assert.equal(L.series([]), 0);
  assert.equal(L.parallel([]), 0);
  assert.equal(L.series([2, -1]), null);
  assert.equal(L.parallel([2, NaN]), null);
  // series result smaller than the smallest, parallel larger than the largest
  assert.ok(L.series([4, 9]) < 4); assert.ok(L.parallel([4, 9]) > 9);
});

test('combination lab: worked example and CQ 3', () => {
  const s = L.combination([2, 3, 6], 'series', 12);
  near(s.Ceq, 1, 1e-12); near(s.Q, 12, 1e-12);
  assert.deepEqual(s.each.map(e => +e.V.toFixed(9)), [6, 4, 2]);
  near(s.each.reduce((a, e) => a + e.U, 0), s.U, 1e-9);   // energies add up
  const pl = L.combination([2, 3, 6], 'parallel', 12);
  near(pl.Ceq, 11, 1e-12); near(pl.Q, 132, 1e-12);
  const a = L.combination([4, 2, 6], 'mixA', 12);
  near(a.Ceq, 8 / 3, 1e-12); assert.equal(+a.Ceq.toFixed(2), 2.67); near(a.Q, 32, 1e-12);
  near(a.each[0].V, 8, 1e-12); near(a.each[1].V, 4, 1e-12); near(a.each[2].Q, 24, 1e-12);
  const b = L.combination([4, 3, 6], 'mixB', 24);       // CQ 3
  near(b.Ceq, 6, 1e-12); near(b.Q, 144, 1e-12);
  near(b.each[0].U, 1152, 1e-9); near(b.each[1].U + b.each[2].U, 576, 1e-9);
  near(b.each[1].V, 16, 1e-12); near(b.each[2].V, 8, 1e-12);
  // zero in series: open circuit, no charge, no NaN
  const z = L.combination([2, 0, 6], 'series', 12);
  assert.equal(z.Ceq, 0); assert.equal(z.Q, 0); assert.equal(z.open, true);
  assert.deepEqual(z.each.map(e => e.V), [0, 12, 0]);
  finiteDeep(z, 'zero series');
  finiteDeep(L.combination([0, 0, 0], 'series', 12), 'all zero series');
  finiteDeep(L.combination([0, 0, 0], 'mixA', 12), 'all zero mixA');
  finiteDeep(L.combination([0, 0, 0], 'mixB', 12), 'all zero mixB');
  assert.equal(L.combination([1, 2], 'mixA', 5), null);
  assert.equal(L.combination([1, -2], 'series', 5), null);
  assert.equal(L.combination([1, 2], 'bogus', 5), null);
});

test('energy, sharing and dielectric', () => {
  near(L.energy(10e-6, 100), 0.05, 1e-12);                  // worked example
  near(L.energyQ(1e-3, 10e-6), 0.05, 1e-12);
  assert.equal(L.energyQ(1, 0), null);
  near(L.energyDensity(1e6), 4.427, 1e-9);
  const sh = L.share(4e-6, 100, 6e-6, 0);                   // worked example
  near(sh.V, 40, 1e-9); near(sh.loss, 0.012, 1e-12); near(sh.before - sh.after, sh.loss, 1e-12);
  assert.equal(L.share(0, 1, 0, 2), null);
  const d = L.dielectric(5, 20, 4, false);                  // µF, V → µC, µJ
  near(d.C, 20); near(d.Q, 100); near(d.V, 5); near(d.U, 250); near(d.U0, 1000);
  const c = L.dielectric(5, 20, 4, true);
  near(c.Q, 400); near(c.V, 20); near(c.U, 4000);
  // CQ 4: 221.35 pF at 100 V, mica κ = 6 with the battery removed
  const C0 = L.parallelPlate(0.05, 2e-3);
  rel(L.energy(C0, 100), 1.10675e-6, 1e-4);
  const m = L.dielectric(C0, 100, 6, false);
  rel(m.V, 16.667, 1e-4); rel(m.U, 1.10675e-6 / 6, 1e-4);
  assert.equal(L.dielectric(5, 20, 0.5, false), null);
  finiteDeep(L.dielectric(0, 20, 3, false), 'C0 = 0');
});

test('field lines: start and end on charges, no NaN', () => {
  const D = [{ x: 100, y: 150, q: 2 }, { x: 300, y: 150, q: -2 }];
  const lines = L.fieldLines(D, { box: [0, 0, 400, 300], perUnit: 4 });
  assert.equal(lines.filter(l => l.from === 0).length, 8);   // 4 per unit charge
  assert.ok(lines.filter(l => l.from === 1).every(l => l.end !== 0));   // − lines that reach + are dropped as duplicates
  assert.ok(lines.filter(l => l.end === 1).length >= 4);
  for (const l of lines) for (const [x, y] of l.pts) assert.ok(Number.isFinite(x) && Number.isFinite(y));
  // a lone negative charge: lines run in to it (traced outward against E)
  const neg = L.fieldLines([{ x: 200, y: 150, q: -1 }], { box: [0, 0, 400, 300] });
  assert.equal(neg.length, 4); assert.ok(neg.every(l => l.dir === -1));
  assert.deepEqual(L.fieldLines([{ x: 1, y: 1, q: 0 }]), []);
  assert.deepEqual(L.fieldLines([]), []);
  // straight radial line for one charge
  const one = L.traceLine([{ x: 0, y: 0, q: 1 }], 10, 0, 1, { box: [-100, -100, 100, 100] });
  assert.ok(one.pts.every(([, y]) => Math.abs(y) < 1e-9));
});

test('lab sweeps: no NaN or Infinity', () => {
  // field-line lab: up to 3 charges, q ∈ [−5, 5] µC, positions anywhere in the 400 × 300 box (1 px = 1 cm)
  const qs = [-5, -2, 0, 1, 5];
  for (const q1 of qs) for (const q2 of qs) for (const q3 of [-3, 0, 4]) {
    const set = [{ x: 120, y: 150, q: q1 }, { x: 280, y: 150, q: q2 }, { x: 200, y: 70, q: q3 }];
    for (const l of L.fieldLines(set, { box: [0, 0, 400, 300], maxSteps: 200 })) for (const pt of l.pts) finiteDeep(pt, 'line');
    const si = set.map(c => ({ x: c.x / 100, y: c.y / 100, q: c.q * 1e-6 }));
    for (let x = 0; x <= 400; x += 40) for (let y = 0; y <= 300; y += 30) {
      const f = L.fieldAt(si, x / 100, y / 100), v = L.potentialAt(si, x / 100, y / 100);
      if (f !== null) finiteDeep(f, 'field'); if (v !== null) finiteDeep(v, 'V');
    }
    // probe exactly on a charge returns null, never Infinity
    if (q1 !== 0) assert.equal(L.fieldAt(si, 1.2, 1.5), null);
  }
  // two charges dragged onto each other
  finiteDeep(L.fieldLines([{ x: 200, y: 150, q: 3 }, { x: 200, y: 150, q: -3 }], { box: [0, 0, 400, 300], maxSteps: 100 }), 'overlap');
  // capacitor lab: C ∈ [0, 20] µF step 2, V ∈ [0, 24] V
  for (const mode of ['series', 'parallel', 'mixA', 'mixB'])
    for (let c1 = 0; c1 <= 20; c1 += 4) for (let c2 = 0; c2 <= 20; c2 += 5) for (let c3 = 0; c3 <= 20; c3 += 10) for (const V of [0, 12, 24]) {
      const caps = mode === 'mixA' || mode === 'mixB' ? [c1, c2, c3] : [c1, c2, c3];
      finiteDeep(L.combination(caps, mode, V), `${mode} ${caps} ${V}`);
      if (mode === 'series' || mode === 'parallel') finiteDeep(L.combination([c1, c2], mode, V), `${mode} two`);
    }
  // Gauss lab: Q ∈ [−10, 10] nC, R ∈ [0.1, 1] m, r ∈ [0, 2] m
  for (const kind of ['shell', 'solid']) for (let Q = -10; Q <= 10; Q += 5) for (let R = 0.1; R <= 1; R += 0.3) for (let r = 0; r <= 2; r += 0.05) {
    finiteDeep(L.sphereField(Q * 1e-9, R, r, kind), 'E'); finiteDeep(L.sphereV(Q * 1e-9, R, r, kind), 'V'); finiteDeep(L.flux(L.enclosed(Q * 1e-9, R, r, kind)), 'flux');
  }
});
