// Toy ciphers used by the How encryption works page's labs and examples, checked by tests/cipher.test.mjs.
// Pure functions with teaching-sized numbers. They show the ideas only: never use them to protect real data.
// Functions return null for input that has no answer (for example an RSA exponent with no inverse).
// Works in the browser (window.Cipher) and in Node.
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.Cipher = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  const YEAR = 365.25 * 86400;      // s
  const UNIVERSE = 13.8e9 * YEAR;   // age of the universe, s
  // Typical share of each letter A..Z in English text, in percent.
  const ENGLISH = [8.17, 1.49, 2.78, 4.25, 12.70, 2.23, 2.02, 6.09, 6.97, 0.15, 0.77, 4.03, 2.41, 6.75, 7.51, 1.93, 0.10, 5.99, 6.33, 9.06, 2.76, 0.98, 2.36, 0.15, 1.97, 0.07];

  /* ---------- whole-number helpers ---------- */
  const isInt = Number.isSafeInteger;
  // Remainder in 0..n−1, also for negative a: mod(−3, 26) = 23.
  const mod = (a, n) => (isInt(a) && isInt(n) && n > 0 ? ((a % n) + n) % n : null);
  function gcd(a, b) {
    a = Math.abs(a); b = Math.abs(b);
    while (b) [a, b] = [b, a % b];
    return a;
  }
  function isPrime(n) {
    if (!isInt(n) || n < 2) return false;
    for (let i = 2; i * i <= n; i++) if (n % i === 0) return false;
    return true;
  }
  // d with a·d ≡ 1 (mod n), by the extended Euclidean algorithm; null when gcd(a, n) ≠ 1.
  function modInverse(a, n) {
    if (!isInt(a) || !isInt(n) || n < 2) return null;
    let [r0, r1, t0, t1] = [n, mod(a, n), 0, 1];
    while (r1) {
      const q = Math.floor(r0 / r1);
      [r0, r1] = [r1, r0 - q * r1];
      [t0, t1] = [t1, t0 - q * t1];
    }
    return r0 === 1 ? mod(t0, n) : null;
  }
  // Repeated squaring for b^e mod n: one row per binary digit of e, lowest first.
  // [{ pow: 1, val: b mod n, used }, { pow: 2, ... }, ...]; multiplying the used rows gives the answer.
  // n is limited to 94,906,265 so that no product passes 2^53.
  function squares(b, e, n) {
    if (!isInt(b) || !isInt(e) || !isInt(n) || e < 0 || n < 1 || n > 94906265) return null;
    const rows = [];
    let v = mod(b, n);
    for (let pow = 1; pow <= e; pow *= 2) {
      rows.push({ pow, val: v, used: Math.floor(e / pow) % 2 === 1 });
      v = (v * v) % n;
    }
    return rows;
  }
  function modPow(b, e, n) {
    const rows = squares(b, e, n);
    return rows && rows.reduce((acc, r) => (r.used ? (acc * r.val) % n : acc), 1 % n);
  }

  /* ---------- Caesar cipher ---------- */
  // Shifts A–Z and a–z by k places; everything else (spaces, digits, Bengali) stays as it is.
  // Decrypt with −k.
  const caesar = (text, k) => String(text).replace(/[A-Za-z]/g, ch => {
    const base = ch <= 'Z' ? 65 : 97;
    return String.fromCharCode(base + mod(ch.charCodeAt(0) - base + k, 26));
  });
  // Counts of A..Z, ignoring case.
  function letterCounts(text) {
    const out = new Array(26).fill(0);
    for (const ch of String(text).toUpperCase()) if (ch >= 'A' && ch <= 'Z') out[ch.charCodeAt(0) - 65]++;
    return out;
  }
  // How far a text's letter shares are from English (chi-squared; lower is closer). null without letters.
  function englishDistance(text) {
    const c = letterCounts(text), n = c.reduce((a, b) => a + b, 0);
    if (!n) return null;
    return c.reduce((s, got, i) => { const want = ENGLISH[i] / 100 * n; return s + (got - want) ** 2 / want; }, 0);
  }
  // Tries all 26 shifts: { key, text, rows: [{ k, text, score }] }. null if there are no letters.
  function crackCaesar(cipher) {
    if (englishDistance(cipher) === null) return null;
    const rows = Array.from({ length: 26 }, (_, k) => { const text = caesar(cipher, -k); return { k, text, score: englishDistance(text) }; });
    const best = rows.reduce((a, b) => (b.score < a.score ? b : a));
    return { key: best.k, text: best.text, rows };
  }

  /* ---------- XOR ---------- */
  const xor = (a, b) => (a ^ b) >>> 0;
  // Binary digits of n, highest first, padded to width: bits(5, 8) = [0,0,0,0,0,1,0,1].
  const bits = (n, width) => Array.from({ length: width }, (_, i) => Math.floor(n / 2 ** (width - 1 - i)) % 2);
  // Applies a repeating key to a list of bytes; the same call decrypts. null for an empty key.
  const xorBytes = (data, key) => (key.length ? data.map((v, i) => xor(v, key[i % key.length])) : null);

  /* ---------- Diffie–Hellman key exchange ---------- */
  // Public p (prime) and g; private a and b. Returns the public A, B and the shared secret from each side.
  function diffieHellman(p, g, a, b) {
    if (!isPrime(p) || !(g > 1 && g < p) || !(a > 0) || !(b > 0)) return null;
    const A = modPow(g, a, p), B = modPow(g, b, p);
    return A === null || B === null ? null : { A, B, sA: modPow(B, a, p), sB: modPow(A, b, p) };
  }
  // The eavesdropper's job: the smallest x ≥ 1 with g^x mod p = target, by trying each x. null if none exists.
  function discreteLog(g, target, p) {
    let v = 1;
    for (let x = 1; x < p; x++) { v = (v * g) % p; if (v === target) return x; }
    return null;
  }
  // Average of paint colours [r, g, b]: the order of mixing doesn't matter, like the shared secret.
  const mixPaint = paints => (paints.length ? [0, 1, 2].map(i => Math.round(paints.reduce((s, c) => s + c[i], 0) / paints.length)) : null);

  /* ---------- toy RSA ---------- */
  // Keys from primes p ≠ q and public exponent e: { n, phi, d }, or { error } with
  // 'prime' | 'same' | 'range' (needs 1 < e < φ) | 'coprime' (e shares a factor with φ).
  function rsaKeys(p, q, e) {
    if (!isPrime(p) || !isPrime(q)) return { error: 'prime' };
    if (p === q) return { error: 'same' };
    const n = p * q, phi = (p - 1) * (q - 1);
    if (!isInt(e) || e <= 1 || e >= phi) return { error: 'range', n, phi };
    if (gcd(e, phi) !== 1) return { error: 'coprime', n, phi, common: gcd(e, phi) };
    return { n, phi, d: modInverse(e, phi) };
  }
  // m^e mod n for 0 ≤ m < n; the same function decrypts with d, signs with d and verifies with e.
  const rsa = (m, exp, n) => (isInt(m) && m >= 0 && m < n ? modPow(m, exp, n) : null);
  // Smallest factor pair of n and the number of trial divisions it took. null if n is prime or below 4.
  function factor(n) {
    if (!isInt(n) || n < 4) return null;
    let tries = 0;
    for (let i = 2; i * i <= n; i++) { tries++; if (n % i === 0) return { p: i, q: n / i, tries }; }
    return null;
  }

  /* ---------- toy hash ---------- */
  function utf8(text) {
    const out = [];
    for (const ch of String(text)) {
      const c = ch.codePointAt(0);
      if (c < 0x80) out.push(c);
      else if (c < 0x800) out.push(0xc0 | c >> 6, 0x80 | c & 63);
      else if (c < 0x10000) out.push(0xe0 | c >> 12, 0x80 | c >> 6 & 63, 0x80 | c & 63);
      else out.push(0xf0 | c >> 18, 0x80 | c >> 12 & 63, 0x80 | c >> 6 & 63, 0x80 | c & 63);
    }
    return out;
  }
  // 32-bit fingerprint of any text: FNV-1a followed by a mixing step. Quick to forge, so for teaching only.
  function toyHash(text) {
    let h = 0x811c9dc5;
    for (const v of utf8(text)) h = Math.imul(h ^ v, 0x01000193);
    h ^= h >>> 16; h = Math.imul(h, 0x85ebca6b);
    h ^= h >>> 13; h = Math.imul(h, 0xc2b2ae35);
    return (h ^ h >>> 16) >>> 0;
  }
  const hex = (n, width = 8) => n.toString(16).padStart(width, '0');
  const bitDiff = (a, b) => bits(xor(a, b), 32).reduce((s, v) => s + v, 0);

  /* ---------- how long guessing takes ---------- */
  // Random password of `length` characters drawn from `pool` kinds: count N^L and strength in bits L·log₂N.
  function keyspace(pool, length) {
    if (!(pool >= 1) || !(length >= 0)) return null;
    return { count: Math.pow(pool, length), bits: length * Math.log2(pool) };
  }
  // Seconds to try every one of `count` keys at `rate` guesses per second; on average half that is enough.
  const searchTime = (count, rate) => (rate > 0 && count >= 0 ? { all: count / rate, average: count / (2 * rate) } : null);
  // Largest unit that keeps the value at 1 or more: { value, unit } with unit 'µs'|'ms'|'s'|'min'|'h'|'day'|'year'.
  function timeUnit(s) {
    const units = [['year', YEAR], ['day', 86400], ['h', 3600], ['min', 60], ['s', 1], ['ms', 1e-3], ['µs', 1e-6]];
    const [unit, size] = units.find(u => s >= u[1]) || units[units.length - 1];
    return { value: s / size, unit };
  }

  return { YEAR, UNIVERSE, ENGLISH, mod, gcd, isPrime, modInverse, squares, modPow, caesar, letterCounts, englishDistance, crackCaesar,
    xor, bits, xorBytes, diffieHellman, discreteLog, mixPaint, rsaKeys, rsa, factor, utf8, toyHash, hex, bitDiff, keyspace, searchTime, timeUnit };
});
