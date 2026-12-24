// Formulas used by the SSC Force page's labs and examples, checked by tests/ssc-force.test.mjs.
// Pure functions in SI units; right is positive. Impossible input (zero mass, negative time) gives null so a
// lab never shows NaN. Collisions, recoil and the pushed block reuse Newtonian from HSC Chapter 4.
// Works in the browser (window.SscForce) and in Node.
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.SscForce = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  const g = 9.8;            // m/s², used on the whole page
  const G = 6.673e-11;      // N m² kg⁻², the value printed in the NCTB books
  const num = x => typeof x === 'number' && Number.isFinite(x);
  const pos = x => num(x) && x > 0;
  const clean = x => (Math.abs(x) < 1e-12 ? 0 : x);

  // Surfaces of the opening lab: same push, different friction (approximate coefficients).
  const LANES = [
    { name: 'কার্পেট', mu: 0.4 }, { name: 'মসৃণ মেঝে', mu: 0.2 }, { name: 'বরফ', mu: 0.05 }, { name: 'ঘর্ষণ নেই', mu: 0 }
  ];
  // Surfaces of the friction lab: static and kinetic coefficients (approximate).
  const SURFACES = {
    wood: { name: 'কাঠের মেঝে', muS: 0.5, muK: 0.3 },
    concrete: { name: 'কংক্রিট', muS: 0.8, muK: 0.6 },
    ice: { name: 'বরফ', muS: 0.1, muK: 0.05 }
  };
  const WORLDS = [
    { id: 'moon', name: 'চাঁদ', g: 1.62 }, { id: 'mars', name: 'মঙ্গল', g: 3.71 },
    { id: 'earth', name: 'পৃথিবী', g: 9.8 }, { id: 'jupiter', name: 'বৃহস্পতি', g: 24.8 }
  ];

  // A puck launched at u on a level floor with friction μ, seen at time t. With μ = 0 it never stops (tStop, dStop null).
  function slide(u, mu, t) {
    if (!num(u) || u < 0 || !num(mu) || mu < 0 || !num(t) || t < 0) return null;
    if (mu === 0) return { x: u * t, v: u, a: 0, stopped: u === 0, tStop: null, dStop: null };
    const a = mu * g, tStop = u / a, q = Math.min(t, tStop);
    return { x: u * q - 0.5 * a * q * q, v: clean(Math.max(0, u - a * q)), a: -a, stopped: t >= tStop, tStop, dStop: (u * u) / (2 * a) };
  }

  // Two opposite pulls on mass m that starts at velocity u; state after time t.
  function twoForces(left, right, m, u, t) {
    if (!pos(m) || !num(left) || !num(right) || left < 0 || right < 0 || !num(u) || !num(t) || t < 0) return null;
    const net = right - left, a = net / m;
    return { net, a, v: u + a * t, x: u * t + 0.5 * a * t * t, balanced: net === 0 };
  }

  const kmhToMs = v => v / 3.6;
  const momentum = (m, v) => m * v;
  const kinetic = (m, v) => 0.5 * m * v * v;
  const force = (m, a) => m * a;
  const accel = (F, m) => (pos(m) ? F / m : null);
  // Average force that takes m from u to v in time t.
  const forceFromChange = (m, u, v, t) => (pos(m) && pos(t) ? (m * (v - u)) / t : null);
  // A passenger of mass m moving at kmh is stopped evenly in time t.
  function crash(m, kmh, t) {
    if (!pos(m) || !num(kmh) || kmh < 0 || !pos(t)) return null;
    const v = kmhToMs(kmh), p = m * v, F = p / t;
    return { v, p, F, times: F / (m * g), dist: (v * t) / 2 };
  }

  const gravity = (m1, m2, d) => (pos(m1) && pos(m2) && pos(d) ? (G * m1 * m2) / (d * d) : null);
  const surfaceG = (M, R) => (pos(M) && pos(R) ? (G * M) / (R * R) : null);
  const weight = (m, gHere = g) => (num(m) && m >= 0 && num(gHere) && gHere >= 0 ? m * gHere : null);

  return { g, G, LANES, SURFACES, WORLDS, slide, twoForces, kmhToMs, momentum, kinetic, force, accel, forceFromChange, crash, gravity, surfaceG, weight };
});
