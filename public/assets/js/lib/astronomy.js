// Formulas used by the Astronomy page's labs and examples, checked by tests/astronomy.test.mjs.
// Pure functions. Astronomers' units where the names say so (AU, year, parsec, solar units), SI otherwise.
// Impossible inputs return null, never NaN or Infinity. The Kepler position solver is in gravitation.js.
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.Astronomy = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  const G = 6.67e-11, C = 3e8, SIGMA = 5.67e-8, WIEN = 2.898e-3;
  const MSUN = 2e30, RSUN = 6.96e8, LSUN = 3.83e26, TSUN = 5800;
  const AU = 1.496e11, LY = 9.46e15, PC = 3.086e16, YEAR = 3.156e7;
  const LY_PER_PC = 3.26, VEARTH = 29.8; // VEARTH: Earth's mean orbital speed, km/s
  const DEG = Math.PI / 180;
  const pos = (...v) => v.every(x => Number.isFinite(x) && x > 0);
  const num = (...v) => v.every(Number.isFinite);

  /* ---------- celestial sphere (angles in degrees) ---------- */
  const okSky = (lat, dec) => num(lat, dec) && Math.abs(lat) <= 90 && Math.abs(dec) <= 90;
  // Horizontal position at hour angle H (0 on the meridian, positive to the west): unit vector and altitude.
  function skyPosition(lat, dec, H) {
    if (!okSky(lat, dec) || !num(H)) return null;
    const p = lat * DEG, d = dec * DEG, h = H * DEG;
    const up = Math.sin(p) * Math.sin(d) + Math.cos(p) * Math.cos(d) * Math.cos(h);
    const north = Math.cos(p) * Math.sin(d) - Math.sin(p) * Math.cos(d) * Math.cos(h);
    const east = -Math.cos(d) * Math.sin(h);
    return { east, north, up, alt: Math.asin(Math.max(-1, Math.min(1, up))) / DEG };
  }
  const maxAltitude = (lat, dec) => (okSky(lat, dec) ? 90 - Math.abs(lat - dec) : null);
  const minAltitude = (lat, dec) => (okSky(lat, dec) ? Math.abs(lat + dec) - 90 : null);
  // 'always' above the horizon, 'never', 'horizon' (grazes it all day) or 'rises' (rises and sets)
  function visibility(lat, dec) {
    if (!okSky(lat, dec)) return null;
    const hi = maxAltitude(lat, dec), lo = minAltitude(lat, dec), z = 1e-9;
    if (Math.abs(hi) < z && Math.abs(lo) < z) return 'horizon';
    if (lo > -z) return 'always';
    if (hi < z) return 'never';
    return 'rises';
  }
  // Hours above the horizon in one turn of the sky (24 h), ignoring refraction.
  function hoursUp(lat, dec) {
    const v = visibility(lat, dec);
    if (v === null) return null;
    if (v !== 'rises') return v === 'never' ? 0 : 24;
    return 2 * Math.acos(-Math.tan(lat * DEG) * Math.tan(dec * DEG)) / DEG / 15;
  }
  const siderealDay = (days = 365.25) => (pos(days) ? 24 * days / (days + 1) : null); // hours

  /* ---------- distance ---------- */
  const parallaxDistance = p => (pos(p) ? 1 / p : null); // arcsec -> parsec
  const parallaxAngle = d => (pos(d) ? 1 / d : null);    // parsec -> arcsec
  const lightTime = d => (num(d) && d >= 0 ? d / C : null); // m -> s

  /* ---------- orbits: a in AU, T in years, M in solar masses ---------- */
  const period = (a, M = 1) => (pos(a, M) ? Math.sqrt(a * a * a / M) : null);
  const axisFromPeriod = (T, M = 1) => (pos(T, M) ? Math.cbrt(M * T * T) : null);
  const centralMass = (a, T) => (pos(a, T) ? a * a * a / (T * T) : null);
  const centralMassSI = (a, T) => (pos(a, T) ? 4 * Math.PI * Math.PI * a * a * a / (G * T * T) : null);
  const okE = e => num(e) && e >= 0 && e < 1;
  const perihelion = (a, e) => (pos(a) && okE(e) ? a * (1 - e) : null);
  const aphelion = (a, e) => (pos(a) && okE(e) ? a * (1 + e) : null);
  // km/s at distance r on an ellipse of semi-major axis a (vis-viva); null outside the reachable range
  function orbitSpeed(r, a, M = 1) {
    if (!pos(r, a, M)) return null;
    const q = 2 / r - 1 / a;
    return q < 0 ? null : VEARTH * Math.sqrt(M * q);
  }

  /* ---------- starlight ---------- */
  const peakWavelength = T => (pos(T) ? WIEN / T : null); // m
  const temperatureFromPeak = lam => (pos(lam) ? WIEN / lam : null);
  const luminosity = (R, T) => (pos(R, T) ? R * R * Math.pow(T / TSUN, 4) : null); // solar units, T in K
  const radiusFrom = (L, T) => (pos(L, T) ? Math.sqrt(L) * Math.pow(TSUN / T, 2) : null);
  const flux = (L, d) => (pos(L, d) ? L / (4 * Math.PI * d * d) : null); // W and m -> W/m²
  const brightnessRatio = dm => (num(dm) ? Math.pow(100, dm / 5) : null);
  const absoluteMagnitude = (m, d) => (num(m) && pos(d) ? m - 5 * Math.log10(d / 10) : null); // d in parsec
  const massLossRate = L => (pos(L) ? L / (C * C) : null); // kg/s

  // Spectral class from surface temperature.
  const CLASSES = [['O', 30000], ['B', 10000], ['A', 7500], ['F', 6000], ['G', 5200], ['K', 3700], ['M', 0]];
  const spectralClass = T => (pos(T) ? CLASSES.find(c => T >= c[1])[0] : null);
  // Main sequence: [temperature K, luminosity in Suns], joined by straight lines on the log-log diagram.
  const MAIN = [[2500, 0.0005], [3000, 0.0025], [3800, 0.07], [5200, 0.45], [5800, 1], [6500, 3], [7300, 7], [9700, 40], [15400, 600], [30000, 5e4], [42000, 5e5]];
  function mainSequence(T) {
    if (!pos(T) || T < MAIN[0][0] || T > MAIN[MAIN.length - 1][0]) return null;
    const i = Math.max(1, MAIN.findIndex(q => q[0] >= T)), a = MAIN[i - 1], b = MAIN[i];
    const f = Math.log(T / a[0]) / Math.log(b[0] / a[0]);
    return a[1] * Math.pow(b[1] / a[1], f);
  }
  // Region of the HR diagram: main, giant, supergiant, dwarf (white dwarf), sparse (few stars), none (no such star)
  function region(R, T) {
    const L = luminosity(R, T), ms = mainSequence(T);
    if (L === null || ms === null) return null;
    if (L > 5e6) return 'none';
    const k = Math.log10(L / ms);
    if (Math.abs(k) <= 0.8) return 'main';
    if (k > 0) return L >= 1e4 ? 'supergiant' : 'giant';
    return R >= 0.005 && R <= 0.03 && T >= 4000 ? 'dwarf' : 'sparse';
  }
  // Approximate sRGB colour of a glowing body, 1000 K to 40000 K.
  function starColor(T) {
    if (!pos(T)) return null;
    const t = Math.max(1000, Math.min(40000, T)) / 100, c = v => Math.round(Math.max(0, Math.min(255, v)));
    return [
      t <= 66 ? 255 : c(329.7 * Math.pow(t - 60, -0.1332)),
      t <= 66 ? c(99.47 * Math.log(t) - 161.12) : c(288.12 * Math.pow(t - 60, -0.0755)),
      t >= 66 ? 255 : t <= 19 ? 0 : c(138.52 * Math.log(t - 10) - 305.04)
    ];
  }

  /* ---------- star lives and black holes ---------- */
  const massLuminosity = M => (pos(M) ? Math.pow(M, 3.5) : null);       // solar units
  const lifetime = M => (pos(M) ? 1e10 * Math.pow(M, -2.5) : null);     // years on the main sequence
  const fate = M => (!pos(M) ? null : M < 0.08 ? 'brown' : M < 8 ? 'dwarf' : M < 25 ? 'neutron' : 'hole');
  const schwarzschild = M => (pos(M) ? 2 * G * M / (C * C) : null);     // kg -> m

  /* ---------- galaxies and expansion ---------- */
  const redshift = (obs, rest) => (pos(obs, rest) ? (obs - rest) / rest : null);
  const observedWavelength = (rest, z) => (pos(rest) && num(z) && z > -1 ? rest * (1 + z) : null);
  const recession = z => (num(z) && z > -1 ? z * C / 1000 : null);      // km/s, good for |z| << 1
  const hubbleSpeed = (H0, d) => (pos(H0) && num(d) && d >= 0 ? H0 * d : null); // km/s/Mpc, Mpc -> km/s
  const hubbleDistance = (v, H0) => (pos(H0) && num(v) && v >= 0 ? v / H0 : null); // Mpc
  const hubbleTime = H0 => (pos(H0) ? 1e6 * PC / (H0 * 1000) / YEAR : null);   // years
  const circlePeriod = (r, v) => (pos(r, v) ? 2 * Math.PI * r / v : null);     // s
  const enclosedMass = (r, v) => (pos(r, v) ? v * v * r / G : null);           // kg

  return {
    G, C, SIGMA, WIEN, MSUN, RSUN, LSUN, TSUN, AU, LY, PC, YEAR, LY_PER_PC, VEARTH, CLASSES, MAIN,
    skyPosition, maxAltitude, minAltitude, visibility, hoursUp, siderealDay,
    parallaxDistance, parallaxAngle, lightTime,
    period, axisFromPeriod, centralMass, centralMassSI, perihelion, aphelion, orbitSpeed,
    peakWavelength, temperatureFromPeak, luminosity, radiusFrom, flux, brightnessRatio, absoluteMagnitude, massLossRate,
    spectralClass, mainSequence, region, starColor,
    massLuminosity, lifetime, fate, schwarzschild,
    redshift, observedWavelength, recession, hubbleSpeed, hubbleDistance, hubbleTime, circlePeriod, enclosedMass
  };
});
