// Ideal gas and kinetic theory formulas used by the Ideal Gas page's labs and examples,
// checked by tests/ideal-gas.test.mjs.
// Pure functions in SI units (Pa, m³, K, kg/mol, m/s, J). Temperatures in °C are named "C".
// The particle box and the random walk use a seeded RNG so every run (and every test) is the same.
// Works in the browser (window.IdealGas) and in Node.
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.IdealGas = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  const R = 8.314;            // J mol⁻¹ K⁻¹
  const NA = 6.022e23;        // mol⁻¹
  const kB = R / NA;          // ≈ 1.38 × 10⁻²³ J K⁻¹
  const ATM = 1.013e5;        // Pa
  const T0 = 273;             // 0 °C in kelvin, the textbook rounding
  const MMHG_PER_KPA = 7.50062;
  // molar masses in kg/mol
  const GASES = {
    H2: { M: 0.002, f: 5, name: 'হাইড্রোজেন (H₂)' },
    He: { M: 0.004, f: 3, name: 'হিলিয়াম (He)' },
    N2: { M: 0.028, f: 5, name: 'নাইট্রোজেন (N₂)' },
    O2: { M: 0.032, f: 5, name: 'অক্সিজেন (O₂)' },
    CO2: { M: 0.044, f: 5, name: 'কার্বন ডাইঅক্সাইড (CO₂)' }
  };
  const ok = x => Number.isFinite(x);
  const clean = x => (Math.abs(x) < 1e-15 ? 0 : x);

  const cToK = c => c + T0;
  const kToC = k => k - T0;

  /* ---------- gas laws (any consistent units; temperatures in kelvin) ---------- */
  // Boyle (T constant): P1V1 = P2V2. Returns the new pressure, null when V2 ≤ 0.
  const boyle = (P1, V1, V2) => (V2 > 0 ? (P1 * V1) / V2 : null);
  // Charles (P constant): V1/T1 = V2/T2. null when T1 ≤ 0.
  const charles = (V1, T1, T2) => (T1 > 0 ? (V1 * T2) / T1 : null);
  // Pressure law (V constant): P1/T1 = P2/T2. null when T1 ≤ 0.
  const pressureLaw = (P1, T1, T2) => (T1 > 0 ? (P1 * T2) / T1 : null);
  // Combined law P1V1/T1 = P2V2/T2 solved for V2. null for a zero denominator.
  const combinedV2 = (P1, V1, T1, P2, T2) => (P2 > 0 && T1 > 0 ? (P1 * V1 * T2) / (T1 * P2) : null);

  /* ---------- ideal gas equation PV = nRT ---------- */
  const pressure = (n, T, V) => (V > 0 ? (n * R * T) / V : null);
  const volume = (n, T, P) => (P > 0 ? (n * R * T) / P : null);
  const moles = (P, V, T) => (T > 0 ? (P * V) / (R * T) : null);
  const temperature = (P, V, n) => (n > 0 ? (P * V) / (n * R) : null);
  // number of molecules N = PV / (kT)
  const molecules = (P, V, T) => (T > 0 ? (P * V) / (kB * T) : null);
  // density ρ = PM / (RT)
  const density = (P, M, T) => (T > 0 ? (P * M) / (R * T) : null);

  /* ---------- kinetic theory ---------- */
  // P = ⅓ρc̄², with c̄² the mean square speed
  const kineticPressure = (rho, cRms) => (rho * cRms * cRms) / 3;
  const rmsFromPressure = (P, rho) => (rho > 0 && P >= 0 ? Math.sqrt((3 * P) / rho) : null);
  // the three characteristic speeds of the Maxwell distribution
  const vrms = (T, M) => (M > 0 && T >= 0 ? Math.sqrt((3 * R * T) / M) : null);
  const vavg = (T, M) => (M > 0 && T >= 0 ? Math.sqrt((8 * R * T) / (Math.PI * M)) : null);
  const vmp = (T, M) => (M > 0 && T >= 0 ? Math.sqrt((2 * R * T) / M) : null);
  // temperature at which the rms speed is v
  const tempForVrms = (v, M) => (M * v * v) / (3 * R);
  // rms speed of N molecules with the given speeds (the textbook "five molecules" sum)
  function rmsOf(speeds) {
    if (!speeds || !speeds.length) return null;
    return Math.sqrt(speeds.reduce((s, v) => s + v * v, 0) / speeds.length);
  }
  function meanOf(speeds) {
    if (!speeds || !speeds.length) return null;
    return speeds.reduce((s, v) => s + v, 0) / speeds.length;
  }
  // Maxwell speed distribution f(v) in s/m (probability per unit speed); 0 for T ≤ 0.
  function maxwell(v, T, M) {
    if (!(T > 0) || !(M > 0) || v < 0) return 0;
    const a = M / (2 * R * T);
    return 4 * Math.PI * Math.pow(a / Math.PI, 1.5) * v * v * Math.exp(-a * v * v);
  }
  // mean kinetic energy of one molecule, ³⁄₂kT, and of n moles of an ideal gas, ³⁄₂nRT
  const meanKE = T => 1.5 * kB * T;
  const translationalKE = (n, T) => 1.5 * n * R * T;

  /* ---------- degrees of freedom and equipartition ---------- */
  const DOF = { mono: 3, di: 5, poly: 6 };
  const dof = kind => DOF[kind] || null;
  // internal energy U = (f/2) nRT, molar heat capacities and γ
  const internalEnergy = (f, n, T) => (f / 2) * n * R * T;
  const cv = f => (f / 2) * R;
  const cp = f => (f / 2 + 1) * R;
  const gamma = f => (f > 0 ? 1 + 2 / f : null);
  const energyPerDof = T => 0.5 * kB * T;

  /* ---------- mean free path ---------- */
  // λ = kT / (√2 π d² P) and from number density λ = 1 / (√2 π d² n_v)
  const meanFreePath = (d, T, P) => (d > 0 && P > 0 && T > 0 ? (kB * T) / (Math.SQRT2 * Math.PI * d * d * P) : null);
  const meanFreePathN = (d, nv) => (d > 0 && nv > 0 ? 1 / (Math.SQRT2 * Math.PI * d * d * nv) : null);
  // collisions per second = mean speed / λ
  const collisionRate = (d, T, P, M) => { const l = meanFreePath(d, T, P); return l ? vavg(T, M) / l : null; };

  /* ---------- humidity ---------- */
  // saturated vapour pressure (Magnus–Tetens approximation), kPa, for t in °C (good for about −20 to 50 °C)
  const svp = tC => 0.6108 * Math.exp((17.27 * tC) / (tC + 237.3));
  const svpMmHg = tC => svp(tC) * MMHG_PER_KPA;
  // relative humidity in % from f (vapour pressure at the dew point) and F (saturated at the air temperature)
  const relHumidity = (f, F) => (F > 0 && f >= 0 ? (100 * f) / F : null);
  // relative humidity from air temperature and dew point
  const rhFromDew = (tC, tdC) => 100 * svp(tdC) / svp(tC);
  // dew point from air temperature and relative humidity (inverse of the Magnus formula); null for RH ≤ 0
  function dewPoint(tC, rh) {
    if (!(rh > 0)) return null;
    const g = Math.log(Math.min(rh, 100) / 100) + (17.27 * tC) / (tC + 237.3);
    return (237.3 * g) / (17.27 - g);
  }
  // From a table: the temperature whose saturated pressure matches f, by linear interpolation in rows [[t, F], ...].
  function dewFromTable(f, rows) {
    for (let i = 0; i + 1 < rows.length; i++) {
      const [t1, p1] = rows[i], [t2, p2] = rows[i + 1];
      if ((f - p1) * (f - p2) <= 0 && p2 !== p1) return t1 + ((f - p1) * (t2 - t1)) / (p2 - p1);
    }
    return null;
  }

  /* ---------- seeded randomness ---------- */
  // mulberry32: returns a function giving numbers in [0, 1)
  function rng(seed) {
    let a = seed >>> 0;
    return function () {
      a = (a + 0x6d2b79f5) >>> 0;
      let t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  // standard normal pair by Box–Muller
  function gauss(r) {
    const u = Math.max(r(), 1e-12), v = r();
    return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
  }

  /* ---------- particles in a box (2D picture, used by the hero lab) ---------- */
  // n particles at random positions in [0, w] × [0, h]; velocity components are standard normal
  // (multiply by a speed scale when stepping). The set is rescaled so the mean square speed is exactly 2
  // (1 per component), which keeps the picture's speed tied to √T.
  function makeParticles(n, seed, w, h) {
    const r = rng(seed), ps = [];
    for (let i = 0; i < n; i++) ps.push({ x: r() * w, y: r() * h, vx: gauss(r), vy: gauss(r) });
    const ms = ps.reduce((s, p) => s + p.vx * p.vx + p.vy * p.vy, 0) / Math.max(n, 1);
    const k = ms > 0 ? Math.sqrt(2 / ms) : 1;
    ps.forEach(p => { p.vx *= k; p.vy *= k; });
    return ps;
  }
  // Moves every particle by v × scale × dt inside [0, w] × [0, h], bouncing elastically off the walls.
  // Returns the number of wall hits and the momentum given to the walls (Σ 2|v|, in picture units).
  function stepParticles(ps, dt, scale, w, h) {
    let hits = 0, impulse = 0;
    if (!(dt > 0) || !(w > 0) || !(h > 0)) return { hits, impulse };
    for (const p of ps) {
      p.x += p.vx * scale * dt; p.y += p.vy * scale * dt;
      if (p.x < 0) { p.x = Math.min(-p.x, w); p.vx = Math.abs(p.vx); hits++; impulse += 2 * p.vx * scale; }
      else if (p.x > w) { p.x = Math.max(2 * w - p.x, 0); p.vx = -Math.abs(p.vx); hits++; impulse += 2 * Math.abs(p.vx) * scale; }
      if (p.y < 0) { p.y = Math.min(-p.y, h); p.vy = Math.abs(p.vy); hits++; impulse += 2 * p.vy * scale; }
      else if (p.y > h) { p.y = Math.max(2 * h - p.y, 0); p.vy = -Math.abs(p.vy); hits++; impulse += 2 * Math.abs(p.vy) * scale; }
    }
    return { hits, impulse };
  }
  // kinetic-theory pressure of the 2D picture (unit mass): P = N m⟨v²⟩ / (2A) = N·scale² / (w·h),
  // because makeParticles sets ⟨v²⟩ = 2 scale². The measured wall impulse per unit time per unit perimeter averages to this.
  const boxPressure2D = (n, scale, w, h) => (w > 0 && h > 0 ? (n * scale * scale) / (w * h) : null);
  // keep particles inside a box that has just become narrower
  function confine(ps, w, h) { for (const p of ps) { p.x = Math.min(Math.max(p.x, 0), w); p.y = Math.min(Math.max(p.y, 0), h); } return ps; }
  // seeded random walk of `steps` straight flights of length `len`, reflected inside [0, w] × [0, h], from the centre
  function randomWalk(steps, len, seed, w, h) {
    const r = rng(seed), pts = [[w / 2, h / 2]];
    let x = w / 2, y = h / 2;
    for (let i = 0; i < steps; i++) {
      const a = r() * 2 * Math.PI;
      x += len * Math.cos(a); y += len * Math.sin(a);
      if (x < 0) x = -x; if (x > w) x = 2 * w - x;
      if (y < 0) y = -y; if (y > h) y = 2 * h - y;
      x = Math.min(Math.max(x, 0), w); y = Math.min(Math.max(y, 0), h);
      pts.push([clean(x), clean(y)]);
    }
    return pts;
  }

  return { R, NA, kB, ATM, T0, MMHG_PER_KPA, GASES, cToK, kToC,
    boyle, charles, pressureLaw, combinedV2,
    pressure, volume, moles, temperature, molecules, density,
    kineticPressure, rmsFromPressure, vrms, vavg, vmp, tempForVrms, rmsOf, meanOf, maxwell, meanKE, translationalKE,
    dof, internalEnergy, cv, cp, gamma, energyPerDof,
    meanFreePath, meanFreePathN, collisionRate,
    svp, svpMmHg, relHumidity, rhFromDew, dewPoint, dewFromTable,
    rng, makeParticles, stepParticles, boxPressure2D, confine, randomWalk };
});
