// Magnetism formulas used by the "Magnetic Effects of Current and Magnetism" chapter (HSC Physics 2nd paper, ch. 4)
// and checked by tests/magnetism.test.mjs. Pure functions, SI units (A, m, T, C, kg, s), angles in degrees where named "Deg".
// Invalid input (zero or negative distance, zero mass, ...) returns null instead of Infinity / NaN.
// Works in the browser (window.Magnetism) and in Node (require / import).
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.Magnetism = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  const MU0 = 4 * Math.PI * 1e-7;   // T·m/A
  const E = 1.6e-19;                 // C
  const ME = 9.1e-31;                // kg
  const MP = 1.67e-27;               // kg
  const DEG = Math.PI / 180;
  const EPS = 1e-12;
  const ok = (...xs) => xs.every(x => typeof x === 'number' && Number.isFinite(x));
  const clean = x => (Math.abs(x) < 1e-15 ? 0 : x);
  const sinD = a => clean(Math.sin(a * DEG));
  const cosD = a => clean(Math.cos(a * DEG));

  /* ---------- fields produced by currents ---------- */
  // Biot-Savart for a short element: dB = (μ0/4π)·I·dl·sinθ / r²
  function biotSavart(I, dl, r, thetaDeg) {
    if (!ok(I, dl, r, thetaDeg) || r <= 0 || dl < 0) return null;
    return clean(1e-7 * I * dl * Math.abs(sinD(thetaDeg)) / (r * r));
  }
  // long straight wire: B = μ0 I / (2π r)
  function wireB(I, r) {
    if (!ok(I, r) || r <= 0) return null;
    return (MU0 * I) / (2 * Math.PI * r);
  }
  // centre of a circular coil of N turns, radius R: B = μ0 N I / (2R)
  function loopB(I, R, N = 1) {
    if (!ok(I, R, N) || R <= 0 || N < 0) return null;
    return (MU0 * N * I) / (2 * R);
  }
  // long solenoid, N turns over length L: B = μ0 (N/L) I
  function solenoidB(I, N, L) {
    if (!ok(I, N, L) || L <= 0 || N < 0) return null;
    return (MU0 * N * I) / L;
  }
  // toroid of mean radius r: B = μ0 N I / (2π r)
  function toroidB(I, N, r) {
    if (!ok(I, N, r) || r <= 0 || N < 0) return null;
    return (MU0 * N * I) / (2 * Math.PI * r);
  }
  // point between two parallel wires (currents same way) where B = 0, measured from wire 1; null if no such point
  function neutralPoint(I1, I2, d) {
    if (!ok(I1, I2, d) || d <= 0 || I1 <= 0 || I2 <= 0) return null;
    return (d * I1) / (I1 + I2);
  }

  /* ---------- forces ---------- */
  // magnitude of the magnetic (Lorentz) force on a charge: F = |q| v B sinθ
  function chargeForce(q, v, B, thetaDeg) {
    if (!ok(q, v, B, thetaDeg)) return null;
    return clean(Math.abs(q * v * B * sinD(thetaDeg)));
  }
  // force on a straight conductor: F = B I L sinθ
  function wireForce(B, I, L, thetaDeg) {
    if (!ok(B, I, L, thetaDeg)) return null;
    return clean(Math.abs(B * I * L * sinD(thetaDeg)));
  }
  // force per metre between two long parallel wires: F/l = μ0 I1 I2 / (2π d)
  // attract = true when the currents are in the same direction (same sign)
  function parallelForce(I1, I2, d) {
    if (!ok(I1, I2, d) || d <= 0) return null;
    const f = (MU0 * I1 * I2) / (2 * Math.PI * d);
    return { perLength: Math.abs(f), attract: f > 0, zero: f === 0 };
  }

  /* ---------- charged particle in a uniform field B (along the x axis) ---------- */
  // q in C (sign matters), m in kg, v in m/s, B in T, thetaDeg = angle between v and B.
  // kind: 'line' (no magnetic force: q = 0, B = 0, v ∥ B), 'rest' (v = 0), 'circle' (θ = 90°) or 'helix'.
  // r, T, f, pitch are null when they have no meaning, never Infinity.
  function motion(q, m, v, B, thetaDeg) {
    if (!ok(q, m, v, B, thetaDeg) || m <= 0 || v < 0 || B < 0) return null;
    const vPar = clean(v * cosD(thetaDeg)), vPerp = clean(Math.abs(v * sinD(thetaDeg)));
    const F = chargeForce(q, v, B, thetaDeg);
    const noField = Math.abs(q) < EPS * E || B < EPS;
    if (noField) return { kind: v === 0 ? 'rest' : 'line', vPar, vPerp, F: 0, r: null, T: null, f: null, omega: null, pitch: null, sense: 0 };
    const omega = (Math.abs(q) * B) / m;
    const T = (2 * Math.PI) / omega, f = 1 / T;
    const sense = q > 0 ? 1 : -1; // +1: clockwise when B points away from the viewer
    if (v === 0) return { kind: 'rest', vPar: 0, vPerp: 0, F: 0, r: 0, T, f, omega, pitch: null, sense };
    if (vPerp < 1e-9 * v) return { kind: 'line', vPar, vPerp: 0, F: 0, r: 0, T, f, omega, pitch: null, sense };
    const r = (m * vPerp) / (Math.abs(q) * B);
    const isCircle = Math.abs(vPar) < 1e-9 * v;
    return { kind: isCircle ? 'circle' : 'helix', vPar, vPerp, F, r, T, f, omega, pitch: isCircle ? 0 : Math.abs(vPar) * T, sense };
  }
  // radius of the circular path: r = m v / (|q| B); null when B = 0 or q = 0 (straight line)
  function radius(q, m, v, B) {
    if (!ok(q, m, v, B) || m <= 0 || q === 0 || B <= 0) return null;
    return (m * Math.abs(v)) / (Math.abs(q) * B);
  }
  // cyclotron: f = qB/(2πm), and for dee radius R the exit speed and kinetic energy
  function cyclotron(q, m, B, R) {
    if (!ok(q, m, B, R) || m <= 0 || q === 0 || B <= 0 || R < 0) return null;
    const f = (Math.abs(q) * B) / (2 * Math.PI * m);
    const vMax = (Math.abs(q) * B * R) / m;
    const K = 0.5 * m * vMax * vMax;
    return { f, T: 1 / f, vMax, K, KeV: K / E };
  }

  /* ---------- moving-coil galvanometer ---------- */
  // radial field: τ = N B I A; steady deflection φ = NBIA / k (rad); current sensitivity φ/I = NBA/k
  function galvanometer(N, B, I, A, k) {
    if (!ok(N, B, I, A, k) || k <= 0) return null;
    const tau = N * B * I * A;
    return { tau, phi: tau / k, phiDeg: tau / k / DEG, sensitivity: (N * B * A) / k };
  }

  /* ---------- earth's magnetism ---------- */
  // from total field B and dip δ: H = B cosδ, V = B sinδ
  function earthComponents(B, dipDeg) {
    if (!ok(B, dipDeg) || B < 0) return null;
    return { H: clean(B * cosD(dipDeg)), V: clean(B * sinD(dipDeg)) };
  }
  // from H and V: B = √(H² + V²), tanδ = V/H (δ = 90° at a magnetic pole, H = 0)
  function earthFromHV(H, V) {
    if (!ok(H, V) || H < 0) return null;
    const B = Math.hypot(H, V);
    const dip = H === 0 ? (V === 0 ? 0 : 90 * Math.sign(V)) : Math.atan(V / H) / DEG;
    return { B, dip };
  }

  /* ---------- magnetic materials ---------- */
  // μr = 1 + χ; type from susceptibility χ
  function material(chi) {
    if (!ok(chi)) return null;
    const type = chi < 0 ? 'dia' : chi === 0 ? 'none' : chi < 1 ? 'para' : 'ferro';
    return { mur: 1 + chi, type };
  }

  return { MU0, E, ME, MP, biotSavart, wireB, loopB, solenoidB, toroidB, neutralPoint, chargeForce, wireForce, parallelForce, motion, radius, cyclotron, galvanometer, earthComponents, earthFromHV, material };
});
