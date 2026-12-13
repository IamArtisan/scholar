// Formulas used by the Periodic Motion page's labs and examples, checked by tests/periodic.test.mjs.
// Pure functions in SI units (m, s, kg, N/m, rad). Angles named "Deg" are in degrees.
// Works in the browser (window.Periodic) and in Node.
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.Periodic = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  const G = 9.8;
  const TAU = 2 * Math.PI;
  const DEG = Math.PI / 180;
  const clean = x => (Math.abs(x) < 1e-12 ? 0 : x);

  /* ---------- period, frequency, angular frequency ---------- */
  // ω = 2π/T = 2πf. Non-positive inputs give 0 instead of Infinity.
  const omegaFromPeriod = T => (T > 0 ? TAU / T : 0);
  const periodFromOmega = w => (w > 0 ? TAU / w : Infinity);
  const freqFromPeriod = T => (T > 0 ? 1 / T : 0);

  /* ---------- SHM: x = A sin(ωt + δ) ---------- */
  // Displacement, velocity and acceleration at time t, and the phase θ = ωt + δ (radians).
  function shm(A, w, delta, t) {
    const th = w * t + delta;
    const x = A * Math.sin(th);
    return { phase: th, x: clean(x), v: clean(A * w * Math.cos(th)), a: clean(-w * w * x) };
  }
  // Speed at displacement x: v = ω√(A² − x²). null if |x| > A (the body never gets there).
  function speedAt(A, w, x) {
    const d = A * A - x * x;
    if (d < -1e-12) return null;
    return w * Math.sqrt(Math.max(0, d));
  }
  // a = −ω²x
  const accelAt = (w, x) => clean(-w * w * x);
  const maxSpeed = (A, w) => A * w;
  const maxAccel = (A, w) => A * w * w;
  // Smallest t ≥ 0 at which x = A sin(ωt) first reaches x1 (0 ≤ x1 ≤ A), starting from the centre.
  function timeFromCentre(A, w, x1) {
    if (!(A > 0) || !(w > 0) || Math.abs(x1) > A) return null;
    return Math.asin(Math.abs(x1) / A) / w;
  }
  // Phase difference φ2 − φ1 reduced to (−π, π].
  function phaseDiff(phi1, phi2) {
    let d = (phi2 - phi1) % TAU;
    if (d <= -Math.PI) d += TAU;
    if (d > Math.PI) d -= TAU;
    return clean(d);
  }

  /* ---------- spring–mass ---------- */
  const springOmega = (m, k) => (m > 0 && k > 0 ? Math.sqrt(k / m) : 0);
  const springPeriod = (m, k) => (m > 0 && k > 0 ? TAU * Math.sqrt(m / k) : 0);
  // Vertical spring: static extension e = mg/k, so T = 2π√(e/g).
  const staticExtension = (m, k, g = G) => (k > 0 ? (m * g) / k : 0);
  const periodFromExtension = (e, g = G) => (e > 0 && g > 0 ? TAU * Math.sqrt(e / g) : 0);
  const seriesK = (k1, k2) => (k1 + k2 > 0 ? (k1 * k2) / (k1 + k2) : 0);
  const parallelK = (k1, k2) => k1 + k2;

  /* ---------- simple pendulum ---------- */
  const pendulumPeriod = (L, g = G) => (L > 0 && g > 0 ? TAU * Math.sqrt(L / g) : 0);
  const pendulumLength = (T, g = G) => (g * T * T) / (TAU * TAU);
  const gFromPendulum = (L, T) => (T > 0 ? (TAU * TAU * L) / (T * T) : 0);
  // Seconds pendulum: T = 2 s.
  const secondsLength = (g = G) => pendulumLength(2, g);
  // Arithmetic–geometric mean, used for the exact large-amplitude period.
  function agm(a, b) {
    for (let i = 0; i < 40 && Math.abs(a - b) > 1e-15 * a; i++) [a, b] = [(a + b) / 2, Math.sqrt(a * b)];
    return (a + b) / 2;
  }
  // Exact period for amplitude θ₀: T = T₀ / AGM(1, cos(θ₀/2)). θ₀ is clamped to [0°, 179°].
  function pendulumPeriodExact(L, g, theta0Deg) {
    const th = Math.min(Math.max(Math.abs(theta0Deg), 0), 179) * DEG;
    return pendulumPeriod(L, g) / agm(1, Math.cos(th / 2));
  }
  // How much longer the true period is than 2π√(L/g), in percent.
  function smallAngleError(theta0Deg) {
    return (1 / agm(1, Math.cos((Math.min(Math.abs(theta0Deg), 179) * DEG) / 2)) - 1) * 100;
  }
  // One RK4 step of the full pendulum equation θ'' = −(g/L) sin θ. Returns [θ, ω].
  function pendulumStep(theta, omega, dt, L, g = G) {
    const k = L > 0 ? g / L : 0;
    const f = (th, om) => [om, -k * Math.sin(th)];
    const [a1, b1] = f(theta, omega);
    const [a2, b2] = f(theta + (dt / 2) * a1, omega + (dt / 2) * b1);
    const [a3, b3] = f(theta + (dt / 2) * a2, omega + (dt / 2) * b2);
    const [a4, b4] = f(theta + dt * a3, omega + dt * b3);
    return [theta + (dt / 6) * (a1 + 2 * a2 + 2 * a3 + a4), omega + (dt / 6) * (b1 + 2 * b2 + 2 * b3 + b4)];
  }
  // A pendulum clock calibrated to period T0 that actually swings with period T: seconds gained (+) or lost (−) per day.
  const clockDrift = (T0, T, day = 86400) => (T > 0 ? day * (T0 / T - 1) : 0);

  /* ---------- energy ---------- */
  function energy(k, A, x) {
    const E = 0.5 * k * A * A, U = 0.5 * k * x * x;
    return { E, U, K: clean(Math.max(0, E - U)) };
  }
  // Displacement at which kinetic energy = n × potential energy: x = A/√(n + 1).
  const xWhereKisNtimesU = (A, n) => A / Math.sqrt(n + 1);

  /* ---------- damped and forced oscillation ---------- */
  // Released from x = A at rest, damping x'' + 2γx' + ω₀²x = 0.
  function damped(A, w0, gamma, t) {
    const g = Math.max(0, gamma);
    if (Math.abs(g - w0) <= 1e-9 * Math.max(1, w0)) return { type: 'critical', x: clean(A * Math.exp(-g * t) * (1 + g * t)) };
    if (g < w0) {
      const wd = Math.sqrt(w0 * w0 - g * g);
      return { type: 'under', wd, x: clean(A * Math.exp(-g * t) * (Math.cos(wd * t) + (g / wd) * Math.sin(wd * t))) };
    }
    const r = Math.sqrt(g * g - w0 * w0), s1 = -g + r, s2 = -g - r;
    return { type: 'over', x: clean((A * (s2 * Math.exp(s1 * t) - s1 * Math.exp(s2 * t))) / (s2 - s1)) };
  }
  // Envelope A₀e^(−γt) and the γ that halves the amplitude in time t½.
  const envelope = (A0, gamma, t) => A0 * Math.exp(-gamma * t);
  const gammaFromHalfLife = th => (th > 0 ? Math.LN2 / th : 0);
  // Steady-state amplitude of a driven oscillator relative to the static one: 1/√((1 − r²)² + (2ζr)²), r = ω/ω₀, ζ = γ/ω₀.
  function resonanceRatio(r, zeta) {
    const d = Math.sqrt((1 - r * r) ** 2 + (2 * zeta * r) ** 2);
    return d > 0 ? 1 / d : Infinity;
  }
  // Driving ratio of the amplitude peak (√(1 − 2ζ²), 0 if ζ ≥ 1/√2).
  const resonancePeak = zeta => (2 * zeta * zeta < 1 ? Math.sqrt(1 - 2 * zeta * zeta) : 0);

  return {
    G, omegaFromPeriod, periodFromOmega, freqFromPeriod,
    shm, speedAt, accelAt, maxSpeed, maxAccel, timeFromCentre, phaseDiff,
    springOmega, springPeriod, staticExtension, periodFromExtension, seriesK, parallelK,
    pendulumPeriod, pendulumLength, gFromPendulum, secondsLength, agm, pendulumPeriodExact, smallAngleError, pendulumStep, clockDrift,
    energy, xWhereKisNtimesU,
    damped, envelope, gammaFromHalfLife, resonanceRatio, resonancePeak
  };
});
