// Unit tests for public/assets/js/lib/physical-optics.js: every formula, the printed worked-example answers,
// and sweeps over each lab's slider ranges for NaN / Infinity.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadBrowserScript } from './load.mjs';

const L = loadBrowserScript('public/assets/js/lib/physical-optics.js').PhysicalOptics;
const PI = Math.PI, NM = 1e-9, MM = 1e-3, UM = 1e-6;
const near = (got, want, tol = 0.01, msg = '') => assert.ok(typeof got === 'number' && Math.abs(got - want) <= tol, `${msg} expected ${want}, got ${got}`);
const finite = (v, where) => assert.ok(Number.isFinite(v), `${where} = ${v}`);
const range = (a, b, s) => { const out = []; for (let x = a; x <= b + 1e-9; x += s) out.push(+x.toFixed(6)); return out; };

test('electromagnetic wave', () => {
  near(L.wavelength(100e6), 3, 1e-12);                     // worked example
  near(L.frequency(600 * NM) / 1e14, 5, 1e-9);
  near(L.magneticAmplitude(300), 1e-6, 1e-15);             // worked example
  near(L.waveIntensity(300), 119.4, 0.05);
  near(L.speedIn(1.33) / 1e8, 2.26, 0.005);                // worked example
  near(L.wavelengthIn(600 * NM, 1.33) / NM, 451, 0.5);
  near(L.speedIn(1.33) / L.wavelengthIn(600 * NM, 1.33), L.frequency(600 * NM), 1); // f unchanged
  assert.equal(L.waveIntensity(0), 0);
  for (const bad of [0, -1, NaN]) { assert.equal(L.wavelength(bad), null); assert.equal(L.frequency(bad), null); assert.equal(L.speedIn(bad), null); }
  assert.equal(L.wavelengthIn(500 * NM, 0), null);
});

test('refraction from Huygens construction', () => {
  near(L.refractAngle(45, 1, 1.33), 32.1, 0.05);           // worked example
  assert.equal(L.refractAngle(0, 1, 1.5), 0);
  near(L.refractAngle(90, 1.5, 1.5), 90, 1e-9);
  assert.equal(L.refractAngle(45, 1.5, 1), null);          // total internal reflection
  near(L.refractAngle(Math.asin(1 / 1.5) / L.DEG, 1.5, 1), 90, 1e-4); // critical angle
  near(Math.asin(1 / 1.5) / L.DEG, 41.8, 0.05);            // printed in the lab
  assert.equal(L.refractAngle(-1, 1, 1.5), null);
  assert.equal(L.refractAngle(95, 1, 1.5), null);
  assert.equal(L.refractAngle(30, 1, 0), null);
});

test('superposition: phase, intensity, contrast', () => {
  near(L.phaseFromPath(1.5 * UM, 600 * NM), 5 * PI, 1e-9); // worked example
  near(L.phaseFromPath(1, 4), PI / 2, 1e-12);              // MCQ
  assert.equal(L.phaseFromPath(1, 0), null);
  assert.equal(L.fringeKind(1.5 * UM, 600 * NM), 'dark');
  assert.equal(L.fringeKind(0, 600 * NM), 'bright');
  assert.equal(L.fringeKind(-1200 * NM, 600 * NM), 'bright');
  assert.equal(L.fringeKind(-300 * NM, 600 * NM), 'dark');
  assert.equal(L.fringeKind(150 * NM, 600 * NM), 'between');
  assert.equal(L.fringeKind(1, 0), null);
  near(L.twoWave(1, 1, 0), 4, 1e-12);                      // MCQ
  near(L.twoWave(1, 1, PI), 0, 1e-12);
  near(L.twoWave(1, 1, 1.1), 4 * Math.cos(0.55) ** 2, 1e-12);
  assert.equal(L.twoWave(-1, 1, 0), null);
  near(L.contrastRatio(4, 1), 9, 1e-9);                    // worked example
  near(L.contrastRatio(9, 1), 4, 1e-9);                    // MCQ, amplitudes 3 : 1
  assert.equal(L.contrastRatio(1, 1), null);
  assert.equal(L.contrastRatio(0, 0), null);
  // energy is conserved: the average over a full cycle is I1 + I2
  let s = 0; for (let i = 0; i < 360; i++) s += L.twoWave(1, 1, i * PI / 180);
  near(s / 360, 2, 1e-9);
});

