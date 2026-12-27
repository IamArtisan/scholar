// Unit tests for public/assets/js/lib/ict-world.js:
// Every pure function (normal, boundary, invalid), every number printed in worked examples and CQs,
// and full sweeps over every lab's controls for NaN / Infinity / undefined.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadBrowserScript } from './load.mjs';

const L = loadBrowserScript('public/assets/js/lib/ict-world.js').IctWorld;

test('library loads with all expected exports', () => {
  assert.equal(typeof L, 'object');
  for (const k of [
    'DAY_MOMENTS', 'BIOMETRIC_POINTS', 'BIOMETRIC_PROFILES',
    'biometricScore', 'biometricRates', 'biometricOutcome',
    'armForward', 'armInverse', 'armDistance',
    'complementDNA', 'GENE_PRESETS', 'recombineDNA',
    'NANO_OBJECTS', 'nanoScale', 'nanoRatio', 'ETHICS_ITEMS'
  ]) {
    assert.ok(k in L, `missing export ${k}`);
  }
  assert.equal(L.DAY_MOMENTS.length, 7);
  assert.equal(L.BIOMETRIC_POINTS.length, 12);
  assert.equal(L.ETHICS_ITEMS.length, 8);
});

test('biometricScore: normal, boundary, and invalid inputs', () => {
  const allTrue = Array(12).fill(true);
  const allFalse = Array(12).fill(false);

  const s0 = L.biometricScore(allFalse, 0);
  assert.equal(s0.matched, 0);
  assert.equal(s0.scorePct, 0);
  assert.equal(s0.accepted, true); // 0 >= 0

  const s100 = L.biometricScore(allTrue, 100);
  assert.equal(s100.matched, 12);
  assert.equal(s100.scorePct, 100);
  assert.equal(s100.accepted, true);

  // WE 1.6 & CQ 1 numbers: 8/12 = 66.67%, 4/12 = 33.33%, 5/12 = 41.67%
  const wet = L.BIOMETRIC_PROFILES.find(p => p.id === 'wet').matches;
  const impA = L.BIOMETRIC_PROFILES.find(p => p.id === 'impostorA').matches;
  const rWet75 = L.biometricScore(wet, 75);
  assert.equal(rWet75.matched, 8);
  assert.ok(Math.abs(rWet75.scorePct - 66.6667) < 0.01);
  assert.equal(rWet75.accepted, false);

  const rWet60 = L.biometricScore(wet, 60);
  assert.equal(rWet60.accepted, true);

  const rWet65 = L.biometricScore(wet, 65);
  assert.equal(rWet65.accepted, true);

  const rImpA = L.biometricScore(impA, 60);
  assert.equal(rImpA.matched, 4);
  assert.ok(Math.abs(rImpA.scorePct - 33.3333) < 0.01);
  assert.equal(rImpA.accepted, false);

  // CQ 1 impostor: 5/12 = 41.67%
  const fiveMatch = [true, true, true, true, true, false, false, false, false, false, false, false];
  const rImpCQ = L.biometricScore(fiveMatch, 65);
  assert.ok(Math.abs(rImpCQ.scorePct - 41.6667) < 0.01);
  assert.equal(rImpCQ.accepted, false);

  // Invalid inputs
  assert.equal(L.biometricScore([], 50), null);
  assert.equal(L.biometricScore(allTrue, -1), null);
  assert.equal(L.biometricScore(allTrue, 101), null);
  assert.equal(L.biometricScore(allTrue, NaN), null);
  assert.equal(L.biometricScore([1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0], 50), null);
});

test('biometricRates and biometricOutcome: monotonicity, endpoints, invalid', () => {
  const r0 = L.biometricRates(0);
  assert.equal(r0.farPct, 100);
  assert.equal(r0.frrPct, 0);

  const r100 = L.biometricRates(100);
  assert.equal(r100.farPct, 0);
  assert.equal(r100.frrPct, 100);

  let prevFar = 101, prevFrr = -1;
  for (let t = 0; t <= 100; t++) {
    const r = L.biometricRates(t);
    assert.ok(Number.isFinite(r.farPct) && Number.isFinite(r.frrPct));
    assert.ok(r.farPct <= prevFar + 1e-9, `FAR must not increase at t=${t}`);
    assert.ok(r.frrPct >= prevFrr - 1e-9, `FRR must not decrease at t=${t}`);
    prevFar = r.farPct;
    prevFrr = r.frrPct;
  }

  assert.equal(L.biometricRates(-5), null);
  assert.equal(L.biometricRates(105), null);
  assert.equal(L.biometricRates(Infinity), null);

  assert.equal(L.biometricOutcome(true, true).code, 'TA');
  assert.equal(L.biometricOutcome(true, false).code, 'FR');
  assert.equal(L.biometricOutcome(false, true).code, 'FA');
  assert.equal(L.biometricOutcome(false, false).code, 'TR');
  assert.equal(L.biometricOutcome('yes', true), null);
});

