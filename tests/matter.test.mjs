// Unit tests for public/assets/js/lib/matter.js: every formula, the printed worked-example and CQ answers,
// and sweeps over each lab's slider ranges for NaN / Infinity.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadBrowserScript } from './load.mjs';

const L = loadBrowserScript('public/assets/js/lib/matter.js').Matter;
const near = (got, want, tol = 0.01, msg = '') => assert.ok(got !== null && Math.abs(got - want) <= tol, `${msg} expected ${want}, got ${got}`);
const rel = (got, want, tol = 0.005, msg = '') => assert.ok(got !== null && Math.abs(got - want) <= tol * Math.abs(want), `${msg} expected ${want}, got ${got}`);
const finite = (obj, where) => {
  if (typeof obj === 'number') { assert.ok(Number.isFinite(obj), `${where}: ${obj}`); return; }
  for (const [k, v] of Object.entries(obj)) if (typeof v === 'number') assert.ok(Number.isFinite(v), `${where}: ${k} = ${v}`);
};
const range = (a, b, s) => { const out = []; for (let x = a; x <= b + 1e-9; x += s) out.push(+x.toFixed(10)); return out; };

test('library loads', () => { assert.equal(typeof L, 'object'); assert.equal(L.G, 9.8); });

test('stress, strain, areas', () => {
  assert.equal(L.stress(100, 2), 50);
  assert.equal(L.stress(100, 0), null);
  assert.equal(L.strain(0.003, 3), 0.001);
  assert.equal(L.strain(0, 2), 0);              // zero strain is a real value
  assert.equal(L.strain(1, 0), null);
  near(L.areaFromDiameter(1e-3), 7.854e-7, 1e-10);
  near(L.areaFromRadius(5e-4), 7.854e-7, 1e-10);
  assert.equal(L.areaFromDiameter(-1), null);
});

test("Young's modulus and extension (worked examples)", () => {
  rel(L.youngModulus(98, L.areaFromDiameter(1e-3), 2, 1.25e-3), 1.996e11, 0.001);   // ≈ 2.0 × 10¹¹ Pa
  near(L.extension(400, 3, 2e-6, 2e11), 3e-3, 1e-12);                                // 3 mm
  assert.equal(L.youngModulus(98, 1e-6, 2, 0), null);   // zero extension: no answer, not Infinity
  assert.equal(L.youngModulus(98, 0, 2, 1e-3), null);
  assert.equal(L.extension(400, 3, 2e-6, 0), null);
  // CQ 1: 0.624 mm; 20 kg gives 2.50 × 10⁸ Pa, above the 2.4 × 10⁸ Pa limit; safe mass 19.2 kg
  const A = L.areaFromRadius(5e-4);
  near(L.extension(49, 2, A, 2e11) * 1000, 0.624, 0.0005);
  rel(L.stress(196, A), 2.50e8, 0.002);
  assert.ok(L.stress(196, A) > 2.4e8);
  near(2.4e8 * A / 9.8, 19.2, 0.05);
  // Y and extension undo each other
  const Y = L.youngModulus(50, 1e-6, 1.5, L.extension(50, 1.5, 1e-6, 1.2e11));
  rel(Y, 1.2e11, 1e-9);
});

test('bulk and shear modulus (worked examples)', () => {
  near(L.volumeStrain(1e7, 2.2e9), -4.545e-3, 1e-6);            // −0.45 %
  near(L.volumeStrain(1e7, 2.2e9) * 1000, -4.55, 0.005);        // mL in 1 L
  rel(L.bulkModulus(1e7, 1, L.volumeStrain(1e7, 2.2e9)), 2.2e9, 1e-9);
  assert.equal(L.bulkModulus(1e7, 1, 0), null);
  assert.equal(L.volumeStrain(1e7, 0), null);
  assert.equal(L.compressibility(2e9), 5e-10);
  assert.equal(L.compressibility(0), null);
  rel(L.shearModulus(500, 0.01, 1e-4 / 0.05), 2.5e7, 1e-9);
  assert.equal(L.shearModulus(500, 0.01, 0), null);
  near(L.shearAngle(1e-4, 0.05), 2e-3, 1e-8);
  assert.equal(L.shearAngle(1, 0), null);
});

