// Pure functions for the Loops, Arrays and Functions in C (HSC 2027) lesson, checked by tests/ict-loops.test.mjs.
// Simulates fixed C programs step by step; never evaluates arbitrary code.
// Works in the browser (window.IctLoops) and in Node.
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.IctLoops = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const INT32_MAX = 2147483647;
  const FACTORIAL_INT_MAX_N = 12;

  const isInt = n => typeof n === 'number' && Number.isSafeInteger(n);
  const inRange = (n, lo, hi) => isInt(n) && n >= lo && n <= hi;

  /* ---------- 1. Hero circular track hook ---------- */
  function runnerLaps(start, end, step) {
    if (!inRange(start, 1, 5) || !inRange(end, 1, 10) || !inRange(step, 1, 3)) return null;
    const laps = [];
    const steps = [];
    let i = start;
    let pass = 0;
    steps.push({ phase: 'init', i, pass, cond: null, note: `শুরুতে i = ${i} সেট হলো` });
    while (i <= end) {
      pass++;
      laps.push(i);
      steps.push({ phase: 'cond-true', i, pass, cond: true, note: `শর্ত i <= ${end} সত্য (${i} <= ${end})` });
      steps.push({ phase: 'body', i, pass, cond: true, note: `পাক #${pass} দৌড়াল (বিবে i = ${i})` });
      const next = i + step;
      steps.push({ phase: 'update', i: next, prev: i, pass, cond: true, note: `i += ${step} হয়ে হলো ${next}` });
      i = next;
    }
    steps.push({ phase: 'cond-false', i, pass, cond: false, note: `শর্ত i <= ${end} মিথ্যা (${i} > ${end}) — লুপ শেষ` });
    return { start, end, step, laps, count: laps.length, finalI: i, steps };
  }

  /* ---------- 2. Loop tracer (for, while, do-while) ---------- */
  function traceLoop(type, start, end, step, maxPasses = 50) {
    if (!['for', 'while', 'do-while'].includes(type)) return null;
    if (!inRange(start, -10, 20) || !inRange(end, -10, 20) || !inRange(step, -5, 5)) return null;
    if (!inRange(maxPasses, 1, 200)) return null;

    const up = step >= 0;
    const condOp = up ? '<=' : '>=';
    const condStr = `i ${condOp} ${end}`;
    const check = v => (up ? v <= end : v >= end);
    const updateStr = step === 1 ? 'i++'
      : step === -1 ? 'i--'
      : step >= 0 ? `i += ${step}`
      : `i -= ${Math.abs(step)}`;

    let codeLines;
    if (type === 'for') {
      codeLines = [
        `for (int i = ${start}; ${condStr}; ${updateStr}) {`,
        `    printf("%d ", i);`,
        `}`
      ];
    } else if (type === 'while') {
      codeLines = [
        `int i = ${start};`,
        `while (${condStr}) {`,
        `    printf("%d ", i);`,
        `    ${updateStr};`,
        `}`
      ];
    } else {
      codeLines = [
        `int i = ${start};`,
        `do {`,
        `    printf("%d ", i);`,
        `    ${updateStr};`,
        `} while (${condStr});`
      ];
    }

    const steps = [];
    const outputs = [];
    let i = start;
    let passes = 0;
    let truncated = false;
    let reason = '';

    if (type === 'for') {
      steps.push({ stepNo: steps.length + 1, line: 0, i, cond: 'শুরু', output: '—', note: `ইনিশিয়ালাইজেশন: i = ${start}`, isEnd: false });
      while (check(i)) {
        if (passes >= maxPasses) {
          truncated = true;
          reason = step === 0
            ? `step = 0 হওয়ায় i কখনো বদলায় না (${i} থেকে যায়); তাই লুপটি অসীম। নিরাপত্তার জন্য ${maxPasses} বার পরে থামানো হয়েছে।`
            : `শর্ত (${condStr}) প্রতিবারই সত্য থেকে যাচ্ছে; ${maxPasses} বার পরে থামানো হয়েছে।`;
          break;
        }
        passes++;
        outputs.push(i);
        steps.push({
          stepNo: steps.length + 1,
          line: 1,
          i,
          cond: `${i} ${condOp} ${end} (সত্য)`,
          output: String(i),
          note: `ধাপ ${passes}: শর্ত সত্য, printf ছাপল ${i}; এরপর ${updateStr} → ${i + step}`,
          isEnd: false
        });
        i += step;
      }
      if (!truncated) {
        steps.push({
          stepNo: steps.length + 1,
          line: 2,
          i,
          cond: `${i} ${condOp} ${end} (মিথ্যা)`,
          output: '—',
          note: `শর্ত মিথ্যা, for লুপ শেষ।`,
          isEnd: true
        });
      }
    } else if (type === 'while') {
      steps.push({ stepNo: steps.length + 1, line: 0, i, cond: 'শুরু', output: '—', note: `লুপের আগে i = ${start}`, isEnd: false });
      while (check(i)) {
        if (passes >= maxPasses) {
          truncated = true;
          reason = step === 0
            ? `step = 0 হওয়ায় i কখনো বদলায় না (${i} থেকে যায়); তাই while লুপটি অসীম। ${maxPasses} বার পরে থামানো হয়েছে।`
            : `শর্ত (${condStr}) প্রতিবারই সত্য থেকে যাচ্ছে; ${maxPasses} বার পরে থামানো হয়েছে।`;
          break;
        }
        passes++;
        outputs.push(i);
        steps.push({
          stepNo: steps.length + 1,
          line: 2,
          i,
          cond: `${i} ${condOp} ${end} (সত্য)`,
          output: String(i),
          note: `ধাপ ${passes}: শর্ত সত্য, ছাপল ${i}; এরপর ${updateStr} → ${i + step}`,
          isEnd: false
        });
        i += step;
      }
      if (!truncated) {
        steps.push({
          stepNo: steps.length + 1,
          line: 4,
          i,
          cond: `${i} ${condOp} ${end} (মিথ্যা)`,
          output: '—',
          note: `শর্ত মিথ্যা, while লুপ শেষ।`,
          isEnd: true
        });
      }
    } else {
      // do-while: body runs at least once before checking condition
      steps.push({ stepNo: steps.length + 1, line: 0, i, cond: 'শুরু', output: '—', note: `লুপের আগে i = ${start} (do-while আগে বডি চালায়)`, isEnd: false });
      while (true) {
        if (passes >= maxPasses) {
          truncated = true;
          reason = step === 0
            ? `step = 0 হওয়ায় i কখনো বদলায় না (${i} থেকে যায়); তাই do-while লুপটি অসীম। ${maxPasses} বার পরে থামানো হয়েছে।`
            : `শর্ত (${condStr}) প্রতিবারই সত্য থেকে যাচ্ছে; ${maxPasses} বার পরে থামানো হয়েছে।`;
          break;
        }
        passes++;
        outputs.push(i);
        const nextI = i + step;
        const cont = check(nextI);
        steps.push({
          stepNo: steps.length + 1,
          line: 2,
          i,
          cond: `শেষে ${nextI} ${condOp} ${end} (${cont ? 'সত্য' : 'মিথ্যা'})`,
          output: String(i),
          note: `ধাপ ${passes}: বডি ছাপল ${i}, ${updateStr} → ${nextI}; শেষে শর্ত ${cont ? 'সত্য' : 'মিথ্যা'}`,
          isEnd: false
        });
        i = nextI;
        if (!cont) break;
      }
      if (!truncated) {
        steps.push({
          stepNo: steps.length + 1,
          line: 4,
          i,
          cond: `${i} ${condOp} ${end} (মিথ্যা)`,
          output: '—',
          note: `শেষের শর্ত মিথ্যা, do-while লুপ শেষ।`,
          isEnd: true
        });
      }
    }

    if (truncated) {
      steps.push({
        stepNo: steps.length + 1,
        line: codeLines.length - 1,
        i,
        cond: 'থামানো হয়েছে',
        output: '—',
        note: reason,
        isEnd: true
      });
    }

    return { type, start, end, step, condStr, updateStr, codeLines, steps, outputs, passes, finalI: i, truncated, reason };
  }

  /* ---------- 3. break / continue tracer ---------- */
  function traceControl(mode, n, target) {
    if (!['break', 'continue'].includes(mode)) return null;
    if (!inRange(n, 1, 20) || !inRange(target, 1, 20)) return null;
    const outputs = [];
    const steps = [];
    for (let i = 1; i <= n; i++) {
      if (i === target) {
        if (mode === 'break') {
          steps.push({ i, action: 'break', printed: false });
          break;
        } else {
          steps.push({ i, action: 'continue', printed: false });
          continue;
        }
      }
      outputs.push(i);
      steps.push({ i, action: 'print', printed: true });
    }
    return { mode, n, target, outputs, steps };
  }

  /* ---------- 4. Series machine ---------- */
  function series(kind, n) {
    if (!['sum', 'squares', 'odd', 'factorial'].includes(kind)) return null;
    if (kind === 'factorial') {
      if (!inRange(n, 0, FACTORIAL_INT_MAX_N)) return null;
      const terms = [];
      const steps = [];
      let fact = 1;
      for (let i = 1; i <= n; i++) {
        terms.push(i);
        fact *= i;
        steps.push({ i, term: i, acc: fact });
      }
      return {
        kind,
        n,
        terms,
        steps,
        total: fact,
        initVal: 1,
        formula: 'n! = 1 × 2 × … × n (0! = 1)'
      };
    }

    if (!inRange(n, 0, 20)) return null;
    const terms = [];
    const steps = [];
    let sum = 0;
    for (let i = 1; i <= n; i++) {
      const term = kind === 'sum' ? i : kind === 'squares' ? i * i : 2 * i - 1;
      terms.push(term);
      sum += term;
      steps.push({ i, term, acc: sum });
    }
    const formula = kind === 'sum'
      ? 'S = n(n + 1) / 2'
      : kind === 'squares'
      ? 'S = n(n + 1)(2n + 1) / 6'
      : 'S = n²';
    return { kind, n, terms, steps, total: sum, initVal: 0, formula };
  }

  /* ---------- 5. GCD & LCM (Euclid), Prime, Fibonacci ---------- */
  function gcdLcm(a, b) {
    if (!inRange(a, 1, 1000000) || !inRange(b, 1, 1000000)) return null;
    const steps = [];
    let x = a, y = b;
    while (y !== 0) {
      const r = x % y;
      steps.push({ a: x, b: y, q: Math.trunc(x / y), r });
      x = y;
      y = r;
    }
    const gcd = x;
    const lcm = (a / gcd) * b;
    return { a, b, gcd, lcm, steps };
  }

  function isPrime(n) {
    if (!inRange(n, 0, 1000000)) return null;
    if (n <= 1) return { n, prime: false, divisor: null, checkedTo: 0, reason: n === 1 ? '১ মৌলিক নয় (এর মাত্র ১টি উৎপাদক)' : '০ মৌলিক নয়' };
    const limit = Math.floor(Math.sqrt(n));
    for (let i = 2; i <= limit; i++) {
      if (n % i === 0) return { n, prime: false, divisor: i, checkedTo: i, reason: `${i} দিয়ে নিঃশেষে বিভাজ্য` };
    }
    return { n, prime: true, divisor: null, checkedTo: limit, reason: `2 থেকে ${limit} পর্যন্ত কোনো ভাজক নেই` };
  }

  function fibonacci(n) {
    if (!inRange(n, 0, 30)) return null;
    const terms = [];
    let a = 0, b = 1;
    for (let i = 0; i < n; i++) {
      terms.push(a);
      const next = a + b;
      a = b;
      b = next;
    }
    return { n, terms };
  }

  /* ---------- 6. Star patterns (nested loops) ---------- */
  function starPattern(shape, rows) {
    if (!['left', 'inverted', 'pyramid'].includes(shape)) return null;
    if (!inRange(rows, 1, 8)) return null;
    const lines = [];
    const rowMeta = [];
    let totalStars = 0;
    for (let r = 1; r <= rows; r++) {
      let spaces = 0, stars = 0;
      if (shape === 'left') {
        spaces = 0;
        stars = r;
      } else if (shape === 'inverted') {
        spaces = 0;
        stars = rows - r + 1;
      } else {
        spaces = rows - r;
        stars = 2 * r - 1;
      }
      totalStars += stars;
      rowMeta.push({ r, spaces, stars });
      lines.push(' '.repeat(spaces) + '*'.repeat(stars));
    }
    let codeLines;
    if (shape === 'left') {
      codeLines = [
        `for (int r = 1; r <= ${rows}; r++) {`,
        `    for (int c = 1; c <= r; c++) printf("*");`,
        `    printf("\\n");`,
        `}`
      ];
    } else if (shape === 'inverted') {
      codeLines = [
        `for (int r = 1; r <= ${rows}; r++) {`,
        `    for (int c = 1; c <= ${rows} - r + 1; c++) printf("*");`,
        `    printf("\\n");`,
        `}`
      ];
    } else {
      codeLines = [
        `for (int r = 1; r <= ${rows}; r++) {`,
        `    for (int s = 1; s <= ${rows} - r; s++) printf(" ");`,
        `    for (int c = 1; c <= 2 * r - 1; c++) printf("*");`,
        `    printf("\\n");`,
        `}`
      ];
    }
    return { shape, rows, lines, rowMeta, totalStars, codeLines };
  }

  /* ---------- 7. Array operations & Bubble Sort ---------- */
  function arrayAccess(arr, idx) {
    if (!Array.isArray(arr) || arr.length === 0 || !arr.every(isInt)) return null;
    if (!isInt(idx)) return null;
    if (idx < 0 || idx >= arr.length) {
      return { ok: false, index: idx, length: arr.length, validMax: arr.length - 1, value: null };
    }
    return { ok: true, index: idx, length: arr.length, validMax: arr.length - 1, value: arr[idx] };
  }

  function arrayOps(arr, op) {
    if (!Array.isArray(arr) || arr.length < 1 || arr.length > 12 || !arr.every(isInt)) return null;
    if (!['max', 'sum', 'bubble'].includes(op)) return null;
    const data = arr.slice();

    if (op === 'max') {
      let mx = data[0];
      let mxIdx = 0;
      const steps = [{ i: 0, val: data[0], max: mx, maxIdx: 0, updated: true, snapshot: data.slice(), note: `শুরুতে max = a[0] = ${mx}` }];
      for (let i = 1; i < data.length; i++) {
        const updated = data[i] > mx;
        if (updated) { mx = data[i]; mxIdx = i; }
        steps.push({
          i,
          val: data[i],
          max: mx,
          maxIdx: mxIdx,
          updated,
          snapshot: data.slice(),
          note: updated ? `a[${i}] = ${data[i]} > আগের max, তাই নতুন max = ${mx}` : `a[${i}] = ${data[i]} <= ${mx}, max অপরিবর্তিত`
        });
      }
      return { op, input: arr.slice(), result: mx, maxIdx: mxIdx, steps };
    }

    if (op === 'sum') {
      let sum = 0;
      const steps = [];
      for (let i = 0; i < data.length; i++) {
        sum += data[i];
        steps.push({
          i,
          val: data[i],
          sum,
          snapshot: data.slice(),
          note: `sum += a[${i}] (${data[i]}) → sum = ${sum}`
        });
      }
      return { op, input: arr.slice(), result: sum, average: sum / data.length, steps };
    }

    // bubble sort (ascending)
    const a = data.slice();
    const steps = [];
    let comparisons = 0;
    let swaps = 0;
    const n = a.length;
    for (let pass = 0; pass < n - 1; pass++) {
      for (let j = 0; j < n - 1 - pass; j++) {
        comparisons++;
        const left = a[j], right = a[j + 1];
        const swapped = left > right;
        if (swapped) {
          a[j] = right;
          a[j + 1] = left;
          swaps++;
        }
        steps.push({
          pass: pass + 1,
          j,
          j2: j + 1,
          left,
          right,
          swapped,
          sortedTail: n - pass,
          snapshot: a.slice(),
          note: swapped
            ? `পাস ${pass + 1}: a[${j}]=${left} > a[${j + 1}]=${right} → অদলবদল`
            : `পাস ${pass + 1}: a[${j}]=${left} <= a[${j + 1}]=${right} → ঠিক আছে`
        });
      }
    }
    return { op, input: arr.slice(), result: a, comparisons, swaps, steps };
  }

  function matrix2DStats(mat) {
    if (!Array.isArray(mat) || mat.length === 0) return null;
    const cols = Array.isArray(mat[0]) ? mat[0].length : 0;
    if (cols === 0) return null;
    for (const row of mat) {
      if (!Array.isArray(row) || row.length !== cols || !row.every(isInt)) return null;
    }
    const rowSums = mat.map(r => r.reduce((s, v) => s + v, 0));
    const colSums = Array.from({ length: cols }, (_, c) => mat.reduce((s, r) => s + r[c], 0));
    const total = rowSums.reduce((s, v) => s + v, 0);
    return { rows: mat.length, cols, rowSums, colSums, total };
  }

  /* ---------- 8. C Strings ---------- */
  function cStringInfo(str) {
    if (typeof str !== 'string' || str.length > 64) return null;
    for (let i = 0; i < str.length; i++) {
      const code = str.charCodeAt(i);
      if (code === 0 || code > 127) return null; // ASCII printable/control without embedded NUL
    }
    const chars = Array.from(str);
    return {
      str,
      chars,
      withNull: chars.concat(['\\0']),
      length: chars.length,
      bytesWithNull: chars.length + 1,
      reversed: chars.slice().reverse().join('')
    };
  }

  function cStrcmp(a, b) {
    if (typeof a !== 'string' || typeof b !== 'string') return null;
    const len = Math.min(a.length, b.length);
    for (let i = 0; i < len; i++) {
      const diff = a.charCodeAt(i) - b.charCodeAt(i);
      if (diff !== 0) return diff;
    }
    if (a.length === b.length) return 0;
    return a.length > b.length ? a.charCodeAt(len) : -b.charCodeAt(len);
  }

  /* ---------- 9. Function Machine (Call by Value) ---------- */
  function callByValueTrace(mode, x, y) {
    if (!['modify', 'swap'].includes(mode)) return null;
    if (!inRange(x, -20, 20) || !inRange(y, -20, 20)) return null;

    if (mode === 'modify') {
      const res = x * 2 + y;
      const codeLines = [
        `int calc(int a, int k) {`,
        `    a = a * 2 + k;`,
        `    return a;`,
        `}`,
        `// main(): x = ${x}, k = ${y}`,
        `int ans = calc(x, k);`
      ];
      const steps = [
        { line: 4, mainX: x, mainY: y, fnA: null, fnB: null, fnAlive: false, returned: null, title: 'main()-এ শুরু', note: `main()-এ x = ${x}, k = ${y} সংরক্ষিত আছে।` },
        { line: 0, mainX: x, mainY: y, fnA: x, fnB: y, fnAlive: true, returned: null, title: 'মানের কপি পাঠানো', note: `calc(x, k) কল হলে x ও k-এর কপি a = ${x}, k = ${y} নতুন বাক্সে যায়।` },
        { line: 1, mainX: x, mainY: y, fnA: res, fnB: y, fnAlive: true, returned: null, title: 'ফাংশনের ভেতরে পরিবর্তন', note: `a = ${x} * 2 + ${y} = ${res}। খেয়াল করো, main()-এর x এখনো ${x}!` },
        { line: 2, mainX: x, mainY: y, fnA: res, fnB: y, fnAlive: true, returned: res, title: 'মান রিটার্ন', note: `return ${res} মানটি main()-এ ans-এ ফিরে যায়।` },
        { line: 5, mainX: x, mainY: y, fnA: null, fnB: null, fnAlive: false, returned: res, title: 'কল শেষ', note: `calc()-এর লোকাল বাক্স মুছে গেছে। ans = ${res}, কিন্তু main()-এর x এখনো ${x}।` }
      ];
      return { mode, x, y, result: res, codeLines, steps };
    }

    // swap attempt by value
    const codeLines = [
      `void trySwap(int a, int b) {`,
      `    int t = a; a = b; b = t;`,
      `}`,
      `// main(): x = ${x}, y = ${y}`,
      `trySwap(x, y);`
    ];
    const steps = [
      { line: 3, mainX: x, mainY: y, fnA: null, fnB: null, fnAlive: false, returned: null, title: 'main()-এ শুরু', note: `main()-এ x = ${x}, y = ${y} আছে।` },
      { line: 0, mainX: x, mainY: y, fnA: x, fnB: y, fnAlive: true, returned: null, title: 'কপি তৈরি', note: `trySwap(x, y) কল হলে a = ${x}, b = ${y} কপি হয়ে ফাংশনের ফ্রেমে যায়।` },
      { line: 1, mainX: x, mainY: y, fnA: y, fnB: x, fnAlive: true, returned: null, title: 'কপি অদলবদল', note: `ভেতরে a = ${y}, b = ${x} হলো। কিন্তু main()-এর x = ${x}, y = ${y} বদলায়নি!` },
      { line: 4, mainX: x, mainY: y, fnA: null, fnB: null, fnAlive: false, returned: null, title: 'ফাংশন শেষ', note: `a ও b মুছে গেছে। কল বাই ভ্যালু হওয়ায় main()-এ x = ${x}, y = ${y} আগের মতোই!` }
    ];
    return { mode, x, y, result: null, codeLines, steps };
  }

  /* ---------- 10. Recursion (Extra) ---------- */
  function recursionFact(n) {
    if (!inRange(n, 0, FACTORIAL_INT_MAX_N)) return null;
    const calls = [];
    const unwinds = [];
    function go(k) {
      calls.push({ k, isBase: k <= 1 });
      if (k <= 1) {
        unwinds.push({ k, returns: 1, expr: '1 (বেস কেস)' });
        return 1;
      }
      const sub = go(k - 1);
      const val = k * sub;
      unwinds.push({ k, returns: val, expr: `${k} × ${sub} = ${val}` });
      return val;
    }
    const value = go(n);
    return { n, value, calls, unwinds };
  }

  return {
    INT32_MAX,
    FACTORIAL_INT_MAX_N,
    runnerLaps,
    traceLoop,
    traceControl,
    series,
    gcdLcm,
    isPrime,
    fibonacci,
    starPattern,
    arrayAccess,
    arrayOps,
    matrix2DStats,
    cStringInfo,
    cStrcmp,
    callByValueTrace,
    recursionFact
  };
});
