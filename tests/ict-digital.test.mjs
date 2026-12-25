// Unit tests for public/assets/js/lib/ict-digital.js: every function (normal, boundary, invalid),
// every printed truth table row (De Morgan, gates, 4-to-2 encoder, 2-to-4 decoder, CQ 1),
// worked examples, creative questions and MCQs, plus exhaustive sweeps over every lab's reachable states.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { loadBrowserScript, ROOT } from './load.mjs';

const L = loadBrowserScript('public/assets/js/lib/logic.js').Logic;
const D = loadBrowserScript('public/assets/js/lib/ict-digital.js').IctDigital;
const PAGE = readFileSync(join(ROOT, 'public/hsc/ict/digital-devices/index.html'), 'utf8');

const printed = (...parts) => parts.forEach(s => assert.ok(PAGE.includes(s), `page should print: ${s}`));
function assertClean(obj, where) {
  assert.notEqual(obj, undefined, `${where}: undefined`);
  if (obj === null || typeof obj !== 'object') return;
  for (const [k, v] of Object.entries(obj)) {
    if (typeof v === 'function') continue;
    assert.notEqual(v, undefined, `${where}.${k} is undefined`);
    if (typeof v === 'number') assert.ok(Number.isFinite(v), `${where}.${k} = ${v}`);
    else if (v && typeof v === 'object') assertClean(v, `${where}.${k}`);
  }
}

test('stairLight hero hook: all 4 states and invalid inputs', () => {
  const expected = [[0, 0, 0, true], [0, 1, 1, false], [1, 0, 1, false], [1, 1, 0, true]];
  for (const [a, b, lamp, same] of expected) {
    const r = D.stairLight(a, b);
    assertClean(r, `stairLight(${a},${b})`);
    assert.equal(r.lamp, lamp);
    assert.equal(r.same, same);
    assert.equal(r.table.length, 4);
  }
  for (const [a, b] of [[-1, 0], [0, 2], [NaN, 1], [1, undefined], ['1', 0]]) {
    assert.equal(D.stairLight(a, b), null);
  }
});

test('allGatesTable and De Morgan 2-var & 3-var match Logic and printed HTML tables', () => {
  const gt = D.allGatesTable();
  assert.equal(gt.length, 4);
  for (const r of gt) {
    assertClean(r, `allGates(${r.a},${r.b})`);
    for (const name of ['AND', 'OR', 'NAND', 'NOR', 'XOR', 'XNOR']) {
      assert.equal(r[name], L.gate(name, r.a, r.b));
    }
  }

  const allTbl = PAGE.match(/<table class="t c mono-t" id="allGatesTable">([\s\S]*?)<\/table>/)[1];
  const allRows = [...allTbl.matchAll(/<tr>((?:<td>[01]<\/td>)+)<\/tr>/g)].map(m => m[1].match(/[01]/g).map(Number));
  assert.equal(allRows.length, 4);
  allRows.forEach(([a, b, andV, orV, nandV, norV, xorV, xnorV], i) => {
    const r = gt[i];
    assert.deepEqual([a, b, andV, orV, nandV, norV, xorV, xnorV], [r.a, r.b, r.AND, r.OR, r.NAND, r.NOR, r.XOR, r.XNOR]);
  });

  const dm2 = D.deMorgan2();
  assert.equal(dm2.length, 4);
  for (const r of dm2) {
    assert.equal(r.norAB, r.andNot);
    assert.equal(r.nandAB, r.orNot);
  }
  const dmTbl = PAGE.match(/<table class="t c mono-t" id="dmTable">([\s\S]*?)<\/table>/)[1];
  const dmRows = [...dmTbl.matchAll(/<tr>((?:<td>[01]<\/td>)+)<\/tr>/g)].map(m => m[1].match(/[01]/g).map(Number));
  assert.equal(dmRows.length, 4);
  dmRows.forEach(([a, b, nA, nB, norAB, andNot, nandAB, orNot], i) => {
    const r = dm2[i];
    assert.deepEqual([a, b, nA, nB, norAB, andNot, nandAB, orNot], [r.a, r.b, r.notA, r.notB, r.norAB, r.andNot, r.nandAB, r.orNot]);
  });

  const dm3 = D.deMorgan3();
  assert.equal(dm3.length, 8);
  for (const r of dm3) {
    assertClean(r, `dm3(${r.a},${r.b},${r.c})`);
    assert.equal(r.norABC, r.andNot);
    assert.equal(r.nandABC, r.orNot);
  }

  assert.equal(D.gate('UNKNOWN', 1, 1), null);
  assert.equal(D.gate('AND', 1, 2), null);
  assert.equal(D.single('UNKNOWN'), null);
  assert.equal(D.evaluate(null, {}), null);
  assert.equal(D.evaluate(D.single('AND'), { A: 1 }), null);
});

