// Unit tests for public/assets/js/lib/cipher.js: every function, the printed worked-example answers,
// and sweeps over each lab's ranges for wrong round trips, NaN or Infinity.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { loadBrowserScript, ROOT } from './load.mjs';

const L = loadBrowserScript('public/assets/js/lib/cipher.js').Cipher;
const PAGE = readFileSync(join(ROOT, 'public/explore/tech/how-encryption-works/index.html'), 'utf8');
const near = (got, want, tol, msg = '') => assert.ok(Math.abs(got - want) <= tol, `${msg} expected ${want}, got ${got}`);
const PRIMES = [3, 5, 7, 11, 13, 17, 19, 23]; // the RSA lab's choices for p and q
const EXPONENTS = [3, 5, 7, 11, 13, 17];      // and for e

test('mod wraps negatives and rejects a bad modulus', () => {
  assert.equal(L.mod(-3, 26), 23);
  assert.equal(L.mod(29, 26), 3);
  assert.equal(L.mod(0, 26), 0);
  assert.equal(L.mod(-26, 26), 0);
  assert.equal(L.mod(5, 0), null);
  assert.equal(L.mod(1.5, 3), null);
});

test('gcd, primes and factoring', () => {
  assert.equal(L.gcd(12, 40), 4);
  assert.equal(L.gcd(3, 20), 1);
  assert.equal(L.gcd(0, 7), 7);
  assert.deepEqual(Array.from({ length: 30 }, (_, i) => i).filter(L.isPrime), [2, 3, 5, 7, 11, 13, 17, 19, 23, 29]);
  for (const n of [-7, 0, 1, 2.5, NaN]) assert.equal(L.isPrime(n), false);
  assert.deepEqual(L.factor(33), { p: 3, q: 11, tries: 2 });
  assert.deepEqual(L.factor(437), { p: 19, q: 23, tries: 18 });
  assert.equal(L.factor(23), null);
  assert.equal(L.factor(1), null);
});

test('modular inverse exists exactly when gcd = 1', () => {
  assert.equal(L.modInverse(3, 20), 7);
  assert.equal(L.modInverse(3, 40), 27);
  for (let n = 2; n < 60; n++) for (let a = 0; a < n; a++) {
    const d = L.modInverse(a, n);
    if (L.gcd(a, n) === 1) assert.equal(a * d % n, 1 % n); else assert.equal(d, null);
  }
});

test('modPow by repeated squaring matches exact BigInt powers', () => {
  for (let b = 0; b < 25; b++) for (let e = 0; e < 25; e++) for (const n of [1, 2, 23, 33, 437]) {
    assert.equal(L.modPow(b, e, n), Number(BigInt(b) ** BigInt(e) % BigInt(n)), `${b}^${e} mod ${n}`);
  }
  assert.equal(L.modPow(94906264, 3, 94906265), 94906264); // largest allowed modulus stays exact
  assert.equal(L.modPow(2, 5, 94906266), null);
  assert.equal(L.modPow(2, -1, 7), null);
  assert.equal(L.modPow(2, 3, 0), null);
  assert.deepEqual(L.squares(31, 7, 33), [{ pow: 1, val: 31, used: true }, { pow: 2, val: 4, used: true }, { pow: 4, val: 16, used: true }]);
});

test('Caesar worked examples', () => {
  assert.equal(L.caesar('HELLO', 3), 'KHOOR');
  assert.equal(L.caesar('XYZ', 3), 'ABC');
  assert.equal(L.caesar('PHHW', -3), 'MEET');
  assert.equal(L.caesar('Meet at 5!', 0), 'Meet at 5!');
  assert.equal(L.caesar('Zoo ভাত 7', 1), 'App ভাত 7');
});

test('Caesar round trip for every key, and two shifts add up', () => {
  const msg = 'The quick brown fox, 123 নদী';
  for (let k = 0; k < 26; k++) {
    assert.equal(L.caesar(L.caesar(msg, k), -k), msg);
    assert.equal(L.caesar(L.caesar(msg, k), 5), L.caesar(msg, k + 5));
  }
  assert.equal(L.caesar(msg, 26), msg);
  assert.equal(L.caesar(L.caesar(msg, 13), 13), msg);
});

