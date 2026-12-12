// Unit tests for public/assets/js/lib/gravitation.js: every formula, the printed worked-example answers,
// and sweeps over each lab's slider ranges for NaN / Infinity.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadBrowserScript } from './load.mjs';

const L = loadBrowserScript('public/assets/js/lib/gravitation.js').Gravitation;
const near = (got, want, tol, msg = '') => assert.ok(Math.abs(got - want) <= tol, `${msg} expected ${want}, got ${got}`);
const rel = (got, want, r = 1e-3, msg = '') => assert.ok(Math.abs(got - want) <= Math.abs(want) * r, `${msg} expected ${want}, got ${got}`);
const finite = (obj, where) => { for (const [k, v] of Object.entries(obj)) if (typeof v === 'number' && k !== 'rMax') assert.ok(Number.isFinite(v), `${where}: ${k} = ${v}`); };
const R = 6.4e6, g = 9.8;

test('constants', () => {
  assert.equal(L.G, 6.67e-11); assert.equal(L.ME, 6e24); assert.equal(L.RE, 6.4e6);
  rel(L.GM, 4.002e14, 1e-12);
  near(L.OMEGA_E, 7.27e-5, 1e-7);
});

test("Newton's law and the null point", () => {
  rel(L.force(50, 50, 1), 1.6675e-7, 1e-9);                       // worked example
  rel(L.force(1, 1, 2), L.G / 4, 1e-12);                          // inverse square
  assert.equal(L.force(1, 1, 0), null); assert.equal(L.force(1, 1, -2), null);
  rel(L.nullPoint(L.ME, L.MOON.M, L.MOON.d), 3.456e8, 1e-3);      // worked example: 3.46 × 10⁸ m
  assert.equal(L.nullPoint(5, 5, 10), 5);                         // equal masses: midpoint
  assert.equal(L.nullPoint(0, 5, 10), null);
  // forces really cancel there
  const x = L.nullPoint(L.ME, L.MOON.M, L.MOON.d);
  rel(L.force(L.ME, 1, x), L.force(L.MOON.M, 1, L.MOON.d - x), 1e-9);
});

test('g from G, mass and density of the Earth', () => {
  rel(L.gSurface(L.ME, L.RE), 9.77, 1e-3);
  rel(L.gSurface(L.MOON.M, L.MOON.R), 1.63, 2e-3);                // worked example
  rel(L.massFromG(g, R), 6.02e24, 1e-3);                          // worked example
  near(L.densityFromG(g, R), 5481, 1);                            // worked example
  assert.equal(L.gSurface(L.ME, 0), null); assert.equal(L.densityFromG(g, 0), null);
  // CQ 1: 8 × mass, 2 × radius → 2 g
  rel(L.gSurface(8 * L.ME, 2 * L.RE) / L.gSurface(L.ME, L.RE), 2, 1e-12);
  // MCQ: same density, double radius → 2 g
  rel(L.densityFromG(2 * g, 2 * R), L.densityFromG(g, R), 1e-12);
});

test('variation of g with height and depth', () => {
  near(L.gHeight(g, R, R), 2.45, 1e-12);                          // h = R → g/4
  assert.equal(L.gHeight(g, R, 0), g);
  assert.equal(L.gHeight(g, R, -1), null);
  near(L.gHeight(g, R, 1.6e6), 6.272, 1e-9);                      // CQ 2
  near(L.gDepth(g, R, 1.6e6), 7.35, 1e-9);                        // CQ 2
  near(60 * L.gDepth(g, R, 1.6e6), 441, 1e-9);
  near(60 * L.gHeight(g, R, 1.6e6), 376.32, 1e-9);
  assert.equal(L.gDepth(g, R, R), 0);                             // centre
  assert.equal(L.gDepth(g, R, 0), g);
  assert.equal(L.gDepth(g, R, R + 1), null); assert.equal(L.gDepth(g, R, -1), null);
  near(L.heightForFraction(R, 0.5), 2650967, 1);                  // worked example: 2651 km
  assert.equal(L.depthForFraction(R, 0.5), 3.2e6);                // 3200 km
  near(L.heightForFraction(R, 0.99), 32242, 1);                   // 32.24 km
  near(0.01 * R / 2, 32000, 1e-9);                                // approximate answer
  rel(L.gHeightApprox(g, R, 1000), L.gHeight(g, R, 1000), 1e-6);
  assert.equal(L.heightForFraction(R, 0), null); assert.equal(L.depthForFraction(R, 1.5), null);
  // small x: depth loss is half the height loss
  const x = 100;
  rel((g - L.gDepth(g, R, x)) / (g - L.gHeight(g, R, x)), 0.5, 1e-4);
});