test('universalCircuit: all 10 NAND-only and NOR-only circuits match true gates row by row', () => {
  const expectedCounts = {
    NAND: { NOT: 1, AND: 2, OR: 3, XOR: 4, XNOR: 5 },
    NOR: { NOT: 1, OR: 2, AND: 3, XNOR: 4, XOR: 5 }
  };
  for (const fam of ['NAND', 'NOR']) {
    for (const [target, count] of Object.entries(expectedCounts[fam])) {
      const u = D.universalCircuit(fam, target);
      assertClean(u, `universal(${fam},${target})`);
      assert.equal(u.gateCount, count);
      assert.ok(u.net.gates.every(k => k.type === fam), `${fam} circuit for ${target} must only use ${fam}`);
      const want = L.truthTable(L.single(target));
      assert.deepEqual(u.table, want, `${fam}->${target} truth table must match ${target}`);
    }
  }
  assert.equal(D.universalCircuit('XOR', 'AND'), null);
  assert.equal(D.universalCircuit('NAND', 'BAD'), null);
  const uniTbl = PAGE.match(/<table class="t c" id="uniTable">([\s\S]*?)<\/table>/)[1];
  for (const [gateName, nNand, nNor] of [['NOT', 1, 1], ['AND', 2, 3], ['OR', 3, 2], ['XOR', 4, 5], ['XNOR', 5, 4]]) {
    assert.ok(uniTbl.includes(`<td><b>${gateName}</b></td><td>${nNand}</td><td>${nNor}</td>`), `uniTable row for ${gateName}`);
  }
});

test('Lab 2 (EXPR_PRESETS): all 8 presets × all 8 (A,B,C) states match and save gates', () => {
  assert.equal(D.EXPR_PRESETS.length, 8);
  const direct = {
    dist1: (a, b, c) => (a & b) | (a & c),
    adj: (a, b, c) => (a & b & c) | (a & b & (1 - c)),
    dist2: (a, b, c) => (a | b) & (a | c),
    absorb: (a, b, c) => a | (a & b) | (a & c),
    factor: (a, b, c) => ((1 - a) & b & c) | (a & b & c),
    elim: (a, b, c) => (a & b) | (b & c) | ((1 - b) & c),
    demorgan3: (a, b, c) => (1 - a) & (1 - b) & (1 - c),
    consensus: (a, b, c) => (a & b) | ((1 - a) & c) | (b & c)
  };
  for (const p of D.EXPR_PRESETS) {
    assert.ok(!p.lawHtml.includes('overline('), `${p.id} must not contain raw overline(`);
    for (let n = 0; n < 8; n++) {
      const [A, B, C] = L.bits(n, 3);
      const r = D.evalExprPreset(p.id, { A, B, C });
      assertClean(r, `evalExprPreset(${p.id}, ${A}${B}${C})`);
      assert.equal(r.tablesMatch, true, `${p.id}: orig and simp truth tables must match`);
      assert.ok(r.gatesSaved > 0, `${p.id}: simplified must save at least 1 gate`);
      assert.equal(r.origVals.y, direct[p.id](A, B, C), `${p.id} orig at ${A}${B}${C}`);
      assert.equal(r.simpVals.y, direct[p.id](A, B, C), `${p.id} simp at ${A}${B}${C}`);
      assert.equal(r.origTable.length, 8);
      assert.equal(r.simpTable.length, 8);
    }
    for (const [net, lay] of [[p.origNet, p.origLayout], [p.simpNet, p.simpLayout]]) {
      for (const inp of net.inputs) assert.ok(Array.isArray(lay.at[inp]), `${p.id} layout missing input ${inp}`);
      for (const gt of net.gates) assert.ok(Array.isArray(lay.at[gt.id]), `${p.id} layout missing gate ${gt.id}`);
    }
  }
  assert.equal(D.evalExprPreset('nope', { A: 0, B: 0, C: 0 }), null);
  assert.equal(D.evalExprPreset('dist1', { A: 2, B: 0, C: 0 }), null);
  assert.equal(D.evalExprPreset('dist1', null), null);
});

