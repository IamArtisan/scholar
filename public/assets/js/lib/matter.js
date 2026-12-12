// Formulas used by the Structural Properties of Matter page's labs and examples, checked by tests/matter.test.mjs.
// Pure functions in SI units (N, m, m², Pa, kg/m³, Pa·s, N/m, rad unless a name says "Deg").
// Functions return null when the answer does not exist (zero length, zero area, zero extension ...),
// so a page can show "—" instead of NaN or Infinity.
// Works in the browser (window.Matter) and in Node.
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.Matter = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  const G = 9.8;
  const DEG = Math.PI / 180;
  const EPS = 1e-15;
  const clean = x => (Math.abs(x) < 1e-12 ? 0 : x);
  const ok = x => typeof x === 'number' && Number.isFinite(x);
  const div = (a, b) => (ok(a) && ok(b) && Math.abs(b) > EPS ? clean(a / b) : null);

  /* ---------- stress, strain and the three moduli ---------- */
  const stress = (F, A) => (A > 0 ? div(F, A) : null);              // σ = F / A
  const strain = (dL, L) => (L > 0 ? div(dL, L) : null);            // ε = ΔL / L
  const areaFromDiameter = d => (d >= 0 ? Math.PI * d * d / 4 : null);
  const areaFromRadius = r => (r >= 0 ? Math.PI * r * r : null);
  // Young's modulus Y = (F/A) / (ΔL/L) = FL / (AΔL)
  function youngModulus(F, A, L, dL) {
    if (!(A > 0) || !(L > 0) || !dL) return null;
    return div(F * L, A * dL);
  }
  // Extension of a wire: ΔL = FL / (AY)
  const extension = (F, L, A, Y) => (A > 0 && Y > 0 ? div(F * L, A * Y) : null);
  // Bulk modulus K = −ΔP / (ΔV/V) (ΔV negative for a squeeze, so K > 0)
  function bulkModulus(dP, V, dV) {
    if (!(V > 0) || !dV) return null;
    return div(-dP * V, dV);
  }
  // Fractional volume change under extra pressure ΔP: ΔV/V = −ΔP / K
  const volumeStrain = (dP, K) => (K > 0 ? clean(-dP / K) : null);
  const compressibility = K => (K > 0 ? 1 / K : null);
  // Shear (rigidity) modulus η = (F/A) / θ, with θ ≈ x/h for small shears
  function shearModulus(F, A, theta) {
    if (!(A > 0) || !theta) return null;
    return div(F, A * theta);
  }
  const shearAngle = (x, h) => (h > 0 ? Math.atan(x / h) : null);

  /* ---------- Poisson's ratio ---------- */
  // σ = −(lateral strain) / (longitudinal strain) = −(ΔD/D) / (ΔL/L). Null when there is no stretch.
  function poisson(dD, D, dL, L) {
    if (!(D > 0) || !(L > 0) || !dL) return null;
    return clean(-(dD / D) / (dL / L));
  }
  // Theoretical range −1 < σ < 0.5 (from K > 0 and η > 0); real materials 0 ≤ σ ≤ 0.5.
  const poissonInRange = s => ok(s) && s > -1 && s <= 0.5;
  const poissonFromModuli = (Y, eta) => (eta > 0 ? clean(Y / (2 * eta) - 1) : null);   // Y = 2η(1 + σ)
  const youngFromShear = (eta, s) => 2 * eta * (1 + s);
  // K = Y / (3(1 − 2σ)); an incompressible material (σ = 0.5) has no finite K, so null.
  const bulkFromYoung = (Y, s) => (s < 0.5 - 1e-12 ? Y / (3 * (1 - 2 * s)) : null);
  // A bar of length L and width D stretched by longitudinal strain e with Poisson's ratio s.
  // dV is exact ((1+e)(1−se)² − 1); approx is the first-order e(1 − 2s).
  function barDeform(L, D, e, s) {
    const L2 = L * (1 + e), D2 = Math.max(0, D * (1 - s * e));
    const dV = (1 + e) * Math.pow(Math.max(0, 1 - s * e), 2) - 1;
    return { L2: clean(L2), D2: clean(D2), lateral: clean(-s * e), dV: clean(dV), approx: clean(e * (1 - 2 * s)) };
  }

  /* ---------- work done in stretching (elastic potential energy) ---------- */
  const stretchWork = (F, dL) => clean(0.5 * F * dL);                         // W = ½FΔL
  const energyFromY = (Y, A, L, dL) => (L > 0 ? clean(Y * A * dL * dL / (2 * L)) : null); // W = YAΔL²/(2L)
  const energyDensity = (st, e) => clean(0.5 * st * e);                      // W/V = ½ × stress × strain

  /* ---------- stress–strain curve (lab) ---------- */
  // Approximate textbook values, for illustration (MPa for stresses, plain ratios for strains).
  // Knots: proportional limit p, elastic limit e, yield y, ultimate (maximum) u, breaking point b.
  const MATERIALS = {
    steel: { name: 'নরম ইস্পাত', Y: 200e9, p: [0.001, 200], e: [0.0013, 240], y: [0.002, 250], u: [0.15, 400], b: [0.25, 320] },
    copper: { name: 'তামা', Y: 120e9, p: [0.0005, 60], e: [0.0007, 70], y: [0.0012, 78], u: [0.30, 220], b: [0.40, 180] },
    aluminium: { name: 'অ্যালুমিনিয়াম', Y: 70e9, p: [0.001, 70], e: [0.0013, 80], y: [0.002, 92], u: [0.10, 130], b: [0.15, 110] },
    glass: { name: 'কাচ (ভঙ্গুর)', Y: 70e9, brittle: true, b: [0.0007, 49] }
  };
  function knots(m) {
    if (m.brittle) return [[0, 0], [m.b[0], m.b[1] * 1e6]];
    return [[0, 0], m.p, m.e, m.y, m.u, m.b].map((k, i) => (i ? [k[0], k[1] * 1e6] : k));
  }
  // Monotone cubic (Fritsch–Carlson) through the knots beyond the proportional limit; straight line Yε before it.
  function pchip(xs, ys, x, m0) {
    const n = xs.length;
    const h = [], d = [];
    for (let i = 0; i < n - 1; i++) { h.push(xs[i + 1] - xs[i]); d.push((ys[i + 1] - ys[i]) / h[i]); }
    const m = new Array(n);
    m[0] = m0 === undefined ? d[0] : Math.min(m0, 3 * d[0]); m[n - 1] = d[n - 2];
    for (let i = 1; i < n - 1; i++) m[i] = d[i - 1] * d[i] <= 0 ? 0 : (3 * (h[i - 1] + h[i])) / ((2 * h[i] + h[i - 1]) / d[i - 1] + (h[i] + 2 * h[i - 1]) / d[i]);
    let k = 0; while (k < n - 2 && x > xs[k + 1]) k++;
    const t = (x - xs[k]) / h[k], t2 = t * t, t3 = t2 * t;
    return (2 * t3 - 3 * t2 + 1) * ys[k] + (t3 - 2 * t2 + t) * h[k] * m[k] + (-2 * t3 + 3 * t2) * ys[k + 1] + (t3 - t2) * h[k] * m[k + 1];
  }
  // Stress (Pa) at strain e. Null past the breaking strain (the wire has snapped) or for negative strain.
  function curveStress(m, e) {
    if (!ok(e) || e < 0) return null;
    if (m.brittle) return e <= m.b[0] + 1e-12 ? clean(m.Y * e) : null;
    if (e <= m.p[0]) return clean(m.Y * e);
    if (e > m.b[0] + 1e-12) return null;
    const K = knots(m).slice(1);
    // the first slope is the elastic slope, so the curve leaves the straight line smoothly
    return clean(pchip(K.map(k => k[0]), K.map(k => k[1]), Math.min(e, m.b[0]), m.Y));
  }
  // Which part of the curve strain e is on.
  function region(m, e) {
    if (!ok(e) || e < 0) return 'none';
    if (e === 0) return 'zero';
    if (m.brittle) return e <= m.b[0] + 1e-12 ? 'proportional' : 'broken';
    if (e > m.b[0] + 1e-12) return 'broken';
    if (e <= m.p[0]) return 'proportional';
    if (e <= m.e[0]) return 'elastic';
    if (e <= m.u[0]) return 'plastic';
    return 'necking';
  }
  // Permanent strain left after unloading from strain e (unloading runs parallel to the elastic line).
  function permanentSet(m, e) {
    const r = region(m, e);
    if (r === 'zero' || r === 'none' || r === 'proportional' || r === 'elastic') return 0;
    if (r === 'broken') return null;
    return clean(Math.max(0, e - curveStress(m, e) / m.Y));
  }
  // Work per unit volume (J/m³) = area under the curve from 0 to e (Simpson's rule).
  function energyUnder(m, e) {
    if (!ok(e) || e <= 0) return 0;
    const top = Math.min(e, m.b[0]);
    const n = 400, h = top / n;
    let s = curveStress(m, 0) + curveStress(m, top);
    for (let i = 1; i < n; i++) s += (i % 2 ? 4 : 2) * curveStress(m, i * h);
    return clean(s * h / 3);
  }
  // Slider position 0..100 → strain. The first 40% of the slider covers 0 to twice the yield strain (the tiny
  // elastic part); the rest grows quadratically to 2% past the breaking strain, so the student can see the wire snap.
  // A brittle material is linear all the way.
  const zoomStrain = m => (m.brittle ? m.b[0] * 1.02 : 2 * m.y[0]);
  function sliderStrain(m, pos) {
    const q = Math.min(Math.max(+pos || 0, 0), 100);
    const end = m.b[0] * 1.02;
    if (m.brittle) return clean(end * q / 100);
    const z = zoomStrain(m);
    if (q <= 40) return clean(z * q / 40);
    const f = (q - 40) / 60;
    return clean(z + (end - z) * f * f);
  }

  /* ---------- viscosity, Stokes' law, terminal velocity ---------- */
  // Newton's law of viscosity: F = ηA(dv/dx)
  const viscousForce = (eta, A, dv, dx) => (dx > 0 ? clean(eta * A * dv / dx) : null);
  const stokesForce = (eta, r, v) => clean(6 * Math.PI * eta * r * v);      // F = 6πηrv
  // Terminal velocity v_t = 2r²(ρ − ρ_f)g / (9η). Negative = the ball rises. Null for η ≤ 0.
  const terminalVelocity = (r, rho, rhoF, eta, g = G) => (eta > 0 && r >= 0 ? clean(2 * r * r * (rho - rhoF) * g / (9 * eta)) : null);
  // Viscosity from a measured terminal velocity: η = 2r²(ρ − ρ_f)g / (9 v_t)
  const etaFromTerminal = (r, rho, rhoF, vt, g = G) => (vt ? div(2 * r * r * (rho - rhoF) * g, 9 * vt) : null);
  // Time constant τ = m / (6πηr) = 2r²ρ / (9η): after τ the ball has 63% of v_t, after 5τ more than 99%.
  const timeConstant = (r, rho, eta) => (eta > 0 && r > 0 && rho > 0 ? 2 * r * r * rho / (9 * eta) : null);
  // Ball released from rest: v = v_t(1 − e^(−t/τ)), distance y = v_t[t − τ(1 − e^(−t/τ))] (down positive).
  function fallAt(r, rho, rhoF, eta, t, g = G) {
    const vt = terminalVelocity(r, rho, rhoF, eta, g), tau = timeConstant(r, rho, eta);
    if (vt === null || tau === null || !(t >= 0)) return null;
    const k = Math.exp(-t / tau);
    return { v: clean(vt * (1 - k)), y: clean(vt * (t - tau * (1 - k))), a: clean((vt / tau) * k), vt, tau };
  }
  // Time to cover distance D (|D| along the motion). Newton's method on y(t) = D; null if the ball never moves.
  function timeToFall(r, rho, rhoF, eta, D, g = G) {
    const vt = terminalVelocity(r, rho, rhoF, eta, g), tau = timeConstant(r, rho, eta);
    if (vt === null || tau === null || Math.abs(vt) < 1e-12 || !(D >= 0)) return null;
    const V = Math.abs(vt);
    let t = D / V + tau;
    for (let i = 0; i < 60; i++) {
      const k = Math.exp(-t / tau);
      const f = V * (t - tau * (1 - k)) - D, df = V * (1 - k);
      if (df <= 0) { t = Math.sqrt(2 * D * tau / V); continue; }
      const nt = t - f / df;
      if (Math.abs(nt - t) < 1e-12) { t = nt; break; }
      t = Math.max(nt, 0);
    }
    return clean(t);
  }
  // Reynolds number Re = ρ_f v d / η (d = diameter for a ball). Stokes' law is trustworthy for Re below about 1.
  const reynolds = (rhoF, v, d, eta) => (eta > 0 ? clean(rhoF * Math.abs(v) * d / eta) : null);
  // Critical speed for a pipe of diameter D: v_c = Re_c η / (ρ D), Re_c ≈ 2000.
  const criticalVelocity = (eta, rho, D, Rec = 2000) => (rho > 0 && D > 0 ? Rec * eta / (rho * D) : null);

  /* ---------- surface tension and capillarity ---------- */
  const surfaceTension = (F, L) => (L > 0 ? div(F, L) : null);           // T = F / L
  const surfaceWork = (T, dA) => clean(T * dA);                           // W = TΔA (surface energy)
  const filmWork = (T, l, x) => clean(2 * T * l * x);                     // soap film has two surfaces
  const filmForce = (T, l) => clean(2 * T * l);
  const excessDrop = (T, r) => (r > 0 ? 2 * T / r : null);                // ΔP = 2T/r (drop, bubble in liquid)
  const excessBubble = (T, r) => (r > 0 ? 4 * T / r : null);              // ΔP = 4T/r (soap bubble: two surfaces)
  // Breaking one drop of radius R into n equal droplets: W = 4πR²T(n^(1/3) − 1)
  const splitWork = (T, R, n) => (n >= 1 && R >= 0 ? clean(4 * Math.PI * R * R * T * (Math.cbrt(n) - 1)) : null);
  // Capillary rise h = 2T cosθ / (rρg). Negative = depression (θ > 90°). Null for r ≤ 0 or ρ ≤ 0.
  const capillaryRise = (T, thetaDeg, r, rho, g = G) => (r > 0 && rho > 0 ? clean(2 * T * Math.cos(thetaDeg * DEG) / (r * rho * g)) : null);
  // A tube shorter than the rise: the liquid stops at the top and the meniscus flattens to radius R = 2T/(hρg) (θ = 0 liquid).
  const meniscusRadius = (T, h, rho, g = G) => (h > 0 && rho > 0 ? 2 * T / (h * rho * g) : null);
  // Height × radius is fixed for a liquid (Jurin's law): h₁r₁ = h₂r₂
  const jurin = (h1, r1, r2) => (r2 > 0 ? clean(h1 * r1 / r2) : null);

  /* ---------- number formatting ---------- */
  // Scientific notation for readouts: sci(2.0e11) → "2 × 10¹¹", sci(-0.00045) → "−4.5 × 10⁻⁴".
  // Values with exponent −2..3 stay plain (sci(0.25) → "0.25"). Null/NaN/Infinity → "—".
  const SUP = { '-': '⁻', 0: '⁰', 1: '¹', 2: '²', 3: '³', 4: '⁴', 5: '⁵', 6: '⁶', 7: '⁷', 8: '⁸', 9: '⁹' };
  function sci(x, d = 2) {
    if (!ok(x)) return '—';
    if (Math.abs(x) < 1e-300) return '0';
    let e = Math.floor(Math.log10(Math.abs(x)));
    let m = +(x / Math.pow(10, e)).toFixed(d);
    if (Math.abs(m) >= 10) { m = +(m / 10).toFixed(d); e += 1; }
    if (e >= -2 && e <= 3) return String(+x.toFixed(Math.max(0, d - e))).replace('-', '−');
    return String(m).replace('-', '−') + ' × 10' + String(e).split('').map(c => SUP[c]).join('');
  }

  return {
    G, MATERIALS, sci,
    stress, strain, areaFromDiameter, areaFromRadius, youngModulus, extension, bulkModulus, volumeStrain, compressibility,
    shearModulus, shearAngle,
    poisson, poissonInRange, poissonFromModuli, youngFromShear, bulkFromYoung, barDeform,
    stretchWork, energyFromY, energyDensity,
    curveStress, region, permanentSet, energyUnder, sliderStrain, zoomStrain,
    viscousForce, stokesForce, terminalVelocity, etaFromTerminal, timeConstant, fallAt, timeToFall, reynolds, criticalVelocity,
    surfaceTension, surfaceWork, filmWork, filmForce, excessDrop, excessBubble, splitWork, capillaryRise, meniscusRadius, jurin
  };
});
