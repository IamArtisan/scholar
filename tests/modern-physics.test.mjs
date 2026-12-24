// Unit tests for public/assets/js/lib/modern-physics.js: every formula, the printed worked-example answers,
// and sweeps over each lab's slider ranges for NaN / Infinity.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadBrowserScript } from './load.mjs';

const M = loadBrowserScript('public/assets/js/lib/modern-physics.js').ModernPhysics;
const NM = 1e-9, PM = 1e-12;
// relative comparison, so it works at any scale
const close = (got, want, rel = 0.002, msg = '') => assert.ok(typeof got === 'number' && Math.abs(got - want) <= Math.abs(want) * rel, `${msg} expected ${want}, got ${got}`);
const finite = (v, where) => assert.ok(Number.isFinite(v), `${where} = ${v}`);
const range = (a, b, s) => { const out = []; for (let x = a; x <= b + 1e-9; x += s) out.push(+x.toFixed(6)); return out; };

test('Lorentz factor: standard values, rejects v >= c', () => {
  assert.equal(M.gamma(0), 1);
  close(M.gamma(0.6), 1.25, 1e-12);
  close(M.gamma(0.8), 5 / 3, 1e-12);
  close(M.gamma(-0.6), 1.25, 1e-12);
  close(M.gamma(0.98), 5.025);
  for (const bad of [1, -1, 1.5, NaN, Infinity]) {
    assert.equal(M.gamma(bad), null);
    assert.equal(M.dilatedTime(10, bad), null);
    assert.equal(M.contractedLength(10, bad), null);
    assert.equal(M.movingMass(1, bad), null);
    assert.equal(M.kineticEnergy(1, bad), null);
    assert.equal(M.lorentz(1, 1, bad), null);
  }
  close(M.betaFromGamma(2), 0.866, 0.001);
  assert.equal(M.betaFromGamma(1), 0);
  assert.equal(M.betaFromGamma(0.5), null);
});

test('time dilation: worked examples', () => {
  close(M.dilatedTime(10, 0.8), 16.67);
  close(M.dilatedTime(10, 0.9), 22.94);
  close(M.dilatedTime(8, 0.6), 10, 1e-12);              // MCQ
  close(M.dilatedTime(2.2, 0.98), 11.06);
  close(0.98 * M.C * M.dilatedTime(2.2e-6, 0.98), 3250);
  close(0.98 * M.C * 2.2e-6, 647);
  close(M.properTime(20, 0.8), 12, 1e-12);              // CQ 1
  close(2 * M.contractedLength(8, 0.8) / 0.8, 12, 1e-12);
});

test('length contraction: worked examples', () => {
  close(M.contractedLength(1, 0.6), 0.8, 1e-12);
  close(M.contractedLength(100, 0.8), 60, 1e-12);       // CQ 1
  close(M.betaFromGamma(1 / 0.99), 0.141, 0.002);       // 1% shorter
  close(M.betaFromGamma(1 / 0.99) * M.C, 4.23e7);
  close(M.contractedLength(1, M.betaFromGamma(2)), 0.5, 1e-9);
});

test('Lorentz transformation and velocity addition', () => {
  const e = M.lorentz(1200, 2e-6, 0.6);
  close(e.x, 1050, 1e-9); close(e.t, -0.5e-6, 1e-6);
  // the interval x² − c²t² does not depend on the frame
  close(e.x ** 2 - (M.C * e.t) ** 2, 1200 ** 2 - (M.C * 2e-6) ** 2, 1e-9);
  // going back with −v returns the start
  const back = M.lorentz(e.x, e.t, -0.6); close(back.x, 1200, 1e-9); close(back.t, 2e-6, 1e-9);
  assert.equal(M.galilean(500, 10, 20), 300);
  close(M.lorentz(500, 10, 20 / M.C).x, 300, 1e-9);     // slow frames agree with Galileo
  close(M.addVelocities(0.6, 0.8), 0.946);
  close(M.addVelocities(0.5, 0.5), 0.8, 1e-12);         // MCQ
  close(M.addVelocities(1, 0.5), 1, 1e-12);             // light
  assert.equal(M.addVelocities(1.2, 0.5), null);
  assert.equal(M.addVelocities(1, -1), null);
  for (const u of range(-1, 1, 0.1)) for (const v of range(-0.9, 0.9, 0.1)) assert.ok(Math.abs(M.addVelocities(u, v)) <= 1 + 1e-12);
});

