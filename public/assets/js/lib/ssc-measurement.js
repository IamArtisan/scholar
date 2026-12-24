// Formulas used by the SSC Physical Quantities and Measurement page's labs and examples, checked by
// tests/ssc-measurement.test.mjs. The page also uses measurement.js (prefixes, dimensions, vernier and screw gauge).
// Works in the browser (window.SscMeasurement) and in Node.
//   - what an instrument of a given least count shows, and the range the true value lies in
//   - the zoom windows of the "one object, three instruments" lab
//   - how an error in one side grows in an area or a volume
//   - checking a student's scale reading, parsing typed numbers, printing results
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.SscMeasurement = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  const clean = (x, d = 10) => { const v = +(+x).toFixed(d); return Math.abs(v) < 1e-12 ? 0 : v; };

  // Least counts in mm: metre scale, vernier calipers (10 divisions), screw gauge (pitch 1 mm, 100 divisions)
  const INSTRUMENTS = [
    { id: 'ruler', name: 'মিটার স্কেল', lc: 1, d: 0 },
    { id: 'vernier', name: 'ভার্নিয়ার ক্যালিপার্স', lc: 0.1, d: 1 },
    { id: 'screw', name: 'স্ক্রু গজ', lc: 0.01, d: 2 }
  ];
  // Nearest mark of an instrument, with the ±½ least count range around it. pct is null for a zero reading.
  function instrumentReading(x, lc) {
    if (!Number.isFinite(x) || x < 0 || !(lc > 0)) return null;
    const r = clean(Math.round(clean(x / lc, 6)) * lc), half = clean(lc / 2);
    return { reading: r, half, lo: clean(Math.max(0, r - half)), hi: clean(r + half), pct: r > 0 ? half / r * 100 : null };
  }
  // The window [lo, hi] of `cells` marks, each lc apart, that holds x, and the cell x falls in (0 … cells − 1).
  function zoomWindow(x, lc, cells = 10) {
    if (!Number.isFinite(x) || x < 0 || !(lc > 0)) return null;
    const k = Math.floor(clean(x / lc, 6)), start = Math.floor(k / cells) * cells;
    return { lo: clean(start * lc), hi: clean((start + cells) * lc), cell: k - start };
  }

  // A side a ± da raised to `power` (1 length, 2 square, 3 cube): nominal, smallest and largest value,
  // absolute error (largest − nominal) and percentage errors, exact and by the short rule n·Δa/a.
  function powerError(a, da, power) {
    if (!(a > 0) || !(da >= 0) || ![1, 2, 3].includes(power)) return null;
    const v = Math.pow(a, power), lo = Math.pow(Math.max(0, a - da), power), hi = Math.pow(a + da, power);
    return { v: clean(v), lo: clean(lo), hi: clean(hi), abs: clean(hi - v), pct: (hi - v) / v * 100, quick: power * da / a * 100 };
  }
  // Same for a rectangle (l ± dl) × (w ± dw).
  function areaError(l, dl, w, dw) {
    if (!(l > 0) || !(w > 0) || !(dl >= 0) || !(dw >= 0)) return null;
    const v = l * w, hi = (l + dl) * (w + dw), lo = Math.max(0, l - dl) * Math.max(0, w - dw);
    return { v: clean(v), lo: clean(lo), hi: clean(hi), abs: clean(hi - v), pct: (hi - v) / v * 100, quick: (dl / l + dw / w) * 100 };
  }

  // Ids from `table` (id: [name, symbol, dimensions, unit]) whose dimensions equal d, limited to `ids`.
  const QUANTITY_IDS = ['length', 'mass', 'time', 'area', 'volume', 'density', 'velocity', 'acceleration', 'force', 'momentum', 'energy', 'power', 'pressure', 'frequency', 'G', 'spring'];
  const identify = (d, table, ids = QUANTITY_IDS) => ids.filter(id => table[id] && table[id][2].every((e, i) => e === (d[i] || 0)));

  // Compares a student's main (or linear) scale reading and division with the right ones.
  function checkReading(main, div, trueMain, trueDiv) {
    if (main === null || div === null) return 'empty';
    const m = Math.abs(main - trueMain) < 1e-6, v = Math.abs(div - trueDiv) < 1e-6;
    return m && v ? 'ok' : m ? 'div' : v ? 'main' : 'both';
  }
  // "২.৫", "2.5", "−3", "1e3" → number; anything else → null
  function parseNum(s) {
    const t = String(s == null ? '' : s).trim().replace(/[০-৯]/g, c => '০১২৩৪৫৬৭৮৯'.indexOf(c)).replace(/[−–]/g, '-').replace(/,/g, '');
    if (!/^[+-]?(\d+\.?\d*|\.\d+)(e[+-]?\d{1,2})?$/i.test(t)) return null;
    return clean(Number(t), 15) === 0 ? 0 : Number(t);
  }
  const sup = n => String(n).split('').map(c => (c === '-' ? '⁻' : '⁰¹²³⁴⁵⁶⁷⁸⁹'[c])).join('');
  // plain number, or m × 10ⁿ when it is very large or very small
  function pretty(x) {
    if (x === null || !Number.isFinite(x)) return '—';
    const a = Math.abs(x);
    if (a === 0 || (a >= 1e-3 && a < 1e6)) return String(+x.toPrecision(8)).replace('-', '−');
    const [m, e] = x.toExponential(4).split('e');
    return String(+m).replace('-', '−') + ' × 10' + sup(+e);
  }

  /* ---------- formulas used in the examples ---------- */
  const kmhToMs = v => clean(v * 1000 / 3600);
  const msToKmh = v => clean(v * 3600 / 1000);
  const density = (m, V) => (V > 0 ? m / V : null);
  const cylinderVolume = (d, h) => Math.PI * d * d * h / 4;
  const kineticEnergy = (m, v) => 0.5 * m * v * v;
  // thickness of one item from a stack (or tight coil) of n
  const perItem = (total, n) => (n > 0 ? clean(total / n) : null);

  return { INSTRUMENTS, instrumentReading, zoomWindow, powerError, areaError, QUANTITY_IDS, identify, checkReading, parseNum, sup, pretty,
    kmhToMs, msToKmh, density, cylinderVolume, kineticEnergy, perItem };
});
