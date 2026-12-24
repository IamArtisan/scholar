// Formulas used by the Modern Physics page's labs and examples, checked by tests/modern-physics.test.mjs.
// Pure functions in SI units unless a name says otherwise (eV, volts); speeds as beta = v/c; angles in degrees.
// Functions return null instead of NaN / Infinity when an input has no physical answer (v = c for a body with
// mass, light below the threshold frequency, zero wavelength, ...), so the page can show "—".
// Works in the browser (window.ModernPhysics) and in Node.
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.ModernPhysics = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  // rounded as in the textbook
  const C = 3e8;          // m/s
  const H = 6.63e-34;     // J s
  const E = 1.6e-19;      // C, and J per eV
  const ME = 9.1e-31;     // electron, kg
  const MP = 1.67e-27;    // proton, kg
  const DEG = Math.PI / 180;
  const num = x => Number.isFinite(x);
  const pos = x => num(x) && x > 0;

  /* ---------- special relativity ---------- */
  // Lorentz factor; null at and above the speed of light
  const gamma = beta => (num(beta) && Math.abs(beta) < 1 ? 1 / Math.sqrt(1 - beta * beta) : null);
  const scaled = (x, beta, f) => { const g = gamma(beta); return g === null || !num(x) ? null : f(x, g); };
  const dilatedTime = (t0, beta) => scaled(t0, beta, (t, g) => t * g);
  const properTime = (t, beta) => scaled(t, beta, (x, g) => x / g);
  const contractedLength = (L0, beta) => scaled(L0, beta, (L, g) => L / g);
  const movingMass = (m0, beta) => scaled(m0, beta, (m, g) => m * g);
  // the speed (as v/c) that gives a Lorentz factor g
  const betaFromGamma = g => (num(g) && g >= 1 ? Math.sqrt(1 - 1 / (g * g)) : null);
  const restEnergy = m0 => (num(m0) && m0 >= 0 ? m0 * C * C : null);
  const kineticEnergy = (m0, beta) => { const g = gamma(beta); return g === null ? null : (g - 1) * restEnergy(m0); };
  // coordinates of an event in a frame moving at beta along x
  function lorentz(x, t, beta) {
    const g = gamma(beta);
    return g === null || !num(x) || !num(t) ? null : { x: g * (x - beta * C * t), t: g * (t - (beta * x) / C) };
  }
  const galilean = (x, t, v) => x - v * t;
  // u' is seen in a frame that itself moves at v; both as fractions of c, light included
  const addVelocities = (u, v) => (Math.abs(u) <= 1 && Math.abs(v) <= 1 && 1 + u * v > 0 ? (u + v) / (1 + u * v) : null);

  /* ---------- photons ---------- */
  const photonEnergy = lambda => (pos(lambda) ? (H * C) / lambda : null);
  const photonEV = lambda => (pos(lambda) ? (H * C) / lambda / E : null);
  const photonMomentum = lambda => (pos(lambda) ? H / lambda : null);
  const photonRate = (power, lambda) => (pos(lambda) && power >= 0 ? power / photonEnergy(lambda) : null);

  /* ---------- photoelectric effect (work function phi in eV) ---------- */
  const thresholdFrequency = phi => (pos(phi) ? (phi * E) / H : null);
  const thresholdWavelength = phi => (pos(phi) ? (H * C) / (phi * E) : null);
  // Largest kinetic energy in eV, equal in number to the stopping potential in volts. null: no emission.
  function maxKinetic(lambda, phi) {
    const e = photonEV(lambda);
    return e === null || !pos(phi) || e < phi - 1e-12 ? null : Math.max(0, e - phi);
  }
  const electronSpeed = eV => (num(eV) && eV >= 0 ? Math.sqrt((2 * eV * E) / ME) : null);
  // Simplified phototube: every photon above the threshold frees one electron, and their energies are spread evenly
  // from 0 to kmax. Returns the share (0..1) that reaches the collector at voltage V.
  function collected(kmax, V) {
    if (kmax === null || !num(kmax) || !num(V)) return 0;
    if (V >= 0) return 1;
    return kmax > 0 ? Math.max(0, 1 + V / kmax) : 0;
  }
  // Where an electron of energy k (eV) is after time t, as a share of the gap, in units where speed² = energy.
  // null once it has reached the collector or fallen back to the emitter.
  function electronAt(k, V, t) {
    const x = Math.sqrt(k) * t + (V * t * t) / 4;
    if (t <= 0) return 0;
    if (x < 0) return null;
    // a retarding field turns it back before the collector when k < -V
    const turned = V < 0 && k < -V;
    if (turned) return x;
    const hit = Math.abs(V) < 1e-9 ? (k > 0 ? 1 / Math.sqrt(k) : Infinity) : (2 * (Math.sqrt(k + V) - Math.sqrt(k))) / V;
    return t >= hit ? null : x;
  }
  // Planck's constant from the stopping potentials at two frequencies
  const planckFrom = (f1, V1, f2, V2) => (num(f1) && num(f2) && f1 !== f2 ? (E * (V2 - V1)) / (f2 - f1) : null);

  /* ---------- X-rays and the Compton effect ---------- */
  const xrayMinWavelength = V => (pos(V) ? (H * C) / (E * V) : null);
  const COMPTON = H / (ME * C);   // Compton wavelength of the electron, m
  const comptonShift = theta => (num(theta) ? COMPTON * (1 - Math.cos(theta * DEG)) : null);
  const comptonWavelength = (lambda, theta) => (pos(lambda) && num(theta) ? lambda + comptonShift(theta) : null);
  // energy given to the electron, J
  const comptonRecoil = (lambda, theta) => (pos(lambda) && num(theta) ? photonEnergy(lambda) - photonEnergy(comptonWavelength(lambda, theta)) : null);
  // recoil direction, below the incoming line; null at 0° because the electron stays put
  function recoilAngle(lambda, theta) {
    if (!pos(lambda) || !(theta > 0 && theta <= 180)) return null;
    return Math.atan2(Math.cos((theta / 2) * DEG), (1 + COMPTON / lambda) * Math.sin((theta / 2) * DEG)) / DEG;
  }

  /* ---------- matter waves (non-relativistic) ---------- */
  const deBroglie = (m, v) => (pos(m) && pos(v) ? H / (m * v) : null);
  const deBroglieFromVolts = (V, m = ME) => (pos(V) && pos(m) ? H / Math.sqrt(2 * m * E * V) : null);
  // Where n electrons land behind a double slit with fringe spacing beta, on a screen from -half to +half.
  // The same seed always gives the same landing points, and a larger n only adds points.
  function landings(n, beta, half, seed = 7) {
    if (!pos(beta) || !pos(half) || !(n >= 0)) return [];
    let s = seed >>> 0;
    const rnd = () => { s = (s + 0x6d2b79f5) >>> 0; let r = Math.imul(s ^ (s >>> 15), 1 | s); r = (r + Math.imul(r ^ (r >>> 7), 61 | r)) ^ r; return ((r ^ (r >>> 14)) >>> 0) / 4294967296; };
    const out = [];
    while (out.length < n) {
      const y = (2 * rnd() - 1) * half, h = rnd();
      if (rnd() < Math.pow(Math.cos((Math.PI * y) / beta), 2)) out.push([y, h]);
    }
    return out;
  }

  /* ---------- uncertainty: Δx Δp >= h/4π, ΔE Δt >= h/4π ---------- */
  const minMomentumSpread = dx => (pos(dx) ? H / (4 * Math.PI * dx) : null);
  const minSpeedSpread = (dx, m) => (pos(dx) && pos(m) ? minMomentumSpread(dx) / m : null);
  const minEnergySpread = dt => (pos(dt) ? H / (4 * Math.PI * dt) : null);

  return {
    C, H, E, ME, MP, COMPTON,
    gamma, dilatedTime, properTime, contractedLength, movingMass, betaFromGamma, restEnergy, kineticEnergy,
    lorentz, galilean, addVelocities,
    photonEnergy, photonEV, photonMomentum, photonRate,
    thresholdFrequency, thresholdWavelength, maxKinetic, electronSpeed, collected, electronAt, planckFrom,
    xrayMinWavelength, comptonShift, comptonWavelength, comptonRecoil, recoilAngle,
    deBroglie, deBroglieFromVolts, landings,
    minMomentumSpread, minSpeedSpread, minEnergySpread
  };
});