test("Young's double slit", () => {
  const lam = 600 * NM, D = 1, d = 0.4 * MM;               // worked example
  near(L.fringeWidth(lam, D, d) / MM, 1.5, 1e-9);
  near(L.brightPos(3, lam, D, d) / MM, 4.5, 1e-9);
  near(L.darkPos(2, lam, D, d) / MM, 2.25, 1e-9);
  assert.equal(L.darkPos(0, lam, D, d), null);
  near(L.wavelengthFromFringe(17.6 / 4 * MM, 1.5, 0.2 * MM) / NM, 587, 0.5);      // worked example
  near(L.fringeWidth(L.wavelengthIn(lam, 1.33), D, d) / MM, 1.13, 0.005);         // worked example, in water
  assert.deepEqual({ ...L.coincidence(600, 450) }, { n1: 3, n2: 4 });              // worked example
  near(L.brightPos(3, 600 * NM, 1, 0.5 * MM) / MM, 3.6, 1e-9);
  near(L.brightPos(4, 450 * NM, 1, 0.5 * MM) / MM, 3.6, 1e-9);
  near(L.fringeWidth(500 * NM, 1, 0.5 * MM) / MM, 1, 1e-9);                       // MCQ
  near(L.fringeWidth(lam, 2, d / 2) / L.fringeWidth(lam, 1, d), 4, 1e-9);         // MCQ
  assert.equal(L.coincidence(0, 450), null);
  assert.equal(L.fringeWidth(lam, D, 0), null);
  assert.equal(L.fringeWidth(lam, 0, d), null);
  assert.equal(L.pathDiff(1, 0, d), null);
  assert.equal(L.wavelengthFromFringe(1, 0, 1), null);
  near(L.youngIntensity(0, lam, D, d), 1, 1e-12);
  near(L.youngIntensity(L.darkPos(1, lam, D, d), lam, D, d), 0, 1e-12);
  near(L.youngIntensity(-L.brightPos(2, lam, D, d), lam, D, d), 1, 1e-12);
  assert.equal(L.youngIntensity(0, 0, D, d), null);
  // Δ = dy/D agrees with the exact path difference everywhere on the lab's screen
  for (const D2 of [0.5, 2.5]) for (const d2 of [0.1, 0.6]) for (const y of [-10, -3, 0, 5, 10]) near(L.pathDiff(y * MM, D2, d2 * MM) / NM, L.pathDiffExact(y * MM, D2, d2 * MM) / NM, 5);
});

test('thin sheet over one slit', () => {
  near(L.sheetPath(1.5, 6 * UM) / UM, 3, 1e-9);            // worked example
  near(L.sheetFringes(1.5, 6 * UM, 600 * NM), 5, 1e-9);
  near(L.sheetShift(1.5, 6 * UM, 1, 0.4 * MM) / MM, 7.5, 1e-9);
  assert.equal(L.sheetPath(1, 5), 0);
  assert.equal(L.sheetPath(0.9, 5), null);
  assert.equal(L.sheetThickness(5, 580 * NM, 1), null);
  assert.equal(L.sheetFringes(1.5, 1, 0), null);
  assert.equal(L.sheetShift(1.5, 1, 1, 0), null);
});

test('single slit', () => {
  const lam = 500 * NM, a = 0.1 * MM;                      // worked example
  near(L.slitMinimum(1, lam, a), 0.286, 0.0005);
  near(L.centralWidth(lam, 2, a) / MM, 20, 1e-9);
  assert.equal(L.slitMinimum(1, 2, 1), null);              // slit narrower than the wavelength
  near(L.slitMinimum(1, 1, 1), 90, 1e-9);
  assert.equal(L.slitMinimum(0, lam, a), null);
  assert.equal(L.slitMinimum(1, lam, 0), null);
  assert.equal(L.centralWidth(lam, 2, 0), null);
  assert.equal(L.slitIntensity(0, lam, 2, a), 1);
  for (const n of [1, 2, 3, -1]) near(L.slitIntensity(n * 10 * MM, lam, 2, a), 0, 1e-12);
  // first side maximum is 4.7% of the centre
  near(Math.max(...range(10, 20, 0.01).map(y => L.slitIntensity(y * MM, lam, 2, a))), 0.047, 0.0005);
  assert.equal(L.slitIntensity(0, lam, 2, 0), null);
});