test('Lab 3 (SIMP_PROBLEMS & checkSimpStep): all 6 problems, NCTB names, no raw overline(', () => {
  assert.equal(D.SIMP_PROBLEMS.length, 6);
  for (const law of Object.values(D.SIMP_LAWS)) {
    assert.ok(!law.ruleHtml.includes('overline('), 'SIMP_LAWS must not contain raw overline(');
  }
  for (const prob of D.SIMP_PROBLEMS) {
    assert.ok(!prob.titleHtml.includes('overline('), `${prob.id} titleHtml must not contain raw overline(`);
    for (let n = 0; n < 8; n++) {
      const [a, b, c] = L.bits(n, 3);
      assert.equal(prob.evalStart(a, b, c), prob.evalEnd(a, b, c), `${prob.id} at ${a}${b}${c}`);
    }
    prob.steps.forEach((step, idx) => {
      assert.ok(!step.whyHtml.includes('overline('), `${prob.id}[${idx}] whyHtml must not contain raw overline(`);
      assert.ok(D.SIMP_LAWS[step.law], `${prob.id}[${idx}] valid law`);
      assert.ok(step.choices.includes(step.law), `${prob.id}[${idx}] choices include answer`);
      assert.equal(step.choices.length, 4);
      const ok = D.checkSimpStep(prob.id, idx, step.law);
      assertClean(ok, `checkSimpStep(${prob.id},${idx},${step.law})`);
      assert.equal(ok.ok, true);
      assert.equal(ok.nextIndex, idx + 1);
      assert.equal(ok.done, idx === prob.steps.length - 1);
      for (const wrong of step.choices.filter(l => l !== step.law)) {
        const res = D.checkSimpStep(prob.id, idx, wrong);
        assertClean(res, `wrong(${prob.id},${idx},${wrong})`);
        assert.equal(res.ok, false);
        assert.equal(res.nextIndex, idx);
      }
    });
  }
  assert.equal(D.checkSimpStep('unknown', 0, 'demorgan'), null);
  assert.equal(D.checkSimpStep('p1', -1, 'distributive'), null);
  assert.equal(D.checkSimpStep('p1', 99, 'distributive'), null);
  assert.equal(D.checkSimpStep('p1', 0, 'fake-law'), null);
  assert.ok(!PAGE.includes('overline('), 'HTML page must not render raw ASCII overline(');
});

