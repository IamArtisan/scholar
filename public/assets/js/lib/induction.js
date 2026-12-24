// Induction and AC formulas used by the "Electromagnetic Induction and Alternating Current" chapter (HSC Physics 2nd paper, ch. 5)
// and checked by tests/induction.test.mjs. Pure functions, SI units (T, m, s, Wb, V, A, Ω, H, F, Hz), angles in degrees where named "Deg".
// Invalid input (zero time interval, zero turns on the primary, ...) returns null instead of Infinity / NaN.
// Works in the browser (window.Induction) and in Node (require / import).
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.Induction = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  const MU0 = 4 * Math.PI * 1e-7;   // T·m/A
  const DEG = Math.PI / 180;
  const ok = (...xs) => xs.every(x => typeof x === 'number' && Number.isFinite(x));
  // removes -0 and the rounding dust of sin 180°, cos 90°
  const clean = x => (Math.abs(x) < 1e-15 ? 0 : x);
  const sinR = a => clean(Math.sin(a));
  const cosD = a => clean(Math.cos(a * DEG));

  /* ---------- flux and Faraday's law ---------- */
  // flux through one turn: Φ = B A cosθ, θ = angle between B and the normal to the coil
  function flux(B, A, thetaDeg) {
    if (!ok(B, A, thetaDeg) || A < 0) return null;
    return clean(B * A * cosD(thetaDeg));
  }
  // average emf while the flux per turn goes from phi1 to phi2 in time dt: ε = −N ΔΦ/Δt
  function faradayEmf(N, phi1, phi2, dt) {
    if (!ok(N, phi1, phi2, dt) || N < 0 || dt <= 0) return null;
    return clean(-N * (phi2 - phi1) / dt);
  }
  // charge that flows round a closed coil of resistance R: q = N |ΔΦ| / R, independent of the time taken
  function inducedCharge(N, phi1, phi2, R) {
    if (!ok(N, phi1, phi2, R) || N < 0 || R <= 0) return null;
    return N * Math.abs(phi2 - phi1) / R;
  }
  // Small bar magnet (dipole moment m, positive when its N pole points along +x) on the axis of a coil at x = 0.
  // x = magnet position, v = its velocity along +x, N = turns, R = coil radius.
  // phi = flux per turn, positive along +x: μ0 m R² / (2 (R² + x²)^(3/2)); emf = −N dΦ/dt.
  function magnetCoil(x, v, N, m, R) {
    if (!ok(x, v, N, m, R) || R <= 0 || N < 0) return null;
    const s = R * R + x * x;
    const phi = MU0 * m * R * R / (2 * Math.pow(s, 1.5));
    const emf = 1.5 * MU0 * m * R * R * N * x * v / Math.pow(s, 2.5);
    return { phi: phi + 0, emf: emf + 0, peak: Math.abs(1.5 * MU0 * m * N * v * 0.5 / (R * R * Math.pow(1.25, 2.5))) }; // peak is at |x| = R/2
  }

  /* ---------- moving conductors ---------- */
  // rod of length l moving at speed v; thetaDeg = angle between v and B: ε = B l v sinθ
  function motionalEmf(B, l, v, thetaDeg = 90) {
    if (!ok(B, l, v, thetaDeg) || l < 0) return null;
    return clean(B * l * v * sinR(thetaDeg * DEG));
  }
  // rod sliding on rails closed by a resistance R: current, opposing force, mechanical and electrical power
  function rail(B, l, v, R) {
    if (!ok(B, l, v, R) || l < 0 || R <= 0) return null;
    const emf = B * l * v, I = emf / R, F = B * I * l;
    return { emf, I, F, pMech: F * v, pHeat: I * I * R };
  }
  // rod rotating about one end at f turns per second, plane perpendicular to B: ε = ½ B ω l²
  function rotatingRod(B, l, f) {
    if (!ok(B, l, f) || l < 0) return null;
    return 0.5 * B * 2 * Math.PI * f * l * l;
  }

  /* ---------- self and mutual induction ---------- */
  // coefficient of self induction from the flux per turn: L = NΦ/I
  function inductance(N, phi, I) {
    if (!ok(N, phi, I) || N < 0 || I === 0) return null;
    return N * phi / I;
  }
  // ε = −L ΔI/Δt; with M in place of L it gives the emf in the secondary
  function inducedByCurrent(L, I1, I2, dt) {
    if (!ok(L, I1, I2, dt) || L < 0 || dt <= 0) return null;
    return clean(-L * (I2 - I1) / dt);
  }
  // energy stored in an inductor: U = ½ L I²
  function inductorEnergy(L, I) {
    if (!ok(L, I) || L < 0) return null;
    return 0.5 * L * I * I;
  }
  // long solenoid: L = μ0 N² A / l
  function solenoidL(N, A, l) {
    if (!ok(N, A, l) || N < 0 || A < 0 || l <= 0) return null;
    return MU0 * N * N * A / l;
  }
  // second coil of N2 turns wound on a long solenoid of N1 turns: M = μ0 N1 N2 A / l
  function solenoidM(N1, N2, A, l) {
    if (!ok(N1, N2, A, l) || N1 < 0 || N2 < 0 || A < 0 || l <= 0) return null;
    return MU0 * N1 * N2 * A / l;
  }

  /* ---------- transformer and power lines ---------- */
  // Vs = Vp Ns/Np, load RL on the secondary, eff = output power / input power (0 < eff ≤ 1).
  // ac = false: a steady current makes no changing flux, so nothing reaches the secondary.
  function transformer({ Vp, Np, Ns, RL, eff = 1, ac = true }) {
    if (!ok(Vp, Np, Ns, RL, eff) || Vp < 0 || Np <= 0 || Ns < 0 || RL <= 0 || eff <= 0 || eff > 1) return null;
    const ratio = Ns / Np, kind = ratio > 1 ? 'up' : ratio < 1 ? 'down' : 'same';
    if (!ac) return { ratio, kind, Vs: 0, Is: 0, Ip: null, Pout: 0, Pin: null, loss: null };
    const Vs = Vp * ratio, Is = Vs / RL, Pout = Vs * Is, Pin = Pout / eff;
    return { ratio, kind, Vs, Is, Ip: Vp === 0 ? 0 : Pin / Vp, Pout, Pin, loss: Pin - Pout };
  }
  // sending power P at voltage V through a line of resistance R: I = P/V, loss = I²R
  function lineLoss(P, V, R) {
    if (!ok(P, V, R) || P < 0 || V <= 0 || R < 0) return null;
    const I = P / V;
    return { I, loss: I * I * R };
  }

  /* ---------- generator and alternating current ---------- */
  // Coil of N turns, area A, turning at f turns per second in a field B. At t = 0 its plane is perpendicular to B (flux largest).
  // Φ = BA cos ωt, ε = E0 sin ωt, E0 = N B A ω
  function generator(N, B, A, f, t = 0) {
    if (!ok(N, B, A, f, t) || N < 0 || A < 0 || f < 0) return null;
    const omega = 2 * Math.PI * f, E0 = N * B * A * omega;
    return { omega, E0, Erms: E0 / Math.SQRT2, T: f === 0 ? null : 1 / f, phi: B * A * Math.cos(omega * t), emf: E0 * sinR(omega * t) };
  }
  // sinusoid with peak P: rms = P/√2, mean over a half cycle = 2P/π (over a full cycle it is 0)
  function acSummary(P) {
    if (!ok(P) || P < 0) return null;
    return { peak: P, rms: P / Math.SQRT2, halfMean: 2 * P / Math.PI, peakToPeak: 2 * P };
  }
  const peakFromRms = rms => (ok(rms) && rms >= 0 ? rms * Math.SQRT2 : null);
  // value at time t of P sin(2πft)
  function acValue(P, f, t) {
    if (!ok(P, f, t) || f < 0) return null;
    return P * sinR(2 * Math.PI * f * t);
  }

  /* ---------- reactance and the series circuit ---------- */
  // XL = 2πfL
  function reactanceL(f, L) {
    if (!ok(f, L) || f < 0 || L < 0) return null;
    return 2 * Math.PI * f * L;
  }
  // XC = 1/(2πfC); null for a steady current (f = 0) or C = 0, where the capacitor blocks the current
  function reactanceC(f, C) {
    if (!ok(f, C) || f <= 0 || C <= 0) return null;
    return 1 / (2 * Math.PI * f * C);
  }
  // resonance frequency: f0 = 1/(2π√(LC))
  function resonance(L, C) {
    if (!ok(L, C) || L <= 0 || C <= 0) return null;
    return 1 / (2 * Math.PI * Math.sqrt(L * C));
  }
  // Series circuit on an rms voltage V. L = null or C = null leaves that part out.
  // state: 'ok', 'blocked' (steady voltage with a capacitor: I = 0) or 'short' (Z = 0: the ideal current has no limit).
  // phiDeg > 0: the voltage leads the current. Quantities without a meaning are null.
  function series({ V, f, R, L = null, C = null }) {
    if (!ok(V, f, R) || V < 0 || f < 0 || R < 0) return null;
    if (L !== null && (!ok(L) || L < 0)) return null;
    if (C !== null && (!ok(C) || C <= 0)) return null;
    const XL = L === null ? 0 : reactanceL(f, L);
    if (C !== null && f === 0) return { state: 'blocked', XL, XC: null, X: null, Z: null, I: 0, phiDeg: null, pf: null, P: 0, VR: 0, VL: 0, VC: V };
    const XC = C === null ? 0 : reactanceC(f, C);
    const X = Math.abs(XL - XC) < 1e-9 * Math.max(XL, XC, 1) ? 0 : XL - XC;
    const Z = Math.hypot(R, X);
    if (Z < 1e-9) return { state: 'short', XL, XC, X, Z: 0, I: null, phiDeg: null, pf: null, P: null, VR: null, VL: null, VC: null };
    const I = V / Z;
    return { state: 'ok', XL, XC, X, Z, I, phiDeg: Math.atan2(X, R) / DEG, pf: R / Z, P: I * I * R, VR: I * R, VL: I * XL, VC: I * XC };
  }

  return { MU0, flux, faradayEmf, inducedCharge, magnetCoil, motionalEmf, rail, rotatingRod, inductance, inducedByCurrent, inductorEnergy, solenoidL, solenoidM, transformer, lineLoss, generator, acSummary, peakFromRms, acValue, reactanceL, reactanceC, resonance, series };
});