test("Poisson's ratio, limits and relations", () => {
  near(L.poisson(-1.5e-7, 1e-3, 1e-3, 2), 0.3, 1e-9);        // worked example
  rel(2e11 / (2 * (1 + 0.3)), 7.69e10, 0.001);                // n in the same example
  assert.equal(L.poisson(0, 1e-3, 0, 2), null);               // strain 0: 0/0
  assert.equal(L.poisson(-1e-7, 0, 1e-3, 2), null);
  assert.equal(L.poisson(0, 1e-3, 1e-3, 2), 0);               // cork-like
  assert.ok(L.poissonInRange(0.5)); assert.ok(L.poissonInRange(0)); assert.ok(L.poissonInRange(-0.99));
  assert.ok(!L.poissonInRange(-1)); assert.ok(!L.poissonInRange(0.6)); assert.ok(!L.poissonInRange(NaN));
  near(L.poissonFromModuli(1.2e11, 4.5e10), 1 / 3, 1e-9);     // CQ 4 (গ)
  near(L.poissonFromModuli(2.6e11, 1e11), 0.3, 1e-9);         // MCQ
  assert.equal(L.poissonFromModuli(1e11, 0), null);
  near(L.youngFromShear(1e11, 0.3), 2.6e11, 1);
  rel(L.bulkFromYoung(1.2e11, 1 / 3), 1.2e11, 1e-9);          // CQ 4 (ঘ)
  assert.equal(L.bulkFromYoung(1, 0.5), null);                // incompressible
  assert.ok(L.bulkFromYoung(1, 0.6) === null);                // σ > 0.5 gives no physical K
  near(L.bulkFromYoung(1, 0), 1 / 3, 1e-12);
});

test('bar deformation (Poisson lab)', () => {
  const d = L.barDeform(1, 1, 0.05, 0.3);
  near(d.L2, 1.05, 1e-12); near(d.D2, 0.985, 1e-12); near(d.lateral, -0.015, 1e-12);
  near(d.approx, 0.02, 1e-12);
  near(d.dV, 1.05 * 0.985 * 0.985 - 1, 1e-12);
  const z = L.barDeform(1, 1, 0, 0.3);
  assert.equal(z.dV, 0); assert.equal(z.lateral, 0);
  assert.equal(L.barDeform(1, 1, 0.1, 0.5).approx, 0);       // σ = 0.5: no first-order volume change
  // sweep the lab: σ −0.9..0.5, strain 0..10 %
  for (const s of range(-0.9, 0.5, 0.05)) for (const e of range(0, 10, 0.5)) {
    finite(L.barDeform(1, 1, e / 100, s), `bar s=${s} e=${e}`);
    const KY = L.bulkFromYoung(1, s);
    assert.ok(KY === null ? Math.abs(s - 0.5) < 1e-9 : Number.isFinite(KY) && KY > 0, `K/Y at s=${s}`);
  }
});

test('elastic energy (worked example and MCQ)', () => {
  near(L.stretchWork(400, 3e-3), 0.6, 1e-12);
  near(L.energyDensity(2e8, 1e-3), 1e5, 1e-6);
  near(L.energyDensity(2e8, 1e-3) * 2e-6 * 3, 0.6, 1e-9);
  near(L.energyFromY(2e11, 2e-6, 3, 3e-3), 0.6, 1e-9);
  near(L.stretchWork(100, 0.002), 0.1, 1e-12);
  assert.equal(L.energyFromY(2e11, 2e-6, 0, 1e-3), null);
});