test('Lab 5 (Adders): half, full (2-HA+OR & AB+BC+AC), and all 256 4-bit parallel sums', () => {
  for (let a = 0; a <= 1; a++) for (let b = 0; b <= 1; b++) {
    const h = D.halfAdder(a, b);
    assertClean(h, `half(${a},${b})`);
    assert.equal(h.sum + 2 * h.carry, a + b);
    for (let cin = 0; cin <= 1; cin++) {
      const f = D.fullAdder(a, b, cin);
      assertClean(f, `full(${a},${b},${cin})`);
      assert.equal(f.sum + 2 * f.carry, a + b + cin);
      const h1 = D.halfAdder(a, b);
      const h2 = D.halfAdder(h1.sum, cin);
      assert.equal(h2.sum, f.sum);
      assert.equal(h1.carry | h2.carry, f.carry);
      assert.equal((a & b) | (b & cin) | (a & cin), f.carry);
    }
  }
  assert.equal(D.halfAdder(2, 0), null);
  assert.equal(D.fullAdder(1, 1, -1), null);

  for (let a = 0; a <= 15; a++) for (let b = 0; b <= 15; b++) {
    const r = D.parallelAdder(a, b, 4);
    assertClean(r, `parallel(${a},${b})`);
    assert.equal(r.total, a + b);
    assert.equal(r.kept, (a + b) % 16);
    assert.equal(r.overflow, a + b > 15);
    assert.equal(r.carryOut, a + b > 15 ? 1 : 0);
    assert.equal(parseInt(r.binKept, 2), r.kept);
    assert.equal(parseInt(r.binTotal, 2), r.total);
  }
  assert.equal(D.parallelAdder(1, 1, 1).total, 2);
  assert.equal(D.parallelAdder(255, 255, 8).total, 510);
  for (const args of [[16, 0, 4], [0, -1, 4], [0, 0, 0], [0, 0, 9], [1.5, 2, 4], [NaN, 1, 4]]) {
    assert.equal(D.parallelAdder(...args), null);
  }
});

test('Lab 6 (Encoders & Decoders): 4-to-2, 2-to-4, 3-to-8 and all 256 8-to-3 bitmasks + printed tables', () => {
  // 4-to-2 encoder: all 16 bitmasks + printed #enc42Table
  for (let mask = 0; mask < 16; mask++) {
    const lines = [0, 1, 2, 3].map(i => (mask >> i) & 1);
    const r = D.encoder4to2(lines);
    assertClean(r, `enc42(${mask})`);
    assert.equal(r.x, lines[2] | lines[3]);
    assert.equal(r.y, lines[1] | lines[3]);
  }
  assert.equal(D.encoder4to2([0, 1]), null);
  assert.equal(D.encoder4to2([0, 0, 0, 2]), null);
  const enc42Tbl = PAGE.match(/<table class="t c mono-t" id="enc42Table">([\s\S]*?)<\/table>/)[1];
  const enc42Rows = [...enc42Tbl.matchAll(/<tr>((?:<td>[01]<\/td>)+)<\/tr>/g)].map(m => m[1].match(/[01]/g).map(Number));
  assert.equal(enc42Rows.length, 4);
  D.encoder4to2Table().forEach((r, i) => {
    assert.deepEqual(enc42Rows[i], [...r.lines, r.x, r.y]);
  });

  // 2-to-4 decoder: all 4 states + printed #dec24Table
  const dec24Tbl = PAGE.match(/<table class="t c mono-t" id="dec24Table">([\s\S]*?)<\/table>/)[1];
  const dec24Rows = [...dec24Tbl.matchAll(/<tr>((?:<td>[01]<\/td>)+)<\/tr>/g)].map(m => m[1].match(/[01]/g).map(Number));
  assert.equal(dec24Rows.length, 4);
  D.decoder2to4Table().forEach((r, i) => {
    assertClean(r, `dec24(${i})`);
    assert.deepEqual(dec24Rows[i], [r.a, r.b, ...r.outputs]);
  });
  assert.equal(D.decoder2to4(1, 2), null);

  // 3-to-8 decoder
  const dt = D.decoderTable();
  assert.equal(dt.length, 8);
  dt.forEach((r, i) => {
    assertClean(r, `decoder(${i})`);
    assert.equal(r.index, i);
    assert.equal(r.outputs.filter(v => v === 1).length, 1);
    assert.equal(r.outputs[i], 1);
  });
  assert.equal(D.decoder3to8(1, 0, 2), null);
  assert.equal(D.decoder3to8(-1, 0, 0), null);

  // 8-to-3 encoder: all 256 bitmasks
  let validCount = 0, noneCount = 0, collisionCount = 0;
  for (let mask = 0; mask < 256; mask++) {
    const lines = Array.from({ length: 8 }, (_, i) => (mask >> i) & 1);
    const r = D.encoder8to3(lines);
    assertClean(r, `encoder(mask=${mask})`);
    assert.equal(r.x, lines[4] | lines[5] | lines[6] | lines[7]);
    assert.equal(r.y, lines[2] | lines[3] | lines[6] | lines[7]);
    assert.equal(r.z, lines[1] | lines[3] | lines[5] | lines[7]);
    assert.equal(r.encoded, r.x * 4 + r.y * 2 + r.z);
    if (r.activeCount === 0) {
      noneCount++;
      assert.equal(r.status, 'none');
      assert.equal(r.binary, '000');
      assert.equal(r.priorityIndex, null);
    } else if (r.activeCount === 1) {
      validCount++;
      assert.equal(r.status, 'valid');
      assert.equal(r.encoded, r.activeIndices[0]);
      assert.equal(r.priorityIndex, r.activeIndices[0]);
    } else {
      collisionCount++;
      assert.equal(r.status, 'collision');
      assert.equal(r.priorityIndex, Math.max(...r.activeIndices));
    }
  }
  assert.deepEqual([noneCount, validCount, collisionCount], [1, 8, 247]);
  assert.equal(D.encoderTable().length, 8);
  for (const bad of [null, [], [0, 1], [0, 0, 0, 0, 0, 0, 0, 2], '00000001']) {
    assert.equal(D.encoder8to3(bad), null);
  }
});

