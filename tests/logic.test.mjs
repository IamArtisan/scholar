// Unit tests for public/assets/js/lib/logic.js: every function, the printed worked-example answers,
// and every state the labs can reach.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { loadBrowserScript, ROOT } from './load.mjs';

const L = loadBrowserScript('public/assets/js/lib/logic.js').Logic;
const PAGE = readFileSync(join(ROOT, 'public/explore/computing/binary-and-logic/index.html'), 'utf8');
const TWO = ['AND', 'OR', 'NAND', 'NOR', 'XOR', 'XNOR'];
const plain = net => structuredClone(net);
const outs = net => L.truthTable(net).map(r => r.out.join(''));
const printed = (...parts) => parts.forEach(s => assert.ok(PAGE.includes(s), `the page should print: ${s}`));

test('minBits is the shortest binary length', () => {
  assert.deepEqual([0, 1, 2, 3, 4, 255, 256].map(n => L.minBits(n)), [1, 1, 2, 2, 3, 8, 9]);
  for (const n of [-1, 1.5, NaN, Infinity]) assert.equal(L.minBits(n), null);
  // roll numbers for 100 students: 100 different codes, 0 to 99
  assert.equal(L.minBits(99), 7);
  assert.ok(2 ** 6 < 100 && 2 ** 7 >= 100);
});

test('bits and fromBits are inverse for every byte', () => {
  for (let n = 0; n < 256; n++) {
    const b = L.bits(n, 8);
    assert.equal(b.length, 8);
    assert.equal(L.fromBits(b), n);
    assert.equal(L.lit(b).reduce((s, v) => s + v, 0), n);
  }
  assert.deepEqual(L.bits(5, 8), [0, 0, 0, 0, 0, 1, 0, 1]);
  assert.deepEqual(L.bits(0), [0]);
  assert.equal(L.bits(256, 8), null);
  assert.equal(L.bits(-1, 8), null);
  for (const bad of [[], [0, 2], [1, NaN], '101']) assert.equal(L.fromBits(bad), null);
  assert.deepEqual(L.lit([0, 0]), []);
});

test('toBase and repeated division agree for every lab state', () => {
  for (let n = 0; n < 256; n++) for (const base of [2, 8, 16]) {
    const rows = L.divisions(n, base), text = L.toBase(n, base);
    assert.equal(rows.map(r => L.toBase(r.r, base)).reverse().join(''), text);
    assert.equal(parseInt(text, base), n);
    assert.equal(rows.at(-1).q, 0);
    for (const r of rows) assert.ok(r.q * base + r.r === r.n && r.r >= 0 && r.r < base);
    assert.ok(rows.length <= 8, 'the ladder drawing has room for 8 rows');
  }
  assert.deepEqual(L.divisions(0, 2), [{ n: 0, q: 0, r: 0 }]);
  for (const [n, b] of [[-1, 2], [1.5, 2], [5, 1], [5, 0], [5, 17], [NaN, 2]]) { assert.equal(L.toBase(n, b), null); assert.equal(L.divisions(n, b), null); }
});

test('conversion worked examples', () => {
  assert.equal(L.fromBits([1, 0, 1, 1, 0, 1]), 45);
  assert.deepEqual(L.lit([1, 0, 1, 1, 0, 1]), [32, 8, 4, 1]);
  const steps = L.divisions(45, 2);
  assert.equal(steps.length, 6);
  printed(...steps.map(s => `${s.n} ÷ 2 = ${s.q}, ভাগশেষ ${s.r}`), 'নিচ থেকে ওপরে: \\(101101_2\\)');
  assert.equal(L.fromBits([1, 0, 1, 1, 0, 1, 1, 1]), 183);
  assert.equal(L.toBase(183, 16), 'B7');
  assert.equal(L.toBase(183, 8), '267');
  printed('\\mathrm{B7}_{16}', '267_8', '11\\times16+7=183', '2\\times64+6\\times8+7=183');
  assert.equal(11 * 16 + 7, 183);
  assert.equal(2 * 64 + 6 * 8 + 7, 183);
});

