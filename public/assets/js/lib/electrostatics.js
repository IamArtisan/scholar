// Formulas used by the Static Electricity page's labs and examples, checked by tests/electrostatics.test.mjs.
// Pure functions in SI units (C, m, N, V, F, J) unless a name says otherwise. k = 9 × 10⁹ N m² C⁻² as in
// HSC textbooks; EPS0 = 8.854 × 10⁻¹² F m⁻¹. Anything undefined (r = 0, division by zero) returns null,
// never NaN or Infinity. Works in the browser (window.Electrostatics) and in Node.
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.Electrostatics = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  const K = 9e9;
  const EPS0 = 8.854e-12;
  const E_CHARGE = 1.6e-19;
  const EPS = 1e-12;
  const ok = x => typeof x === 'number' && Number.isFinite(x);
  const clean = x => (Math.abs(x) < 1e-300 ? 0 : x);

  /* ---------- charge ---------- */
  // number of electrons in a charge q (q = ne)
  const electrons = q => (ok(q) ? Math.abs(q) / E_CHARGE : null);

  /* ---------- Coulomb's law, point charge ---------- */
  // Signed force: > 0 repulsion, < 0 attraction. kr = relative permittivity (dielectric constant) of the medium.
  function coulomb(q1, q2, r, kr = 1) {
    if (!ok(q1) || !ok(q2) || !ok(r) || !ok(kr) || r <= 0 || kr <= 0) return null;
    return clean((K * q1 * q2) / (kr * r * r));
  }
  // Field and potential of a point charge at distance r (signed: E > 0 points away from the charge).
  function pointField(q, r, kr = 1) {
    if (!ok(q) || !ok(r) || r <= 0 || !(kr > 0)) return null;
    return clean((K * q) / (kr * r * r));
  }
  function pointPotential(q, r, kr = 1) {
    if (!ok(q) || !ok(r) || r <= 0 || !(kr > 0)) return null;
    return clean((K * q) / (kr * r));
  }
  // Potential energy of a pair, and work to move q from potential Va to Vb (W = q(Vb − Va), done by an outside agent).
  const pairEnergy = (q1, q2, r) => { const V = pointPotential(q2, r); return V === null || !ok(q1) ? null : clean(q1 * V); };
  const workMove = (q, Va, Vb) => (ok(q) && ok(Va) && ok(Vb) ? clean(q * (Vb - Va)) : null);

  /* ---------- superposition for a set of point charges [{x, y, q}] ---------- */
  // Field at (x, y). null on top of a non-zero charge (closer than rMin).
  function fieldAt(charges, x, y, k = K, rMin = 1e-9) {
    let Ex = 0, Ey = 0;
    for (const c of charges || []) {
      if (!c || !ok(c.q) || c.q === 0) continue;
      const dx = x - c.x, dy = y - c.y, r2 = dx * dx + dy * dy;
      if (r2 < rMin * rMin) return null;
      const r = Math.sqrt(r2), f = (k * c.q) / (r2 * r);
      Ex += f * dx; Ey += f * dy;
    }
    return { Ex: clean(Ex), Ey: clean(Ey), E: clean(Math.hypot(Ex, Ey)) };
  }
  function potentialAt(charges, x, y, k = K, rMin = 1e-9) {
    let V = 0;
    for (const c of charges || []) {
      if (!c || !ok(c.q) || c.q === 0) continue;
      const r = Math.hypot(x - c.x, y - c.y);
      if (r < rMin) return null;
      V += (k * c.q) / r;
    }
    return clean(V);
  }
  // Point on the line through two charges q1 (at 0) and q2 (at d) where the field is zero, as a distance from q1
  // (negative = on the far side of q1). null when there is none (equal and opposite charges, d ≤ 0, a zero charge).
  function nullPoint(q1, q2, d) {
    if (!ok(q1) || !ok(q2) || !ok(d) || d <= 0 || q1 === 0 || q2 === 0) return null;
    const s = Math.sqrt(Math.abs(q2 / q1));
    if (q1 * q2 > 0) return d / (1 + s);              // like charges: between them
    if (Math.abs(s - 1) < 1e-12) return null;          // equal and opposite (dipole): only at infinity
    return d / (1 - s);                                // unlike: outside, beside the smaller charge
  }

  /* ---------- field lines ---------- */
  // Follows a line from (x0, y0) along the field (dir = +1) or against it (dir = −1) with midpoint steps of length step.
  // Stops on leaving the box [x0, y0, x1, y1], within stopR of a charge (end = its index), where the field vanishes,
  // or after maxSteps. Works in any units; only directions are used.
  function traceLine(charges, x0, y0, dir = 1, opt = {}) {
    const step = opt.step || 4, maxSteps = opt.maxSteps || 500, stopR = opt.stopR || 5;
    const box = opt.box || [-Infinity, -Infinity, Infinity, Infinity];
    const live = (charges || []).filter(c => c && ok(c.q) && c.q !== 0);
    const pts = [[x0, y0]];
    let x = x0, y = y0, end = -1;
    const dirAt = (px, py) => {
      const f = fieldAt(live, px, py, 1, 1e-6);
      if (!f || f.E < 1e-14) return null;
      return [(dir * f.Ex) / f.E, (dir * f.Ey) / f.E];
    };
    for (let i = 0; i < maxSteps; i++) {
      const d1 = dirAt(x, y); if (!d1) break;
      const d2 = dirAt(x + (d1[0] * step) / 2, y + (d1[1] * step) / 2); if (!d2) break;
      x += d2[0] * step; y += d2[1] * step;
      pts.push([x, y]);
      if (x < box[0] || y < box[1] || x > box[2] || y > box[3]) break;
      const hit = (charges || []).findIndex(c => c && ok(c.q) && c.q !== 0 && Math.hypot(x - c.x, y - c.y) < stopR);
      if (hit >= 0 && i > 1) { end = hit; break; }
    }
    return { pts, end };
  }
  // Lines for the whole set: n ≈ perUnit × |q| lines start around each positive charge (along E), and around each
  // negative charge (against E); lines from a negative charge that end on a positive one are dropped as duplicates.
  function fieldLines(charges, opt = {}) {
    const perUnit = opt.perUnit || 4, seedR = opt.seedR || 8, maxLines = opt.maxLines || 24;
    const out = [];
    const list = charges || [];
    const hasPos = list.some(c => c && c.q > 0);
    list.forEach((c, i) => {
      if (!c || !ok(c.q) || c.q === 0) return;
      const n = Math.max(1, Math.min(maxLines, Math.round(perUnit * Math.abs(c.q))));
      const dir = c.q > 0 ? 1 : -1;
      for (let j = 0; j < n; j++) {
        const a = ((j + 0.5) / n) * 2 * Math.PI;
        const ln = traceLine(list, c.x + seedR * Math.cos(a), c.y + seedR * Math.sin(a), dir, opt);
        if (dir < 0 && hasPos && ln.end >= 0 && list[ln.end].q > 0) continue;
        out.push({ from: i, dir, pts: ln.pts, end: ln.end });
      }
    });
    return out;
  }

  /* ---------- dipole (charges ±q, separation 2a) ---------- */
  const dipoleMoment = (q, sep) => (ok(q) && ok(sep) && sep >= 0 ? Math.abs(q) * sep : null);
  // Exact field on the axis at distance r from the centre (r > a), and on the perpendicular bisector.
  function dipoleAxial(q, a, r) {
    if (!ok(q) || !ok(a) || !ok(r) || a < 0 || r <= a) return null;
    return clean(K * Math.abs(q) * (1 / ((r - a) * (r - a)) - 1 / ((r + a) * (r + a))));
  }
  function dipoleEquatorial(q, a, r) {
    if (!ok(q) || !ok(a) || !ok(r) || a < 0 || r < 0 || (r === 0 && a === 0)) return null;
    return clean((K * Math.abs(q) * 2 * a) / Math.pow(r * r + a * a, 1.5));
  }
  // Short-dipole forms with p = q × 2a: E_axial = 2kp/r³, E_equatorial = kp/r³, V = kp cosθ / r².
  const shortAxial = (p, r) => (ok(p) && ok(r) && r > 0 ? clean((2 * K * p) / (r * r * r)) : null);
  const shortEquatorial = (p, r) => (ok(p) && ok(r) && r > 0 ? clean((K * p) / (r * r * r)) : null);
  const dipolePotential = (p, r, thetaDeg) => (ok(p) && ok(r) && ok(thetaDeg) && r > 0 ? clean((K * p * Math.cos((thetaDeg * Math.PI) / 180)) / (r * r)) : null);
  // Torque τ = pE sinθ and potential energy U = −pE cosθ in a uniform field.
  const dipoleTorque = (p, E, thetaDeg) => (ok(p) && ok(E) && ok(thetaDeg) ? clean(p * E * Math.sin((thetaDeg * Math.PI) / 180)) : null);
  const dipoleEnergy = (p, E, thetaDeg) => (ok(p) && ok(E) && ok(thetaDeg) ? clean(-p * E * Math.cos((thetaDeg * Math.PI) / 180)) : null);

  /* ---------- Gauss's law ---------- */
  const flux = (qEnclosed, kr = 1) => (ok(qEnclosed) && kr > 0 ? clean(qEnclosed / (kr * EPS0)) : null);
  // Field of a charged sphere of radius R at distance r from the centre. kind: 'shell' (conducting sphere or thin
  // shell: zero inside) or 'solid' (uniformly charged non-conducting sphere: kQr/R³ inside).
  function sphereField(Q, R, r, kind = 'shell') {
    if (!ok(Q) || !ok(R) || !ok(r) || R < 0 || r < 0) return null;
    if (r === 0) return 0;
    if (r < R) return kind === 'solid' ? clean((K * Q * r) / (R * R * R)) : 0;
    return clean((K * Q) / (r * r));
  }
  // Potential: conducting sphere kQ/R inside; solid sphere kQ(3R² − r²)/(2R³) inside; kQ/r outside.
  function sphereV(Q, R, r, kind = 'shell') {
    if (!ok(Q) || !ok(R) || !ok(r) || R <= 0 || r < 0) return null;
    if (r < R) return kind === 'solid' ? clean((K * Q * (3 * R * R - r * r)) / (2 * R * R * R)) : clean((K * Q) / R);
    return clean((K * Q) / r);
  }
  // Charge inside a Gaussian sphere of radius r drawn around the sphere's centre.
  function enclosed(Q, R, r, kind = 'shell') {
    if (!ok(Q) || !ok(R) || !ok(r) || R < 0 || r < 0) return null;
    if (r >= R) return Q;
    return kind === 'solid' ? clean((Q * r * r * r) / (R * R * R)) : 0;
  }
  const lineField = (lambda, r) => (ok(lambda) && ok(r) && r > 0 ? clean(lambda / (2 * Math.PI * EPS0 * r)) : null);
  const sheetField = sigma => (ok(sigma) ? clean(sigma / (2 * EPS0)) : null);
  const conductorSurfaceField = sigma => (ok(sigma) ? clean(sigma / EPS0) : null);

  /* ---------- capacitors ---------- */
  const valid = c => ok(c) && c >= 0;
  const parallelPlate = (A, d, kr = 1) => (ok(A) && ok(d) && ok(kr) && A >= 0 && d > 0 && kr > 0 ? (kr * EPS0 * A) / d : null);
  const sphereC = (R, kr = 1) => (ok(R) && R >= 0 && kr > 0 ? 4 * Math.PI * kr * EPS0 * R : null);
  // Equivalent capacitance. Series with a zero capacitance (an open gap) gives 0; any invalid value gives null.
  function series(list) {
    if (!Array.isArray(list) || !list.every(valid)) return null;
    if (!list.length || list.some(c => c === 0)) return 0;
    return 1 / list.reduce((s, c) => s + 1 / c, 0);
  }
  function parallel(list) {
    if (!Array.isArray(list) || !list.every(valid)) return null;
    return list.reduce((s, c) => s + c, 0);
  }
  const energy = (C, V) => (valid(C) && ok(V) ? 0.5 * C * V * V : null);
  const energyQ = (Q, C) => (ok(Q) && ok(C) && C > 0 ? (Q * Q) / (2 * C) : null);
  const energyDensity = (E, kr = 1) => (ok(E) && kr > 0 ? 0.5 * kr * EPS0 * E * E : null);

  // Capacitors in series across V: same Q on each; V splits inversely with C.
  // With zero capacitances the circuit is open: no charge flows and the gaps share V (each zero one gets V / count).
  function seriesSplit(list, V) {
    const Ceq = series(list);
    if (Ceq === null || !ok(V)) return null;
    const Q = Ceq * V, zeros = list.filter(c => c === 0).length;
    const each = list.map(C => {
      const v = zeros ? (C === 0 ? V / zeros : 0) : Q / C;
      return { C, V: clean(v), Q: clean(Q), U: clean(0.5 * C * v * v) };
    });
    return { Ceq, Q: clean(Q), U: clean(0.5 * Ceq * V * V), each, open: zeros > 0 };
  }
  function parallelSplit(list, V) {
    const Ceq = parallel(list);
    if (Ceq === null || !ok(V)) return null;
    const each = list.map(C => ({ C, V, Q: clean(C * V), U: clean(0.5 * C * V * V) }));
    return { Ceq, Q: clean(Ceq * V), U: clean(0.5 * Ceq * V * V), each, open: false };
  }
  // The combination lab. mode: 'series' | 'parallel' | 'mixA' (C1 in series with C2 ∥ C3) | 'mixB' (C1 ∥ (C2 – C3 in series)).
  function combination(caps, mode, V) {
    if (!Array.isArray(caps) || !caps.every(valid) || !ok(V)) return null;
    if (mode === 'series') return seriesSplit(caps, V);
    if (mode === 'parallel') return parallelSplit(caps, V);
    if (caps.length !== 3) return null;
    const [C1, C2, C3] = caps;
    if (mode === 'mixA') {
      const C23 = C2 + C3, s = seriesSplit([C1, C23], V);
      const v23 = s.each[1].V;
      const each = [s.each[0], ...[C2, C3].map(C => ({ C, V: v23, Q: clean(C * v23), U: clean(0.5 * C * v23 * v23) }))];
      return { Ceq: s.Ceq, Q: s.Q, U: s.U, each, open: s.open, C23 };
    }
    if (mode === 'mixB') {
      const s = seriesSplit([C2, C3], V), b = { C: C1, V, Q: clean(C1 * V), U: clean(0.5 * C1 * V * V) };
      const Ceq = C1 + s.Ceq;
      return { Ceq, Q: clean(Ceq * V), U: clean(0.5 * Ceq * V * V), each: [b, ...s.each], open: false, C23: s.Ceq };
    }
    return null;
  }
  // Two charged capacitors joined (like plates together): common potential and energy lost as heat/radiation.
  function share(C1, V1, C2, V2) {
    if (![C1, C2].every(valid) || !ok(V1) || !ok(V2) || C1 + C2 <= 0) return null;
    const V = (C1 * V1 + C2 * V2) / (C1 + C2);
    const before = 0.5 * C1 * V1 * V1 + 0.5 * C2 * V2 * V2, after = 0.5 * (C1 + C2) * V * V;
    return { V: clean(V), before, after, loss: clean((C1 * C2 * (V1 - V2) * (V1 - V2)) / (2 * (C1 + C2))) };
  }
  // A dielectric of constant kr fills a capacitor C0 charged to V0. connected: battery stays (V fixed), else Q fixed.
  function dielectric(C0, V0, kr, connected) {
    if (!valid(C0) || !ok(V0) || !ok(kr) || kr < 1) return null;
    const C = kr * C0;
    const Q = connected ? C * V0 : C0 * V0;
    const V = connected ? V0 : (C > 0 ? Q / C : V0);
    return { C, Q: clean(Q), V: clean(V), U: clean(0.5 * C * V * V), U0: 0.5 * C0 * V0 * V0 };
  }

  return {
    K, EPS0, E_CHARGE, electrons,
    coulomb, pointField, pointPotential, pairEnergy, workMove,
    fieldAt, potentialAt, nullPoint, traceLine, fieldLines,
    dipoleMoment, dipoleAxial, dipoleEquatorial, shortAxial, shortEquatorial, dipolePotential, dipoleTorque, dipoleEnergy,
    flux, sphereField, sphereV, enclosed, lineField, sheetField, conductorSurfaceField,
    parallelPlate, sphereC, series, parallel, energy, energyQ, energyDensity,
    seriesSplit, parallelSplit, combination, share, dielectric
  };
});