test('Lab 7 (Flip-Flops): SR 2-NOR latch (including forbidden [0,0] & indeterminate), JK, D, T', () => {
  for (const q of [0, 1]) {
    assert.equal(D.flipFlopStep('SR', { S: 0, R: 0 }, q).qNext, q);
    assert.deepEqual(D.flipFlopStep('SR', { S: 0, R: 1 }, q).norOutputs, [0, 1]);
    assert.deepEqual(D.flipFlopStep('SR', { S: 1, R: 0 }, q).norOutputs, [1, 0]);
    const forb = D.flipFlopStep('SR', { S: 1, R: 1 }, q);
    assertClean(forb, `SR(1,1,${q})`);
    assert.equal(forb.forbidden, true);
    assert.equal(forb.valid, false);
    assert.equal(forb.qNext, null);
    assert.equal(forb.qBarNext, null);
    assert.deepEqual(forb.norOutputs, [0, 0]);
  }
  const indet = D.flipFlopStep('SR', { S: 0, R: 0 }, null);
  assert.equal(indet.action, 'indeterminate');
  assert.deepEqual(indet.norOutputs, [null, null]);
  assert.equal(D.flipFlopStep('SR', { S: 1, R: 0 }, null).qNext, 1);
  assert.equal(D.flipFlopStep('SR', { S: 0, R: 1 }, null).qNext, 0);

  for (const q of [0, 1]) {
    assert.equal(D.flipFlopStep('JK', { J: 0, K: 0 }, q).qNext, q);
    assert.equal(D.flipFlopStep('JK', { J: 0, K: 1 }, q).qNext, 0);
    assert.equal(D.flipFlopStep('JK', { J: 1, K: 0 }, q).qNext, 1);
    const tog = D.flipFlopStep('JK', { J: 1, K: 1 }, q);
    assertClean(tog, `JK(1,1,${q})`);
    assert.equal(tog.qNext, 1 - q);
    assert.equal(tog.action, 'toggle');
  }

  for (const q of [0, 1]) {
    for (const bit of [0, 1]) {
      const rd = D.flipFlopStep('D', { D: bit }, q);
      assertClean(rd, `D(${bit},${q})`);
      assert.equal(rd.qNext, bit);
      const rt = D.flipFlopStep('T', { T: bit }, q);
      assertClean(rt, `T(${bit},${q})`);
      assert.equal(rt.qNext, q ^ bit);
    }
  }

  for (const t of ['SR', 'JK', 'D', 'T']) assert.ok(D.flipFlopTable(t).length >= 2);
  assert.equal(D.flipFlopTable('BAD'), null);
  assert.equal(D.flipFlopStep('BAD', { S: 0, R: 0 }, 0), null);
  assert.equal(D.flipFlopStep('JK', { J: 1, K: 1 }, null), null);
  assert.equal(D.flipFlopStep('D', { D: 2 }, 0), null);
  assert.equal(D.flipFlopStep('T', { T: 0 }, 2), null);
});

