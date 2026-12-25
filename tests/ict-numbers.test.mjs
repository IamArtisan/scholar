// Unit tests for public/assets/js/lib/ict-numbers.js: every function (normal, boundary, invalid),
// every printed table row, worked example, creative question and MCQ number, plus full sweeps
// of every lab's reachable states with no NaN, Infinity or undefined.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { loadBrowserScript, ROOT } from './load.mjs';

const N = loadBrowserScript('public/assets/js/lib/ict-numbers.js').IctNumbers;
const L = loadBrowserScript('public/assets/js/lib/logic.js').Logic;
const PAGE = readFileSync(join(ROOT, 'public/hsc/ict/number-systems/index.html'), 'utf8');

const printed = (...parts) => parts.forEach(s => assert.ok(PAGE.includes(s), `page should print: ${s}`));
function assertClean(obj, where) {
  assert.notEqual(obj, undefined, `${where}: undefined`);
  if (obj === null || typeof obj !== 'object') return;
  for (const [k, v] of Object.entries(obj)) {
    assert.notEqual(v, undefined, `${where}.${k} is undefined`);
    if (typeof v === 'number') assert.ok(Number.isFinite(v), `${where}.${k} = ${v}`);
    else if (v && typeof v === 'object') assertClean(v, `${where}.${k}`);
  }
}

test('odometer: all 256 states and rollover transitions match Logic', () => {
  for (let n = 0; n < 256; n++) {
    const prev = (n + 255) % 256;
    const st = N.odometer(n, prev);
    assertClean(st, `odometer(${n})`);
    assert.equal(st.bin, L.toBase(n, 2));
    assert.equal(st.oct, L.toBase(n, 8));
    assert.equal(st.dec, String(n));
    assert.equal(st.hex, L.toBase(n, 16));
    assert.equal(st.wheels[2].length, 8);
    assert.equal(st.wheels[8].length, 3);
    assert.equal(st.wheels[10].length, 3);
    assert.equal(st.wheels[16].length, 2);
  }
  assert.deepEqual(N.odometer(8, 7).rolledBases, [2, 8]);
  assert.deepEqual(N.odometer(10, 9).rolledBases, [2, 10]);
  assert.deepEqual(N.odometer(16, 15).rolledBases, [2, 8, 16]);
  assert.deepEqual(N.odometer(0, 255).rolledBases, [2, 8, 16]);
  for (const bad of [-1, 256, 1.5, NaN, Infinity, '7']) assert.equal(N.odometer(bad), null);
});