test('diffraction grating', () => {
  const d = L.gratingSpacing(5000 * 100);                  // worked example, 5000 lines per cm
  near(d / UM, 2, 1e-9);
  near(L.gratingAngle(1, 589 * NM, d), 17.13, 0.005);
  near(L.gratingAngle(2, 589 * NM, d), 36.09, 0.005);
  near(d / (589 * NM), 3.40, 0.005);
  assert.equal(L.maxOrder(589 * NM, d), 3);
  assert.equal(L.gratingAngle(4, 589 * NM, d), null);
  assert.equal(L.gratingAngle(0, 589 * NM, d), 0);
  near(L.gratingAngle(-1, 589 * NM, d), -17.13, 0.005);
  near(L.gratingWavelength(2, 30, L.gratingSpacing(4000 * 100)) / NM, 625, 1e-6); // worked example
  assert.equal(L.maxOrder(600 * NM, 2 * UM), 3);           // MCQ
  near(L.gratingSpacing(500 * 1000) / UM, 2, 1e-9);        // MCQ
  assert.equal(L.maxOrder(500 * NM, L.gratingSpacing(1e6)), 2); // exactly 90°, no float slip
  near(L.gratingAngle(2, 500 * NM, L.gratingSpacing(1e6)), 90, 1e-4);
  assert.equal(L.gratingSpacing(0), null);
  assert.equal(L.maxOrder(0, d), null);
  assert.equal(L.gratingAngle(1, 500 * NM, 0), null);
  assert.equal(L.gratingWavelength(0, 30, d), null);
});

test('polarization', () => {
  near(L.polaroids(40, [0, 60]).at(-1), 5, 1e-9);          // worked example
  const p = L.polaroids(40, [0, 30, 90]);                  // worked example
  near(p[0], 20, 1e-12); near(p[1], 15, 1e-9); near(p[2], 3.75, 1e-9);
  assert.equal(L.polaroids(40, [0, 90]).at(-1), 0);
  assert.equal(L.polaroids(0, [0, 45]).at(-1), 0);
  assert.equal(L.polaroids(-1, [0]), null);
  assert.equal(L.polaroids(1, [NaN]), null);
  near(L.malus(1, 60), 0.25, 1e-12);                       // MCQ
  near(L.malus(3, 180), 3, 1e-12);
  assert.equal(L.malus(-1, 0), null);
  near(L.brewster(1.5), 56.31, 0.005);                     // worked example
  near(L.refractAngle(L.brewster(1.5), 1, 1.5), 33.69, 0.005);
  near(L.brewster(1.5) + L.refractAngle(L.brewster(1.5), 1, 1.5), 90, 1e-9);
  near(Math.tan(60 * L.DEG), 1.73, 0.005);                 // MCQ
  assert.equal(L.brewster(0), null);
});

test('creative questions', () => {
  // CQ 1
  const b = L.fringeWidth(590 * NM, 1.2, 0.3 * MM);
  near(b / MM, 2.36, 1e-9); near(b / 1.33 / MM, 1.77, 0.005);
  near(L.fringeWidth(L.wavelengthIn(590 * NM, 1.33), 1.596, 0.3 * MM), b, 1e-12);
  // CQ 2
  const d = L.gratingSpacing(6000 * 100);
  near(d / UM, 1.667, 0.0005); near(L.gratingAngle(1, 500 * NM, d), 17.46, 0.005);
  near(L.gratingAngle(2, 700 * NM, d), 57.14, 0.005); near(3 * 700 * NM / d, 1.26, 1e-9);
  assert.equal(L.gratingAngle(3, 700 * NM, d), null); near(d / 3 / NM, 555.6, 0.05);
  // CQ 3
  near(L.polaroids(80, [0, 30]).at(-1), 30, 1e-9);
  for (const t of range(0, 90, 5)) near(L.polaroids(80, [0, t, 90]).at(-1), 10 * Math.sin(2 * t * L.DEG) ** 2, 1e-9);
  near(L.polaroids(80, [0, 45, 90]).at(-1), 10, 1e-9);
  // CQ 4
  near(L.sheetThickness(5, 580 * NM, 1.58) / UM, 5, 1e-9);
  near(L.fringeWidth(580 * NM, 1, 0.5 * MM) / MM, 1.16, 1e-9);
  near(L.sheetShift(1.58, 5 * UM, 1, 0.5 * MM) / MM, 5.8, 1e-9);
});