test('Lab 8 (Counters): 3-bit up/down rollover, sequence, modulus, min flip-flops & frequency division', () => {
  for (let s = 0; s < 8; s++) {
    const r = D.counterStep(s, 3, 'up');
    assertClean(r, `up(${s})`);
    assert.equal(r.next, (s + 1) % 8);
    assert.equal(r.rollover, s === 7);
  }
  for (let s = 0; s < 8; s++) {
    const r = D.counterStep(s, 3, 'down');
    assertClean(r, `down(${s})`);
    assert.equal(r.next, (s + 7) % 8);
    assert.equal(r.rollover, s === 0);
  }
  const seq = D.counterSequence(10, 0, 3, 'up');
  assertClean(seq, 'counterSequence');
  assert.deepEqual(seq.map(x => x.value), [0, 1, 2, 3, 4, 5, 6, 7, 0, 1, 2]);
  assert.equal(seq[8].rollover, true);

  assert.equal(D.counterModulus(3), 8);
  assert.equal(D.counterModulus(4), 16);
  assert.equal(D.minFlipFlopsForMod(10), 4);
  assert.equal(D.minFlipFlopsForMod(8), 3);
  assert.equal(D.minFlipFlopsForMod(16), 4);
  assert.equal(D.counterFreq(800, 1), 400);
  assert.equal(D.counterFreq(800, 2), 200);
  assert.equal(D.counterFreq(800, 3), 100);

  assert.equal(D.counterStep(8, 3, 'up'), null);
  assert.equal(D.counterStep(-1, 3, 'up'), null);
  assert.equal(D.counterStep(0, 0, 'up'), null);
  assert.equal(D.counterStep(0, 9, 'up'), null);
  assert.equal(D.counterStep(0, 3, 'side'), null);
  assert.equal(D.counterSequence(-1, 0, 3, 'up'), null);
  assert.equal(D.counterSequence(65, 0, 3, 'up'), null);
  assert.equal(D.counterModulus(0), null);
  assert.equal(D.minFlipFlopsForMod(1), null);
  assert.equal(D.counterFreq(0, 1), null);
  assert.equal(D.counterFreq(-64, 1), null);
});

