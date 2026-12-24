// Unit tests for public/assets/js/lib/astronomy.js: every formula, the printed worked-example answers,
// and sweeps over each lab's slider ranges for NaN / Infinity.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadBrowserScript } from './load.mjs';

const L = loadBrowserScript('public/assets/js/lib/astronomy.js').Astronomy;
const Gr = loadBrowserScript('public/assets/js/lib/gravitation.js').Gravitation;
const near = (got, want, tol = 0.01, msg = '') => assert.ok(typeof got === 'number' && Math.abs(got - want) <= tol, `${msg} expected ${want}, got ${got}`);
const finite = (v, where) => assert.ok(Number.isFinite(v), `${where} = ${v}`);
const range = (a, b, s) => { const out = []; for (let x = a; x <= b + 1e-9; x += s) out.push(+x.toFixed(6)); return out; };

test('celestial sphere: altitudes and visibility', () => {
  near(L.maxAltitude(23.8, 90), 23.8, 1e-9);        // altitude of the pole = latitude
  near(L.minAltitude(23.8, 90), 23.8, 1e-9);
  near(L.maxAltitude(23.8, 23.4), 89.6, 1e-9);      // worked example: Dhaka, 21 June
  near(L.maxAltitude(23.8, -23.4), 42.8, 1e-9);     // worked example: 22 December
  near(L.hoursUp(23.8, 23.4), 13.47, 0.005);
  near(L.hoursUp(23.8, -23.4), 10.53, 0.005);
  near(L.hoursUp(23.8, 0), 12, 1e-9);
  near(L.maxAltitude(23.8, 46), 67.8, 1e-9);        // CQ 1
  near(L.minAltitude(23.8, 46), -20.2, 1e-9);
  near(L.hoursUp(23.8, 46), 15.62, 0.01);
  near(L.minAltitude(51.5, 46), 7.5, 1e-9);
  assert.equal(L.visibility(51.5, 46), 'always');
  assert.equal(L.visibility(23.8, 46), 'rises');
  assert.equal(L.visibility(23.8, -70), 'never');
  assert.equal(L.visibility(90, 0), 'horizon');
  assert.equal(L.visibility(0, 90), 'horizon');
  assert.equal(L.visibility(90, -10), 'never');
  assert.equal(L.visibility(-90, -10), 'always');
  assert.equal(L.visibility(0, 60), 'rises');
  near(L.maxAltitude(40, 0), 50, 1e-9);             // MCQ
  near(L.siderealDay() * 60, 23 * 60 + 56, 0.1);    // 23 h 56 min
  for (const bad of [91, NaN]) { assert.equal(L.maxAltitude(bad, 0), null); assert.equal(L.hoursUp(0, bad), null); assert.equal(L.visibility(bad, 0), null); assert.equal(L.skyPosition(bad, 0, 0), null); }
});

test('sky lab sweep', () => {
  for (const lat of range(-90, 90, 5).concat(23.8)) for (const dec of range(-90, 90, 5).concat(23.4, -23.4, 89.3)) {
    const h = L.hoursUp(lat, dec); assert.ok(h >= 0 && h <= 24, `hours ${h} at ${lat}, ${dec}`);
    near(L.skyPosition(lat, dec, 0).alt, L.maxAltitude(lat, dec), 1e-5);
    near(L.skyPosition(lat, dec, 180).alt, L.minAltitude(lat, dec), 1e-5);
    for (const H of range(-180, 180, 30)) {
      const p = L.skyPosition(lat, dec, H);
      near(Math.hypot(p.east, p.north, p.up), 1, 1e-12); finite(p.alt, 'alt');
    }
    if (L.visibility(lat, dec) === 'rises') near(L.skyPosition(lat, dec, h * 7.5).alt, 0, 1e-5, 'sets at half the time up');
  }
  assert.ok(L.skyPosition(23.8, 0, 90).east < 0);   // positive hour angle is in the west
});

test('distances', () => {
  near(L.lightTime(L.AU), 498.7, 0.05); near(L.lightTime(L.AU) / 60, 8.3, 0.05);
  near(L.parallaxDistance(0.768), 1.302, 0.0005);   // Proxima Centauri
  near(L.parallaxDistance(0.768) * L.LY_PER_PC, 4.24, 0.01);
  near(L.PC / L.LY, L.LY_PER_PC, 0.005);
  near(L.AU / (Math.PI / 180 / 3600), L.PC, 0.001e16); // definition of the parsec
  near(L.C * 365.25 * 86400 / 1e15, 9.47, 0.01);
  near(L.parallaxDistance(0.1), 10, 1e-9);          // MCQ
  for (const bad of [0, -1, NaN]) { assert.equal(L.parallaxDistance(bad), null); assert.equal(L.parallaxAngle(bad), null); }
  for (const d of range(1, 20, 0.1)) near(L.parallaxDistance(L.parallaxAngle(d)), d, 1e-9);
});

