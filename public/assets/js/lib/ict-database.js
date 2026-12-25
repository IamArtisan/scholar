// Pure functions and fixed teaching datasets for HSC ICT Chapter 6 (Database Management System),
// checked by tests/ict-database.test.mjs.
// Covers: hero ID-card table model, fixed-table SQL query engine (with SQL NULL semantics,
// tie-sorting and empty results), primary/composite/super key validator, 1:1 / 1:N / N:N
// relational model with foreign-key delete protection, linear vs binary search (index race),
// and Caesar cipher shift 0..25. Invalid inputs always return null.
// Works in the browser (window.IctDatabase) and in Node.
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.IctDatabase = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  /* ---------- 1. Hero hook dataset: 5 college ID cards ---------- */
  const HERO_FIELDS = [
    { key: 'roll', label: 'Roll', bn: 'রোল', type: 'INT', width: 58 },
    { key: 'name', label: 'Name', bn: 'নাম', type: 'VARCHAR(30)', width: 88 },
    { key: 'group', label: 'GroupName', bn: 'বিভাগ', type: 'VARCHAR(15)', width: 96 },
    { key: 'gpa', label: 'GPA', bn: 'GPA', type: 'DECIMAL(3,2)', width: 64 },
    { key: 'blood', label: 'Blood', bn: 'রক্তের গ্রুপ', type: 'VARCHAR(3)', width: 66 }
  ];

  const HERO_CARDS = [
    { roll: 101, name: 'Rafiq', group: 'Science', gpa: '5.00', blood: 'A+', x: 18, y: 38, rot: -6 },
    { roll: 102, name: 'Nadia', group: 'Science', gpa: '4.85', blood: 'O+', x: 198, y: 34, rot: 5 },
    { roll: 103, name: 'Tariq', group: 'Commerce', gpa: '4.50', blood: 'B+', x: 42, y: 124, rot: 4 },
    { roll: 104, name: 'Mitu', group: 'Humanities', gpa: '4.75', blood: 'AB+', x: 220, y: 118, rot: -5 },
    { roll: 105, name: 'Sajid', group: 'Science', gpa: '4.50', blood: 'O+', x: 124, y: 192, rot: -3 }
  ];

  /* ---------- 2. Query builder dataset: 12 invented students ---------- */
  const STUDENT_SCHEMA = [
    { key: 'Roll', bn: 'রোল', type: 'number', sqlType: 'INT' },
    { key: 'Name', bn: 'নাম', type: 'text', sqlType: 'VARCHAR(30)' },
    { key: 'GroupName', bn: 'বিভাগ', type: 'text', sqlType: 'VARCHAR(15)' },
    { key: 'GPA', bn: 'GPA', type: 'number', sqlType: 'DECIMAL(3,2)' },
    { key: 'ICT', bn: 'ICT নম্বর', type: 'number', sqlType: 'INT' },
    { key: 'Scholarship', bn: 'বৃত্তি (৳)', type: 'number', sqlType: 'INT' }
  ];

  const STUDENTS = [
    { Roll: 101, Name: 'Rafiq', GroupName: 'Science', GPA: 5.00, ICT: 92, Scholarship: 1500 },
    { Roll: 102, Name: 'Nadia', GroupName: 'Science', GPA: 4.85, ICT: 86, Scholarship: 1000 },
    { Roll: 103, Name: 'Tariq', GroupName: 'Commerce', GPA: 4.50, ICT: 78, Scholarship: 0 },
    { Roll: 104, Name: 'Mitu', GroupName: 'Humanities', GPA: 4.75, ICT: 84, Scholarship: 1000 },
    { Roll: 105, Name: 'Sajid', GroupName: 'Science', GPA: 4.50, ICT: 74, Scholarship: null },
    { Roll: 106, Name: 'Farhana', GroupName: 'Science', GPA: 5.00, ICT: 95, Scholarship: 1500 },
    { Roll: 107, Name: 'Imran', GroupName: 'Commerce', GPA: 4.20, ICT: 68, Scholarship: 0 },
    { Roll: 108, Name: 'Tasnim', GroupName: 'Humanities', GPA: 4.75, ICT: 88, Scholarship: 1000 },
    { Roll: 109, Name: 'Nabil', GroupName: 'Commerce', GPA: 3.90, ICT: 62, Scholarship: null },
    { Roll: 110, Name: 'Sumaiya', GroupName: 'Science', GPA: 4.60, ICT: 81, Scholarship: 1000 },
    { Roll: 111, Name: 'Arif', GroupName: 'Commerce', GPA: 4.50, ICT: 74, Scholarship: 0 },
    { Roll: 112, Name: 'Lamia', GroupName: 'Humanities', GPA: 3.75, ICT: 70, Scholarship: null }
  ];

  const STUDENT_COL_MAP = Object.fromEntries(STUDENT_SCHEMA.map(c => [c.key, c]));
  const VALID_OPS = ['ALL', '=', '>', '<', '>=', '<=', '<>', 'IS NULL', 'IS NOT NULL', 'BETWEEN', 'IN'];
  const NUM_ONLY_OPS = new Set(['>', '<', '>=', '<=', 'BETWEEN']);

  function formatSqlValue(colKey, val) {
    const schema = STUDENT_COL_MAP[colKey];
    if (!schema) return null;
    if (schema.type === 'text') return "'" + String(val) + "'";
    const num = Number(val);
    if (!Number.isFinite(num)) return null;
    return colKey === 'GPA' ? num.toFixed(2) : String(num);
  }

  function evalCondition(rowVal, op, targetVal, colType) {
    if (op === 'ALL') return { matched: true, nullSkipped: false };
    if (op === 'IS NULL') return { matched: rowVal === null, nullSkipped: false };
    if (op === 'IS NOT NULL') return { matched: rowVal !== null, nullSkipped: false };
    // SQL three-valued logic: any comparison against NULL yields UNKNOWN (not true).
    if (rowVal === null) return { matched: false, nullSkipped: true };
    if (op === 'BETWEEN') {
      if (colType !== 'number' || !Array.isArray(targetVal) || targetVal.length !== 2) return null;
      const a = Number(rowVal), lo = Number(targetVal[0]), hi = Number(targetVal[1]);
      if (!Number.isFinite(a) || !Number.isFinite(lo) || !Number.isFinite(hi)) return null;
      return { matched: a >= lo - 1e-9 && a <= hi + 1e-9, nullSkipped: false };
    }
    if (op === 'IN') {
      if (!Array.isArray(targetVal) || targetVal.length === 0) return null;
      if (colType === 'text') {
        return { matched: targetVal.some(v => String(rowVal) === String(v)), nullSkipped: false };
      }
      const a = Number(rowVal);
      if (!Number.isFinite(a)) return null;
      return { matched: targetVal.some(v => Math.abs(a - Number(v)) < 1e-9), nullSkipped: false };
    }
    if (colType === 'text') {
      const a = String(rowVal), b = String(targetVal);
      if (op === '=') return { matched: a === b, nullSkipped: false };
      if (op === '<>') return { matched: a !== b, nullSkipped: false };
      return null;
    }
    const a = Number(rowVal), b = Number(targetVal);
    if (!Number.isFinite(a) || !Number.isFinite(b)) return null;
    if (op === '=') return { matched: Math.abs(a - b) < 1e-9, nullSkipped: false };
    if (op === '<>') return { matched: Math.abs(a - b) >= 1e-9, nullSkipped: false };
    if (op === '>') return { matched: a > b + 1e-9, nullSkipped: false };
    if (op === '<') return { matched: a < b - 1e-9, nullSkipped: false };
    if (op === '>=') return { matched: a >= b - 1e-9, nullSkipped: false };
    if (op === '<=') return { matched: a <= b + 1e-9, nullSkipped: false };
    return null;
  }

  function runQuery(opts) {
    if (!opts || typeof opts !== 'object') return null;
    const rawCols = opts.columns;
    let columns;
    let selectAll = false;
    if (rawCols === '*' || (Array.isArray(rawCols) && rawCols.length === 1 && rawCols[0] === '*')) {
      columns = STUDENT_SCHEMA.map(c => c.key);
      selectAll = true;
    } else if (Array.isArray(rawCols) && rawCols.length > 0) {
      const seen = new Set();
      columns = [];
      for (const c of rawCols) {
        if (!STUDENT_COL_MAP[c]) return null;
        if (!seen.has(c)) { seen.add(c); columns.push(c); }
      }
      if (columns.length === STUDENT_SCHEMA.length && columns.every((c, i) => c === STUDENT_SCHEMA[i].key)) {
        selectAll = Boolean(opts.preferStar);
      }
    } else {
      return null;
    }

    const whereOp = opts.whereOp || 'ALL';
    if (!VALID_OPS.includes(whereOp)) return null;

    let whereCol = null;
    let whereVal = opts.whereVal;
    if (whereOp !== 'ALL') {
      whereCol = opts.whereCol;
      if (!STUDENT_COL_MAP[whereCol]) return null;
      const colSchema = STUDENT_COL_MAP[whereCol];
      if (colSchema.type === 'text' && NUM_ONLY_OPS.has(whereOp)) return null;
      if (whereOp === 'BETWEEN') {
        if (!Array.isArray(whereVal) || whereVal.length !== 2) return null;
        const lo = Number(whereVal[0]), hi = Number(whereVal[1]);
        if (!Number.isFinite(lo) || !Number.isFinite(hi) || lo > hi) return null;
        whereVal = [lo, hi];
      } else if (whereOp === 'IN') {
        if (!Array.isArray(whereVal) || whereVal.length === 0 || whereVal.length > 12) return null;
        const cleanList = [];
        for (const item of whereVal) {
          if (item === undefined || item === null || String(item).trim() === '') return null;
          if (colSchema.type === 'number') {
            const n = Number(item);
            if (!Number.isFinite(n)) return null;
            cleanList.push(n);
          } else {
            const s = String(item);
            if (!/^[A-Za-z0-9 _.-]{1,30}$/.test(s)) return null;
            cleanList.push(s);
          }
        }
        whereVal = cleanList;
      } else if (whereOp !== 'IS NULL' && whereOp !== 'IS NOT NULL') {
        if (whereVal === undefined || whereVal === null || String(whereVal).trim() === '') return null;
        if (colSchema.type === 'number') {
          const n = Number(whereVal);
          if (!Number.isFinite(n)) return null;
          whereVal = n;
        } else {
          whereVal = String(whereVal);
          if (!/^[A-Za-z0-9 _.-]{1,30}$/.test(whereVal)) return null;
        }
      }
    }

    const orderBy = opts.orderBy || 'Roll';
    if (!STUDENT_COL_MAP[orderBy]) return null;
    // Standard SQL: with SELECT DISTINCT, ORDER BY may only use a selected column.
    if (opts.distinct && !columns.includes(orderBy)) return null;
    const orderDir = opts.orderDir || 'ASC';
    if (orderDir !== 'ASC' && orderDir !== 'DESC') return null;

    const evaluations = [];
    const matched = [];
    let nullSkippedCount = 0;

    for (const row of STUDENTS) {
      const res = whereOp === 'ALL'
        ? { matched: true, nullSkipped: false }
        : evalCondition(row[whereCol], whereOp, whereVal, STUDENT_COL_MAP[whereCol].type);
      if (!res) return null;
      if (res.nullSkipped) nullSkippedCount++;
      evaluations.push({ roll: row.Roll, matched: res.matched, nullSkipped: res.nullSkipped });
      if (res.matched) matched.push(row);
    }

    // Sort with NULLS LAST and deterministic tie-breaker by primary key (Roll ASC)
    const dir = orderDir === 'ASC' ? 1 : -1;
    const orderType = STUDENT_COL_MAP[orderBy].type;
    const sorted = matched.slice().sort((a, b) => {
      const va = a[orderBy], vb = b[orderBy];
      if (va === null && vb === null) return a.Roll - b.Roll;
      if (va === null) return 1;
      if (vb === null) return -1;
      let cmp = 0;
      if (orderType === 'number') cmp = va - vb;
      else cmp = String(va).localeCompare(String(vb), 'en');
      if (Math.abs(cmp) < 1e-9) return a.Roll - b.Roll;
      return cmp * dir;
    });

    // Detect tie groups on the orderBy column
    const freq = new Map();
    for (const r of sorted) {
      const v = r[orderBy];
      if (v === null) continue;
      const k = orderBy === 'GPA' ? v.toFixed(2) : String(v);
      if (!freq.has(k)) freq.set(k, []);
      freq.get(k).push(r.Roll);
    }
    const tieGroups = [];
    for (const [valStr, rolls] of freq.entries()) {
      if (rolls.length > 1) tieGroups.push({ value: valStr, rolls });
    }

    const nullInSorted = sorted.filter(r => r[orderBy] === null).map(r => r.Roll);

    // Build readable SQL string
    const distinct = Boolean(opts.distinct);
    const selectClause = 'SELECT ' + (distinct ? 'DISTINCT ' : '') + (selectAll ? '*' : columns.join(', '));
    const fromClause = 'FROM Students';
    let whereClause = '';
    if (whereOp !== 'ALL') {
      if (whereOp === 'IS NULL' || whereOp === 'IS NOT NULL') {
        whereClause = 'WHERE ' + whereCol + ' ' + whereOp;
      } else if (whereOp === 'BETWEEN') {
        whereClause = 'WHERE ' + whereCol + ' BETWEEN ' + formatSqlValue(whereCol, whereVal[0]) + ' AND ' + formatSqlValue(whereCol, whereVal[1]);
      } else if (whereOp === 'IN') {
        whereClause = 'WHERE ' + whereCol + ' IN (' + whereVal.map(v => formatSqlValue(whereCol, v)).join(', ') + ')';
      } else {
        whereClause = 'WHERE ' + whereCol + ' ' + whereOp + ' ' + formatSqlValue(whereCol, whereVal);
      }
    }
    // The Roll tie-breaker is written out: without it a real DBMS may return equal rows in any order.
    // SELECT DISTINCT can only sort by selected columns, so Roll is added there only when it is selected.
    const tieBreak = orderBy !== 'Roll' && (!distinct || columns.includes('Roll')) ? ', Roll ASC' : '';
    const orderClause = 'ORDER BY ' + orderBy + ' ' + orderDir + tieBreak;
    const sqlParts = [selectClause, fromClause];
    if (whereClause) sqlParts.push(whereClause);
    sqlParts.push(orderClause);
    const sql = sqlParts.join('\n') + ';';

    let projectedRows = sorted.map(r => {
      const out = { _roll: r.Roll };
      for (const c of columns) out[c] = r[c];
      return out;
    });
    const whereMatchedCount = matched.length;
    const whereMatchedRolls = matched.map(r => r.Roll);
    let matchedRolls = sorted.map(r => r.Roll);
    if (distinct) {
      const seenKey = new Set();
      const dedupRows = [];
      const dedupRolls = [];
      for (const row of projectedRows) {
        const key = columns.map(c => (row[c] === null ? '__NULL__' : String(row[c]))).join('|');
        if (!seenKey.has(key)) {
          seenKey.add(key);
          dedupRows.push(row);
          dedupRolls.push(row._roll);
        }
      }
      projectedRows = dedupRows;
      matchedRolls = dedupRolls;
    }

    return {
      sql,
      distinct,
      selectAll,
      columns,
      whereCol,
      whereOp,
      whereVal: whereOp === 'ALL' || whereOp === 'IS NULL' || whereOp === 'IS NOT NULL' ? null : whereVal,
      orderBy,
      orderDir,
      totalRows: STUDENTS.length,
      whereMatchedCount,
      whereMatchedRolls,
      matchedCount: projectedRows.length,
      nullSkippedCount,
      nullInSorted,
      tieGroups,
      evaluations,
      matchedRolls,
      rows: projectedRows
    };
  }

  /* ---------- 3. Key Finder dataset & validator ---------- */
  const KEY_COLUMNS = [
    { key: 'RegNo', bn: 'রেজিস্ট্রেশন নং' },
    { key: 'Section', bn: 'শাখা' },
    { key: 'ClassRoll', bn: 'ক্লাস রোল' },
    { key: 'Name', bn: 'নাম' },
    { key: 'Email', bn: 'ইমেইল' }
  ];
  const KEY_COL_SET = new Set(KEY_COLUMNS.map(c => c.key));

  const KEY_ROWS = [
    { RegNo: 'R2401', Section: 'A', ClassRoll: 1, Name: 'Tanvir', Email: 'tanvir1@col.edu' },
    { RegNo: 'R2402', Section: 'A', ClassRoll: 2, Name: 'Raisa', Email: 'raisa2@col.edu' },
    { RegNo: 'R2403', Section: 'A', ClassRoll: 3, Name: 'Tanvir', Email: 'tanvir3@col.edu' },
    { RegNo: 'R2404', Section: 'A', ClassRoll: 4, Name: 'Hasan', Email: null },
    { RegNo: 'R2405', Section: 'B', ClassRoll: 1, Name: 'Tanvir', Email: 'tanvir5@col.edu' },
    { RegNo: 'R2406', Section: 'B', ClassRoll: 2, Name: 'Mehedi', Email: 'mehedi6@col.edu' },
    { RegNo: 'R2407', Section: 'B', ClassRoll: 3, Name: 'Nusrat', Email: 'nusrat7@col.edu' },
    { RegNo: 'R2408', Section: 'B', ClassRoll: 4, Name: 'Raisa', Email: 'raisa8@col.edu' }
  ];

  function analyzeKeySubset(cols) {
    const nullRows = [];
    const bucket = new Map();
    KEY_ROWS.forEach((row, idx) => {
      const vals = cols.map(c => row[c]);
      if (vals.some(v => v === null || v === undefined)) {
        nullRows.push(idx);
        return;
      }
      const tupleKey = vals.join(' | ');
      if (!bucket.has(tupleKey)) bucket.set(tupleKey, []);
      bucket.get(tupleKey).push(idx);
    });
    const duplicateGroups = [];
    const duplicateRows = [];
    for (const [value, rows] of bucket.entries()) {
      if (rows.length > 1) {
        duplicateGroups.push({ value, rows });
        for (const r of rows) duplicateRows.push(r);
      }
    }
    duplicateRows.sort((a, b) => a - b);
    return {
      nullRows,
      duplicateGroups,
      duplicateRows,
      valid: cols.length > 0 && nullRows.length === 0 && duplicateGroups.length === 0
    };
  }

  function checkKey(selectedCols) {
    if (!Array.isArray(selectedCols)) return null;
    const seen = new Set();
    const cols = [];
    for (const c of selectedCols) {
      if (typeof c !== 'string' || !KEY_COL_SET.has(c)) return null;
      if (!seen.has(c)) { seen.add(c); cols.push(c); }
    }
    if (cols.length === 0) {
      return {
        selectedCols: [],
        isComposite: false,
        valid: false,
        isMinimal: false,
        keyType: 'none',
        nullRows: [],
        duplicateRows: [],
        duplicateGroups: [],
        redundantCols: []
      };
    }

    const base = analyzeKeySubset(cols);
    const redundantCols = [];
    if (base.valid && cols.length > 1) {
      for (const c of cols) {
        const without = cols.filter(x => x !== c);
        if (analyzeKeySubset(without).valid) redundantCols.push(c);
      }
    }
    const isMinimal = base.valid && redundantCols.length === 0;
    let keyType = 'invalid';
    if (base.valid) {
      if (isMinimal) keyType = cols.length === 1 ? 'primary' : 'composite';
      else keyType = 'super';
    } else if (base.nullRows.length > 0 && base.duplicateGroups.length > 0) {
      keyType = 'null-and-duplicate';
    } else if (base.nullRows.length > 0) {
      keyType = 'null';
    } else {
      keyType = 'duplicate';
    }

    return {
      selectedCols: cols,
      isComposite: cols.length > 1,
      valid: base.valid,
      isMinimal,
      keyType,
      nullRows: base.nullRows,
      duplicateRows: base.duplicateRows,
      duplicateGroups: base.duplicateGroups,
      redundantCols
    };
  }

  /* ---------- 4. Relation Drawer dataset & foreign-key delete check ---------- */
  const RELATIONS = {
    '1:1': {
      mode: '1:1',
      title: 'এক-থেকে-এক (1:1)',
      leftTitle: 'Student (শিক্ষার্থী)',
      rightTitle: 'IDCard (পরিচয়পত্র)',
      leftPK: 'Roll',
      rightPK: 'CardNo',
      fkNote: 'IDCard.Roll → Student.Roll (FK + UNIQUE)',
      left: [
        { id: '101', label: '101 · Rafiq' },
        { id: '102', label: '102 · Nadia' },
        { id: '103', label: '103 · Tariq' },
        { id: '104', label: '104 · Mitu' }
      ],
      right: [
        { id: 'ID-501', fk: '101', label: 'ID-501 · Roll: 101' },
        { id: 'ID-502', fk: '102', label: 'ID-502 · Roll: 102' },
        { id: 'ID-503', fk: '103', label: 'ID-503 · Roll: 103' },
        { id: 'ID-504', fk: '104', label: 'ID-504 · Roll: 104' }
      ],
      junction: null
    },
    '1:N': {
      mode: '1:N',
      title: 'এক-থেকে-বহু (1:N)',
      leftTitle: 'Class (শ্রেণি)',
      rightTitle: 'Student (শিক্ষার্থী)',
      leftPK: 'ClassID',
      rightPK: 'Roll',
      fkNote: 'Student.ClassID → Class.ClassID (FK)',
      left: [
        { id: 'C11A', label: 'C11A · XI-Science' },
        { id: 'C11B', label: 'C11B · XI-Commerce' },
        { id: 'C12A', label: 'C12A · XII-Science' }
      ],
      right: [
        { id: '101', fk: 'C11A', label: '101 · Rafiq (C11A)' },
        { id: '102', fk: 'C11A', label: '102 · Nadia (C11A)' },
        { id: '105', fk: 'C11A', label: '105 · Sajid (C11A)' },
        { id: '103', fk: 'C11B', label: '103 · Tariq (C11B)' },
        { id: '104', fk: 'C11B', label: '104 · Mitu (C11B)' }
      ],
      junction: null
    },
    'N:N': {
      mode: 'N:N',
      title: 'বহু-থেকে-বহু (N:N)',
      leftTitle: 'Student',
      junctionTitle: 'Enrollment (জাংশন)',
      rightTitle: 'Subject',
      leftPK: 'Roll',
      rightPK: 'SubCode',
      fkNote: 'Enrollment(Roll, SubCode) = দুটি 1:N রিলেশন',
      left: [
        { id: '101', label: '101 · Rafiq' },
        { id: '102', label: '102 · Nadia' },
        { id: '103', label: '103 · Tariq' }
      ],
      junction: [
        { id: 'E1', leftFk: '101', rightFk: 'ICT', label: '101 → ICT' },
        { id: 'E2', leftFk: '101', rightFk: 'PHY', label: '101 → PHY' },
        { id: 'E3', leftFk: '102', rightFk: 'ICT', label: '102 → ICT' },
        { id: 'E4', leftFk: '102', rightFk: 'PHY', label: '102 → PHY' },
        { id: 'E5', leftFk: '103', rightFk: 'ICT', label: '103 → ICT' },
        { id: 'E6', leftFk: '103', rightFk: 'ACC', label: '103 → ACC' }
      ],
      right: [
        { id: 'ICT', label: 'ICT · আইসিটি' },
        { id: 'PHY', label: 'PHY · পদার্থ' },
        { id: 'ACC', label: 'ACC · হিসাব' },
        { id: 'BIO', label: 'BIO · জীববিজ্ঞান' }
      ]
    }
  };

  function relationInspect(mode, side, rowId) {
    const rel = RELATIONS[mode];
    if (!rel) return null;
    if (mode !== 'N:N') {
      if (side !== 'left' && side !== 'right') return null;
      const list = side === 'left' ? rel.left : rel.right;
      const picked = list.find(x => x.id === rowId);
      if (!picked) return null;
      if (side === 'left') {
        const linkedRight = rel.right.filter(r => r.fk === rowId).map(r => r.id);
        return {
          mode,
          side,
          rowId,
          picked,
          linkedLeft: [rowId],
          linkedRight,
          linkedJunction: [],
          deleteAllowed: linkedRight.length === 0,
          blockingTable: linkedRight.length > 0 ? rel.rightTitle : null,
          blockingIds: linkedRight
        };
      }
      return {
        mode,
        side,
        rowId,
        picked,
        linkedLeft: [picked.fk],
        linkedRight: [rowId],
        linkedJunction: [],
        deleteAllowed: true,
        blockingTable: null,
        blockingIds: []
      };
    }

    // N:N with junction table
    if (side !== 'left' && side !== 'right' && side !== 'junction') return null;
    const list = side === 'left' ? rel.left : side === 'right' ? rel.right : rel.junction;
    const picked = list.find(x => x.id === rowId);
    if (!picked) return null;
    if (side === 'left') {
      const jRows = rel.junction.filter(j => j.leftFk === rowId);
      return {
        mode,
        side,
        rowId,
        picked,
        linkedLeft: [rowId],
        linkedJunction: jRows.map(j => j.id),
        linkedRight: [...new Set(jRows.map(j => j.rightFk))],
        deleteAllowed: jRows.length === 0,
        blockingTable: jRows.length > 0 ? rel.junctionTitle : null,
        blockingIds: jRows.map(j => j.label)
      };
    }
    if (side === 'right') {
      const jRows = rel.junction.filter(j => j.rightFk === rowId);
      return {
        mode,
        side,
        rowId,
        picked,
        linkedLeft: [...new Set(jRows.map(j => j.leftFk))],
        linkedJunction: jRows.map(j => j.id),
        linkedRight: [rowId],
        deleteAllowed: jRows.length === 0,
        blockingTable: jRows.length > 0 ? rel.junctionTitle : null,
        blockingIds: jRows.map(j => j.label)
      };
    }
    // junction row itself has no child referencing it
    return {
      mode,
      side,
      rowId,
      picked,
      linkedLeft: [picked.leftFk],
      linkedJunction: [rowId],
      linkedRight: [picked.rightFk],
      deleteAllowed: true,
      blockingTable: null,
      blockingIds: []
    };
  }

  /* ---------- 5. Index Race: Linear search vs Binary search ---------- */
  const MAX_SEARCH_ROWS = 1000000;

  function linearSearch(n, targetPos) {
    if (!Number.isInteger(n) || n < 1 || n > MAX_SEARCH_ROWS) return null;
    if (!Number.isInteger(targetPos) || targetPos < 0 || targetPos > n) return null;
    const found = targetPos >= 1;
    const comparisons = found ? targetPos : n;
    const probes = [];
    if (n <= 2048) {
      for (let i = 1; i <= comparisons; i++) probes.push(i);
    }
    return {
      n,
      targetPos,
      found,
      comparisons,
      worstCase: n,
      probes
    };
  }

  function binarySearch(n, targetPos) {
    if (!Number.isInteger(n) || n < 1 || n > MAX_SEARCH_ROWS) return null;
    if (!Number.isInteger(targetPos) || targetPos < 0 || targetPos > n) return null;
    // targetPos === 0 simulates searching for a missing value greater than all rows (n + 1).
    const target = targetPos === 0 ? n + 1 : targetPos;
    let lo = 1, hi = n;
    const steps = [];
    let found = false;
    while (lo <= hi) {
      const mid = Math.floor((lo + hi) / 2);
      const cmp = mid === target ? '=' : mid < target ? '<' : '>';
      steps.push({ step: steps.length + 1, lo, hi, mid, cmp });
      if (mid === target) { found = true; break; }
      if (mid < target) lo = mid + 1;
      else hi = mid - 1;
    }
    const worstCase = Math.floor(Math.log2(n)) + 1;
    return {
      n,
      targetPos,
      found,
      comparisons: steps.length,
      worstCase,
      steps
    };
  }

  function compareSearches(n, targetPos) {
    const lin = linearSearch(n, targetPos);
    const bin = binarySearch(n, targetPos);
    if (!lin || !bin) return null;
    return {
      n,
      targetPos,
      found: lin.found,
      linear: lin,
      binary: bin,
      savedComparisons: lin.comparisons - bin.comparisons,
      speedup: lin.comparisons / bin.comparisons,
      worstSpeedup: lin.worstCase / bin.worstCase,
      log2n: Math.log2(n)
    };
  }

  /* ---------- 6. Caesar Shift (0..25) ---------- */
  const MAX_CAESAR_LEN = 60;

  function caesarShift(text, shift, mode = 'encrypt') {
    if (typeof text !== 'string' || text.length > MAX_CAESAR_LEN) return null;
    if (!Number.isInteger(shift) || shift < 0 || shift > 25) return null;
    if (mode !== 'encrypt' && mode !== 'decrypt') return null;

    const dir = mode === 'encrypt' ? 1 : -1;
    const chars = Array.from(text);
    const steps = [];
    let output = '';
    let lettersCount = 0;
    let unchangedCount = 0;

    chars.forEach((ch, idx) => {
      const code = ch.codePointAt(0);
      if ((code >= 65 && code <= 90) || (code >= 97 && code <= 122)) {
        const base = code <= 90 ? 65 : 97;
        const pVal = code - base;
        const cVal = ((pVal + dir * shift) % 26 + 26) % 26;
        const out = String.fromCharCode(base + cVal);
        const sign = mode === 'encrypt' ? '+' : '−';
        steps.push({
          index: idx,
          ch,
          out,
          isLetter: true,
          pVal,
          cVal,
          expr: ch + '(' + pVal + ') ' + sign + ' ' + shift + ' ≡ ' + cVal + ' (' + out + ') mod 26'
        });
        output += out;
        lettersCount++;
      } else {
        steps.push({
          index: idx,
          ch,
          out: ch,
          isLetter: false,
          pVal: null,
          cVal: null,
          expr: ch + ' → অপরিবর্তিত'
        });
        output += ch;
        unchangedCount++;
      }
    });

    return {
      input: text,
      output,
      shift,
      mode,
      isIdentity: shift === 0,
      lettersCount,
      unchangedCount,
      steps
    };
  }

  /* ---------- 7. Two-table INNER JOIN helper ---------- */
  function joinStudentClass() {
    const rel = RELATIONS['1:N'];
    const classById = Object.fromEntries(rel.left.map(c => [c.id, c.label.split(' · ')[1] || c.label]));
    return rel.right.map(st => ({
      Roll: Number(st.id),
      Name: (st.label.split(' · ')[1] || '').split(' (')[0],
      ClassID: st.fk,
      ClassName: classById[st.fk] || null
    }));
  }

  /* ---------- 8. ACID Transaction simulator (money transfer with rollback ON/OFF) ---------- */
  function simulateTransfer(balanceA, balanceB, amount, failMidway = false, rollbackOn = true) {
    if (typeof balanceA !== 'number' || !Number.isFinite(balanceA) || balanceA < 0 || balanceA > 1e9) return null;
    if (typeof balanceB !== 'number' || !Number.isFinite(balanceB) || balanceB < 0 || balanceB > 1e9) return null;
    if (typeof amount !== 'number' || !Number.isFinite(amount) || amount <= 0 || amount > 1e9) return null;
    if (typeof failMidway !== 'boolean' || typeof rollbackOn !== 'boolean') return null;

    const initialTotal = balanceA + balanceB;

    // Consistency check (CHECK Balance >= 0): reject transfer exceeding Account A's balance
    if (amount > balanceA) {
      return {
        balanceA,
        balanceB,
        amount,
        failMidway,
        rollbackOn,
        status: 'rejected-consistency',
        afterDebitA: balanceA,
        finalA: balanceA,
        finalB: balanceB,
        initialTotal,
        finalTotal: initialTotal,
        moneyLost: 0,
        acidOk: true,
        violated: [],
        steps: [
          { id: 'begin', ok: true, label: 'BEGIN TRANSACTION' },
          { id: 'check', ok: false, label: 'Consistency বাধা: ব্যালেন্স (' + balanceA + ') < স্থানান্তর (' + amount + ')' },
          { id: 'abort', ok: true, label: 'ROLLBACK — কোনো হিসাব বদলায়নি' }
        ]
      };
    }

    const afterDebitA = balanceA - amount;

    if (!failMidway) {
      const finalB = balanceB + amount;
      return {
        balanceA,
        balanceB,
        amount,
        failMidway,
        rollbackOn,
        status: 'committed',
        afterDebitA,
        finalA: afterDebitA,
        finalB,
        initialTotal,
        finalTotal: afterDebitA + finalB,
        moneyLost: 0,
        acidOk: true,
        violated: [],
        steps: [
          { id: 'begin', ok: true, label: 'BEGIN TRANSACTION' },
          { id: 'debit', ok: true, label: 'ধাপ ১ (Debit): A = ' + balanceA + ' − ' + amount + ' = ' + afterDebitA },
          { id: 'credit', ok: true, label: 'ধাপ ২ (Credit): B = ' + balanceB + ' + ' + amount + ' = ' + finalB },
          { id: 'commit', ok: true, label: 'COMMIT — স্থায়ীভাবে সংরক্ষিত (Durability)' }
        ]
      };
    }

    if (rollbackOn) {
      return {
        balanceA,
        balanceB,
        amount,
        failMidway,
        rollbackOn,
        status: 'rolled-back',
        afterDebitA,
        finalA: balanceA,
        finalB: balanceB,
        initialTotal,
        finalTotal: initialTotal,
        moneyLost: 0,
        acidOk: true,
        violated: [],
        steps: [
          { id: 'begin', ok: true, label: 'BEGIN TRANSACTION' },
          { id: 'debit', ok: true, label: 'ধাপ ১ (Debit): A = ' + balanceA + ' − ' + amount + ' = ' + afterDebitA },
          { id: 'crash', ok: false, label: '⚡ ধাপ ২-এর আগে সিস্টেম ক্র্যাশ!' },
          { id: 'rollback', ok: true, label: '↺ ROLLBACK: A আবার ' + balanceA + ' টাকায় ফেরত (Atomicity)' }
        ]
      };
    }

    // Crash without rollback: Atomicity & Consistency broken!
    return {
      balanceA,
      balanceB,
      amount,
      failMidway,
      rollbackOn,
      status: 'corrupted',
      afterDebitA,
      finalA: afterDebitA,
      finalB: balanceB,
      initialTotal,
      finalTotal: afterDebitA + balanceB,
      moneyLost: amount,
      acidOk: false,
      violated: ['Atomicity', 'Consistency'],
      steps: [
        { id: 'begin', ok: true, label: 'রোলব্যাক ছাড়া লেনদেন শুরু' },
        { id: 'debit', ok: true, label: 'ধাপ ১ (Debit): A = ' + balanceA + ' − ' + amount + ' = ' + afterDebitA },
        { id: 'crash', ok: false, label: '⚡ ধাপ ২-এর আগে সিস্টেম ক্র্যাশ!' },
        { id: 'corrupt', ok: false, label: '⚠ রোলব্যাক নেই: ' + amount + ' টাকা উধাও! মোট টাকা ' + initialTotal + ' → ' + (afterDebitA + balanceB) }
      ]
    };
  }

  /* ---------- 9. Storage size helper for worked examples & CQs ---------- */
  // Estimates fixed-width record size in bytes from an array of byte lengths (e.g. INT=4, VARCHAR=20).
  function recordStorage(fieldBytes, rowCount) {
    if (!Array.isArray(fieldBytes) || !fieldBytes.length) return null;
    if (!fieldBytes.every(b => Number.isInteger(b) && b > 0 && b <= 65535)) return null;
    if (!Number.isInteger(rowCount) || rowCount < 0 || rowCount > 1e9) return null;
    const bytesPerRecord = fieldBytes.reduce((s, b) => s + b, 0);
    const totalBytes = bytesPerRecord * rowCount;
    return {
      bytesPerRecord,
      rowCount,
      totalBytes,
      kilobytesDec: totalBytes / 1000,
      kibibytes: totalBytes / 1024
    };
  }

  return {
    HERO_FIELDS,
    HERO_CARDS,
    STUDENT_SCHEMA,
    STUDENTS,
    VALID_OPS,
    KEY_COLUMNS,
    KEY_ROWS,
    RELATIONS,
    MAX_CAESAR_LEN,
    runQuery,
    checkKey,
    relationInspect,
    linearSearch,
    binarySearch,
    compareSearches,
    caesarShift,
    joinStudentClass,
    simulateTransfer,
    recordStorage
  };
});
