// Unit tests for public/assets/js/lib/ict-database.js: every pure function (normal, boundary,
// invalid), exhaustive sweeps over all lab states and slider ranges (no NaN, Infinity or undefined),
// and verification of every number, SQL query result and answer printed in worked examples,
// creative questions and MCQs on public/hsc/ict/database-management-system/index.html.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { loadBrowserScript, ROOT } from './load.mjs';

const D = loadBrowserScript('public/assets/js/lib/ict-database.js').IctDatabase;
const PAGE = readFileSync(join(ROOT, 'public/hsc/ict/database-management-system/index.html'), 'utf8');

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

test('hero hook dataset: 5 cards × 5 fields, unique rolls, clean values', () => {
  assert.equal(D.HERO_CARDS.length, 5);
  assert.equal(D.HERO_FIELDS.length, 5);
  const rolls = new Set(D.HERO_CARDS.map(c => c.roll));
  assert.equal(rolls.size, 5);
  D.HERO_CARDS.forEach((c, i) => assertClean(c, `HERO_CARDS[${i}]`));
  D.HERO_FIELDS.forEach((f, i) => assertClean(f, `HERO_FIELDS[${i}]`));
});

test('runQuery: exhaustive lab combinations, NULL semantics, tie-sorting, empty result and invalid inputs', () => {
  assert.equal(D.STUDENTS.length, 12);

  // 1. No-WHERE queries across every ORDER BY column and direction
  for (const col of D.STUDENT_SCHEMA.map(c => c.key)) {
    for (const dir of ['ASC', 'DESC']) {
      const r = D.runQuery({ columns: '*', whereOp: 'ALL', orderBy: col, orderDir: dir });
      assertClean(r, `ALL orderBy=${col} ${dir}`);
      assert.equal(r.matchedCount, 12);
      assert.equal(r.nullSkippedCount, 0);
      assert.ok(r.sql.startsWith('SELECT *\nFROM Students\nORDER BY '));
    }
  }

  // 2. Sweep all numeric operators on numeric columns & text operators on GroupName
  const numSamples = {
    Roll: [101, 105, 112, 120],
    GPA: [3.75, 4.50, 4.75, 5.00, 5.50],
    ICT: [62, 74, 85, 95, 99],
    Scholarship: [0, 1000, 1500, 2000]
  };
  for (const [col, vals] of Object.entries(numSamples)) {
    for (const op of ['=', '>', '<', '>=', '<=', '<>']) {
      for (const val of vals) {
        const r = D.runQuery({ columns: ['Roll', 'Name', col], whereCol: col, whereOp: op, whereVal: val, orderBy: col, orderDir: 'DESC' });
        assertClean(r, `${col} ${op} ${val}`);
        assert.ok(r.matchedCount >= 0 && r.matchedCount <= 12);
        // SQL NULL semantics: Scholarship has 3 NULL rows, all skipped on comparisons
        if (col === 'Scholarship') assert.equal(r.nullSkippedCount, 3);
        else assert.equal(r.nullSkippedCount, 0);
      }
    }
    for (const nullOp of ['IS NULL', 'IS NOT NULL']) {
      const r = D.runQuery({ columns: ['Roll', col], whereCol: col, whereOp: nullOp, orderBy: 'Roll', orderDir: 'ASC' });
      assertClean(r, `${col} ${nullOp}`);
      assert.equal(r.nullSkippedCount, 0);
    }
  }
  for (const op of ['=', '<>']) {
    for (const grp of ['Science', 'Commerce', 'Humanities']) {
      const r = D.runQuery({ columns: ['Roll', 'Name', 'GroupName'], whereCol: 'GroupName', whereOp: op, whereVal: grp, orderBy: 'GPA', orderDir: 'DESC' });
      assertClean(r, `GroupName ${op} ${grp}`);
    }
  }

  // 3. Explicit edge cases from ICT-PLAN
  // (a) Query with no result
  const empty = D.runQuery({ columns: ['Roll', 'Name', 'GPA'], whereCol: 'GPA', whereOp: '>', whereVal: 5.00, orderBy: 'Roll', orderDir: 'ASC' });
  assert.equal(empty.matchedCount, 0);
  assert.deepEqual(empty.matchedRolls, []);

  // (b) NULL is not zero
  const schZero = D.runQuery({ columns: ['Roll', 'Name', 'Scholarship'], whereCol: 'Scholarship', whereOp: '=', whereVal: 0, orderBy: 'Roll', orderDir: 'ASC' });
  assert.deepEqual(schZero.matchedRolls, [103, 107, 111]);
  assert.equal(schZero.nullSkippedCount, 3);

  const schNull = D.runQuery({ columns: ['Roll', 'Name', 'Scholarship'], whereCol: 'Scholarship', whereOp: 'IS NULL', orderBy: 'Roll', orderDir: 'ASC' });
  assert.deepEqual(schNull.matchedRolls, [105, 109, 112]);

  const schNeqZero = D.runQuery({ columns: ['Roll', 'Name', 'Scholarship'], whereCol: 'Scholarship', whereOp: '<>', whereVal: 0, orderBy: 'Roll', orderDir: 'ASC' });
  assert.deepEqual(schNeqZero.matchedRolls, [101, 102, 104, 106, 108, 110]);
  assert.equal(schNeqZero.nullSkippedCount, 3);

  const schNotNull = D.runQuery({ columns: ['Roll', 'Name', 'Scholarship'], whereCol: 'Scholarship', whereOp: 'IS NOT NULL', orderBy: 'Roll', orderDir: 'ASC' });
  assert.equal(schNotNull.matchedCount, 9);

  // (c) Equal values when sorting (tie-breaking by Roll ASC)
  const ties = D.runQuery({ columns: ['Roll', 'Name', 'GPA'], whereCol: 'GPA', whereOp: '>=', whereVal: 4.75, orderBy: 'GPA', orderDir: 'DESC' });
  assert.deepEqual(ties.matchedRolls, [101, 106, 102, 104, 108]);
  assert.equal(ties.tieGroups.length, 2);
  assert.deepEqual(ties.tieGroups[0], { value: '5.00', rolls: [101, 106] });
  assert.deepEqual(ties.tieGroups[1], { value: '4.75', rolls: [104, 108] });

  // NULLS LAST when sorting by Scholarship
  const sortSch = D.runQuery({ columns: ['Roll', 'Scholarship'], whereOp: 'ALL', orderBy: 'Scholarship', orderDir: 'ASC' });
  assert.deepEqual(sortSch.matchedRolls.slice(-3), [105, 109, 112]);

  // 4. DISTINCT, BETWEEN, IN queries (and pre-DISTINCT whereMatchedCount / whereMatchedRolls)
  const distGrp = D.runQuery({ columns: ['GroupName'], distinct: true, whereOp: 'ALL', orderBy: 'GroupName', orderDir: 'ASC' });
  assertClean(distGrp, 'DISTINCT GroupName');
  assert.equal(distGrp.whereMatchedCount, 12);
  assert.equal(distGrp.whereMatchedRolls.length, 12);
  assert.equal(distGrp.matchedCount, 3);
  assert.ok(distGrp.sql.startsWith('SELECT DISTINCT GroupName\n'));
  assert.ok(distGrp.sql.endsWith('ORDER BY GroupName ASC;'));
  // SELECT DISTINCT may only sort by a selected column
  assert.equal(D.runQuery({ columns: ['GroupName'], distinct: true, whereOp: 'ALL', orderBy: 'GPA', orderDir: 'DESC' }), null);
  // Ties are broken by Roll, and the SQL shown says so
  assert.ok(D.runQuery({ columns: ['Name', 'GPA'], whereOp: 'ALL', orderBy: 'GPA', orderDir: 'DESC' }).sql.endsWith('ORDER BY GPA DESC, Roll ASC;'));

  const distWhere = D.runQuery({ columns: ['GroupName'], distinct: true, whereCol: 'GPA', whereOp: '>=', whereVal: 4.75, orderBy: 'GroupName', orderDir: 'ASC' });
  assertClean(distWhere, 'DISTINCT GroupName WHERE GPA >= 4.75');
  assert.equal(distWhere.whereMatchedCount, 5);
  assert.deepEqual(distWhere.whereMatchedRolls, [101, 102, 104, 106, 108]);
  assert.equal(distWhere.matchedCount, 2); // Humanities & Science

  const betGpa = D.runQuery({ columns: ['Roll', 'Name', 'GPA'], whereCol: 'GPA', whereOp: 'BETWEEN', whereVal: [4.75, 5.00], orderBy: 'Roll', orderDir: 'ASC' });
  assertClean(betGpa, 'BETWEEN 4.75 AND 5.00');
  assert.deepEqual(betGpa.matchedRolls, [101, 102, 104, 106, 108]);
  assert.ok(betGpa.sql.includes('WHERE GPA BETWEEN 4.75 AND 5.00'));

  const inGrp = D.runQuery({ columns: ['Roll', 'GroupName'], whereCol: 'GroupName', whereOp: 'IN', whereVal: ['Commerce', 'Humanities'], orderBy: 'Roll', orderDir: 'ASC' });
  assertClean(inGrp, 'IN Commerce, Humanities');
  assert.deepEqual(inGrp.matchedRolls, [103, 104, 107, 108, 109, 111, 112]);
  assert.equal(inGrp.matchedCount, 7);
  assert.ok(inGrp.sql.includes("WHERE GroupName IN ('Commerce', 'Humanities')"));

  // 5. Invalid inputs return null (never execute or throw)
  for (const bad of [
    null,
    {},
    { columns: [] },
    { columns: ['Unknown'] },
    { columns: ['Roll'], whereCol: 'GroupName', whereOp: '>', whereVal: 'Science' },
    { columns: ['Roll'], whereCol: 'GroupName', whereOp: 'BETWEEN', whereVal: ['A', 'Z'] },
    { columns: ['Roll'], whereCol: 'GPA', whereOp: 'BETWEEN', whereVal: [5.00, 4.00] },
    { columns: ['Roll'], whereCol: 'GroupName', whereOp: 'IN', whereVal: [] },
    { columns: ['Roll'], whereCol: 'GPA', whereOp: '=', whereVal: '' },
    { columns: ['Roll'], whereCol: 'GPA', whereOp: '=', whereVal: NaN },
    { columns: ['Roll'], whereCol: 'GPA', whereOp: 'LIKE', whereVal: '5' },
    { columns: ['Roll'], whereCol: 'GroupName', whereOp: '=', whereVal: "' OR 1=1 --" },
    { columns: ['Roll'], whereOp: 'ALL', orderBy: 'BadCol', orderDir: 'ASC' },
    { columns: ['Roll'], whereOp: 'ALL', orderBy: 'Roll', orderDir: 'RANDOM' }
  ]) {
    assert.equal(D.runQuery(bad), null);
  }
});

