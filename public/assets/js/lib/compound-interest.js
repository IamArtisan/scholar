// Formulas used by the Compound interest page's labs and examples, checked by tests/compound-interest.test.mjs.
// Pure functions. Money in taka, rates in percent per year (rPct = 10 means 10%), time in years.
// n = compounding periods per year (1 yearly, 2 half-yearly, 4 quarterly, 12 monthly, 365 daily, Infinity continuous).
// Works in the browser (window.CompoundInterest) and in Node.
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.CompoundInterest = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  const PERIODS = { yearly: 1, half: 2, quarterly: 4, monthly: 12, daily: 365, continuous: Infinity };
  const clean = x => (Math.abs(x) < 1e-9 ? 0 : x);
  const num = x => (Number.isFinite(+x) ? +x : 0);

  /* ---------- growth factor ---------- */
  // (1 + r/n)^(n t), computed through log1p / exp so that a huge n (or n = Infinity) stays accurate and finite.
  function factor(rPct, t, n = 1) {
    const r = num(rPct) / 100, T = Math.max(0, num(t));
    if (T === 0 || r === 0) return 1;
    if (n === Infinity || n > 1e15) return Math.exp(r * T);
    const N = Math.max(1, num(n));
    if (r / N <= -1) return 0; // a rate of −100% per period wipes the money out
    return Math.exp(N * T * Math.log1p(r / N));
  }

  /* ---------- simple and compound interest ---------- */
  // Simple interest: I = P r t, A = P + I
  function simple(P, rPct, t) {
    const I = num(P) * (num(rPct) / 100) * Math.max(0, num(t));
    return { interest: clean(I), amount: clean(num(P) + I) };
  }
  // Compound interest: A = P (1 + r/n)^(nt), I = A − P
  function compound(P, rPct, t, n = 1) {
    const A = num(P) * factor(rPct, t, n);
    return { amount: clean(A), interest: clean(A - num(P)) };
  }
  // Split of the compound amount into principal, simple-interest part, and interest earned on interest.
  function split(P, rPct, t, n = 1) {
    const s = simple(P, rPct, t), c = compound(P, rPct, t, n);
    return { principal: num(P), simplePart: s.interest, onInterest: clean(c.amount - s.amount), amount: c.amount };
  }
  // Year-by-year table for yearly compounding: start, interest that year, end.
  function yearTable(P, rPct, years) {
    const rows = []; let bal = num(P);
    const Y = Math.max(0, Math.floor(num(years)));
    for (let y = 1; y <= Y; y++) {
      const I = bal * num(rPct) / 100;
      rows.push({ year: y, start: bal, interest: I, end: bal + I });
      bal += I;
    }
    return rows;
  }

  /* ---------- rates and time ---------- */
  // Effective annual rate (in %) of a nominal rate compounded n times a year: (1 + r/n)^n − 1
  const effectiveRate = (rPct, n = 1) => clean((factor(rPct, 1, n) - 1) * 100);
  // Exact years to double: ln 2 / (n ln(1 + r/n)); null if the money never doubles (r ≤ 0).
  function doublingTime(rPct, n = 1) {
    if (!(num(rPct) > 0)) return null;
    return Math.LN2 / Math.log(factor(rPct, 1, n));
  }
  // Rule of 72 (and 70) estimate of the doubling time; null for r ≤ 0.
  const rule72 = rPct => (num(rPct) > 0 ? 72 / num(rPct) : null);
  const rule70 = rPct => (num(rPct) > 0 ? 70 / num(rPct) : null);
  // Years for P to grow to A: ln(A/P) / (n ln(1 + r/n)). 0 if A ≤ P already, null if it can never get there.
  function yearsToTarget(P, A, rPct, n = 1) {
    if (!(P > 0) || !(A > 0)) return null;
    if (A <= P) return 0;
    if (!(num(rPct) > 0)) return null;
    return Math.log(A / P) / Math.log(factor(rPct, 1, n));
  }
  // Rate needed (in %, compounded n times a year) to turn P into A in t years.
  function rateNeeded(P, A, t, n = 1) {
    if (!(P > 0) || !(A > 0) || !(t > 0)) return null;
    if (n === Infinity) return clean(Math.log(A / P) / t * 100);
    return clean(n * Math.expm1(Math.log(A / P) / (n * t)) * 100);
  }
  // Present value: money needed today to have A after t years.
  const presentValue = (A, rPct, t, n = 1) => num(A) / factor(rPct, t, n);
  // Real rate of return after inflation (both in %): (1 + r)/(1 + i) − 1
  const realRate = (rPct, inflPct) => clean(((1 + num(rPct) / 100) / (1 + num(inflPct) / 100) - 1) * 100);

  /* ---------- monthly deposits (DPS-style) ---------- */
  // D taka deposited at the START of every month for `years`, interest r compounded monthly.
  // FV = D × ((1 + i)^m − 1) / i × (1 + i), i = r/12, m = 12 × years. With r = 0 it is just D × m.
  function monthlyDeposit(D, rPct, years) {
    const m = Math.max(0, Math.round(num(years) * 12));
    const i = num(rPct) / 1200, d = num(D);
    const paid = d * m;
    const fv = Math.abs(i) < 1e-12 ? paid : d * Math.expm1(m * Math.log1p(i)) / i * (1 + i);
    return { months: m, paid: clean(paid), amount: clean(fv), profit: clean(fv - paid) };
  }
  // Balance after each month of a monthly deposit plan (for the graph): [[month, paid, balance], ...]
  function depositSeries(D, rPct, years) {
    const m = Math.max(0, Math.round(num(years) * 12)), i = num(rPct) / 1200, d = num(D);
    const out = [[0, 0, 0]]; let bal = 0;
    for (let k = 1; k <= m; k++) { bal = (bal + d) * (1 + i); out.push([k, d * k, bal]); }
    return out;
  }

  /* ---------- formatting ---------- */
  // Indian / Bangladeshi digit grouping: 1234567.8 -> "12,34,567.8" (Latin digits; the page converts to Bangla if needed).
  function groupIN(x, d = 0) {
    if (!Number.isFinite(x)) return '∞';
    const neg = x < 0 && Math.abs(x) >= 0.5 * Math.pow(10, -d);
    const s = Math.abs(x).toFixed(d);
    let [int, frac] = s.split('.');
    if (int.length > 3) {
      const last3 = int.slice(-3);
      int = int.slice(0, -3).replace(/\B(?=(\d{2})+(?!\d))/g, ',') + ',' + last3;
    }
    return (neg ? '−' : '') + int + (frac ? '.' + frac : '');
  }
  const taka = (x, d = 0) => '৳' + groupIN(x, d);
  // Reads a large amount in লাখ / কোটি: 2500000 -> "25 লাখ", 31000000 -> "3.1 কোটি".
  function words(x) {
    const a = Math.abs(num(x)), sg = x < 0 ? '−' : '';
    const r = v => String(+v.toFixed(v >= 100 ? 0 : 2));
    if (a >= 1e7) return sg + r(a / 1e7) + ' কোটি';
    if (a >= 1e5) return sg + r(a / 1e5) + ' লাখ';
    if (a >= 1e3) return sg + r(a / 1e3) + ' হাজার';
    return sg + r(a);
  }
  // Unit for a graph axis so tick labels stay short: [divisor, label]
  function axisUnit(max) {
    const m = Math.abs(num(max));
    if (m >= 1e7) return [1e7, 'কোটি ৳'];
    if (m >= 1e5) return [1e5, 'লাখ ৳'];
    if (m >= 1e3) return [1e3, 'হাজার ৳'];
    return [1, '৳'];
  }

  return { PERIODS, factor, simple, compound, split, yearTable, effectiveRate, doublingTime, rule72, rule70,
    yearsToTarget, rateNeeded, presentValue, realRate, monthlyDeposit, depositSeries, groupIN, taka, words, axisUnit };
});
