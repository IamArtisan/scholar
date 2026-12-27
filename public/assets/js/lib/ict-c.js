// Pure functions for HSC ICT Chapter 5 (C Programming Basics — HSC 2027),
// checked by tests/ict-c.test.mjs against real C (clang) output.
// Works in the browser (window.IctC) and in Node.
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.IctC = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const isInt = n => Number.isSafeInteger(n);
  const inRange = (n, lo, hi) => isInt(n) && n >= lo && n <= hi;
  const cleanZero = n => (Object.is(n, -0) || n === 0 ? 0 : n);

  function fmtCFloat(n, digits = 6) {
    if (typeof n !== 'number' || !Number.isFinite(n)) return null;
    const v = Math.abs(n) < 1e-12 ? 0 : n;
    const s = v.toFixed(digits);
    return s === '-0.' + '0'.repeat(digits) ? '0.' + '0'.repeat(digits) : s;
  }

  /* ---------- 1. Hero Hook: C Program Block Stack ---------- */
  const BLOCKS = [
    { id: 'include', code: '#include <stdio.h>', role: 'হেডার ফাইল সংযোগ', short: 'হেডার (#include)' },
    { id: 'main', code: 'int main(void)', role: 'প্রোগ্রামের শুরুর বিন্দু', short: 'main() শিরোনাম' },
    { id: 'decl', code: '    int a = 12, b = 8;', role: 'চলক ঘোষণা ও মান', short: 'চলক ঘোষণা' },
    { id: 'semi', code: '    printf("Sum = %d\\n", a + b);', role: 'আউটপুট স্টেটমেন্টের শেষ চিহ্ন', short: 'printf-এর সেমিকোলন (;)' },
    { id: 'ret', code: '    return 0;', role: 'অপারেটিং সিস্টেমে ০ ফেরত', short: 'return 0;' },
    { id: 'brace', code: '}', role: 'main ব্লকের সমাপ্তি বন্ধনী', short: 'শেষ ব্রেস (})' }
  ];

  const BLOCK_PRESETS = {
    all: { label: 'সব ঠিক আছে', missing: [] },
    noInclude: { label: 'হেডার সরাও', missing: ['include'] },
    noMain: { label: 'main সরাও', missing: ['main'] },
    noSemi: { label: 'সেমিকোলন সরাও', missing: ['semi'] },
    noBrace: { label: 'শেষ ব্রেস সরাও', missing: ['brace'] },
    noRet: { label: 'return 0 সরাও', missing: ['ret'] }
  };

  function analyzeProgram(present) {
    if (!present || typeof present !== 'object') return null;
    for (const b of BLOCKS) {
      if (typeof present[b.id] !== 'boolean') return null;
    }

    const lines = [
      { id: 'include', text: present.include ? '#include <stdio.h>' : '/* #include <stdio.h> সরানো হয়েছে */', present: present.include },
      { id: 'main', text: present.main ? 'int main(void) {' : '/* int main(void) সরানো হয়েছে */ {', present: present.main },
      { id: 'decl', text: present.decl ? '    int a = 12, b = 8;' : '    /* int a = 12, b = 8; সরানো হয়েছে */', present: present.decl },
      { id: 'semi', text: present.semi ? '    printf("Sum = %d\\n", a + b);' : '    printf("Sum = %d\\n", a + b)  /* ; নেই */', present: present.semi },
      { id: 'ret', text: present.ret ? '    return 0;' : '    /* return 0; সরানো হয়েছে */', present: present.ret },
      { id: 'brace', text: present.brace ? '}' : '/* শেষ } সরানো হয়েছে */', present: present.brace }
    ];

    const steps = [];
    // 1. Preprocessor check
    if (present.include) {
      steps.push(['১. প্রিপ্রসেসর', '#include <stdio.h> যুক্ত হয়েছে — printf ফাংশনের ঘোষণা কম্পাইলার জানে।']);
    } else {
      steps.push(['১. প্রিপ্রসেসর', 'stdio.h বাদ পড়েছে — printf কী তা কম্পাইলার চিনতে পারবে না।']);
    }

    // 2. Syntax & structure checks (in real compiler order)
    if (!present.main) {
      steps.push(['২. সিনট্যাক্স বিশ্লেষণ', 'ফাংশনের শিরোনাম int main(void) নেই; খোলা { এর আগে বৈধ ঘোষণা পাওয়া যায়নি।']);
      return {
        ok: false,
        status: 'error',
        stage: 'কম্পাইল ত্রুটি (Syntax Error)',
        errorTitle: 'main() ফাংশন অনুপস্থিত',
        errorMsg: 'প্রতিটি C প্রোগ্রাম main() ফাংশন থেকে শুরু হয়। int main(void) না থাকলে কম্পাইলার প্রোগ্রামের শুরুর বিন্দুই খুঁজে পায় না।',
        compilerMsg: "error: expected identifier or '(' before '{'",
        output: null,
        steps,
        lines
      };
    }

    if (!present.semi) {
      steps.push(['২. সিনট্যাক্স বিশ্লেষণ', 'printf(...) লাইনের শেষে সেমিকোলন (;) নেই! কম্পাইলার এখানেই থেমে যাবে।']);
      return {
        ok: false,
        status: 'error',
        stage: 'কম্পাইল ত্রুটি (Syntax Error)',
        errorTitle: 'সেমিকোলন (;) বাদ পড়েছে',
        errorMsg: 'C ভাষায় প্রতিটি স্টেটমেন্টের শেষে সেমিকোলন (;) দিতে হয়। না দিলে কম্পাইলার পরের লাইনে গিয়ে ত্রুটি দেখায়।',
        compilerMsg: "error: expected ';' before 'return' (or '}')",
        output: null,
        steps,
        lines
      };
    }

    if (!present.brace) {
      steps.push(['২. সিনট্যাক্স বিশ্লেষণ', 'main()-এর শুরুতে { আছে, কিন্তু শেষে বন্ধ করার } নেই!']);
      return {
        ok: false,
        status: 'error',
        stage: 'কম্পাইল ত্রুটি (Syntax Error)',
        errorTitle: 'সমাপ্তি বন্ধনী (}) অনুপস্থিত',
        errorMsg: 'প্রতিটি খোলা কার্লি ব্রেস { এর জোড়া হিসেবে একটি বন্ধ কার্লি ব্রেস } থাকতে হয়। না থাকলে ফাইলের শেষে গিয়ে কম্পাইলার ত্রুটি দেয়।',
        compilerMsg: "error: expected '}' at end of input",
        output: null,
        steps,
        lines
      };
    }

    if (!present.include) {
      steps.push(['২. ঘোষণা যাচাই', 'stdio.h না থাকায় printf ফাংশনটি অঘোষিত (undeclared)।']);
      return {
        ok: false,
        status: 'error',
        stage: 'কম্পাইল ত্রুটি (Undeclared Function)',
        errorTitle: 'হেডার ফাইল <stdio.h> নেই',
        errorMsg: 'printf এবং scanf-এর ঘোষণা থাকে <stdio.h> হেডার ফাইলে। এটি বাদ দিলে আধুনিক C (C99/C11) কম্পাইলার ত্রুটি দেখায়।',
        compilerMsg: "error: call to undeclared library function 'printf'",
        output: null,
        steps,
        lines
      };
    }

    if (!present.decl) {
      steps.push(['২. ঘোষণা যাচাই', 'printf-এ a ও b ব্যবহার করা হয়েছে, কিন্তু তাদের ডেটা টাইপ ঘোষণা করা হয়নি।']);
      return {
        ok: false,
        status: 'error',
        stage: 'কম্পাইল ত্রুটি (Undeclared Variable)',
        errorTitle: 'চলক a ও b ঘোষণা করা হয়নি',
        errorMsg: 'C ভাষায় কোনো চলক ব্যবহার করার আগেই তার ডেটা টাইপ (যেমন int a, b;) ঘোষণা করতে হয়।',
        compilerMsg: "error: use of undeclared identifier 'a'",
        output: null,
        steps,
        lines
      };
    }

    steps.push(['২. সিনট্যাক্স ও ঘোষণা', 'সব ব্লক ও সেমিকোলন ঠিক আছে; a = 12, b = 8 মেমোরিতে বরাদ্দ হয়েছে।']);
    if (!present.ret) {
      steps.push(['৩. নির্বাহ (C99/C11 নিয়ম)', 'return 0; না লিখলেও C99/C11-এ main() শেষে স্বয়ংক্রিয়ভাবে 0 ফেরত দেয়, তবে স্পষ্টভাবে return 0; লেখা ভালো অভ্যাস।']);
      return {
        ok: true,
        status: 'warn',
        stage: 'সফল (সতর্কতা: return 0; নেই)',
        errorTitle: 'প্রোগ্রাম চলবে, তবে return 0; লেখা উত্তম',
        errorMsg: 'C99 ও পরবর্তী স্ট্যান্ডার্ডে main()-এর শেষে return 0; না দিলেও কম্পাইলার নিজে 0 ফেরত দেয়। তবে পরীক্ষায় ও ভালো অভ্যাসে return 0; লেখা উচিত।',
        compilerMsg: 'Compiled OK (implicit return 0 in C99+)',
        output: 'Sum = 20',
        steps,
        lines
      };
    }

    steps.push(['৩. নির্বাহ ও আউটপুট', 'a + b = 12 + 8 = 20; printf ছাপবে Sum = 20 এবং return 0; সফল সমাপ্তি জানাবে।']);
    return {
      ok: true,
      status: 'ok',
      stage: 'সফলভাবে কম্পাইল ও নির্বাহ হয়েছে',
      errorTitle: 'কোনো ত্রুটি নেই!',
      errorMsg: 'সব অংশ সঠিক স্থানে আছে। কম্পাইলার কোনো ত্রুটি ছাড়াই মেশিন কোড তৈরি করেছে এবং আউটপুট দেখিয়েছে।',
      compilerMsg: 'Compiled OK · Exit code 0',
      output: 'Sum = 20',
      steps,
      lines
    };
  }

  /* ---------- 2. Memory Boxes (Data Types & sizeof) ---------- */
  const DATA_TYPES = {
    int: {
      key: 'int',
      label: 'int (পূর্ণসংখ্যা)',
      bytes: 4,
      bits: 32,
      spec: '%d',
      rangeText: '−2,147,483,648 থেকে 2,147,483,647',
      note: 'সাধারণত ৪ বাইট (৩২ বিট); কম্পাইলার ও সিস্টেমভেদে ভিন্ন হতে পারে।'
    },
    float: {
      key: 'float',
      label: 'float (দশমিক সংখ্যা)',
      bytes: 4,
      bits: 32,
      spec: '%f',
      rangeText: 'প্রায় ±3.4 × 10³⁸ (৬–৭ অঙ্ক নির্ভুল)',
      note: 'সাধারণত ৪ বাইট (IEEE 754 সিঙ্গল প্রিসিশন)।'
    },
    double: {
      key: 'double',
      label: 'double (উচ্চ নির্ভুল দশমিক)',
      bytes: 8,
      bits: 64,
      spec: '%lf (scanf) / %f (printf)',
      rangeText: 'প্রায় ±1.7 × 10³⁰⁸ (১৫–১৬ অঙ্ক নির্ভুল)',
      note: 'সাধারণত ৮ বাইট (IEEE 754 ডাবল প্রিসিশন)।'
    },
    char: {
      key: 'char',
      label: 'char (একক বর্ণ)',
      bytes: 1,
      bits: 8,
      spec: '%c',
      rangeText: 'ASCII 0 থেকে 127 (সাইনড −128 থেকে 127)',
      note: 'C স্ট্যান্ডার্ড অনুযায়ী char সব সময় ১ বাইট।'
    }
  };

  function inspectType(typeKey, val) {
    const meta = DATA_TYPES[typeKey];
    if (!meta) return null;

    if (typeKey === 'char') {
      let code;
      let ch;
      if (typeof val === 'string') {
        if (val.length !== 1) return null;
        code = val.charCodeAt(0);
        if (code < 32 || code > 126) return null;
        ch = val;
      } else if (inRange(val, 32, 126)) {
        code = val;
        ch = String.fromCharCode(val);
      } else {
        return null;
      }
      const bin = code.toString(2).padStart(8, '0');
      const hex = '0x' + code.toString(16).toUpperCase().padStart(2, '0');
      return {
        type: 'char',
        meta,
        decl: `char c = '${ch}';`,
        stored: ch,
        ascii: code,
        binary: bin,
        formatted: ch,
        printfCode: `printf("%c (%d)", c, c);`,
        printfOut: `${ch} (${code})`,
        truncated: false,
        byteCells: [{ addr: '0x1000', hex, label: bin }],
        steps: [
          ['ঘোষণা', `char c = '${ch}'; → মেমোরিতে ১ বাইট (৮ বিট) জায়গা বরাদ্দ হয়।`],
          ['ASCII কোড', `'${ch}' বর্ণের ASCII মান ${code}, বাইনারিতে ${bin} (${hex})।`],
          ['আউটপুট', `%c দিয়ে ছাপলে '${ch}' এবং %d দিয়ে ছাপলে ${code} দেখাবে।`]
        ]
      };
    }

    if (typeof val !== 'number' || !Number.isFinite(val)) return null;

    if (typeKey === 'int') {
      if (val < -2147483648 || val > 2147483647) return null;
      const truncated = !Number.isInteger(val);
      const stored = cleanZero(Math.trunc(val));
      const buf = new ArrayBuffer(4);
      const view = new DataView(buf);
      view.setInt32(0, stored, false); // big-endian display for clarity
      const byteCells = [];
      for (let i = 0; i < 4; i++) {
        const b = view.getUint8(i);
        byteCells.push({
          addr: '0x' + (0x1000 + i).toString(16).toUpperCase(),
          hex: '0x' + b.toString(16).toUpperCase().padStart(2, '0'),
          label: b.toString(2).padStart(8, '0')
        });
      }
      const steps = [
        ['ঘোষণা', `int x = ${val}; → সাধারণত ৪ বাইট (৩২ বিট) জায়গা বরাদ্দ হয়।`],
        truncated
          ? ['ভগ্নাংশ বাদ (Truncation)', `int শুধু পূর্ণসংখ্যা রাখে! তাই ${val}-এর দশমিক অংশ কেটে গিয়ে ${stored} জমা হবে (রাউন্ড হয় না)।`]
          : ['জমা মান', `মেমোরিতে ২-এর পরিপূরক (2's complement) আকারে ${stored} জমা হয়েছে।`],
        ['আউটপুট', `printf("%d", x); ছাপবে ${stored}।`]
      ];
      return {
        type: 'int',
        meta,
        decl: `int x = ${val};`,
        stored,
        formatted: String(stored),
        printfCode: 'printf("%d", x);',
        printfOut: String(stored),
        truncated,
        byteCells,
        steps
      };
    }

    if (typeKey === 'float') {
      const stored = cleanZero(Math.fround(val));
      const lit = Number.isInteger(val) ? cleanZero(val).toFixed(1) : String(val); // 12f is not valid C, 12.0f is
      const buf = new ArrayBuffer(4);
      const view = new DataView(buf);
      view.setFloat32(0, stored, false);
      const byteCells = [];
      for (let i = 0; i < 4; i++) {
        const b = view.getUint8(i);
        byteCells.push({
          addr: '0x' + (0x1000 + i).toString(16).toUpperCase(),
          hex: '0x' + b.toString(16).toUpperCase().padStart(2, '0'),
          label: 'বাইট ' + (i + 1)
        });
      }
      const f6 = fmtCFloat(stored, 6);
      const f2 = fmtCFloat(stored, 2);
      return {
        type: 'float',
        meta,
        decl: `float y = ${lit}f;`,
        stored,
        formatted: f6,
        printfCode: 'printf("%f | %.2f", y, y);',
        printfOut: `${f6} | ${f2}`,
        truncated: false,
        byteCells,
        steps: [
          ['ঘোষণা', `float y = ${lit}f; → সাধারণত ৪ বাইট (৩২ বিট) জায়গা বরাদ্দ হয়।`],
          ['সিঙ্গল প্রিসিশন', `float প্রায় ৬–৭ ঘর পর্যন্ত নির্ভুল থাকে; %f ডিফল্টভাবে দশমিকের পর ৬ ঘর ছাপে।`],
          ['আউটপুট', `%f ছাপবে ${f6} এবং %.2f ছাপবে ${f2}।`]
        ]
      };
    }

    // double
    const stored = cleanZero(val);
    const buf = new ArrayBuffer(8);
    const view = new DataView(buf);
    view.setFloat64(0, stored, false);
    const byteCells = [];
    for (let i = 0; i < 8; i++) {
      const b = view.getUint8(i);
      byteCells.push({
        addr: '0x' + (0x1000 + i).toString(16).toUpperCase(),
        hex: '0x' + b.toString(16).toUpperCase().padStart(2, '0'),
        label: 'বাইট ' + (i + 1)
      });
    }
    const f6 = fmtCFloat(stored, 6);
    const f2 = fmtCFloat(stored, 2);
    return {
      type: 'double',
      meta,
      decl: `double z = ${val};`,
      stored,
      formatted: f6,
      printfCode: 'printf("%f | %.2f", z, z);',
      printfOut: `${f6} | ${f2}`,
      truncated: false,
      byteCells,
      steps: [
        ['ঘোষণা', `double z = ${val}; → সাধারণত ৮ বাইট (৬৪ বিট) জায়গা বরাদ্দ হয়।`],
        ['ডাবল প্রিসিশন', `float-এর দ্বিগুণ মেমোরি নিয়ে প্রায় ১৫–১৬ ঘর পর্যন্ত নির্ভুল হিসাব রাখে।`],
        ['আউটপুট', `scanf-এ %lf ব্যবহার করতে হয়; printf-এ %f ছাপবে ${f6} এবং %.2f ছাপবে ${f2}।`]
      ]
    };
  }

  /* ---------- 3. C Arithmetic & Expression Evaluator ---------- */
  function cDiv(a, b) {
    if (!isInt(a) || !isInt(b) || b === 0) return null;
    return cleanZero(Math.trunc(a / b));
  }

  function cMod(a, b) {
    if (!isInt(a) || !isInt(b) || b === 0) return null;
    return cleanZero(a % b);
  }

  const EXPRESSIONS = [
    { id: 'mulAdd', code: 'a + b * 2', desc: 'গুণের প্রাধান্য যোগের চেয়ে বেশি' },
    { id: 'parenMul', code: '(a + b) * 2', desc: 'বন্ধনীর কাজ সবার আগে হয়' },
    { id: 'intDiv', code: 'a / b', desc: 'দুটি int ভাগ করলে দশমিক অংশ বাদ পড়ে (০-এর দিকে)' },
    { id: 'mod', code: 'a % b', desc: 'C-তে ভাগশেষের চিহ্ন সব সময় ভাজ্যের (a) মতো হয়' },
    { id: 'castDiv', code: '(double)a / b', desc: 'টাইপ কাস্টিং করলে ভগ্নাংশসহ ভাগফল মেলে' },
    { id: 'avgInt', code: '(a + b) / 2', desc: 'পূর্ণসংখ্যার গড় — বিজোড় যোগফলে .5 হারিয়ে যায়' },
    { id: 'avgFloat', code: '(a + b) / 2.0', desc: '2.0 থাকায় সঠিক দশমিক গড় পাওয়া যায়' },
    { id: 'mixArith', code: 'a + b / 2 - a % 3', desc: '/ ও % একই স্তরের, বাম থেকে ডানে চলে' },
    { id: 'relAnd', code: 'a > b && b >= 0', desc: 'তুলনা আগে, তারপর লজিক্যাল && (ফলাফল 1 বা 0)' },
    { id: 'ternary', code: '!(a > 0) ? -a : a', desc: 'টার্নারি অপারেটর দিয়ে পরম মান |a|' }
  ];

  function evalExpression(exprId, a, b) {
    if (!inRange(a, -20, 20) || !inRange(b, -20, 20)) return null;
    const found = EXPRESSIONS.find(e => e.id === exprId);
    if (!found) return null;

    const steps = [];
    let result = null;
    let resultType = 'int';

    if (exprId === 'mulAdd') {
      const m = cleanZero(b * 2);
      result = cleanZero(a + m);
      steps.push(['১. প্রাধান্য অনুযায়ী আগে গুণ (*)', `${b} * 2 = ${m} (int)`]);
      steps.push(['২. তারপর যোগ (+)', `${a} + ${m} = ${result} (int)`]);
    } else if (exprId === 'parenMul') {
      const s = cleanZero(a + b);
      result = cleanZero(s * 2);
      steps.push(['১. আগে বন্ধনীর ভেতর (a + b)', `${a} + ${b} = ${s} (int)`]);
      steps.push(['২. তারপর গুণ (*)', `${s} * 2 = ${result} (int)`]);
    } else if (exprId === 'intDiv') {
      if (b === 0) {
        return {
          ok: false,
          expr: found,
          a,
          b,
          error: 'শূন্য দিয়ে ভাগ (Division by Zero) C ভাষায় অসংজ্ঞায়িত (Undefined Behavior) — প্রোগ্রাম ক্র্যাশ করে!',
          result: null,
          resultType: 'error',
          formatted: 'ত্রুটি (b = 0)',
          steps: [['ভাগ যাচাই', `b = 0 হওয়ায় ${a} / 0 করা যাবে না।`]]
        };
      }
      const exact = a / b;
      result = cDiv(a, b);
      steps.push(['১. সাধারণ গাণিতিক ভাগফল', `${a} ÷ ${b} = ${fmtCFloat(exact, 4)}`]);
      steps.push(['২. C পূর্ণসংখ্যা ভাগ (০-এর দিকে ছাঁটাই)', `${a} / ${b} = ${result} (int)`]);
    } else if (exprId === 'mod') {
      if (b === 0) {
        return {
          ok: false,
          expr: found,
          a,
          b,
          error: 'শূন্য দিয়ে মডুলাস (%) করা অসংজ্ঞায়িত — b-এর মান ০ ছাড়া অন্য কিছু দাও।',
          result: null,
          resultType: 'error',
          formatted: 'ত্রুটি (b = 0)',
          steps: [['ভাগশেষ যাচাই', `b = 0 হওয়ায় ${a} % 0 করা যাবে না।`]]
        };
      }
      const q = cDiv(a, b);
      result = cMod(a, b);
      steps.push(['১. আগে পূর্ণসংখ্যা ভাগফল q = a / b', `${a} / ${b} = ${q}`]);
      steps.push(['২. C নিয়ম: a % b = a − (a / b) * b', `${a} − (${q}) * (${b}) = ${result} (int)`]);
    } else if (exprId === 'castDiv') {
      if (b === 0) {
        return {
          ok: false,
          expr: found,
          a,
          b,
          error: 'ভাজক b = 0 হলে ভাগ করা যাবে না।',
          result: null,
          resultType: 'error',
          formatted: 'ত্রুটি (b = 0)',
          steps: [['ভাগ যাচাই', `b = 0 হওয়ায় (${a}.0) / 0 এড়িয়ে চলা হলো।`]]
        };
      }
      result = cleanZero(a / b);
      resultType = 'double';
      steps.push(['১. টাইপ কাস্টিং (double)a', `${a} → ${fmtCFloat(a, 1)} (double)`]);
      const negZero = a === 0 && b < 0; // real C keeps the sign: 0.0 / -5 prints -0.000000
      steps.push(['২. ভগ্নাংশসহ ভাগ', `${fmtCFloat(a, 1)} / ${b} = ${negZero ? '-' : ''}${fmtCFloat(result, 6)} (double)`]);
      if (negZero) steps.push(['৩. চিহ্নসহ শূন্য', '-0.0 আর 0.0 সমান; double শূন্যের চিহ্নও মনে রাখে']);
    } else if (exprId === 'avgInt') {
      const s = cleanZero(a + b);
      result = cDiv(s, 2);
      steps.push(['১. আগে বন্ধনী (a + b)', `${a} + ${b} = ${s} (int)`]);
      steps.push(['২. দুটি int ভাগ (2 দিয়ে)', `${s} / 2 = ${result} (int)${s % 2 !== 0 ? ' — .5 বাদ পড়েছে!' : ''}`]);
    } else if (exprId === 'avgFloat') {
      const s = cleanZero(a + b);
      result = cleanZero(s / 2.0);
      resultType = 'double';
      steps.push(['১. আগে বন্ধনী (a + b)', `${a} + ${b} = ${s} (int)`]);
      steps.push(['২. 2.0 (double) দিয়ে ভাগ', `${s} / 2.0 = ${fmtCFloat(result, 6)} (double)`]);
    } else if (exprId === 'mixArith') {
      const q = cDiv(b, 2);
      const r = cMod(a, 3);
      const s = cleanZero(a + q);
      result = cleanZero(s - r);
      steps.push(['১. বামে প্রথম উচ্চ প্রাধান্য: b / 2', `${b} / 2 = ${q} (int)`]);
      steps.push(['২. পরের উচ্চ প্রাধান্য: a % 3', `${a} % 3 = ${r} (int)`]);
      steps.push(['৩. যোগ-বিয়োগ বাম থেকে ডানে', `${a} + (${q}) = ${s}; তারপর ${s} − (${r}) = ${result} (int)`]);
    } else if (exprId === 'relAnd') {
      const left = a > b ? 1 : 0;
      const right = b >= 0 ? 1 : 0;
      result = left && right ? 1 : 0;
      steps.push(['১. বাম তুলনা: a > b', `${a} > ${b} → ${left} (${left ? 'সত্য' : 'মিথ্যা'})`]);
      if (!left) {
        steps.push(['২. শর্ট-সার্কিট &&', `বাম পাশ 0 (মিথ্যা) হওয়ায় C ডান পাশ (b >= 0) আর পরীক্ষা না করেই 0 দেয়।`]);
      } else {
        steps.push(['২. ডান তুলনা: b >= 0', `${b} >= 0 → ${right} (${right ? 'সত্য' : 'মিথ্যা'})`]);
        steps.push(['৩. লজিক্যাল &&', `${left} && ${right} → ${result} (int)`]);
      }
    } else if (exprId === 'ternary') {
      const pos = a > 0 ? 1 : 0;
      const neg = pos ? 0 : 1;
      result = cleanZero(neg ? -a : a);
      steps.push(['১. বন্ধনী: a > 0', `${a} > 0 → ${pos} (${pos ? 'সত্য' : 'মিথ্যা'})`]);
      steps.push(['২. লজিক্যাল NOT: !(a > 0)', `!${pos} → ${neg}`]);
      steps.push(['৩. টার্নারি (? :) নির্বাচন', neg ? `শর্ত সত্য (1), তাই -a = ${result} (int)` : `শর্ত মিথ্যা (0), তাই a = ${result} (int)`]);
    }

    return {
      ok: true,
      expr: found,
      a,
      b,
      error: null,
      result,
      resultType,
      formatted: resultType === 'double' ? (exprId === 'castDiv' && a === 0 && b < 0 ? '-' : '') + fmtCFloat(result, 6) : String(result),
      steps
    };
  }

  /* ---------- 4. Grade Ladder (else-if) ---------- */
  const GRADE_RULES_OK = [
    { min: 80, cond: 'marks >= 80', grade: 'A+', gpa: '5.00', line: 1 },
    { min: 70, cond: 'marks >= 70', grade: 'A', gpa: '4.00', line: 2 },
    { min: 60, cond: 'marks >= 60', grade: 'A-', gpa: '3.50', line: 3 },
    { min: 50, cond: 'marks >= 50', grade: 'B', gpa: '3.00', line: 4 },
    { min: 40, cond: 'marks >= 40', grade: 'C', gpa: '2.00', line: 5 },
    { min: 33, cond: 'marks >= 33', grade: 'D', gpa: '1.00', line: 6 },
    { min: -Infinity, cond: 'else', grade: 'F', gpa: '0.00', line: 7 }
  ];

  const GRADE_RULES_WRONG = [
    { min: 33, cond: 'marks >= 33', grade: 'D', gpa: '1.00', line: 1 },
    { min: 40, cond: 'marks >= 40', grade: 'C', gpa: '2.00', line: 2 },
    { min: 50, cond: 'marks >= 50', grade: 'B', gpa: '3.00', line: 3 },
    { min: 60, cond: 'marks >= 60', grade: 'A-', gpa: '3.50', line: 4 },
    { min: 70, cond: 'marks >= 70', grade: 'A', gpa: '4.00', line: 5 },
    { min: 80, cond: 'marks >= 80', grade: 'A+', gpa: '5.00', line: 6 },
    { min: -Infinity, cond: 'else', grade: 'F', gpa: '0.00', line: 7 }
  ];

  function gradeMarks(marks, wrongOrder = false) {
    if (!inRange(marks, 0, 100) || typeof wrongOrder !== 'boolean') return null;
    const rules = wrongOrder ? GRADE_RULES_WRONG : GRADE_RULES_OK;
    const checks = [];
    let matchedIndex = -1;
    let grade = 'F';
    let gpa = '0.00';

    for (let i = 0; i < rules.length; i++) {
      const r = rules[i];
      if (matchedIndex !== -1) {
        checks.push({ cond: r.cond, grade: r.grade, gpa: r.gpa, status: 'skipped', line: r.line });
        continue;
      }
      const isElse = r.cond === 'else';
      const passed = isElse ? true : marks >= r.min;
      checks.push({ cond: r.cond, grade: r.grade, gpa: r.gpa, status: passed ? 'hit' : 'miss', line: r.line });
      if (passed) {
        matchedIndex = i;
        grade = r.grade;
        gpa = r.gpa;
      }
    }

    const trueGrade = gradeMarksTrue(marks);
    const bugDetected = wrongOrder && grade !== trueGrade;
    const steps = checks
      .filter(c => c.status !== 'skipped')
      .map((c, idx) => [
        `ধাপ ${idx + 1}: ${c.cond === 'else' ? 'else শাখা' : c.cond.replace('marks', String(marks))}`,
        c.status === 'hit'
          ? `সত্য! তাই গ্রেড "${c.grade}" (GPA ${c.gpa}) নির্ধারিত হলো এবং নিচের শর্তগুলো বাদ পড়ল।`
          : `মিথ্যা (0) — পরের else if শর্তে যাও।`
      ]);
    if (bugDetected) {
      steps.push(['ভুল ক্রমের সমস্যা!', `marks = ${marks}-এর সঠিক গ্রেড ${trueGrade}, কিন্তু marks >= 33 আগে থাকায় প্রথমেই সত্য হয়ে "${grade}" দিয়ে দিয়েছে!`]);
    }

    return { marks, wrongOrder, grade, gpa, trueGrade, bugDetected, matchedIndex, checks, steps };
  }

  function gradeMarksTrue(marks) {
    if (marks >= 80) return 'A+';
    if (marks >= 70) return 'A';
    if (marks >= 60) return 'A-';
    if (marks >= 50) return 'B';
    if (marks >= 40) return 'C';
    if (marks >= 33) return 'D';
    return 'F';
  }

  /* ---------- 5. Flowchart Runner for C ---------- */
  const FLOW_PROBLEMS = {
    largest3: {
      id: 'largest3',
      title: 'তিনটি সংখ্যার মধ্যে বৃহত্তম',
      code: [
        'int a, b, c, max;',
        'scanf("%d %d %d", &a, &b, &c);',
        'if (a >= b && a >= c)',
        '    max = a;',
        'else if (b >= c)',
        '    max = b;',
        'else',
        '    max = c;',
        'printf("Max = %d\\n", max);'
      ]
    },
    evenOdd: {
      id: 'evenOdd',
      title: 'জোড় না বিজোড় নির্ণয়',
      code: [
        'int n;',
        'scanf("%d", &n);',
        'if (n % 2 == 0)',
        '    printf("Even\\n");',
        'else',
        '    printf("Odd\\n");'
      ]
    },
    leapYear: {
      id: 'leapYear',
      title: 'অধিবর্ষ (Leap Year) নির্ণয়',
      code: [
        'int y;',
        'scanf("%d", &y);',
        'if (y % 400 == 0)',
        '    printf("Leap Year\\n");',
        'else if (y % 100 == 0)',
        '    printf("Not Leap Year\\n");',
        'else if (y % 4 == 0)',
        '    printf("Leap Year\\n");',
        'else',
        '    printf("Not Leap Year\\n");'
      ]
    }
  };

  function isLeapYear(y) {
    if (!isInt(y) || y < 1) return null;
    return (y % 400 === 0) || (y % 4 === 0 && y % 100 !== 0);
  }

  function largestOfThree(a, b, c) {
    if (typeof a !== 'number' || typeof b !== 'number' || typeof c !== 'number') return null;
    if (!Number.isFinite(a) || !Number.isFinite(b) || !Number.isFinite(c)) return null;
    return a >= b && a >= c ? a : (b >= c ? b : c);
  }

  function isEven(n) {
    if (!isInt(n)) return null;
    return n % 2 === 0;
  }

  function celsiusToFahrenheit(c) {
    if (typeof c !== 'number' || !Number.isFinite(c)) return null;
    return cleanZero((9 * c) / 5 + 32);
  }

  function runFlowchart(problemId, inputs) {
    if (!FLOW_PROBLEMS[problemId] || !inputs || typeof inputs !== 'object') return null;

    if (problemId === 'largest3') {
      const { a, b, c } = inputs;
      if (!inRange(a, -99, 99) || !inRange(b, -99, 99) || !inRange(c, -99, 99)) return null;
      const steps = [];
      steps.push({ node: 'start', line: 0, vars: '—', output: '—', note: 'প্রোগ্রাম শুরু; a, b, c, max চলক তৈরি হলো।' });
      steps.push({ node: 'input', line: 1, vars: `a=${a}, b=${b}, c=${c}`, output: '—', note: `scanf দিয়ে ইনপুট নেওয়া হলো: a = ${a}, b = ${b}, c = ${c}।` });
      const cond1 = a >= b && a >= c;
      steps.push({
        node: 'd1',
        line: 2,
        vars: `a=${a}, b=${b}, c=${c}`,
        output: '—',
        note: `শর্ত যাচাই: (${a} >= ${b} && ${a} >= ${c}) → ${cond1 ? 'সত্য (হ্যাঁ)' : 'মিথ্যা (না)'}।`
      });
      let max;
      if (cond1) {
        max = a;
        steps.push({ node: 'p1', line: 3, vars: `a=${a}, b=${b}, c=${c}, max=${max}`, output: '—', note: `max-এ a-এর মান (${max}) রাখা হলো।` });
      } else {
        const cond2 = b >= c;
        steps.push({
          node: 'd2',
          line: 4,
          vars: `a=${a}, b=${b}, c=${c}`,
          output: '—',
          note: `পরের শর্ত যাচাই: (${b} >= ${c}) → ${cond2 ? 'সত্য (হ্যাঁ)' : 'মিথ্যা (না)'}।`
        });
        if (cond2) {
          max = b;
          steps.push({ node: 'p2', line: 5, vars: `a=${a}, b=${b}, c=${c}, max=${max}`, output: '—', note: `max-এ b-এর মান (${max}) রাখা হলো।` });
        } else {
          max = c;
          steps.push({ node: 'p3', line: 7, vars: `a=${a}, b=${b}, c=${c}, max=${max}`, output: '—', note: `else শাখা: max-এ c-এর মান (${max}) রাখা হলো।` });
        }
      }
      steps.push({ node: 'out', line: 8, vars: `a=${a}, b=${b}, c=${c}, max=${max}`, output: `Max = ${max}`, note: `printf আউটপুট দেখাল: Max = ${max}।` });
      steps.push({ node: 'end', line: -1, vars: `max=${max}`, output: '—', note: 'প্রোগ্রাম শেষ।' });
      return { problemId, result: max, finalOutput: `Max = ${max}`, steps };
    }

    if (problemId === 'evenOdd') {
      const { n } = inputs;
      if (!inRange(n, -99, 99)) return null;
      const rem = cMod(n, 2);
      const even = rem === 0;
      const out = even ? 'Even' : 'Odd';
      const steps = [
        { node: 'start', line: 0, vars: '—', output: '—', note: 'প্রোগ্রাম শুরু; int n চলক তৈরি হলো।' },
        { node: 'input', line: 1, vars: `n=${n}`, output: '—', note: `scanf দিয়ে n = ${n} ইনপুট নেওয়া হলো।` },
        {
          node: 'd1',
          line: 2,
          vars: `n=${n}, n%2=${rem}`,
          output: '—',
          note: `শর্ত যাচাই: ${n} % 2 == ${rem} → (${rem} == 0) ${even ? 'সত্য (হ্যাঁ)' : 'মিথ্যা (না)'}।`
        },
        even
          ? { node: 'outT', line: 3, vars: `n=${n}`, output: 'Even', note: 'ভাগশেষ 0 হওয়ায় printf ছাপল: Even।' }
          : { node: 'outF', line: 5, vars: `n=${n}`, output: 'Odd', note: `ভাগশেষ ${rem} (শূন্য নয়) হওয়ায় printf ছাপল: Odd।` },
        { node: 'end', line: -1, vars: `n=${n}`, output: '—', note: 'প্রোগ্রাম শেষ।' }
      ];
      return { problemId, result: even, finalOutput: out, steps };
    }

    // leapYear
    const { y } = inputs;
    if (!inRange(y, 1900, 2100)) return null;
    const steps = [
      { node: 'start', line: 0, vars: '—', output: '—', note: 'প্রোগ্রাম শুরু; int y চলক তৈরি হলো।' },
      { node: 'input', line: 1, vars: `y=${y}`, output: '—', note: `scanf দিয়ে বছর y = ${y} নেওয়া হলো।` }
    ];
    let leap = false;
    const r400 = y % 400;
    steps.push({
      node: 'd1',
      line: 2,
      vars: `y=${y}, y%400=${r400}`,
      output: '—',
      note: `শর্ত ১: ${y} % 400 = ${r400} → ${r400 === 0 ? 'সত্য (৪০০ দিয়ে বিভাজ্য!)' : 'মিথ্যা'}।`
    });
    if (r400 === 0) {
      leap = true;
      steps.push({ node: 'outT', line: 3, vars: `y=${y}`, output: 'Leap Year', note: `${y} সাল ৪০০ দিয়ে বিভাজ্য, তাই এটি অধিবর্ষ (Leap Year)।` });
    } else {
      const r100 = y % 100;
      steps.push({
        node: 'd2',
        line: 4,
        vars: `y=${y}, y%100=${r100}`,
        output: '—',
        note: `শর্ত ২: ${y} % 100 = ${r100} → ${r100 === 0 ? 'সত্য (শতাব্দী বছর, কিন্তু ৪০০ দিয়ে বিভাজ্য নয়!)' : 'মিথ্যা'}।`
      });
      if (r100 === 0) {
        leap = false;
        steps.push({ node: 'outF', line: 5, vars: `y=${y}`, output: 'Not Leap Year', note: `${y} সাল ১০০ দিয়ে বিভাজ্য কিন্তু ৪০০ দিয়ে নয় — তাই অধিবর্ষ নয়!` });
      } else {
        const r4 = y % 4;
        steps.push({
          node: 'd3',
          line: 6,
          vars: `y=${y}, y%4=${r4}`,
          output: '—',
          note: `শর্ত ৩: ${y} % 4 = ${r4} → ${r4 === 0 ? 'সত্য (৪ দিয়ে বিভাজ্য)' : 'মিথ্যা'}।`
        });
        if (r4 === 0) {
          leap = true;
          steps.push({ node: 'outT', line: 7, vars: `y=${y}`, output: 'Leap Year', note: `${y} সাল ৪ দিয়ে বিভাজ্য (এবং শতাব্দী বছর নয়) — অধিবর্ষ।` });
        } else {
          leap = false;
          steps.push({ node: 'outF', line: 9, vars: `y=${y}`, output: 'Not Leap Year', note: `${y} সাল ৪ দিয়ে বিভাজ্য নয় — অধিবর্ষ নয়।` });
        }
      }
    }
    const finalOutput = leap ? 'Leap Year' : 'Not Leap Year';
    steps.push({ node: 'end', line: -1, vars: `y=${y}`, output: '—', note: 'প্রোগ্রাম শেষ।' });
    return { problemId, result: leap, finalOutput, steps };
  }

  /* ---------- 6. Switch-case fall-through helper ---------- */
  function switchDemo(choice, withBreak = true) {
    if (!isInt(choice) || typeof withBreak !== 'boolean') return null;
    const out = [];
    if (withBreak) {
      if (choice === 1) out.push('One');
      else if (choice === 2) out.push('Two');
      else if (choice === 3) out.push('Three');
      else out.push('Other');
      return out;
    }
    // Without break: fall-through from matched case to end
    let matched = false;
    if (choice === 1) { matched = true; out.push('One'); }
    if (matched || choice === 2) { matched = true; out.push('Two'); }
    if (matched || choice === 3) { matched = true; out.push('Three'); }
    out.push('Other');
    return out;
  }

  return {
    fmtCFloat,
    BLOCKS,
    BLOCK_PRESETS,
    analyzeProgram,
    DATA_TYPES,
    inspectType,
    cDiv,
    cMod,
    EXPRESSIONS,
    evalExpression,
    GRADE_RULES_OK,
    GRADE_RULES_WRONG,
    gradeMarks,
    FLOW_PROBLEMS,
    isLeapYear,
    largestOfThree,
    isEven,
    celsiusToFahrenheit,
    runFlowchart,
    switchDemo
  };
});
