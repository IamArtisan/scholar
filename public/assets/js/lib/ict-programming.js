// Pure functions for HSC ICT Chapter 5 (Programming Concepts and Python Basics),
// checked by tests/ict-programming.test.mjs against real Python 3 semantics.
// Works in the browser (window.IctProgramming) and in Node.
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.IctProgramming = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const isInt = n => Number.isSafeInteger(n);
  const inRange = (n, lo, hi) => isInt(n) && n >= lo && n <= hi;
  const cleanZero = n => (n === 0 ? 0 : n);

  /* ---------- 1. Tea-making robot (Hero hook) ---------- */
  const TEA_STEPS = [
    { id: 'fill', short: 'কেটলিতে পানি', label: 'কেটলিতে পানি ভরো' },
    { id: 'boil', short: 'পানি ফোটাও', label: 'চুলা জ্বালিয়ে পানি ফোটাও' },
    { id: 'cup', short: 'কাপে টি-ব্যাগ ও চিনি', label: 'কাপে টি-ব্যাগ ও চিনি দাও' },
    { id: 'pour', short: 'ফুটন্ত পানি ঢালো', label: 'ফুটন্ত পানি কাপে ঢালো' },
    { id: 'serve', short: 'নেড়ে পরিবেশন', label: 'চামচ দিয়ে নেড়ে পরিবেশন করো' }
  ];
  const TEA_BY_ID = Object.fromEntries(TEA_STEPS.map(s => [s.id, s]));
  const TEA_DEFAULT_ORDER = ['fill', 'boil', 'cup', 'pour', 'serve'];
  const TEA_PRESETS = {
    correct: { label: 'সঠিক ক্রম', order: ['fill', 'boil', 'cup', 'pour', 'serve'] },
    coldPour: { label: 'না ফুটিয়েই ঢালো', order: ['fill', 'cup', 'pour', 'boil', 'serve'] },
    dryBoil: { label: 'পানি ছাড়াই চুলা', order: ['boil', 'fill', 'cup', 'pour', 'serve'] },
    dryServe: { label: 'পানি আগেই পরিবেশন', order: ['fill', 'boil', 'cup', 'serve', 'pour'] }
  };

  function isValidTeaOrder(order) {
    if (!Array.isArray(order) || order.length !== TEA_STEPS.length) return null;
    const seen = new Set();
    for (const id of order) {
      if (!TEA_BY_ID[id] || seen.has(id)) return null;
      seen.add(id);
    }
    return true;
  }

  function simulateTea(order) {
    if (!isValidTeaOrder(order)) return null;
    const state = {
      kettleWater: false,
      waterBoiled: false,
      teaInCup: false,
      waterInCup: false,
      hotWaterInCup: false,
      served: false,
      kettleBurnt: false
    };
    const steps = [];
    let failedAt = -1;
    let errorCode = null;
    let errorText = '';

    for (let i = 0; i < order.length; i++) {
      const id = order[i];
      const meta = TEA_BY_ID[id];
      if (failedAt !== -1) {
        steps.push({
          stepNum: i + 1,
          id,
          label: meta.label,
          status: 'skipped',
          state: Object.assign({}, state),
          note: 'আগের ধাপেই ত্রুটি হওয়ায় রোবট থেমে গেছে।'
        });
        continue;
      }

      let failMsg = null;
      let code = null;
      let okMsg = '';

      if (id === 'fill') {
        state.kettleWater = true;
        okMsg = 'কেটলিতে পরিষ্কার পানি ভরা হলো।';
      } else if (id === 'boil') {
        if (!state.kettleWater) {
          code = 'dry-kettle';
          failMsg = 'কেটলিতে পানিই নেই! খালি কেটলি চুলায় জ্বালিয়ে রোবট থেমে গেল।';
          state.kettleBurnt = true;
        } else {
          state.waterBoiled = true;
          okMsg = 'চুলায় কেটলির পানি টগবগ করে ফুটল।';
        }
      } else if (id === 'cup') {
        state.teaInCup = true;
        okMsg = state.hotWaterInCup
          ? 'গরম পানির কাপে টি-ব্যাগ ও চিনি দেওয়া হলো — চা জমতে শুরু করেছে।'
          : 'খালি কাপে টি-ব্যাগ ও চিনি রাখা হলো।';
      } else if (id === 'pour') {
        if (!state.kettleWater) {
          code = 'empty-pour';
          failMsg = 'কেটলি তো খালি! পানি না ভরেই ঢালতে গিয়ে কিছুই পড়ল না।';
        } else if (!state.waterBoiled) {
          code = 'cold-pour';
          failMsg = 'পানি না ফুটিয়েই ঠান্ডা পানি কাপে ঢালা হয়েছে — ঠান্ডা পানিতে চা হলো না!';
          state.waterInCup = true;
        } else {
          state.waterInCup = true;
          state.hotWaterInCup = true;
          okMsg = 'ফুটন্ত গরম পানি কাপে ঢালা হলো।';
        }
      } else if (id === 'serve') {
        if (!state.waterInCup) {
          code = 'dry-serve';
          failMsg = state.teaInCup
            ? 'কাপে এখনো পানিই ঢালা হয়নি! রোবট শুকনো টি-ব্যাগ ও চিনি পরিবেশন করে ফেলল।'
            : 'কাপ একদম খালি! চা বানানোর আগেই রোবট খালি কাপ পরিবেশন করে ফেলল।';
        } else if (!state.teaInCup) {
          code = 'plain-water';
          failMsg = 'কাপে টি-ব্যাগ ও চিনি দেওয়া হয়নি! রোবট শুধু গরম পানি পরিবেশন করে ফেলল।';
        } else {
          state.served = true;
          okMsg = 'ধোঁয়া ওঠা গরম চা সুন্দরভাবে নেড়ে পরিবেশন করা হলো!';
        }
      }

      if (failMsg) {
        failedAt = i;
        errorCode = code;
        errorText = failMsg;
        steps.push({
          stepNum: i + 1,
          id,
          label: meta.label,
          status: 'fail',
          state: Object.assign({}, state),
          note: failMsg
        });
      } else {
        steps.push({
          stepNum: i + 1,
          id,
          label: meta.label,
          status: 'ok',
          state: Object.assign({}, state),
          note: okMsg
        });
      }
    }

    return {
      ok: failedAt === -1 && state.served,
      failedAt,
      errorCode,
      errorText,
      steps,
      finalState: state
    };
  }

  /* ---------- 2. Python 3 arithmetic & expression evaluator ---------- */
  function pyDiv(a, b) {
    if (!isInt(a) || !isInt(b) || b === 0) return null;
    return a / b;
  }

  function pyFloorDiv(a, b) {
    if (!isInt(a) || !isInt(b) || b === 0) return null;
    return cleanZero(Math.floor(a / b));
  }

  function pyMod(a, b) {
    if (!isInt(a) || !isInt(b) || b === 0) return null;
    const q = Math.floor(a / b);
    return cleanZero(a - q * b);
  }

  // Same text as Python's repr(float): shortest digits that round-trip, exponent form below 1e-04 and from 1e+16
  function pyFloatRepr(x) {
    if (Number.isNaN(x)) return 'nan';
    if (x === Infinity) return 'inf';
    if (x === -Infinity) return '-inf';
    if (Object.is(x, -0)) return '-0.0';
    if (x === 0) return '0.0';
    const [mant, e] = x.toExponential().split('e');
    const exp = Number(e);
    if (exp < -4 || exp >= 16) return mant + 'e' + (exp < 0 ? '-' : '+') + String(Math.abs(exp)).padStart(2, '0');
    return Number.isInteger(x) ? x.toFixed(1) : String(x);
  }

  function pyFormat(val, type) {
    if (type === 'bool') return val ? 'True' : 'False';
    if (type === 'int') return String(cleanZero(val));
    if (type === 'float') {
      return Number.isFinite(val) ? pyFloatRepr(val) : null;
    }
    if (type === 'str') return '"' + String(val) + '"';
    return null;
  }

  const wrapNeg = n => (n < 0 ? '(' + n + ')' : String(n));

  const EXPRESSIONS = [
    { id: 'add_mul', code: 'a + b * 2', title: 'a + b * 2', desc: 'গুণের প্রাধান্য যোগের চেয়ে বেশি (* আগে, তারপর +)' },
    { id: 'paren_mul', code: '(a + b) * 2', title: '(a + b) * 2', desc: 'বন্ধনী () সবার আগে হিসাব হয়' },
    { id: 'true_div', code: 'a / b', title: 'a / b', desc: 'সাধারণ ভাগ (/) সব সময় float দেয়; b = 0 হলে ZeroDivisionError' },
    { id: 'floor_div', code: 'a // b', title: 'a // b', desc: 'ফ্লোর ডিভিশন (//) নিচের পূর্ণসংখ্যায় নামায় (-7 // 2 = -4)' },
    { id: 'modulo', code: 'a % b', title: 'a % b', desc: 'পাইথন মডুলাস (%): a == (a // b) * b + (a % b), তাই -7 % 2 = 1' },
    { id: 'right_pow', code: '2 ** 3 ** 2 + a', title: '2 ** 3 ** 2 + a', desc: 'সূচক (**) ডান থেকে বাঁয়ে চলে: 3 ** 2 = 9, তারপর 2 ** 9 = 512' },
    { id: 'mix_arith', code: 'a * b - a // 2', title: 'a * b - a // 2', desc: '* ও // সমান প্রাধান্যের, তাই বাঁ থেকে ডানে চলে; শেষে বিয়োগ (-)' },
    { id: 'chained_cmp', code: '0 < a < 10', title: '0 < a < 10', desc: 'চেইনড তুলনা: (0 < a) and (a < 10) এর সমতুল্য, ফল bool' },
    { id: 'logic_and', code: 'a > 0 and b % 2 == 0', title: 'a > 0 and b % 2 == 0', desc: 'প্রাধান্য: % → তুলনা (>, ==) → and' },
    { id: 'logic_not_or', code: 'not (a == b) or a > 10', title: 'not (a == b) or a > 10', desc: 'প্রাধান্য: () → not → > → or' }
  ];

  function evalExpression(exprId, a, b) {
    if (!inRange(a, -20, 20) || !inRange(b, -20, 20)) return null;
    const meta = EXPRESSIONS.find(e => e.id === exprId);
    if (!meta) return null;

    const A = String(a), B = String(b);
    const steps = [];
    const pushStep = (op, prec, before, subExpr, value, type, after, note) => {
      const display = pyFormat(value, type);
      steps.push({ op, precedence: prec, before, subExpr, value, type, display, after, note });
      return { value, type, display };
    };

    if (exprId === 'add_mul') {
      const init = `${A} + ${B} * 2`;
      const p1 = cleanZero(b * 2);
      pushStep('*', 'উচ্চ (গুণ)', init, `${B} * 2`, p1, 'int', `${A} + ${p1}`, 'যোগ (+) এর আগে গুণ (*) হিসাব হয়।');
      const res = pushStep('+', 'নিম্ন (যোগ)', `${A} + ${p1}`, `${A} + ${p1}`, cleanZero(a + p1), 'int', String(cleanZero(a + p1)), 'এবার যোগফল বের হলো (দুটিই int, তাই ফল int)।');
      return { id: exprId, code: meta.code, substituted: init, error: null, errorDetail: '', result: res, steps };
    }

    if (exprId === 'paren_mul') {
      const init = `(${A} + ${B}) * 2`;
      const s1 = cleanZero(a + b);
      pushStep('()', 'সর্বোচ্চ (বন্ধনী)', init, `(${A} + ${B})`, s1, 'int', `${s1} * 2`, 'বন্ধনীর ভেতরের যোগ সবার আগে হিসাব হয়।');
      const res = pushStep('*', 'গুণ', `${s1} * 2`, `${s1} * 2`, cleanZero(s1 * 2), 'int', String(cleanZero(s1 * 2)), 'বন্ধনীর ফলের সাথে 2 গুণ করে চূড়ান্ত int মান পাওয়া গেল।');
      return { id: exprId, code: meta.code, substituted: init, error: null, errorDetail: '', result: res, steps };
    }

    if (exprId === 'true_div') {
      const init = `${A} / ${B}`;
      if (b === 0) {
        steps.push({ op: '/', precedence: 'ভাগ', before: init, subExpr: init, value: null, type: 'error', display: 'ZeroDivisionError', after: 'ZeroDivisionError', note: 'শূন্য (0) দিয়ে ভাগ করা যায় না; পাইথন ZeroDivisionError দেখিয়ে থেমে যায়।' });
        return { id: exprId, code: meta.code, substituted: init, error: 'ZeroDivisionError', errorDetail: 'ZeroDivisionError: division by zero', result: null, steps };
      }
      const q = pyDiv(a, b);
      const disp = pyFormat(q, 'float');
      const res = pushStep('/', 'ভাগ (/)', init, init, q, 'float', disp, 'পাইথনে / অপারেটর নিঃশেষে বিভাজ্য হলেও সব সময় float দেয়।');
      return { id: exprId, code: meta.code, substituted: init, error: null, errorDetail: '', result: res, steps };
    }

    if (exprId === 'floor_div') {
      const init = `${A} // ${B}`;
      if (b === 0) {
        steps.push({ op: '//', precedence: 'ফ্লোর ডিভিশন', before: init, subExpr: init, value: null, type: 'error', display: 'ZeroDivisionError', after: 'ZeroDivisionError', note: 'শূন্য (0) দিয়ে ফ্লোর ডিভিশন করা যায় না; পাইথন ZeroDivisionError দেখায়।' });
        return { id: exprId, code: meta.code, substituted: init, error: 'ZeroDivisionError', errorDetail: 'ZeroDivisionError: integer division or modulo by zero', result: null, steps };
      }
      const exact = a / b;
      const q = pyFloorDiv(a, b);
      const exactTxt = pyFormat(exact, 'float');
      const note = exact < 0 && !Number.isInteger(exact)
        ? `প্রকৃত ভাগফল ${exactTxt}; ফ্লোর ডিভিশন সংখ্যারেখায় এর ঠিক নিচের পূর্ণসংখ্যা ${q} নেয় (দশমিক কেটে ${Math.trunc(exact)} নয়!)।`
        : `প্রকৃত ভাগফল ${exactTxt}; এর ঠিক নিচের বা সমান পূর্ণসংখ্যা হলো ${q}।`;
      const res = pushStep('//', 'ফ্লোর ডিভিশন (//)', init, init, q, 'int', String(q), note);
      return { id: exprId, code: meta.code, substituted: init, error: null, errorDetail: '', result: res, steps };
    }

    if (exprId === 'modulo') {
      const init = `${A} % ${B}`;
      if (b === 0) {
        steps.push({ op: '%', precedence: 'মডুলাস', before: init, subExpr: init, value: null, type: 'error', display: 'ZeroDivisionError', after: 'ZeroDivisionError', note: 'শূন্য (0) দিয়ে ভাগশেষ বের করা যায় না; পাইথন ZeroDivisionError দেখায়।' });
        return { id: exprId, code: meta.code, substituted: init, error: 'ZeroDivisionError', errorDetail: 'ZeroDivisionError: integer modulo by zero', result: null, steps };
      }
      const q = pyFloorDiv(a, b);
      const r = pyMod(a, b);
      const note = `পাইথনে a // b = ${q}, আর ভাগশেষ r = a - (a // b) * b = ${A} - (${q}) * (${B}) = ${r} (চিহ্ন ভাজক b এর মতো)।`;
      const res = pushStep('%', 'মডুলাস (%)', init, init, r, 'int', String(r), note);
      return { id: exprId, code: meta.code, substituted: init, error: null, errorDetail: '', result: res, steps };
    }

    if (exprId === 'right_pow') {
      const init = `2 ** 3 ** 2 + ${A}`;
      pushStep('**', 'সূচক (ডান থেকে বাঁয়ে)', init, '3 ** 2', 9, 'int', `2 ** 9 + ${A}`, '** ডান-সহযোগী (right-associative), তাই আগে 3 ** 2 = 9 হয় (2 ** 3 নয়)।');
      pushStep('**', 'সূচক (**)', `2 ** 9 + ${A}`, '2 ** 9', 512, 'int', `512 + ${A}`, 'এবার 2 ** 9 = 512 বের হলো।');
      const total = cleanZero(512 + a);
      const res = pushStep('+', 'যোগ (+)', `512 + ${A}`, `512 + ${A}`, total, 'int', String(total), 'সবশেষে 512 এর সাথে a যোগ করে চূড়ান্ত মান পাওয়া গেল।');
      return { id: exprId, code: meta.code, substituted: init, error: null, errorDetail: '', result: res, steps };
    }

    if (exprId === 'mix_arith') {
      const init = `${A} * ${B} - ${A} // 2`;
      const p1 = cleanZero(a * b);
      pushStep('*', 'গুণ (বাঁ থেকে ডানে)', init, `${A} * ${B}`, p1, 'int', `${p1} - ${A} // 2`, '* এবং // এর প্রাধান্য সমান, তাই বাঁ দিকের * আগে হিসাব হয়।');
      const q2 = pyFloorDiv(a, 2);
      pushStep('//', 'ফ্লোর ডিভিশন', `${p1} - ${A} // 2`, `${A} // 2`, q2, 'int', `${p1} - ${wrapNeg(q2)}`, `এবার ${A} // 2 = ${q2} বের হলো।`);
      const total = cleanZero(p1 - q2);
      const res = pushStep('-', 'বিয়োগ (-)', `${p1} - ${wrapNeg(q2)}`, `${p1} - ${wrapNeg(q2)}`, total, 'int', String(total), 'সবশেষে বিয়োগ করে চূড়ান্ত int মান পাওয়া গেল।');
      return { id: exprId, code: meta.code, substituted: init, error: null, errorDetail: '', result: res, steps };
    }

    if (exprId === 'chained_cmp') {
      const init = `0 < ${A} < 10`;
      const c1 = 0 < a;
      const c2 = a < 10;
      pushStep('<', 'তুলনা ১', init, `0 < ${A}`, c1, 'bool', `${pyFormat(c1, 'bool')} and (${A} < 10)`, 'পাইথন চেইনড তুলনাকে (0 < a) and (a < 10) হিসেবে দেখে; প্রথম অংশ যাচাই হলো।');
      pushStep('<', 'তুলনা ২', `${pyFormat(c1, 'bool')} and (${A} < 10)`, `${A} < 10`, c2, 'bool', `${pyFormat(c1, 'bool')} and ${pyFormat(c2, 'bool')}`, 'দ্বিতীয় অংশ যাচাই হলো।');
      const finalVal = c1 && c2;
      const res = pushStep('and', 'লজিক্যাল and', `${pyFormat(c1, 'bool')} and ${pyFormat(c2, 'bool')}`, `${pyFormat(c1, 'bool')} and ${pyFormat(c2, 'bool')}`, finalVal, 'bool', pyFormat(finalVal, 'bool'), 'দুটি শর্তই True হলে তবেই চূড়ান্ত মান True হয়।');
      return { id: exprId, code: meta.code, substituted: init, error: null, errorDetail: '', result: res, steps };
    }

    if (exprId === 'logic_and') {
      const init = `${A} > 0 and ${B} % 2 == 0`;
      const c1 = a > 0;
      const rem = pyMod(b, 2);
      const c2 = rem === 0;
      pushStep('%', 'গাণিতিক (%)', init, `${B} % 2`, rem, 'int', `${A} > 0 and ${rem} == 0`, 'তুলনামূলক ও লজিক্যাল অপারেটরের আগে গাণিতিক % হিসাব হয়।');
      pushStep('>', 'তুলনামূলক (>)', `${A} > 0 and ${rem} == 0`, `${A} > 0`, c1, 'bool', `${pyFormat(c1, 'bool')} and ${rem} == 0`, 'বাঁ পাশের তুলনা a > 0 যাচাই হলো।');
      pushStep('==', 'তুলনামূলক (==)', `${pyFormat(c1, 'bool')} and ${rem} == 0`, `${rem} == 0`, c2, 'bool', `${pyFormat(c1, 'bool')} and ${pyFormat(c2, 'bool')}`, 'ডান পাশের তুলনা b % 2 == 0 যাচাই হলো।');
      const finalVal = c1 && c2;
      const res = pushStep('and', 'লজিক্যাল and', `${pyFormat(c1, 'bool')} and ${pyFormat(c2, 'bool')}`, `${pyFormat(c1, 'bool')} and ${pyFormat(c2, 'bool')}`, finalVal, 'bool', pyFormat(finalVal, 'bool'), 'সবশেষে and চালানো হলো: দুটিই True হলে True, নইলে False।');
      return { id: exprId, code: meta.code, substituted: init, error: null, errorDetail: '', result: res, steps };
    }

    if (exprId === 'logic_not_or') {
      const init = `not (${A} == ${B}) or ${A} > 10`;
      const eq = a === b;
      const nEq = !eq;
      const gt = a > 10;
      pushStep('()', 'বন্ধনী (==)', init, `(${A} == ${B})`, eq, 'bool', `not ${pyFormat(eq, 'bool')} or ${A} > 10`, 'বন্ধনীর ভেতরের সমতা যাচাই (==) সবার আগে চলে।');
      pushStep('not', 'লজিক্যাল not', `not ${pyFormat(eq, 'bool')} or ${A} > 10`, `not ${pyFormat(eq, 'bool')}`, nEq, 'bool', `${pyFormat(nEq, 'bool')} or ${A} > 10`, 'not-এর প্রাধান্য or-এর চেয়ে বেশি; সত্যকে মিথ্যা ও মিথ্যাকে সত্য বানায়।');
      pushStep('>', 'তুলনামূলক (>)', `${pyFormat(nEq, 'bool')} or ${A} > 10`, `${A} > 10`, gt, 'bool', `${pyFormat(nEq, 'bool')} or ${pyFormat(gt, 'bool')}`, 'ডান পাশের তুলনা a > 10 যাচাই হলো।');
      const finalVal = nEq || gt;
      const res = pushStep('or', 'লজিক্যাল or', `${pyFormat(nEq, 'bool')} or ${pyFormat(gt, 'bool')}`, `${pyFormat(nEq, 'bool')} or ${pyFormat(gt, 'bool')}`, finalVal, 'bool', pyFormat(finalVal, 'bool'), 'যেকোনো একটি শর্ত True হলেই or-এর ফল True হয়।');
      return { id: exprId, code: meta.code, substituted: init, error: null, errorDetail: '', result: res, steps };
    }

    return null;
  }

  /* ---------- 3. Flowchart runner ---------- */
  const FLOWCHART_PROBLEMS = [
    {
      id: 'rect',
      title: 'আয়তক্ষেত্রের ক্ষেত্রফল',
      en: 'Area of a rectangle',
      inputs: [
        { key: 'length', label: 'দৈর্ঘ্য (length)', def: 12 },
        { key: 'width', label: 'প্রস্থ (width)', def: 7 }
      ],
      codeLines: [
        'length = int(input("দৈর্ঘ্য: "))',
        'width = int(input("প্রস্থ: "))',
        'if length > 0 and width > 0:',
        '    area = length * width',
        '    print("ক্ষেত্রফল =", area)',
        'else:',
        '    print("দৈর্ঘ্য ও প্রস্থ ধনাত্মক হতে হবে")'
      ]
    },
    {
      id: 'max2',
      title: 'দুটি সংখ্যার বড়টি',
      en: 'Larger of two numbers',
      inputs: [
        { key: 'a', label: 'প্রথম সংখ্যা (a)', def: 18 },
        { key: 'b', label: 'দ্বিতীয় সংখ্যা (b)', def: 25 }
      ],
      codeLines: [
        'a = int(input("প্রথম সংখ্যা: "))',
        'b = int(input("দ্বিতীয় সংখ্যা: "))',
        'if a > b:',
        '    print("বড় সংখ্যা =", a)',
        'elif b > a:',
        '    print("বড় সংখ্যা =", b)',
        'else:',
        '    print("দুটি সংখ্যা সমান")'
      ]
    },
    {
      id: 'parity',
      title: 'জোড় না বিজোড়',
      en: 'Even or odd',
      inputs: [
        { key: 'n', label: 'পূর্ণসংখ্যা (n)', def: -7 }
      ],
      codeLines: [
        'n = int(input("সংখ্যা: "))',
        'rem = n % 2',
        'if rem == 0:',
        '    print("জোড়")',
        'else:',
        '    print("বিজোড়")'
      ]
    }
  ];

  function runFlowchart(problemId, inputs) {
    if (!inputs || typeof inputs !== 'object') return null;

    if (problemId === 'rect') {
      const length = inputs.length, width = inputs.width;
      if (!inRange(length, -99, 99) || !inRange(width, -99, 99)) return null;
      const valid = length > 0 && width > 0;
      const steps = [
        { step: 1, nodeId: 'start', pyLines: [], vars: { length: '—', width: '—', area: '—' }, cond: '—', output: '', note: 'প্রোগ্রাম শুরু হলো।' },
        { step: 2, nodeId: 'input', pyLines: [1, 2], vars: { length, width, area: '—' }, cond: '—', output: '', note: `ইনপুট নেওয়া হলো: length = ${length}, width = ${width}।` },
        { step: 3, nodeId: 'check', pyLines: [3], vars: { length, width, area: '—' }, cond: `${length} > 0 and ${width} > 0 → ${valid ? 'True' : 'False'}`, output: '', note: valid ? 'দৈর্ঘ্য ও প্রস্থ দুটিই ধনাত্মক, তাই হ্যাঁ (True) পথে যাবে।' : 'দৈর্ঘ্য বা প্রস্থ ০ বা ঋণাত্মক, তাই না (False) পথে যাবে।' }
      ];
      let finalOutput = '';
      if (valid) {
        const area = cleanZero(length * width);
        finalOutput = `ক্ষেত্রফল = ${area}`;
        steps.push({ step: 4, nodeId: 'calc', pyLines: [4], vars: { length, width, area }, cond: '—', output: '', note: `গুণ করে ক্ষেত্রফল বের হলো: area = ${length} * ${width} = ${area}।` });
        steps.push({ step: 5, nodeId: 'out_ok', pyLines: [5], vars: { length, width, area }, cond: '—', output: finalOutput, note: `পর্দায় প্রিন্ট হলো: "${finalOutput}"।` });
        steps.push({ step: 6, nodeId: 'end', pyLines: [], vars: { length, width, area }, cond: '—', output: finalOutput, note: 'প্রোগ্রাম শেষ হলো।' });
      } else {
        finalOutput = 'দৈর্ঘ্য ও প্রস্থ ধনাত্মক হতে হবে';
        steps.push({ step: 4, nodeId: 'out_err', pyLines: [6, 7], vars: { length, width, area: '—' }, cond: '—', output: finalOutput, note: `অবৈধ মাপের সতর্কবার্তা প্রিন্ট হলো: "${finalOutput}"।` });
        steps.push({ step: 5, nodeId: 'end', pyLines: [], vars: { length, width, area: '—' }, cond: '—', output: finalOutput, note: 'প্রোগ্রাম শেষ হলো।' });
      }
      return { problemId, valid, branch: valid ? 'valid' : 'invalid', output: finalOutput, varCols: ['length', 'width', 'area'], steps };
    }

    if (problemId === 'max2') {
      const a = inputs.a, b = inputs.b;
      if (!inRange(a, -99, 99) || !inRange(b, -99, 99)) return null;
      const gt1 = a > b;
      const gt2 = b > a;
      const steps = [
        { step: 1, nodeId: 'start', pyLines: [], vars: { a: '—', b: '—' }, cond: '—', output: '', note: 'প্রোগ্রাম শুরু হলো।' },
        { step: 2, nodeId: 'input', pyLines: [1, 2], vars: { a, b }, cond: '—', output: '', note: `ইনপুট নেওয়া হলো: a = ${a}, b = ${b}।` },
        { step: 3, nodeId: 'check1', pyLines: [3], vars: { a, b }, cond: `${a} > ${b} → ${gt1 ? 'True' : 'False'}`, output: '', note: gt1 ? 'a বড়, তাই হ্যাঁ (True) পথে যাবে।' : 'a বড় নয়, তাই না (False) পথে গিয়ে b > a যাচাই করবে।' }
      ];
      let finalOutput = '';
      let branch = '';
      if (gt1) {
        branch = 'a';
        finalOutput = `বড় সংখ্যা = ${a}`;
        steps.push({ step: 4, nodeId: 'out_a', pyLines: [4], vars: { a, b }, cond: '—', output: finalOutput, note: `প্রিন্ট হলো: "${finalOutput}"।` });
        steps.push({ step: 5, nodeId: 'end', pyLines: [], vars: { a, b }, cond: '—', output: finalOutput, note: 'প্রোগ্রাম শেষ হলো।' });
      } else {
        steps.push({ step: 4, nodeId: 'check2', pyLines: [5], vars: { a, b }, cond: `${b} > ${a} → ${gt2 ? 'True' : 'False'}`, output: '', note: gt2 ? 'b বড়, তাই হ্যাঁ (True) পথে যাবে।' : 'b-ও বড় নয়, অর্থাৎ দুটি সংখ্যাই সমান!' });
        if (gt2) {
          branch = 'b';
          finalOutput = `বড় সংখ্যা = ${b}`;
          steps.push({ step: 5, nodeId: 'out_b', pyLines: [6], vars: { a, b }, cond: '—', output: finalOutput, note: `প্রিন্ট হলো: "${finalOutput}"।` });
        } else {
          branch = 'eq';
          finalOutput = 'দুটি সংখ্যা সমান';
          steps.push({ step: 5, nodeId: 'out_eq', pyLines: [7, 8], vars: { a, b }, cond: '—', output: finalOutput, note: `প্রিন্ট হলো: "${finalOutput}"।` });
        }
        steps.push({ step: 6, nodeId: 'end', pyLines: [], vars: { a, b }, cond: '—', output: finalOutput, note: 'প্রোগ্রাম শেষ হলো।' });
      }
      return { problemId, branch, output: finalOutput, varCols: ['a', 'b'], steps };
    }

    if (problemId === 'parity') {
      const n = inputs.n;
      if (!inRange(n, -99, 99)) return null;
      const rem = pyMod(n, 2);
      const isEven = rem === 0;
      const finalOutput = isEven ? 'জোড়' : 'বিজোড়';
      const steps = [
        { step: 1, nodeId: 'start', pyLines: [], vars: { n: '—', rem: '—' }, cond: '—', output: '', note: 'প্রোগ্রাম শুরু হলো।' },
        { step: 2, nodeId: 'input', pyLines: [1], vars: { n, rem: '—' }, cond: '—', output: '', note: `ইনপুট নেওয়া হলো: n = ${n}।` },
        { step: 3, nodeId: 'calc', pyLines: [2], vars: { n, rem }, cond: '—', output: '', note: `পাইথনে ভাগশেষ বের হলো: rem = ${n} % 2 = ${rem}।` },
        { step: 4, nodeId: 'check', pyLines: [3], vars: { n, rem }, cond: `${rem} == 0 → ${isEven ? 'True' : 'False'}`, output: '', note: isEven ? 'ভাগশেষ 0, তাই সংখ্যাটি জোড় (হ্যাঁ পথ)।' : 'ভাগশেষ 1 (0 নয়), তাই সংখ্যাটি বিজোড় (না পথ)।' },
        { step: 5, nodeId: isEven ? 'out_even' : 'out_odd', pyLines: isEven ? [4] : [5, 6], vars: { n, rem }, cond: '—', output: finalOutput, note: `প্রিন্ট হলো: "${finalOutput}"।` },
        { step: 6, nodeId: 'end', pyLines: [], vars: { n, rem }, cond: '—', output: finalOutput, note: 'প্রোগ্রাম শেষ হলো।' }
      ];
      return { problemId, isEven, rem, branch: isEven ? 'even' : 'odd', output: finalOutput, varCols: ['n', 'rem'], steps };
    }

    return null;
  }

  /* ---------- 4. Type boxes: input() casting & identifier checker ---------- */
  const CAST_TARGETS = ['str', 'int', 'float', 'bool'];

  // int() and float() in Python 3 also accept Bengali digits and an underscore between two digits
  const normalizeDigits = s => s.trim()
    .replace(/[০-৯]/g, d => String(d.charCodeAt(0) - 0x09E6))
    .replace(/([0-9])_(?=[0-9])/g, '$1');

  // Whole numbers of any length stay exact, as in Python
  function parsePyInt(raw) {
    const t = normalizeDigits(raw);
    return /^[+-]?[0-9]+$/.test(t) ? BigInt(t.replace(/^\+/, '')) : null;
  }

  function parsePyFloat(raw) {
    const t = normalizeDigits(raw);
    if (/^[+-]?(?:[0-9]+\.?[0-9]*|\.[0-9]+)(?:[eE][+-]?[0-9]+)?$/.test(t)) return Number(t);
    if (/^[+-]?(?:inf|infinity)$/i.test(t)) return t[0] === '-' ? -Infinity : Infinity;
    if (/^[+-]?nan$/i.test(t)) return NaN;
    return null;
  }

  const plainNumber = big => (Number.isSafeInteger(Number(big)) ? Number(big) : big);

  function castInput(raw, target) {
    if (typeof raw !== 'string' || raw.length > 40) return null;
    if (!CAST_TARGETS.includes(target)) return null;

    if (target === 'str') {
      return {
        ok: true,
        raw,
        target: 'str',
        value: raw,
        type: 'str',
        display: pyFormat(raw, 'str'),
        error: null,
        note: 'input() থেকে পাওয়া মান আগে থেকেই str (টেক্সট)। str() করলে সেটি টেক্সটই থাকে।'
      };
    }

    if (target === 'bool') {
      const val = raw.length > 0;
      const disp = pyFormat(val, 'bool');
      let note;
      if (raw.length === 0) {
        note = 'খালি স্ট্রিং ""-এর দৈর্ঘ্য ০, তাই bool("") হয় False।';
      } else if (raw === 'False' || raw === '0') {
        note = `সতর্ক থাকো! "${raw}" খালি নয় (দৈর্ঘ্য ${raw.length}), তাই bool("${raw}") হয় True — False নয়!`;
      } else {
        note = `"${raw}" একটি অ-খালি স্ট্রিং (দৈর্ঘ্য ${raw.length}), তাই bool() এর মান True।`;
      }
      return { ok: true, raw, target: 'bool', value: val, type: 'bool', display: disp, error: null, note };
    }

    const trimmed = raw.trim();

    if (target === 'int') {
      if (trimmed.length === 0) {
        return {
          ok: false, raw, target: 'int', value: null, type: 'error', display: 'ValueError',
          error: 'ValueError',
          note: 'খালি লেখা থেকে পূর্ণসংখ্যা বানানো যায় না, তাই int() দিলে ValueError দেখায়।'
        };
      }
      const big = parsePyInt(raw);
      if (big !== null) {
        const text = String(big);
        return {
          ok: true, raw, target: 'int', value: plainNumber(big), type: 'int', display: text, error: null,
          note: `"${raw}" বৈধ পূর্ণসংখ্যার লেখা, তাই int() একে পূর্ণসংখ্যা ${text}-এ রূপান্তর করেছে।`
        };
      }
      if (/^[+-]?(?:[0-9]+\.[0-9]*|\.[0-9]+)$/.test(normalizeDigits(raw))) {
        return {
          ok: false, raw, target: 'int', value: null, type: 'error', display: 'ValueError',
          error: 'ValueError',
          note: `int("${raw}") সরাসরি দশমিক বিন্দুযুক্ত স্ট্রিং নিতে পারে না → ValueError! আগে float("${raw}") তারপর int() করতে হয়।`
        };
      }
      return {
        ok: false, raw, target: 'int', value: null, type: 'error', display: 'ValueError',
        error: 'ValueError',
        note: `"${raw}"-এ অঙ্ক ছাড়া অন্য অক্ষর আছে, তাই int() করতে গেলে ValueError হয়।`
      };
    }

    if (target === 'float') {
      if (trimmed.length === 0) {
        return {
          ok: false, raw, target: 'float', value: null, type: 'error', display: 'ValueError',
          error: 'ValueError',
          note: 'খালি লেখা থেকে দশমিক সংখ্যা বানানো যায় না → ValueError।'
        };
      }
      const num = parsePyFloat(raw);
      if (num !== null) {
        const disp = pyFloatRepr(num);
        const finite = Number.isFinite(num);
        return {
          ok: true, raw, target: 'float', value: finite ? num : null, type: 'float', display: disp, error: null,
          note: finite
            ? `"${raw}" বৈধ সংখ্যা, তাই float() একে দশমিক মান ${disp}-এ রূপান্তর করেছে।`
            : `float("${raw}") কোনো ত্রুটি দেয় না, পাইথন একে বিশেষ float মান ${disp} হিসেবে রাখে।`
        };
      }
      return {
        ok: false, raw, target: 'float', value: null, type: 'error', display: 'ValueError',
        error: 'ValueError',
        note: `"${raw}" কোনো বৈধ সংখ্যা নয়, তাই float() করতে গেলে ValueError হয়।`
      };
    }

    return null;
  }

  function compareConcatVsAdd(rawA, rawB) {
    if (typeof rawA !== 'string' || typeof rawB !== 'string' || rawA.length > 40 || rawB.length > 40) return null;
    const concatVal = rawA + rawB;
    const aInt = parsePyInt(rawA), bInt = parsePyInt(rawB);
    if (aInt !== null && bInt !== null) {
      const sum = aInt + bInt;
      return {
        concat: { expr: `"${rawA}" + "${rawB}"`, display: `"${concatVal}"`, type: 'str' },
        numeric: { ok: true, mode: 'int', expr: `int("${rawA}") + int("${rawB}")`, value: plainNumber(sum), display: String(sum), type: 'int' }
      };
    }
    const aFlt = parsePyFloat(rawA), bFlt = parsePyFloat(rawB);
    if (aFlt !== null && bFlt !== null) {
      const sum = aFlt + bFlt;
      return {
        concat: { expr: `"${rawA}" + "${rawB}"`, display: `"${concatVal}"`, type: 'str' },
        numeric: { ok: true, mode: 'float', expr: `float("${rawA}") + float("${rawB}")`, value: Number.isFinite(sum) ? sum : null, display: pyFloatRepr(sum), type: 'float' }
      };
    }
    return {
      concat: { expr: `"${rawA}" + "${rawB}"`, display: `"${concatVal}"`, type: 'str' },
      numeric: { ok: false, mode: 'error', expr: `int("${rawA}") + int("${rawB}")`, value: null, display: 'ValueError', type: 'error' }
    };
  }

  // Official Python 3.13 keyword.kwlist (35 keywords)
  const PYTHON_KEYWORDS = [
    'False', 'None', 'True', 'and', 'as', 'assert', 'async', 'await',
    'break', 'class', 'continue', 'def', 'del', 'elif', 'else', 'except',
    'finally', 'for', 'from', 'global', 'if', 'import', 'in', 'is',
    'lambda', 'nonlocal', 'not', 'or', 'pass', 'raise', 'return', 'try',
    'while', 'with', 'yield'
  ];
  const KEYWORD_SET = new Set(PYTHON_KEYWORDS);
  const BUILTIN_WARN = new Set(['print', 'input', 'int', 'float', 'str', 'bool', 'type', 'len', 'sum', 'list', 'dict', 'set', 'tuple', 'max', 'min', 'id']);

  function checkIdentifier(name) {
    if (typeof name !== 'string' || name.length > 40) return null;
    const isEmpty = name.length === 0;
    const hasSpace = /\s/.test(name);
    const startsDigit = /^[0-9]/.test(name);
    const asciiOk = !isEmpty && /^[A-Za-z0-9_]+$/.test(name);
    const isKeyword = KEYWORD_SET.has(name);
    const isBuiltin = BUILTIN_WARN.has(name);

    const rules = [
      { id: 'nonempty', label: 'খালি নয়', pass: !isEmpty },
      { id: 'nospace', label: 'ফাঁকা স্থান নেই', pass: !isEmpty && !hasSpace },
      { id: 'nodigit', label: 'অঙ্ক দিয়ে শুরু নয়', pass: !isEmpty && !startsDigit },
      { id: 'chars', label: 'শুধু A–Z, a–z, 0–9 ও _', pass: asciiOk },
      { id: 'nokw', label: 'পাইথনের কীওয়ার্ড নয়', pass: !isEmpty && !isKeyword }
    ];

    if (isEmpty) {
      return { valid: false, reason: 'empty', warning: null, name, rules, message: 'একটি চলকের নাম লেখো (যেমন student_marks বা _count)।' };
    }
    if (hasSpace) {
      return { valid: false, reason: 'space', warning: null, name, rules, message: 'চলকের নামে ফাঁকা স্থান (space) রাখা যাবে না; বদলে আন্ডারস্কোর (_) ব্যবহার করো।' };
    }
    if (startsDigit) {
      return { valid: false, reason: 'starts-digit', warning: null, name, rules, message: `"${name}" অঙ্ক (${name[0]}) দিয়ে শুরু হয়েছে! চলকের নাম কখনো অঙ্ক দিয়ে শুরু হতে পারে না → SyntaxError।` };
    }
    if (!asciiOk && /^[\p{L}_][\p{L}\p{M}\p{Nd}_]*$/u.test(name)) {
      return { valid: false, reason: 'non-english', warning: null, name, rules, message: `"${name}"-এ ইংরেজি ছাড়া অন্য ভাষার অক্ষর আছে। বইয়ের নিয়মে এটি চলে না, তাই পরীক্ষায় ও নিজের কোডে শুধু ইংরেজি অক্ষর ব্যবহার করো। (বাড়তি জানা: পাইথন ৩ নিজে এমন নামও মেনে নেয়।)` };
    }
    if (!asciiOk) {
      const bad = (name.match(/[^A-Za-z0-9_]/) || [''])[0];
      return { valid: false, reason: 'bad-char', warning: null, name, rules, message: `"${bad}" চিহ্নটি আদর্শ চলকের নামে বৈধ নয়; শুধু ইংরেজি অক্ষর (A–Z, a–z), অঙ্ক (0–9) ও আন্ডারস্কোর (_) ব্যবহার করো।` };
    }
    if (isKeyword) {
      return { valid: false, reason: 'keyword', warning: null, name, rules, message: `"${name}" পাইথনের সংরক্ষিত শব্দ (keyword); একে চলকের নাম করা যাবে না → SyntaxError।` };
    }
    if (isBuiltin) {
      return { valid: true, reason: null, warning: 'builtin', name, rules, message: `"${name}" ব্যাকরণগতভাবে বৈধ, তবে এটি পাইথনের বিল্ট-ইন ফাংশন/টাইপের নাম! এটি ব্যবহার করলে আসল ${name}() ঢেকে যাবে — এড়িয়ে চলাই ভালো।` };
    }
    return { valid: true, reason: null, warning: null, name, rules, message: `"${name}" একটি বৈধ পাইথন চলকের নাম!` };
  }

  /* ---------- 5. Logical operator truth tables ---------- */
  function logicalTruthTable(op) {
    if (op === 'not') {
      return [
        { in: [true], out: false },
        { in: [false], out: true }
      ];
    }
    if (op === 'and' || op === 'or') {
      const pairs = [[true, true], [true, false], [false, true], [false, false]];
      return pairs.map(([p, q]) => ({
        in: [p, q],
        out: op === 'and' ? (p && q) : (p || q)
      }));
    }
    return null;
  }

  return {
    TEA_STEPS,
    TEA_DEFAULT_ORDER,
    TEA_PRESETS,
    simulateTea,
    pyDiv,
    pyFloorDiv,
    pyMod,
    pyFormat,
    EXPRESSIONS,
    evalExpression,
    FLOWCHART_PROBLEMS,
    runFlowchart,
    CAST_TARGETS,
    castInput,
    compareConcatVsAdd,
    PYTHON_KEYWORDS,
    checkIdentifier,
    logicalTruthTable
  };
});