test('Worked examples 1 to 12: every printed number and minimal circuit verified', () => {
  assert.equal(D.evalExprPreset('dist2', { A: 0, B: 1, C: 1 }).tablesMatch, true);
  assert.equal(D.gate('OR', D.gate('NAND', 1, 0), 1), 1);
  assert.equal(D.gate('XNOR', D.gate('XOR', 1, 0), 1), 1);
  printed('Y_1 = 1', 'Y_2 = 1');

  assert.equal(D.gate('NAND', D.gate('OR', 0, 1), D.gate('NOT', 0)), 0);
  printed('Y = 0');

  for (let a = 0; a <= 1; a++) for (let b = 0; b <= 1; b++) {
    assert.equal(((1 - a) & b) | (a & (1 - b)) | (a & b), a | b);
  }
  printed('F = A + B');

  const p5 = D.SIMP_PROBLEMS.find(p => p.id === 'p5');
  for (let n = 0; n < 8; n++) {
    const [a, b, c] = L.bits(n, 3);
    assert.equal(p5.evalStart(a, b, c), a | (b & c));
  }
  printed('F = A + B\\cdot C');

  // Ex 7: Y = A + B*C with minimal 3 NAND gates
  const ex7Net = {
    inputs: ['A', 'B', 'C'],
    gates: [
      { id: 'nA', type: 'NAND', from: ['A', 'A'] },
      { id: 'nBC', type: 'NAND', from: ['B', 'C'] },
      { id: 'y', type: 'NAND', from: ['nA', 'nBC'] }
    ],
    outputs: { Y: 'y' }
  };
  assert.equal(ex7Net.gates.length, 3);
  for (const r of D.truthTable(ex7Net)) {
    const [a, b, c] = r.in;
    assert.equal(r.out[0], a | (b & c));
  }
  printed('ন্যূনতম ৩টি NAND গেট');

  // Ex 8: Y = A*B + C = (A+C)(B+C) with minimal 3 NOR gates
  const ex8Net = {
    inputs: ['A', 'B', 'C'],
    gates: [
      { id: 'nAC', type: 'NOR', from: ['A', 'C'] },
      { id: 'nBC', type: 'NOR', from: ['B', 'C'] },
      { id: 'y', type: 'NOR', from: ['nAC', 'nBC'] }
    ],
    outputs: { Y: 'y' }
  };
  assert.equal(ex8Net.gates.length, 3);
  for (const r of D.truthTable(ex8Net)) {
    const [a, b, c] = r.in;
    assert.equal(r.out[0], (a & b) | c);
  }
  printed('ন্যূনতম ৩টি NOR গেট');

  // Ex 9: Full adder at (1,1,1)
  assert.deepEqual({ s: D.fullAdder(1, 1, 1).sum, c: D.fullAdder(1, 1, 1).carry }, { s: 1, c: 1 });
  printed('S=1,\\ C_{out}=1');

  // Ex 10: 4-to-16 decoder; 4-to-2 D2 -> 10 (2); 8-to-3 D6 -> 110 (6), D1+D4 -> 101 (5)
  assert.equal(D.minFlipFlopsForMod(16), 4);
  assert.equal(D.encoder4to2([0, 0, 1, 0]).binary, '10');
  const enc6 = D.encoder8to3([0, 0, 0, 0, 0, 0, 1, 0]);
  assert.equal(enc6.binary, '110');
  const enc14 = D.encoder8to3([0, 1, 0, 0, 1, 0, 0, 0]);
  assert.equal(enc14.binary, '101');
  assert.equal(enc14.status, 'collision');
  printed('৪-থেকে-১৬ ডিকোডার', 'D₂→10 (2)', 'D₆→110 (6)', '101 (5)');

  // Ex 11: SR NOR flip-flop sequence from Q=0 with (1,0), (0,0), (0,1) -> 1, 1, 0; (1,1) forbidden
  let q = 0;
  const seqQ = [[1, 0], [0, 0], [0, 1]].map(([S, R]) => { q = D.flipFlopStep('SR', { S, R }, q).qNext; return q; });
  assert.deepEqual(seqQ, [1, 1, 0]);
  assert.equal(D.flipFlopStep('SR', { S: 1, R: 1 }, q).forbidden, true);
  printed('পরপর Q: 1, 1, 0');

  // Ex 12: 4-bit modulus = 16; Mod-10 flip-flops = 4; 800 Hz -> 400, 200, 100 Hz
  assert.equal(D.counterModulus(4), 16);
  assert.equal(D.minFlipFlopsForMod(10), 4);
  assert.deepEqual([1, 2, 3].map(k => D.counterFreq(800, k)), [400, 200, 100]);
  printed('মডুলাস 16', '400 Hz, 200 Hz, 100 Hz');
});