test('diagnoseInput, parseBaseNumber and convert: normal, boundary, repeating and invalid', () => {
  // Boundaries: 0 and 4095 in all four bases
  for (const from of [2, 8, 10, 16]) {
    for (const val of [0, 1, 7, 15, 45, 255, 295, 4095]) {
      const s = L.toBase(val, from);
      for (const to of [2, 8, 10, 16]) {
        const r = N.convert(s, from, to);
        assertClean(r, `convert(${s}, ${from}->${to})`);
        assert.equal(r.wholeDec, val);
        assert.equal(r.result, L.toBase(val, to));
        assert.equal(r.repeating, false);
        assert.equal(r.wholeDivisions.length, L.divisions(val, to).length);
      }
    }
  }
  // Fractions and repeating 0.1 in binary
  const f1 = N.convert('45.625', 10, 2);
  assert.equal(f1.result, '101101.101');
  assert.equal(f1.repeating, false);
  const fRep = N.convert('0.1', 10, 2, 8);
  assert.equal(fRep.result, '0.00011001…');
  assert.equal(fRep.repeating, true);
  assert.equal(fRep.fracSteps.length, 8);
  // A fraction that ends after more than 8 places is written in full, never called endless
  for (const [raw, from, to, want] of [
    ['0.ABCD', 16, 2, '0.1010101111001101'], ['0.0001', 16, 2, '0.0000000000000001'],
    ['0.0001', 16, 10, '0.0000152587890625'], ['0.0001', 8, 2, '0.000000000001'], ['0.0001', 8, 10, '0.000244140625']
  ]) {
    const r = N.convert(raw, from, to, 8);
    assert.equal(r.result, want);
    assert.equal(r.repeating, false);
  }
  assert.equal(N.convert('0.1', 10, 16, 8).repeating, true);
  // Cross-base with fractions
  assert.equal(N.convert('3F.A', 16, 8).result, '77.5');
  assert.equal(N.convert('752.34', 8, 16).result, '1EA.7');
  assert.equal(N.convert('752.34', 8, 2).result, '111101010.0111');
  assert.equal(N.convert('৪৫.৬২৫', 10, 2).result, '101101.101'); // Bengali digits accepted
  assert.equal(N.convert('.5', 10, 2).result, '0.1');

  // Invalid inputs return null and diagnoseInput gives exact reason
  assert.equal(N.convert('78', 8, 10), null);
  assert.equal(N.diagnoseInput('78', 8).reason, 'bad-digit');
  assert.equal(N.diagnoseInput('78', 8).badDigit, '8');
  assert.equal(N.convert('102', 2, 10), null);
  assert.equal(N.convert('1G', 16, 10), null);
  assert.equal(N.convert('4096', 10, 2), null);
  assert.equal(N.diagnoseInput('4096', 10).reason, 'too-large');
  assert.equal(N.convert('1.12345', 10, 2), null);
  assert.equal(N.diagnoseInput('1.12345', 10).reason, 'too-many-frac');
  for (const bad of ['', '   ', '-5', '1.2.3', '.']) assert.equal(N.convert(bad, 10, 2), null);
  assert.equal(N.convert('10', 3, 2), null);
  assert.equal(N.convert('10', 10, 12), null);
  assert.equal(N.convertFraction(2, 2, 2), null);
  assert.equal(N.bitGroups('101', '', 5), null);
});

test('binaryAdd and binarySub: normal, fractions, boundary and invalid', () => {
  const a1 = N.binaryAdd('11011.101', '10110.11');
  assertClean(a1, 'binaryAdd ex6');
  assert.equal(a1.sum, '110010.011');
  assert.equal(a1.decSum, 50.375);
  assert.equal(N.binaryAdd('0', '0').sum, '0');
  assert.equal(N.binaryAdd('1101', '1011').sum, '11000');

  const s1 = N.binarySub('10110', '01101');
  assertClean(s1, 'binarySub ex7');
  assert.equal(s1.diff, '1001');
  assert.equal(s1.diffPadded, '01001');
  assert.equal(s1.decDiff, 9);
  assert.equal(N.binarySub('101.1', '10.01').diff, '11.01');
  assert.equal(N.binarySub('0', '0').diff, '0');

  // Invalid inputs
  assert.equal(N.binarySub('100', '101'), null); // underflow (a < b)
  assert.equal(N.binaryAdd('102', '1'), null);
  assert.equal(N.binarySub('', '1'), null);
});

test('signedForm, twosComplementBits, fromTwosComplement and circlePoints: all 4-bit and 8-bit states', () => {
  for (const w of [4, 8]) {
    const min = -(2 ** (w - 1)), max = 2 ** (w - 1) - 1;
    const pts = N.circlePoints(w);
    assert.equal(pts.length, 2 ** w);
    for (let v = min; v <= max; v++) {
      const f = N.signedForm(v, w);
      assertClean(f, `signedForm(${v}, ${w})`);
      assert.equal(f.twosStr.length, w);
      assert.equal(N.fromTwosComplement(f.twosStr), v);
      assert.equal(f.signBit, v < 0 ? 1 : 0);
      if (v === min) {
        assert.equal(f.isMinEdge, true);
        assert.equal(f.signMagStr, null);
        assert.equal(f.onesStr, null);
        // Taking 2's complement of min returns min itself (1's comp is 0111...1, +1 returns 1000...0)
        const selfComp = N.twosComplementBits(f.twosStr);
        assert.equal(selfComp.ones, '0' + '1'.repeat(w - 1));
        assert.equal(selfComp.twos, f.twosStr);
      } else {
        assert.equal(f.isMinEdge, false);
        assert.equal(f.signMagStr.length, w);
        assert.equal(f.onesStr.length, w);
        assert.equal(N.fromTwosComplement(N.twosComplementBits(f.twosStr).twos), v === 0 ? 0 : -v);
      }
    }
    assert.equal(N.signedForm(min - 1, w), null);
    assert.equal(N.signedForm(max + 1, w), null);
  }
  assert.equal(N.signedForm(0, 1), null);
  assert.equal(N.signedForm(1.5, 8), null);
  assert.equal(N.twosComplementBits('1020'), null);
  assert.equal(N.fromTwosComplement(''), null);
  assert.equal(N.circlePoints(9), null);
});

