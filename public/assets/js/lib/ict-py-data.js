// Pure functions for Data Structures, Functions and Files in Python (HSC ICT Chapter 5, Part 3).
// Checked by tests/ict-py-data.test.mjs and cross-verified against Python 3.
// Works in the browser (window.IctPyData) and in Node.
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.IctPyData = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const isInt = n => typeof n === 'number' && Number.isSafeInteger(n);
  const isNum = n => typeof n === 'number' && Number.isFinite(n);

  function pyStr(s) {
    const body = String(s).replace(/\\/g, '\\\\').replace(/\n/g, '\\n');
    // Python switches to double quotes when the text holds ' but no "
    if (body.includes("'") && !body.includes('"')) return '"' + body + '"';
    return "'" + body.replace(/'/g, "\\'") + "'";
  }

  // How Python prints a float: 115 is shown as 115.0
  function pyFloat(v) {
    if (!isNum(v)) return 'None';
    return Number.isInteger(v) ? v + '.0' : String(v);
  }

  function pyRepr(v) {
    if (v === null || v === undefined) return 'None';
    if (typeof v === 'boolean') return v ? 'True' : 'False';
    if (typeof v === 'number') return Number.isFinite(v) ? String(v) : 'None';
    if (typeof v === 'string') return pyStr(v);
    if (Array.isArray(v)) return '[' + v.map(pyRepr).join(', ') + ']';
    if (typeof v === 'object') {
      const pairs = Object.keys(v).map(k => pyStr(k) + ': ' + pyRepr(v[k]));
      return '{' + pairs.join(', ') + '}';
    }
    return String(v);
  }

  function pyTupleRepr(items) {
    if (!Array.isArray(items)) return null;
    if (items.length === 0) return '()';
    if (items.length === 1) return '(' + pyRepr(items[0]) + ',)';
    return '(' + items.map(pyRepr).join(', ') + ')';
  }

  /* ---------- 1. Hero hook: positive & negative indexing ---------- */
  function lockerIndex(items, idx) {
    const isStr = typeof items === 'string';
    if ((!Array.isArray(items) && !isStr) || items.length === 0 || !isInt(idx)) return null;
    const n = items.length;
    const actual = idx < 0 ? idx + n : idx;
    if (actual < 0 || actual >= n) {
      return {
        ok: false,
        error: 'IndexError',
        message: (isStr ? 'string' : 'list') + ' index out of range',
        idx,
        length: n,
        minIdx: -n,
        maxIdx: n - 1
      };
    }
    const neg = actual - n;
    return {
      ok: true,
      pos: actual,
      neg,
      value: items[actual],
      length: n,
      isString: isStr
    };
  }

  /* ---------- 2. Exact Python 3 single indexing & slicing ---------- */
  function pyIndex(seq, idx) {
    const isStr = typeof seq === 'string';
    if ((!Array.isArray(seq) && !isStr) || !isInt(idx)) return null;
    const n = seq.length;
    const actual = idx < 0 ? idx + n : idx;
    if (actual < 0 || actual >= n) {
      return {
        ok: false,
        error: 'IndexError',
        message: (isStr ? 'string' : 'list') + ' index out of range',
        idx,
        length: n
      };
    }
    return {
      ok: true,
      index: idx,
      actual,
      neg: actual - n,
      value: seq[actual],
      length: n
    };
  }

  function formatSliceExpr(name, start, stop, step) {
    const s = start === null || start === undefined ? '' : String(start);
    const e = stop === null || stop === undefined ? '' : String(stop);
    const showStep = step !== null && step !== undefined;
    const st = showStep ? ':' + String(step) : '';
    return name + '[' + s + ':' + e + st + ']';
  }

  function pySlice(seq, start, stop, step, varName) {
    const isStr = typeof seq === 'string';
    if (!Array.isArray(seq) && !isStr) return null;
    const okOptInt = v => v === null || v === undefined || isInt(v);
    if (!okOptInt(start) || !okOptInt(stop) || !okOptInt(step)) return null;

    const name = typeof varName === 'string' && varName ? varName : 'data';
    const expr = formatSliceExpr(name, start, stop, step);
    const n = seq.length;
    const st = (step === null || step === undefined) ? 1 : step;

    if (st === 0) {
      return {
        ok: false,
        error: 'ValueError',
        message: 'slice step cannot be zero',
        indices: [],
        result: null,
        length: n,
        expr
      };
    }

    const indices = [];
    let sNorm, eNorm;
    if (st > 0) {
      sNorm = (start === null || start === undefined) ? 0 : (start < 0 ? start + n : start);
      if (sNorm < 0) sNorm = 0;
      if (sNorm > n) sNorm = n;
      eNorm = (stop === null || stop === undefined) ? n : (stop < 0 ? stop + n : stop);
      if (eNorm < 0) eNorm = 0;
      if (eNorm > n) eNorm = n;
      for (let i = sNorm; i < eNorm; i += st) indices.push(i);
    } else {
      sNorm = (start === null || start === undefined) ? n - 1 : (start < 0 ? start + n : start);
      if (sNorm < 0) sNorm = -1;
      if (sNorm >= n) sNorm = n - 1;
      eNorm = (stop === null || stop === undefined) ? -1 : (stop < 0 ? stop + n : stop);
      if (eNorm < -1) eNorm = -1;
      if (eNorm >= n) eNorm = n - 1;
      for (let i = sNorm; i > eNorm; i += st) indices.push(i);
    }

    const outOfBounds =
      (isInt(start) && (start < -n || start > n)) ||
      (isInt(stop) && (stop < -n || stop > n));

    const picked = indices.map(i => seq[i]);
    const result = isStr ? picked.join('') : picked;

    return {
      ok: true,
      isString: isStr,
      indices,
      result,
      resultRepr: pyRepr(result),
      length: n,
      startNorm: sNorm,
      stopNorm: eNorm,
      step: st,
      outOfBounds,
      expr
    };
  }

  /* ---------- 3. List loops, linear search & guarded average ---------- */
  function linearSearch(list, target) {
    if (!Array.isArray(list)) return null;
    const steps = [];
    for (let i = 0; i < list.length; i++) {
      const match = list[i] === target;
      steps.push({ i, value: list[i], match });
      if (match) return { found: true, index: i, comparisons: i + 1, steps };
    }
    return { found: false, index: -1, comparisons: list.length, steps };
  }

  function safeAverage(nums) {
    if (!Array.isArray(nums) || !nums.every(isNum)) return null;
    if (nums.length === 0) {
      return {
        ok: false,
        error: 'ZeroDivisionError',
        message: 'খালি লিস্টের গড় বের করা যায় না (0 দিয়ে ভাগ)',
        count: 0,
        total: 0,
        avg: null
      };
    }
    const total = nums.reduce((s, x) => s + x, 0);
    return { ok: true, count: nums.length, total, avg: total / nums.length };
  }

  /* ---------- 4. List operations vs Tuple immutability ---------- */
  function applyListOp(items, isTuple, op, arg1, arg2) {
    if (!Array.isArray(items) || typeof isTuple !== 'boolean') return null;
    const validOps = ['append', 'insert', 'remove', 'pop', 'set'];
    if (!validOps.includes(op)) return null;

    const varName = isTuple ? 't' : 'nums';
    let code = '';
    if (op === 'append') code = varName + '.append(' + pyRepr(arg1) + ')';
    else if (op === 'insert') code = varName + '.insert(' + arg1 + ', ' + pyRepr(arg2) + ')';
    else if (op === 'remove') code = varName + '.remove(' + pyRepr(arg1) + ')';
    else if (op === 'pop') code = arg1 === null || arg1 === undefined ? varName + '.pop()' : varName + '.pop(' + arg1 + ')';
    else if (op === 'set') code = varName + '[' + arg1 + '] = ' + pyRepr(arg2);

    if (isTuple) {
      if (op === 'set') {
        return {
          ok: false,
          error: 'TypeError',
          message: "'tuple' object does not support item assignment",
          items: items.slice(),
          repr: pyTupleRepr(items),
          code,
          shifted: []
        };
      }
      return {
        ok: false,
        error: 'AttributeError',
        message: "'tuple' object has no attribute '" + op + "'",
        items: items.slice(),
        repr: pyTupleRepr(items),
        code,
        shifted: []
      };
    }

    const next = items.slice();
    if (op === 'append') {
      if (arg1 === undefined) return null;
      next.push(arg1);
      return {
        ok: true,
        op,
        items: next,
        repr: pyRepr(next),
        code,
        highlightIndex: next.length - 1,
        shifted: [],
        shiftDir: 0
      };
    }

    if (op === 'insert') {
      if (!isInt(arg1) || arg2 === undefined) return null;
      const n = next.length;
      const pos = arg1 < 0 ? Math.max(0, n + arg1) : Math.min(n, arg1);
      next.splice(pos, 0, arg2);
      const shifted = [];
      for (let i = pos + 1; i < next.length; i++) shifted.push(i);
      return {
        ok: true,
        op,
        items: next,
        repr: pyRepr(next),
        code,
        highlightIndex: pos,
        shifted,
        shiftDir: 1
      };
    }

    if (op === 'remove') {
      if (arg1 === undefined) return null;
      const idx = next.indexOf(arg1);
      if (idx === -1) {
        return {
          ok: false,
          error: 'ValueError',
          message: 'list.remove(x): x not in list',
          items: items.slice(),
          repr: pyRepr(items),
          code,
          shifted: []
        };
      }
      next.splice(idx, 1);
      const shifted = [];
      for (let i = idx; i < next.length; i++) shifted.push(i);
      return {
        ok: true,
        op,
        items: next,
        repr: pyRepr(next),
        code,
        removedIndex: idx,
        removedValue: arg1,
        shifted,
        shiftDir: -1
      };
    }

    if (op === 'pop') {
      if (arg1 !== null && arg1 !== undefined && !isInt(arg1)) return null;
      if (next.length === 0) {
        return {
          ok: false,
          error: 'IndexError',
          message: 'pop from empty list',
          items: [],
          repr: '[]',
          code,
          shifted: []
        };
      }
      const rawIdx = (arg1 === null || arg1 === undefined) ? next.length - 1 : arg1;
      const pos = rawIdx < 0 ? next.length + rawIdx : rawIdx;
      if (pos < 0 || pos >= next.length) {
        return {
          ok: false,
          error: 'IndexError',
          message: 'pop index out of range',
          items: items.slice(),
          repr: pyRepr(items),
          code,
          shifted: []
        };
      }
      const removedValue = next.splice(pos, 1)[0];
      const shifted = [];
      for (let i = pos; i < next.length; i++) shifted.push(i);
      return {
        ok: true,
        op,
        items: next,
        repr: pyRepr(next),
        code,
        removedIndex: pos,
        removedValue,
        shifted,
        shiftDir: -1
      };
    }

    if (op === 'set') {
      if (!isInt(arg1) || arg2 === undefined) return null;
      const pos = arg1 < 0 ? next.length + arg1 : arg1;
      if (pos < 0 || pos >= next.length) {
        return {
          ok: false,
          error: 'IndexError',
          message: 'list assignment index out of range',
          items: items.slice(),
          repr: pyRepr(items),
          code,
          shifted: []
        };
      }
      const oldValue = next[pos];
      next[pos] = arg2;
      return {
        ok: true,
        op,
        items: next,
        repr: pyRepr(next),
        code,
        highlightIndex: pos,
        oldValue,
        newValue: arg2,
        shifted: [],
        shiftDir: 0
      };
    }

    return null;
  }

  /* ---------- 5. Strings & palindrome ---------- */
  function pyTitle(s) {
    if (typeof s !== 'string') return null;
    let out = '';
    let prevCased = false;
    for (const ch of s) {
      const isAlpha = /[A-Za-z]/.test(ch);
      if (isAlpha) {
        out += prevCased ? ch.toLowerCase() : ch.toUpperCase();
        prevCased = true;
      } else {
        out += ch;
        prevCased = false;
      }
    }
    return out;
  }

  function pyFind(text, sub) {
    if (typeof text !== 'string' || typeof sub !== 'string') return null;
    return text.indexOf(sub);
  }

  function pyCount(text, sub) {
    if (typeof text !== 'string' || typeof sub !== 'string') return null;
    if (sub === '') return text.length + 1;
    let count = 0;
    let pos = 0;
    while (true) {
      const hit = text.indexOf(sub, pos);
      if (hit === -1) break;
      count++;
      pos = hit + sub.length;
    }
    return count;
  }

  function isPalindrome(text) {
    if (typeof text !== 'string') return null;
    const clean = text.replace(/\s+/g, '').toLowerCase();
    const reversed = Array.from(clean).reverse().join('');
    return {
      original: text,
      clean,
      reversed,
      isPalindrome: clean.length > 0 && clean === reversed
    };
  }

  function stringInspect(text) {
    if (typeof text !== 'string') return null;
    const stripped = text.trim();
    return {
      length: text.length,
      upper: text.toUpperCase(),
      lower: text.toLowerCase(),
      title: pyTitle(text),
      stripped,
      reversed: Array.from(text).reverse().join(''),
      words: stripped ? stripped.split(/\s+/) : []
    };
  }

  /* ---------- 6. Dictionary frequency counter & lookup ---------- */
  function frequencyTrace(items) {
    if (!Array.isArray(items) || !items.every(x => typeof x === 'string')) return null;
    const counts = {};
    const steps = [];
    for (let i = 0; i < items.length; i++) {
      const item = items[i];
      const prev = Object.prototype.hasOwnProperty.call(counts, item) ? counts[item] : 0;
      const next = prev + 1;
      counts[item] = next;
      steps.push({
        step: i + 1,
        item,
        prev,
        next,
        snapshot: Object.assign({}, counts),
        snapshotRepr: pyRepr(counts)
      });
    }
    return {
      counts,
      steps,
      total: items.length,
      uniqueCount: Object.keys(counts).length,
      repr: pyRepr(counts)
    };
  }

  function dictLookup(dictObj, key, useGet, defaultVal) {
    if (!dictObj || typeof dictObj !== 'object' || Array.isArray(dictObj) || typeof key !== 'string') return null;
    const found = Object.prototype.hasOwnProperty.call(dictObj, key);
    if (useGet) {
      const def = defaultVal === undefined ? null : defaultVal;
      const val = found ? dictObj[key] : def;
      return {
        ok: true,
        method: 'get',
        key,
        found,
        value: val,
        repr: pyRepr(val),
        code: 'counts.get(' + pyStr(key) + ', ' + pyRepr(def) + ')'
      };
    }
    if (!found) {
      return {
        ok: false,
        method: 'bracket',
        error: 'KeyError',
        key,
        message: 'KeyError: ' + pyStr(key),
        code: 'counts[' + pyStr(key) + ']'
      };
    }
    return {
      ok: true,
      method: 'bracket',
      key,
      found: true,
      value: dictObj[key],
      repr: pyRepr(dictObj[key]),
      code: 'counts[' + pyStr(key) + ']'
    };
  }

  /* ---------- 7. Set operations ---------- */
  function uniqueList(arr) {
    const seen = new Set();
    const out = [];
    for (const x of arr) {
      if (!seen.has(x)) { seen.add(x); out.push(x); }
    }
    return out;
  }

  function setOps(arrA, arrB) {
    if (!Array.isArray(arrA) || !Array.isArray(arrB)) return null;
    const a = uniqueList(arrA);
    const b = uniqueList(arrB);
    const sA = new Set(a);
    const sB = new Set(b);
    return {
      setA: a,
      setB: b,
      union: uniqueList([...a, ...b]),
      intersection: a.filter(x => sB.has(x)),
      diffAB: a.filter(x => !sB.has(x)),
      diffBA: b.filter(x => !sA.has(x))
    };
  }

  /* ---------- 8. Function machine & local/global scope ---------- */
  const FN_PRESETS = {
    calc_vat: {
      id: 'calc_vat',
      label: 'calc_vat(price) — return',
      paramName: 'price',
      argType: 'number',
      min: 0,
      max: 200,
      step: 10,
      defaultArg: 100,
      lines: [
        'def calc_vat(price):',
        '    vat = round(price * 0.15, 2)',
        '    total = round(price + vat, 2)',
        '    return total',
        'bill = calc_vat(ARG)'
      ]
    },
    show_vat: {
      id: 'show_vat',
      label: 'show_vat(price) — print শুধু',
      paramName: 'price',
      argType: 'number',
      min: 0,
      max: 200,
      step: 10,
      defaultArg: 100,
      lines: [
        'def show_vat(price):',
        '    vat = round(price * 0.15, 2)',
        '    total = round(price + vat, 2)',
        '    print(total)',
        'bill = show_vat(ARG)'
      ]
    },
    scope_demo: {
      id: 'scope_demo',
      label: 'scope_demo(x) — লোকাল বনাম গ্লোবাল',
      paramName: 'x',
      argType: 'number',
      min: 0,
      max: 100,
      step: 5,
      defaultArg: 20,
      lines: [
        'bonus = 100  # গ্লোবাল চলক',
        'def scope_demo(x):',
        '    bonus = x * 2  # লোকাল চলক',
        '    res = bonus + 5',
        '    return res',
        'ans = scope_demo(ARG)'
      ]
    },
    safe_avg: {
      id: 'safe_avg',
      label: 'safe_avg(nums) — খালি লিস্ট গার্ড',
      paramName: 'nums',
      argType: 'list',
      choices: [
        { label: '[80, 90, 70]', value: [80, 90, 70] },
        { label: '[64, 76]', value: [64, 76] },
        { label: '[50]', value: [50] },
        { label: '[] (খালি লিস্ট)', value: [] }
      ],
      defaultArg: [80, 90, 70],
      lines: [
        'def safe_avg(nums):',
        '    if len(nums) == 0:',
        '        return None',
        '    return sum(nums) / len(nums)',
        'ans = safe_avg(ARG)'
      ]
    }
  };

  function runFunctionPreset(presetId, arg) {
    const spec = FN_PRESETS[presetId];
    if (!spec) return null;

    if (presetId === 'calc_vat') {
      if (!isNum(arg) || arg < 0 || arg > 200) return null;
      const vat = Number((arg * 0.15).toFixed(2));
      const total = Number((arg + vat).toFixed(2));
      return {
        id: presetId,
        name: 'calc_vat',
        paramName: 'price',
        arg,
        argRepr: pyRepr(arg),
        globalsBefore: {},
        localsDuring: { price: arg, vat, total },
        globalsAfter: { bill: total },
        consoleOut: [],
        returnValue: total,
        returnRepr: pyFloat(total),
        usesReturn: true,
        localNames: ['price', 'vat', 'total'],
        floatNames: ['vat', 'total', 'bill'],
        callExpr: 'bill = calc_vat(' + pyRepr(arg) + ')'
      };
    }

    if (presetId === 'show_vat') {
      if (!isNum(arg) || arg < 0 || arg > 200) return null;
      const vat = Number((arg * 0.15).toFixed(2));
      const total = Number((arg + vat).toFixed(2));
      return {
        id: presetId,
        name: 'show_vat',
        paramName: 'price',
        arg,
        argRepr: pyRepr(arg),
        globalsBefore: {},
        localsDuring: { price: arg, vat, total },
        globalsAfter: { bill: null },
        consoleOut: [pyFloat(total)],
        returnValue: null,
        returnRepr: 'None',
        usesReturn: false,
        localNames: ['price', 'vat', 'total'],
        floatNames: ['vat', 'total', 'bill'],
        callExpr: 'bill = show_vat(' + pyRepr(arg) + ')'
      };
    }

    if (presetId === 'scope_demo') {
      if (!isInt(arg) || arg < 0 || arg > 100) return null;
      const localBonus = arg * 2;
      const res = localBonus + 5;
      return {
        id: presetId,
        name: 'scope_demo',
        paramName: 'x',
        arg,
        argRepr: pyRepr(arg),
        globalsBefore: { bonus: 100 },
        localsDuring: { x: arg, bonus: localBonus, res },
        globalsAfter: { bonus: 100, ans: res },
        consoleOut: [],
        returnValue: res,
        returnRepr: pyRepr(res),
        usesReturn: true,
        localNames: ['x', 'bonus', 'res'],
        floatNames: [],
        callExpr: 'ans = scope_demo(' + pyRepr(arg) + ')'
      };
    }

    if (presetId === 'safe_avg') {
      if (!Array.isArray(arg) || !arg.every(isNum)) return null;
      const check = safeAverage(arg);
      if (!check.ok) {
        return {
          id: presetId,
          name: 'safe_avg',
          paramName: 'nums',
          arg: arg.slice(),
          argRepr: '[]',
          globalsBefore: {},
          localsDuring: { nums: [] },
          globalsAfter: { ans: null },
          consoleOut: [],
          returnValue: null,
          returnRepr: 'None',
          usesReturn: true,
          guardedEmpty: true,
          localNames: ['nums'],
          floatNames: [],
          callExpr: 'ans = safe_avg([])'
        };
      }
      const avg = Number(check.avg.toFixed(2));
      return {
        id: presetId,
        name: 'safe_avg',
        paramName: 'nums',
        arg: arg.slice(),
        argRepr: pyRepr(arg),
        globalsBefore: {},
        localsDuring: { nums: arg.slice() },
        globalsAfter: { ans: avg },
        consoleOut: [],
        returnValue: avg,
        returnRepr: pyFloat(avg),
        usesReturn: true,
        guardedEmpty: false,
        localNames: ['nums'],
        floatNames: ['ans'],
        callExpr: 'ans = safe_avg(' + pyRepr(arg) + ')'
      };
    }

    return null;
  }

  /* ---------- 9. File modes simulator ("w", "a", "r") ---------- */
  function simulateFileOp(state, mode, lines) {
    if (!state || typeof state.exists !== 'boolean' || !Array.isArray(state.lines)) return null;
    if (mode !== 'w' && mode !== 'a' && mode !== 'r') return null;

    const prevLines = state.exists ? state.lines.slice() : [];

    if (mode === 'w') {
      if (!Array.isArray(lines) || !lines.every(x => typeof x === 'string')) return null;
      const nextLines = lines.slice();
      return {
        ok: true,
        mode: 'w',
        overwritten: state.exists && prevLines.length > 0,
        overwrittenCount: prevLines.length,
        writtenCount: nextLines.length,
        prevLines,
        state: { exists: true, lines: nextLines },
        readLines: []
      };
    }

    if (mode === 'a') {
      if (!Array.isArray(lines) || !lines.every(x => typeof x === 'string')) return null;
      const nextLines = prevLines.concat(lines);
      return {
        ok: true,
        mode: 'a',
        overwritten: false,
        overwrittenCount: 0,
        writtenCount: lines.length,
        prevLines,
        state: { exists: true, lines: nextLines },
        readLines: []
      };
    }

    // mode === 'r'
    if (!state.exists) {
      return {
        ok: false,
        mode: 'r',
        error: 'FileNotFoundError',
        message: "[Errno 2] No such file or directory: 'diary.txt'",
        prevLines: [],
        state: { exists: false, lines: [] },
        readLines: []
      };
    }

    const readLines = prevLines.map((raw, i) => ({
      lineNo: i + 1,
      raw,
      cleaned: raw.trim()
    }));
    return {
      ok: true,
      mode: 'r',
      overwritten: false,
      overwrittenCount: 0,
      writtenCount: 0,
      prevLines,
      state: { exists: true, lines: prevLines },
      readLines
    };
  }

  /* ---------- 10. Read -> Clean -> Process -> Output pipeline ---------- */
  function runNumberPipeline(rawLines) {
    if (!Array.isArray(rawLines) || !rawLines.every(x => typeof x === 'string')) return null;
    const cleaned = [];
    let skippedEmpty = 0;
    let total = 0;
    for (const raw of rawLines) {
      const s = raw.trim();
      if (!s) { skippedEmpty++; continue; }
      const n = Number(s);
      if (!Number.isFinite(n)) return null;
      cleaned.push(n);
      total += n;
    }
    const avgRes = safeAverage(cleaned);
    return {
      rawCount: rawLines.length,
      cleaned,
      skippedEmpty,
      count: cleaned.length,
      total,
      average: avgRes.ok ? avgRes.avg : null
    };
  }

  function runKeyValuePipeline(rawLines) {
    if (!Array.isArray(rawLines) || !rawLines.every(x => typeof x === 'string')) return null;
    const totals = {};
    const trace = [];
    for (const raw of rawLines) {
      const s = raw.trim();
      if (!s) continue;
      const parts = s.split(',');
      if (parts.length !== 2) return null;
      const key = parts[0].trim();
      const val = Number(parts[1].trim());
      if (!key || !Number.isFinite(val)) return null;
      totals[key] = (Object.prototype.hasOwnProperty.call(totals, key) ? totals[key] : 0) + val;
      trace.push({ raw: s, key, val, snapshot: Object.assign({}, totals), repr: pyRepr(totals) });
    }
    return { totals, trace, repr: pyRepr(totals) };
  }

  return {
    pyStr,
    pyFloat,
    pyRepr,
    pyTupleRepr,
    lockerIndex,
    pyIndex,
    formatSliceExpr,
    pySlice,
    linearSearch,
    safeAverage,
    applyListOp,
    pyTitle,
    pyFind,
    pyCount,
    isPalindrome,
    stringInspect,
    frequencyTrace,
    dictLookup,
    setOps,
    FN_PRESETS,
    runFunctionPreset,
    simulateFileOp,
    runNumberPipeline,
    runKeyValuePipeline
  };
});