test('numbers in the "inside a phone" table', () => {
  assert.equal('A'.charCodeAt(0), 65);
  assert.equal(L.bits(65, 8).join(''), '01000001');
  assert.equal('অ'.codePointAt(0), 2437);
  assert.equal(Buffer.from('অ').toString('hex').toUpperCase().replace(/(..)(?=.)/g, '$1 '), 'E0 A6 85');
  printed('01000001', '2437', 'E0 A6 85');
});

test('every gate matches its definition', () => {
  const rows = [[0, 0], [0, 1], [1, 0], [1, 1]], out = t => rows.map(([a, b]) => L.gate(t, a, b)).join('');
  assert.deepEqual(Object.fromEntries(TWO.map(t => [t, out(t)])), { AND: '0001', OR: '0111', NAND: '1110', NOR: '1000', XOR: '0110', XNOR: '1001' });
  assert.deepEqual([L.gate('NOT', 0), L.gate('NOT', 1), L.gate('WIRE', 0), L.gate('WIRE', 1)], [1, 0, 0, 1]);
  assert.equal(L.gate('AND', 1), null);
  assert.equal(L.gate('AND', 1, 2), null);
  assert.equal(L.gate('NOT', undefined), null);
  assert.equal(L.gate('MAYBE', 1, 1), null);
  assert.equal(L.arity('MAYBE'), null);
});

test('sum-of-products forms of XOR and XNOR, and De Morgan', () => {
  const n = v => 1 - v;
  for (const a of [0, 1]) for (const b of [0, 1]) {
    assert.equal(L.gate('XOR', a, b), (a & n(b)) | (n(a) & b));
    assert.equal(L.gate('XNOR', a, b), (a & b) | (n(a) & n(b)));
    assert.equal(L.gate('NOR', a, b), n(a) & n(b));
    assert.equal(L.gate('NAND', a, b), n(a) | n(b));
  }
});

test('the printed De Morgan table is right', () => {
  const table = PAGE.match(/<table class="t c" id="dmTable">([\s\S]*?)<\/table>/)[1];
  const rows = [...table.matchAll(/<tr>((?:<td>[01]<\/td>)+)<\/tr>/g)].map(m => m[1].match(/[01]/g).map(Number));
  assert.equal(rows.length, 4);
  rows.forEach(([a, b, ...rest], i) => {
    assert.deepEqual([a, b], L.bits(i, 2));
    assert.deepEqual(rest, [a & b, 1 - (a & b), 1 - a, 1 - b, (1 - a) | (1 - b)]);
  });
});

test('single-gate circuits, and missing inputs', () => {
  for (const t of TWO) assert.deepEqual(outs(L.single(t)), [0, 1, 2, 3].map(n => String(L.gate(t, n >> 1, n & 1))));
  assert.deepEqual(outs(L.single('NOT')), ['1', '0']);
  assert.equal(L.evaluate(L.single('AND'), { A: 1 }), null);
  assert.equal(L.evaluate(L.single('AND'), { A: 1, B: 2 }), null);
});

test('every circuit of the builder lab', () => {
  let count = 0;
  for (const first of TWO) for (const second of ['WIRE', 'NOT', ...TWO]) for (const last of TWO) {
    const net = L.build(first, second, last), rows = L.truthTable(net);
    count++;
    assert.equal(rows.length, 8);
    for (const { in: [a, b, c], out } of rows) {
      const low = L.arity(second) === 1 ? L.gate(second, c) : L.gate(second, b, c);
      assert.deepEqual(out, [L.gate(last, L.gate(first, a, b), low)]);
    }
    assert.doesNotMatch(L.expression(net, 'y'), /undefined|null|g1|g2/);
    assert.equal(evalHtml(L.expression(net, 'y')), rows.map(r => r.out[0]).join(''), `${first} ${second} ${last}`);
  }
  assert.equal(count, 288);
});

// Reads an expression back as a formula and returns its 8 outputs, so the shown text is checked against the circuit.
function evalHtml(html) {
  const js = html.replaceAll('<i class="bar">', '(1^(').replaceAll('</i>', '))').replaceAll('·', '&').replaceAll('+', '|').replaceAll('⊕', '^');
  assert.match(js, /^[ABC1()&|^ ]+$/);
  const f = new Function('A', 'B', 'C', `return ${js};`);
  return Array.from({ length: 8 }, (_, n) => f(n >> 2, n >> 1 & 1, n & 1)).join('');
}