test('colours stay in 0..255', () => {
  for (const nm of [0, 379, ...range(380, 780, 5), 900]) L.rgb(nm).forEach(v => assert.ok(Number.isInteger(v) && v >= 0 && v <= 255, `rgb(${nm})`));
  assert.deepEqual([...L.whiteMix(() => 1)], [255, 255, 255]);
  assert.deepEqual([...L.whiteMix(() => 0)], [0, 0, 0]);
});

test('double-slit lab sweep', () => {
  for (const nm of range(400, 700, 50)) for (const n of [1, 1.33]) for (const d of range(0.1, 0.6, 0.05)) for (const D of range(0.5, 2.5, 0.5)) {
    const lam = L.wavelengthIn(nm * NM, n), b = L.fringeWidth(lam, D, d * MM);
    finite(b, 'β');
    assert.ok(b / MM / 2 <= 10, 'the first dark fringe is always on the ±10 mm screen');
    for (const y of [-10, -0.01, 0, 3.33, 10]) {
      const dl = L.pathDiff(y * MM, D, d * MM);
      finite(dl, 'Δ'); finite(L.phaseFromPath(dl, lam), 'φ');
      const I = L.youngIntensity(y * MM, lam, D, d * MM);
      assert.ok(I >= 0 && I <= 1, `I = ${I}`);
      assert.ok(L.fringeKind(dl, lam));
    }
  }
});

test('Huygens lab sweep', () => {
  for (const i of range(0, 80, 1)) for (const [n1, n2] of [[1, 1.33], [1, 1.5], [1.5, 1]]) {
    const r = L.refractAngle(i, n1, n2);
    if (r === null) assert.ok(n1 > n2 && i > 41.8, `unexpected null at ${i}°`);
    else finite(r, 'r');
  }
});

test('single-slit lab sweep', () => {
  for (const a of range(0.05, 0.5, 0.01)) for (const nm of range(400, 700, 50)) for (const D of [0.5, 1.3, 2.5]) {
    finite(L.slitMinimum(1, nm * NM, a * MM), 'θ1'); finite(L.centralWidth(nm * NM, D, a * MM), 'width');
    for (const y of range(-40, 40, 8)) { const I = L.slitIntensity(y * MM, nm * NM, D, a * MM); assert.ok(I >= 0 && I <= 1, `I = ${I}`); }
  }
});

test('grating lab sweep', () => {
  for (const N of range(100, 1200, 50)) for (const nm of range(400, 700, 1)) {
    const d = L.gratingSpacing(N * 1000), top = L.maxOrder(nm * NM, d);
    assert.ok(Number.isInteger(top) && top >= 1, `max order ${top}`);
    for (let n = 0; n <= top; n++) finite(L.gratingAngle(n, nm * NM, d), `θ${n} N=${N} λ=${nm}`);
    assert.equal(L.gratingAngle(top + 1, nm * NM, d), null);
  }
});

test('polaroid lab sweep', () => {
  for (const I0 of [0, 5, 40, 100]) for (const A of range(0, 180, 5)) {
    for (const I of L.polaroids(I0, [0, A])) assert.ok(I >= 0 && I <= I0 / 2 + 1e-9);
    for (const B of range(0, 180, 5)) for (const I of L.polaroids(I0, [0, B, A])) assert.ok(I >= 0 && I <= I0 / 2 + 1e-9);
  }
});
