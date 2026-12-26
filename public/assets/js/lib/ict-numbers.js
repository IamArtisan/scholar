// Pure functions for HSC ICT Chapter 3 (Number Systems): base conversion with exact fractions,
// odometer states, binary addition/subtraction, 1's and 2's complement, 8-bit signed arithmetic
// with carry-out vs overflow, and BCD / ASCII / EBCDIC / Unicode (UTF-8, UTF-16, UTF-32) encoding.
// Reuses window.Logic (public/assets/js/lib/logic.js) when loaded alongside it in the browser.
// Invalid inputs always return null. Works in the browser (window.IctNumbers) and in Node.
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    let logic = null;
    try { logic = require('./logic.js'); } catch (e) {}
    module.exports = factory(logic);
  } else {
    root.IctNumbers = factory(root.Logic || null);
  }
})(typeof self !== 'undefined' ? self : this, function (Logic) {
  'use strict';

  const BASES = [2, 8, 10, 16];
  const DIGITS = '0123456789ABCDEF';
  const MAX_WHOLE = 4095;
  const MAX_FRAC_IN = 4;

  const isWhole = n => Number.isSafeInteger(n) && n >= 0;
  const isBase = b => b === 2 || b === 8 || b === 10 || b === 16;

  // Reuse Logic.bits, Logic.toBase, Logic.divisions, Logic.add when available; keep exact fallbacks
  // so standalone Node sandboxes work identically.
  const bitsOf = (n, width) => {
    if (Logic && Logic.bits) return Logic.bits(n, width);
    if (!isWhole(n) || !isWhole(width) || n.toString(2).length > width) return null;
    return Array.from(n.toString(2).padStart(width, '0'), Number);
  };
  const toBaseStr = (n, base) => {
    if (Logic && Logic.toBase) return Logic.toBase(n, base);
    return isWhole(n) && Number.isInteger(base) && base >= 2 && base <= 16 ? n.toString(base).toUpperCase() : null;
  };
  const divisionsOf = (n, base) => {
    if (Logic && Logic.divisions) return Logic.divisions(n, base);
    if (toBaseStr(n, base) === null) return null;
    const rows = [];
    do { const q = Math.floor(n / base); rows.push({ n, q, r: n % base }); n = q; } while (n > 0);
    return rows;
  };
  const unsignedAdd = (a, b, width) => {
    if (Logic && Logic.add) return Logic.add(a, b, width);
    const A = bitsOf(a, width), B = bitsOf(b, width);
    if (!A || !B) return null;
    const columns = [];
    let cin = 0;
    for (let i = width - 1; i >= 0; i--) {
      const s = A[i] + B[i] + cin;
      const sum = s & 1, carry = s >> 1;
      columns.push({ a: A[i], b: B[i], cin, sum, carry });
      cin = carry;
    }
    const kept = parseInt(columns.map(c => c.sum).reverse().join(''), 2);
    return { columns, kept, total: kept + cin * 2 ** width, overflow: cin === 1 };
  };

  function gcd(a, b) {
    a = Math.abs(a); b = Math.abs(b);
    while (b) { const t = a % b; a = b; b = t; }
    return a || 1;
  }

  function bnToEn(raw) {
    if (typeof raw !== 'string') return '';
    return raw.replace(/[০-৯]/g, d => String('০১২৩৪৫৬৭৮৯'.indexOf(d))).trim();
  }

  /* ---------- odometer (hero hook: 0 to 255 across bases 2, 8, 10, 16) ---------- */
  const WHEEL_WIDTH = { 2: 8, 8: 3, 10: 3, 16: 2 };
  function odometer(n, prev) {
    if (!Number.isInteger(n) || n < 0 || n > 255) return null;
    const hasPrev = Number.isInteger(prev) && prev >= 0 && prev <= 255;
    const wheels = {}, changed = {}, rolled = {};
    for (const b of BASES) {
      const w = WHEEL_WIDTH[b];
      const cur = toBaseStr(n, b).padStart(w, '0').split('');
      wheels[b] = cur;
      if (hasPrev) {
        const old = toBaseStr(prev, b).padStart(w, '0').split('');
        const steppingUp = (prev + 1) % 256 === n;
        changed[b] = cur.map((d, i) => d !== old[i]);
        rolled[b] = cur.map((d, i) => steppingUp && old[i] === DIGITS[b - 1] && d === '0');
      } else {
        changed[b] = cur.map(() => false);
        rolled[b] = cur.map(() => false);
      }
    }
    const rolledBases = BASES.filter(b => rolled[b].some(Boolean));
    return {
      n,
      bin: toBaseStr(n, 2),
      oct: toBaseStr(n, 8),
      dec: toBaseStr(n, 10),
      hex: toBaseStr(n, 16),
      wheels,
      changed,
      rolled,
      rolledBases
    };
  }

  /* ---------- input diagnosis & parsing for bases 2, 8, 10, 16 ---------- */
  function diagnoseInput(raw, base) {
    if (!isBase(base)) return { ok: false, reason: 'bad-base', badDigit: null };
    if (typeof raw !== 'string') return { ok: false, reason: 'empty', badDigit: null };
    const clean = bnToEn(raw).toUpperCase();
    if (!clean) return { ok: false, reason: 'empty', badDigit: null };
    if (clean.startsWith('-') || clean.startsWith('+')) return { ok: false, reason: 'sign', badDigit: clean[0] };
    const parts = clean.split('.');
    if (parts.length > 2) return { ok: false, reason: 'dots', badDigit: '.' };
    const wholeStr = parts[0] === '' ? '0' : parts[0];
    const fracStr = parts.length === 2 ? parts[1] : '';
    if (parts[0] === '' && fracStr === '') return { ok: false, reason: 'empty', badDigit: null };
    const allowed = DIGITS.slice(0, base);
    for (const ch of wholeStr + fracStr) {
      if (!allowed.includes(ch)) return { ok: false, reason: 'bad-digit', badDigit: ch };
    }
    if (fracStr.length > MAX_FRAC_IN) return { ok: false, reason: 'too-many-frac', badDigit: null };
    const wholeDec = parseInt(wholeStr, base);
    if (!Number.isSafeInteger(wholeDec) || wholeDec > MAX_WHOLE) return { ok: false, reason: 'too-large', badDigit: null };
    return { ok: true, reason: null, badDigit: null, clean, wholeStr, fracStr, wholeDec };
  }

  function parseBaseNumber(raw, base) {
    const d = diagnoseInput(raw, base);
    if (!d.ok) return null;
    let fracNum = 0, fracDen = 1;
    if (d.fracStr.length) {
      fracDen = base ** d.fracStr.length;
      for (const ch of d.fracStr) fracNum = fracNum * base + DIGITS.indexOf(ch);
      const g = gcd(fracNum, fracDen);
      fracNum /= g;
      fracDen /= g;
    }
    const cleanWhole = d.wholeStr.replace(/^0+(?=\d|[A-F])/, '') || '0';
    const normalized = d.fracStr.length ? cleanWhole + '.' + d.fracStr : cleanWhole;
    return {
      base,
      normalized,
      wholeStr: cleanWhole,
      fracStr: d.fracStr,
      wholeDec: d.wholeDec,
      fracNum,
      fracDen,
      decimalValue: d.wholeDec + fracNum / fracDen
    };
  }

  /* ---------- exact rational fractional conversion ---------- */
  // A reduced fraction ends in base b only when every prime factor of its denominator divides b.
  // One that ends is written out in full (16 places covers 4 hexadecimal digits in binary or
  // decimal); maxPlaces only cuts off a fraction that really goes on forever.
  function fractionEnds(fracNum, fracDen, toBase) {
    let den = fracDen / gcd(fracNum, fracDen);
    for (let g = gcd(den, toBase); g > 1; g = gcd(den, toBase)) den /= g;
    return den === 1;
  }

  function convertFraction(fracNum, fracDen, toBase, maxPlaces = 8) {
    if (!isWhole(fracNum) || !Number.isInteger(fracDen) || fracDen < 1 || fracNum >= fracDen) return null;
    if (!isBase(toBase) || !Number.isInteger(maxPlaces) || maxPlaces < 1 || maxPlaces > 16) return null;
    if (fracNum === 0) return { digits: '', steps: [], repeating: false };
    const steps = [];
    let num = fracNum, den = fracDen;
    let digits = '';
    const places = fractionEnds(num, den, toBase) ? 16 : maxPlaces;
    for (let i = 0; i < places && num > 0; i++) {
      const prodNum = num * toBase;
      const intPart = Math.floor(prodNum / den);
      const remNumRaw = prodNum % den;
      const g = gcd(remNumRaw, den);
      const remNum = remNumRaw / g;
      const remDen = remNum === 0 ? 1 : den / g;
      const digit = DIGITS[intPart];
      steps.push({
        step: i + 1,
        inNum: num,
        inDen: den,
        inDec: num / den,
        base: toBase,
        prodNum,
        prodDen: den,
        prodDec: prodNum / den,
        intPart,
        digit,
        remNum,
        remDen,
        remDec: remNum / remDen
      });
      digits += digit;
      num = remNum;
      den = remDen;
    }
    return { digits, steps, repeating: num !== 0 };
  }

  /* ---------- place-value expansion (any base -> decimal) ---------- */
  function placeValues(wholeStr, fracStr, base) {
    if (!isBase(base)) return null;
    const terms = [];
    for (let i = 0; i < wholeStr.length; i++) {
      const digit = wholeStr[i];
      const digitVal = DIGITS.indexOf(digit);
      const power = wholeStr.length - 1 - i;
      const weight = base ** power;
      terms.push({ digit, digitVal, power, weight, termVal: digitVal * weight, isFrac: false });
    }
    for (let i = 0; i < fracStr.length; i++) {
      const digit = fracStr[i];
      const digitVal = DIGITS.indexOf(digit);
      const power = -(i + 1);
      const weight = base ** power;
      terms.push({ digit, digitVal, power, weight, termVal: digitVal * weight, isFrac: true });
    }
    return terms;
  }

  /* ---------- direct 2 <-> 8 <-> 16 bit grouping ---------- */
  function bitGroups(wholeBin, fracBin, groupSize) {
    if (groupSize !== 3 && groupSize !== 4) return null;
    const targetBase = groupSize === 3 ? 8 : 16;
    const wPadLen = Math.ceil(wholeBin.length / groupSize) * groupSize;
    const wPadded = wholeBin.padStart(wPadLen, '0');
    const wholeGroups = [];
    for (let i = 0; i < wPadded.length; i += groupSize) {
      const bits = wPadded.slice(i, i + groupSize);
      const val = parseInt(bits, 2);
      wholeGroups.push({ bits, val, digit: DIGITS[val] });
    }
    const fracGroups = [];
    if (fracBin.length) {
      const fPadLen = Math.ceil(fracBin.length / groupSize) * groupSize;
      const fPadded = fracBin.padEnd(fPadLen, '0');
      for (let i = 0; i < fPadded.length; i += groupSize) {
        const bits = fPadded.slice(i, i + groupSize);
        const val = parseInt(bits, 2);
        fracGroups.push({ bits, val, digit: DIGITS[val] });
      }
    }
    return { groupSize, targetBase, wholeGroups, fracGroups };
  }

  /* ---------- any-to-any converter ---------- */
  function convert(raw, fromBase, toBase, maxFrac = 8) {
    if (!isBase(fromBase) || !isBase(toBase)) return null;
    if (!Number.isInteger(maxFrac) || maxFrac < 1 || maxFrac > 16) return null;
    const parsed = parseBaseNumber(raw, fromBase);
    if (!parsed) return null;
    const terms = placeValues(parsed.wholeStr, parsed.fracStr, fromBase);
    const wholeDivisions = divisionsOf(parsed.wholeDec, toBase);
    const wholeOut = toBaseStr(parsed.wholeDec, toBase);
    const fracConv = convertFraction(parsed.fracNum, parsed.fracDen, toBase, maxFrac);
    const fracOut = fracConv.digits;
    const repeating = fracConv.repeating;
    const result = fracOut ? wholeOut + '.' + fracOut + (repeating ? '…' : '') : wholeOut;

    const allBases = {};
    for (const b of BASES) {
      const w = toBaseStr(parsed.wholeDec, b);
      const fc = convertFraction(parsed.fracNum, parsed.fracDen, b, maxFrac);
      allBases[b] = fc.digits ? w + '.' + fc.digits + (fc.repeating ? '…' : '') : w;
    }

    let grouping = null;
    if (fromBase !== 10 && toBase !== 10 && fromBase !== toBase) {
      const binW = toBaseStr(parsed.wholeDec, 2);
      const binF = convertFraction(parsed.fracNum, parsed.fracDen, 2, 16).digits;
      const fromSize = fromBase === 8 ? 3 : fromBase === 16 ? 4 : null;
      const toSize = toBase === 8 ? 3 : toBase === 16 ? 4 : null;
      grouping = {
        fromBase,
        toBase,
        binaryWhole: binW,
        binaryFrac: binF,
        fromGroups: fromSize ? {
          groupSize: fromSize,
          wholeGroups: parsed.wholeStr.split('').map(d => ({ digit: d, val: DIGITS.indexOf(d), bits: DIGITS.indexOf(d).toString(2).padStart(fromSize, '0') })),
          fracGroups: parsed.fracStr.split('').map(d => ({ digit: d, val: DIGITS.indexOf(d), bits: DIGITS.indexOf(d).toString(2).padStart(fromSize, '0') }))
        } : null,
        toGroups: toSize ? bitGroups(binW, binF, toSize) : null
      };
    }

    return {
      fromBase,
      toBase,
      normalized: parsed.normalized,
      wholeStr: parsed.wholeStr,
      fracStr: parsed.fracStr,
      wholeDec: parsed.wholeDec,
      fracNum: parsed.fracNum,
      fracDen: parsed.fracDen,
      decimalValue: parsed.decimalValue,
      terms,
      wholeDivisions,
      fracSteps: fracConv.steps,
      wholeOut,
      fracOut,
      repeating,
      result,
      allBases,
      grouping
    };
  }

  /* ---------- unsigned binary addition and subtraction (supports fractions) ---------- */
  function parseBinaryParts(raw) {
    if (typeof raw !== 'string') return null;
    const s = bnToEn(raw);
    if (!/^[01]+(\.[01]+)?$/.test(s)) return null;
    const [w, f = ''] = s.split('.');
    if (w.length > 16 || f.length > 8) return null;
    return { w, f, dec: parseInt(w, 2) + (f ? parseInt(f, 2) / 2 ** f.length : 0) };
  }

  function binaryAdd(aRaw, bRaw) {
    const A = parseBinaryParts(aRaw), B = parseBinaryParts(bRaw);
    if (!A || !B) return null;
    const wLen = Math.max(A.w.length, B.w.length);
    const fLen = Math.max(A.f.length, B.f.length);
    const aBits = (A.w.padStart(wLen, '0') + A.f.padEnd(fLen, '0')).split('').map(Number);
    const bBits = (B.w.padStart(wLen, '0') + B.f.padEnd(fLen, '0')).split('').map(Number);
    const totalLen = aBits.length;
    const aInt = parseInt(aBits.join(''), 2), bInt = parseInt(bBits.join(''), 2);
    const r = unsignedAdd(aInt, bInt, totalLen);
    const sumBits = r.columns.map(c => c.sum).reverse();
    const finalCarry = r.columns[totalLen - 1].carry;
    const fullBits = (finalCarry ? [1] : []).concat(sumBits);
    const wOutLen = wLen + (finalCarry ? 1 : 0);
    const sumW = fullBits.slice(0, wOutLen).join('').replace(/^0+(?=\d)/, '') || '0';
    const sumF = fLen ? fullBits.slice(wOutLen).join('') : '';
    return {
      aPadded: fLen ? A.w.padStart(wLen, '0') + '.' + A.f.padEnd(fLen, '0') : A.w.padStart(wLen, '0'),
      bPadded: fLen ? B.w.padStart(wLen, '0') + '.' + B.f.padEnd(fLen, '0') : B.w.padStart(wLen, '0'),
      sum: sumF ? sumW + '.' + sumF : sumW,
      finalCarry,
      columns: r.columns,
      decA: A.dec,
      decB: B.dec,
      decSum: A.dec + B.dec
    };
  }

  function binarySub(aRaw, bRaw) {
    const A = parseBinaryParts(aRaw), B = parseBinaryParts(bRaw);
    if (!A || !B) return null;
    const wLen = Math.max(A.w.length, B.w.length);
    const fLen = Math.max(A.f.length, B.f.length);
    const aBits = (A.w.padStart(wLen, '0') + A.f.padEnd(fLen, '0')).split('').map(Number);
    const bBits = (B.w.padStart(wLen, '0') + B.f.padEnd(fLen, '0')).split('').map(Number);
    const aInt = parseInt(aBits.join(''), 2), bInt = parseInt(bBits.join(''), 2);
    if (aInt < bInt) return null;
    const columns = [];
    let borrow = 0;
    for (let i = aBits.length - 1; i >= 0; i--) {
      const top = aBits[i] - borrow;
      let diff, nextBorrow;
      if (top < bBits[i]) { diff = top + 2 - bBits[i]; nextBorrow = 1; }
      else { diff = top - bBits[i]; nextBorrow = 0; }
      columns.push({ a: aBits[i], b: bBits[i], bin: borrow, diff, borrow: nextBorrow });
      borrow = nextBorrow;
    }
    const diffBits = columns.map(c => c.diff).reverse();
    const diffW = diffBits.slice(0, wLen).join('').replace(/^0+(?=\d)/, '') || '0';
    const diffF = fLen ? diffBits.slice(wLen).join('') : '';
    return {
      aPadded: fLen ? A.w.padStart(wLen, '0') + '.' + A.f.padEnd(fLen, '0') : A.w.padStart(wLen, '0'),
      bPadded: fLen ? B.w.padStart(wLen, '0') + '.' + B.f.padEnd(fLen, '0') : B.w.padStart(wLen, '0'),
      diff: diffF ? diffW + '.' + diffF : diffW,
      diffPadded: diffF ? diffBits.slice(0, wLen).join('') + '.' + diffF : diffBits.slice(0, wLen).join(''),
      columns,
      decA: A.dec,
      decB: B.dec,
      decDiff: A.dec - B.dec
    };
  }

  /* ---------- signed representations, 1's and 2's complement ---------- */
  function twosComplementBits(bitStr) {
    if (typeof bitStr !== 'string' || !/^[01]{2,16}$/.test(bitStr)) return null;
    const width = bitStr.length;
    const inp = Array.from(bitStr, Number);
    const ones = inp.map(b => 1 - b);
    const onesVal = parseInt(ones.join(''), 2);
    const added = unsignedAdd(onesVal, 1, width);
    const twos = added.columns.map(c => c.sum).reverse();
    const carries = added.columns.map(c => c.carry).reverse();
    return {
      input: bitStr,
      ones: ones.join(''),
      onesBits: ones,
      twos: twos.join(''),
      twosBits: twos,
      carries,
      carryOut: added.overflow ? 1 : 0
    };
  }

  function fromTwosComplement(bitStr) {
    if (typeof bitStr !== 'string' || !/^[01]{2,16}$/.test(bitStr)) return null;
    const width = bitStr.length;
    const u = parseInt(bitStr, 2);
    return bitStr[0] === '1' ? u - 2 ** width : u;
  }

  function signedForm(value, width = 8) {
    if (!Number.isInteger(width) || width < 2 || width > 16) return null;
    const min = -(2 ** (width - 1)), max = 2 ** (width - 1) - 1;
    if (!Number.isInteger(value) || value < min || value > max) return null;
    const mod = 2 ** width;
    const unsigned = value < 0 ? value + mod : value;
    const twosBits = bitsOf(unsigned, width);
    const twosStr = twosBits.join('');
    const isMinEdge = value === min;
    let signMagStr = null, onesStr = null, posBits = null, posStr = null, flippedBits = null, flippedStr = null;
    if (!isMinEdge) {
      const mag = Math.abs(value);
      posBits = bitsOf(mag, width);
      posStr = posBits.join('');
      if (value >= 0) {
        signMagStr = posStr;
        onesStr = posStr;
        flippedBits = posBits.map(b => 1 - b);
        flippedStr = flippedBits.join('');
      } else {
        const sm = posBits.slice(); sm[0] = 1;
        signMagStr = sm.join('');
        flippedBits = posBits.map(b => 1 - b);
        flippedStr = flippedBits.join('');
        onesStr = flippedStr;
      }
    }
    const hexWidth = Math.ceil(width / 4);
    return {
      value,
      width,
      min,
      max,
      unsigned,
      signBit: twosBits[0],
      twosBits,
      twosStr,
      signMagStr,
      onesStr,
      posBits,
      posStr,
      flippedBits,
      flippedStr,
      isMinEdge,
      hex: unsigned.toString(16).toUpperCase().padStart(hexWidth, '0')
    };
  }

  function circlePoints(width = 4) {
    if (!Number.isInteger(width) || width < 2 || width > 8) return null;
    const count = 2 ** width, half = count / 2;
    const pts = [];
    for (let u = 0; u < count; u++) {
      const value = u < half ? u : u - count;
      const angleDeg = -90 + (u / count) * 360;
      pts.push({
        unsigned: u,
        value,
        bits: bitsOf(u, width).join(''),
        angleDeg
      });
    }
    return pts;
  }

  /* ---------- 2's complement addition and subtraction (default 8-bit) ---------- */
  function twosArithmetic(a, b, op = 'sub', width = 8) {
    if (op !== 'sub' && op !== 'add') return null;
    if (!Number.isInteger(width) || width < 2 || width > 16) return null;
    const min = -(2 ** (width - 1)), max = 2 ** (width - 1) - 1;
    if (!Number.isInteger(a) || !Number.isInteger(b) || a < min || a > max || b < min || b > max) return null;

    const aForm = signedForm(a, width);
    const bForm = signedForm(b, width);
    const negB = op === 'sub' ? twosComplementBits(bForm.twosStr) : null;
    const op2Bits = op === 'sub' ? negB.twosBits : bForm.twosBits;
    const op2Str = op2Bits.join('');

    // Hardware addition of A + op2 (for display of A + (-B) or A + B)
    const op2Unsigned = parseInt(op2Str, 2);
    const added = unsignedAdd(aForm.unsigned, op2Unsigned, width);
    const sumBits = added.columns.map(c => c.sum).reverse();
    const sumStr = sumBits.join('');
    const resultSigned = fromTwosComplement(sumStr);
    const exact = op === 'sub' ? a - b : a + b;
    const overflow = exact < min || exact > max;
    const carryOut = added.overflow ? 1 : 0;
    const carryIntoMsb = added.columns[width - 1].cin;

    // Hardware subtractor check A + (~B) + 1: always satisfies (hwCarryInMsb !== hwCarryOut) === overflow,
    // even when b === min (-128 in 8 bits).
    let hwCarryIntoMsb = carryIntoMsb, hwCarryOut = carryOut;
    if (op === 'sub') {
      let cin = 1;
      for (let i = width - 1; i >= 0; i--) {
        const invB = 1 - bForm.twosBits[i];
        const s = aForm.twosBits[i] + invB + cin;
        if (i === 0) hwCarryIntoMsb = cin;
        cin = s >> 1;
      }
      hwCarryOut = cin;
    }

    const resultNegMag = resultSigned < 0 && resultSigned !== min ? twosComplementBits(sumStr).twos : null;

    return {
      op,
      width,
      min,
      max,
      a,
      b,
      aBits: aForm.twosStr,
      bBits: bForm.twosStr,
      bOnesBits: negB ? negB.ones : null,
      op2Bits: op2Str,
      bIsMinEdge: op === 'sub' && b === min,
      columns: added.columns,
      sumBits: sumStr,
      carryOut,
      carryIntoMsb,
      hwCarryOut,
      hwCarryIntoMsb,
      resultSigned,
      resultUnsigned: added.kept,
      exact,
      overflow,
      resultNegMag
    };
  }

  /* ---------- codes: BCD (8421), ASCII, EBCDIC, Unicode (UTF-8, UTF-16, UTF-32) ---------- */
  function bcdEncode(raw) {
    let s;
    if (typeof raw === 'number') {
      if (!Number.isInteger(raw) || raw < 0 || raw > 999999) return null;
      s = String(raw);
    } else if (typeof raw === 'string') {
      s = bnToEn(raw);
      if (!/^[0-9]{1,6}$/.test(s)) return null;
    } else {
      return null;
    }
    const decimal = parseInt(s, 10);
    const digits = s.split('').map(d => {
      const val = Number(d);
      return { digit: d, val, bits: val.toString(2).padStart(4, '0') };
    });
    const bcdStr = digits.map(x => x.bits).join(' ');
    const binaryStr = toBaseStr(decimal, 2);
    return {
      input: s,
      decimal,
      digits,
      bcdStr,
      bcdBits: digits.length * 4,
      binaryStr,
      binaryBits: binaryStr.length,
      extraBits: digits.length * 4 - binaryStr.length
    };
  }

  function bcdDecode(bitStr) {
    if (typeof bitStr !== 'string') return null;
    const clean = bitStr.replace(/\s+/g, '');
    if (!clean || clean.length % 4 !== 0 || !/^[01]+$/.test(clean) || clean.length > 24) return null;
    let out = '';
    for (let i = 0; i < clean.length; i += 4) {
      const v = parseInt(clean.slice(i, i + 4), 2);
      if (v > 9) return null; // 1010–1111 are invalid in 8421 BCD
      out += String(v);
    }
    return { digits: out, decimal: parseInt(out, 10) };
  }

  function utf8EncodeCodePoint(cp) {
    if (!Number.isInteger(cp) || cp < 0 || cp > 0x10FFFF || (cp >= 0xD800 && cp <= 0xDFFF)) return null;
    let raw;
    if (cp <= 0x7F) {
      raw = [{ byte: cp, prefixLen: 1 }];
    } else if (cp <= 0x7FF) {
      raw = [
        { byte: 0xC0 | (cp >> 6), prefixLen: 3 },
        { byte: 0x80 | (cp & 0x3F), prefixLen: 2 }
      ];
    } else if (cp <= 0xFFFF) {
      raw = [
        { byte: 0xE0 | (cp >> 12), prefixLen: 4 },
        { byte: 0x80 | ((cp >> 6) & 0x3F), prefixLen: 2 },
        { byte: 0x80 | (cp & 0x3F), prefixLen: 2 }
      ];
    } else {
      raw = [
        { byte: 0xF0 | (cp >> 18), prefixLen: 5 },
        { byte: 0x80 | ((cp >> 12) & 0x3F), prefixLen: 2 },
        { byte: 0x80 | ((cp >> 6) & 0x3F), prefixLen: 2 },
        { byte: 0x80 | (cp & 0x3F), prefixLen: 2 }
      ];
    }
    return raw.map(b => ({
      byte: b.byte,
      hex: b.byte.toString(16).toUpperCase().padStart(2, '0'),
      bits: b.byte.toString(2).padStart(8, '0'),
      prefixLen: b.prefixLen
    }));
  }

  function utf16EncodeCodePoint(cp) {
    if (!Number.isInteger(cp) || cp < 0 || cp > 0x10FFFF || (cp >= 0xD800 && cp <= 0xDFFF)) return null;
    if (cp <= 0xFFFF) {
      return [{
        unit: cp,
        hex: cp.toString(16).toUpperCase().padStart(4, '0'),
        bits: cp.toString(2).padStart(16, '0')
      }];
    }
    const v = cp - 0x10000;
    const hi = 0xD800 + (v >> 10);
    const lo = 0xDC00 + (v & 0x3FF);
    return [hi, lo].map(u => ({
      unit: u,
      hex: u.toString(16).toUpperCase().padStart(4, '0'),
      bits: u.toString(2).padStart(16, '0')
    }));
  }

  function utf32EncodeCodePoint(cp) {
    if (!Number.isInteger(cp) || cp < 0 || cp > 0x10FFFF || (cp >= 0xD800 && cp <= 0xDFFF)) return null;
    return {
      unit: cp,
      hex: cp.toString(16).toUpperCase().padStart(8, '0'),
      bits: cp.toString(2).padStart(32, '0')
    };
  }

  function ebcdicOf(ch) {
    if (typeof ch !== 'string' || !ch.length) return null;
    const c = ch.codePointAt(0);
    let byte = null;
    if (ch === ' ') byte = 0x40;
    else if (c >= 48 && c <= 57) byte = 0xF0 + (c - 48); // 0–9
    else if (c >= 65 && c <= 73) byte = 0xC1 + (c - 65); // A–I
    else if (c >= 74 && c <= 82) byte = 0xD1 + (c - 74); // J–R
    else if (c >= 83 && c <= 90) byte = 0xE2 + (c - 83); // S–Z
    else if (c >= 97 && c <= 105) byte = 0x81 + (c - 97); // a–i
    else if (c >= 106 && c <= 114) byte = 0x91 + (c - 106); // j–r
    else if (c >= 115 && c <= 122) byte = 0xA2 + (c - 115); // s–z
    if (byte === null) return null;
    return {
      byte,
      hex: byte.toString(16).toUpperCase().padStart(2, '0'),
      bits: byte.toString(2).padStart(8, '0')
    };
  }

  function charCodeInfo(str) {
    if (typeof str !== 'string' || !str.length) return null;
    const chars = Array.from(str);
    const ch = chars[0];
    const cp = ch.codePointAt(0);
    const utf8 = utf8EncodeCodePoint(cp);
    const utf16Units = utf16EncodeCodePoint(cp);
    const utf32 = utf32EncodeCodePoint(cp);
    if (!utf8 || !utf16Units || !utf32) return null;
    const isAscii = cp >= 0 && cp <= 127;
    const isBengali = cp >= 0x0980 && cp <= 0x09FF;
    const isDigit = cp >= 48 && cp <= 57;
    return {
      char: ch,
      codePoint: cp,
      unicodeHex: 'U+' + cp.toString(16).toUpperCase().padStart(4, '0'),
      codePointBits: cp.toString(2),
      isAscii,
      ascii7: isAscii ? cp.toString(2).padStart(7, '0') : null,
      ascii8: isAscii ? cp.toString(2).padStart(8, '0') : null,
      isBengali,
      utf8Bytes: utf8,
      utf8Hex: utf8.map(b => b.hex).join(' '),
      utf16Units,
      utf16Hex: utf16Units.map(u => u.hex).join(' '),
      utf16Bytes: utf16Units.length * 2,
      utf32Hex: utf32.hex,
      utf32Bits: utf32.bits,
      utf32Bytes: 4,
      ebcdic: ebcdicOf(ch),
      bcd: isDigit ? { digit: ch, val: cp - 48, bits: (cp - 48).toString(2).padStart(4, '0') } : null
    };
  }

  function stringUtf8Length(str) {
    if (typeof str !== 'string') return null;
    let total = 0;
    const items = [];
    for (const ch of Array.from(str)) {
      const info = charCodeInfo(ch);
      if (!info) return null;
      total += info.utf8Bytes.length;
      items.push(info);
    }
    return { totalBytes: total, charCount: items.length, items };
  }

  return {
    BASES,
    MAX_WHOLE,
    MAX_FRAC_IN,
    bnToEn,
    odometer,
    diagnoseInput,
    parseBaseNumber,
    convertFraction,
    placeValues,
    bitGroups,
    convert,
    binaryAdd,
    binarySub,
    twosComplementBits,
    fromTwosComplement,
    signedForm,
    circlePoints,
    twosArithmetic,
    bcdEncode,
    bcdDecode,
    utf8EncodeCodePoint,
    utf16EncodeCodePoint,
    utf32EncodeCodePoint,
    ebcdicOf,
    charCodeInfo,
    stringUtf8Length
  };
});