test('twosArithmetic: exhaustive sweep of all 65,536 8-bit pairs for both sub and add', () => {
  for (const op of ['sub', 'add']) {
    for (let a = -128; a <= 127; a++) {
      for (let b = -128; b <= 127; b++) {
        const r = N.twosArithmetic(a, b, op, 8);
        assert.ok(r !== null);
        const exact = op === 'sub' ? a - b : a + b;
        assert.equal(r.exact, exact);
        const wantOverflow = exact < -128 || exact > 127;
        assert.equal(r.overflow, wantOverflow, `${a} ${op} ${b}`);
        // Hardware carry-in vs carry-out of MSB must match overflow for EVERY pair, including b = -128!
        assert.equal(r.hwCarryIntoMsb !== r.hwCarryOut, wantOverflow, `hw overflow ${a} ${op} ${b}`);
        if (!wantOverflow) assert.equal(r.resultSigned, exact, `exact result ${a} ${op} ${b}`);
        assert.ok(Number.isFinite(r.resultSigned));
      }
    }
  }
  // Spot-check key edge cases from ICT-PLAN
  const ovAdd = N.twosArithmetic(100, 50, 'add', 8);
  assert.equal(ovAdd.overflow, true);
  assert.equal(ovAdd.exact, 150);
  assert.equal(ovAdd.resultSigned, -106);
  assert.equal(ovAdd.sumBits, '10010110');

  const edgeMin = N.twosArithmetic(0, -128, 'sub', 8);
  assert.equal(edgeMin.overflow, true);
  assert.equal(edgeMin.bIsMinEdge, true);
  assert.equal(edgeMin.exact, 128);

  const safeMin = N.twosArithmetic(-100, -128, 'sub', 8);
  assert.equal(safeMin.overflow, false);
  assert.equal(safeMin.resultSigned, 28);

  // Invalid inputs
  assert.equal(N.twosArithmetic(128, 0, 'sub', 8), null);
  assert.equal(N.twosArithmetic(0, -129, 'add', 8), null);
  assert.equal(N.twosArithmetic(1, 1, 'mul', 8), null);
});

