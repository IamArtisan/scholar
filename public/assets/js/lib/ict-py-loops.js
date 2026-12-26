// Pure functions for Conditions and Loops in Python (HSC ICT Chapter 5 Part 2).
// Checked against Python 3 in tests/ict-py-loops.test.mjs.
// Invalid inputs return null; no student code is ever executed.
// Works in the browser (window.IctPyLoops) and in Node.
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.IctPyLoops = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const isInt = n => typeof n === 'number' && Number.isSafeInteger(n);
  const inRange = (n, lo, hi) => isInt(n) && n >= lo && n <= hi;

  function escapeHtml(s) {
    if (typeof s !== 'string' && typeof s !== 'number') return null;
    return String(s)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  /* ---------- 1. range() & Hero Circular Track Runner ---------- */
  const RUNNER_PRESETS = [
    { id: 'zero', labelBn: 'range(n)', titleBn: '0 থেকে n−1 পর্যন্ত', start: 0, step: 1, mode: 'stop' },
    { id: 'one', labelBn: 'range(1, n+1)', titleBn: '1 থেকে n পর্যন্ত', start: 1, step: 1, mode: 'start_stop' },
    { id: 'even', labelBn: 'জোড় ধাপ (+2)', titleBn: '2 করে লাফিয়ে চলা', start: 2, step: 2, mode: 'step' },
    { id: 'rev', labelBn: 'উল্টো গণনা (−1)', titleBn: 'বড় থেকে ছোটর দিকে', start: 0, step: -1, mode: 'rev' }
  ];

  function rangeValues(start, stop, step) {
    if (step === undefined) step = 1;
    if (!isInt(start) || !isInt(stop) || !isInt(step)) return null;
    if (step === 0) {
      return {
        ok: false,
        error: 'ValueError',
        message: 'ValueError: range() arg 3 must not be zero',
        start, stop, step,
        values: [],
        count: 0,
        empty: true,
        expr: 'range(' + start + ', ' + stop + ', 0)'
      };
    }
    const values = [];
    const maxSafe = 500;
    if (step > 0) {
      for (let v = start; v < stop && values.length < maxSafe; v += step) values.push(v);
    } else {
      for (let v = start; v > stop && values.length < maxSafe; v += step) values.push(v);
    }
    const expr = (start === 0 && step === 1)
      ? 'range(' + stop + ')'
      : (step === 1 ? 'range(' + start + ', ' + stop + ')' : 'range(' + start + ', ' + stop + ', ' + step + ')');
    return {
      ok: true,
      error: null,
      message: null,
      start, stop, step,
      values,
      count: values.length,
      empty: values.length === 0,
      expr
    };
  }

  function runnerConfig(presetId, laps) {
    const pre = RUNNER_PRESETS.find(p => p.id === presetId);
    if (!pre || !inRange(laps, 1, 8)) return null;
    let start, stop, step, expr;
    if (pre.mode === 'stop') {
      start = 0; stop = laps; step = 1;
      expr = 'range(' + stop + ')';
    } else if (pre.mode === 'start_stop') {
      start = 1; stop = laps + 1; step = 1;
      expr = 'range(1, ' + stop + ')';
    } else if (pre.mode === 'step') {
      start = 2; stop = 2 * laps + 1; step = 2;
      expr = 'range(2, ' + stop + ', 2)';
    } else {
      start = laps; stop = 0; step = -1;
      expr = 'range(' + start + ', 0, -1)';
    }
    const r = rangeValues(start, stop, step);
    const codeLines = [
      'for i in ' + expr + ':',
      '    print("পাক", i)'
    ];
    return {
      presetId: pre.id,
      labelBn: pre.labelBn,
      titleBn: pre.titleBn,
      start, stop, step,
      expr,
      values: r.values,
      totalLaps: r.values.length,
      codeLines
    };
  }

  // progress in [0, totalLaps]: fractional lap position (0 = before lap 1, k = just finished lap k, totalLaps = done)
  function runnerState(presetId, laps, progress) {
    const cfg = runnerConfig(presetId, laps);
    if (!cfg || typeof progress !== 'number' || !Number.isFinite(progress)) return null;
    const clamped = Math.max(0, Math.min(cfg.totalLaps, progress));
    const started = clamped > 0;
    const finished = clamped >= cfg.totalLaps;
    const completedCount = Math.floor(clamped);
    const activeIdx = !started ? 0 : Math.min(cfg.totalLaps - 1, Math.ceil(clamped) - 1);
    const rawFrac = clamped - Math.floor(clamped);
    // When on an exact integer > 0, the runner has just completed that lap (back at start/finish line = 1 full circle)
    const lapFrac = !started ? 0 : (rawFrac === 0 ? 1 : rawFrac);
    // Angle starts at top (-90 deg) and moves clockwise
    const angleRad = -Math.PI / 2 + (lapFrac % 1) * 2 * Math.PI;
    const bib = cfg.values[activeIdx];
    const printedSoFar = started ? cfg.values.slice(0, activeIdx + 1) : [];
    return {
      cfg,
      progress: clamped,
      started,
      finished,
      completedCount,
      activeIdx,
      lapFrac,
      angleRad,
      bib,
      printedSoFar
    };
  }

  /* ---------- 2. Grade Ladder (if / elif / else & Condition Order) ---------- */
  const GRADE_RULES_NORMAL = [
    { min: 80, grade: 'A+', gpa: '5.0', cond: 'marks >= 80', kw: 'if' },
    { min: 70, grade: 'A',  gpa: '4.0', cond: 'marks >= 70', kw: 'elif' },
    { min: 60, grade: 'A-', gpa: '3.5', cond: 'marks >= 60', kw: 'elif' },
    { min: 50, grade: 'B',  gpa: '3.0', cond: 'marks >= 50', kw: 'elif' },
    { min: 40, grade: 'C',  gpa: '2.0', cond: 'marks >= 40', kw: 'elif' },
    { min: 33, grade: 'D',  gpa: '1.0', cond: 'marks >= 33', kw: 'elif' },
    { min: 0,  grade: 'F',  gpa: '0.0', cond: 'else',        kw: 'else' }
  ];

  const GRADE_RULES_SWAPPED = [
    { min: 33, grade: 'D',  gpa: '1.0', cond: 'marks >= 33', kw: 'if' },
    { min: 40, grade: 'C',  gpa: '2.0', cond: 'marks >= 40', kw: 'elif' },
    { min: 50, grade: 'B',  gpa: '3.0', cond: 'marks >= 50', kw: 'elif' },
    { min: 60, grade: 'A-', gpa: '3.5', cond: 'marks >= 60', kw: 'elif' },
    { min: 70, grade: 'A',  gpa: '4.0', cond: 'marks >= 70', kw: 'elif' },
    { min: 80, grade: 'A+', gpa: '5.0', cond: 'marks >= 80', kw: 'elif' },
    { min: 0,  grade: 'F',  gpa: '0.0', cond: 'else',        kw: 'else' }
  ];

  function evalGradeRules(marks, rules) {
    let matched = false;
    let grade = 'F';
    let gpa = '0.0';
    let matchedIdx = rules.length - 1;
    const checks = [];
    for (let i = 0; i < rules.length; i++) {
      const r = rules[i];
      if (matched) {
        checks.push({
          idx: i, kw: r.kw, cond: r.cond, min: r.min, grade: r.grade, gpa: r.gpa,
          status: 'skipped', result: null
        });
      } else if (r.kw === 'else') {
        matched = true;
        grade = r.grade;
        gpa = r.gpa;
        matchedIdx = i;
        checks.push({
          idx: i, kw: r.kw, cond: r.cond, min: r.min, grade: r.grade, gpa: r.gpa,
          status: 'matched', result: true
        });
      } else {
        const ok = marks >= r.min;
        if (ok) {
          matched = true;
          grade = r.grade;
          gpa = r.gpa;
          matchedIdx = i;
          checks.push({
            idx: i, kw: r.kw, cond: r.cond, min: r.min, grade: r.grade, gpa: r.gpa,
            status: 'matched', result: true
          });
        } else {
          checks.push({
            idx: i, kw: r.kw, cond: r.cond, min: r.min, grade: r.grade, gpa: r.gpa,
            status: 'false', result: false
          });
        }
      }
    }
    return { grade, gpa, matchedIdx, checks };
  }

  function evaluateGrade(marks, swapped) {
    if (!inRange(marks, 0, 100)) return null;
    const isSwapped = Boolean(swapped);
    const expected = evalGradeRules(marks, GRADE_RULES_NORMAL);
    const rules = isSwapped ? GRADE_RULES_SWAPPED : GRADE_RULES_NORMAL;
    const actual = evalGradeRules(marks, rules);
    const codeLines = [];
    rules.forEach(r => {
      codeLines.push(r.kw === 'else' ? 'else:' : r.kw + ' ' + r.cond + ':');
      codeLines.push('    print("' + r.grade + '")');
    });
    const checkedCount = actual.checks.filter(c => c.status !== 'skipped').length;
    const skippedCount = actual.checks.filter(c => c.status === 'skipped').length;
    return {
      marks,
      swapped: isSwapped,
      grade: actual.grade,
      gpa: actual.gpa,
      expectedGrade: expected.grade,
      expectedGpa: expected.gpa,
      isBug: actual.grade !== expected.grade,
      matchedIdx: actual.matchedIdx,
      checkedCount,
      skippedCount,
      checks: actual.checks,
      codeLines
    };
  }

  /* ---------- 3. Loop Tracer (for / while, break / continue, 50-pass infinite guard) ---------- */
  const TRACER_MAX_PASSES = 50;

  const TRACER_PRESETS = [
    { id: 'for_basic', labelBn: 'স্বাভাবিক for', kind: 'for', start: 1, stop: 6, step: 1, cmp: '<', continueVal: null, breakVal: null },
    { id: 'for_rev', labelBn: 'উল্টো গণনা (−2)', kind: 'for', start: 10, stop: 0, step: -2, cmp: '>', continueVal: null, breakVal: null },
    { id: 'for_empty', labelBn: 'খালি range', kind: 'for', start: 6, stop: 2, step: 1, cmp: '<', continueVal: null, breakVal: null },
    { id: 'for_zero', labelBn: 'step = 0 ত্রুটি', kind: 'for', start: 1, stop: 5, step: 0, cmp: '<', continueVal: null, breakVal: null },
    { id: 'while_inf', labelBn: 'অসীম while', kind: 'while', start: 1, stop: 5, step: 0, cmp: '<', continueVal: null, breakVal: null },
    { id: 'brk_cont', labelBn: 'break ও continue', kind: 'for', start: 1, stop: 8, step: 1, cmp: '<', continueVal: 3, breakVal: 6 }
  ];

  function traceLoop(opts) {
    if (!opts || typeof opts !== 'object') return null;
    const kind = opts.kind;
    if (kind !== 'for' && kind !== 'while') return null;
    const start = opts.start;
    const stop = opts.stop;
    const step = opts.step;
    if (!inRange(start, -10, 20) || !inRange(stop, -10, 20) || !inRange(step, -5, 5)) return null;

    const continueVal = (opts.continueVal === null || opts.continueVal === undefined || opts.continueVal === '') ? null : opts.continueVal;
    const breakVal = (opts.breakVal === null || opts.breakVal === undefined || opts.breakVal === '') ? null : opts.breakVal;
    if (continueVal !== null && !inRange(continueVal, -10, 20)) return null;
    if (breakVal !== null && !inRange(breakVal, -10, 20)) return null;

    const cmp = (opts.cmp === '<' || opts.cmp === '>') ? opts.cmp : (step < 0 ? '>' : '<');

    if (kind === 'for') {
      const codeLines = ['for i in range(' + start + ', ' + stop + ', ' + step + '):'];
      let lineCont = -1, lineBrk = -1, linePrint = -1;
      if (continueVal !== null) {
        lineCont = codeLines.length;
        codeLines.push('    if i == ' + continueVal + ':');
        codeLines.push('        continue');
      }
      if (breakVal !== null) {
        lineBrk = codeLines.length;
        codeLines.push('    if i == ' + breakVal + ':');
        codeLines.push('        break');
      }
      linePrint = codeLines.length;
      codeLines.push('    print(i, end=" ")');

      if (step === 0) {
        return {
          ok: false,
          kind: 'for',
          start, stop, step, cmp: null,
          continueVal, breakVal,
          error: 'ValueError: range() arg 3 must not be zero',
          codeLines,
          rows: [],
          output: [],
          passes: 0,
          empty: true,
          infinite: false,
          stoppedReason: 'error'
        };
      }

      const rv = rangeValues(start, stop, step);
      const rows = [];
      const output = [];
      let stoppedReason = rv.empty ? 'empty' : 'normal';
      let passes = 0;

      for (let idx = 0; idx < rv.values.length; idx++) {
        const i = rv.values[idx];
        passes++;
        if (continueVal !== null && i === continueVal) {
          rows.push({
            passNo: passes,
            i,
            condText: (step > 0 ? i + ' < ' + stop : i + ' > ' + stop),
            condTrue: true,
            actionType: 'continue',
            actionBn: 'continue — print এড়িয়ে পরের ধাপে',
            printed: null,
            outputSoFar: output.slice(),
            activeLine: lineCont + 1
          });
          continue;
        }
        if (breakVal !== null && i === breakVal) {
          rows.push({
            passNo: passes,
            i,
            condText: (step > 0 ? i + ' < ' + stop : i + ' > ' + stop),
            condTrue: true,
            actionType: 'break',
            actionBn: 'break — লুপ এখানেই বন্ধ',
            printed: null,
            outputSoFar: output.slice(),
            activeLine: lineBrk + 1
          });
          stoppedReason = 'break';
          break;
        }
        output.push(i);
        rows.push({
          passNo: passes,
          i,
          condText: (step > 0 ? i + ' < ' + stop : i + ' > ' + stop),
          condTrue: true,
          actionType: 'print',
          actionBn: 'print(' + i + ')',
          printed: i,
          outputSoFar: output.slice(),
          activeLine: linePrint
        });
      }

      return {
        ok: true,
        kind: 'for',
        start, stop, step, cmp: step > 0 ? '<' : '>',
        continueVal, breakVal,
        error: null,
        codeLines,
        rows,
        output,
        passes,
        empty: rv.empty,
        infinite: false,
        stoppedReason
      };
    }

    // kind === 'while'
    const stepStmt = step >= 0 ? ('i += ' + step) : ('i -= ' + Math.abs(step));
    const codeLines = [
      'i = ' + start,
      'while i ' + cmp + ' ' + stop + ':'
    ];
    let lineCont = -1, lineBrk = -1, linePrint = -1;
    if (continueVal !== null) {
      lineCont = codeLines.length;
      codeLines.push('    if i == ' + continueVal + ':');
      codeLines.push('        ' + stepStmt);
      codeLines.push('        continue');
    }
    if (breakVal !== null) {
      lineBrk = codeLines.length;
      codeLines.push('    if i == ' + breakVal + ':');
      codeLines.push('        break');
    }
    linePrint = codeLines.length;
    codeLines.push('    print(i, end=" ")');
    codeLines.push('    ' + stepStmt);

    const checkCond = v => (cmp === '<' ? v < stop : v > stop);
    const rows = [];
    const output = [];
    let i = start;
    let passes = 0;
    let stoppedReason = checkCond(i) ? 'normal' : 'empty';
    let infinite = false;

    while (checkCond(i)) {
      if (passes >= TRACER_MAX_PASSES) {
        // Because start, stop in [-10, 20] and step in [-5, 5], any finite while loop
        // takes at most 30 passes. Reaching 50 passes proves it is mathematically infinite.
        infinite = true;
        stoppedReason = 'infinite';
        break;
      }
      passes++;
      const cur = i;
      if (continueVal !== null && cur === continueVal) {
        i = cur + step;
        rows.push({
          passNo: passes,
          i: cur,
          nextI: i,
          condText: cur + ' ' + cmp + ' ' + stop,
          condTrue: true,
          actionType: 'continue',
          actionBn: 'continue — i হলো ' + i + ', print এড়িয়ে গেল',
          printed: null,
          outputSoFar: output.slice(),
          activeLine: lineCont + 2
        });
        continue;
      }
      if (breakVal !== null && cur === breakVal) {
        rows.push({
          passNo: passes,
          i: cur,
          nextI: cur,
          condText: cur + ' ' + cmp + ' ' + stop,
          condTrue: true,
          actionType: 'break',
          actionBn: 'break — লুপ এখানেই বন্ধ',
          printed: null,
          outputSoFar: output.slice(),
          activeLine: lineBrk + 1
        });
        stoppedReason = 'break';
        break;
      }
      output.push(cur);
      i = cur + step;
      rows.push({
        passNo: passes,
        i: cur,
        nextI: i,
        condText: cur + ' ' + cmp + ' ' + stop,
        condTrue: true,
        actionType: 'print',
        actionBn: 'print(' + cur + '), এরপর i = ' + i,
        printed: cur,
        outputSoFar: output.slice(),
        activeLine: linePrint
      });
    }

    return {
      ok: true,
      kind: 'while',
      start, stop, step, cmp,
      continueVal, breakVal,
      error: null,
      codeLines,
      rows,
      output,
      passes,
      empty: passes === 0,
      infinite,
      stoppedReason
    };
  }

  /* ---------- 4. Pattern Machine (Count, Sum, Max, Min, Search) & Series ---------- */
  const PATTERN_DATASETS = [
    { id: 'marks', labelBn: 'কলেজ নম্বর (৬টি)', nums: [72, 85, 64, 91, 58, 83], defaultThreshold: 80, defaultTarget: 91 },
    { id: 'all_neg', labelBn: 'সব ঋণাত্মক তাপমাত্রা (৬টি)', nums: [-14, -6, -21, -3, -11, -8], defaultThreshold: -10, defaultTarget: -3 },
    { id: 'mixed', labelBn: 'ধনাত্মক-ঋণাত্মক মিশ্র (৭টি)', nums: [-5, 12, 0, -9, 18, 4, -2], defaultThreshold: 5, defaultTarget: 18 },
    { id: 'five', labelBn: 'ছোট তালিকা (৫টি)', nums: [15, 28, 9, 34, 21], defaultThreshold: 20, defaultTarget: 40 }
  ];

  function runPattern(mode, nums, opts) {
    if (!['count', 'sum', 'max', 'min', 'search'].includes(mode)) return null;
    if (!Array.isArray(nums) || nums.length < 1 || nums.length > 20 || !nums.every(isInt)) return null;
    const o = opts && typeof opts === 'object' ? opts : {};

    if (mode === 'count') {
      const threshold = isInt(o.threshold) ? o.threshold : 80;
      let count = 0;
      const steps = [];
      for (let idx = 0; idx < nums.length; idx++) {
        const x = nums[idx];
        const hit = x >= threshold;
        const before = count;
        if (hit) count++;
        steps.push({
          idx, value: x, matched: hit, before, after: count,
          noteBn: x + ' >= ' + threshold + ' → ' + (hit ? 'True (count হলো ' + count + ')' : 'False (অপরিবর্তিত)')
        });
      }
      return {
        mode, nums: nums.slice(), threshold,
        result: count, trueResult: count, isBug: false,
        steps,
        codeLines: [
          'nums = [' + nums.join(', ') + ']',
          'count = 0',
          'for x in nums:',
          '    if x >= ' + threshold + ':',
          '        count += 1',
          'print(count)'
        ]
      };
    }

    if (mode === 'sum') {
      let total = 0;
      const steps = [];
      for (let idx = 0; idx < nums.length; idx++) {
        const x = nums[idx];
        const before = total;
        total += x;
        steps.push({
          idx, value: x, matched: true, before, after: total,
          noteBn: before + ' + (' + x + ') = ' + total
        });
      }
      return {
        mode, nums: nums.slice(),
        result: total, trueResult: total, isBug: false,
        steps,
        codeLines: [
          'nums = [' + nums.join(', ') + ']',
          'total = 0',
          'for x in nums:',
          '    total += x',
          'print(total)'
        ]
      };
    }

    if (mode === 'max') {
      const buggyZeroInit = Boolean(o.buggyZeroInit);
      const trueMax = Math.max(...nums);
      let best = buggyZeroInit ? 0 : nums[0];
      const steps = [];
      if (!buggyZeroInit) {
        steps.push({
          idx: 0, value: nums[0], matched: true, before: null, after: best,
          noteBn: 'প্রথম সংখ্যাকেই শুরুতে max_val = ' + best + ' ধরা হলো'
        });
        for (let idx = 1; idx < nums.length; idx++) {
          const x = nums[idx];
          const before = best;
          const updated = x > best;
          if (updated) best = x;
          steps.push({
            idx, value: x, matched: updated, before, after: best,
            noteBn: x + ' > ' + before + ' → ' + (updated ? 'True (নতুন max_val = ' + best + ')' : 'False (max_val = ' + best + ')')
          });
        }
      } else {
        for (let idx = 0; idx < nums.length; idx++) {
          const x = nums[idx];
          const before = best;
          const updated = x > best;
          if (updated) best = x;
          steps.push({
            idx, value: x, matched: updated, before, after: best,
            noteBn: x + ' > ' + before + ' → ' + (updated ? 'True (max_val = ' + best + ')' : 'False (max_val = ' + best + ')')
          });
        }
      }
      return {
        mode, nums: nums.slice(), buggyZeroInit,
        result: best, trueResult: trueMax, isBug: best !== trueMax,
        steps,
        codeLines: buggyZeroInit ? [
          'nums = [' + nums.join(', ') + ']',
          'max_val = 0  # ভুল শুরুর মান!',
          'for x in nums:',
          '    if x > max_val:',
          '        max_val = x',
          'print(max_val)'
        ] : [
          'nums = [' + nums.join(', ') + ']',
          'max_val = nums[0]',
          'for x in nums[1:]:',
          '    if x > max_val:',
          '        max_val = x',
          'print(max_val)'
        ]
      };
    }

    if (mode === 'min') {
      const trueMin = Math.min(...nums);
      let best = nums[0];
      const steps = [{
        idx: 0, value: nums[0], matched: true, before: null, after: best,
        noteBn: 'প্রথম সংখ্যাকেই শুরুতে min_val = ' + best + ' ধরা হলো'
      }];
      for (let idx = 1; idx < nums.length; idx++) {
        const x = nums[idx];
        const before = best;
        const updated = x < best;
        if (updated) best = x;
        steps.push({
          idx, value: x, matched: updated, before, after: best,
          noteBn: x + ' < ' + before + ' → ' + (updated ? 'True (নতুন min_val = ' + best + ')' : 'False (min_val = ' + best + ')')
        });
      }
      return {
        mode, nums: nums.slice(),
        result: best, trueResult: trueMin, isBug: false,
        steps,
        codeLines: [
          'nums = [' + nums.join(', ') + ']',
          'min_val = nums[0]',
          'for x in nums[1:]:',
          '    if x < min_val:',
          '        min_val = x',
          'print(min_val)'
        ]
      };
    }

    // search
    const target = isInt(o.target) ? o.target : nums[0];
    let found = false;
    let foundIdx = -1;
    const steps = [];
    for (let idx = 0; idx < nums.length; idx++) {
      const x = nums[idx];
      const hit = x === target;
      steps.push({
        idx, value: x, matched: hit, before: found, after: hit,
        noteBn: x + ' == ' + target + ' → ' + (hit ? 'True! found = True এবং break' : 'False, পরের সংখ্যা দেখো')
      });
      if (hit) {
        found = true;
        foundIdx = idx;
        break;
      }
    }
    return {
      mode, nums: nums.slice(), target,
      result: found, foundIdx, trueResult: found, isBug: false,
      steps,
      codeLines: [
        'nums = [' + nums.join(', ') + ']',
        'target = ' + target,
        'found = False',
        'for x in nums:',
        '    if x == target:',
        '        found = True',
        '        break',
        'print("পাওয়া গেছে" if found else "পাওয়া যায়নি")'
      ]
    };
  }

  function seriesSum(kind, n) {
    if (!['natural', 'odd_upto', 'odd_first'].includes(kind)) return null;
    if (!inRange(n, 0, 20)) return null;
    const terms = [];
    const steps = [];
    let total = 0;
    let codeLines;
    let formulaVal;

    if (kind === 'natural') {
      for (let i = 1; i <= n; i++) {
        const before = total;
        total += i;
        terms.push(i);
        steps.push({ i, before, after: total, expr: before + ' + ' + i + ' = ' + total });
      }
      formulaVal = (n * (n + 1)) / 2;
      codeLines = [
        'n = ' + n,
        'total = 0',
        'for i in range(1, n + 1):',
        '    total += i',
        'print(total)'
      ];
    } else if (kind === 'odd_upto') {
      for (let i = 1; i <= n; i += 2) {
        const before = total;
        total += i;
        terms.push(i);
        steps.push({ i, before, after: total, expr: before + ' + ' + i + ' = ' + total });
      }
      const k = Math.floor((n + 1) / 2);
      formulaVal = k * k;
      codeLines = [
        'n = ' + n,
        'total = 0',
        'for i in range(1, n + 1, 2):',
        '    total += i',
        'print(total)'
      ];
    } else {
      for (let k = 1; k <= n; k++) {
        const term = 2 * k - 1;
        const before = total;
        total += term;
        terms.push(term);
        steps.push({ i: term, before, after: total, expr: before + ' + ' + term + ' = ' + total });
      }
      formulaVal = n * n;
      codeLines = [
        'n = ' + n,
        'total = 0',
        'for i in range(1, 2 * n, 2):',
        '    total += i',
        'print(total)'
      ];
    }

    return { kind, n, terms, total, formulaVal, steps, empty: terms.length === 0, codeLines };
  }

  /* ---------- 5. Nested Loop Grid (3 Star Shapes + Multiplication Table) ---------- */
  function nestedGrid(kind, rows, cols) {
    if (!['rect', 'tri', 'inv_tri', 'times'].includes(kind)) return null;
    if (!inRange(rows, 1, 6) || !inRange(cols, 1, 6)) return null;

    const cells = [];
    const lines = [];
    let stepNo = 0;

    if (kind === 'rect') {
      for (let i = 1; i <= rows; i++) {
        const rowParts = [];
        for (let j = 1; j <= cols; j++) {
          stepNo++;
          rowParts.push('*');
          cells.push({ stepNo, i, j, text: '*', rowTextSoFar: rowParts.join(' ') });
        }
        lines.push(rowParts.join(' '));
      }
      return {
        kind, rows, cols, cells, lines, totalInnerPasses: stepNo,
        usesCols: true,
        codeLines: [
          'for i in range(1, ' + (rows + 1) + '):',
          '    for j in range(1, ' + (cols + 1) + '):',
          '        print("*", end=" ")',
          '    print()'
        ]
      };
    }

    if (kind === 'tri') {
      for (let i = 1; i <= rows; i++) {
        const rowParts = [];
        for (let j = 1; j <= i; j++) {
          stepNo++;
          rowParts.push('*');
          cells.push({ stepNo, i, j, text: '*', rowTextSoFar: rowParts.join(' ') });
        }
        lines.push(rowParts.join(' '));
      }
      return {
        kind, rows, cols: rows, cells, lines, totalInnerPasses: stepNo,
        usesCols: false,
        codeLines: [
          'for i in range(1, ' + (rows + 1) + '):',
          '    for j in range(1, i + 1):',
          '        print("*", end=" ")',
          '    print()'
        ]
      };
    }

    if (kind === 'inv_tri') {
      for (let i = rows; i >= 1; i--) {
        const rowParts = [];
        const visualRow = rows - i + 1;
        for (let j = 1; j <= i; j++) {
          stepNo++;
          rowParts.push('*');
          cells.push({ stepNo, i, j, visualRow, text: '*', rowTextSoFar: rowParts.join(' ') });
        }
        lines.push(rowParts.join(' '));
      }
      return {
        kind, rows, cols: rows, cells, lines, totalInnerPasses: stepNo,
        usesCols: false,
        codeLines: [
          'for i in range(' + rows + ', 0, -1):',
          '    for j in range(1, i + 1):',
          '        print("*", end=" ")',
          '    print()'
        ]
      };
    }

    // times table
    for (let i = 1; i <= rows; i++) {
      const rowParts = [];
      for (let j = 1; j <= cols; j++) {
        stepNo++;
        const prod = i * j;
        const lbl = i + '×' + j + '=' + prod;
        rowParts.push(lbl);
        cells.push({ stepNo, i, j, product: prod, text: String(prod), expr: lbl, rowTextSoFar: rowParts.join('  ') });
      }
      lines.push(rowParts.join('  '));
    }
    return {
      kind, rows, cols, cells, lines, totalInnerPasses: stepNo,
      usesCols: true,
      codeLines: [
        'for i in range(1, ' + (rows + 1) + '):',
        '    for j in range(1, ' + (cols + 1) + '):',
        '        print(f"{i}×{j}={i*j}", end="  ")',
        '    print()'
      ]
    };
  }

  /* ---------- 6. Classic Algorithms (Factorial, Euclid GCD, Prime Check) ---------- */
  function factorial(n) {
    if (!inRange(n, 0, 20)) return null;
    let fact = 1;
    const steps = [];
    for (let i = 1; i <= n; i++) {
      const before = fact;
      fact *= i;
      steps.push({ i, before, after: fact });
    }
    return { n, value: fact, steps };
  }

  function gcdEuclid(a, b) {
    if (!isInt(a) || !isInt(b) || a < 0 || b < 0 || (a === 0 && b === 0)) return null;
    let x = a, y = b;
    const steps = [];
    while (y !== 0) {
      const r = x % y;
      steps.push({ a: x, b: y, remainder: r });
      x = y;
      y = r;
    }
    return { a, b, gcd: x, steps };
  }

  function isPrimeCheck(n) {
    if (!isInt(n)) return null;
    if (n <= 1) {
      return { n, isPrime: false, reason: 'le1', checkedDivisors: [], divisor: null };
    }
    const checkedDivisors = [];
    for (let d = 2; d * d <= n; d++) {
      checkedDivisors.push(d);
      if (n % d === 0) {
        return { n, isPrime: false, reason: 'composite', checkedDivisors, divisor: d };
      }
    }
    return { n, isPrime: true, reason: 'prime', checkedDivisors, divisor: null };
  }

  return {
    escapeHtml,
    RUNNER_PRESETS,
    rangeValues,
    runnerConfig,
    runnerState,
    GRADE_RULES_NORMAL,
    GRADE_RULES_SWAPPED,
    evaluateGrade,
    TRACER_MAX_PASSES,
    TRACER_PRESETS,
    traceLoop,
    PATTERN_DATASETS,
    runPattern,
    seriesSum,
    nestedGrid,
    factorial,
    gcdEuclid,
    isPrimeCheck
  };
});