test('gAt joins depth and height smoothly at r = R', () => {
  assert.equal(L.gAt(g, R, 0), 0);
  assert.equal(L.gAt(g, R, R), g);
  rel(L.gAt(g, R, R * (1 - 1e-9)), g, 1e-8);
  near(L.gAt(g, R, 2 * R), g / 4, 1e-12);
  assert.equal(L.gAt(g, R, -1), null); assert.equal(L.gAt(g, 0, 1), null);
});

test('latitude and rotation', () => {
  near(L.OMEGA_E ** 2 * R, 0.0338, 1e-4);
  near(g - L.gLatitude(g, R, L.OMEGA_E, 0), 0.0338, 1e-4);
  assert.equal(L.gLatitude(g, R, L.OMEGA_E, 90), g);
  assert.ok(L.gLatitude(g, R, L.OMEGA_E, 45) > L.gLatitude(g, R, L.OMEGA_E, 0));
  near(L.omegaWeightless(g, R), 1.237e-3, 1e-6);                  // worked example
  near(2 * Math.PI / L.omegaWeightless(g, R), 5078, 1);
  assert.equal(L.gLatitude(g, R, L.omegaWeightless(g, R), 0), 0);
});

test('field and potential', () => {
  rel(L.field(L.ME, L.RE, L.RE), 9.77, 1e-3);
  rel(L.field(L.ME, L.RE, 2 * L.RE), 2.4426, 1e-4);
  assert.equal(L.field(L.ME, L.RE, 0), 0);
  rel(L.field(L.ME, L.RE, L.RE / 2), L.field(L.ME, L.RE, L.RE) / 2, 1e-12);
  rel(L.potential(L.ME, L.RE, L.RE), -6.253e7, 1e-3);             // worked example
  rel(L.potential(L.ME, L.RE, 0), 1.5 * L.potential(L.ME, L.RE, L.RE), 1e-12);
  rel(L.potential(L.ME, L.RE, L.RE * (1 - 1e-9)), L.potential(L.ME, L.RE, L.RE), 1e-8);   // continuous
  rel(L.potentialEnergy(L.ME, 1000, 7e6), -5.717e10, 1e-3);
  assert.equal(L.potentialEnergy(1, 1, 0), null);
  rel(L.liftWork(L.ME, L.RE, 100, L.RE), 3.127e9, 1e-3);          // worked example
  assert.equal(L.liftWork(L.ME, L.RE, 100, 0), 0);
  assert.equal(L.liftWork(L.ME, L.RE, 100, -1), null);
  // E = −dV/dr: radial component −GM/r² (towards the centre), magnitude = field
  const r = 1e7, dr = 1;
  rel((L.potential(L.ME, L.RE, r + dr) - L.potential(L.ME, L.RE, r - dr)) / (2 * dr), L.field(L.ME, L.RE, r), 1e-6);
  // the plotted normalised curves (page) agree with the library
  for (let t = 0.05; t <= 5; t += 0.05) {
    rel(t < 1 ? t : 1 / (t * t), L.field(L.ME, L.RE, t * L.RE) / L.field(L.ME, L.RE, L.RE), 1e-9);
    rel(t < 1 ? -(3 - t * t) / 2 : -1 / t, L.potential(L.ME, L.RE, t * L.RE) / (L.GM / L.RE), 1e-9);
  }
});

test('escape speed and vertical launch', () => {
  assert.equal(L.escapeFromG(g, R), 11200);                        // 11.2 km/s
  near(L.escapeSpeed(L.MOON.M, L.MOON.R), 2382, 1);                // worked example
  rel(L.escapeSpeed(L.ME, L.RE) / L.orbitalSpeed(L.ME, L.RE), Math.SQRT2, 1e-12);
  rel(L.escapeSpeed(4 * L.ME, L.RE) / L.escapeSpeed(L.ME, L.RE), 2, 1e-12);   // MCQ
  rel(11.2 * Math.sqrt(8 / 2), 22.4, 1e-12);                       // CQ 1
  near(L.riseHeight(g, R, 8000), 6.667e6, 1e3);                    // worked example and CQ 4
  near(8000 ** 2 / (2 * g), 3.265e6, 1e3);                         // the wrong constant-g answer
  assert.equal(L.riseHeight(g, R, 12000), null);                   // CQ 4: escapes
  assert.equal(L.riseHeight(g, R, 11200), null);                   // exactly v_e
  assert.equal(L.riseHeight(g, R, 0), 0);
  assert.equal(L.riseHeight(g, R, -1), null);
  rel(L.riseHeight(g, R, 10), 100 / (2 * g), 1e-5);                // small v → v²/2g
  assert.equal(L.escapeSpeed(L.ME, 0), null);
});

