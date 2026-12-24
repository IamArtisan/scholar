// Formulas used by the Loan EMI page's labs and examples, checked by tests/loan-emi.test.mjs.
// Pure functions. Money in taka, rates in percent per year (rPct = 12 means 12%), tenure n in months (a whole number, at least 1).
// The monthly rate is i = r / 12. Amounts are not rounded; the page rounds them for display.
// Blank, negative or non-finite amounts and rates count as 0.
// Works in the browser (window.LoanEmi) and in Node.
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.LoanEmi = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  const pos = x => (Number.isFinite(+x) && +x > 0 ? +x : 0);
  const months = n => Math.max(1, Math.round(pos(n)));
  const monthlyRate = rPct => pos(rPct) / 1200;

  /* ---------- reducing balance ---------- */
  // EMI = P i (1 + i)^n / ((1 + i)^n − 1), written as P i / (1 − (1 + i)^−n) so that a long tenure can't overflow
  // and a tiny rate stays accurate. With i = 0 it is P / n.
  function emi(P, rPct, n) {
    const p = pos(P), i = monthlyRate(rPct), N = months(n);
    return i === 0 ? p / N : p * i / -Math.expm1(-N * Math.log1p(i));
  }
  // Principal still owed after k instalments: P (1 − (1 + i)^−(n − k)) / (1 − (1 + i)^−n)
  function balanceAfter(P, rPct, n, k) {
    const p = pos(P), i = monthlyRate(rPct), N = months(n), left = N - Math.min(N, Math.round(pos(k)));
    if (i === 0) return p * left / N;
    const L = Math.log1p(i);
    return p * Math.expm1(-left * L) / Math.expm1(-N * L);
  }
  // Month-by-month table. `extra` is paid on top of the EMI every month and comes straight off the principal.
  // The last instalment is whatever is still owed, so the loan ends at exactly 0.
  function schedule(P, rPct, n, extra = 0) {
    const p = pos(P), i = monthlyRate(rPct), N = months(n), pay = emi(p, rPct, N) + pos(extra), rows = [];
    let bal = p;
    for (let k = 1; k <= N && bal > 0; k++) {
      const interest = bal * i;
      const principal = k === N ? bal : Math.min(bal, pay - interest);
      bal = bal - principal < 1e-6 ? 0 : bal - principal;
      rows.push({ k, pay: interest + principal, interest, principal, balance: bal });
    }
    return rows;
  }

  /* ---------- flat rate ---------- */
  // Interest is charged on the full loan for the whole tenure: I = P r n / 12, EMI = (P + I) / n
  function flat(P, rPct, n) {
    const p = pos(P), N = months(n), interest = p * monthlyRate(rPct) * N;
    return { emi: (p + interest) / N, interest, total: p + interest };
  }
  function flatSchedule(P, rPct, n) {
    const p = pos(P), N = months(n), f = flat(p, rPct, N);
    if (p === 0) return [];
    return Array.from({ length: N }, (_, j) => ({ k: j + 1, pay: f.emi, interest: f.interest / N, principal: p / N, balance: p * (N - j - 1) / N }));
  }

  /* ---------- totals and comparisons ---------- */
  function summary(P, rPct, n, method = 'reducing') {
    if (method === 'flat') return flat(P, rPct, n);
    const e = emi(P, rPct, n), total = e * months(n);
    return { emi: e, interest: Math.max(0, total - pos(P)), total };
  }
  // The reducing-balance rate (in % a year) that gives the same EMI as a flat rate. Found by bisection.
  // It lies between r and 2r: equal to r for a one-month loan, close to 2r for ordinary tenures.
  function flatToReducing(rPct, n) {
    const r = pos(rPct), N = months(n);
    if (r === 0) return 0;
    if (N === 1) return r;
    const goal = flat(1, r, N).emi;
    let lo = r, hi = 2 * r;
    for (let j = 0; j < 100; j++) { const mid = (lo + hi) / 2; if (emi(1, mid, N) < goal) lo = mid; else hi = mid; }
    return (lo + hi) / 2;
  }
  // What paying `extra` every month saves, against the plain schedule.
  function prepay(P, rPct, n, extra) {
    const sum = rows => rows.reduce((s, r) => s + r.interest, 0);
    const base = schedule(P, rPct, n), fast = schedule(P, rPct, n, extra), a = sum(base), b = sum(fast);
    return { months: fast.length, monthsSaved: base.length - fast.length, interestBefore: a, interestAfter: b, interestSaved: Math.max(0, a - b) };
  }

  return { emi, balanceAfter, schedule, flat, flatSchedule, summary, flatToReducing, prepay };
});