test('BCD, ASCII, EBCDIC and Unicode (UTF-8, UTF-16, UTF-32): full sweeps and exact Node Buffer parity', () => {
  // BCD sweep 0 to 9999
  for (let n = 0; n <= 9999; n++) {
    const r = N.bcdEncode(n);
    assertClean(r, `bcdEncode(${n})`);
    assert.equal(r.bcdBits, String(n).length * 4);
    assert.equal(r.binaryStr, L.toBase(n, 2));
    assert.equal(N.bcdDecode(r.bcdStr).decimal, n);
  }
  assert.equal(N.bcdEncode('৫৯').bcdStr, '0101 1001');
  for (const bad of ['', '-5', '12.5', '12A', '1000000', -1, 1.2]) assert.equal(N.bcdEncode(bad), null);
  for (const badNibble of ['1010', '1011', '1100', '1101', '1110', '1111', '101', '']) assert.equal(N.bcdDecode(badNibble), null);

  // All 128 ASCII chars + all 128 Bengali Unicode block code points + astral emoji
  for (let cp = 0; cp <= 127; cp++) {
    const ch = String.fromCodePoint(cp);
    const info = N.charCodeInfo(ch);
    assertClean(info, `ascii(${cp})`);
    assert.equal(info.isAscii, true);
    assert.equal(info.utf8Bytes.length, 1);
    assert.equal(info.utf8Bytes[0].byte, cp);
    assert.equal(info.utf16Units.length, 1);
    assert.equal(info.utf16Bytes, 2);
    assert.equal(info.utf16Hex, cp.toString(16).toUpperCase().padStart(4, '0'));
    assert.equal(info.utf32Bytes, 4);
    assert.equal(info.utf32Hex, cp.toString(16).toUpperCase().padStart(8, '0'));
    assert.equal(info.utf32Bits.length, 32);
  }
  for (let cp = 0x0980; cp <= 0x09FF; cp++) {
    const ch = String.fromCodePoint(cp);
    const info = N.charCodeInfo(ch);
    assertClean(info, `bengali(${cp.toString(16)})`);
    assert.equal(info.isAscii, false);
    assert.equal(info.isBengali, true);
    const wantHex = Buffer.from(ch, 'utf8').toString('hex').toUpperCase().replace(/(..)(?=.)/g, '$1 ');
    assert.equal(info.utf8Hex, wantHex);
    assert.equal(info.utf8Bytes.length, 3);
    assert.equal(info.utf16Bytes, 2);
    assert.equal(info.utf16Hex, cp.toString(16).toUpperCase().padStart(4, '0'));
    assert.equal(info.utf32Bytes, 4);
    assert.equal(info.utf32Hex, cp.toString(16).toUpperCase().padStart(8, '0'));
  }
  const emoji = N.charCodeInfo('😊');
  assertClean(emoji, 'emoji');
  assert.equal(emoji.unicodeHex, 'U+1F60A');
  assert.equal(emoji.utf8Hex, Buffer.from('😊', 'utf8').toString('hex').toUpperCase().replace(/(..)(?=.)/g, '$1 '));
  assert.equal(emoji.utf8Bytes.length, 4);
  assert.equal(emoji.utf16Bytes, 4);
  assert.equal(emoji.utf16Hex, 'D83D DE0A');
  assert.equal(emoji.utf16Units.length, 2);
  assert.equal(emoji.utf32Bytes, 4);
  assert.equal(emoji.utf32Hex, '0001F60A');

  // UTF-16 & UTF-32 boundary and invalid checks
  for (const cp of [0, 0x7F, 0x80, 0x7FF, 0x800, 0xFFFF, 0x10000, 0x10FFFF]) {
    const u16 = N.utf16EncodeCodePoint(cp);
    const u32 = N.utf32EncodeCodePoint(cp);
    assertClean(u16, `utf16(${cp})`);
    assertClean(u32, `utf32(${cp})`);
    assert.equal(u16.length, cp > 0xFFFF ? 2 : 1);
    assert.equal(u32.unit, cp);
    assert.equal(u32.hex.length, 8);
    assert.equal(u32.bits.length, 32);
  }
  assert.deepEqual(N.utf16EncodeCodePoint(0x10000).map(u => u.hex), ['D800', 'DC00']);
  assert.deepEqual(N.utf16EncodeCodePoint(0x10FFFF).map(u => u.hex), ['DBFF', 'DFFF']);
  for (const bad of [-1, 0xD800, 0xDFFF, 0x110000, 1.5, NaN, 'A']) {
    assert.equal(N.utf8EncodeCodePoint(bad), null);
    assert.equal(N.utf16EncodeCodePoint(bad), null);
    assert.equal(N.utf32EncodeCodePoint(bad), null);
  }

  // EBCDIC checks
  assert.equal(N.ebcdicOf('0').hex, 'F0');
  assert.equal(N.ebcdicOf('9').hex, 'F9');
  assert.equal(N.ebcdicOf('A').hex, 'C1');
  assert.equal(N.ebcdicOf('Z').hex, 'E9');
  assert.equal(N.ebcdicOf('অ'), null);

  assert.equal(N.charCodeInfo(''), null);
  assert.equal(N.charCodeInfo(null), null);
});