test('mass and energy', () => {
  close(M.movingMass(M.ME, 0.8), 1.517e-30);
  close(M.restEnergy(M.ME), 8.19e-14);
  close(M.restEnergy(M.ME) / M.E / 1e6, 0.512);
  close(M.kineticEnergy(M.ME, 0.8) / M.E / 1e6, 0.341);
  close(M.restEnergy(1e-3), 9e13, 1e-12);
  close(M.restEnergy(1e-3) / 3.6e6, 2.5e7, 1e-12);
  close(M.restEnergy(2e-3), 1.8e14, 1e-12);             // MCQ
  close(M.kineticEnergy(1, M.betaFromGamma(2)), M.restEnergy(1), 1e-9);
  close(M.kineticEnergy(1, 0.001), 0.5 * (0.001 * M.C) ** 2, 1e-4); // slow limit ½mv²
  assert.equal(M.kineticEnergy(M.ME, 0), 0);
  // E² = p²c² + m0²c⁴
  const p = M.movingMass(M.ME, 0.8) * 0.8 * M.C, en = M.restEnergy(M.ME) * M.gamma(0.8);
  close(en ** 2, (p * M.C) ** 2 + M.restEnergy(M.ME) ** 2, 1e-9);
});

test('photons', () => {
  close(M.photonEnergy(600 * NM), 3.315e-19, 1e-9);
  close(M.photonEV(600 * NM), 2.07);
  close(M.photonEV(1 * NM), 1243, 0.0005);
  close(M.photonMomentum(600 * NM), 1.105e-27, 1e-9);
  close(M.photonMomentum(600 * NM), M.photonEnergy(600 * NM) / M.C, 1e-9);
  close(M.photonRate(100, 600 * NM), 3.02e20);
  assert.equal(M.photonRate(0, 600 * NM), 0);
  for (const bad of [0, -1, NaN]) for (const f of ['photonEnergy', 'photonEV', 'photonMomentum']) assert.equal(M[f](bad), null);
});

test('photoelectric effect: worked examples and threshold', () => {
  close(M.photonEV(400 * NM), 3.108);
  close(M.maxKinetic(400 * NM, 2.28), 0.828);
  close(M.electronSpeed(M.maxKinetic(400 * NM, 2.28)), 5.4e5);
  close(M.thresholdWavelength(2.28), 545 * NM);
  close(M.thresholdFrequency(4.3), 1.038e15);
  close(M.thresholdWavelength(4.3), 289 * NM);
  close(M.photonEV(620 * NM), 2.01, 0.003);             // CQ 2
  assert.equal(M.maxKinetic(620 * NM, 2.28), null);
  assert.equal(M.maxKinetic(400 * NM, 4.3), null);      // zinc in violet light
  assert.ok(M.maxKinetic(285 * NM, 4.3) > 0);
  const edge = M.maxKinetic(M.thresholdWavelength(2.28), 2.28);
  assert.ok(edge !== null && edge < 1e-9);              // exactly at threshold
  close(M.planckFrom(6e14, 0.2, 1e15, 1.86), 6.64e-34);
  assert.equal(M.planckFrom(6e14, 0.2, 6e14, 0.2), null);
  assert.equal(M.thresholdFrequency(0), null);
  assert.equal(M.electronSpeed(-1), null);
});