test('checkKey: exhaustive sweep of all 32 column subsets and invalid inputs', () => {
  const cols = D.KEY_COLUMNS.map(c => c.key);
  assert.equal(cols.length, 5);

  let validCount = 0;
  for (let mask = 0; mask < 32; mask++) {
    const subset = cols.filter((_, i) => (mask >> i) & 1);
    const res = D.checkKey(subset);
    assertClean(res, `checkKey(${subset.join(',')})`);
    if (res.valid) validCount++;
    // Any subset containing Email must be invalid because row 3 has Email = null
    if (subset.includes('Email')) {
      assert.equal(res.valid, false);
      assert.deepEqual(res.nullRows, [3]);
    }
  }
  assert.ok(validCount > 0);

  // Specific pedagogical cases
  const pk = D.checkKey(['RegNo']);
  assert.equal(pk.valid, true);
  assert.equal(pk.isMinimal, true);
  assert.equal(pk.keyType, 'primary');

  const comp = D.checkKey(['Section', 'ClassRoll']);
  assert.equal(comp.valid, true);
  assert.equal(comp.isMinimal, true);
  assert.equal(comp.keyType, 'composite');

  const sup = D.checkKey(['RegNo', 'Name']);
  assert.equal(sup.valid, true);
  assert.equal(sup.isMinimal, false);
  assert.equal(sup.keyType, 'super');
  assert.deepEqual(sup.redundantCols, ['Name']);

  const dupName = D.checkKey(['Name']);
  assert.equal(dupName.valid, false);
  assert.equal(dupName.keyType, 'duplicate');
  assert.deepEqual(dupName.duplicateRows, [0, 1, 2, 4, 7]);

  const dupSecName = D.checkKey(['Section', 'Name']);
  assert.equal(dupSecName.valid, false);
  assert.deepEqual(dupSecName.duplicateRows, [0, 2]);

  const dupRollName = D.checkKey(['ClassRoll', 'Name']);
  assert.equal(dupRollName.valid, false);
  assert.deepEqual(dupRollName.duplicateRows, [0, 4]);

  const nullEmail = D.checkKey(['Email']);
  assert.equal(nullEmail.valid, false);
  assert.equal(nullEmail.keyType, 'null');
  assert.deepEqual(nullEmail.nullRows, [3]);
  assert.deepEqual(nullEmail.duplicateRows, []);

  assert.equal(D.checkKey([]).keyType, 'none');

  // Invalid inputs
  for (const bad of [null, 'RegNo', ['NotACol'], [123]]) assert.equal(D.checkKey(bad), null);
});

