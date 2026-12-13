// Wave formulas used by the Waves chapter's labs and examples, checked by tests/waves.test.mjs.
// Pure functions in SI units (m, s, Hz, N, kg/m, W, W/m², dB); phases in radians unless named "Deg".
// Functions return null instead of NaN / Infinity when an input makes the answer undefined (zero frequency,
// zero wavelength, zero tension, ...), so the page can show "—".
// Works in the browser (window.Waves) and in Node.
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.Waves = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  const TAU = 2 * Math.PI;
  const DEG = Math.PI / 180;
  const I0 = 1e-12; // threshold of hearing, W/m²
  const clean = x => (Math.abs(x) < 1e-12 ? 0 : x);
  const pos = x => Number.isFinite(x) && x > 0;

  /* ---------- basic wave quantities ---------- */
  // v = fλ
  const speed = (f, lambda) => clean(f * lambda);
  const wavelength = (v, f) => (pos(f) ? v / f : null);
  const frequency = (v, lambda) => (pos(lambda) ? v / lambda : null);
  // Everything that follows from amplitude, frequency and wavelength.
  function fromAfl(A, f, lambda) {
    return {
      A, f, lambda,
      T: pos(f) ? 1 / f : null,
      omega: TAU * f,
      k: pos(lambda) ? TAU / lambda : null,
      v: speed(f, lambda),
      vmax: TAU * f * Math.abs(A),           // largest particle speed, Aω
      amax: TAU * TAU * f * f * Math.abs(A)  // largest particle acceleration, Aω²
    };
  }
  // Read y = A sin(ωt − kx): f = ω/2π, λ = 2π/k, v = ω/k.
  function fromEquation(A, omega, k) {
    return {
      A,
      f: omega / TAU,
      T: pos(omega) ? TAU / omega : null,
      lambda: pos(k) ? TAU / k : null,
      v: pos(k) ? omega / k : null,
      vmax: Math.abs(A) * omega,
      amax: Math.abs(A) * omega * omega
    };
  }

  /* ---------- progressive wave y = A sin(ωt − kx + φ), moving towards +x ---------- */
  function progressive(A, f, lambda, x, t, phi = 0) {
    const k = pos(lambda) ? TAU / lambda : 0;
    return clean(A * Math.sin(TAU * f * t - k * x + phi));
  }
  function particleVelocity(A, f, lambda, x, t, phi = 0) {
    const k = pos(lambda) ? TAU / lambda : 0, w = TAU * f;
    return clean(A * w * Math.cos(w * t - k * x + phi));
  }
  // phase difference = (2π/λ) × path difference, and back
  const phaseFromPath = (dx, lambda) => (pos(lambda) ? (TAU * dx) / lambda : null);
  const pathFromPhase = (phi, lambda) => (lambda * phi) / TAU;

  /* ---------- superposition and beats ---------- */
  // Two waves of the same frequency with phase difference φ: A = √(A1² + A2² + 2A1A2 cos φ).
  const resultantAmplitude = (A1, A2, phi) => Math.sqrt(Math.max(0, A1 * A1 + A2 * A2 + 2 * A1 * A2 * Math.cos(phi)));
  // Displacement at one place: y = A1 sin(2πf1 t) + A2 sin(2πf2 t + φ).
  const wave1 = (A1, f1, t) => clean(A1 * Math.sin(TAU * f1 * t));
  const wave2 = (A2, f2, t, phi = 0) => clean(A2 * Math.sin(TAU * f2 * t + phi));
  const superpose = (A1, f1, A2, f2, t, phi = 0) => clean(wave1(A1, f1, t) + wave2(A2, f2, t, phi));
  // Slowly changing amplitude (envelope) of that sum: the loudness that rises and falls in beats.
  const envelope = (A1, f1, A2, f2, t, phi = 0) => resultantAmplitude(A1, A2, TAU * (f2 - f1) * t + phi);
  const beatFrequency = (f1, f2) => Math.abs(f1 - f2);
  const beatPeriod = (f1, f2) => (Math.abs(f1 - f2) > 1e-12 ? 1 / Math.abs(f1 - f2) : null);
  // Unknown fork from beats with a known fork. Loading (wax) lowers the unknown fork's frequency, filing raises it.
  // If the beats drop after loading, the unknown was above the known one; if they rise, it was below.
  // change: 'load' or 'file'. Returns null when beatsAfter equals beatsBefore (no information).
  function unknownFrequency(fKnown, beatsBefore, change, beatsAfter) {
    if (beatsBefore === 0) return fKnown;
    if (beatsAfter === beatsBefore) return null;
    const fewer = beatsAfter < beatsBefore;
    const above = change === 'load' ? fewer : !fewer;
    return above ? fKnown + beatsBefore : fKnown - beatsBefore;
  }

  /* ---------- stationary waves ---------- */
  // Two equal waves travelling opposite ways: y = 2A sin(kx) cos(ωt) (a node at x = 0).
  function standing(A, lambda, f, x, t) {
    const k = pos(lambda) ? TAU / lambda : 0;
    return clean(2 * A * Math.sin(k * x) * Math.cos(TAU * f * t));
  }
  const standingAmplitude = (A, lambda, x) => (pos(lambda) ? clean(Math.abs(2 * A * Math.sin((TAU * x) / lambda))) : 0);

  /* ---------- stretched string, both ends fixed ---------- */
  const stringSpeed = (T, mu) => (pos(mu) && T >= 0 ? Math.sqrt(T / mu) : null);
  // n-th harmonic: f = (n / 2L) √(T/μ), λ = 2L/n
  function stringMode(n, L, T, mu) {
    const v = stringSpeed(T, mu);
    if (v === null || !pos(L) || !(n >= 1)) return null;
    return { n, harmonic: n, lambda: (2 * L) / n, f: (n * v) / (2 * L), v };
  }
  // tension needed for the n-th harmonic to have frequency f
  const stringTension = (f, n, L, mu) => (pos(L) && n >= 1 ? mu * Math.pow((2 * L * f) / n, 2) : null);

  /* ---------- air columns (pipes), speed of sound v ---------- */
  // open at both ends: every harmonic, f = n v / 2L
  function openPipe(n, L, v) {
    if (!pos(L) || !(n >= 1) || !pos(v)) return null;
    return { n, harmonic: n, lambda: (2 * L) / n, f: (n * v) / (2 * L), v };
  }
  // closed at one end: m-th mode is the (2m − 1)-th harmonic, f = (2m − 1) v / 4L
  function closedPipe(m, L, v) {
    if (!pos(L) || !(m >= 1) || !pos(v)) return null;
    const h = 2 * m - 1;
    return { n: m, harmonic: h, lambda: (4 * L) / h, f: (h * v) / (4 * L), v };
  }
  // resonance tube: first two resonance lengths L1, L2 with a fork f
  const resonanceSpeed = (f, L1, L2) => 2 * f * (L2 - L1);
  const endCorrection = (L1, L2) => clean((L2 - 3 * L1) / 2);

  // Node and antinode positions (from x = 0 to L) for 'string', 'open' or 'closed' (closed end at x = 0).
  function nodes(kind, n, L) {
    const N = [], AN = [];
    if (!pos(L) || !(n >= 1)) return { nodes: N, antinodes: AN };
    const r = x => +x.toFixed(10);
    if (kind === 'string') {
      for (let i = 0; i <= n; i++) N.push(r((i * L) / n));
      for (let i = 0; i < n; i++) AN.push(r(((i + 0.5) * L) / n));
    } else if (kind === 'open') {
      for (let i = 0; i <= n; i++) AN.push(r((i * L) / n));
      for (let i = 0; i < n; i++) N.push(r(((i + 0.5) * L) / n));
    } else { // closed at x = 0, open at x = L, harmonic h = 2n − 1, quarter wave = L / h
      const q = L / (2 * n - 1);
      for (let i = 0; i < n; i++) N.push(r(2 * i * q));
      for (let i = 0; i < n; i++) AN.push(r((2 * i + 1) * q));
    }
    return { nodes: N, antinodes: AN };
  }
  // Displacement amplitude shape (0..1) along the column/string at x, for drawing.
  function modeShape(kind, n, L, x) {
    if (!pos(L)) return 0;
    if (kind === 'string') return Math.sin((n * Math.PI * x) / L);
    if (kind === 'open') return Math.cos((n * Math.PI * x) / L);
    return Math.sin(((2 * n - 1) * Math.PI * x) / (2 * L));
  }

  /* ---------- intensity and sound level ---------- */
  // point source spreading in all directions: I = P / 4πr²
  const intensity = (P, r) => (pos(r) && P >= 0 ? P / (4 * Math.PI * r * r) : null);
  // β = 10 log(I/I0) dB, I0 = 10⁻¹² W/m²
  const level = I => (pos(I) ? clean(10 * Math.log10(I / I0)) : null);
  const intensityFromLevel = beta => I0 * Math.pow(10, beta / 10);
  const levelAt = (P, r) => { const I = intensity(P, r); return I === null ? null : level(I); };
  // level change on moving from r1 to r2 (inverse square law): Δβ = −20 log(r2/r1)
  const levelChange = (r1, r2) => (pos(r1) && pos(r2) ? clean(-20 * Math.log10(r2 / r1)) : null);
  // several incoherent sources together: add intensities, not decibels
  const addLevels = levels => (levels.length ? 10 * Math.log10(levels.reduce((s, b) => s + Math.pow(10, b / 10), 0)) : null);
  // intensity of a wave in a medium of density ρ: I = 2π² f² A² ρ v
  const waveIntensity = (A, f, rho, v) => 2 * Math.PI * Math.PI * f * f * A * A * rho * v;
  // speed of sound in a gas grows as √T (T in kelvin): v_t = v0 √((273 + t)/273)
  const soundSpeedAtTemp = (v0, tC) => (tC > -273 ? v0 * Math.sqrt((273 + tC) / 273) : null);

  return {
    TAU, DEG, I0,
    speed, wavelength, frequency, fromAfl, fromEquation,
    progressive, particleVelocity, phaseFromPath, pathFromPhase,
    resultantAmplitude, wave1, wave2, superpose, envelope, beatFrequency, beatPeriod, unknownFrequency,
    standing, standingAmplitude,
    stringSpeed, stringMode, stringTension,
    openPipe, closedPipe, resonanceSpeed, endCorrection, nodes, modeShape,
    intensity, level, intensityFromLevel, levelAt, levelChange, addLevels, waveIntensity, soundSpeedAtTemp
  };
});