test('stress–strain curve: shape, regions and permanent set', () => {
  for (const [k, m] of Object.entries(L.MATERIALS)) {
    assert.equal(L.curveStress(m, 0), 0, k);
    assert.equal(L.curveStress(m, -0.01), null, k);
    assert.equal(L.curveStress(m, m.b[0] * 1.02), null, `${k} broken`);
    near(L.curveStress(m, m.b[0]) / 1e6, m.b[1], 1e-6, `${k} breaking stress`);
    assert.equal(L.region(m, 0), 'zero');
    assert.equal(L.region(m, m.b[0] * 1.02), 'broken');
    assert.equal(L.permanentSet(m, 0), 0);
    assert.equal(L.permanentSet(m, m.b[0] * 1.02), null);
    if (m.brittle) continue;
    // straight line up to the proportional limit, then through each knot
    near(L.curveStress(m, m.p[0] / 2), m.Y * m.p[0] / 2, 1e-3, `${k} Hooke`);
    for (const kn of [m.p, m.e, m.y, m.u]) near(L.curveStress(m, kn[0]) / 1e6, kn[1], 1e-6, `${k} knot`);
    assert.equal(L.region(m, m.p[0] / 2), 'proportional');
    assert.equal(L.region(m, (m.p[0] + m.e[0]) / 2), 'elastic');
    assert.equal(L.region(m, (m.y[0] + m.u[0]) / 2), 'plastic');
    assert.equal(L.region(m, (m.u[0] + m.b[0]) / 2), 'necking');
    assert.equal(L.permanentSet(m, m.e[0]), 0);
    const e = (m.y[0] + m.u[0]) / 2, ps = L.permanentSet(m, e);
    near(ps, e - L.curveStress(m, e) / m.Y, 1e-12);
    assert.ok(ps > 0 && ps < e);
    // ultimate stress is the top of the curve
    for (let i = 0; i <= 200; i++) assert.ok(L.curveStress(m, m.b[0] * i / 200) <= m.u[1] * 1e6 * (1 + 1e-9), `${k} max`);
  }
  const g = L.MATERIALS.glass;
  near(L.curveStress(g, g.b[0]) / 1e6, 49, 1e-6);
  assert.equal(L.region(g, g.b[0] / 2), 'proportional');
});

test('area under the curve', () => {
  const s = L.MATERIALS.steel;
  // inside Hooke's law it is the triangle ½ × stress × strain
  near(L.energyUnder(s, 5e-4), L.energyDensity(s.Y * 5e-4, 5e-4), 1e-3);
  assert.equal(L.energyUnder(s, 0), 0);
  assert.equal(L.energyUnder(s, -1), 0);
  // keeps growing up to the breaking strain, then stops
  assert.ok(L.energyUnder(s, 0.1) < L.energyUnder(s, 0.2));
  near(L.energyUnder(s, s.b[0] * 1.02), L.energyUnder(s, s.b[0]), 1e-6);
});

test('stress–strain lab sweep (every material, slider 0..100)', () => {
  for (const [k, m] of Object.entries(L.MATERIALS)) {
    assert.equal(L.sliderStrain(m, 0), 0);
    near(L.sliderStrain(m, 100), m.b[0] * 1.02, 1e-12);
    assert.equal(L.sliderStrain(m, ''), 0);
    assert.equal(L.sliderStrain(m, 150), L.sliderStrain(m, 100));
    let last = -1;
    for (const pos of range(0, 100, 0.5)) {
      const e = L.sliderStrain(m, pos);
      assert.ok(e >= last, `${k} slider monotone at ${pos}`); last = e;
      finite(e, `${k} strain ${pos}`);
      const st = L.curveStress(m, e), ps = L.permanentSet(m, e);
      assert.ok(st === null || Number.isFinite(st), `${k} stress ${pos}`);
      assert.ok(ps === null || Number.isFinite(ps), `${k} set ${pos}`);
      finite(L.energyUnder(m, e), `${k} energy ${pos}`);
      assert.notEqual(L.region(m, e), 'none');
      assert.notEqual(L.sci(e, 3), '—');
    }
    if (!m.brittle) assert.ok(L.sliderStrain(m, 40) === L.zoomStrain(m));
  }
});

