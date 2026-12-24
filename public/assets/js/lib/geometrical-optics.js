// Geometrical optics formulas used by the "Geometrical Optics" chapter (HSC Physics 2nd paper, ch. 6)
// and checked by tests/geometrical-optics.test.mjs. Pure functions; angles in degrees; any length unit, used consistently
// (lens power functions take metres). Works in the browser (window.GeometricalOptics) and in Node.
//
// Sign convention, "real is positive": object distance u ≥ 0, image distance v > 0 for a real image and v < 0 for a
// virtual one; f > 0 for a convex lens and a concave mirror, f < 0 for a concave lens and a convex mirror.
// Magnification m = -v/u, so m < 0 means inverted. A surface radius is positive when its centre is on the far
// (transmission) side, and Infinity for a flat surface.
// Invalid input returns null; an image or focus at infinity is flagged, never returned as Infinity / NaN.
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.GeometricalOptics = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  const DEG = Math.PI / 180;
  const C = 3e8;     // m/s
  const NEAR = 25;   // least distance of distinct vision, cm
  const EPS = 1e-9;
  const ok = (...xs) => xs.every(x => typeof x === 'number' && Number.isFinite(x));
  const clean = x => (Math.abs(x) < 1e-12 ? 0 : x);
  const sinD = a => clean(Math.sin(a * DEG));
  const cosD = a => clean(Math.cos(a * DEG));
  // arcsin in degrees; null past ±1, forgiving rounding error at the edge
  const asinD = s => (Math.abs(s) > 1 + 1e-12 ? null : Math.asin(Math.max(-1, Math.min(1, s))) / DEG);

  /* ---------- Fermat's principle ---------- */
  // Light goes from A (height a above a flat surface, medium n1) to B (depth b below it, medium n2), d apart
  // horizontally, crossing the surface x from A's foot. Optical path = n1·l1 + n2·l2.
  function opticalPath(x, a, b, d, n1, n2) {
    if (!ok(x, a, b, d, n1, n2) || a <= 0 || b <= 0 || n1 < 1 || n2 < 1) return null;
    return n1 * Math.hypot(x, a) + n2 * Math.hypot(d - x, b);
  }
  // crossing point with the least optical path, with the angles there (they satisfy Snell's law)
  function fermatPoint(a, b, d, n1, n2) {
    if (!ok(a, b, d, n1, n2) || a <= 0 || b <= 0 || d < 0 || n1 < 1 || n2 < 1) return null;
    let lo = 0, hi = d;
    for (let k = 0; k < 80; k++) {
      const x = (lo + hi) / 2;
      const slope = n1 * x / Math.hypot(x, a) - n2 * (d - x) / Math.hypot(d - x, b);
      if (slope > 0) hi = x; else lo = x;
    }
    const x = (lo + hi) / 2;
    return { x, i: Math.atan2(x, a) / DEG, r: Math.atan2(d - x, b) / DEG, path: opticalPath(x, a, b, d, n1, n2) };
  }

  /* ---------- refraction at a flat surface ---------- */
  // critical angle going from n1 into n2; null unless n1 > n2
  function criticalAngle(n1, n2) {
    if (!ok(n1, n2) || n1 < 1 || n2 < 1 || n1 <= n2) return null;
    return asinD(n2 / n1);
  }
  // n1 sin i = n2 sin r. r is null and tir true beyond the critical angle.
  function refract(n1, n2, i) {
    if (!ok(n1, n2, i) || n1 < 1 || n2 < 1 || i < 0 || i > 90) return null;
    const r = asinD(n1 * sinD(i) / n2);
    const thc = criticalAngle(n1, n2);
    return { r, tir: r === null, critical: thc, atCritical: thc !== null && Math.abs(i - thc) < 1e-6, bend: r === null ? null : clean(r - i), reflect: reflectance(n1, n2, i, r) };
  }
  // fraction of unpolarised light reflected (Fresnel); used only to set how bright the reflected ray looks
  function reflectance(n1, n2, i, r) {
    if (r === null) return 1;
    const ci = cosD(i), cr = cosD(r);
    const s = n1 * ci + n2 * cr, p = n1 * cr + n2 * ci;
    if (s < EPS || p < EPS) return n1 === n2 ? 0 : 1;
    return (((n1 * ci - n2 * cr) / s) ** 2 + ((n1 * cr - n2 * ci) / p) ** 2) / 2;
  }
  const speed = n => (ok(n) && n >= 1 ? C / n : null);
  // looking straight down from air into depth t of a medium of index n
  function apparentDepth(t, n) {
    if (!ok(t, n) || t < 0 || n < 1) return null;
    return { apparent: t / n, shift: t * (1 - 1 / n) };
  }
  // radius of the bright circle on the surface seen by an eye (or lamp) at depth h: h / √(n² − 1)
  function snellWindow(h, n) {
    if (!ok(h, n) || h < 0 || n <= 1) return null;
    return h / Math.sqrt(n * n - 1);
  }

  /* ---------- mirrors and thin lenses ---------- */
  // 1/u + 1/v = 1/f for both. kind: 'real', 'virtual', 'infinity' (u = f; v and m are null) or 'contact' (u = 0, m = 1).
  function image(u, f) {
    if (!ok(u, f) || u < 0 || Math.abs(f) < EPS) return null;
    if (Math.abs(u - f) < EPS) return { v: null, m: null, kind: 'infinity' };
    const v = clean(u * f / (u - f)), m = f / (f - u);
    return { v, m, kind: u === 0 ? 'contact' : v > 0 ? 'real' : 'virtual' };
  }
  // The three construction rays from an object tip at height h. After the lens or mirror each ray's height at
  // distance d (measured on the outgoing side) is y0 + slope·d. The focal ray is null when u = f.
  function rays(u, f, h) {
    if (!ok(u, f, h) || u <= 0 || Math.abs(f) < EPS) return null;
    return {
      parallel: { y0: h, slope: clean(-h / f) },
      centre: { y0: 0, slope: clean(-h / u) },
      focal: Math.abs(u - f) < EPS ? null : { y0: h * f / (f - u), slope: 0 }
    };
  }
  // focal length from u and v (signed)
  function focalLength(u, v) {
    if (!ok(u, v) || u === 0 || v === 0 || Math.abs(u + v) < EPS) return null;
    return u * v / (u + v);
  }

  /* ---------- curved surfaces, lens maker's formula, power ---------- */
  const curv = r => (r === Infinity || r === -Infinity ? 0 : 1 / r);
  const okR = r => r === Infinity || r === -Infinity || (ok(r) && r !== 0);
  // single surface: n1/u + n2/v = (n2 − n1)/r
  function surfaceImage(n1, n2, u, r) {
    if (!ok(n1, n2, u) || !okR(r) || n1 < 1 || n2 < 1 || u <= 0) return null;
    const q = (n2 - n1) * curv(r) - n1 / u;
    if (Math.abs(q) < 1e-12) return { v: null, kind: 'infinity' };
    return { v: n2 / q, kind: q > 0 ? 'real' : 'virtual' };
  }
  // 1/f = (n/n_medium − 1)(1/r1 − 1/r2). f is null when the lens has no focusing effect.
  function lensMaker(n, nm, r1, r2) {
    if (!ok(n, nm) || !okR(r1) || !okR(r2) || n < 1 || nm < 1) return null;
    const inv = clean((n / nm - 1) * (curv(r1) - curv(r2)));
    return { inv, f: inv === 0 ? null : 1 / inv, kind: inv > 0 ? 'converging' : inv < 0 ? 'diverging' : 'none' };
  }
  // power in dioptre from f in metres
  const power = f => (ok(f) && f !== 0 ? 1 / f : null);
  // thin lenses in contact: 1/F = Σ 1/f; f is null when the powers cancel
  function combine(fs) {
    if (!Array.isArray(fs) || !fs.length || !fs.every(f => ok(f) && f !== 0)) return null;
    const inv = clean(fs.reduce((s, f) => s + 1 / f, 0));
    return { inv, f: inv === 0 ? null : 1 / inv };
  }

  /* ---------- prism ---------- */
  // prism of angle A and index n (relative to the medium around it), angle of incidence i1.
  // tir: the ray can't leave through the second face, so i2 and dev are null.
  function prism(A, n, i1) {
    if (!ok(A, n, i1) || A <= 0 || A >= 180 || n < 1 || i1 < 0 || i1 > 90) return null;
    const r1 = asinD(sinD(i1) / n), r2 = clean(A - r1);
    const i2 = r2 >= 90 ? null : asinD(n * sinD(r2));
    return { r1, r2, i2, tir: i2 === null, dev: i2 === null ? null : clean(i1 + i2 - A) };
  }
  // symmetric passage: n = sin((A + δm)/2) / sin(A/2); null when no ray can pass symmetrically
  function minDeviation(A, n) {
    if (!ok(A, n) || A <= 0 || A >= 180 || n < 1) return null;
    const i = asinD(n * sinD(A / 2));
    return i === null ? null : { dev: clean(2 * i - A), i, r: A / 2 };
  }
  function prismIndex(A, devMin) {
    if (!ok(A, devMin) || A <= 0 || A >= 180 || devMin < 0 || A + devMin > 180) return null;
    return sinD((A + devMin) / 2) / sinD(A / 2);
  }
  const thinPrism = (A, n) => (ok(A, n) && A >= 0 && n >= 1 ? (n - 1) * A : null);
  // dispersive power ω = (nv − nr)/(ny − 1)
  function dispersivePower(nv, nr, ny) {
    if (!ok(nv, nr, ny) || ny <= 1) return null;
    return (nv - nr) / (ny - 1);
  }
  // index for a colour position t from 0 (red) to 1 (violet), given the yellow index and ω; yellow sits at t = 0.4
  function colourIndex(ny, omega, t) {
    if (!ok(ny, omega, t) || ny < 1 || omega < 0) return null;
    return Math.max(1, ny + omega * (ny - 1) * (t - 0.4));
  }

  /* ---------- optical instruments (lengths in cm) ---------- */
  // eyepiece / simple microscope. Final image at the near point D: 1 + D/f, or at infinity (relaxed eye): D/f.
  function eyepiece(f, relaxed, D = NEAR) {
    if (!ok(f, D) || f <= 0 || D <= 0) return null;
    return relaxed ? { m: D / f, u: f } : { m: 1 + D / f, u: D * f / (D + f) };
  }
  // compound microscope from the objective's object distance uo (> fo); M is negative (final image inverted)
  function microscope(fo, fe, uo, relaxed, D = NEAR) {
    const e = eyepiece(fe, relaxed, D);
    if (!e || !ok(fo, uo) || fo <= 0 || uo <= fo) return null;
    const vo = uo * fo / (uo - fo);
    return { vo, mo: vo / uo, me: e.m, ue: e.u, M: -(vo / uo) * e.m, L: vo + e.u };
  }
  // astronomical telescope: relaxed M = fo/fe, L = fo + fe; near point M = (fo/fe)(1 + fe/D), L = fo + ue
  function telescope(fo, fe, relaxed, D = NEAR) {
    const e = eyepiece(fe, relaxed, D);
    if (!e || !ok(fo) || fo <= 0) return null;
    return { M: -(fo / e.u), ue: e.u, L: fo + e.u };
  }

  return { C, NEAR, opticalPath, fermatPoint, criticalAngle, refract, speed, apparentDepth, snellWindow, image, rays, focalLength, surfaceImage, lensMaker, power, combine, prism, minDeviation, prismIndex, thinPrism, dispersivePower, colourIndex, eyepiece, microscope, telescope };
});