test('relationInspect: every reachable row in 1:1, 1:N, N:N and foreign-key delete protection', () => {
  for (const mode of ['1:1', '1:N', 'N:N']) {
    const rel = D.RELATIONS[mode];
    for (const r of rel.left) {
      const info = D.relationInspect(mode, 'left', r.id);
      assertClean(info, `${mode} left ${r.id}`);
    }
    for (const r of rel.right) {
      const info = D.relationInspect(mode, 'right', r.id);
      assertClean(info, `${mode} right ${r.id}`);
    }
    if (rel.junction) {
      for (const j of rel.junction) {
        const info = D.relationInspect(mode, 'junction', j.id);
        assertClean(info, `${mode} junction ${j.id}`);
        assert.equal(info.deleteAllowed, true);
      }
    }
  }

  // Delete protection edge cases
  const delC11A = D.relationInspect('1:N', 'left', 'C11A');
  assert.equal(delC11A.deleteAllowed, false);
  assert.deepEqual(delC11A.blockingIds, ['101', '102', '105']);

  const delC12A = D.relationInspect('1:N', 'left', 'C12A');
  assert.equal(delC12A.deleteAllowed, true);
  assert.deepEqual(delC12A.blockingIds, []);

  const delChild = D.relationInspect('1:N', 'right', '101');
  assert.equal(delChild.deleteAllowed, true);

  const delICT = D.relationInspect('N:N', 'right', 'ICT');
  assert.equal(delICT.deleteAllowed, false);
  assert.equal(delICT.blockingIds.length, 3);

  const delBIO = D.relationInspect('N:N', 'right', 'BIO');
  assert.equal(delBIO.deleteAllowed, true);

  const del11Parent = D.relationInspect('1:1', 'left', '101');
  assert.equal(del11Parent.deleteAllowed, false);
  assert.deepEqual(del11Parent.blockingIds, ['ID-501']);

  // Invalid inputs
  assert.equal(D.relationInspect('2:3', 'left', '101'), null);
  assert.equal(D.relationInspect('1:N', 'junction', 'E1'), null);
  assert.equal(D.relationInspect('1:N', 'left', 'NOPE'), null);
  assert.equal(D.relationInspect('N:N', 'middle', 'E1'), null);
});