test('all printed reference tables on the page match library outputs row by row', () => {
  // 0..15 four-base table
  const baseTbl = PAGE.match(/<table class="t c mono-t" id="baseTable">([\s\S]*?)<\/table>/)[1];
  const baseRows = [...baseTbl.matchAll(/<tr><td>([^<]+)<\/td><td>([^<]+)<\/td><td>([^<]+)<\/td><td>([^<]+)<\/td><\/tr>/g)];
  assert.equal(baseRows.length, 16);
  baseRows.forEach((m, i) => {
    assert.equal(Number(m[1]), i);
    assert.equal(m[2], L.bits(i, 4).join(''));
    assert.equal(m[3], L.toBase(i, 8));
    assert.equal(m[4], L.toBase(i, 16));
  });

  // Binary addition rules table
  const addTbl = PAGE.match(/<table class="t c mono-t" id="addTable">([\s\S]*?)<\/table>/)[1];
  const addRows = [...addTbl.matchAll(/<tr><td>([^<]+)<\/td><td>([^<]+)<\/td><td>([01])<\/td><td>([01])<\/td><\/tr>/g)];
  assert.equal(addRows.length, 5);
  const wantAdd = [[0, 0], [1, 0], [1, 0], [0, 1], [1, 1]];
  addRows.forEach((m, i) => assert.deepEqual([Number(m[3]), Number(m[4])], wantAdd[i]));

  // Binary subtraction rules table
  const subTbl = PAGE.match(/<table class="t c mono-t" id="subTable">([\s\S]*?)<\/table>/)[1];
  const subRows = [...subTbl.matchAll(/<tr><td>([^<]+)<\/td><td>([01])<\/td><td>([01])[^<]*<\/td><\/tr>/g)];
  assert.equal(subRows.length, 4);
  const wantSub = [[0, 0], [1, 0], [0, 0], [1, 1]];
  subRows.forEach((m, i) => assert.deepEqual([Number(m[2]), Number(m[3])], wantSub[i]));

  // 8421 BCD table (0..9)
  const bcdTbl = PAGE.match(/<table class="t c mono-t" id="bcdTable">([\s\S]*?)<\/table>/)[1];
  const bcdCells = [...bcdTbl.matchAll(/<td>([01]{4})<\/td>/g)].map(m => m[1]);
  assert.equal(bcdCells.length, 10);
  bcdCells.forEach((bits, d) => assert.equal(bits, N.bcdEncode(d).bcdStr));

  // Bangla Unicode table (অ, আ, ক, খ, ০, ৯, ৳)
  const bnTbl = PAGE.match(/<table class="t c mono-t" id="bnUnicodeTable">([\s\S]*?)<\/table>/)[1];
  const bnRows = [...bnTbl.matchAll(/<tr><td>([^<]+)<\/td><td>([^<]+)<\/td><td>([^<]+)<\/td><td>([^<]+)<\/td><td>([^<]+)<\/td><td>([^<]+)<\/td><\/tr>/g)];
  assert.equal(bnRows.length, 7);
  bnRows.forEach(m => {
    const info = N.charCodeInfo(m[1]);
    assert.ok(info && info.isBengali, `Bengali row ${m[1]}`);
    assert.equal(m[2], info.unicodeHex);
    assert.equal(Number(m[3]), info.codePoint);
    assert.equal(m[4], info.utf8Hex);
    assert.equal(m[5], info.utf16Hex);
    assert.equal(m[6], info.utf32Hex);
  });

  // Terminology & dark-mode safety checks
  assert.ok(!PAGE.includes('র‍্যাডিক্স পয়েন্ট'), 'page must use book term র‍্যাডিক্স বিন্দু');
  assert.ok(PAGE.includes('র‍্যাডিক্স বিন্দু'), 'page must include র‍্যাডিক্স বিন্দু');
});

