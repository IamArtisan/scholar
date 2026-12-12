// Formulas used by the Physical World and Measurement page's labs and examples, checked by tests/measurement.test.mjs.
// Pure functions in SI units unless a name says otherwise. Works in the browser (window.Measurement) and in Node.
//   - dimensions: exponent vectors over the seven base quantities [M, L, T, I, Θ, N, J]
//   - SI prefixes and unit conversion between systems (SI ↔ CGS) by the method of dimensions
//   - significant figures: counting from a typed string, rounding, + − × ÷ rules
//   - errors: mean, mean absolute error, relative and percentage error, propagation; seeded readings for the lab
//   - vernier calipers and screw gauge: least count, scale reading in whole least counts, zero error
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.Measurement = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  const clean = (x, d = 10) => { const v = +(+x).toFixed(d); return Object.is(v, -0) || Math.abs(v) < 1e-12 ? 0 : v; };

  /* ---------- dimensions ---------- */
  const BASE = ['M', 'L', 'T', 'I', 'Θ', 'N', 'J'];
  const D = (M = 0, L = 0, T = 0, I = 0, K = 0, N = 0, J = 0) => [M, L, T, I, K, N, J];
  // id: [Bengali name, symbol, dimensions, SI unit]
  const QUANTITIES = {
    length: ['দৈর্ঘ্য', 'l', D(0, 1), 'm'],
    mass: ['ভর', 'm', D(1), 'kg'],
    time: ['সময়', 't', D(0, 0, 1), 's'],
    current: ['তড়িৎ প্রবাহ', 'I', D(0, 0, 0, 1), 'A'],
    temperature: ['তাপমাত্রা', 'θ', D(0, 0, 0, 0, 1), 'K'],
    amount: ['পদার্থের পরিমাণ', 'n', D(0, 0, 0, 0, 0, 1), 'mol'],
    luminous: ['দীপন তীব্রতা', 'Iv', D(0, 0, 0, 0, 0, 0, 1), 'cd'],
    period: ['পর্যায়কাল', 'T', D(0, 0, 1), 's'],
    area: ['ক্ষেত্রফল', 'A', D(0, 2), 'm²'],
    volume: ['আয়তন', 'V', D(0, 3), 'm³'],
    density: ['ঘনত্ব', 'ρ', D(1, -3), 'kg m⁻³'],
    velocity: ['বেগ', 'v', D(0, 1, -1), 'm s⁻¹'],
    light: ['আলোর বেগ', 'c', D(0, 1, -1), 'm s⁻¹'],
    acceleration: ['ত্বরণ', 'a', D(0, 1, -2), 'm s⁻²'],
    gravity: ['অভিকর্ষজ ত্বরণ', 'g', D(0, 1, -2), 'm s⁻²'],
    force: ['বল', 'F', D(1, 1, -2), 'N'],
    momentum: ['ভরবেগ', 'p', D(1, 1, -1), 'kg m s⁻¹'],
    energy: ['কাজ বা শক্তি', 'E', D(1, 2, -2), 'J'],
    power: ['ক্ষমতা', 'P', D(1, 2, -3), 'W'],
    pressure: ['চাপ', 'P', D(1, -1, -2), 'Pa'],
    frequency: ['কম্পাঙ্ক', 'f', D(0, 0, -1), 'Hz'],
    omega: ['কৌণিক বেগ', 'ω', D(0, 0, -1), 'rad s⁻¹'],
    wavelength: ['তরঙ্গদৈর্ঘ্য', 'λ', D(0, 1), 'm'],
    radius: ['ব্যাসার্ধ', 'r', D(0, 1), 'm'],
    height: ['উচ্চতা', 'h', D(0, 1), 'm'],
    tension: ['টান', 'F', D(1, 1, -2), 'N'],
    lineDensity: ['রৈখিক ঘনত্ব', 'μ', D(1, -1), 'kg m⁻¹'],
    spring: ['স্প্রিং ধ্রুবক', 'k', D(1, 0, -2), 'N m⁻¹'],
    G: ['মহাকর্ষীয় ধ্রুবক', 'G', D(-1, 3, -2), 'N m² kg⁻²'],
    planck: ['প্ল্যাঙ্কের ধ্রুবক', 'h', D(1, 2, -1), 'J s'],
    charge: ['আধান', 'q', D(0, 0, 1, 1), 'C'],
    voltage: ['বিভব পার্থক্য', 'V', D(1, 2, -3, -1), 'V'],
    resistance: ['রোধ', 'R', D(1, 2, -3, -2), 'Ω'],
    viscosity: ['সান্দ্রতাঙ্ক', 'η', D(1, -1, -1), 'Pa s'],
    strain: ['বিকৃতি', 'ε', D(), '—'],
    angle: ['কোণ', 'θ', D(), 'rad']
  };
  const dim = id => (QUANTITIES[id] ? QUANTITIES[id][2].slice() : null);
  const dimMul = (a, b) => a.map((x, i) => clean(x + b[i]));
  const dimDiv = (a, b) => a.map((x, i) => clean(x - b[i]));
  const dimPow = (a, k) => a.map(x => clean(x * k));
  const dimEq = (a, b) => a.every((x, i) => Math.abs(x - b[i]) < 1e-9);
  const dimless = a => a.every(x => Math.abs(x) < 1e-9);
  // product of [id, exponent] factors; unknown ids and exponent 0 are skipped
  function product(factors) {
    let d = D();
    for (const [id, e] of factors || []) { const q = dim(id); if (q && e) d = dimMul(d, dimPow(q, e)); }
    return d;
  }
  const SUP = { '-': '⁻', 0: '⁰', 1: '¹', 2: '²', 3: '³', 4: '⁴', 5: '⁵', 6: '⁶', 7: '⁷', 8: '⁸', 9: '⁹' };
  const expStr = e => {
    if (e === 1) return '';
    if (Number.isInteger(e)) return String(e).split('').map(c => SUP[c]).join('');
    const h = e * 2;
    if (Number.isInteger(h)) return '^(' + (h < 0 ? '−' : '') + Math.abs(h) + '/2)';
    return '^(' + clean(e, 3) + ')';
  };
  // "[MLT⁻²]"; dimensionless gives "[M⁰L⁰T⁰]"
  function dimStr(d) {
    if (!d) return '—';
    if (dimless(d)) return '[M⁰L⁰T⁰]';
    return '[' + d.map((e, i) => (Math.abs(e) < 1e-9 ? '' : BASE[i] + expStr(e))).join('') + ']';
  }
  // Is lhs = (dimensionless constant) × Π factors dimensionally correct?
  function checkEquation(lhsId, factors) {
    const lhs = dim(lhsId), rhs = product(factors);
    return { lhs, rhs, ok: !!lhs && dimEq(lhs, rhs), lhsStr: dimStr(lhs), rhsStr: dimStr(rhs) };
  }
  // Method of dimensions: target ∝ b1^x b2^y b3^z, solved for x, y, z from the M, L, T rows (Cramer's rule).
  // null when the three bases are not independent in M, L, T.
  function solveExponents(target, bases) {
    if (!target || !bases || bases.length !== 3) return null;
    const A = [0, 1, 2].map(r => bases.map(b => b[r]));
    const t = [0, 1, 2].map(r => target[r]);
    const det = m => m[0][0] * (m[1][1] * m[2][2] - m[1][2] * m[2][1]) - m[0][1] * (m[1][0] * m[2][2] - m[1][2] * m[2][0]) + m[0][2] * (m[1][0] * m[2][1] - m[1][1] * m[2][0]);
    const d0 = det(A);
    if (Math.abs(d0) < 1e-12) return null;
    const out = [0, 1, 2].map(c => det(A.map((row, r) => row.map((v, k) => (k === c ? t[r] : v)))) / d0).map(x => clean(x, 9));
    // the other base dimensions (I, Θ, N, J) must also balance
    const back = product([]).map((_, i) => bases.reduce((s, b, k) => s + b[i] * out[k], 0));
    return dimEq(back, target) ? out : null;
  }
  // Change of unit system: n2 = n1 (M1/M2)^a (L1/L2)^b (T1/T2)^c, ratios = [M1/M2, L1/L2, T1/T2].
  const SI_TO_CGS = [1000, 100, 1];
  const convertSystem = (n1, d, ratios = SI_TO_CGS) => n1 * Math.pow(ratios[0], d[0]) * Math.pow(ratios[1], d[1]) * Math.pow(ratios[2], d[2]);

  /* ---------- SI prefixes ---------- */
  // [symbol, power of ten, English, Bengali]
  const PREFIXES = [
    ['E', 18, 'exa', 'এক্সা'], ['P', 15, 'peta', 'পেটা'], ['T', 12, 'tera', 'টেরা'], ['G', 9, 'giga', 'গিগা'],
    ['M', 6, 'mega', 'মেগা'], ['k', 3, 'kilo', 'কিলো'], ['h', 2, 'hecto', 'হেক্টো'], ['da', 1, 'deca', 'ডেকা'],
    ['', 0, '', '(কোনোটি নয়)'], ['d', -1, 'deci', 'ডেসি'], ['c', -2, 'centi', 'সেন্টি'], ['m', -3, 'milli', 'মিলি'],
    ['μ', -6, 'micro', 'মাইক্রো'], ['n', -9, 'nano', 'ন্যানো'], ['p', -12, 'pico', 'পিকো'], ['f', -15, 'femto', 'ফেমটো'], ['a', -18, 'atto', 'অ্যাটো']
  ];
  // v in (prefix 10^from)unit^power → (prefix 10^to)unit^power, e.g. 1 cm² → m²: convertPrefix(1, -2, 0, 2) = 1e-4
  function convertPrefix(v, from, to, power = 1) {
    if (!Number.isFinite(v)) return null;
    const k = (from - to) * power;
    const r = k >= 0 ? v * Math.pow(10, k) : v / Math.pow(10, -k);
    return r === 0 ? 0 : +r.toPrecision(12);
  }
  // x = mantissa × 10^exp with 1 ≤ |mantissa| < 10
  function sci(x) {
    if (!Number.isFinite(x) || x === 0) return { m: Number.isFinite(x) ? 0 : null, e: 0 };
    let e = Math.floor(Math.log10(Math.abs(x)));
    let m = +(x / Math.pow(10, e)).toPrecision(12);
    if (Math.abs(m) >= 10) { m = +(m / 10).toPrecision(12); e += 1; }
    return { m, e };
  }

  /* ---------- significant figures ---------- */
  // Reads a typed number such as "0.004050", "2500", "3.00e8", "3.00×10^8", "−1.20" (Bengali digits allowed).
  // digits: each digit with kind 'lead' (not significant), 'sig', or 'amb' (trailing zero of a whole number without
  // a decimal point: may or may not be significant). n counts the sure ones, nMax includes the ambiguous ones.
  function sigFigs(input) {
    let s = String(input == null ? '' : input).trim()
      .replace(/[০-৯]/g, c => '০১২৩৪৫৬৭৮৯'.indexOf(c))
      .replace(/[−–]/g, '-').replace(/\s+/g, '')
      .replace(/(?:[×xX*])10\^?/, 'e');
    const m = /^([+-]?)(\d*)(?:\.(\d*))?(?:[eE]([+-]?\d+))?$/.exec(s);
    if (!m || !(m[2] + (m[3] || '')).length) return { ok: false };
    const sign = m[1] === '-' ? -1 : 1, ip = m[2], fp = m[3] || '', hasPoint = m[3] !== undefined, exp = m[4] ? parseInt(m[4], 10) : 0;
    const all = (ip + fp).split('');
    const first = all.findIndex(c => c !== '0');
    let last = -1; for (let i = all.length - 1; i >= 0; i--) if (all[i] !== '0') { last = i; break; }
    const digits = all.map((ch, i) => {
      let kind;
      if (first < 0 || i < first) kind = 'lead';
      else if (i <= last) kind = 'sig';
      else kind = hasPoint || i >= ip.length ? 'sig' : 'amb';
      return { ch, kind, frac: i >= ip.length };
    });
    let n = digits.filter(d => d.kind === 'sig').length;
    const amb = digits.filter(d => d.kind === 'amb').length;
    const zero = first < 0;
    if (zero) { n = hasPoint && fp.length ? fp.length : 1; digits.forEach(d => { d.kind = 'lead'; }); }
    const value = sign * Number((ip || '0') + '.' + (fp || '0')) * Math.pow(10, exp);
    return { ok: true, n, nMax: n + amb, ambiguous: amb > 0, zero, digits, intLen: ip.length, hasPoint, exp, sign,
      decimals: Math.max(0, fp.length - exp), value: clean(value, 12) };
  }
  // x rounded to n significant figures (half away from zero), as a string that keeps trailing zeros, e.g. 9.96 → "10.0"
  function toSig(x, n) {
    n = Math.max(1, Math.min(15, Math.round(n)));
    if (!Number.isFinite(x)) return '—';
    if (x === 0) return n > 1 ? '0.' + '0'.repeat(n - 1) : '0';
    const sgn = x < 0 ? '-' : '', a = Math.abs(x);
    const e = Math.floor(Math.log10(a));
    const f = Math.pow(10, n - 1 - e);
    let r = Math.round(a * f * (1 + 1e-12)) / f;
    const e2 = Math.floor(Math.log10(r) + 1e-12);
    const dec = Math.max(0, n - 1 - e2);
    if (dec > 20 || e2 > 20) return sgn + r.toPrecision(n);
    return sgn + r.toFixed(dec);
  }
  const roundSig = (x, n) => Number(toSig(x, n));
  // x rounded to d decimal places (half away from zero) as a string
  function toDecimals(x, d) {
    const f = Math.pow(10, d);
    const r = Math.sign(x) * Math.round(Math.abs(x) * f * (1 + 1e-12)) / f;
    return (Object.is(r, -0) ? 0 : r).toFixed(d);
  }
  // Addition / subtraction: keep as many decimal places as the term with the fewest.
  function addSig(terms) {
    const p = terms.map(sigFigs);
    if (!p.length || p.some(q => !q.ok)) return null;
    const sum = p.reduce((s, q) => s + q.value, 0);
    const d = Math.min(...p.map(q => q.decimals));
    return { value: clean(sum, 12), decimals: d, text: toDecimals(sum, d) };
  }
  // Multiplication / division: keep as many significant figures as the factor with the fewest. ops: '*' or '/' per term after the first.
  function mulSig(terms, ops) {
    const p = terms.map(sigFigs);
    if (!p.length || p.some(q => !q.ok)) return null;
    let v = p[0].value;
    for (let i = 1; i < p.length; i++) {
      if (ops && ops[i - 1] === '/') { if (p[i].value === 0) return null; v /= p[i].value; } else v *= p[i].value;
    }
    const n = Math.min(...p.map(q => q.n));
    return { value: clean(v, 12), n, text: toSig(v, n) };
  }

  /* ---------- errors ---------- */
  // Repeated readings: mean, each absolute deviation, mean absolute error, relative and percentage error.
  function stats(xs) {
    const a = (xs || []).filter(Number.isFinite);
    if (!a.length) return null;
    const mean = clean(a.reduce((s, x) => s + x, 0) / a.length);
    const devs = a.map(x => clean(Math.abs(x - mean)));
    const mae = clean(devs.reduce((s, x) => s + x, 0) / a.length);
    const rel = mean === 0 ? null : mae / Math.abs(mean);
    return { n: a.length, mean, devs, mae, rel, pct: rel === null ? null : rel * 100, min: Math.min(...a), max: Math.max(...a) };
  }
  // Absolute, relative and percentage error of one reading against a known true value.
  function errorOf(measured, trueValue) {
    const abs = Math.abs(measured - trueValue);
    const rel = trueValue === 0 ? null : abs / Math.abs(trueValue);
    return { abs: clean(abs), rel, pct: rel === null ? null : rel * 100 };
  }
  // Q = Π x^p: relative error of Q = Σ |p| Δx / |x|. terms: [[x, Δx, p], ...]. null if any x is 0.
  function relErrProduct(terms) {
    let r = 0;
    for (const [x, dx, p] of terms) { if (x === 0) return null; r += Math.abs(p) * Math.abs(dx) / Math.abs(x); }
    return r;
  }
  // Q = A ± B: absolute errors add.
  const absErrSum = errs => errs.reduce((s, e) => s + Math.abs(e), 0);
  // seeded random numbers for the error lab (mulberry32) and a normal deviate (Box–Muller)
  function rng(seed) {
    let a = (seed >>> 0) || 1;
    return function () {
      a = (a + 0x6D2B79F5) >>> 0;
      let t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function gauss(r) { const u = Math.max(r(), 1e-12), v = r(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); }
  // n readings of a true value with a systematic offset (bias) and a random spread (standard deviation), rounded to the least count lc
  function simulateReadings(trueValue, bias, spread, n, seed, lc = 0.01) {
    const r = rng(seed), out = [];
    for (let i = 0; i < n; i++) out.push(clean(Math.round((trueValue + bias + spread * gauss(r)) / lc) * lc));
    return out;
  }

  /* ---------- vernier calipers and screw gauge ---------- */
  const leastCount = (unit, n) => (n > 0 ? clean(unit / n) : null);
  // n vernier divisions = m main divisions (usually m = n − 1): vernier constant = 1 MSD − 1 VSD
  const vernierConstant = (msd, n, m = n - 1) => (n > 0 ? clean(msd - (m * msd) / n) : null);
  // pitch = distance moved / number of full turns
  const pitch = (distance, turns) => (turns > 0 ? clean(distance / turns) : null);
  // What the scales show when the vernier (or thimble) zero stands at x on the main (or linear) scale.
  // unit = 1 MSD (or the pitch), n = vernier (or circular) divisions. The reading is a whole number of least counts:
  // main = whole main divisions passed (negative left of zero), div = coinciding vernier (or circular) division 0…n−1.
  function scaleReading(x, unit, n) {
    const lc = unit / n;
    const P = Math.round(+(x / lc).toFixed(6));
    const main = Math.floor(P / n);
    const div = P - main * n;
    return { lc: clean(lc), count: P, main, div, msr: clean(main * unit), reading: clean(P * lc) };
  }
  // reading = main scale reading + coinciding division × least count
  const reading = (msr, div, lc) => clean(msr + div * lc);
  // Zero error from the coinciding division k with the jaws closed. sign +1: vernier zero right of the main zero
  // (screw gauge: circular zero below the reference line) → +k·LC. sign −1: left of it (above the line) → −(n − k)·LC.
  function zeroError(k, n, lc, sign) {
    if (!k) return 0;
    return clean(sign < 0 ? -(n - k) * lc : k * lc);
  }
  // corrected reading = observed reading − zero error (with its sign)
  const corrected = (observed, z) => clean(observed - z);

  /* ---------- formulas used in the examples ---------- */
  const pendulumPeriod = (l, g = 9.8) => (l >= 0 && g > 0 ? 2 * Math.PI * Math.sqrt(l / g) : null);
  const gFromPendulum = (l, T) => (T > 0 ? (4 * Math.PI * Math.PI * l) / (T * T) : null);
  const cylinderVolume = (d, h) => (Math.PI * d * d * h) / 4;
  const sphereVolume = r => (4 / 3) * Math.PI * r * r * r;
  const circleArea = d => (Math.PI * d * d) / 4;

  return { BASE, QUANTITIES, dim, dimMul, dimDiv, dimPow, dimEq, dimless, product, dimStr, checkEquation, solveExponents,
    SI_TO_CGS, convertSystem, PREFIXES, convertPrefix, sci, sigFigs, toSig, roundSig, toDecimals, addSig, mulSig,
    stats, errorOf, relErrProduct, absErrSum, rng, gauss, simulateReadings,
    leastCount, vernierConstant, pitch, scaleReading, reading, zeroError, corrected,
    pendulumPeriod, gFromPendulum, cylinderVolume, sphereVolume, circleArea };
});