test('viscosity, Stokes and terminal velocity (worked examples)', () => {
  near(L.viscousForce(0.99, 0.5, 0.2, 0.002), 49.5, 1e-9);
  assert.equal(L.viscousForce(1, 1, 1, 0), null);
  near(L.stokesForce(1, 1e-3, 0.01), 6 * Math.PI * 1e-5, 1e-15);
  near(L.terminalVelocity(1e-3, 7800, 1260, 1.5) * 1000, 9.50, 0.005);   // 9.50 mm/s
  near(L.terminalVelocity(1e-5, 1000, 0, 1.8e-5) * 100, 1.21, 0.005);    // 1.21 cm/s
  assert.equal(L.terminalVelocity(1e-3, 7800, 1260, 0), null);
  assert.equal(L.terminalVelocity(1e-3, 960, 960, 1), 0);                 // floats
  assert.ok(L.terminalVelocity(1e-3, 500, 960, 1) < 0);                   // rises
  // at terminal velocity: W = U + F
  const r = 2e-3, rho = 7800, rf = 1260, eta = 1.4, vt = L.terminalVelocity(r, rho, rf, eta);
  const V = 4 / 3 * Math.PI * r ** 3;
  near(V * rho * 9.8, V * rf * 9.8 + L.stokesForce(eta, r, vt), 1e-12);
  // invert for η
  near(L.etaFromTerminal(r, rho, rf, vt), eta, 1e-9);
  assert.equal(L.etaFromTerminal(r, rho, rf, 0), null);
});

test('fall from rest: v(t), y(t), time to fall (CQ 3)', () => {
  const vA = L.terminalVelocity(1.5e-3, 7800, 960, 0.99), vB = L.terminalVelocity(3e-3, 2500, 960, 0.99);
  near(vA * 100, 3.39, 0.005); near(vB * 100, 3.05, 0.005);
  near(L.timeConstant(1.5e-3, 7800, 0.99) * 1000, 3.9, 0.05);
  const tA = L.timeToFall(1.5e-3, 7800, 960, 0.99, 0.3), tB = L.timeToFall(3e-3, 2500, 960, 0.99, 0.3);
  near(tA, 8.86, 0.01); near(tB, 9.84, 0.01); assert.ok(tA < tB);
  near(0.3 / vA, 8.86, 0.01); near(0.3 / vB, 9.84, 0.01);
  // y(timeToFall) = D, v(0) = 0, v(5τ) > 99 % of v_t
  const f0 = L.fallAt(1.5e-3, 7800, 960, 0.99, 0);
  assert.equal(f0.v, 0); assert.equal(f0.y, 0);
  near(L.fallAt(1.5e-3, 7800, 960, 0.99, tA).y, 0.3, 1e-9);
  const tau = f0.tau;
  assert.ok(L.fallAt(1.5e-3, 7800, 960, 0.99, 5 * tau).v > 0.99 * vA);
  assert.equal(L.fallAt(1.5e-3, 7800, 960, 0.99, -1), null);
  assert.equal(L.timeToFall(1e-3, 960, 960, 0.99, 0.5), null);   // never moves
  assert.equal(L.timeToFall(1e-3, 7800, 960, 0.99, 0), 0);
  // rising ball covers |D| too
  near(Math.abs(L.fallAt(1e-3, 500, 960, 0.99, L.timeToFall(1e-3, 500, 960, 0.99, 0.5)).y), 0.5, 1e-9);
});

test('Reynolds number and critical velocity', () => {
  near(L.reynolds(1000, 0.01, 0.01, 1e-3), 100, 1e-9);
  near(L.reynolds(1000, -0.01, 0.01, 1e-3), 100, 1e-9);
  assert.equal(L.reynolds(1000, 1, 1, 0), null);
  near(L.criticalVelocity(1e-3, 1000, 0.01), 0.2, 1e-12);
  assert.equal(L.criticalVelocity(1e-3, 1000, 0), null);
});

test('falling-ball lab sweep (oil × radius × density)', () => {
  const oils = [[1260, 1.4], [960, 0.99], [1420, 10]];
  for (const [rf, eta] of oils) for (const rmm of range(0.5, 5, 0.1)) for (const rho of range(500, 8000, 10)) {
    const r = rmm / 1000;
    const vt = L.terminalVelocity(r, rho, rf, eta), tau = L.timeConstant(r, rho, eta);
    finite(vt, 'vt'); finite(tau, 'tau');
    finite(L.reynolds(rf, vt, 2 * r, eta), 'Re');
    const tf = L.timeToFall(r, rho, rf, eta, 0.5);
    if (rho === rf) assert.equal(tf, null); else { finite(tf, `tf ${rmm} ${rho}`); assert.ok(tf > 0); }
    if (rho % 500 === 0 && Math.abs(rmm * 10 % 5) < 1e-9) {
      for (const t of [0, tau, 6 * tau, tf || 1]) finite(L.fallAt(r, rho, rf, eta, t), 'fallAt');
      finite(L.stokesForce(eta, r, vt), 'drag');
    }
  }
});