test('all 12 worked examples printed on the page are mathematically verified', () => {
  // Ex 1: 254.35_10 and 1101.1_2
  assert.equal(N.convert('254.35', 10, 10).decimalValue, 254.35);
  assert.equal(N.convert('1101.1', 2, 10).decimalValue, 13.5);
  printed('254.35', '(13.5)_{10}');

  // Ex 2: 45.625_10 -> 101101.101_2
  assert.equal(N.convert('45.625', 10, 2).result, '101101.101');
  printed('(101101.101)_2');

  // Ex 3: 295.25_10 -> 447.2_8 and 127.4_16
  assert.equal(N.convert('295.25', 10, 8).result, '447.2');
  assert.equal(N.convert('295.25', 10, 16).result, '127.4');
  printed('(447.2)_8', '(127.4)_{16}');

  // Ex 4: 2A.8_16 -> 42.5_10
  assert.equal(N.convert('2A.8', 16, 10).result, '42.5');
  printed('(42.5)_{10}');

  // Ex 5: 752.34_8 -> 111101010.0111_2 and 1EA.7_16
  assert.equal(N.convert('752.34', 8, 2).result, '111101010.0111');
  assert.equal(N.convert('752.34', 8, 16).result, '1EA.7');
  printed('(111101010.0111)_2', '(1\\text{EA}.7)_{16}');

  // Ex 6: 11011.101 + 10110.11 = 110010.011
  assert.equal(N.binaryAdd('11011.101', '10110.11').sum, '110010.011');
  printed('(110010.011)_2');

  // Ex 7: 10110 - 01101 = 01001
  assert.equal(N.binarySub('10110', '01101').diffPadded, '01001');
  printed('(01001)_2');

  // Ex 8: -25 in 8 bits
  const ex8 = N.signedForm(-25, 8);
  assert.equal(ex8.signMagStr, '10011001');
  assert.equal(ex8.onesStr, '11100110');
  assert.equal(ex8.twosStr, '11100111');
  printed('10011001', '11100110', '11100111');

  // Ex 9: 35 - 22 = +13 (carry drops)
  const ex9 = N.twosArithmetic(35, 22, 'sub', 8);
  assert.equal(ex9.sumBits, '00001101');
  assert.equal(ex9.carryOut, 1);
  assert.equal(ex9.overflow, false);
  assert.equal(ex9.resultSigned, 13);
  printed('(00001101)_2 = +13_{10}');

  // Ex 10: 18 - 30 = -12
  const ex10 = N.twosArithmetic(18, 30, 'sub', 8);
  assert.equal(ex10.sumBits, '11110100');
  assert.equal(ex10.carryOut, 0);
  assert.equal(ex10.resultSigned, -12);
  printed('(11110100)_2 = -12_{10}');

  // Ex 11: 59 in BCD vs binary
  const ex11 = N.bcdEncode(59);
  assert.equal(ex11.bcdStr, '0101 1001');
  assert.equal(ex11.binaryStr, '111011');
  assert.equal(ex11.extraBits, 2);
  printed('0101 1001', '111011');

  // Ex 12: 'A' and 'অ' (UTF-8, UTF-16, UTF-32)
  const ex12A = N.charCodeInfo('A'), ex12Bn = N.charCodeInfo('অ');
  assert.equal(ex12A.unicodeHex, 'U+0041');
  assert.equal(ex12A.utf8Hex, '41');
  assert.equal(ex12A.utf16Hex, '0041');
  assert.equal(ex12A.utf32Hex, '00000041');
  assert.equal(ex12Bn.unicodeHex, 'U+0985');
  assert.equal(ex12Bn.codePoint, 2437);
  assert.equal(ex12Bn.utf8Hex, 'E0 A6 85');
  assert.equal(ex12Bn.utf16Hex, '0985');
  assert.equal(ex12Bn.utf32Hex, '00000985');
  printed('U+0041', '0041', '00000041', 'U+0985', 'E0 A6 85', '0985', '00000985');
});