test('satellites', () => {
  const s = L.satellite(L.ME, 7e6, 1000);                          // worked example (h = 600 km)
  near(s.v, 7561, 1); near(s.T, 5817, 1); near(s.T / 60, 96.9, 0.1);
  rel(s.E, -2.86e10, 1e-3); rel(s.KE, -s.E, 1e-12); rel(s.PE, 2 * s.E, 1e-12);
  rel(s.a, L.gHeight(L.gSurface(L.ME, L.RE), L.RE, 6e5), 1e-9);
  const c = L.satellite(L.ME, 1e7);                                // CQ 3
  near(c.v, 6326, 1); near(c.T, 9932, 1); near(c.T / 3600, 2.76, 0.01);
  const low = L.satellite(L.ME, L.RE);
  near(low.v, 7908, 1); near(low.T / 60, 84.75, 0.05);             // ≈ 7.9 km/s, ≈ 85 min
  assert.equal(L.satellite(L.ME, 0), null);
  rel(L.orbitalPeriod(L.ME, 7e6), s.T, 1e-12);
  rel(L.orbitalSpeed(L.ME, 7e6), s.v, 1e-12);
  assert.equal(L.orbitalPeriod(L.ME, 0), null);
  // geostationary
  const rg = L.radiusForPeriod(L.ME, L.DAY);
  rel(rg, 4.23e7, 1e-3);
  near((rg - L.RE) / 1000, 35900, 50);
  near(2 * Math.PI * rg / L.DAY, 3076, 1);
  rel(L.orbitalPeriod(L.ME, rg), L.DAY, 1e-12);
  assert.equal(Math.round((rg - L.RE) / 1e5) * 100, 35900);       // the lab's button value (km)
  assert.equal(L.radiusForPeriod(L.ME, 0), null);
  // 400 km: g ≈ 8.7 (≈ 89 %)
  near(L.gHeight(g, R, 4e5), 8.68, 0.01);
});

test("Kepler's laws", () => {
  near(L.keplerPeriod(1, 1, 1.52), 1.874, 1e-3);                  // worked example
  assert.equal(L.keplerPeriod(1, 1, 4), 8);                        // MCQ and 4r → 8T
  assert.equal(L.keplerPeriod(1, 0, 4), null);
  assert.equal(L.apsisSpeed(50, 0.6, 5), 6);                       // worked example
  assert.equal(L.apsisSpeed(50, 0.6, 0), null);
  assert.equal(L.perihelionRatio(0.5), 3); assert.equal(L.perihelionRatio(0), 1); assert.equal(L.perihelionRatio(1), null);
  assert.equal(L.visViva(1, 1, 1), 1);
  rel(L.visViva(1, 0.5, 1) / L.visViva(1, 1.5, 1), 3, 1e-12);     // e = 0.5 apsides
  assert.equal(L.visViva(1, 3, 1), null);                          // beyond aphelion of a bound orbit
  assert.equal(L.visViva(1, 0, 1), null);
  // equal areas: the sector swept in each eighth of a period is the same
  const e = 0.6, a = 1, b = Math.sqrt(1 - e * e);
  const sector = (f1, f2, n = 4000) => {
    let A = 0, prev = L.keplerAt(a, e, f1);
    for (let i = 1; i <= n; i++) { const q = L.keplerAt(a, e, f1 + (f2 - f1) * i / n); A += (prev.x * q.y - q.x * prev.y) / 2; prev = q; }
    return A;
  };
  for (let k = 0; k < 8; k++) rel(sector(k / 8, (k + 1) / 8), Math.PI * a * b / 8, 1e-4, `sector ${k}`);
  rel(L.sweptArea(1, e, 0, 1 / 8), Math.PI * b / 8, 1e-12);
  // keplerAt: perihelion at f = 0, aphelion at f = ½
  near(L.keplerAt(1, e, 0).r, 1 - e, 1e-12); near(L.keplerAt(1, e, 0.5).r, 1 + e, 1e-9);
  near(L.eccentricAnomaly(0, 0.5), 0, 1e-12);
  const E = L.eccentricAnomaly(1, 0.7); near(E - 0.7 * Math.sin(E), 1, 1e-10);
});