test('surface tension, surface energy, excess pressure (worked examples)', () => {
  near(L.surfaceTension(0.0144, 0.2), 0.072, 1e-12);
  assert.equal(L.surfaceTension(1, 0), null);
  near(L.surfaceWork(0.072, 0.01), 7.2e-4, 1e-15);
  near(L.filmWork(0.03, 0.1, 0.02), 1.2e-4, 1e-15);
  near(L.filmForce(0.03, 0.1), 0.006, 1e-15);
  near(L.splitWork(0.072, 1e-3, 1000), 8.14e-6, 0.005e-6);
  assert.equal(L.splitWork(0.072, 1e-3, 1), 0);
  assert.equal(L.splitWork(0.072, 1e-3, 0), null);
  near(L.excessDrop(0.072, 1e-3), 144, 1e-9);
  near(L.excessBubble(0.025, 0.01), 10, 1e-9);
  assert.equal(L.excessBubble(0.025, 0), null);
  assert.ok(L.excessBubble(0.025, 0.01) > L.excessBubble(0.025, 0.02));   // small bubble, higher pressure
});

test('capillary rise and depression (worked examples, CQ 2)', () => {
  near(L.capillaryRise(0.072, 0, 2.5e-4, 1000) * 100, 5.88, 0.005);
  near(L.capillaryRise(0.465, 140, 5e-4, 13600) * 100, -1.07, 0.005);
  near(L.capillaryRise(0.072, 0, 2e-4, 1000) * 100, 7.35, 0.005);
  near(L.capillaryRise(0.072, 0, 4e-4, 1000) * 100, 3.67, 0.005);
  near(L.meniscusRadius(0.072, 0.05, 1000) * 1000, 0.294, 0.0005);
  assert.ok(L.meniscusRadius(0.072, 0.05, 1000) > 2e-4);
  assert.equal(L.meniscusRadius(0.072, 0, 1000), null);
  assert.equal(L.capillaryRise(0.072, 90, 1e-4, 1000), 0);   // flat surface
  assert.equal(L.capillaryRise(0.072, 0, 0, 1000), null);
  near(L.jurin(7.35, 0.2, 0.4), 3.675, 1e-12);
  assert.equal(L.jurin(1, 1, 0), null);
  // hr is constant
  const a = L.capillaryRise(0.072, 0, 1e-4, 1000) * 1e-4, b = L.capillaryRise(0.072, 0, 7e-4, 1000) * 7e-4;
  near(a, b, 1e-15);
});

test('capillary lab sweep (liquid × radius × angle)', () => {
  for (const [T, rho] of [[0.072, 1000], [0.022, 790], [0.465, 13600]]) {
    const hmax = L.capillaryRise(T, 0, 1e-4, rho);
    assert.ok(hmax > 0);
    for (const rmm of range(0.1, 2, 0.05)) for (const th of range(0, 180, 5)) {
      const h = L.capillaryRise(T, th, rmm / 1000, rho);
      finite(h, `h ${rmm} ${th}`);
      assert.ok(Math.abs(h) <= hmax + 1e-12);
      assert.notEqual(L.sci(h * rmm / 1000, 3), '—');
    }
  }
});

test('sci() formatter', () => {
  assert.equal(L.sci(2e11), '2 × 10¹¹');
  assert.equal(L.sci(1.996e11, 3), '1.996 × 10¹¹');
  assert.equal(L.sci(-4.5e-4), '−4.5 × 10⁻⁴');
  assert.equal(L.sci(9.996e5), '1 × 10⁶');         // rounding carries into the exponent
  assert.equal(L.sci(0.25), '0.25');
  assert.equal(L.sci(49.5), '49.5');
  assert.equal(L.sci(-0.0107, 3), '−0.0107');
  assert.equal(L.sci(0), '0');
  assert.equal(L.sci(null), '—');
  assert.equal(L.sci(NaN), '—');
  assert.equal(L.sci(Infinity), '—');
});