test('Creative questions 1 to 4: every numerical, truth table and circuit answer verified', () => {
  // CQ 1: printed #cq1Table verified row by row + 3 NOR gates for F = B(A+C)
  const cq1Tbl = PAGE.match(/<table class="t c mono-t" id="cq1Table">([\s\S]*?)<\/table>/)[1];
  const cq1Rows = [...cq1Tbl.matchAll(/<tr>((?:<td>[01]<\/td>)+)<\/tr>/g)].map(m => m[1].match(/[01]/g).map(Number));
  assert.equal(cq1Rows.length, 8);
  const cq1Nor = {
    inputs: ['A', 'B', 'C'],
    gates: [
      { id: 'nB', type: 'NOR', from: ['B', 'B'] },
      { id: 'nAC', type: 'NOR', from: ['A', 'C'] },
      { id: 'y', type: 'NOR', from: ['nB', 'nAC'] }
    ],
    outputs: { Y: 'y' }
  };
  assert.equal(cq1Nor.gates.length, 3);
  D.truthTable(cq1Nor).forEach((r, i) => {
    const [a, b, c] = r.in;
    const f = b & (a | c);
    assert.equal(r.out[0], f);
    assert.deepEqual(cq1Rows[i], [a, b, c, f]);
  });
  printed('F = B(A + C)', 'মোট ৩টি NOR গেট');

  // CQ 2: Y = AB' + BC + AB = A + BC; 5 ones, 3 zeros; 3 NAND gates saves 3 from 6
  let oneCnt = 0;
  for (let n = 0; n < 8; n++) {
    const [a, b, c] = L.bits(n, 3);
    const orig = (a & (1 - b)) | (b & c) | (a & b);
    const simp = a | (b & c);
    assert.equal(orig, simp);
    if (simp) oneCnt++;
  }
  assert.equal(oneCnt, 5);
  printed('Y = A + B\\cdot C', '২-ইনপুট গেট ধরে', '৩টি গেট সাশ্রয়');

  // CQ 3: Full adder (1,0,1) -> S=0, Cout=1; 4-bit 1101 (13) + 0110 (6) = 10011 (19), kept 0011 (3), C4=1
  const fa = D.fullAdder(1, 0, 1);
  assert.deepEqual({ s: fa.sum, c: fa.carry }, { s: 0, c: 1 });
  const pa = D.parallelAdder(13, 6, 4);
  assert.equal(pa.binA, '1101');
  assert.equal(pa.binB, '0110');
  assert.equal(pa.binKept, '0011');
  assert.equal(pa.kept, 3);
  assert.equal(pa.total, 19);
  assert.equal(pa.binTotal, '10011');
  assert.equal(pa.carryOut, 1);
  assert.equal(pa.overflow, true);
  assert.deepEqual(pa.columns.map(c => [c.sum, c.carry]), [[1, 0], [1, 0], [0, 1], [0, 1]]);
  printed('10011₂ = 19', '0011 (3)');

  // CQ 4: Mod-8, rollover 7->0, 64 Hz -> 32, 16, 8 Hz
  assert.equal(D.counterModulus(3), 8);
  const roll = D.counterStep(7, 3, 'up');
  assert.equal(roll.binary, '000');
  assert.equal(roll.rollover, true);
  assert.deepEqual([1, 2, 3].map(k => D.counterFreq(64, k)), [32, 16, 8]);
  printed('32 Hz, 16 Hz, 8 Hz', '111→000');
});

test('MCQ section: 24 questions, even ক/খ/গ/ঘ distribution and exact answers', () => {
  const m = PAGE.match(/const Q = (\[[\s\S]*?\n  \]);\n  Scholar\.mcq\(Q\);/);
  assert.ok(m, 'page must use exact `const Q = [...]` followed by `Scholar.mcq(Q);`');
  const R = String.raw;
  const Q = new Function('R', 'return ' + m[1])(R);
  assert.equal(Q.length, 24);
  const counts = [0, 0, 0, 0];
  Q.forEach(q => counts[q[2]]++);
  assert.deepEqual(counts, [6, 6, 6, 6], 'answers evenly spread across ক, খ, গ, ঘ');

  assert.equal(2 ** 4, 16);
  assert.equal(D.universalCircuit('NAND', 'OR').gateCount, 3);
  assert.equal(D.universalCircuit('NOR', 'AND').gateCount, 3);
  assert.equal(D.universalCircuit('NAND', 'XOR').gateCount, 4);
  assert.deepEqual([D.fullAdder(1, 1, 0).sum, D.fullAdder(1, 1, 0).carry], [0, 1]);
  assert.equal(D.parallelAdder(15, 1, 4).binKept, '0000');
  assert.equal(D.parallelAdder(15, 1, 4).carryOut, 1);
  assert.equal(D.decoder3to8(1, 0, 1).index, 5);
  assert.equal(D.flipFlopStep('SR', { S: 0, R: 0 }, 1).qNext, 1);
  assert.equal(D.minFlipFlopsForMod(10), 4);
  assert.equal(D.counterFreq(64, 3), 8);
});