test('robot arm forward & inverse kinematics: WE 1.3, CQ 2, boundaries, invalid', () => {
  // WE 1.3: L1=90, L2=70, theta1=30, theta2=60 -> (77.94, 115), rMax=160, rMin=20
  const we = L.armForward(90, 70, 30, 60);
  assert.equal(we.rMax, 160);
  assert.equal(we.rMin, 20);
  assert.ok(Math.abs(we.x2 - 77.9423) < 0.01);
  assert.ok(Math.abs(we.y2 - 115) < 0.01);

  // WE 1.3 out of reach target (140, 100) -> r = 172.05 > 160
  const weOut = L.armInverse(140, 100, 90, 70);
  assert.equal(weOut.reachable, false);
  assert.equal(weOut.reason, 'too-far');
  assert.ok(Math.abs(weOut.r - 172.0465) < 0.01);

  // CQ 2: L1=80, L2=60, theta1=0, theta2=90 -> (80, 60), r=100; target (120, 90) -> r=150 > 140
  const cq = L.armForward(80, 60, 0, 90);
  assert.ok(Math.abs(cq.x2 - 80) < 1e-6);
  assert.ok(Math.abs(cq.y2 - 60) < 1e-6);
  assert.ok(Math.abs(cq.r - 100) < 1e-6);
  assert.equal(cq.rMax, 140);
  assert.equal(cq.rMin, 20);
  const cqOut = L.armInverse(120, 90, 80, 60);
  assert.equal(cqOut.reachable, false);
  assert.ok(Math.abs(cqOut.r - 150) < 1e-6);

  // Too close target
  const tooClose = L.armInverse(5, 5, 90, 70);
  assert.equal(tooClose.reachable, false);
  assert.equal(tooClose.reason, 'too-close');

  // Round-trip IK -> FK for reachable lab presets
  for (const [tx, ty] of [[95, 95], [-70, 115], [0, 150]]) {
    const ik = L.armInverse(tx, ty, 90, 70);
    assert.equal(ik.reachable, true);
    const fk = L.armForward(90, 70, ik.deg1, ik.deg2);
    assert.ok(L.armDistance(fk.x2, fk.y2, tx, ty) < 1e-5);
  }

  // Invalid inputs
  assert.equal(L.armForward(0, 70, 30, 60), null);
  assert.equal(L.armForward(90, -10, 30, 60), null);
  assert.equal(L.armForward(90, 70, -1, 60), null);
  assert.equal(L.armForward(90, 70, 30, 181), null);
  assert.equal(L.armInverse(NaN, 50, 90, 70), null);
  assert.equal(L.armDistance(0, 0, Infinity, 1), null);

  // Full slider sweep (0..180 step 5) for NaN / Infinity
  for (let t1 = 0; t1 <= 180; t1 += 5) {
    for (let t2 = 0; t2 <= 180; t2 += 5) {
      const f = L.armForward(90, 70, t1, t2);
      assert.ok(Number.isFinite(f.x1) && Number.isFinite(f.y1) && Number.isFinite(f.x2) && Number.isFinite(f.y2));
      assert.ok(f.r >= f.rMin - 1e-6 && f.r <= f.rMax + 1e-6);
    }
  }
});

test('DNA complement and recombinant DNA: WE 1.7, MCQ 15, presets, invalid', () => {
  // WE 1.7: ATGGCCTTA -> TACCGGAAT, GC = 4/9 = 44.44%
  const d = L.complementDNA('ATGGCCTTA');
  assert.equal(d.complement, 'TACCGGAAT');
  assert.equal(d.length, 9);
  assert.ok(Math.abs(d.gcPct - 44.4444) < 0.01);

  // MCQ 15: ATCG -> TAGC
  assert.equal(L.complementDNA('ATCG').complement, 'TAGC');

  // Recombine every preset
  for (const p of L.GENE_PRESETS) {
    const rec = L.recombineDNA('GAATTC', 'CTTAAG', p.gene);
    assert.equal(rec.totalLen, 6 + 6 + p.gene.length);
    assert.equal(rec.sense.length, rec.complement.length);
    assert.ok(Number.isFinite(rec.gcPct));
  }

  // Invalid inputs
  assert.equal(L.complementDNA(''), null);
  assert.equal(L.complementDNA('ATXG'), null);
  assert.equal(L.complementDNA(123), null);
  assert.equal(L.recombineDNA('GAATTC', 'BAD', 'ATCG'), null);
});

test('nanoScale & nanoRatio: WE 1.8, CQ 3, full slider sweep, invalid', () => {
  // WE 1.8: 80 um hair vs 10 nm nanoparticle -> 8000x
  const rWE = L.nanoRatio(80e-6, 10e-9);
  assert.ok(Math.abs(rWE.lengthRatio - 8000) < 1e-6);
  assert.ok(Math.abs(rWE.svRatio - 8000) < 1e-6);

  // CQ 3: 80 um hair vs 20 nm nanoparticle -> 4000x
  const rCQ = L.nanoRatio(80e-6, 20e-9);
  assert.ok(Math.abs(rCQ.lengthRatio - 4000) < 1e-6);
  assert.ok(Math.abs(rCQ.svRatio - 4000) < 1e-6);

  // Boundary values
  const n9 = L.nanoScale(-9);
  assert.ok(Math.abs(n9.nm - 1) < 1e-9);
  assert.equal(n9.inNanoRange, true);

  const n7 = L.nanoScale(-7);
  assert.ok(Math.abs(n7.nm - 100) < 1e-6);
  assert.equal(n7.inNanoRange, true);

  const n0 = L.nanoScale(0);
  assert.equal(n0.meters, 1);
  assert.equal(n0.inNanoRange, false);

  // Sweep entire slider range -9 to 0 step 0.1
  for (let i = -90; i <= 0; i++) {
    const e = i / 10;
    const s = L.nanoScale(e);
    assert.ok(Number.isFinite(s.meters) && Number.isFinite(s.nm) && Number.isFinite(s.svPerMeter) && Number.isFinite(s.ratioToHair));
    assert.ok(s.nearest && typeof s.nearest.name === 'string');
  }

  // Invalid inputs
  assert.equal(L.nanoScale(-9.1), null);
  assert.equal(L.nanoScale(0.1), null);
  assert.equal(L.nanoScale(NaN), null);
  assert.equal(L.nanoRatio(0, 1e-9), null);
  assert.equal(L.nanoRatio(1e-6, -1), null);
});