test('linearSearch, binarySearch, compareSearches: full 8..1024 sweep, exact bounds and invalid inputs', () => {
  // Full slider sweep across 8..1024 for first, mid, last, and missing (0)
  for (let n = 8; n <= 1024; n++) {
    const mid = Math.floor((1 + n) / 2);
    const worstBin = Math.floor(Math.log2(n)) + 1;
    for (const pos of [0, 1, mid, n]) {
      const cmp = D.compareSearches(n, pos);
      assertClean(cmp, `compareSearches(${n}, ${pos})`);
      assert.equal(cmp.linear.comparisons, pos === 0 ? n : pos);
      assert.equal(cmp.binary.worstCase, worstBin);
      assert.ok(cmp.binary.comparisons >= 1 && cmp.binary.comparisons <= worstBin);
      assert.equal(cmp.found, pos > 0);
      if (pos === 0) assert.equal(cmp.binary.comparisons, worstBin);
      if (pos === mid) assert.equal(cmp.binary.comparisons, 1);
    }
  }

  // Exhaustive position sweep on representative sizes
  for (const n of [8, 15, 16, 17, 64]) {
    for (let pos = 0; pos <= n; pos++) {
      const b = D.binarySearch(n, pos);
      assert.equal(b.found, pos > 0);
      assert.ok(b.comparisons <= Math.floor(Math.log2(n)) + 1);
      if (pos > 0) assert.equal(b.steps.at(-1).mid, pos);
    }
  }

  // Exact worst-case power-of-2 benchmarks
  assert.equal(D.binarySearch(8, 0).comparisons, 4);
  assert.equal(D.binarySearch(16, 0).comparisons, 5);
  assert.equal(D.binarySearch(64, 0).comparisons, 7);
  assert.equal(D.binarySearch(256, 0).comparisons, 9);
  assert.equal(D.binarySearch(1024, 0).comparisons, 11);
  assert.equal(D.linearSearch(1024, 0).comparisons, 1024);

  // Invalid inputs
  for (const [n, pos] of [[0, 0], [-8, 1], [1.5, 1], [NaN, 1], [Infinity, 1], [10, -1], [10, 11], [10, 1.5]]) {
    assert.equal(D.linearSearch(n, pos), null);
    assert.equal(D.binarySearch(n, pos), null);
    assert.equal(D.compareSearches(n, pos), null);
  }
});

