// Formulas used by the Atomic Model and Nuclear Physics page's labs and examples, checked by tests/atomic-nuclear.test.mjs.
// Pure functions. Units are in the names or comments: energies in eV (atom) or MeV (nucleus), masses in u, wavelengths in m.
// Functions return null instead of NaN / Infinity when an input makes the answer undefined, so the page can show "—".
// Works in the browser (window.AtomicNuclear) and in Node.
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.AtomicNuclear = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  // rounded as in the textbook
  const C = 3e8, H = 6.63e-34, QE = 1.6e-19, ME = 9.11e-31;
  const RYD = 1.097e7;      // Rydberg constant, 1/m
  const E1 = 13.6;          // ionisation energy of hydrogen, eV
  const A0 = 0.53e-10;      // Bohr radius, m
  const V1 = 2.19e6;        // speed in hydrogen's first orbit, m/s
  const KE2 = 1.44;         // e²/4πε0 in MeV fm
  const MH = 1.007825, MN = 1.008665; // hydrogen atom and neutron, u
  const U_MEV = 931.5, U_KG = 1.66e-27;
  const R0 = 1.2;           // nuclear radius constant, fm
  const NA = 6.02e23, YEAR = 365.25 * 86400;
  const num = x => Number.isFinite(x);
  const pos = x => num(x) && x > 0;
  const level = n => Number.isInteger(n) && n >= 1;

  /* ---------- Rutherford scattering of an alpha particle (2e) by a fixed point nucleus Ze ---------- */
  // head-on closest approach, fm: K = 2Ze²/4πε0 r
  const closest = (Z, K) => (pos(Z) && pos(K) ? (2 * Z * KE2) / K : null);
  // closest approach for impact parameter b (fm)
  const closestAt = (Z, K, b) => { const D = closest(Z, K); return D === null || !num(b) ? null : D / 2 + Math.hypot(D / 2, b); };
  // deflection in degrees: tan(θ/2) = D/2b; b = 0 turns straight back
  const scatterAngle = (Z, K, b) => { const D = closest(Z, K); return D === null || !num(b) ? null : (2 * Math.atan2(D / 2, Math.abs(b)) * 180) / Math.PI; };
  // Path as [x, y] in fm, nucleus at the origin, particle coming from x = −∞ at height b, kept while r <= rMax.
  // Orbit equation: 1/r = sinφ/b − D(1 − cosφ)/2b², φ measured from the −x direction.
  function path(Z, K, b, rMax, n = 160) {
    const D = closest(Z, K);
    if (D === null || !num(b) || !pos(rMax)) return null;
    const s = b < 0 ? -1 : 1, q = Math.abs(b);
    if (q < 1e-6) return D < rMax ? [[-rMax, 0], [-D, 0], [-rMax, 0]] : [];
    const end = 2 * Math.atan((2 * q) / D), out = [];
    for (let i = 1; i < n; i++) {
      const f = (end * i) / n, u = Math.sin(f) / q - (D * (1 - Math.cos(f))) / (2 * q * q);
      if (u > 1 / rMax) out.push([-Math.cos(f) / u, (s * Math.sin(f)) / u]);
    }
    return out;
  }

  /* ---------- Bohr model of a one-electron atom with nuclear charge Z ---------- */
  const radius = (n, Z = 1) => (level(n) && pos(Z) ? (A0 * n * n) / Z : null);
  const speed = (n, Z = 1) => (level(n) && pos(Z) ? (V1 * Z) / n : null);
  const energy = (n, Z = 1) => (level(n) && pos(Z) ? (-E1 * Z * Z) / (n * n) : null); // eV
  const angularMomentum = n => (level(n) ? (n * H) / (2 * Math.PI) : null);
  // photon of a jump ni -> nf. type: 'emit', 'absorb' or 'none' (same level: no photon, lambda null)
  function transition(ni, nf, Z = 1) {
    if (!level(ni) || !level(nf) || !pos(Z)) return null;
    const dE = Math.abs(energy(ni, Z) - energy(nf, Z));
    if (ni === nf) return { type: 'none', dE: 0, lambda: null, f: null, series: null };
    const lo = Math.min(ni, nf), hi = Math.max(ni, nf);
    const lambda = 1 / (RYD * Z * Z * (1 / (lo * lo) - 1 / (hi * hi)));
    return { type: ni > nf ? 'emit' : 'absorb', dE, lambda, f: C / lambda, series: lo };
  }
  const seriesLimit = (n, Z = 1) => (level(n) && pos(Z) ? (n * n) / (RYD * Z * Z) : null);
  // number of different lines when many atoms fall from level n to the ground state
  const lineCount = n => (level(n) ? (n * (n - 1)) / 2 : null);
  // 'uv' below 380 nm, 'visible' to 750 nm, 'ir' above
  const region = lambda => (!pos(lambda) ? null : lambda < 380e-9 ? 'uv' : lambda <= 750e-9 ? 'visible' : 'ir');

  /* ---------- nucleus ---------- */
  const nuclearRadius = A => (pos(A) ? R0 * Math.cbrt(A) : null); // fm
  const nuclearDensity = () => (3 * U_KG) / (4 * Math.PI * Math.pow(R0 * 1e-15, 3)); // kg/m³, the same for every A
  // atomic mass M, so the electrons of Z hydrogen atoms cancel those of the atom
  const massDefect = (Z, A, M) => (num(Z) && num(A) && num(M) && Z >= 0 && A >= Z && A >= 1 ? Z * MH + (A - Z) * MN - M : null);
  const binding = (Z, A, M) => { const d = massDefect(Z, A, M); return d === null ? null : d * U_MEV; };
  const bindingPer = (Z, A, M) => { const b = binding(Z, A, M); return b === null ? null : b / A; };
  const qValue = (before, after) => (before.concat(after).every(num) ? (before.reduce((s, m) => s + m, 0) - after.reduce((s, m) => s + m, 0)) * U_MEV : null);
  // [symbol, Z, A, atomic mass in u]
  const NUCLIDES = [
    ['H', 1, 2, 2.014102], ['H', 1, 3, 3.016049], ['He', 2, 3, 3.016029], ['He', 2, 4, 4.002602], ['Li', 3, 6, 6.015123], ['Li', 3, 7, 7.016003],
    ['Be', 4, 9, 9.012183], ['B', 5, 11, 11.009305], ['C', 6, 12, 12], ['N', 7, 14, 14.003074], ['O', 8, 16, 15.994915], ['F', 9, 19, 18.998403],
    ['Ne', 10, 20, 19.99244], ['Mg', 12, 24, 23.985042], ['Al', 13, 27, 26.981538], ['Si', 14, 28, 27.976927], ['S', 16, 32, 31.972071], ['Ca', 20, 40, 39.962591],
    ['Fe', 26, 56, 55.934936], ['Ni', 28, 62, 61.928345], ['Kr', 36, 84, 83.911498], ['Sr', 38, 88, 87.905612], ['Zr', 40, 90, 89.904699], ['Ag', 47, 107, 106.905092],
    ['Sn', 50, 120, 119.902202], ['I', 53, 127, 126.904472], ['Ba', 56, 138, 137.905247], ['Au', 79, 197, 196.96657], ['Pb', 82, 208, 207.976652], ['Bi', 83, 209, 208.980399],
    ['U', 92, 235, 235.04393], ['U', 92, 238, 238.050788]
  ];

  /* ---------- radioactivity ---------- */
  // nucleus left after a alpha and b beta-minus decays
  function daughter(Z, A, a, b) {
    const z = Z - 2 * a + b, m = A - 4 * a;
    return m >= 1 && z >= 0 && z <= m ? { Z: z, A: m } : null;
  }
  // how many alpha and beta-minus decays lead from one nucleus to another; null when none can
  function decayCount(Z1, A1, Z2, A2) {
    const a = (A1 - A2) / 4, b = Z2 - Z1 + 2 * a;
    return Number.isInteger(a) && a >= 0 && Number.isInteger(b) && b >= 0 ? { alpha: a, beta: b } : null;
  }
  // main path of the uranium-238 series: [symbol, Z, A, half-life in seconds or null if stable, decay that comes next]
  const MIN = 60, DAY = 86400;
  const U_SERIES = [
    ['U', 92, 238, 4.47e9 * YEAR, 'a'], ['Th', 90, 234, 24.1 * DAY, 'b'], ['Pa', 91, 234, 1.17 * MIN, 'b'], ['U', 92, 234, 2.45e5 * YEAR, 'a'],
    ['Th', 90, 230, 7.54e4 * YEAR, 'a'], ['Ra', 88, 226, 1600 * YEAR, 'a'], ['Rn', 86, 222, 3.82 * DAY, 'a'], ['Po', 84, 218, 3.1 * MIN, 'a'],
    ['Pb', 82, 214, 27 * MIN, 'b'], ['Bi', 83, 214, 19.9 * MIN, 'b'], ['Po', 84, 214, 1.64e-4, 'a'], ['Pb', 82, 210, 22.2 * YEAR, 'b'],
    ['Bi', 83, 210, 5.01 * DAY, 'b'], ['Po', 84, 210, 138 * DAY, 'a'], ['Pb', 82, 206, null, null]
  ];
  // t and T (half-life) in the same unit
  const decayConstant = T => (pos(T) ? Math.LN2 / T : null);
  const meanLife = T => (pos(T) ? T / Math.LN2 : null);
  const remaining = (t, T) => (pos(T) && num(t) && t >= 0 ? Math.pow(2, -t / T) : null);
  const age = (fraction, T) => (pos(T) && fraction > 0 && fraction <= 1 ? Math.abs(T * Math.log2(fraction)) : null);
  const halfLifeFrom = (fraction, t) => (pos(t) && fraction > 0 && fraction < 1 ? t / -Math.log2(fraction) : null);
  const activity = (T, N) => (pos(T) && num(N) && N >= 0 ? (Math.LN2 / T) * N : null); // T in s -> Bq
  const nucleiIn = (grams, molar) => (num(grams) && grams >= 0 && pos(molar) ? (grams / molar) * NA : null);
  // seeded random numbers in [0, 1): the same seed always gives the same sample (mulberry32)
  function rng(seed) {
    let a = seed >>> 0;
    return () => {
      a = (a + 0x6d2b79f5) >>> 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  // Moment at which each of n nuclei decays, in half-lives: t = −log2(1 − u)
  function decayTimes(n, seed) {
    if (!Number.isInteger(n) || n < 0) return null;
    const r = rng(seed);
    return Array.from({ length: n }, () => Math.abs(Math.log2(1 - r())));
  }
  const alive = (times, t) => times.reduce((s, x) => s + (x > t ? 1 : 0), 0);

  /* ---------- chain reaction and power ---------- */
  // neutrons in generation g when each fission leads to k more on average
  const chain = (n0, k, g) => (num(n0) && n0 >= 0 && num(k) && k >= 0 && g >= 0 ? n0 * Math.pow(k, g) : null);
  const chainTotal = (n0, k, g) => { let s = 0; for (let i = 0; i <= g; i++) s += chain(n0, k, i); return s; };
  // fissions per second for a power in W at mev MeV each
  const fissionRate = (P, mev = 200) => (num(P) && P >= 0 && pos(mev) ? P / (mev * 1e6 * QE) : null);

  return {
    C, H, QE, ME, RYD, E1, A0, V1, KE2, MH, MN, U_MEV, U_KG, R0, NA, YEAR, NUCLIDES, U_SERIES,
    closest, closestAt, scatterAngle, path,
    radius, speed, energy, angularMomentum, transition, seriesLimit, lineCount, region,
    nuclearRadius, nuclearDensity, massDefect, binding, bindingPer, qValue,
    daughter, decayCount, decayConstant, meanLife, remaining, age, halfLifeFrom, activity, nucleiIn, decayTimes, alive,
    chain, chainTotal, fissionRate
  };
});
