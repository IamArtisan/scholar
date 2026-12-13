// Formulas used by the How GPS works page's labs and examples, checked by tests/gps.test.mjs.
// Pure functions. SI units unless the name says otherwise; the 2D trilateration helpers work in any one
// length unit (the page uses km) as long as positions and ranges share it.
// Works in the browser (window.Gps) and in Node.
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.Gps = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  const C = 299792458;        // speed of light, m/s
  const GM = 3.986004418e14;  // Earth's gravitational parameter, m³/s²
  const RE = 6.371e6;         // mean Earth radius, m
  const R_GPS = 2.656e7;      // GPS orbit radius (about 20,200 km altitude), m
  const DAY = 86400;          // s
  const EPS = 1e-9;
  const clean = x => (Math.abs(x) < 1e-12 ? 0 : x);

  /* ---------- timing ---------- */
  // Distance a radio signal covers in time dt: d = c·Δt.
  const distance = (dt, c = C) => c * dt;
  // Travel time over distance d: Δt = d / c.
  const delay = (d, c = C) => d / c;
  // A receiver clock that is off by dt makes every range wrong by c·dt (1 µs ≈ 300 m).
  const rangeError = (dt, c = C) => c * Math.abs(dt);

  /* ---------- 2D trilateration ---------- */
  const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
  // Ranges a receiver at pos would measure to each satellite if its clock adds a bias of s (length units).
  const pseudoranges = (sats, pos, s = 0) => sats.map(q => dist(q, pos) + s);
  // Subtracting circle 1 from circles 2 and 3 leaves two straight lines a·x + b·y = k (returned for the work panel).
  function lines(sats, r) {
    const [p1, p2, p3] = sats;
    const K = q => q.x * q.x + q.y * q.y;
    const row = (q, rq) => ({ a: 2 * (q.x - p1.x), b: 2 * (q.y - p1.y), k: (K(q) - K(p1)) - (rq * rq - r[0] * r[0]), d: 2 * (rq - r[0]) });
    return [row(p2, r[1]), row(p3, r[2])];
  }
  // Solves a1 x + b1 y = k1, a2 x + b2 y = k2. null if the lines are (nearly) parallel.
  function solve2(l1, l2, scale = 1) {
    const det = l1.a * l2.b - l2.a * l1.b;
    if (Math.abs(det) < 1e-6 * scale * scale) return null;
    return { x: (l1.k * l2.b - l2.k * l1.b) / det, y: (l1.a * l2.k - l2.a * l1.k) / det, det };
  }
  const spread = sats => Math.max(1e-9, ...sats.map(q => Math.max(Math.abs(q.x - sats[0].x), Math.abs(q.y - sats[0].y))));
  // Position from three satellites and their measured ranges, ignoring any clock error.
  // null when the satellites lie (nearly) on one line: then the two lines are parallel.
  function trilaterate(sats, r) {
    if (sats.length !== 3 || r.length !== 3 || r.some(v => !Number.isFinite(v))) return null;
    const [l1, l2] = lines(sats, r);
    const s = solve2(l1, l2, spread(sats));
    return s ? { x: clean(s.x), y: clean(s.y), det: s.det } : null;
  }
  // Position AND clock bias s (same length unit) from three pseudoranges in 2D: three unknowns, three equations.
  // x and y come out linear in s; putting them back in circle 1 gives a quadratic in s. null if there is no solution.
  // (Real receivers avoid the two-root ambiguity with a spare satellite or their last known position.)
  function solveWithClock(sats, r) {
    if (sats.length !== 3 || r.length !== 3 || r.some(v => !Number.isFinite(v))) return null;
    const [l1, l2] = lines(sats, r);
    const sc = spread(sats);
    const s0 = solve2(l1, l2, sc);
    const s1 = solve2({ a: l1.a, b: l1.b, k: l1.d }, { a: l2.a, b: l2.b, k: l2.d }, sc);
    if (!s0 || !s1) return null;
    const p1 = sats[0], dx = s0.x - p1.x, dy = s0.y - p1.y;
    const A = s1.x * s1.x + s1.y * s1.y - 1;
    const B = 2 * (dx * s1.x + dy * s1.y + r[0]);
    const Cq = dx * dx + dy * dy - r[0] * r[0];
    let roots;
    if (Math.abs(A) < 1e-12) {
      if (Math.abs(B) < 1e-12) return null;
      roots = [-Cq / B];
    } else {
      let D = B * B - 4 * A * Cq;
      if (D < 0 && D > -1e-9 * (B * B + Math.abs(4 * A * Cq) + 1)) D = 0;
      if (D < 0) return null;
      const q = -0.5 * (B + Math.sign(B || 1) * Math.sqrt(D)); // stable form
      roots = [q / A, q !== 0 ? Cq / q : q / A];
    }
    // Each root is an exact solution of the three equations, so sometimes two positions fit. A root that
    // makes some true range negative (s bigger than a measured range) is ruled out; of the rest we keep the
    // smaller clock bias, because a receiver clock is nearly right, and return the other one as alt.
    const cand = roots.filter(Number.isFinite).map(s => ({ x: clean(s0.x + s1.x * s), y: clean(s0.y + s1.y * s), s: clean(s) }))
      .filter(c => r.every(v => v - c.s > -1e-9))
      .sort((u, v) => Math.abs(u.s) - Math.abs(v.s));
    if (!cand.length) return null;
    const alt = cand[1] && Math.hypot(cand[1].x - cand[0].x, cand[1].y - cand[0].y) > 1e-6 ? cand[1] : null;
    return { x: cand[0].x, y: cand[0].y, s: cand[0].s, alt };
  }
  // Dilution of precision in 2D: how much the satellite geometry magnifies range errors into position error.
  // withClock adds the clock column. null if the geometry can't fix a position (receiver on a satellite,
  // satellites in a line as seen from the receiver).
  function dop(sats, pos, withClock = false) {
    const G = [];
    for (const q of sats) {
      const d = dist(q, pos);
      if (d < EPS) return null;
      const row = [(pos.x - q.x) / d, (pos.y - q.y) / d];
      if (withClock) row.push(1);
      G.push(row);
    }
    const n = G[0].length;
    const M = [];
    for (let i = 0; i < n; i++) { M.push([]); for (let j = 0; j < n; j++) M[i].push(G.reduce((t, g) => t + g[i] * g[j], 0)); }
    const Q = invert(M);
    if (!Q) return null;
    const h = Q[0][0] + Q[1][1];
    if (!(h >= 0) || !Number.isFinite(h)) return null;
    return Math.sqrt(h);
  }
  // Rough position error: the range error times the geometry factor (σ_pos ≈ DOP × σ_range).
  const posError = (d, sigma) => (d == null || !Number.isFinite(d) ? null : d * Math.abs(sigma));
  // Gauss-Jordan inverse of a small square matrix; null if singular.
  function invert(M) {
    const n = M.length, A = M.map((r, i) => r.concat(Array.from({ length: n }, (_, j) => (i === j ? 1 : 0))));
    for (let c = 0; c < n; c++) {
      let piv = c;
      for (let r = c + 1; r < n; r++) if (Math.abs(A[r][c]) > Math.abs(A[piv][c])) piv = r;
      if (Math.abs(A[piv][c]) < 1e-9) return null;
      [A[c], A[piv]] = [A[piv], A[c]];
      const v = A[c][c];
      for (let j = 0; j < 2 * n; j++) A[c][j] /= v;
      for (let r = 0; r < n; r++) if (r !== c) { const f = A[r][c]; for (let j = 0; j < 2 * n; j++) A[r][j] -= f * A[c][j]; }
    }
    return A.map(r => r.slice(n));
  }

  /* ---------- orbit ---------- */
  // Circular orbit of radius r (from Earth's centre): gravity supplies the centripetal force, GMm/r² = mv²/r.
  function orbit(r, gm = GM) {
    if (!(r > 0)) return null;
    const v = Math.sqrt(gm / r);
    return { v, T: 2 * Math.PI * r / v, alt: r - RE };
  }

  /* ---------- relativity (weak-field, circular orbit, compared with a clock on the ground) ---------- */
  // Fractional rate differences: gr > 0 (higher up, weaker gravity, clock runs fast), sr < 0 (moving clock runs slow).
  function relativity(r) {
    if (!(r > 0)) return null;
    const o = orbit(r);
    const gr = GM / (C * C) * (1 / RE - 1 / r);
    const sr = -(o.v * o.v) / (2 * C * C);
    return { gr, sr, net: gr + sr, v: o.v };
  }
  // The same in microseconds gained per day, and the range error that drift would cause after `days` days (m).
  function driftPerDay(r, days = 1) {
    const q = relativity(r);
    if (!q) return null;
    const us = x => x * DAY * 1e6;
    const net = us(q.net);
    return { gr: us(q.gr), sr: us(q.sr), net, error: Math.abs(q.net) * DAY * days * C };
  }
  // Radius where the two effects cancel: GM/c²(1/RE − 1/r) = GM/(2c²r)  ⇒  r = 1.5 RE.
  const balanceRadius = () => 1.5 * RE;

  /* ---------- map ---------- */
  // Length of one degree of latitude (or of longitude at the equator): 2πR/360 ≈ 111 km.
  const degToMeters = deg => deg * 2 * Math.PI * RE / 360;
  // One degree of longitude shrinks by cos(latitude).
  const lonDegToMeters = (deg, latDeg) => degToMeters(deg) * Math.cos(latDeg * Math.PI / 180);

  /* ---------- seeded random numbers (tests and any demo shuffles) ---------- */
  // n numbers in [0, 1) from a fixed seed (mulberry32), so every run sees the same sequence.
  function randoms(seed, n) {
    let a = seed >>> 0;
    const out = [];
    for (let i = 0; i < n; i++) {
      a = (a + 0x6D2B79F5) >>> 0; let t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      out.push(((t ^ (t >>> 14)) >>> 0) / 4294967296);
    }
    return out;
  }

  return { C, GM, RE, R_GPS, DAY, distance, delay, rangeError, pseudoranges, lines, trilaterate, solveWithClock, dop, posError, invert,
    orbit, relativity, driftPerDay, balanceRadius, degToMeters, lonDegToMeters, randoms };
});
