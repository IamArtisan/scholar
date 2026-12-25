// Pure functions for HSC ICT Chapter 3 (Digital Devices): Boolean algebra, NCTB Table 3.6 theorems,
// De Morgan's theorems, logic gates, expression-to-circuit equivalence (8 presets), step-by-step
// simplification, NAND-only and NOR-only universal gate implementations, half/full/4-bit parallel
// adders, 4-to-2 and 8-to-3 encoders, 2-to-4 and 3-to-8 decoders, SR NOR-latch & JK/D/T flip-flops,
// registers and binary counters with modulus 2^n.
// Reuses window.Logic (public/assets/js/lib/logic.js) when loaded alongside it in the browser.
// Invalid inputs always return null. Works in the browser (window.IctDigital) and in Node.
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    let logic = null;
    try { logic = require('./logic.js'); } catch (e) {}
    module.exports = factory(logic);
  } else {
    root.IctDigital = factory(root.Logic || null);
  }
})(typeof self !== 'undefined' ? self : this, function (Logic) {
  'use strict';

  const isBit = v => v === 0 || v === 1;
  const isInt = n => Number.isSafeInteger(n);

  /* ---------- reuse Logic primitives with exact fallbacks ---------- */
  const FALLBACK_GATES = {
    AND: (a, b) => a & b,
    OR: (a, b) => a | b,
    XOR: (a, b) => a ^ b,
    NAND: (a, b) => 1 - (a & b),
    NOR: (a, b) => 1 - (a | b),
    XNOR: (a, b) => 1 - (a ^ b),
    NOT: a => 1 - a,
    WIRE: a => a
  };
  const arity = type => (Logic && Logic.arity ? Logic.arity(type) : (FALLBACK_GATES[type] ? FALLBACK_GATES[type].length : null));
  function gate(type, a, b) {
    if (Logic && Logic.gate) return Logic.gate(type, a, b);
    if (!FALLBACK_GATES[type] || !isBit(a) || (arity(type) === 2 && !isBit(b))) return null;
    return FALLBACK_GATES[type](a, b);
  }
  function bitsOf(n, width) {
    if (Logic && Logic.bits) return Logic.bits(n, width);
    if (!isInt(n) || n < 0 || !isInt(width) || width < 1 || n.toString(2).length > width) return null;
    return Array.from(n.toString(2).padStart(width, '0'), Number);
  }
  function toBaseStr(n, base) {
    if (Logic && Logic.toBase) return Logic.toBase(n, base);
    return isInt(n) && n >= 0 && isInt(base) && base >= 2 && base <= 16 ? n.toString(base).toUpperCase() : null;
  }
  const g = (id, type, ...from) => ({ id, type, from });

  function evaluate(net, inputs) {
    if (!net || !Array.isArray(net.inputs) || !Array.isArray(net.gates) || !inputs || typeof inputs !== 'object') return null;
    if (Logic && Logic.evaluate) return Logic.evaluate(net, inputs);
    const v = {};
    for (const name of net.inputs) {
      if (!isBit(inputs[name])) return null;
      v[name] = inputs[name];
    }
    for (const x of net.gates) {
      const out = gate(x.type, v[x.from[0]], v[x.from[1]]);
      if (out === null) return null;
      v[x.id] = out;
    }
    return v;
  }

  function truthTable(net) {
    if (!net || !Array.isArray(net.inputs) || !net.outputs) return null;
    if (Logic && Logic.truthTable) return Logic.truthTable(net);
    const nIn = net.inputs.length;
    return Array.from({ length: 2 ** nIn }, (_, n) => {
      const row = bitsOf(n, nIn);
      const map = Object.fromEntries(net.inputs.map((name, i) => [name, row[i]]));
      const v = evaluate(net, map);
      return { in: row, out: Object.values(net.outputs).map(id => v[id]) };
    });
  }

  function expression(net, id) {
    if (!net || !Array.isArray(net.gates)) return null;
    if (Logic && Logic.expression) return Logic.expression(net, id);
    const SIGN = { AND: '·', NAND: '·', OR: '+', NOR: '+', XOR: '⊕', XNOR: '⊕' };
    const srcType = k => {
      const x = net.gates.find(q => q.id === k);
      return !x ? null : x.type === 'WIRE' ? srcType(x.from[0]) : x.type;
    };
    const walk = k => {
      const x = net.gates.find(q => q.id === k);
      if (!x) return k;
      const [a, b] = x.from;
      const bar = s => '<i class="bar">' + s + '</i>';
      if (x.type === 'WIRE') return walk(a);
      if (x.type === 'NOT') return bar(walk(a));
      const part = u => {
        const s = walk(u), t = srcType(u);
        return t && !/^(NAND|NOR|XNOR|NOT)$/.test(t) ? '(' + s + ')' : s;
      };
      const s = part(a) + ' ' + SIGN[x.type] + ' ' + part(b);
      return /^(NAND|NOR|XNOR)$/.test(x.type) ? bar(s) : s;
    };
    return walk(id);
  }

  const single = type => {
    const ar = arity(type);
    if (!ar) return null;
    return {
      inputs: ar === 1 ? ['A'] : ['A', 'B'],
      gates: [ar === 1 ? g('y', type, 'A') : g('y', type, 'A', 'B')],
      outputs: { Y: 'y' }
    };
  };

  /* ---------- 1. Hook: two-storey stair light (XOR) ---------- */
  function stairLight(a, b) {
    if (!isBit(a) || !isBit(b)) return null;
    const lamp = gate('XOR', a, b);
    const table = [0, 1, 2, 3].map(n => {
      const x = n >> 1, y = n & 1;
      return { a: x, b: y, y: gate('XOR', x, y) };
    });
    return { a, b, lamp, same: a === b, table };
  }

  /* ---------- 2. Gates & De Morgan tables ---------- */
  function allGatesTable() {
    return [0, 1, 2, 3].map(n => {
      const a = n >> 1, b = n & 1;
      return {
        a, b,
        AND: gate('AND', a, b),
        OR: gate('OR', a, b),
        NAND: gate('NAND', a, b),
        NOR: gate('NOR', a, b),
        XOR: gate('XOR', a, b),
        XNOR: gate('XNOR', a, b)
      };
    });
  }

  function deMorgan2() {
    return [0, 1, 2, 3].map(n => {
      const a = n >> 1, b = n & 1;
      const nA = 1 - a, nB = 1 - b;
      return {
        a, b,
        notA: nA,
        notB: nB,
        orAB: a | b,
        norAB: 1 - (a | b),
        andNot: nA & nB,
        andAB: a & b,
        nandAB: 1 - (a & b),
        orNot: nA | nB
      };
    });
  }

  function deMorgan3() {
    return Array.from({ length: 8 }, (_, n) => {
      const [a, b, c] = bitsOf(n, 3);
      const nA = 1 - a, nB = 1 - b, nC = 1 - c;
      return {
        a, b, c,
        norABC: 1 - (a | b | c),
        andNot: nA & nB & nC,
        nandABC: 1 - (a & b & c),
        orNot: nA | nB | nC
      };
    });
  }

  /* ---------- 3. Universal gates: NAND-only and NOR-only ---------- */
  const FROM_NAND = {
    NOT: { inputs: ['A'], gates: [g('y', 'NAND', 'A', 'A')], outputs: { Y: 'y' } },
    AND: { inputs: ['A', 'B'], gates: [g('n1', 'NAND', 'A', 'B'), g('y', 'NAND', 'n1', 'n1')], outputs: { Y: 'y' } },
    OR: { inputs: ['A', 'B'], gates: [g('n1', 'NAND', 'A', 'A'), g('n2', 'NAND', 'B', 'B'), g('y', 'NAND', 'n1', 'n2')], outputs: { Y: 'y' } },
    XOR: { inputs: ['A', 'B'], gates: [g('n1', 'NAND', 'A', 'B'), g('n2', 'NAND', 'A', 'n1'), g('n3', 'NAND', 'n1', 'B'), g('y', 'NAND', 'n2', 'n3')], outputs: { Y: 'y' } },
    XNOR: { inputs: ['A', 'B'], gates: [g('n1', 'NAND', 'A', 'B'), g('n2', 'NAND', 'A', 'n1'), g('n3', 'NAND', 'n1', 'B'), g('n4', 'NAND', 'n2', 'n3'), g('y', 'NAND', 'n4', 'n4')], outputs: { Y: 'y' } }
  };

  const FROM_NOR = {
    NOT: { inputs: ['A'], gates: [g('y', 'NOR', 'A', 'A')], outputs: { Y: 'y' } },
    OR: { inputs: ['A', 'B'], gates: [g('n1', 'NOR', 'A', 'B'), g('y', 'NOR', 'n1', 'n1')], outputs: { Y: 'y' } },
    AND: { inputs: ['A', 'B'], gates: [g('n1', 'NOR', 'A', 'A'), g('n2', 'NOR', 'B', 'B'), g('y', 'NOR', 'n1', 'n2')], outputs: { Y: 'y' } },
    XNOR: { inputs: ['A', 'B'], gates: [g('n1', 'NOR', 'A', 'B'), g('n2', 'NOR', 'A', 'n1'), g('n3', 'NOR', 'n1', 'B'), g('y', 'NOR', 'n2', 'n3')], outputs: { Y: 'y' } },
    XOR: { inputs: ['A', 'B'], gates: [g('n1', 'NOR', 'A', 'B'), g('n2', 'NOR', 'A', 'n1'), g('n3', 'NOR', 'n1', 'B'), g('n4', 'NOR', 'n2', 'n3'), g('y', 'NOR', 'n4', 'n4')], outputs: { Y: 'y' } }
  };

  function universalCircuit(family, target) {
    const map = family === 'NAND' ? FROM_NAND : family === 'NOR' ? FROM_NOR : null;
    if (!map || !map[target]) return null;
    const net = map[target];
    return {
      family,
      target,
      net,
      gateCount: net.gates.length,
      table: truthTable(net)
    };
  }

  /* ---------- 4. Lab 2: Expression to Circuit (8 presets of A, B, C) ---------- */
  const EXPR_PRESETS = [
    {
      id: 'dist1',
      name: 'বিভাজন (১ম)',
      lawHtml: 'বিভাজন উপপাদ্য: A·B + A·C = A·(B + C)',
      origHtml: 'A·B + A·C',
      simpHtml: 'A·(B + C)',
      why: 'উভয় পদে A সাধারণ (কমন) আছে; বিভাজন উপপাদ্যে A কমন নিলে ৩টি গেট কমে ২টি হয়।',
      origNet: {
        inputs: ['A', 'B', 'C'],
        gates: [g('g1', 'AND', 'A', 'B'), g('g2', 'AND', 'A', 'C'), g('y', 'OR', 'g1', 'g2')],
        outputs: { Y: 'y' }
      },
      origLayout: {
        at: { A: [36, 48], B: [36, 125], C: [36, 202], g1: [148, 72], g2: [148, 178], y: [272, 125] },
        turn: { g1: [96, 114], g2: [96, 114], y: [242, 242] },
        lamps: { Y: [406, 125] }
      },
      simpNet: {
        inputs: ['A', 'B', 'C'],
        gates: [g('g1', 'OR', 'B', 'C'), g('y', 'AND', 'A', 'g1')],
        outputs: { Y: 'y' }
      },
      simpLayout: {
        at: { A: [36, 48], B: [36, 125], C: [36, 202], g1: [148, 164], y: [272, 108] },
        turn: { g1: [106, 106], y: [236, 236] },
        lamps: { Y: [406, 108] }
      }
    },
    {
      id: 'adj',
      name: 'পূরক অপসারণ',
      lawHtml: 'বিভাজন ও পূরক নিয়ম: A·B·C + A·B·<i class="bar">C</i> = A·B',
      origHtml: 'A·B·C + A·B·<i class="bar">C</i>',
      simpHtml: 'A·B',
      why: 'A·B কমন নিলে পাই A·B·(C + C̄) = A·B·1 = A·B; ফলে C-এর ওপর আউটপুট আর নির্ভর করে না!',
      origNet: {
        inputs: ['A', 'B', 'C'],
        gates: [g('g0', 'AND', 'A', 'B'), g('nC', 'NOT', 'C'), g('g1', 'AND', 'g0', 'C'), g('g2', 'AND', 'g0', 'nC'), g('y', 'OR', 'g1', 'g2')],
        outputs: { Y: 'y' }
      },
      origLayout: {
        at: { A: [30, 44], B: [30, 120], C: [30, 200], g0: [98, 70], nC: [98, 200], g1: [204, 86], g2: [204, 178], y: [304, 132] },
        turn: { g0: [72, 72], nC: [76], g1: [178, 188], g2: [178, 188], y: [284, 284] },
        lamps: { Y: [414, 132] }
      },
      simpNet: {
        inputs: ['A', 'B', 'C'],
        gates: [g('y', 'AND', 'A', 'B')],
        outputs: { Y: 'y' }
      },
      simpLayout: {
        at: { A: [36, 48], B: [36, 125], C: [36, 202], y: [200, 86] },
        turn: { y: [142, 142] },
        lamps: { Y: [406, 86] }
      }
    },
    {
      id: 'dist2',
      name: 'বিভাজন (২য়)',
      lawHtml: '২য় বিভাজন উপপাদ্য: (A + B)·(A + C) = A + B·C',
      origHtml: '(A + B)·(A + C)',
      simpHtml: 'A + B·C',
      why: 'গুণ করে অপরিবর্তনীয় ও কর্তৃত্ব উপপাদ্য লাগালে পাই A·(1 + C + B) + B·C = A + B·C।',
      origNet: {
        inputs: ['A', 'B', 'C'],
        gates: [g('g1', 'OR', 'A', 'B'), g('g2', 'OR', 'A', 'C'), g('y', 'AND', 'g1', 'g2')],
        outputs: { Y: 'y' }
      },
      origLayout: {
        at: { A: [36, 48], B: [36, 125], C: [36, 202], g1: [148, 72], g2: [148, 178], y: [272, 125] },
        turn: { g1: [96, 114], g2: [96, 114], y: [242, 242] },
        lamps: { Y: [406, 125] }
      },
      simpNet: {
        inputs: ['A', 'B', 'C'],
        gates: [g('g1', 'AND', 'B', 'C'), g('y', 'OR', 'A', 'g1')],
        outputs: { Y: 'y' }
      },
      simpLayout: {
        at: { A: [36, 48], B: [36, 125], C: [36, 202], g1: [148, 164], y: [272, 108] },
        turn: { g1: [106, 106], y: [236, 236] },
        lamps: { Y: [406, 108] }
      }
    },
    {
      id: 'absorb',
      name: 'সহায়ক উপপাদ্য',
      lawHtml: 'সহায়ক উপপাদ্য: A + A·B + A·C = A',
      origHtml: 'A + A·B + A·C',
      simpHtml: 'A',
      why: 'A·(1 + B + C) = A·1 = A; তাই B আর C যাই হোক, আউটপুট সরাসরি A-এর সমান!',
      origNet: {
        inputs: ['A', 'B', 'C'],
        gates: [g('g1', 'AND', 'A', 'B'), g('g2', 'AND', 'A', 'C'), g('g3', 'OR', 'A', 'g1'), g('y', 'OR', 'g3', 'g2')],
        outputs: { Y: 'y' }
      },
      origLayout: {
        at: { A: [30, 44], B: [30, 124], C: [30, 202], g1: [110, 110], g2: [110, 192], g3: [212, 76], y: [306, 134] },
        turn: { g1: [76, 90], g2: [76, 90], g3: [190, 190], y: [286, 286] },
        lamps: { Y: [414, 134] }
      },
      simpNet: {
        inputs: ['A', 'B', 'C'],
        gates: [g('y', 'WIRE', 'A')],
        outputs: { Y: 'y' }
      },
      simpLayout: {
        at: { A: [36, 48], B: [36, 125], C: [36, 202], y: [200, 48] },
        turn: { y: [140] },
        lamps: { Y: [406, 48] }
      }
    },
    {
      id: 'factor',
      name: 'কমন ও পূরক',
      lawHtml: 'বিভাজন ও পূরক: <i class="bar">A</i>·B·C + A·B·C = B·C',
      origHtml: '<i class="bar">A</i>·B·C + A·B·C',
      simpHtml: 'B·C',
      why: '(Ā + A)·B·C = 1·B·C = B·C; পাঁচটি গেটের কাজ একটিমাত্র AND গেটেই হয়ে যায়।',
      origNet: {
        inputs: ['A', 'B', 'C'],
        gates: [g('nA', 'NOT', 'A'), g('g0', 'AND', 'B', 'C'), g('g1', 'AND', 'nA', 'g0'), g('g2', 'AND', 'A', 'g0'), g('y', 'OR', 'g1', 'g2')],
        outputs: { Y: 'y' }
      },
      origLayout: {
        at: { A: [30, 46], B: [30, 126], C: [30, 202], nA: [98, 46], g0: [98, 168], g1: [204, 76], g2: [204, 168], y: [304, 122] },
        turn: { nA: [72], g0: [72, 72], g1: [176, 186], g2: [72, 186], y: [284, 284] },
        lamps: { Y: [414, 122] }
      },
      simpNet: {
        inputs: ['A', 'B', 'C'],
        gates: [g('y', 'AND', 'B', 'C')],
        outputs: { Y: 'y' }
      },
      simpLayout: {
        at: { A: [36, 48], B: [36, 125], C: [36, 202], y: [200, 164] },
        turn: { y: [142, 142] },
        lamps: { Y: [406, 164] }
      }
    },
    {
      id: 'elim',
      name: 'চলক বাদ দেওয়া',
      lawHtml: 'পূরক নিয়ম: A·B + B·C + <i class="bar">B</i>·C = A·B + C',
      origHtml: 'A·B + B·C + <i class="bar">B</i>·C',
      simpHtml: 'A·B + C',
      why: 'শেষ দুটি পদ থেকে C কমন নিলে পাই (B + B̄)·C = 1·C = C; তাই পুরোটা হয় A·B + C।',
      origNet: {
        inputs: ['A', 'B', 'C'],
        gates: [g('nB', 'NOT', 'B'), g('g1', 'AND', 'A', 'B'), g('g2', 'AND', 'B', 'C'), g('g3', 'AND', 'nB', 'C'), g('g4', 'OR', 'g2', 'g3'), g('y', 'OR', 'g1', 'g4')],
        outputs: { Y: 'y' }
      },
      origLayout: {
        at: { A: [28, 42], B: [28, 122], C: [28, 204], nB: [88, 168], g1: [168, 52], g2: [168, 124], g3: [168, 196], g4: [252, 160], y: [324, 106] },
        turn: { nB: [66], g1: [146, 138], g2: [138, 148], g3: [152, 148], g4: [238, 238], y: [310, 310] },
        lamps: { Y: [418, 106] }
      },
      simpNet: {
        inputs: ['A', 'B', 'C'],
        gates: [g('g1', 'AND', 'A', 'B'), g('y', 'OR', 'g1', 'C')],
        outputs: { Y: 'y' }
      },
      simpLayout: {
        at: { A: [36, 48], B: [36, 125], C: [36, 202], g1: [148, 86], y: [272, 144] },
        turn: { g1: [106, 106], y: [236, 236] },
        lamps: { Y: [406, 144] }
      }
    },
    {
      id: 'demorgan3',
      name: '৩-চলক ডি মরগান',
      lawHtml: 'ডি মরগান উপপাদ্য: <i class="bar">A</i>·<i class="bar">B</i>·<i class="bar">C</i> = <i class="bar">A + B + C</i>',
      origHtml: '<i class="bar">A</i>·<i class="bar">B</i>·<i class="bar">C</i>',
      simpHtml: '<i class="bar">A + B + C</i>',
      why: 'তিনটি চলকের পূরকের গুণফল হলো তাদের যোগফলের পূরক (NOR); ৫টি গেটের বদলে লাগে মাত্র ২টি।',
      origNet: {
        inputs: ['A', 'B', 'C'],
        gates: [g('nA', 'NOT', 'A'), g('nB', 'NOT', 'B'), g('nC', 'NOT', 'C'), g('g1', 'AND', 'nA', 'nB'), g('y', 'AND', 'g1', 'nC')],
        outputs: { Y: 'y' }
      },
      origLayout: {
        at: { A: [30, 48], B: [30, 125], C: [30, 202], nA: [96, 48], nB: [96, 125], nC: [96, 202], g1: [200, 86], y: [302, 144] },
        turn: { nA: [72], nB: [72], nC: [72], g1: [176, 176], y: [280, 280] },
        lamps: { Y: [414, 144] }
      },
      simpNet: {
        inputs: ['A', 'B', 'C'],
        gates: [g('g1', 'OR', 'A', 'B'), g('y', 'NOR', 'g1', 'C')],
        outputs: { Y: 'y' }
      },
      simpLayout: {
        at: { A: [36, 48], B: [36, 125], C: [36, 202], g1: [148, 86], y: [268, 144] },
        turn: { g1: [106, 106], y: [236, 236] },
        lamps: { Y: [406, 144] }
      }
    },
    {
      id: 'consensus',
      name: 'ঐকমত্য (বাড়তি)',
      lawHtml: 'ঐকমত্য উপপাদ্য: A·B + <i class="bar">A</i>·C + B·C = A·B + <i class="bar">A</i>·C',
      origHtml: 'A·B + <i class="bar">A</i>·C + B·C',
      simpHtml: 'A·B + <i class="bar">A</i>·C',
      why: 'B = 1 এবং C = 1 হলে A হয় 1 (তখন A·B = 1), নয় 0 (তখন Ā·C = 1); তাই B·C পদটি বাড়তি!',
      origNet: {
        inputs: ['A', 'B', 'C'],
        gates: [g('nA', 'NOT', 'A'), g('g1', 'AND', 'A', 'B'), g('g2', 'AND', 'nA', 'C'), g('g3', 'AND', 'B', 'C'), g('g4', 'OR', 'g1', 'g2'), g('y', 'OR', 'g4', 'g3')],
        outputs: { Y: 'y' }
      },
      origLayout: {
        at: { A: [28, 42], B: [28, 122], C: [28, 204], nA: [86, 86], g1: [168, 52], g2: [168, 124], g3: [168, 196], g4: [252, 88], y: [324, 142] },
        turn: { nA: [64], g1: [138, 148], g2: [148, 138], g3: [138, 148], g4: [236, 236], y: [308, 308] },
        lamps: { Y: [418, 142] }
      },
      simpNet: {
        inputs: ['A', 'B', 'C'],
        gates: [g('nA', 'NOT', 'A'), g('g1', 'AND', 'A', 'B'), g('g2', 'AND', 'nA', 'C'), g('y', 'OR', 'g1', 'g2')],
        outputs: { Y: 'y' }
      },
      simpLayout: {
        at: { A: [30, 48], B: [30, 125], C: [30, 202], nA: [96, 118], g1: [198, 72], g2: [198, 178], y: [302, 125] },
        turn: { nA: [70], g1: [166, 176], g2: [176, 166], y: [280, 280] },
        lamps: { Y: [414, 125] }
      }
    }
  ];

  const countRealGates = net => net.gates.filter(x => x.type !== 'WIRE').length;

  function evalExprPreset(id, inputs) {
    const preset = EXPR_PRESETS.find(p => p.id === id);
    if (!preset || !inputs || !isBit(inputs.A) || !isBit(inputs.B) || !isBit(inputs.C)) return null;
    const origVals = evaluate(preset.origNet, inputs);
    const simpVals = evaluate(preset.simpNet, inputs);
    const origTable = truthTable(preset.origNet);
    const simpTable = truthTable(preset.simpNet);
    const tablesMatch = origTable.every((r, i) => r.out[0] === simpTable[i].out[0]);
    const origGateCount = countRealGates(preset.origNet);
    const simpGateCount = countRealGates(preset.simpNet);
    return {
      preset,
      inputs: { A: inputs.A, B: inputs.B, C: inputs.C },
      origVals,
      simpVals,
      origTable,
      simpTable,
      tablesMatch,
      origGateCount,
      simpGateCount,
      gatesSaved: origGateCount - simpGateCount
    };
  }

  /* ---------- 5. Lab 3: Step-by-step Boolean Simplification (NCTB Table 3.6 names) ---------- */
  const SIMP_LAWS = {
    demorgan: {
      name: 'ডি মরগান উপপাদ্য',
      ruleHtml: '<i class="bar">A + B</i> = <i class="bar">A</i>·<i class="bar">B</i> এবং <i class="bar">A·B</i> = <i class="bar">A</i> + <i class="bar">B</i>'
    },
    distributive: {
      name: 'বিভাজন উপপাদ্য',
      ruleHtml: 'A·B + A·C = A·(B + C) বা (A + B)·(A + C) = A + B·C'
    },
    complement: {
      name: 'পূরক নিয়ম',
      ruleHtml: 'A + <i class="bar">A</i> = 1 এবং A·<i class="bar">A</i> = 0'
    },
    identity: {
      name: 'পরিচিতি উপপাদ্য',
      ruleHtml: 'A·1 = A এবং A + 0 = A'
    },
    domination: {
      name: 'কর্তৃত্ব উপপাদ্য',
      ruleHtml: 'A + 1 = 1 এবং A·0 = 0'
    },
    idempotent: {
      name: 'অপরিবর্তনীয় উপপাদ্য',
      ruleHtml: 'A + A = A এবং A·A = A'
    },
    absorption: {
      name: 'সহায়ক উপপাদ্য',
      ruleHtml: 'A + A·B = A এবং A·(A + B) = A'
    },
    'double-neg': {
      name: 'দ্বৈত পরিপূরক',
      ruleHtml: '<i class="bar"><i class="bar">A</i></i> = A (দুবার উল্টালে মূল চলক ফেরে)'
    }
  };

  const SIMP_PROBLEMS = [
    {
      id: 'p1',
      titleHtml: 'A·B + A·<i class="bar">B</i>',
      startHtml: 'A·B + A·<i class="bar">B</i>',
      endHtml: 'A',
      evalStart: (a, b) => (a & b) | (a & (1 - b)),
      evalEnd: a => a,
      steps: [
        {
          beforeHtml: '<mark>A</mark>·B + <mark>A</mark>·<i class="bar">B</i>',
          afterHtml: 'A·(B + <i class="bar">B</i>)',
          law: 'distributive',
          choices: ['distributive', 'absorption', 'demorgan', 'idempotent'],
          hint: 'দুটি পদেই A গুণ আকারে আছে—কোন উপপাদ্য দিয়ে A কমন নেওয়া যায়?',
          whyHtml: 'বিভাজন উপপাদ্য (উল্টো দিকে) ব্যবহার করে উভয় পদ থেকে A কমন নিলাম।'
        },
        {
          beforeHtml: 'A·(<mark>B + <i class="bar">B</i></mark>)',
          afterHtml: 'A·1',
          law: 'complement',
          choices: ['complement', 'identity', 'domination', 'idempotent'],
          hint: 'একটি চলক আর তার পূরক OR করলে কী হয়?',
          whyHtml: 'পূরক নিয়ম অনুযায়ী B + <i class="bar">B</i> = 1।'
        },
        {
          beforeHtml: '<mark>A·1</mark>',
          afterHtml: 'A',
          law: 'identity',
          choices: ['identity', 'domination', 'absorption', 'complement'],
          hint: 'কোনো চলকের সাথে 1 AND করলে মান বদলায় না—এটি কোন উপপাদ্য?',
          whyHtml: 'পরিচিতি উপপাদ্য অনুযায়ী A·1 = A। সরলীকরণ শেষ!'
        }
      ]
    },
    {
      id: 'p2',
      titleHtml: 'A + A·B',
      startHtml: 'A + A·B',
      endHtml: 'A',
      evalStart: (a, b) => a | (a & b),
      evalEnd: a => a,
      steps: [
        {
          beforeHtml: '<mark>A</mark> + A·B',
          afterHtml: 'A·1 + A·B',
          law: 'identity',
          choices: ['identity', 'domination', 'idempotent', 'distributive'],
          hint: 'A-কে A·1 হিসেবে লিখতে কোন উপপাদ্য ব্যবহার করব?',
          whyHtml: 'পরিচিতি উপপাদ্য (A = A·1) ব্যবহার করে কমন নেওয়ার পথ তৈরি করলাম।'
        },
        {
          beforeHtml: '<mark>A</mark>·1 + <mark>A</mark>·B',
          afterHtml: 'A·(1 + B)',
          law: 'distributive',
          choices: ['distributive', 'complement', 'demorgan', 'absorption'],
          hint: 'উভয় পদ থেকে A কমন নাও।',
          whyHtml: 'বিভাজন উপপাদ্য দিয়ে A কমন নিলে বন্ধনীর ভেতরে থাকে (1 + B)।'
        },
        {
          beforeHtml: 'A·(<mark>1 + B</mark>)',
          afterHtml: 'A·1',
          law: 'domination',
          choices: ['domination', 'complement', 'identity', 'idempotent'],
          hint: '1-এর সাথে যেকোনো চলক OR করলে ফল সবসময় 1 হয়।',
          whyHtml: 'কর্তৃত্ব উপপাদ্য (Domination) অনুযায়ী 1 + B = 1।'
        },
        {
          beforeHtml: '<mark>A·1</mark>',
          afterHtml: 'A',
          law: 'identity',
          choices: ['identity', 'domination', 'complement', 'idempotent'],
          hint: 'A-এর সাথে 1 গুণ করলে কী থাকে?',
          whyHtml: 'পরিচিতি উপপাদ্য অনুযায়ী A·1 = A। এভাবেই সহায়ক উপপাদ্য প্রমাণিত হলো!'
        }
      ]
    },
    {
      id: 'p3',
      titleHtml: 'A·(A + B)',
      startHtml: 'A·(A + B)',
      endHtml: 'A',
      evalStart: (a, b) => a & (a | b),
      evalEnd: a => a,
      steps: [
        {
          beforeHtml: '<mark>A·(A + B)</mark>',
          afterHtml: 'A·A + A·B',
          law: 'distributive',
          choices: ['distributive', 'demorgan', 'complement', 'identity'],
          hint: 'বন্ধনীর বাইরের A দিয়ে ভেতরের দুটি পদকে গুণ করো।',
          whyHtml: 'বিভাজন উপপাদ্য অনুযায়ী A·(A + B) = A·A + A·B।'
        },
        {
          beforeHtml: '<mark>A·A</mark> + A·B',
          afterHtml: 'A + A·B',
          law: 'idempotent',
          choices: ['idempotent', 'complement', 'identity', 'domination'],
          hint: 'একই চলক নিজের সাথে AND হলে মান অপরিবর্তিত থাকে।',
          whyHtml: 'অপরিবর্তনীয় উপপাদ্য (Idempotent) অনুযায়ী A·A = A।'
        },
        {
          beforeHtml: '<mark>A + A·B</mark>',
          afterHtml: 'A',
          law: 'absorption',
          choices: ['absorption', 'distributive', 'domination', 'complement'],
          hint: 'A-এর সাথে A·B যোগ করলে বড় পদটি বাদ পড়ে যায়—কোন উপপাদ্য?',
          whyHtml: 'সহায়ক উপপাদ্য (Absorption) অনুযায়ী A + A·B = A। সরলীকরণ শেষ!'
        }
      ]
    },
    {
      id: 'p4',
      titleHtml: '<i class="bar"><i class="bar">A</i> + <i class="bar">B</i></i> + A·B',
      startHtml: '<i class="bar"><i class="bar">A</i> + <i class="bar">B</i></i> + A·B',
      endHtml: 'A·B',
      evalStart: (a, b) => (1 - ((1 - a) | (1 - b))) | (a & b),
      evalEnd: (a, b) => a & b,
      steps: [
        {
          beforeHtml: '<mark><i class="bar"><i class="bar">A</i> + <i class="bar">B</i></i></mark> + A·B',
          afterHtml: '<i class="bar"><i class="bar">A</i></i>·<i class="bar"><i class="bar">B</i></i> + A·B',
          law: 'demorgan',
          choices: ['demorgan', 'double-neg', 'distributive', 'complement'],
          hint: 'ওপরের লম্বা বার ভেঙে + চিহ্নকে · বানাবে কোন উপপাদ্য?',
          whyHtml: 'ডি মরগান উপপাদ্যে লম্বা বার ভাঙলে + বদলে · হয়।'
        },
        {
          beforeHtml: '<mark><i class="bar"><i class="bar">A</i></i>·<i class="bar"><i class="bar">B</i></i></mark> + A·B',
          afterHtml: 'A·B + A·B',
          law: 'double-neg',
          choices: ['double-neg', 'demorgan', 'idempotent', 'identity'],
          hint: 'একটি চলকের মাথায় পরপর দুটি বার থাকলে তারা পরস্পরকে বাতিল করে।',
          whyHtml: 'দ্বৈত পরিপূরক অনুযায়ী <i class="bar"><i class="bar">A</i></i> = A এবং <i class="bar"><i class="bar">B</i></i> = B।'
        },
        {
          beforeHtml: '<mark>A·B + A·B</mark>',
          afterHtml: 'A·B',
          law: 'idempotent',
          choices: ['idempotent', 'absorption', 'complement', 'identity'],
          hint: 'একই রাশি নিজের সাথে OR করলে রাশিটি নিজেই থাকে।',
          whyHtml: 'অপরিবর্তনীয় উপপাদ্য (X + X = X) অনুযায়ী A·B + A·B = A·B।'
        }
      ]
    },
    {
      id: 'p5',
      titleHtml: '<i class="bar"><i class="bar">A+B</i> + <i class="bar">A+C</i></i>',
      startHtml: '<i class="bar"><i class="bar">A + B</i> + <i class="bar">A + C</i></i>',
      endHtml: 'A + B·C',
      evalStart: (a, b, c) => 1 - ((1 - (a | b)) | (1 - (a | c))),
      evalEnd: (a, b, c) => a | (b & c),
      steps: [
        {
          beforeHtml: '<mark><i class="bar"><i class="bar">A + B</i> + <i class="bar">A + C</i></i></mark>',
          afterHtml: '<i class="bar"><i class="bar">A + B</i></i> · <i class="bar"><i class="bar">A + C</i></i>',
          law: 'demorgan',
          choices: ['demorgan', 'double-neg', 'distributive', 'absorption'],
          hint: 'সবার ওপরের লম্বা পূরক চিহ্নটি আগে ভাঙো।',
          whyHtml: 'ডি মরগান উপপাদ্য অনুযায়ী ওপরের বার ভাঙলে মাঝের + বদলে · হয়।'
        },
        {
          beforeHtml: '<mark><i class="bar"><i class="bar">A + B</i></i> · <i class="bar"><i class="bar">A + C</i></i></mark>',
          afterHtml: '(A + B)·(A + C)',
          law: 'double-neg',
          choices: ['double-neg', 'idempotent', 'identity', 'complement'],
          hint: 'প্রতিটি অংশের ওপর জোড়া বার আছে—কীভাবে কাটবে?',
          whyHtml: 'দ্বৈত পরিপূরক অনুযায়ী জোড়া বার উঠে গিয়ে (A + B)·(A + C) থাকে।'
        },
        {
          beforeHtml: '<mark>(A + B)·(A + C)</mark>',
          afterHtml: 'A + B·C',
          law: 'distributive',
          choices: ['distributive', 'absorption', 'demorgan', 'domination'],
          hint: '২য় বিভাজন উপপাদ্য মনে করে দেখো: (A + B)·(A + C) কিসের সমান?',
          whyHtml: '২য় বিভাজন উপপাদ্য অনুযায়ী (A + B)·(A + C) = A + B·C!'
        }
      ]
    },
    {
      id: 'p6',
      titleHtml: '<i class="bar">A + B</i> · A',
      startHtml: '<i class="bar">A + B</i> · A',
      endHtml: '0',
      evalStart: (a, b) => (1 - (a | b)) & a,
      evalEnd: () => 0,
      steps: [
        {
          beforeHtml: '<mark><i class="bar">A + B</i></mark> · A',
          afterHtml: '(<i class="bar">A</i>·<i class="bar">B</i>)·A',
          law: 'demorgan',
          choices: ['demorgan', 'distributive', 'complement', 'domination'],
          hint: 'প্রথমে (A + B)-এর ওপরের বার ভাঙো।',
          whyHtml: 'ডি মরগান উপপাদ্য অনুযায়ী <i class="bar">A + B</i> = <i class="bar">A</i>·<i class="bar">B</i>।'
        },
        {
          beforeHtml: '(<mark>A·<i class="bar">A</i></mark>)·<i class="bar">B</i>',
          afterHtml: '0·<i class="bar">B</i>',
          law: 'complement',
          choices: ['complement', 'idempotent', 'identity', 'absorption'],
          hint: 'A এবং Ā একসাথে AND করলে কী পাওয়া যায়?',
          whyHtml: 'বিনিময় ও অনুষঙ্গ উপপাদ্যে সাজিয়ে পূরক নিয়ম লাগালে A·<i class="bar">A</i> = 0।'
        },
        {
          beforeHtml: '<mark>0·<i class="bar">B</i></mark>',
          afterHtml: '0',
          law: 'domination',
          choices: ['domination', 'identity', 'complement', 'idempotent'],
          hint: '0-এর সাথে যেকোনো কিছু AND করলে ফল সবসময় 0 হয়।',
          whyHtml: 'কর্তৃত্ব উপপাদ্য (Domination) অনুযায়ী 0·<i class="bar">B</i> = 0। পুরো রাশিটি সবসময় 0!'
        }
      ]
    }
  ];

  function checkSimpStep(problemId, stepIndex, lawId) {
    const prob = SIMP_PROBLEMS.find(p => p.id === problemId);
    if (!prob || !isInt(stepIndex) || stepIndex < 0 || stepIndex >= prob.steps.length) return null;
    if (!SIMP_LAWS[lawId]) return null;
    const step = prob.steps[stepIndex];
    const ok = step.law === lawId;
    return {
      ok,
      expected: step.law,
      expectedName: SIMP_LAWS[step.law].name,
      pickedName: SIMP_LAWS[lawId].name,
      messageHtml: ok ? step.whyHtml : 'এখানে ' + SIMP_LAWS[lawId].name + ' খাটছে না। ইঙ্গিত: ' + step.hint,
      done: ok && stepIndex === prob.steps.length - 1,
      nextIndex: ok ? stepIndex + 1 : stepIndex
    };
  }

  /* ---------- 6. Lab 5: Half, Full & 4-bit Parallel Adder ---------- */
  const HALF_ADDER = (Logic && Logic.HALF_ADDER) || {
    inputs: ['A', 'B'],
    gates: [g('s', 'XOR', 'A', 'B'), g('c', 'AND', 'A', 'B')],
    outputs: { S: 's', C: 'c' }
  };
  const FULL_ADDER = (Logic && Logic.FULL_ADDER) || {
    inputs: ['A', 'B', 'Cin'],
    gates: [g('x1', 'XOR', 'A', 'B'), g('s', 'XOR', 'x1', 'Cin'), g('a2', 'AND', 'x1', 'Cin'), g('a1', 'AND', 'A', 'B'), g('c', 'OR', 'a2', 'a1')],
    outputs: { S: 's', Cout: 'c' }
  };

  function halfAdder(a, b) {
    const v = evaluate(HALF_ADDER, { A: a, B: b });
    return v ? { a, b, sum: v.s, carry: v.c, total: a + b } : null;
  }

  function fullAdder(a, b, cin) {
    const v = evaluate(FULL_ADDER, { A: a, B: b, Cin: cin });
    return v ? { a, b, cin, x1: v.x1, a1: v.a1, a2: v.a2, sum: v.s, carry: v.c, total: a + b + cin } : null;
  }

  function parallelAdder(a, b, width = 4) {
    if (!isInt(width) || width < 1 || width > 8) return null;
    const max = 2 ** width - 1;
    if (!isInt(a) || a < 0 || a > max || !isInt(b) || b < 0 || b > max) return null;
    const aBits = bitsOf(a, width);
    const bBits = bitsOf(b, width);
    let baseAdd = null;
    if (Logic && Logic.add) {
      baseAdd = Logic.add(a, b, width);
    } else {
      const columns = [];
      let cin = 0;
      for (let i = width - 1; i >= 0; i--) {
        const r = fullAdder(aBits[i], bBits[i], cin);
        columns.push({ a: aBits[i], b: bBits[i], cin, sum: r.sum, carry: r.carry });
        cin = r.carry;
      }
      const kept = parseInt(columns.map(c => c.sum).reverse().join(''), 2);
      baseAdd = { columns, kept, total: kept + cin * 2 ** width, overflow: cin === 1 };
    }
    const sumBits = baseAdd.columns.map(c => c.sum).reverse();
    const carryOut = baseAdd.overflow ? 1 : 0;
    return {
      a, b, width,
      aBits, bBits,
      columns: baseAdd.columns,
      sumBits,
      kept: baseAdd.kept,
      total: baseAdd.total,
      carryOut,
      overflow: baseAdd.overflow,
      binA: aBits.join(''),
      binB: bBits.join(''),
      binKept: sumBits.join(''),
      binTotal: (carryOut ? '1' : '') + sumBits.join('')
    };
  }

  /* ---------- 7. Lab 6: 4-to-2 & 8-to-3 Encoders; 2-to-4 & 3-to-8 Decoders ---------- */
  function decoder2to4(a, b) {
    if (!isBit(a) || !isBit(b)) return null;
    const index = (a << 1) | b;
    const outputs = Array.from({ length: 4 }, (_, i) => (i === index ? 1 : 0));
    const lit = (ch, v) => (v ? ch : '<i class="bar">' + ch + '</i>');
    const mintermHtml = 'D<sub>' + index + '</sub> = ' + lit('A', a) + '·' + lit('B', b);
    return { a, b, index, outputs, mintermHtml };
  }

  function decoder2to4Table() {
    return [0, 1, 2, 3].map(n => decoder2to4(n >> 1, n & 1));
  }

  function encoder4to2(lines) {
    if (!Array.isArray(lines) || lines.length !== 4 || !lines.every(isBit)) return null;
    const x = lines[2] | lines[3];
    const y = lines[1] | lines[3];
    const activeIndices = [];
    for (let i = 0; i < 4; i++) if (lines[i] === 1) activeIndices.push(i);
    const activeCount = activeIndices.length;
    const encoded = (x << 1) | y;
    const status = activeCount === 0 ? 'none' : activeCount === 1 ? 'valid' : 'collision';
    return {
      lines: lines.slice(),
      x, y,
      bits: [x, y],
      binary: '' + x + y,
      encoded,
      activeIndices,
      activeCount,
      status,
      valid: status === 'valid'
    };
  }

  function encoder4to2Table() {
    return [0, 1, 2, 3].map(i => encoder4to2([0, 1, 2, 3].map(j => (j === i ? 1 : 0))));
  }

  function decoder3to8(a, b, c) {
    if (!isBit(a) || !isBit(b) || !isBit(c)) return null;
    const index = (a << 2) | (b << 1) | c;
    const outputs = Array.from({ length: 8 }, (_, i) => (i === index ? 1 : 0));
    const lit = (ch, v) => (v ? ch : '<i class="bar">' + ch + '</i>');
    const mintermHtml = 'D<sub>' + index + '</sub> = ' + lit('A', a) + '·' + lit('B', b) + '·' + lit('C', c);
    return { a, b, c, index, outputs, mintermHtml };
  }

  function decoderTable() {
    return Array.from({ length: 8 }, (_, n) => {
      const [a, b, c] = bitsOf(n, 3);
      return decoder3to8(a, b, c);
    });
  }

  function encoder8to3(lines) {
    if (!Array.isArray(lines) || lines.length !== 8 || !lines.every(isBit)) return null;
    const x = lines[4] | lines[5] | lines[6] | lines[7];
    const y = lines[2] | lines[3] | lines[6] | lines[7];
    const z = lines[1] | lines[3] | lines[5] | lines[7];
    const activeIndices = [];
    for (let i = 0; i < 8; i++) if (lines[i] === 1) activeIndices.push(i);
    const activeCount = activeIndices.length;
    const encoded = (x << 2) | (y << 1) | z;
    let status = 'valid';
    if (activeCount === 0) status = 'none';
    else if (activeCount > 1) status = 'collision';
    const priorityIndex = activeCount > 0 ? activeIndices[activeCount - 1] : null;
    const priorityBits = priorityIndex !== null ? bitsOf(priorityIndex, 3) : null;
    return {
      lines: lines.slice(),
      x, y, z,
      bits: [x, y, z],
      binary: '' + x + y + z,
      encoded,
      activeIndices,
      activeCount,
      status,
      valid: status === 'valid',
      priorityIndex,
      priorityBits
    };
  }

  function encoderTable() {
    return Array.from({ length: 8 }, (_, i) => {
      const lines = Array.from({ length: 8 }, (_, j) => (j === i ? 1 : 0));
      return encoder8to3(lines);
    });
  }

  /* ---------- 8. Lab 7: Flip-Flops (SR NOR-latch + extra JK, D, T) ---------- */
  function flipFlopStep(type, inputs, q) {
    if (!inputs || typeof inputs !== 'object') return null;
    const qValid = isBit(q);
    if (type === 'SR') {
      const { S, R } = inputs;
      if (!isBit(S) || !isBit(R)) return null;
      if (!qValid && q !== null) return null;
      if (S === 1 && R === 1) {
        // In a 2-NOR SR latch, R=1 forces Q=0 AND S=1 forces Q̄=0, breaking complementarity
        return { type, inputs: { S, R }, qPrev: q, qNext: null, qBarNext: null, norOutputs: [0, 0], valid: false, forbidden: true, action: 'forbidden', label: 'নিষিদ্ধ অবস্থা (উভয় NOR আউটপুট 0)' };
      }
      if (S === 1 && R === 0) {
        return { type, inputs: { S, R }, qPrev: q, qNext: 1, qBarNext: 0, norOutputs: [1, 0], valid: true, forbidden: false, action: 'set', label: 'সেট (Set: Q = 1, Q̄ = 0)' };
      }
      if (S === 0 && R === 1) {
        return { type, inputs: { S, R }, qPrev: q, qNext: 0, qBarNext: 1, norOutputs: [0, 1], valid: true, forbidden: false, action: 'reset', label: 'রিসেট (Reset: Q = 0, Q̄ = 1)' };
      }
      if (!qValid) {
        return { type, inputs: { S, R }, qPrev: null, qNext: null, qBarNext: null, norOutputs: [null, null], valid: false, forbidden: false, action: 'indeterminate', label: 'অনিশ্চিত (আগে সেট বা রিসেট করো)' };
      }
      return { type, inputs: { S, R }, qPrev: q, qNext: q, qBarNext: 1 - q, norOutputs: [q, 1 - q], valid: true, forbidden: false, action: 'hold', label: 'অপরিবর্তিত (Hold)' };
    }
    if (!qValid) return null;
    if (type === 'JK') {
      const { J, K } = inputs;
      if (!isBit(J) || !isBit(K)) return null;
      if (J === 0 && K === 0) return { type, inputs: { J, K }, qPrev: q, qNext: q, qBarNext: 1 - q, valid: true, forbidden: false, action: 'hold', label: 'অপরিবর্তিত (Hold)' };
      if (J === 0 && K === 1) return { type, inputs: { J, K }, qPrev: q, qNext: 0, qBarNext: 1, valid: true, forbidden: false, action: 'reset', label: 'রিসেট (Reset: Q = 0)' };
      if (J === 1 && K === 0) return { type, inputs: { J, K }, qPrev: q, qNext: 1, qBarNext: 0, valid: true, forbidden: false, action: 'set', label: 'সেট (Set: Q = 1)' };
      const qn = 1 - q;
      return { type, inputs: { J, K }, qPrev: q, qNext: qn, qBarNext: 1 - qn, valid: true, forbidden: false, action: 'toggle', label: 'টগল (Toggle: Q → ' + qn + ')' };
    }
    if (type === 'D') {
      const { D } = inputs;
      if (!isBit(D)) return null;
      return { type, inputs: { D }, qPrev: q, qNext: D, qBarNext: 1 - D, valid: true, forbidden: false, action: D ? 'set' : 'reset', label: D ? 'ডেটা সংরক্ষণ (Set: Q = 1)' : 'ডেটা সংরক্ষণ (Reset: Q = 0)' };
    }
    if (type === 'T') {
      const { T } = inputs;
      if (!isBit(T)) return null;
      const qn = T ? 1 - q : q;
      return { type, inputs: { T }, qPrev: q, qNext: qn, qBarNext: 1 - qn, valid: true, forbidden: false, action: T ? 'toggle' : 'hold', label: T ? 'টগল (Toggle: Q → ' + qn + ')' : 'অপরিবর্তিত (Hold)' };
    }
    return null;
  }

  function flipFlopTable(type) {
    if (type === 'SR') {
      return [
        { in: [0, 0], qNext: 'Q', label: 'অপরিবর্তিত (Hold)' },
        { in: [0, 1], qNext: '0', label: 'রিসেট (Reset)' },
        { in: [1, 0], qNext: '1', label: 'সেট (Set)' },
        { in: [1, 1], qNext: '?', label: 'নিষিদ্ধ (Forbidden)' }
      ];
    }
    if (type === 'JK') {
      return [
        { in: [0, 0], qNext: 'Q', label: 'অপরিবর্তিত (Hold)' },
        { in: [0, 1], qNext: '0', label: 'রিসেট (Reset)' },
        { in: [1, 0], qNext: '1', label: 'সেট (Set)' },
        { in: [1, 1], qNext: 'Q̄', label: 'টগল (Toggle)' }
      ];
    }
    if (type === 'D') {
      return [
        { in: [0], qNext: '0', label: 'রিসেট (Q = D = 0)' },
        { in: [1], qNext: '1', label: 'সেট (Q = D = 1)' }
      ];
    }
    if (type === 'T') {
      return [
        { in: [0], qNext: 'Q', label: 'অপরিবর্তিত (Hold)' },
        { in: [1], qNext: 'Q̄', label: 'টগল (Toggle)' }
      ];
    }
    return null;
  }

  /* ---------- 9. Lab 8: Registers & Counters ---------- */
  function counterModulus(bits) {
    return isInt(bits) && bits >= 1 && bits <= 16 ? 2 ** bits : null;
  }

  function minFlipFlopsForMod(mod) {
    if (!isInt(mod) || mod < 2 || mod > 65536) return null;
    return Math.ceil(Math.log2(mod));
  }

  function counterFreq(clockHz, stages) {
    if (typeof clockHz !== 'number' || !Number.isFinite(clockHz) || clockHz <= 0) return null;
    if (!isInt(stages) || stages < 0 || stages > 16) return null;
    return clockHz / (2 ** stages);
  }

  function counterStep(state, bits = 3, dir = 'up') {
    if (!isInt(bits) || bits < 1 || bits > 8) return null;
    if (dir !== 'up' && dir !== 'down') return null;
    const mod = 2 ** bits;
    if (!isInt(state) || state < 0 || state >= mod) return null;
    const next = dir === 'up' ? (state + 1) % mod : (state - 1 + mod) % mod;
    const prevBits = bitsOf(state, bits);
    const nextBits = bitsOf(next, bits);
    const toggledBits = prevBits.map((b, i) => b !== nextBits[i]);
    const rollover = dir === 'up' ? (state === mod - 1 && next === 0) : (state === 0 && next === mod - 1);
    return {
      prev: state,
      next,
      bits,
      dir,
      modulus: mod,
      prevBits,
      nextBits,
      binary: nextBits.join(''),
      toggledBits,
      rollover
    };
  }

  function counterSequence(steps, start = 0, bits = 3, dir = 'up') {
    if (!isInt(steps) || steps < 0 || steps > 64) return null;
    const mod = counterModulus(bits);
    if (!mod || bits > 8 || !isInt(start) || start < 0 || start >= mod) return null;
    if (dir !== 'up' && dir !== 'down') return null;
    const list = [{ tick: 0, value: start, bits: bitsOf(start, bits), rollover: false }];
    let cur = start;
    for (let t = 1; t <= steps; t++) {
      const r = counterStep(cur, bits, dir);
      list.push({ tick: t, value: r.next, bits: r.nextBits, rollover: r.rollover });
      cur = r.next;
    }
    return list;
  }

  return {
    arity, gate, bitsOf, toBaseStr, evaluate, truthTable, expression, single,
    stairLight, allGatesTable, deMorgan2, deMorgan3,
    FROM_NAND, FROM_NOR, universalCircuit,
    EXPR_PRESETS, evalExprPreset,
    SIMP_LAWS, SIMP_PROBLEMS, checkSimpStep,
    HALF_ADDER, FULL_ADDER, halfAdder, fullAdder, parallelAdder,
    decoder2to4, decoder2to4Table, encoder4to2, encoder4to2Table,
    decoder3to8, decoderTable, encoder8to3, encoderTable,
    flipFlopStep, flipFlopTable,
    counterModulus, minFlipFlopsForMod, counterFreq, counterStep, counterSequence
  };
});