test('phototube model: current and electron paths agree', () => {
  assert.equal(M.collected(null, 1), 0);
  assert.equal(M.collected(2, 0), 1);
  assert.equal(M.collected(2, 3), 1);
  close(M.collected(2, -1), 0.5, 1e-12);
  assert.equal(M.collected(2, -2), 0);
  assert.equal(M.collected(2, -5), 0);
  assert.equal(M.collected(0, -1), 0);
  // an electron arrives exactly when its energy beats the retarding voltage
  const reaches = (k, V) => { let top = 0; for (let t = 0; t < 60; t += 0.01) { const x = M.electronAt(k, V, t); if (x === null) return top > 0.97; top = Math.max(top, x); } return false; };
  assert.equal(reaches(2, -1), true);
  assert.equal(reaches(2, -1.99), true);
  assert.equal(reaches(2, -2.1), false);
  assert.equal(reaches(0.5, 0), true);
  assert.equal(reaches(0.1, 3), true);
  assert.equal(M.electronAt(1, 1, 0), 0);
});

test('photoelectric lab sweep', () => {
  for (const phi of [2.14, 2.28, 4.3, 4.7]) for (const nm of range(150, 750, 5)) {
    finite(M.photonEV(nm * NM), 'E');
    const k = M.maxKinetic(nm * NM, phi);
    assert.equal(k !== null, nm * NM <= M.thresholdWavelength(phi));
    if (k !== null) { assert.ok(k >= 0 && k <= 6.5, 'V0 fits the voltage slider'); finite(M.electronSpeed(k), 'v'); }
    for (const V of range(-6.5, 3, 0.25)) {
      const c = M.collected(k, V); assert.ok(c >= 0 && c <= 1);
      if (k !== null) for (const s of [0.05, 0.5, 1]) for (const t of range(0, 3.5, 0.25)) { const x = M.electronAt(k * s, V, t); assert.ok(x === null || (x >= 0 && x <= 1 + 1e-9), `x=${x} k=${k * s} V=${V} t=${t}`); }
    }
  }
});

test('X-rays and the Compton effect', () => {
  close(M.xrayMinWavelength(50e3), 2.49e-11);
  close(M.xrayMinWavelength(1e5), M.xrayMinWavelength(5e4) / 2, 1e-9); // MCQ
  assert.equal(M.xrayMinWavelength(0), null);
  close(M.COMPTON, 2.43e-12);
  close(M.comptonWavelength(0.1 * NM, 90), 0.10243 * NM, 1e-4);
  close(M.comptonWavelength(0.05 * NM, 60), 0.05121 * NM, 1e-4);
  close(M.comptonRecoil(0.05 * NM, 60) / M.E, 589);
  close(M.comptonWavelength(0.05 * NM, 180), 0.05486 * NM, 1e-4);
  close(M.comptonRecoil(0.05 * NM, 180) / M.E, 2201);
  close(M.comptonShift(180), 4.86e-12);
  assert.equal(M.comptonShift(0), 0);
  assert.equal(M.recoilAngle(10 * PM, 0), null);
  assert.ok(Math.abs(M.recoilAngle(10 * PM, 180)) < 1e-9);
  assert.equal(M.comptonWavelength(0, 90), null);
});

test('Compton lab sweep conserves momentum and energy', () => {
  for (const pm of range(2, 100, 1)) for (const th of range(0, 180, 5)) {
    const lam = pm * PM, l2 = M.comptonWavelength(lam, th), K = M.comptonRecoil(lam, th), ph = M.recoilAngle(lam, th);
    finite(l2, 'λ′'); assert.ok(K >= 0);
    if (th === 0) { assert.equal(ph, null); assert.equal(K, 0); continue; }
    assert.ok(ph >= -1e-9 && ph < 90);
    const a = th * Math.PI / 180, p0 = M.H / lam, p1 = M.H / l2;
    const px = p0 - p1 * Math.cos(a), py = p1 * Math.sin(a), pe = Math.hypot(px, py);
    assert.ok(Math.abs(Math.atan2(py, px) * 180 / Math.PI - ph) < 1e-6, 'recoil direction');
    close(Math.hypot(pe * M.C, M.restEnergy(M.ME)) - M.restEnergy(M.ME), K, 1e-6, 'energy');
  }
});

