// Binary numbers, logic gates and adders for the Binary numbers and logic gates page, checked by tests/logic.test.mjs.
// Pure functions. A bit is the number 0 or 1; bit lists run from the highest place to the lowest.
// Functions return null for input that has no answer (a negative number, a digit that isn't 0 or 1, an unknown gate).
// Works in the browser (window.Logic) and in Node.
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.Logic = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  const isWhole = n => Number.isSafeInteger(n) && n >= 0;
  const isBit = v => v === 0 || v === 1;

  /* ---------- number systems ---------- */
  // Fewest binary digits that can write n: minBits(0) = 1, minBits(255) = 8.
  const minBits = n => (isWhole(n) ? n.toString(2).length : null);
  // Binary digits of n padded to width: bits(5, 8) = [0,0,0,0,0,1,0,1]. null if n needs more than width digits.
  function bits(n, width = minBits(n)) {
    if (!isWhole(n) || !isWhole(width) || minBits(n) > width) return null;
    return Array.from(n.toString(2).padStart(width, '0'), Number);
  }
  const fromBits = list => (Array.isArray(list) && list.length && list.every(isBit) ? list.reduce((s, b) => s * 2 + b, 0) : null);
  // The place value of each lit bit, highest first: lit([1,0,1]) = [4, 1].
  const lit = list => list.map((b, i) => b * 2 ** (list.length - 1 - i)).filter(v => v > 0);
  // Digits of n in base 2 to 16, as text with A–F: toBase(183, 16) = 'B7'.
  const toBase = (n, base) => (isWhole(n) && Number.isInteger(base) && base >= 2 && base <= 16 ? n.toString(base).toUpperCase() : null);
  // Repeated division by the base: [{ n, q, r }, ...], last row has q = 0. Remainders read from the bottom up give the digits.
  function divisions(n, base) {
    if (toBase(n, base) === null) return null;
    const rows = [];
    do { const q = Math.floor(n / base); rows.push({ n, q, r: n % base }); n = q; } while (n > 0);
    return rows;
  }

  /* ---------- gates ---------- */
  const GATES = {
    AND: (a, b) => a & b,
    OR: (a, b) => a | b,
    XOR: (a, b) => a ^ b,
    NAND: (a, b) => 1 - (a & b),
    NOR: (a, b) => 1 - (a | b),
    XNOR: (a, b) => 1 - (a ^ b),
    NOT: a => 1 - a,
    WIRE: a => a // no gate: the signal passes unchanged
  };
  const arity = type => (GATES[type] ? GATES[type].length : null);
  function gate(type, a, b) {
    if (!GATES[type] || !isBit(a) || (arity(type) === 2 && !isBit(b))) return null;
    return GATES[type](a, b);
  }

  /* ---------- circuits ---------- */
  // A circuit is { inputs: ['A', ...], gates: [{ id, type, from: [input or gate id, ...] }, ...], outputs: { name: id } }.
  // Gates are listed after everything they read from.
  const g = (id, type, ...from) => ({ id, type, from });
  // Every signal in the circuit, by name: { A, B, g1, ... }. null if an input is missing.
  function evaluate(net, inputs) {
    const v = {};
    for (const name of net.inputs) { if (!isBit(inputs[name])) return null; v[name] = inputs[name]; }
    for (const x of net.gates) v[x.id] = gate(x.type, v[x.from[0]], v[x.from[1]]);
    return v;
  }
  // Truth table, counting up in binary: [{ in: [0, 1], out: [1] }, ...].
  const truthTable = net => Array.from({ length: 2 ** net.inputs.length }, (_, n) => {
    const row = bits(n, net.inputs.length);
    const v = evaluate(net, Object.fromEntries(net.inputs.map((name, i) => [name, row[i]])));
    return { in: row, out: Object.values(net.outputs).map(id => v[id]) };
  });
  // Boolean expression of one signal as HTML; <i class="bar"> is the overline for NOT.
  const SIGN = { AND: '·', NAND: '·', OR: '+', NOR: '+', XOR: '⊕', XNOR: '⊕' };
  function expression(net, id) {
    const x = net.gates.find(k => k.id === id);
    if (!x) return id;
    const [a, b] = x.from;
    const bar = s => '<i class="bar">' + s + '</i>';
    if (x.type === 'WIRE') return expression(net, a);
    if (x.type === 'NOT') return bar(expression(net, a));
    // a part needs brackets when it is itself an uncovered two-input gate
    const part = k => { const s = expression(net, k), t = source(net, k); return t && !/^(NAND|NOR|XNOR|NOT)$/.test(t) ? '(' + s + ')' : s; };
    const s = part(a) + ' ' + SIGN[x.type] + ' ' + part(b);
    return /^(NAND|NOR|XNOR)$/.test(x.type) ? bar(s) : s;
  }
  // The gate that really makes a signal, looking through plain wires; null for an input.
  function source(net, id) {
    const x = net.gates.find(k => k.id === id);
    return !x ? null : x.type === 'WIRE' ? source(net, x.from[0]) : x.type;
  }

  const single = type => ({ inputs: arity(type) === 1 ? ['A'] : ['A', 'B'], gates: [arity(type) === 1 ? g('y', type, 'A') : g('y', type, 'A', 'B')], outputs: { Y: 'y' } });
  // The builder lab: first joins A and B, second reads C alone or B and C, last joins the two results.
  const build = (first, second, last) => ({
    inputs: ['A', 'B', 'C'],
    gates: [g('g1', first, 'A', 'B'), arity(second) === 1 ? g('g2', second, 'C') : g('g2', second, 'B', 'C'), g('y', last, 'g1', 'g2')],
    outputs: { Y: 'y' }
  });
  // Other gates made of NAND only.
  const FROM_NAND = {
    NOT: { inputs: ['A'], gates: [g('y', 'NAND', 'A', 'A')], outputs: { Y: 'y' } },
    AND: { inputs: ['A', 'B'], gates: [g('n1', 'NAND', 'A', 'B'), g('y', 'NAND', 'n1', 'n1')], outputs: { Y: 'y' } },
    OR: { inputs: ['A', 'B'], gates: [g('n1', 'NAND', 'A', 'A'), g('n2', 'NAND', 'B', 'B'), g('y', 'NAND', 'n1', 'n2')], outputs: { Y: 'y' } },
    XOR: { inputs: ['A', 'B'], gates: [g('n1', 'NAND', 'A', 'B'), g('n2', 'NAND', 'A', 'n1'), g('n3', 'NAND', 'n1', 'B'), g('y', 'NAND', 'n2', 'n3')], outputs: { Y: 'y' } }
  };
  const HALF_ADDER = { inputs: ['A', 'B'], gates: [g('s', 'XOR', 'A', 'B'), g('c', 'AND', 'A', 'B')], outputs: { S: 's', C: 'c' } };
  const FULL_ADDER = {
    inputs: ['A', 'B', 'Cin'],
    gates: [g('x1', 'XOR', 'A', 'B'), g('s', 'XOR', 'x1', 'Cin'), g('a2', 'AND', 'x1', 'Cin'), g('a1', 'AND', 'A', 'B'), g('c', 'OR', 'a2', 'a1')],
    outputs: { S: 's', Cout: 'c' }
  };

  /* ---------- adding ---------- */
  function fullAdder(a, b, cin) {
    const v = evaluate(FULL_ADDER, { A: a, B: b, Cin: cin });
    return v && { sum: v.s, carry: v.c };
  }
  // Adds a and b with a row of `width` full adders. columns run from the lowest place: [{ a, b, cin, sum, carry }, ...].
  // total includes the last carry; kept is what fits in `width` bits; overflow says whether they differ.
  function add(a, b, width) {
    const A = bits(a, width), B = bits(b, width);
    if (!A || !B) return null;
    const columns = [];
    let cin = 0;
    for (let i = width - 1; i >= 0; i--) {
      const r = fullAdder(A[i], B[i], cin);
      columns.push({ a: A[i], b: B[i], cin, sum: r.sum, carry: r.carry });
      cin = r.carry;
    }
    const kept = fromBits(columns.map(c => c.sum).reverse());
    return { columns, kept, total: kept + cin * 2 ** width, overflow: cin === 1 };
  }

  return { minBits, bits, fromBits, lit, toBase, divisions, arity, gate, evaluate, truthTable, expression, single, build, FROM_NAND, HALF_ADDER, FULL_ADDER, fullAdder, add };
});