test('orbits', () => {
  near(L.period(1), 1, 1e-12);
  near(L.period(5.2), 11.86, 0.005);                // Jupiter
  near(L.period(4), 8, 1e-12);                      // CQ 2 and MCQ
  near(L.axisFromPeriod(8), 4, 1e-9);
  near(L.period(17.8), 75.1, 0.05);                 // Halley
  near(L.perihelion(17.8, 0.967), 0.587, 0.0005);
  near(L.aphelion(17.8, 0.967), 35.0, 0.05);
  near(L.centralMass(1000, 16) / 1e6, 3.9, 0.01);   // S2 around the galactic centre
  near(L.centralMassSI(L.AU, L.YEAR) / 1e30, 1.99, 0.005);
  near(L.perihelion(4, 0.75), 1, 1e-12); near(L.aphelion(4, 0.75), 7, 1e-12); // CQ 2
  near(L.orbitSpeed(1, 4), 39.42, 0.005); near(L.orbitSpeed(7, 4), 5.63, 0.005);
  near(L.orbitSpeed(1, 4) / L.orbitSpeed(7, 4), 7, 1e-9);
  near(L.orbitSpeed(1, 1), 29.8, 1e-9);
  near(2 * Math.PI * L.AU / L.YEAR / 1000, L.VEARTH, 0.05);
  assert.equal(L.orbitSpeed(9, 4), null);
  assert.equal(L.period(0), null); assert.equal(L.period(1, 0), null); assert.equal(L.perihelion(1, 1), null); assert.equal(L.aphelion(1, -0.1), null);
});

test('orbit lab sweep', () => {
  for (const a of [0.3, 1, 5.2, 17.8, 30]) for (const e of [0, 0.017, 0.5, 0.9, 0.967, 0.97]) for (const M of [0.5, 1, 5]) {
    finite(L.period(a, M), 'T');
    for (const f of range(0, 1, 0.05)) {
      const k = Gr.keplerAt(a, e, f);
      assert.ok(k.r >= a * (1 - e) - 1e-6 && k.r <= a * (1 + e) + 1e-6, `r = ${k.r}`);
      finite(L.orbitSpeed(k.r, a, M), 'v');
    }
    near(L.orbitSpeed(a * (1 - e), a, M) * (1 - e), L.orbitSpeed(a * (1 + e), a, M) * (1 + e), 1e-6, 'angular momentum');
  }
});

test('starlight', () => {
  near(L.peakWavelength(5800) * 1e9, 500, 0.5);
  near(L.peakWavelength(3600) * 1e9, 805, 0.5);     // Betelgeuse
  near(L.temperatureFromPeak(290e-9), 9993, 1);     // MCQ, about 10000 K
  near(L.peakWavelength(2.7) * 1e3, 1.07, 0.005);   // CMB
  near(L.luminosity(760, 3600), 85700, 60);
  near(L.luminosity(1, 5800), 1, 1e-12);
  near(L.luminosity(2, 11600), 64, 1e-9);           // MCQ: R x2, T x2
  near(L.radiusFrom(400, 4000), 42.05, 0.005);      // CQ 3
  near(L.radiusFrom(0.001, 10000), 0.01064, 0.000005);
  near(L.radiusFrom(0.001, 10000) * L.RSUN / 1000, 7404, 1);
  near(L.peakWavelength(4000) * 1e9, 724.5, 0.05); near(L.peakWavelength(10000) * 1e9, 289.8, 0.05);
  near(4 * Math.PI * L.RSUN ** 2 * L.SIGMA * L.TSUN ** 4 / L.LSUN, 1, 0.03); // constants agree with each other
  near(L.flux(L.LSUN, L.AU), 1362, 0.5);
  near(L.flux(1, 1) / L.flux(1, 3), 9, 1e-9);       // MCQ
  near(L.brightnessRatio(5), 100, 1e-9); near(L.brightnessRatio(1), 2.512, 0.0005);
  near(L.absoluteMagnitude(-1.46, 2.64), 1.43, 0.005); // Sirius
  near(L.absoluteMagnitude(3, 10), 3, 1e-12);
  near(L.massLossRate(L.LSUN) / 1e9, 4.26, 0.005);
  for (const bad of [0, -5, NaN]) { assert.equal(L.peakWavelength(bad), null); assert.equal(L.luminosity(1, bad), null); assert.equal(L.radiusFrom(bad, 5800), null); assert.equal(L.flux(1, bad), null); assert.equal(L.absoluteMagnitude(1, bad), null); assert.equal(L.starColor(bad), null); }
});

test('HR diagram regions for the preset stars', () => {
  const stars = [[1, 5800, 'main', 'G'], [1.7, 9900, 'main', 'A'], [0.154, 3000, 'main', 'M'], [45, 3900, 'giant', 'K'], [760, 3600, 'supergiant', 'M'], [79, 12100, 'supergiant', 'B'], [0.0084, 25000, 'dwarf', 'B']];
  for (const [R, T, reg, cls] of stars) { assert.equal(L.region(R, T), reg, `R=${R} T=${T}`); assert.equal(L.spectralClass(T), cls); }
  assert.equal(L.region(1000, 40000), 'none');
  assert.equal(L.region(0.1, 10000), 'sparse');
  assert.equal(L.region(42.05, 4000), 'giant'); assert.equal(L.region(0.01064, 10000), 'dwarf'); // CQ 3
  assert.equal(L.mainSequence(1000), null); near(L.mainSequence(5800), 1, 1e-9); near(L.mainSequence(2500), 0.0005, 1e-12);
});