test('caesarShift: all shifts 0..25, round-trips, longest input, edge cases and invalid inputs', () => {
  const samples = ['', 'DATA', 'ICTDB', 'XYZ', 'ROLL104', 'DHAKA 2026', 'AbCdEfZz!', 'বাংলা ABC 123', 'ABCDEFGHIJKLMNOPQRST', 'A'.repeat(60)];
  for (const text of samples) {
    for (let k = 0; k <= 25; k++) {
      const enc = D.caesarShift(text, k, 'encrypt');
      assertClean(enc, `encrypt(${text.slice(0, 8)}, ${k})`);
      const dec = D.caesarShift(enc.output, k, 'decrypt');
      assertClean(dec, `decrypt(${text.slice(0, 8)}, ${k})`);
      assert.equal(dec.output, text, `round-trip failed for "${text}" k=${k}`);
      if (k === 0) {
        assert.equal(enc.isIdentity, true);
        assert.equal(enc.output, text);
      }
    }
  }

  assert.equal(D.caesarShift('DATA', 3, 'encrypt').output, 'GDWD');
  assert.equal(D.caesarShift('GDWD', 3, 'decrypt').output, 'DATA');
  assert.equal(D.caesarShift('XYZ', 3, 'encrypt').output, 'ABC');
  assert.equal(D.caesarShift('ICTDB', 5, 'encrypt').output, 'NHYIG');
  assert.equal(D.caesarShift('NHYIG', 5, 'decrypt').output, 'ICTDB');
  assert.equal(D.caesarShift('AB', 25, 'encrypt').output, 'ZA');

  // Invalid inputs
  assert.equal(D.caesarShift('DATA', -1, 'encrypt'), null);
  assert.equal(D.caesarShift('DATA', 26, 'encrypt'), null);
  assert.equal(D.caesarShift('DATA', 1.5, 'encrypt'), null);
  assert.equal(D.caesarShift('DATA', 3, 'badmode'), null);
  assert.equal(D.caesarShift(12345, 3, 'encrypt'), null);
  assert.equal(D.caesarShift('A'.repeat(61), 3, 'encrypt'), null);
});

