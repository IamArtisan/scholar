// Unit tests for public/assets/js/lib/magnetism.js: every formula, the printed worked-example and CQ answers,
// and sweeps over each lab's slider ranges for NaN / Infinity.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadBrowserScript } from './load.mjs';

const L = loadBrowserScript('public/assets/js/lib/magnetism.js').Magnetism;
const rel = (got, want, tol = 0.005, msg = '') => assert.ok(got !== null && Math.abs(got - want) <= Math.abs(want) * tol, `${msg} expected ${want}, got ${got}`);
const finiteOrNull = (obj, where) => { for (const [k, v] of Object.entries(obj)) if (typeof v === 'number') assert.ok(Number.isFinite(v), `${where}: ${k} = ${v}`); else if (v !== null && typeof v !== 'string' && typeof v !== 'boolean') assert.fail(`${where}: ${k} = ${v}`); };

test('library loads with constants', () => {
  assert.equal(typeof L, 'object');
  rel(L.MU0, 1.2566e-6, 1e-4);
});

test('Biot-Savart element (worked example)', () => {
  rel(L.biotSavart(5, 0.01, 0.5, 90), 2e-8);
  assert.equal(L.biotSavart(5, 0.01, 0.5, 0), 0);      // along the element: no field
  rel(L.biotSavart(5, 0.01, 0.5, 30), 1e-8);
  assert.equal(L.biotSavart(5, 0.01, 0, 90), null);
});

test('straight wire, loop, solenoid, toroid (worked examples)', () => {
  rel(L.wireB(10, 0.05), 4e-5);
  assert.equal(L.wireB(10, 0), null);
  assert.equal(L.wireB(10, -1), null);
  assert.equal(L.wireB(0, 0.1), 0);
  rel(L.loopB(2, 0.1, 50), 6.283e-4);
  assert.equal(L.loopB(2, 0, 50), null);
  rel(L.solenoidB(2, 1000, 0.5), 5.027e-3);
  assert.equal(L.solenoidB(2, 1000, 0), null);
  rel(L.toroidB(1, 500, 0.1), 1e-3);
  assert.equal(L.toroidB(1, 500, 0), null);
});

test('forces on a charge, a wire, and between parallel wires (worked examples)', () => {
  rel(L.chargeForce(1.6e-19, 2e6, 0.5, 30), 8e-14);
  assert.equal(L.chargeForce(1.6e-19, 2e6, 0.5, 0), 0);
  assert.equal(L.chargeForce(1.6e-19, 2e6, 0.5, 180), 0);
  assert.equal(L.chargeForce(0, 2e6, 0.5, 90), 0);
  rel(L.chargeForce(-1.6e-19, 2e6, 0.5, 90), 1.6e-13);
  rel(L.wireForce(0.4, 5, 0.2, 90), 0.4);
  assert.equal(L.wireForce(0.4, 5, 0.2, 0), 0);
  const pf = L.parallelForce(10, 10, 0.1);
  rel(pf.perLength, 2e-4); assert.equal(pf.attract, true);
  assert.equal(L.parallelForce(10, -10, 0.1).attract, false);
  assert.equal(L.parallelForce(10, 10, 0), null);
});

test('electron circle (worked example) and radius helper', () => {
  const m = L.motion(-1.6e-19, 9.1e-31, 3e6, 1e-3, 90);
  assert.equal(m.kind, 'circle');
  rel(m.r, 0.01706); rel(m.T, 3.574e-8); assert.equal(m.pitch, 0); assert.equal(m.sense, -1);
  rel(L.radius(1.6e-19, 9.1e-31, 3e6, 1e-3), 0.01706);
  assert.equal(L.radius(1.6e-19, 9.1e-31, 3e6, 0), null);
  assert.equal(L.radius(0, 9.1e-31, 3e6, 1), null);
});

test('motion edge cases: B = 0, q = 0, θ = 0, v = 0, bad mass', () => {
  for (const m of [L.motion(1.6e-19, 1.67e-27, 1e6, 0, 60), L.motion(0, 1.67e-27, 1e6, 1, 60)]) {
    assert.equal(m.kind, 'line'); assert.equal(m.r, null); assert.equal(m.T, null); assert.equal(m.pitch, null); assert.equal(m.F, 0);
  }
  const par = L.motion(1.6e-19, 1.67e-27, 1e6, 1, 0);
  assert.equal(par.kind, 'line'); assert.equal(par.F, 0); assert.equal(par.r, 0); assert.equal(par.pitch, null);
  assert.equal(L.motion(1.6e-19, 1.67e-27, 1e6, 1, 180).kind, 'line');
  assert.equal(L.motion(1.6e-19, 1.67e-27, 0, 1, 45).kind, 'rest');
  assert.equal(L.motion(1.6e-19, 0, 1e6, 1, 45), null);
  assert.equal(L.motion(1.6e-19, 1.67e-27, -1, 1, 45), null);
});