test('all 4 creative questions and numeric MCQ answers are verified', () => {
  // CQ 1: 3D.4_16 = 75.2_8 = 61.25; + 110101.1_2 (53.5) -> total 176 = 10110000_2 = 260_8 = B0_16
  assert.equal(N.convert('3D.4', 16, 10).decimalValue, 61.25);
  assert.equal(N.convert('75.2', 8, 10).decimalValue, 61.25);
  assert.equal(N.convert('110101.1', 2, 10).decimalValue, 53.5);
  const s12 = N.binaryAdd('111101.01', '111101.01');
  assert.equal(s12.sum, '1111010.10');
  const s123 = N.binaryAdd(s12.sum, '110101.10');
  assert.equal(s123.decSum, 176);
  assert.equal(N.convert('176', 10, 2).result, '10110000');
  assert.equal(N.convert('176', 10, 8).result, '260');
  assert.equal(N.convert('176', 10, 16).result, 'B0');
  printed('61.25', '(10110000)_2', '(260)_8', '(\\text{B0})_{16}');

  // CQ 2: P=45, Q=68 -> P-Q = -23 (11101001), P+Q = 113 (01110001, ok), 70+68 = 138 (10001010, overflow, -118)
  const cq2g = N.twosArithmetic(45, 68, 'sub', 8);
  assert.equal(cq2g.sumBits, '11101001');
  assert.equal(cq2g.resultSigned, -23);
  const cq2h1 = N.twosArithmetic(45, 68, 'add', 8);
  assert.equal(cq2h1.sumBits, '01110001');
  assert.equal(cq2h1.overflow, false);
  assert.equal(cq2h1.resultSigned, 113);
  const cq2h2 = N.twosArithmetic(70, 68, 'add', 8);
  assert.equal(cq2h2.sumBits, '10001010');
  assert.equal(cq2h2.overflow, true);
  assert.equal(cq2h2.resultSigned, -118);
  printed('11101001', '01110001', '10001010', '−118');

  // CQ 3: 7D9_16 = 2009; 15_8 = 13; 20 - 13 = +7 (00000111); BCD(13) = 0001 0011 (8 bits) vs 1101 (4 bits)
  assert.equal(N.convert('7D9', 16, 10).result, '2009');
  assert.equal(N.convert('15', 8, 10).result, '13');
  const cq3sub = N.twosArithmetic(20, 13, 'sub', 8);
  assert.equal(cq3sub.sumBits, '00000111');
  assert.equal(cq3sub.resultSigned, 7);
  const cq3bcd = N.bcdEncode(13);
  assert.equal(cq3bcd.bcdStr, '0001 0011');
  assert.equal(cq3bcd.binaryStr, '1101');
  assert.equal(cq3bcd.extraBits, 4);
  printed('2009', '00000111', '0001 0011');

  // CQ 4: 89 in BCD (1000 1001, 8 bits) vs binary (1011001, 7 bits); "Hi" = 2 bytes, "ক" = 3 bytes (E0 A6 95)
  const cq4bcd = N.bcdEncode(89);
  assert.equal(cq4bcd.bcdStr, '1000 1001');
  assert.equal(cq4bcd.binaryStr, '1011001');
  assert.equal(N.stringUtf8Length('Hi').totalBytes, 2);
  assert.equal(N.stringUtf8Length('ক').totalBytes, 3);
  assert.equal(N.charCodeInfo('ক').unicodeHex, 'U+0995');
  assert.equal(N.charCodeInfo('ক').utf8Hex, 'E0 A6 95');
  printed('1000 1001', '1011001', 'U+0995', 'E0 A6 95');

  // Remaining numeric MCQ checks
  assert.equal(N.convert('1F', 16, 10).wholeDec + 1, 32);
  assert.equal(N.convert('32', 10, 16).result, '20');
  assert.equal(N.convert('11011110', 2, 16).result, 'DE');
  assert.equal(N.fromTwosComplement('1000'), -8);
});