test('de Broglie wavelength', () => {
  close(M.deBroglieFromVolts(100), 1.229e-10);
  close(M.deBroglieFromVolts(1), 1.23 * NM);
  close(M.deBroglieFromVolts(54), 0.167 * NM);
  close(M.deBroglie(0.15, 30), 1.47e-34, 0.003);
  close(M.deBroglie(M.ME, 1e6), 7.29e-10);
  close(M.deBroglieFromVolts(100, M.MP), 2.87e-12);
  close(M.deBroglieFromVolts(100) / M.deBroglieFromVolts(100, M.MP), 42.8);
  close(M.deBroglieFromVolts(400), M.deBroglieFromVolts(100) / 2, 1e-9); // MCQ
  close(M.deBroglieFromVolts(100), M.deBroglie(M.ME, M.electronSpeed(100)), 1e-9);
  assert.equal(M.deBroglie(1, 0), null);
  assert.equal(M.deBroglie(0, 1), null);
  assert.equal(M.deBroglieFromVolts(0), null);
  // the wave-size lab stays on its 10⁻³⁶ to 10⁻⁶ m scale
  for (const [m, lo, hi] of [[M.ME, 1e4, 1e7], [M.MP, 1e3, 1e7], [1e-9, 1e-4, 10], [0.15, 0.1, 50]]) for (const s of range(0, 100, 1)) {
    const l = M.deBroglie(m, lo * Math.pow(hi / lo, s / 100)); assert.ok(l > 1e-36 && l < 1e-6);
  }
});

test('electron landings: repeatable, on screen, bright and dark in the right places', () => {
  assert.deepEqual(M.landings(50, 0.17, 0.5), M.landings(200, 0.17, 0.5).slice(0, 50));
  assert.equal(M.landings(0, 0.17, 0.5).length, 0);
  assert.equal(M.landings(10, 0, 0.5).length, 0);
  for (const V of [50, 200, 1000]) {
    const beta = M.deBroglieFromVolts(V) / 1e-6 * 1000, pts = M.landings(4000, beta, 0.5);
    assert.equal(pts.length, 4000);
    let bright = 0, dark = 0;
    for (const [y, h] of pts) { assert.ok(Math.abs(y) <= 0.5 && h >= 0 && h < 1); const f = Math.abs(y / beta - Math.round(y / beta)); if (f < 0.1) bright++; if (f > 0.4) dark++; }
    assert.ok(bright > 10 * dark, `bright ${bright}, dark ${dark}`);
  }
});

test('uncertainty principle', () => {
  close(M.minMomentumSpread(1e-10), 5.28e-25);
  close(M.minSpeedSpread(1e-10, M.ME), 5.8e5);
  close(M.minMomentumSpread(1e-14), 5.28e-21);
  close(M.minMomentumSpread(1e-14) * M.C, 1.58e-12, 0.003);
  close(M.minMomentumSpread(1e-14) * M.C / M.E / 1e6, 9.9);
  close(M.minEnergySpread(1e-8), 5.28e-27);
  close(M.minEnergySpread(1e-8) / M.E, 3.3e-8);
  close(M.minMomentumSpread(0.5e-10), 2 * M.minMomentumSpread(1e-10), 1e-9); // MCQ
  assert.equal(M.minMomentumSpread(0), null);
  assert.equal(M.minSpeedSpread(1, 0), null);
  assert.equal(M.minEnergySpread(0), null);
  for (const nm of range(0.05, 1, 0.01)) close(nm * NM * M.minMomentumSpread(nm * NM), M.H / (4 * Math.PI), 1e-9);
});

test('relativity lab sweeps', () => {
  for (const b of range(0, 0.99, 0.01)) {
    for (const t of range(1, 20, 1)) { const x = M.dilatedTime(t, b); finite(x, 't'); assert.ok(x >= t); }
    for (const L of range(10, 100, 5)) { const x = M.contractedLength(L, b); assert.ok(x > 0 && x <= L); }
  }
  assert.ok(M.gamma(0.99) < 8, 'γ fits the graph');
});