test('letter counting and the crack lab messages', () => {
  assert.equal(L.letterCounts('Hello')[11], 2);
  near(L.ENGLISH.reduce((a, b) => a + b, 0), 100, 0.2);
  assert.equal(L.englishDistance('১২৩ !'), null);
  assert.equal(L.crackCaesar(''), null);
  const secrets = [...PAGE.matchAll(/\{ k: (\d+), m: '([A-Z ]+)' \}/g)];
  assert.ok(secrets.length >= 3, 'crack lab messages not found on the page');
  for (const [, k, m] of secrets) {
    const r = L.crackCaesar(L.caesar(m, +k));
    assert.equal(r.key, +k); assert.equal(r.text, m); assert.equal(r.rows.length, 26);
    r.rows.forEach(row => assert.ok(Number.isFinite(row.score)));
  }
});

test('XOR: truth table, worked example, and applying the key twice for every byte', () => {
  assert.deepEqual([L.xor(0, 0), L.xor(0, 1), L.xor(1, 0), L.xor(1, 1)], [0, 1, 1, 0]);
  assert.deepEqual(L.bits(75, 8), [0, 1, 0, 0, 1, 0, 1, 1]);
  assert.deepEqual(L.bits(0b10110010, 8), [1, 0, 1, 1, 0, 0, 1, 0]);
  assert.equal(L.xor(75, 178), 249);
  assert.deepEqual(L.bits(249, 8), [1, 1, 1, 1, 1, 0, 0, 1]);
  for (let m = 65; m <= 90; m++) for (let k = 0; k < 256; k++) {
    const c = L.xor(m, k);
    assert.ok(c >= 0 && c < 256); assert.equal(L.xor(c, k), m);
  }
  const data = [72, 69, 76, 76, 79], key = [9, 200];
  assert.deepEqual(L.xorBytes(L.xorBytes(data, key), key), data);
  assert.equal(L.xorBytes(data, []), null);
  // key reuse leaks: c1 ⊕ c2 = m1 ⊕ m2
  assert.equal(L.xor(L.xor(72, 178), L.xor(79, 178)), L.xor(72, 79));
});

test('Diffie–Hellman worked example and the whole lab range', () => {
  assert.deepEqual(L.diffieHellman(23, 5, 6, 15), { A: 8, B: 19, sA: 2, sB: 2 });
  for (let a = 1; a <= 21; a++) for (let b = 1; b <= 21; b++) {
    const r = L.diffieHellman(23, 5, a, b);
    assert.equal(r.sA, r.sB);
    assert.equal(L.discreteLog(5, r.A, 23), a, 'the eavesdropper finds a by trying');
  }
  assert.equal(L.diffieHellman(22, 5, 6, 15), null);
  assert.equal(L.diffieHellman(23, 5, 0, 15), null);
  assert.equal(L.discreteLog(4, 5, 23), null); // 5 is not a power of 4 mod 23
});

test('paint mixing does not depend on order', () => {
  const y = [250, 210, 60], a = [200, 40, 60], b = [40, 80, 220];
  assert.deepEqual(L.mixPaint([y, a, b]), L.mixPaint([y, b, a]));
  assert.deepEqual(L.mixPaint([[0, 0, 0], [100, 50, 255]]), [50, 25, 128]);
  assert.equal(L.mixPaint([]), null);
});

test('RSA worked examples', () => {
  assert.deepEqual(L.rsaKeys(3, 11, 3), { n: 33, phi: 20, d: 7 });
  assert.equal(L.rsa(4, 3, 33), 31);
  assert.equal(L.rsa(31, 7, 33), 4);
  assert.deepEqual(L.rsaKeys(5, 11, 3), { n: 55, phi: 40, d: 27 });
  assert.equal(L.rsa(7, 3, 55), 13);
  assert.equal(L.rsa(13, 27, 55), 7);
  // signature example: sign 5 with d = 7, verify with e = 3; a changed message fails
  assert.equal(L.rsa(5, 7, 33), 14);
  assert.equal(L.rsa(14, 3, 33), 5);
  assert.notEqual(L.rsa(14, 3, 33), 6);
});

test('RSA rejects bad keys and messages', () => {
  assert.equal(L.rsaKeys(4, 11, 3).error, 'prime');
  assert.equal(L.rsaKeys(7, 7, 5).error, 'same');
  assert.equal(L.rsaKeys(3, 5, 11).error, 'range');
  assert.equal(L.rsaKeys(3, 5, 1).error, 'range');
  assert.deepEqual(L.rsaKeys(7, 11, 3), { error: 'coprime', n: 77, phi: 60, common: 3 });
  assert.equal(L.rsa(33, 3, 33), null);
  assert.equal(L.rsa(-1, 3, 33), null);
});

