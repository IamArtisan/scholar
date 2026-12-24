// Formulas and seeded simulators used by the Probability page, checked by tests/probability.test.mjs.
// Pure functions. Probabilities are 0 to 1 unless a name ends in Pct. Anything undefined (such as a condition that
// can never happen) comes back as null, never NaN or Infinity.
// Randomness always comes from a seed, so the same seed gives the same throws on the page and in the tests.
// Works in the browser (window.Probability) and in Node.
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.Probability = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  const DAYS = 365;
  const MONTHS = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
  const num = x => (Number.isFinite(+x) ? +x : 0);
  const clamp01 = x => Math.min(1, Math.max(0, num(x)));
  const whole = x => Math.max(0, Math.floor(num(x)));

  /* ---------- basics ---------- */
  function gcd(a, b) { a = Math.abs(a); b = Math.abs(b); while (b) [a, b] = [b, a % b]; return a || 1; }
  // P(E) = n(E) / n(S), with the fraction in lowest terms; null if the sample space is empty or n(E) is out of range.
  function classical(favourable, total) {
    if (!(total > 0) || !(favourable >= 0) || favourable > total) return null;
    const g = gcd(favourable, total);
    return { p: favourable / total, n: favourable / g, d: total / g };
  }
  const complement = p => 1 - clamp01(p);
  // P(A ∪ B) = P(A) + P(B) − P(A ∩ B)
  const union = (pa, pb, pab = 0) => clamp01(num(pa) + num(pb) - num(pab));
  // P(A ∩ B) = P(A) P(B) for independent events
  const both = (pa, pb) => clamp01(pa) * clamp01(pb);
  // P(A | B) = P(A ∩ B) / P(B); null when B is impossible
  const conditional = (pab, pb) => (num(pb) > 0 ? clamp01(num(pab) / num(pb)) : null);
  // At least one success in n independent tries: 1 − (1 − p)^n
  const atLeastOne = (p, n) => (whole(n) === 0 ? 0 : 1 - Math.pow(1 - clamp01(p), whole(n)));
  // Smallest n for which atLeastOne(p, n) reaches target; null if it never does.
  function triesNeeded(p, target) {
    const q = clamp01(p), t = clamp01(target);
    if (t === 0) return 0;
    if (q === 0 || (t === 1 && q < 1)) return null;
    if (q === 1) return 1;
    return Math.ceil(Math.log(1 - t) / Math.log(1 - q) - 1e-9);
  }
  // Chance that n independent tries give between a and b successes (binomial, summed through logs so large n is safe).
  function binomialRange(n, a, b, p) {
    const N = whole(n), q = clamp01(p);
    if (q === 0) return a <= 0 && b >= 0 ? 1 : 0;
    if (q === 1) return a <= N && b >= N ? 1 : 0;
    let logC = 0, sum = 0;
    for (let k = 0; k <= N; k++) {
      if (k > 0) logC += Math.log((N - k + 1) / k);
      if (k >= a && k <= b) sum += Math.exp(logC + k * Math.log(q) + (N - k) * Math.log(1 - q));
    }
    return Math.min(1, sum);
  }
  // Average result per try. outcomes: [[value, probability], ...]
  const expected = outcomes => outcomes.reduce((s, o) => s + num(o[0]) * clamp01(o[1]), 0);

  /* ---------- seeded randomness ---------- */
  // mulberry32: n numbers in [0, 1) fixed by the seed
  function uniforms(seed, n) {
    let a = num(seed) >>> 0;
    const out = [];
    for (let i = 0; i < whole(n); i++) {
      a = (a + 0x6D2B79F5) >>> 0;
      let t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      out.push(((t ^ (t >>> 14)) >>> 0) / 4294967296);
    }
    return out;
  }
  // Which outcome a number u in [0, 1) lands on. An outcome of weight 0 is never picked.
  function pick(weights, u) {
    let cum = 0, last = 0;
    for (let i = 0; i < weights.length; i++) {
      if (!(weights[i] > 0)) continue;
      cum += weights[i]; last = i;
      if (u < cum) return i;
    }
    return last;
  }
  const experiments = {
    coin: [0.5, 0.5],
    die: [1 / 6, 1 / 6, 1 / 6, 1 / 6, 1 / 6, 1 / 6]
  };
  // n throws of one experiment. weights: chance of each outcome; hits: indexes that count as success.
  // running[k − 1] is the success share after k throws.
  function simulate(weights, hits, n, seed) {
    const us = uniforms(seed, n), counts = weights.map(() => 0), running = [];
    let hitCount = 0, last = null;
    us.forEach((u, i) => {
      last = pick(weights, u);
      counts[last]++;
      if (hits.includes(last)) hitCount++;
      running.push(hitCount / (i + 1));
    });
    return { n: us.length, counts, hitCount, freq: us.length ? hitCount / us.length : null, running, last, lastU: us.length ? us[us.length - 1] : null };
  }
  const chance = (weights, hits) => clamp01(hits.reduce((s, i) => s + num(weights[i]), 0));
  // Usual wobble of the share after n throws: about 95% of runs stay within p ± 1.96 √(p(1−p)/n). Kept inside 0 to 1.
  function band(p, n) {
    if (!(n > 0)) return null;
    const q = clamp01(p), w = 1.96 * Math.sqrt(q * (1 - q) / n);
    return { half: w, lo: Math.max(0, q - w), hi: Math.min(1, q + w) };
  }

  /* ---------- two dice ---------- */
  // Ways (out of 36) for the sum of two dice to be exactly s
  const waysForSum = s => (Number.isInteger(s) && s >= 2 && s <= 12 ? 6 - Math.abs(s - 7) : 0);
  const sumMatches = (sum, s, mode) => (mode === 'min' ? sum >= s : mode === 'max' ? sum <= s : sum === s);
  function twoDice(s, mode = 'exact') {
    let ways = 0;
    for (let a = 1; a <= 6; a++) for (let b = 1; b <= 6; b++) if (sumMatches(a + b, s, mode)) ways++;
    return Object.assign({ ways }, classical(ways, 36));
  }
  // Counts of each sum (index 2 to 12) in n seeded throws of two dice
  function throwTwoDice(n, seed) {
    const us = uniforms(seed, 2 * whole(n)), counts = new Array(13).fill(0);
    for (let i = 0; i < us.length; i += 2) counts[2 + pick(experiments.die, us[i]) + pick(experiments.die, us[i + 1])]++;
    return counts;
  }

  /* ---------- birthdays ---------- */
  // At least two of n people share a birthday: 1 − (365/365)(364/365)…; certain once n > 365.
  function birthday(n) {
    const N = whole(n);
    if (N > DAYS) return 1;
    let none = 1;
    for (let k = 0; k < N; k++) none *= (DAYS - k) / DAYS;
    return 1 - none;
  }
  // Someone else among n people shares YOUR birthday: 1 − (364/365)^(n−1)
  const birthdayYours = n => atLeastOne(1 / DAYS, Math.max(0, whole(n) - 1));
  const pairs = n => whole(n) * Math.max(0, whole(n) - 1) / 2;
  // Smallest group for which birthday(n) reaches target
  function birthdayPeople(target) {
    const t = clamp01(target);
    let n = 0; while (birthday(n) < t) n++;
    return n;
  }
  // Day numbers (0 to 364) for n people, and the days that came up more than once
  function randomBirthdays(n, seed) {
    const days = uniforms(seed, n).map(u => Math.floor(u * DAYS)), seen = {};
    days.forEach(d => { seen[d] = (seen[d] || 0) + 1; });
    return { days, shared: Object.keys(seen).filter(d => seen[d] > 1).map(Number).sort((a, b) => a - b) };
  }
  // Day number -> [month 0 to 11, date 1 to 31] in a 365-day year
  function dayToDate(d) {
    let m = 0, r = whole(d) % DAYS;
    while (r >= MONTHS[m]) { r -= MONTHS[m]; m++; }
    return [m, r + 1];
  }

  /* ---------- medical-test tree ---------- */
  // Expected head counts among `people`, from prevalence, sensitivity and false-positive rate (all in %).
  // ppv = P(ill | positive), npv = P(well | negative); null when nobody gets that result.
  function testTree(prevPct, sensPct, falsePct, people = 1000) {
    const v = clamp01(prevPct / 100), s = clamp01(sensPct / 100), f = clamp01(falsePct / 100);
    const ill = people * v, well = people * (1 - v);
    const tp = ill * s, fn = ill * (1 - s), fp = well * f, tn = well * (1 - f);
    return { ill, well, tp, fn, fp, tn, positive: tp + fp, negative: fn + tn,
      ppv: conditional(v * s, v * s + (1 - v) * f), npv: conditional((1 - v) * (1 - f), (1 - v) * (1 - f) + v * (1 - s)) };
  }

  return { DAYS, MONTHS, experiments, classical, complement, union, both, conditional, atLeastOne, triesNeeded, binomialRange, expected,
    uniforms, pick, simulate, chance, band, waysForSum, sumMatches, twoDice, throwTwoDice,
    birthday, birthdayYours, pairs, birthdayPeople, randomBirthdays, dayToDate, testTree };
});