test('expressions read naturally', () => {
  assert.equal(L.expression(L.build('OR', 'WIRE', 'AND'), 'y'), '(A + B) · C');
  assert.equal(L.expression(L.build('AND', 'NOT', 'OR'), 'y'), '(A · B) + <i class="bar">C</i>');
  assert.equal(L.expression(L.single('NAND'), 'y'), '<i class="bar">A · B</i>');
  assert.equal(L.expression(L.single('XOR'), 'A'), 'A');
});

test('car alarm example and the parity challenge', () => {
  const alarm = L.build('OR', 'WIRE', 'AND');
  assert.equal(L.evaluate(alarm, { A: 1, B: 0, C: 1 }).y, 1);
  assert.equal(L.evaluate(alarm, { A: 1, B: 0, C: 0 }).y, 0);
  for (const r of L.truthTable(L.build('XOR', 'WIRE', 'XOR'))) assert.equal(r.out[0], r.in.reduce((s, b) => s + b, 0) % 2);
});

test('gates made only of NAND', () => {
  const sizes = {};
  for (const [name, net] of Object.entries(plain(L.FROM_NAND))) {
    assert.ok(net.gates.every(k => k.type === 'NAND'));
    assert.deepEqual(outs(net), outs(L.single(name)), name);
    sizes[name] = net.gates.length;
  }
  assert.deepEqual(sizes, { NOT: 1, AND: 2, OR: 3, XOR: 4 });
});

test('half and full adders count their inputs', () => {
  for (const net of [L.HALF_ADDER, L.FULL_ADDER]) for (const r of L.truthTable(net)) {
    assert.equal(r.out[0] + 2 * r.out[1], r.in.reduce((s, b) => s + b, 0));
  }
  assert.deepEqual(L.truthTable(L.HALF_ADDER)[3].out, [0, 1]);
  assert.deepEqual(L.fullAdder(1, 1, 1), { sum: 1, carry: 1 });
  assert.equal(L.fullAdder(1, 1, 2), null);
});

test('4-bit adder: all 256 sums, overflow and bad input', () => {
  for (let a = 0; a < 16; a++) for (let b = 0; b < 16; b++) {
    const r = L.add(a, b, 4);
    assert.equal(r.total, a + b);
    assert.equal(r.kept, (a + b) % 16);
    assert.equal(r.overflow, a + b > 15);
    assert.equal(r.columns.length, 4);
    r.columns.forEach((c, i) => {
      assert.equal(c.sum + 2 * c.carry, c.a + c.b + c.cin);
      assert.equal(c.cin, i ? r.columns[i - 1].carry : 0);
    });
  }
  assert.equal(L.add(16, 0, 4), null);
  assert.equal(L.add(-1, 0, 4), null);
});

test('addition worked example, 1011 + 0110', () => {
  const r = L.add(11, 6, 4);
  assert.equal(L.toBase(r.total, 2), '10001');
  assert.deepEqual(r.columns.map(c => [c.sum, c.carry]), [[1, 0], [0, 1], [0, 1], [0, 1]]);
  assert.equal(L.toBase(L.add(15, 1, 4).total, 2), '10000');
  printed('\\(10001_2\\)', '1111_2+0001_2=10000_2');
});

test('MCQ answers that are numbers', () => {
  assert.equal(L.fromBits([1, 1, 0, 1]), 13);
  assert.equal(L.toBase(25, 2), '11001');
  assert.equal(L.toBase(0b11111010, 16), 'FA');
  assert.equal(L.toBase(L.add(7, 1, 4).total, 2), '1000');
  assert.equal(L.gate('XOR', 1, 1), 0);
  assert.equal(L.gate('NOR', 0, 0), 1);
  assert.equal(L.gate('NAND', 1, 1), 0);
  assert.equal(L.add(15, 1, 4).kept, 0);
});