test("Newton's cannon outcomes", () => {
  const h500 = L.RE + 5e5;
  assert.equal(L.launch(h500, 0).kind, 'drop');
  assert.equal(L.launch(h500, 6500).kind, 'crash');
  const circ = L.launch(h500, 7600); assert.equal(circ.kind, 'orbit'); assert.ok(Math.abs(circ.e) < 0.01);
  assert.equal(L.launch(h500, 9000).kind, 'orbit');
  assert.equal(L.launch(h500, 11000).kind, 'escape');
  const atVe = L.launch(h500, L.escapeSpeed(L.ME, h500)); assert.equal(atVe.kind, 'escape');
  // from the surface (r = R): below v_c it hits at once, above it grazes the surface
  const s0 = L.launch(L.RE, 7000); assert.equal(s0.kind, 'crash'); assert.equal(s0.thetaHit, 0);
  assert.equal(L.launch(L.RE, 8000).kind, 'orbit');
  // the crash angle really lands on the surface
  const c = L.launch(L.RE + 1e6, 6000);
  near(L.conicR(c.p, c.e, c.thetaHit), L.RE, 1);
  assert.equal(L.launch(0, 1000), null); assert.equal(L.launch(L.RE, -1), null);
  // conic beyond the hyperbola's asymptote
  const esc = L.launch(h500, 11500);
  assert.equal(L.conicR(esc.p, esc.e, Math.PI), null);
});

test('lab sweeps stay finite', () => {
  // hero: v 0..12 km/s step 0.1, h 0..3000 km step 50
  for (let hi = 0; hi <= 60; hi++) for (let vi = 0; vi <= 120; vi++) {
    const r0 = L.RE + hi * 50e3, v = vi * 100, res = L.launch(r0, v);
    assert.ok(res && ['drop', 'crash', 'orbit', 'escape'].includes(res.kind));
    finite({ vc: res.vc, ve: res.ve, E: res.E, rMin: res.rMin }, `launch h=${hi * 50} v=${v}`);
    if (res.kind !== 'escape') assert.ok(Number.isFinite(res.rMax));
    if (res.kind === 'orbit') assert.ok(Number.isFinite(res.T) && res.rMin >= L.RE - 1e-6);
    if (res.kind === 'crash') assert.ok(Number.isFinite(res.thetaHit) && res.thetaHit >= 0 && res.thetaHit <= Math.PI + 1e-9);
    if (res.kind === 'escape') assert.ok(Number.isFinite(Math.acos(-1 / res.e)));
    if (v > 0) for (let i = 0; i <= 24; i++) { const r = L.conicR(res.p, res.e, i * Math.PI / 12); assert.ok(r === null || (Number.isFinite(r) && r > 0)); }
  }
  // Kepler: e 0..0.8 step 0.05
  for (let ei = 0; ei <= 16; ei++) {
    const e = ei * 0.05;
    assert.ok(Number.isFinite(L.perihelionRatio(e)));
    for (let f = 0; f <= 1; f += 1 / 64) { const q = L.keplerAt(1, e, f); finite(q, `kepler e=${e}`); assert.ok(Number.isFinite(L.visViva(1, q.r, 1))); }
  }
  // g lab: r/R 0..5 step 0.05, latitude 0..90
  for (let i = 0; i <= 100; i++) {
    const x = i * 0.05, v = L.gAt(g, R, x * R);
    assert.ok(Number.isFinite(v) && v >= 0 && v <= g + 1e-12, `gAt ${x}`);
    assert.ok(Number.isFinite(L.gHeightApprox(g, R, Math.max(0, x - 1) * R)));
  }
  for (let lat = 0; lat <= 90; lat++) assert.ok(Number.isFinite(L.gLatitude(g, R, L.OMEGA_E, lat)));
  // satellite lab: h 0..40000 km step 100, m 100..5000 kg
  for (let h = 0; h <= 40000; h += 100) for (const m of [100, 1000, 5000]) {
    const s = L.satellite(L.ME, L.RE + h * 1e3, m);
    finite(s, `satellite h=${h}`);
    for (const k of ['v', 'T', 'KE', 'PE', 'E', 'a']) assert.ok(L.sci(s[k]) !== null);
  }
});

test('sci display helper', () => {
  assert.deepEqual(L.sci(9.996e3), { m: 1, e: 4 });
  assert.deepEqual(L.sci(-2.8586e10), { m: -2.86, e: 10 });
  assert.deepEqual(L.sci(0), { m: 0, e: 0 });
  assert.deepEqual(L.sci(6.67e-11), { m: 6.67, e: -11 });
  assert.equal(L.sci(Infinity), null); assert.equal(L.sci(NaN), null);
});
