// Kinematics formulas used by the Dynamics chapter's labs and checked by tests/kinematics.test.mjs.
// Pure functions, SI units (m, s, m/s, m/s², rad), angles in degrees where named "Deg".
// Works in the browser (window.Kinematics) and in Node (require / import).
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.Kinematics = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  const G = 9.8;
  const DEG = Math.PI / 180;
  const EPS = 1e-12;
  const clean = x => (Math.abs(x) < 1e-12 ? 0 : x);

  /* ---------- straight line, constant acceleration ---------- */
  // Velocity and displacement after time t: v = u + at, s = ut + ½at².
  // distance is the path length, which differs from |s| when the body turns back (u and a of opposite sign).
  function uniform(u, a, t) {
    const v = u + a * t;
    const s = u * t + 0.5 * a * t * t;
    let distance = Math.abs(s);
    if (Math.abs(a) > EPS) {
      const tr = -u / a; // moment the velocity is zero
      if (tr > 0 && tr < t) {
        const sr = u * tr + 0.5 * a * tr * tr;
        distance = Math.abs(sr) + Math.abs(s - sr);
      }
    }
    return { v: clean(v), s: clean(s), distance: clean(distance) };
  }
  // v² = u² + 2as solved for v (≥ 0); null if the body never reaches s.
  function speedAfter(u, a, s) {
    const v2 = u * u + 2 * a * s;
    return v2 < -EPS ? null : Math.sqrt(Math.max(0, v2));
  }
  // Distance covered during the n-th second: s_n = u + a(2n − 1)/2.
  const nthSecond = (u, a, n) => u + (a * (2 * n - 1)) / 2;
  // Time and distance to stop from speed u under retardation a (a < 0). null if it never stops.
  function stopping(u, a) {
    if (!(a < 0) || u < 0) return null;
    return { t: -u / a, s: (-u * u) / (2 * a) };
  }
  // Average speed over two equal distances, and over two equal times.
  const avgSpeedEqualDistance = (v1, v2) => (v1 + v2 === 0 ? 0 : (2 * v1 * v2) / (v1 + v2));
  const avgSpeedEqualTime = (v1, v2) => (v1 + v2) / 2;

  /* ---------- free fall (up is positive for throws, g > 0) ---------- */
  const fallTime = (h, g = G) => Math.sqrt((2 * h) / g);
  const fallSpeed = (h, g = G) => Math.sqrt(2 * g * h);
  // Thrown straight up at u: time to the top, maximum height, time back to the start.
  const throwUp = (u, g = G) => ({ tUp: u / g, H: (u * u) / (2 * g), tTotal: (2 * u) / g });
  // Times at which a body thrown up at u is at height h (h = ut − ½gt²). [] if it never gets there.
  function timesAtHeight(u, h, g = G) {
    const d = u * u - 2 * g * h;
    if (d < -EPS) return [];
    const r = Math.sqrt(Math.max(0, d));
    const t1 = (u - r) / g, t2 = (u + r) / g;
    return [t1, t2].filter(t => t >= -EPS).map(clean).filter((t, i, a) => a.indexOf(t) === i);
  }

  /* ---------- projectile, launched from height h0 above the ground ---------- */
  function projectile(u, thetaDeg, h0 = 0, g = G) {
    const ux = clean(u * Math.cos(thetaDeg * DEG));
    const uy = clean(u * Math.sin(thetaDeg * DEG));
    const T = (uy + Math.sqrt(uy * uy + 2 * g * h0)) / g; // time to reach the ground
    const tTop = uy > 0 ? uy / g : 0;
    const H = h0 + (uy > 0 ? (uy * uy) / (2 * g) : 0);    // highest point above the ground
    const R = ux * T;                                      // horizontal distance to landing
    const vy = uy - g * T;
    const vLand = Math.hypot(ux, vy);
    const landAngleDeg = vLand === 0 ? 0 : Math.atan2(-vy, ux) / DEG; // below the horizontal
    return { ux, uy, T, tTop, H, R, vLand, landAngleDeg };
  }
  // Position and velocity t seconds after launch (y measured from the ground).
  function projectileAt(u, thetaDeg, t, h0 = 0, g = G) {
    const ux = u * Math.cos(thetaDeg * DEG), uy = u * Math.sin(thetaDeg * DEG);
    return { x: clean(ux * t), y: clean(h0 + uy * t - 0.5 * g * t * t), vx: clean(ux), vy: clean(uy - g * t) };
  }
  // Trajectory y(x) = h0 + x tanθ − gx² / (2u²cos²θ). null for a vertical launch.
  function trajectoryY(u, thetaDeg, x, h0 = 0, g = G) {
    const c = Math.cos(thetaDeg * DEG);
    if (Math.abs(c) < 1e-9 || u === 0) return null;
    return h0 + x * Math.tan(thetaDeg * DEG) - (g * x * x) / (2 * u * u * c * c);
  }
  const maxRange = (u, g = G) => (u * u) / g;
  // Launch angle (from the ground) at which the range equals the maximum height: tanθ = 4.
  const angleRangeEqualsHeightDeg = () => Math.atan(4) / DEG;

  /* ---------- circular motion ---------- */
  const rpmToOmega = n => (2 * Math.PI * n) / 60;
  // Uniform circular motion of radius r at angular speed ω (> 0).
  function circular(r, omega) {
    if (!(omega > 0) || !(r > 0)) return null;
    return { v: omega * r, a: omega * omega * r, T: (2 * Math.PI) / omega, f: omega / (2 * Math.PI) };
  }
  // Constant angular acceleration α from ω0: ω = ω0 + αt, θ = ω0t + ½αt².
  const angular = (omega0, alpha, t) => ({ omega: omega0 + alpha * t, theta: omega0 * t + 0.5 * alpha * t * t });

  /* ---------- relative velocity on a line ---------- */
  // Velocity of A as seen from B (same line, signed).
  const relative = (vA, vB) => vA - vB;
  // Time for two trains to pass each other completely.
  function crossingTime(L1, L2, v1, v2, opposite) {
    const vr = opposite ? v1 + v2 : Math.abs(v1 - v2);
    return vr === 0 ? null : (L1 + L2) / vr;
  }

  const kmhToMs = v => v / 3.6;

  return { G, uniform, speedAfter, nthSecond, stopping, avgSpeedEqualDistance, avgSpeedEqualTime,
    fallTime, fallSpeed, throwUp, timesAtHeight, projectile, projectileAt, trajectoryY, maxRange,
    angleRangeEqualsHeightDeg, rpmToOmega, circular, angular, relative, crossingTime, kmhToMs };
});