test('HR lab sweep', () => {
  for (const lt of range(3.4, 4.6, 0.02)) for (const lr of range(-2.3, 3.1, 0.1)) {
    const T = 10 ** lt, R = 10 ** lr;
    finite(L.luminosity(R, T), 'L'); finite(L.mainSequence(T), 'ms');
    assert.ok(['main', 'giant', 'supergiant', 'dwarf', 'sparse', 'none'].includes(L.region(R, T)));
    for (const c of L.starColor(T)) assert.ok(Number.isInteger(c) && c >= 0 && c <= 255);
  }
  assert.ok(L.starColor(3000)[2] < L.starColor(3000)[0] && L.starColor(20000)[2] > L.starColor(20000)[0]); // cool red, hot blue
});

test('star lives and black holes', () => {
  near(L.lifetime(1) / 1e10, 1, 1e-12); near(L.lifetime(10) / 1e6, 31.6, 0.05); near(L.lifetime(0.5) / 1e9, 56.6, 0.05);
  near(L.lifetime(4) / 1e10, 1 / 32, 1e-9);         // MCQ
  near(L.massLuminosity(10), 3162, 1);
  assert.deepEqual([0.05, 0.1, 1, 7.9, 8, 24.9, 25, 30].map(L.fate), ['brown', 'dwarf', 'dwarf', 'dwarf', 'neutron', 'neutron', 'hole', 'hole']);
  near(L.schwarzschild(L.MSUN) / 1000, 2.96, 0.005);
  near(L.schwarzschild(10 * L.MSUN) / 1000, 29.6, 0.05);
  near(L.schwarzschild(6e24) * 1000, 8.89, 0.005);
  near(L.schwarzschild(4.3e6 * L.MSUN) / 1e10, 1.27, 0.005); near(L.schwarzschild(4.3e6 * L.MSUN) / L.AU, 0.085, 0.0005);
  near(L.schwarzschild(6.5e9 * L.MSUN) / 1e13, 1.93, 0.005); near(L.schwarzschild(6.5e9 * L.MSUN) / L.AU, 129, 0.5);
  assert.equal(L.schwarzschild(0), null); assert.equal(L.lifetime(-1), null); assert.equal(L.fate(0), null);
  for (const lm of range(-1, 1.48, 0.02)) { finite(L.lifetime(10 ** lm), 't'); finite(L.massLuminosity(10 ** lm), 'L'); assert.ok(L.fate(10 ** lm)); }
});

test('galaxies, redshift and Hubble law', () => {
  near(L.circlePeriod(26000 * L.LY, 2.2e5) / L.YEAR / 1e8, 2.23, 0.005);
  near(L.enclosedMass(26000 * L.LY, 2.2e5) / 1e41, 1.78, 0.01);
  near(L.enclosedMass(26000 * L.LY, 2.2e5) / L.MSUN / 1e10, 8.9, 0.05);
  near(L.redshift(689.1, 656.3), 0.05, 0.0001);     // worked example
  near(L.recession(0.05), 15000, 1e-6);
  near(L.hubbleDistance(15000, 70), 214.3, 0.05); near(L.hubbleDistance(15000, 70) * 3.26, 698.6, 0.1);
  near(L.redshift(500.7, 486.1), 0.03, 0.00005);    // CQ 4, z rounded to 0.03
  near(L.hubbleDistance(L.recession(0.03), 70), 128.6, 0.05); near(L.hubbleDistance(9000, 70) * 3.26, 419, 0.5);
  near(L.hubbleTime(70) / 1e9, 13.97, 0.005); near(L.hubbleTime(100) / 1e9, 9.78, 0.005);
  near(L.observedWavelength(656.3, -0.001) - 656.3, -0.656, 0.001); // Andromeda
  near(L.hubbleSpeed(70, 100), 7000, 1e-9);         // MCQ
  assert.equal(L.redshift(1, 0), null); assert.equal(L.observedWavelength(500, -1), null); assert.equal(L.hubbleTime(0), null); assert.equal(L.hubbleDistance(-5, 70), null);
  for (const H of range(50, 100, 1)) for (const d of range(0, 400, 20)) {
    const z = L.hubbleSpeed(H, d) / 3e5; finite(z, 'z');
    for (const w of [434, 486.1, 656.3]) assert.ok(L.observedWavelength(w, z) < 760, 'line stays on the strip');
  }
});

test('expansion lab: every galaxy sees the same law', () => {
  for (const s of range(1, 2, 0.05)) for (const home of [[0, 0], [2, -1]]) for (const g of [[1, 1], [3, 0]]) {
    const d0 = Math.hypot(g[0] - home[0], g[1] - home[1]), d = Math.hypot(s * g[0] - s * home[0], s * g[1] - s * home[1]);
    near(d / d0, s, 1e-12);
  }
});