test('CQ 1: parallel wires 10 A and 20 A, 0.2 m apart', () => {
  rel(L.parallelForce(10, 20, 0.2).perLength, 2e-4);
  rel(L.neutralPoint(10, 20, 0.2), 0.0667);
  const x = L.neutralPoint(10, 20, 0.2);
  rel(L.wireB(10, x), L.wireB(20, 0.2 - x), 1e-9);
  assert.equal(L.neutralPoint(10, 20, 0), null);
});

test('CQ 2: proton at 90° and 60° in 0.2 T', () => {
  const a = L.motion(1.6e-19, 1.67e-27, 4e6, 0.2, 90);
  rel(a.r, 0.2088);
  const b = L.motion(1.6e-19, 1.67e-27, 4e6, 0.2, 60);
  assert.equal(b.kind, 'helix');
  rel(b.r, 0.1808); rel(b.T, 3.279e-7); rel(b.pitch, 0.6558);
  assert.ok(b.pitch > 0.5);
});

test('CQ 3: solenoid field and the matching coil current', () => {
  const Bs = L.solenoidB(1.5, 500, 0.25);
  rel(Bs, 3.77e-3);
  const I = (2 * 0.05 * Bs) / (L.MU0 * 100);
  rel(I, 3);
  rel(L.loopB(I, 0.05, 100), Bs, 1e-9);
});

test('cyclotron (worked example)', () => {
  const c = L.cyclotron(1.6e-19, 1.67e-27, 1.5, 0.5);
  rel(c.f, 2.287e7); rel(c.K, 4.311e-12); rel(c.KeV / 1e6, 26.95);
  rel(c.T * c.f, 1, 1e-12);
  assert.equal(L.cyclotron(1.6e-19, 1.67e-27, 0, 0.5), null);
  // period does not depend on speed
  const a = L.motion(1.6e-19, 1.67e-27, 1e5, 1.5, 90), b = L.motion(1.6e-19, 1.67e-27, 5e6, 1.5, 90);
  rel(a.T, b.T, 1e-12); rel(a.T, 1 / c.f, 1e-9);
});

test('galvanometer (worked example)', () => {
  const g = L.galvanometer(100, 0.2, 1e-3, 4e-4, 1e-5);
  rel(g.tau, 8e-6); rel(g.phi, 0.8); rel(g.phiDeg, 45.84); rel(g.sensitivity, 800);
  assert.equal(L.galvanometer(100, 0.2, 1e-3, 4e-4, 0), null);
});

test('earth components and dip (worked example)', () => {
  const r = L.earthFromHV(3e-5, 4e-5);
  rel(r.B, 5e-5); rel(r.dip, 53.13);
  const c = L.earthComponents(5e-5, 53.13);
  rel(c.H, 3e-5, 0.001); rel(c.V, 4e-5, 0.001);
  assert.equal(L.earthFromHV(0, 4e-5).dip, 90);
  assert.equal(L.earthFromHV(3e-5, 0).dip, 0);
  assert.equal(L.earthComponents(5e-5, 90).H, 0);
});

test('materials', () => {
  assert.equal(L.material(-1e-5).type, 'dia');
  assert.equal(L.material(2e-5).type, 'para');
  assert.equal(L.material(5000).type, 'ferro');
  assert.equal(L.material(5000).mur, 5001);
  assert.equal(L.material(NaN), null);
});

test('particle lab sweep: q −3..3 e, m 1..20 mp, v 0..10 Mm/s, B 0..2 T, θ 0..180°', () => {
  for (let q = -3; q <= 3; q++) for (const m of [1, 5, 20]) for (const v of [0, 0.5, 10]) for (let B = 0; B <= 2.0001; B += 0.25) for (let th = 0; th <= 180; th += 15) {
    const r = L.motion(q * L.E, m * L.MP, v * 1e6, B, th);
    assert.ok(r, `null for ${q},${m},${v},${B},${th}`);
    finiteOrNull(r, `q=${q} m=${m} v=${v} B=${B} θ=${th}`);
  }
});

test('B calculator sweep: I 0..20 A, d 0..20 cm, N 1..200', () => {
  for (let I = 0; I <= 20; I += 5) for (let d = 0; d <= 20; d += 0.5) for (const N of [1, 50, 200]) {
    for (const v of [L.wireB(I, d / 100), L.loopB(I, d / 100, N), L.solenoidB(I, N, d / 100)]) {
      if (d === 0) assert.equal(v, null); else assert.ok(Number.isFinite(v));
    }
  }
});