test('joinStudentClass and simulateTransfer (ACID lab): full lab sweep, edge cases and invalid inputs', () => {
  // INNER JOIN of Student and Class (C12A has no students so excluded)
  const joined = D.joinStudentClass();
  assert.equal(joined.length, 5);
  joined.forEach((row, i) => assertClean(row, `joinStudentClass[${i}]`));
  assert.ok(joined.every(r => r.ClassID === 'C11A' || r.ClassID === 'C11B'));
  assert.equal(joined.some(r => r.ClassID === 'C12A'), false);

  // Exhaustive sweep over all ACID lab controls: amount 500..6000 (step 500) × fail × rollback
  for (let amt = 500; amt <= 6000; amt += 500) {
    for (const fail of [false, true]) {
      for (const rb of [false, true]) {
        const res = D.simulateTransfer(5000, 2000, amt, fail, rb);
        assertClean(res, `simulateTransfer(5000,2000,${amt},${fail},${rb})`);
        assert.equal(res.initialTotal, 7000);
        if (amt > 5000) {
          assert.equal(res.status, 'rejected-consistency');
          assert.equal(res.finalA, 5000);
          assert.equal(res.finalB, 2000);
          assert.equal(res.moneyLost, 0);
          assert.equal(res.acidOk, true);
        } else if (!fail) {
          assert.equal(res.status, 'committed');
          assert.equal(res.finalA, 5000 - amt);
          assert.equal(res.finalB, 2000 + amt);
          assert.equal(res.finalTotal, 7000);
          assert.equal(res.moneyLost, 0);
          assert.equal(res.acidOk, true);
        } else if (rb) {
          assert.equal(res.status, 'rolled-back');
          assert.equal(res.finalA, 5000);
          assert.equal(res.finalB, 2000);
          assert.equal(res.finalTotal, 7000);
          assert.equal(res.moneyLost, 0);
          assert.equal(res.acidOk, true);
        } else {
          assert.equal(res.status, 'corrupted');
          assert.equal(res.finalA, 5000 - amt);
          assert.equal(res.finalB, 2000);
          assert.equal(res.finalTotal, 7000 - amt);
          assert.equal(res.moneyLost, amt);
          assert.equal(res.acidOk, false);
          assert.deepEqual(res.violated, ['Atomicity', 'Consistency']);
        }
      }
    }
  }

  // Exact boundary: transferring entire balance (5000) succeeds
  assert.equal(D.simulateTransfer(5000, 2000, 5000, false, true).finalA, 0);
  assert.equal(D.simulateTransfer(5000, 2000, 5000, false, true).finalB, 7000);

  // Invalid inputs return null
  for (const args of [
    [-1, 2000, 500, false, true],
    [5000, -1, 500, false, true],
    [5000, 2000, 0, false, true],
    [5000, 2000, -500, false, true],
    [NaN, 2000, 500, false, true],
    [5000, Infinity, 500, false, true],
    [5000, 2000, 500, 'yes', true],
    [5000, 2000, 500, false, 1]
  ]) {
    assert.equal(D.simulateTransfer(...args), null);
  }
});

