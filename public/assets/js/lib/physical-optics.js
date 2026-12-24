// Formulas used by the Physical Optics page's labs and examples, checked by tests/physical-optics.test.mjs.
// Pure functions in SI units (m, W/m², V/m, T); angles in degrees, phases in radians.
// Functions return null instead of NaN / Infinity when an input makes the answer undefined (zero slit width,
// an order that does not exist, total internal reflection, ...), so the page can show "—".
// Works in the browser (window.PhysicalOptics) and in Node.
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.PhysicalOptics = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  const C = 3e8;                    // speed of light in vacuum, m/s (rounded, as in the textbook)
  const MU0 = 4 * Math.PI * 1e-7;   // T m/A
  const DEG = Math.PI / 180;
  const pos = x => Number.isFinite(x) && x > 0;
  const num = x => Number.isFinite(x);
  const clean = x => (Math.abs(x) < 1e-12 ? 0 : x);

  /* ---------- light as an electromagnetic wave ---------- */
  const wavelength = f => (pos(f) ? C / f : null);
  const frequency = lambda => (pos(lambda) ? C / lambda : null);
  // in a medium of refractive index n: v = c/n, λ' = λ/n (frequency is unchanged)
  const speedIn = n => (pos(n) ? C / n : null);
  const wavelengthIn = (lambda, n) => (pos(n) && pos(lambda) ? lambda / n : null);
  const magneticAmplitude = E0 => (num(E0) ? E0 / C : null);
  // average intensity (mean size of the Poynting vector): I = E0² / 2μ0c
  const waveIntensity = E0 => (num(E0) ? (E0 * E0) / (2 * MU0 * C) : null);

  /* ---------- refraction from Huygens' principle: n1 sin i = n2 sin r ---------- */
  // null means total internal reflection (or invalid input)
  function refractAngle(i, n1, n2) {
    if (!pos(n1) || !pos(n2) || !(i >= 0 && i <= 90)) return null;
    const s = (n1 * Math.sin(i * DEG)) / n2;
    return s > 1 + 1e-12 ? null : clean(Math.asin(Math.min(1, s)) / DEG);
  }

  /* ---------- superposition of two coherent waves ---------- */
  const phaseFromPath = (delta, lambda) => (pos(lambda) && num(delta) ? (2 * Math.PI * delta) / lambda : null);
  // I = I1 + I2 + 2√(I1 I2) cos φ
  const twoWave = (I1, I2, phi) => (I1 >= 0 && I2 >= 0 && num(phi) ? Math.max(0, I1 + I2 + 2 * Math.sqrt(I1 * I2) * Math.cos(phi)) : null);
  // Imax / Imin for two sources; null when Imin = 0 (equal sources)
  function contrastRatio(I1, I2) {
    const lo = twoWave(I1, I2, Math.PI), hi = twoWave(I1, I2, 0);
    return lo === null || lo < 1e-12 * (hi || 1) ? null : hi / lo;
  }
  // What happens where the path difference is delta: 'bright', 'dark' or 'between' (tol in wavelengths)
  function fringeKind(delta, lambda, tol = 0.05) {
    if (!pos(lambda) || !num(delta)) return null;
    const m = Math.abs(delta / lambda), f = m - Math.floor(m);
    if (f <= tol || f >= 1 - tol) return 'bright';
    return Math.abs(f - 0.5) <= tol ? 'dark' : 'between';
  }

  /* ---------- Young's double slit (slit gap d, screen distance D, D much larger than d) ---------- */
  const fringeWidth = (lambda, D, d) => (pos(d) && pos(D) && pos(lambda) ? (lambda * D) / d : null);
  const brightPos = (n, lambda, D, d) => { const b = fringeWidth(lambda, D, d); return b === null ? null : n * b; };
  // m-th dark fringe, m = 1, 2, 3, ...: y = (2m − 1)λD / 2d
  const darkPos = (m, lambda, D, d) => { const b = fringeWidth(lambda, D, d); return b === null || !(m >= 1) ? null : (m - 0.5) * b; };
  const pathDiff = (y, D, d) => (pos(D) && num(y) && num(d) ? (d * y) / D : null);
  // the same without the small-angle approximation
  const pathDiffExact = (y, D, d) => (pos(D) ? Math.hypot(D, y + d / 2) - Math.hypot(D, y - d / 2) : null);
  const wavelengthFromFringe = (beta, D, d) => (pos(D) && pos(beta) && pos(d) ? (beta * d) / D : null);
  // relative intensity (0..1) at height y on the screen, equal very narrow slits: cos²(φ/2)
  function youngIntensity(y, lambda, D, d) {
    const dl = pathDiff(y, D, d), phi = dl === null ? null : phaseFromPath(dl, lambda);
    return phi === null ? null : Math.pow(Math.cos(phi / 2), 2);
  }
  // Smallest orders (n1, n2) whose bright fringes coincide for two whole-number wavelengths in nm: n1 λ1 = n2 λ2
  function coincidence(l1, l2) {
    if (!Number.isInteger(l1) || !Number.isInteger(l2) || l1 < 1 || l2 < 1) return null;
    let a = l1, b = l2;
    while (b) [a, b] = [b, a % b];
    return { n1: l2 / a, n2: l1 / a };
  }
  // Thin sheet (index mu, thickness t) over one slit: extra path (μ − 1)t, moving the pattern by (μ − 1)t/λ fringes
  const sheetPath = (mu, t) => (mu >= 1 && t >= 0 ? (mu - 1) * t : null);
  const sheetFringes = (mu, t, lambda) => { const p = sheetPath(mu, t); return p === null || !pos(lambda) ? null : p / lambda; };
  const sheetShift = (mu, t, D, d) => { const p = sheetPath(mu, t); return p === null || !pos(d) || !pos(D) ? null : (p * D) / d; };
  const sheetThickness = (n, lambda, mu) => (mu > 1 && pos(lambda) && n >= 0 ? (n * lambda) / (mu - 1) : null);

  /* ---------- single slit of width a ---------- */
  // n-th minimum: a sinθ = nλ. null when there is no such minimum.
  function slitMinimum(n, lambda, a) {
    if (!pos(a) || !pos(lambda) || !(n >= 1)) return null;
    const s = (n * lambda) / a;
    return s > 1 + 1e-12 ? null : Math.asin(Math.min(1, s)) / DEG;
  }
  const centralWidth = (lambda, D, a) => (pos(a) && pos(D) && pos(lambda) ? (2 * lambda * D) / a : null);
  // relative intensity (sinα/α)² with α = πa sinθ/λ, and the small-angle version at height y
  const sinc2 = al => (Math.abs(al) < 1e-9 ? 1 : Math.pow(Math.sin(al) / al, 2));
  const slitIntensity = (y, lambda, D, a) => (pos(lambda) && pos(D) && pos(a) && num(y) ? sinc2((Math.PI * a * y) / (lambda * D)) : null);

  /* ---------- diffraction grating ---------- */
  const gratingSpacing = linesPerMetre => (pos(linesPerMetre) ? 1 / linesPerMetre : null);
  // d sinθ = nλ. null when sinθ would be above 1 (the order does not exist).
  function gratingAngle(n, lambda, d) {
    if (!pos(d) || !pos(lambda) || !num(n)) return null;
    const s = (n * lambda) / d;
    return Math.abs(s) > 1 + 1e-12 ? null : clean(Math.asin(Math.max(-1, Math.min(1, s))) / DEG);
  }
  const maxOrder = (lambda, d) => (pos(lambda) && pos(d) ? Math.floor(d / lambda + 1e-9) : null);
  const gratingWavelength = (n, theta, d) => (n >= 1 && pos(d) ? (d * Math.sin(theta * DEG)) / n : null);

  /* ---------- polarization ---------- */
  // Malus: I = I0 cos²θ for light that is already polarized
  const malus = (I0, theta) => (I0 >= 0 && num(theta) ? clean(I0 * Math.pow(Math.cos(theta * DEG), 2)) : null);
  // Unpolarized light I0 through polaroids whose axes are at the given angles: half after the first, then Malus.
  // Returns the intensity after each polaroid.
  function polaroids(I0, axes) {
    if (!(I0 >= 0) || !axes.every(num)) return null;
    const out = [];
    axes.forEach((ax, i) => out.push(i === 0 ? I0 / 2 : malus(out[i - 1], ax - axes[i - 1])));
    return out;
  }
  // Brewster: tan(ip) = n2/n1
  const brewster = (n2, n1 = 1) => (pos(n1) && pos(n2) ? Math.atan(n2 / n1) / DEG : null);

  /* ---------- drawing ---------- */
  // Approximate screen colour [r, g, b] (0..255) of a wavelength in nm; black outside 380..780.
  function rgb(nm) {
    let r = 0, g = 0, b = 0;
    if (nm >= 380 && nm < 440) { r = (440 - nm) / 60; b = 1; }
    else if (nm >= 440 && nm < 490) { g = (nm - 440) / 50; b = 1; }
    else if (nm >= 490 && nm < 510) { g = 1; b = (510 - nm) / 20; }
    else if (nm >= 510 && nm < 580) { r = (nm - 510) / 70; g = 1; }
    else if (nm >= 580 && nm < 645) { r = 1; g = (645 - nm) / 65; }
    else if (nm >= 645 && nm <= 780) { r = 1; }
    let k = 0;
    if (nm >= 380 && nm < 420) k = 0.3 + (0.7 * (nm - 380)) / 40;
    else if (nm >= 420 && nm <= 700) k = 1;
    else if (nm > 700 && nm <= 780) k = 0.3 + (0.7 * (780 - nm)) / 80;
    return [r, g, b].map(v => Math.round(255 * Math.pow(v * k, 0.8)));
  }
  // Colour of white light after each wavelength is weighted by f(λ in m), 0..1. f = 1 everywhere gives white.
  const WHITE = [];
  for (let nm = 400; nm <= 700; nm += 10) WHITE.push([nm * 1e-9, rgb(nm)]);
  const SUM = [0, 1, 2].map(i => WHITE.reduce((s, w) => s + w[1][i], 0));
  const whiteMix = f => [0, 1, 2].map(i => Math.round((255 * WHITE.reduce((s, w) => s + w[1][i] * f(w[0]), 0)) / SUM[i]));

  return {
    C, MU0, DEG,
    wavelength, frequency, speedIn, wavelengthIn, magneticAmplitude, waveIntensity,
    refractAngle, phaseFromPath, twoWave, contrastRatio, fringeKind,
    fringeWidth, brightPos, darkPos, pathDiff, pathDiffExact, wavelengthFromFringe, youngIntensity, coincidence,
    sheetPath, sheetFringes, sheetShift, sheetThickness,
    slitMinimum, centralWidth, slitIntensity,
    gratingSpacing, gratingAngle, maxOrder, gratingWavelength,
    malus, polaroids, brewster, rgb, whiteMix
  };
});
