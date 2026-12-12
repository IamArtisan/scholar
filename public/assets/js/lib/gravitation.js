// Gravitation formulas used by the Gravitation page's labs and examples, checked by tests/gravitation.test.mjs.
// Pure functions in SI units (m, kg, s, N, J); angles in degrees where named "Deg".
// Default Earth values: G = 6.67e-11 N m² kg⁻², M = 6e24 kg, R = 6.4e6 m, g = 9.8 m s⁻².
// Works in the browser (window.Gravitation) and in Node.
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.Gravitation = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  const G = 6.67e-11;
  const ME = 6e24, RE = 6.4e6, G0 = 9.8;
  const GM = G * ME;
  const MOON = { M: 7.4e22, R: 1.74e6, d: 3.84e8 };
  const DAY = 86400;
  const OMEGA_E = 2 * Math.PI / DAY;
  const DEG = Math.PI / 180;
  const TAU = 2 * Math.PI;
  const clean = x => (Math.abs(x) < 1e-12 ? 0 : x);
  const pos = x => Number.isFinite(x) && x > 0;

  /* ---------- Newton's law ---------- */
  // F = G m1 m2 / r². null when r ≤ 0 (the formula is for separated point masses or spheres).
  const force = (m1, m2, r) => (pos(r) ? G * m1 * m2 / (r * r) : null);
  // Point between masses M1 and M2 (distance d apart) where their pulls cancel; distance from M1.
  const nullPoint = (M1, M2, d) => (pos(M1) && pos(M2) && pos(d) ? d / (1 + Math.sqrt(M2 / M1)) : null);

  /* ---------- g and G ---------- */
  const gSurface = (M, R) => (pos(R) ? G * M / (R * R) : null);
  const massFromG = (g, R) => g * R * R / G;
  const densityFromG = (g, R) => (pos(R) ? 3 * g / (4 * Math.PI * G * R) : null);

  /* ---------- variation of g ---------- */
  // Height h above the surface: g_h = g R² / (R + h)². null for h < 0.
  const gHeight = (g, R, h) => (h >= 0 && pos(R) ? g * R * R / ((R + h) * (R + h)) : null);
  // Small-height approximation g_h ≈ g (1 − 2h/R).
  const gHeightApprox = (g, R, h) => g * (1 - 2 * h / R);
  // Depth d below the surface (uniform Earth): g_d = g (1 − d/R), 0 ≤ d ≤ R; zero at the centre.
  const gDepth = (g, R, d) => (d >= 0 && d <= R && pos(R) ? clean(g * (1 - d / R)) : null);
  // g at distance r from the centre: linear inside, inverse square outside.
  function gAt(g, R, r) {
    if (!(r >= 0) || !pos(R)) return null;
    return r < R ? clean(g * r / R) : g * R * R / (r * r);
  }
  // Height at which g falls to a fraction f of its surface value, and depth for the same fraction.
  const heightForFraction = (R, f) => (f > 0 && f <= 1 ? R * (1 / Math.sqrt(f) - 1) : null);
  const depthForFraction = (R, f) => (f >= 0 && f <= 1 ? R * (1 - f) : null);
  // Effect of rotation at latitude λ: g' = g − ω² R cos² λ (along the vertical, the usual HSC form).
  const gLatitude = (g, R, omega, latDeg) => clean(g - omega * omega * R * Math.cos(latDeg * DEG) ** 2);
  // Angular speed at which bodies on the equator would feel no weight: ω = √(g/R).
  const omegaWeightless = (g, R) => Math.sqrt(g / R);

  /* ---------- field and potential ---------- */
  // Field intensity E = GM/r² (N/kg) outside the body, GMr/R³ inside a uniform sphere.
  function field(M, R, r) {
    if (!(r >= 0) || !pos(R)) return null;
    return r < R ? clean(G * M * r / (R * R * R)) : G * M / (r * r);
  }
  // Potential V = −GM/r outside; inside a uniform sphere V = −GM(3R² − r²)/(2R³).
  function potential(M, R, r) {
    if (!(r >= 0) || !pos(R)) return null;
    return r < R ? -G * M * (3 * R * R - r * r) / (2 * R * R * R) : -G * M / r;
  }
  const potentialEnergy = (M, m, r) => (pos(r) ? -G * M * m / r : null);
  // Work needed to raise mass m from the surface to height h: GMm (1/R − 1/(R+h)).
  const liftWork = (M, R, m, h) => (h >= 0 && pos(R) ? G * M * m * (1 / R - 1 / (R + h)) : null);

  /* ---------- escape and orbits ---------- */
  const escapeSpeed = (M, R) => (pos(R) ? Math.sqrt(2 * G * M / R) : null);
  const escapeFromG = (g, R) => Math.sqrt(2 * g * R);
  // Highest point reached by a body thrown straight up from the surface at speed v (no air), using g and R:
  // v²/2 = gR²(1/R − 1/r)  ⇒  h = v²R / (2gR − v²). null when v ≥ √(2gR) (it escapes) or inputs are invalid.
  function riseHeight(g, R, v) {
    if (!pos(g) || !pos(R) || !(v >= 0)) return null;
    const den = 2 * g * R - v * v;
    return den > 1e-9 * 2 * g * R ? v * v * R / den : null;
  }
  const orbitalSpeed = (M, r) => (pos(r) ? Math.sqrt(G * M / r) : null);
  const orbitalPeriod = (M, r) => (pos(r) && pos(M) ? TAU * Math.sqrt(r * r * r / (G * M)) : null);
  // Satellite of mass m in a circular orbit of radius r.
  function satellite(M, r, m = 1) {
    if (!pos(r) || !pos(M)) return null;
    const v = Math.sqrt(G * M / r);
    return { v, T: TAU * r / v, omega: v / r, KE: G * M * m / (2 * r), PE: -G * M * m / r, E: -G * M * m / (2 * r), a: G * M / (r * r) };
  }
  // Orbit radius for a given period (geostationary: T = one day).
  const radiusForPeriod = (M, T) => (pos(T) && pos(M) ? Math.cbrt(G * M * T * T / (4 * Math.PI * Math.PI)) : null);
  // Kepler's third law: T2 = T1 (r2/r1)^1.5.
  const keplerPeriod = (T1, r1, r2) => (pos(r1) && r2 >= 0 ? T1 * Math.pow(r2 / r1, 1.5) : null);
  // Kepler's second law at the two ends of an ellipse: v_p r_p = v_a r_a.
  const apsisSpeed = (v1, r1, r2) => (pos(r2) ? v1 * r1 / r2 : null);
  // Vis-viva: speed at distance r on an orbit of semi-major axis a, v = √(μ (2/r − 1/a)). null where it is not real.
  function visViva(mu, r, a) {
    if (!pos(r) || !pos(a) || !pos(mu)) return null;
    const q = mu * (2 / r - 1 / a);
    return q >= 0 ? Math.sqrt(q) : null;
  }

  /* ---------- Newton's cannon: horizontal launch from radius r0 at speed v ---------- */
  // Conic r(θ) = p / (1 + e cos θ) with θ measured from the launch point (always an apsis).
  // kind: 'drop' (v = 0, straight down), 'crash' (hits the surface R), 'orbit' (closed, misses R), 'escape' (e ≥ 1).
  function launch(r0, v, R = RE, M = ME) {
    const mu = G * M;
    if (!pos(r0) || !(v >= 0)) return null;
    const vc = Math.sqrt(mu / r0), ve = Math.SQRT2 * vc;
    const E = v * v / 2 - mu / r0;
    if (v < 1e-6) return { kind: r0 > R ? 'drop' : 'crash', p: 0, e: -1, vc, ve, E, rMin: 0, rMax: r0, thetaHit: 0, a: r0 / 2, T: null };
    const p = r0 * r0 * v * v / mu;
    const e = clean(p / r0 - 1);
    const other = 1 - e > 1e-12 ? p / (1 - e) : Infinity; // r at θ = π
    const rMin = Math.min(r0, other), rMax = Math.max(r0, other);
    let kind, thetaHit = null;
    if (e >= 1 - 1e-12) kind = 'escape';
    else kind = 'orbit';
    if (rMin < R - 1e-6) {
      // first θ in (0, π] at which r falls to R: 1 + e cos θ = p/R
      const c = (p / R - 1) / e;
      thetaHit = e === 0 ? 0 : Math.acos(Math.max(-1, Math.min(1, c)));
      if (r0 <= R + 1e-6 && e < 0) thetaHit = 0;
      kind = 'crash';
    }
    const a = e < 1 ? p / (1 - e * e) : null;
    const T = a ? TAU * Math.sqrt(a * a * a / mu) : null;
    return { kind, p, e, vc, ve, E, rMin, rMax: kind === 'escape' ? Infinity : rMax, thetaHit, a, T };
  }
  // Radius at angle θ on that conic; null where the conic does not reach (hyperbola branch end).
  function conicR(p, e, theta) {
    const d = 1 + e * Math.cos(theta);
    return d > 1e-9 ? p / d : null;
  }

  /* ---------- Kepler orbit in time ---------- */
  // Solve Kepler's equation M = E − e sin E (0 ≤ e < 1) by Newton's method.
  function eccentricAnomaly(Mean, e) {
    const Mn = ((Mean % TAU) + TAU) % TAU;
    let E = e < 0.8 ? Mn : Math.PI;
    for (let i = 0; i < 50; i++) {
      const dE = (E - e * Math.sin(E) - Mn) / (1 - e * Math.cos(E));
      E -= dE;
      if (Math.abs(dE) < 1e-13) break;
    }
    return E;
  }
  // Position on an ellipse (semi-major axis a, eccentricity e, Sun at the focus) at time fraction f of a period.
  // θ is the true anomaly from perihelion; x, y with the Sun at the origin and perihelion on +x.
  function keplerAt(a, e, f) {
    const E = eccentricAnomaly(TAU * f, e);
    const x = a * (Math.cos(E) - e), y = a * Math.sqrt(1 - e * e) * Math.sin(E);
    return { E, x: clean(x), y: clean(y), r: Math.hypot(x, y), theta: Math.atan2(y, x) };
  }
  // Area swept from perihelion between time fractions f1 and f2 equals πab (f2 − f1) (second law).
  const sweptArea = (a, e, f1, f2) => Math.PI * a * a * Math.sqrt(1 - e * e) * (f2 - f1);
  // Speed ratio perihelion/aphelion = (1 + e)/(1 − e).
  const perihelionRatio = e => (e < 1 ? (1 + e) / (1 - e) : null);

  /* ---------- display helper ---------- */
  // Mantissa and exponent for scientific notation, rounded to d decimals (9.996e3 → 1.00 × 10⁴).
  function sci(x, d = 2) {
    if (!Number.isFinite(x)) return null;
    if (x === 0) return { m: 0, e: 0 };
    let e = Math.floor(Math.log10(Math.abs(x)));
    let m = +(x / Math.pow(10, e)).toFixed(d);
    if (Math.abs(m) >= 10) { m = +(m / 10).toFixed(d); e += 1; }
    return { m, e };
  }

  return { G, ME, RE, G0, GM, MOON, DAY, OMEGA_E,
    force, nullPoint, gSurface, massFromG, densityFromG,
    gHeight, gHeightApprox, gDepth, gAt, heightForFraction, depthForFraction, gLatitude, omegaWeightless,
    field, potential, potentialEnergy, liftWork,
    escapeSpeed, escapeFromG, riseHeight, orbitalSpeed, orbitalPeriod, satellite, radiusForPeriod, keplerPeriod, apsisSpeed, visViva,
    launch, conicR, eccentricAnomaly, keplerAt, sweptArea, perihelionRatio, sci };
});