test('recordStorage: normal, zero boundary and invalid inputs', () => {
  const r = D.recordStorage([4, 30, 10, 4], 500);
  assertClean(r, 'recordStorage ex1');
  assert.equal(r.bytesPerRecord, 48);
  assert.equal(r.totalBytes, 24000);
  assert.equal(r.kilobytesDec, 24);
  assert.ok(Math.abs(r.kibibytes - 23.4375) < 1e-9);

  assert.equal(D.recordStorage([4, 8], 0).totalBytes, 0);
  for (const bad of [[[], 10], [[0, 4], 10], [[-2, 4], 10], [[4], -1], [[4], 1.5]]) {
    assert.equal(D.recordStorage(bad[0], bad[1]), null);
  }
});

test('every worked example, creative question and numeric MCQ printed on the page is verified', () => {
  // Ex 1: 4+30+10+4 = 48 bytes × 500 = 24000 bytes = 24 KB ≈ 23.44 KiB
  const ex1 = D.recordStorage([4, 30, 10, 4], 500);
  assert.equal(ex1.bytesPerRecord, 48);
  assert.equal(ex1.totalBytes, 24000);
  assert.equal(ex1.kilobytesDec, 24);
  assert.equal(ex1.kibibytes.toFixed(2), '23.44');
  printed('48', '24000', '24 KB', '23.44 KiB');

  // Ex 3: Key Finder answers
  assert.equal(D.checkKey(['RegNo']).keyType, 'primary');
  assert.equal(D.checkKey(['Section', 'ClassRoll']).keyType, 'composite');
  assert.equal(D.checkKey(['Email']).keyType, 'null');
  printed('RegNo', '(Section, ClassRoll)', 'R2404');

  // Ex 5: N:N Enrollment delete protection for ICT (3 blocking rows)
  assert.equal(D.relationInspect('N:N', 'right', 'ICT').blockingIds.length, 3);
  printed('Enrollment(Roll, SubCode)', 'ICT');

  // Ex 8: Students GPA >= 4.75 ORDER BY GPA DESC -> 5 rows: 101, 106, 102, 104, 108
  const ex8 = D.runQuery({ columns: ['Roll', 'Name', 'GPA'], whereCol: 'GPA', whereOp: '>=', whereVal: 4.75, orderBy: 'GPA', orderDir: 'DESC' });
  assert.deepEqual(ex8.matchedRolls, [101, 106, 102, 104, 108]);
  printed('(101, Rafiq, 5.00)', '(106, Farhana, 5.00)', '(102, Nadia, 4.85)', '(104, Mitu, 4.75)', '(108, Tasnim, 4.75)');

  // Ex 9: Scholarship = 0 (103, 107, 111), IS NULL (105, 109, 112), GPA > 5.00 (0 rows)
  assert.deepEqual(D.runQuery({ columns: ['Roll'], whereCol: 'Scholarship', whereOp: '=', whereVal: 0, orderBy: 'Roll', orderDir: 'ASC' }).matchedRolls, [103, 107, 111]);
  assert.deepEqual(D.runQuery({ columns: ['Roll'], whereCol: 'Scholarship', whereOp: 'IS NULL', orderBy: 'Roll', orderDir: 'ASC' }).matchedRolls, [105, 109, 112]);
  assert.equal(D.runQuery({ columns: ['Roll'], whereCol: 'GPA', whereOp: '>', whereVal: 5.00, orderBy: 'Roll', orderDir: 'ASC' }).matchedCount, 0);
  printed('103, 107, 111', '105, 109, 112');

  // Ex 10: DISTINCT GroupName (3), BETWEEN 4.75..5.00 (5), IN Commerce/Humanities (7), INNER JOIN (5)
  assert.equal(D.runQuery({ columns: ['GroupName'], distinct: true, whereOp: 'ALL', orderBy: 'GroupName', orderDir: 'ASC' }).matchedCount, 3);
  assert.equal(D.runQuery({ columns: ['Roll'], whereCol: 'GPA', whereOp: 'BETWEEN', whereVal: [4.75, 5.00], orderBy: 'Roll', orderDir: 'ASC' }).matchedCount, 5);
  assert.equal(D.runQuery({ columns: ['Roll'], whereCol: 'GroupName', whereOp: 'IN', whereVal: ['Commerce', 'Humanities'], orderBy: 'Roll', orderDir: 'ASC' }).matchedCount, 7);
  assert.equal(D.joinStudentClass().length, 5);
  printed('GPA BETWEEN 4.75 AND 5.00', 'INNER JOIN', 'C12A');

  // Ex 11 & CQ 3: 1024 rows -> linear 1024, binary 11, ratio 93.09, saved 1013
  const ex11 = D.compareSearches(1024, 0);
  assert.equal(ex11.linear.comparisons, 1024);
  assert.equal(ex11.binary.comparisons, 11);
  assert.equal(ex11.savedComparisons, 1013);
  assert.equal(ex11.speedup.toFixed(2), '93.09');
  printed('1024', '11', '93.09', '1013');

  // Ex 12: ACID transfer 5000/2000, amount 1500 crash (ON: 5000/2000 total 7000; OFF: 3500/2000 total 5500, 1500 lost) & 5500 rejected
  const ex12On = D.simulateTransfer(5000, 2000, 1500, true, true);
  assert.equal(ex12On.finalA, 5000);
  assert.equal(ex12On.finalTotal, 7000);
  const ex12Off = D.simulateTransfer(5000, 2000, 1500, true, false);
  assert.equal(ex12Off.finalA, 3500);
  assert.equal(ex12Off.finalTotal, 5500);
  assert.equal(ex12Off.moneyLost, 1500);
  const ex12Cons = D.simulateTransfer(5000, 2000, 5500, false, true);
  assert.equal(ex12Cons.status, 'rejected-consistency');
  printed('A=5000, B=2000', 'A=3500, B=2000', '৳1500 নিখোঁজ', 'Consistency');

  // Ex 13: DATA +3 -> GDWD, XYZ +3 -> ABC
  assert.equal(D.caesarShift('DATA', 3, 'encrypt').output, 'GDWD');
  assert.equal(D.caesarShift('XYZ', 3, 'encrypt').output, 'ABC');
  printed('GDWD', 'ABC');

  // CQ 2: 6-row subset (101, 103, 104, 105, 106, 109) with GPA >= 4.50 -> 5 rows: 101, 106, 104, 103, 105
  const cq2Subset = new Set([101, 103, 104, 105, 106, 109]);
  const cq2All = D.runQuery({ columns: ['Roll', 'Name', 'GPA'], whereCol: 'GPA', whereOp: '>=', whereVal: 4.50, orderBy: 'GPA', orderDir: 'DESC' });
  const cq2Filtered = cq2All.matchedRolls.filter(r => cq2Subset.has(r));
  assert.deepEqual(cq2Filtered, [101, 106, 104, 103, 105]);
  const cq2Zero = D.runQuery({ columns: ['Roll'], whereCol: 'Scholarship', whereOp: '=', whereVal: 0, orderBy: 'Roll', orderDir: 'ASC' }).matchedRolls.filter(r => cq2Subset.has(r));
  assert.deepEqual(cq2Zero, [103]);
  const cq2Null = D.runQuery({ columns: ['Roll'], whereCol: 'Scholarship', whereOp: 'IS NULL', orderBy: 'Roll', orderDir: 'ASC' }).matchedRolls.filter(r => cq2Subset.has(r));
  assert.deepEqual(cq2Null, [105, 109]);
  printed('101, 106, 104, 103, 105', 'WHERE Scholarship IS NULL');

  // CQ 4: ICTDB +5 -> NHYIG -> ICTDB
  assert.equal(D.caesarShift('ICTDB', 5, 'encrypt').output, 'NHYIG');
  assert.equal(D.caesarShift('NHYIG', 5, 'decrypt').output, 'ICTDB');
  printed('ICTDB', 'NHYIG');

  // MCQ numeric checks (256 linear = 256, 256 binary = 9, 1024 binary = 11)
  assert.equal(D.linearSearch(256, 0).comparisons, 256);
  assert.equal(D.binarySearch(256, 0).comparisons, 9);
});