test('RSA lab: every valid key returns every message', () => {
  let valid = 0;
  for (const p of PRIMES) for (const q of PRIMES) for (const e of EXPONENTS) {
    const k = L.rsaKeys(p, q, e);
    if (k.error) continue;
    valid++;
    assert.equal(e * k.d % k.phi, 1);
    for (let m = 0; m < k.n; m++) {
      const c = L.rsa(m, e, k.n);
      assert.ok(Number.isInteger(c) && c >= 0 && c < k.n);
      assert.equal(L.rsa(c, k.d, k.n), m, `p=${p} q=${q} e=${e} m=${m}`);
    }
    const f = L.factor(k.n);
    assert.deepEqual([f.p, f.q], [Math.min(p, q), Math.max(p, q)]);
  }
  assert.ok(valid > 100);
});

test('UTF-8 bytes match Node, and the toy hash is a stable 32-bit number', () => {
  for (const s of ['', 'abc', 'আমি ভাত খাই', 'é', '🔒 lock']) assert.deepEqual(L.utf8(s), [...Buffer.from(s, 'utf8')]);
  assert.equal(L.hex(L.toyHash('send 100 taka')), '8187659a');
  for (const s of ['', 'a', 'আমি', 'x'.repeat(5000)]) {
    const h = L.toyHash(s);
    assert.ok(Number.isInteger(h) && h >= 0 && h < 2 ** 32);
    assert.equal(h, L.toyHash(s)); assert.equal(L.hex(h).length, 8);
  }
});

test('toy hash avalanche: one changed character flips about half of the 32 bits', () => {
  assert.equal(L.bitDiff(5, 5), 0);
  assert.equal(L.bitDiff(0, 2 ** 32 - 1), 32);
  let sum = 0;
  for (let i = 0; i < 1000; i++) sum += L.bitDiff(L.toyHash('message ' + i + 'a'), L.toyHash('message ' + i + 'b'));
  near(sum / 1000, 16, 0.5);
});

test('the SHA-256 values printed on the page are the real ones', () => {
  for (const s of ['hello', 'Hello']) assert.ok(PAGE.includes(createHash('sha256').update(s).digest('hex')), `SHA-256 of ${s}`);
});

test('keyspace and guessing time worked examples', () => {
  assert.equal(L.keyspace(26, 8).count, 208827064576);
  near(L.keyspace(26, 8).bits, 37.6, 0.01);
  near(L.searchTime(26 ** 8, 1e10).all, 20.9, 0.05);
  near(L.searchTime(26 ** 8, 1e10).average, 10.4, 0.05);
  near(62 ** 12 / 3.23e21, 1, 0.002);
  near(L.searchTime(62 ** 12, 1e10).all / L.YEAR, 10223, 1);
  near(L.keyspace(62, 12).bits, 71.5, 0.05);
  near(L.searchTime(2 ** 56, 1e12).all / 3600, 20, 0.05, 'DES in hours');
  near(L.searchTime(2 ** 128, 1e12).all / L.YEAR / 1.08e19, 1, 0.005, 'AES-128 in years');
  assert.equal(L.keyspace(0, 8), null);
  assert.equal(L.keyspace(26, 0).count, 1);
  assert.equal(L.searchTime(100, 0), null);
});

test('time units', () => {
  assert.deepEqual(L.timeUnit(90), { value: 1.5, unit: 'min' });
  assert.deepEqual(L.timeUnit(86400), { value: 1, unit: 'day' });
  assert.equal(L.timeUnit(L.YEAR).unit, 'year');
  assert.equal(L.timeUnit(0.002).unit, 'ms');
  assert.equal(L.timeUnit(0).unit, 'µs');
});

test('password lab sweep stays finite', () => {
  for (let pool = 1; pool <= 95; pool++) for (let len = 1; len <= 24; len++) for (let r = 1; r <= 12; r++) {
    const k = L.keyspace(pool, len), t = L.searchTime(k.count, 10 ** r), u = L.timeUnit(t.average);
    for (const v of [k.count, k.bits, t.all, t.average, u.value]) assert.ok(Number.isFinite(v) && v >= 0);
  }
});
