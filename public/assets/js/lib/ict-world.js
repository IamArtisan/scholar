// Pure calculation and data library for HSC ICT Chapter 1 (ICT: World and Bangladesh Perspective).
// Used by public/hsc/ict/ict-world-and-bangladesh/index.html and tested by tests/ict-world.test.mjs.
// Works in the browser (window.IctWorld) and in Node.
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.IctWorld = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const DEG = Math.PI / 180;
  const isNum = x => typeof x === 'number' && Number.isFinite(x);

  /* ---------- 1. Hero hook: A day in Rangpur ---------- */
  const DAY_MOMENTS = [
    {
      id: 'wake',
      time: 'সকাল ৭:০০',
      title: 'আঙুলের ছাপে ফোন আনলক',
      tech: 'বায়োমেট্রিক্স (Biometrics)',
      domain: 'ব্যক্তিগত নিরাপত্তা',
      section: '#biometrics',
      summary: 'রংপুরের কলেজছাত্রী নাবিলা ঘুম থেকে উঠে আঙুলের ছাপ দিয়ে ফোন খোলে।',
      how: 'ফোনের সেন্সর আঙুলের রেখার মিনিউশিয়া বিন্দুগুলো সংরক্ষিত টেমপ্লেটের সাথে মিলিয়ে দেখে—পাসওয়ার্ড টাইপ করতে হয় না।'
    },
    {
      id: 'class',
      time: 'সকাল ৮:৩০',
      title: 'অনলাইন ক্লাস ও ই-মেইল',
      tech: 'বিশ্বগ্রাম (Global Village)',
      domain: 'শিক্ষা ও যোগাযোগ',
      section: '#global-village',
      summary: 'ঢাকার একজন শিক্ষকের লাইভ অনলাইন ক্লাসে যোগ দেয় এবং ই-মেইলে নোট পায়।',
      how: 'হার্ডওয়্যার, সফটওয়্যার, কানেক্টিভিটি ও ডেটার সমন্বয়ে ভৌগোলিক দূরত্ব কমে এসেছে—এটাই বিশ্বগ্রামের মূল শক্তি।'
    },
    {
      id: 'vr',
      time: 'দুপুর ১২:০০',
      title: 'ল্যাবে ৩ডি VR অনুশীলন',
      tech: 'ভার্চুয়াল রিয়েলিটি (VR)',
      domain: 'সিমুলেশন প্রশিক্ষণ',
      section: '#vr',
      summary: 'কলেজের আইসিটি ক্লাবে VR হেডসেট পরে হৃৎপিণ্ডের ত্রিমাত্রিক মডেল ঘুরে দেখে।',
      how: 'HMD ও মোশন সেন্সর মাথার নড়াচড়া অনুযায়ী ৩ডি ছবি বদলে দেয়, ফলে মনে হয় যেন মডেলটির ভেতরেই আছে (টেলিপ্রেজেন্স)।'
    },
    {
      id: 'farm',
      time: 'বিকেল ৩:০০',
      title: 'বাবার জমিতে স্মার্ট সেচ',
      tech: 'আইওটি ও নির্ভুল কৃষি (IoT)',
      domain: 'নির্ভুল কৃষি',
      section: '#society-economy',
      summary: 'বাবার ফোনে বার্তা আসে—মাটির আর্দ্রতা কমে গেছে, তাই পানির পাম্প চালু করতে হবে।',
      how: 'মাটিতে বসানো IoT সেন্সর তাৎক্ষণিক আর্দ্রতার ডেটা পাঠায়, ফলে ঠিক যতটুকু পানি দরকার ততটুকুই দেওয়া যায়।'
    },
    {
      id: 'ai',
      time: 'বিকেল ৫:০০',
      title: 'AI অনুবাদ ও পড়া বোঝা',
      tech: 'কৃত্রিম বুদ্ধিমত্তা ও মেশিন লার্নিং',
      domain: 'এআই ও অটোমেশন',
      section: '#ai-robotics',
      summary: 'ইংরেজি বিজ্ঞান প্রবন্ধের কঠিন অংশ বুঝতে ভাষা অনুবাদক AI অ্যাপ ব্যবহার করে।',
      how: 'বিপুল পাঠ্য ডেটা থেকে শেখা ডিপ লার্নিং নিউরাল নেটওয়ার্ক বাক্যের অর্থ বুঝে বাংলায় অনুবাদ করে দেয়।'
    },
    {
      id: 'pay',
      time: 'সন্ধ্যা ৭:০০',
      title: 'QR কোডে বইয়ের দাম পরিশোধ',
      tech: 'ই-কমার্স ও ক্যাশলেস লেনদেন',
      domain: 'ডিজিটাল অর্থনীতি',
      section: '#society-economy',
      summary: 'অনলাইন বইয়ের দোকান থেকে রেফারেন্স বই অর্ডার করে বাংলা QR স্ক্যানে টাকা দেয়।',
      how: 'এটি B2C ই-কমার্স ও ই-ব্যাংকিংয়ের উদাহরণ—নগদ টাকা ছাড়াই নিরাপদ ডিজিটাল লেনদেন সম্পন্ন হয়।'
    },
    {
      id: 'ethics',
      time: 'রাত ৯:০০',
      title: 'তথ্যসূত্রসহ অ্যাসাইনমেন্ট জমা',
      tech: 'সাইবার নৈতিকতা (ICT Ethics)',
      domain: 'নৈতিকতা ও নিরাপত্তা',
      section: '#ethics-cyber',
      summary: 'ইন্টারনেট থেকে পড়া তথ্য নিজের ভাষায় লিখে শেষে মূল লেখকের নাম উল্লেখ করে।',
      how: 'অন্যের লেখা হুবহু কপি না করে তথ্যসূত্র উল্লেখ করলে প্লেজিয়ারিজম এড়ানো যায় এবং মেধাস্বত্ব রক্ষা হয়।'
    }
  ];

  /* ---------- 2. Biometric matcher (12 invented minutiae points) ---------- */
  const BIOMETRIC_POINTS = [
    { id: 1, x: 74, y: 54, kind: 'প্রান্তবিন্দু' },
    { id: 2, x: 112, y: 46, kind: 'শাখাবিন্দু' },
    { id: 3, x: 146, y: 60, kind: 'প্রান্তবিন্দু' },
    { id: 4, x: 64, y: 92, kind: 'শাখাবিন্দু' },
    { id: 5, x: 102, y: 84, kind: 'প্রান্তবিন্দু' },
    { id: 6, x: 138, y: 94, kind: 'শাখাবিন্দু' },
    { id: 7, x: 70, y: 132, kind: 'প্রান্তবিন্দু' },
    { id: 8, x: 110, y: 122, kind: 'শাখাবিন্দু' },
    { id: 9, x: 148, y: 134, kind: 'প্রান্তবিন্দু' },
    { id: 10, x: 82, y: 168, kind: 'শাখাবিন্দু' },
    { id: 11, x: 118, y: 162, kind: 'প্রান্তবিন্দু' },
    { id: 12, x: 140, y: 174, kind: 'শাখাবিন্দু' }
  ];

  const BIOMETRIC_PROFILES = [
    {
      id: 'clean',
      label: 'বৈধ ব্যক্তি (পরিষ্কার আঙুল)',
      isGenuine: true,
      matches: [true, true, true, true, true, true, true, true, true, true, true, false]
    },
    {
      id: 'wet',
      label: 'বৈধ ব্যক্তি (ভেজা বা ক্ষত আঙুল)',
      isGenuine: true,
      matches: [true, true, false, true, true, false, true, true, true, false, true, false]
    },
    {
      id: 'impostorA',
      label: 'অপরিচিত ব্যক্তি ক',
      isGenuine: false,
      matches: [false, true, false, false, true, false, false, true, false, false, true, false]
    },
    {
      id: 'impostorB',
      label: 'অপরিচিত ব্যক্তি খ',
      isGenuine: false,
      matches: [false, false, false, true, false, false, false, false, true, false, false, false]
    }
  ];

  function biometricScore(matchFlags, thresholdPct) {
    if (!Array.isArray(matchFlags) || matchFlags.length !== BIOMETRIC_POINTS.length) return null;
    if (!isNum(thresholdPct) || thresholdPct < 0 || thresholdPct > 100) return null;
    let matched = 0;
    for (let i = 0; i < matchFlags.length; i++) {
      if (typeof matchFlags[i] !== 'boolean') return null;
      if (matchFlags[i]) matched++;
    }
    const total = matchFlags.length;
    const scorePct = (matched / total) * 100;
    const accepted = scorePct >= thresholdPct;
    return { matched, total, scorePct, thresholdPct, accepted };
  }

  // Smooth illustrative FAR/FRR model over threshold 0..100%.
  // Guaranteed exact endpoints:
  //   threshold = 0   -> FAR = 100%, FRR = 0%
  //   threshold = 100 -> FAR = 0%,   FRR = 100%
  // Monotonic: FAR decreases and FRR increases with threshold, crossing near 60% (EER).
  function biometricRates(thresholdPct) {
    if (!isNum(thresholdPct) || thresholdPct < 0 || thresholdPct > 100) return null;
    const t = thresholdPct;
    if (t === 0) return { thresholdPct: 0, farPct: 100, frrPct: 0 };
    if (t === 100) return { thresholdPct: 100, farPct: 0, frrPct: 100 };
    // Logistic curves normalized to hit 100/0 cleanly at endpoints
    const sig = (x, mid, k) => 1 / (1 + Math.exp(-k * (x - mid)));
    const f0 = sig(0, 35, -0.11), f1 = sig(100, 35, -0.11);
    const farPct = ((sig(t, 35, -0.11) - f1) / (f0 - f1)) * 100;
    const r0 = sig(0, 82, 0.12), r1 = sig(100, 82, 0.12);
    const frrPct = ((sig(t, 82, 0.12) - r0) / (r1 - r0)) * 100;
    return {
      thresholdPct: t,
      farPct: Math.max(0, Math.min(100, farPct)),
      frrPct: Math.max(0, Math.min(100, frrPct))
    };
  }

  function biometricOutcome(isGenuine, accepted) {
    if (typeof isGenuine !== 'boolean' || typeof accepted !== 'boolean') return null;
    if (isGenuine && accepted) return { code: 'TA', bn: 'সঠিক অনুমোদন (True Accept)', ok: true };
    if (isGenuine && !accepted) return { code: 'FR', bn: 'ভুল প্রত্যাখ্যান (False Reject)', ok: false };
    if (!isGenuine && accepted) return { code: 'FA', bn: 'ভুল অনুমোদন (False Accept)', ok: false };
    return { code: 'TR', bn: 'সঠিক প্রত্যাখ্যান (True Reject)', ok: true };
  }

  /* ---------- 3. Two-joint robotic arm (forward & inverse kinematics) ---------- */
  // Shoulder angle deg1 in [0, 180] from +x axis; elbow angle deg2 in [0, 180] relative to upper arm.
  function armForward(l1, l2, deg1, deg2) {
    if (!isNum(l1) || !isNum(l2) || l1 <= 0 || l2 <= 0) return null;
    if (!isNum(deg1) || !isNum(deg2) || deg1 < 0 || deg1 > 180 || deg2 < 0 || deg2 > 180) return null;
    const a1 = deg1 * DEG;
    const a2 = (deg1 + deg2) * DEG;
    const x1 = l1 * Math.cos(a1);
    const y1 = l1 * Math.sin(a1);
    const x2 = x1 + l2 * Math.cos(a2);
    const y2 = y1 + l2 * Math.sin(a2);
    const r = Math.hypot(x2, y2);
    return {
      x1, y1, x2, y2, r,
      rMin: Math.abs(l1 - l2),
      rMax: l1 + l2,
      deg1, deg2
    };
  }

  function armInverse(tx, ty, l1, l2) {
    if (!isNum(tx) || !isNum(ty) || !isNum(l1) || !isNum(l2) || l1 <= 0 || l2 <= 0) return null;
    const r = Math.hypot(tx, ty);
    const rMin = Math.abs(l1 - l2);
    const rMax = l1 + l2;
    if (r > rMax + 1e-6) {
      return { reachable: false, reason: 'too-far', r, rMin, rMax };
    }
    if (r < rMin - 1e-6) {
      return { reachable: false, reason: 'too-close', r, rMin, rMax };
    }
    const cos2Raw = (r * r - l1 * l1 - l2 * l2) / (2 * l1 * l2);
    const cos2 = Math.max(-1, Math.min(1, cos2Raw));
    const a2 = Math.acos(cos2); // in [0, pi], so deg2 in [0, 180]
    const phi = Math.atan2(ty, tx);
    const psi = Math.atan2(l2 * Math.sin(a2), l1 + l2 * Math.cos(a2));
    let deg1 = (phi - psi) / DEG;
    const deg2 = a2 / DEG;
    if (deg1 < -1e-6 || deg1 > 180 + 1e-6) {
      return { reachable: false, reason: 'angle-limit', r, rMin, rMax };
    }
    deg1 = Math.max(0, Math.min(180, deg1));
    return { reachable: true, deg1, deg2, r, rMin, rMax };
  }

  function armDistance(x, y, tx, ty) {
    if (!isNum(x) || !isNum(y) || !isNum(tx) || !isNum(ty)) return null;
    return Math.hypot(x - tx, y - ty);
  }

  /* ---------- 4. DNA complement & recombinant DNA ---------- */
  const BASE_PAIR = { A: 'T', T: 'A', C: 'G', G: 'C' };

  function complementDNA(seq) {
    if (typeof seq !== 'string') return null;
    const cleaned = seq.toUpperCase().replace(/[\s-]/g, '');
    if (!cleaned.length) return null;
    let comp = '';
    const counts = { A: 0, T: 0, C: 0, G: 0 };
    for (let i = 0; i < cleaned.length; i++) {
      const ch = cleaned[i];
      if (!BASE_PAIR[ch]) return null;
      counts[ch]++;
      comp += BASE_PAIR[ch];
    }
    const gcPct = ((counts.G + counts.C) / cleaned.length) * 100;
    return { sense: cleaned, complement: comp, length: cleaned.length, counts, gcPct };
  }

  const GENE_PRESETS = [
    {
      id: 'insulin',
      name: 'মানব ইনসুলিন জিন',
      trait: 'ডায়াবেটিস চিকিৎসায় ইনসুলিন প্রোটিন তৈরি',
      gene: 'ATGGCCTTA',
      host: 'E. coli ব্যাকটেরিয়া'
    },
    {
      id: 'salt',
      name: 'লবণ-সহিষ্ণু জিন',
      trait: 'উপকূলীয় লবণাক্ত জমিতে ধান চাষ',
      gene: 'ATGCGTAAC',
      host: 'উচ্চফলনশীল ধানের চারা'
    },
    {
      id: 'pest',
      name: 'পোকামাকড়-প্রতিরোধী জিন',
      trait: 'কীটনাশক কমিয়ে ফসল সুরক্ষা',
      gene: 'ATGTACGGA',
      host: 'ফসলি উদ্ভিদ কোষ'
    }
  ];

  function recombineDNA(plasmidLeft, plasmidRight, geneSeq) {
    const left = complementDNA(plasmidLeft);
    const right = complementDNA(plasmidRight);
    const gene = complementDNA(geneSeq);
    if (!left || !right || !gene) return null;
    const combined = left.sense + gene.sense + right.sense;
    const full = complementDNA(combined);
    return {
      plasmidLen: left.length + right.length,
      geneLen: gene.length,
      totalLen: full.length,
      sense: full.sense,
      complement: full.complement,
      gcPct: full.gcPct
    };
  }

  /* ---------- 5. Nano zoom (powers of ten: 1 m to 1 nm) ---------- */
  const NANO_OBJECTS = [
    { exp: 0, name: 'ক্লাসরুমের ডেস্কের প্রস্থ', approx: 'প্রায় ১ m', source: 'দৈনন্দিন পরিমাপ' },
    { exp: -1, name: 'ক্রিকেট বল বা স্মার্টফোনের প্রস্থ', approx: 'প্রায় ৭–১০ cm', source: 'দৈনন্দিন পরিমাপ' },
    { exp: -2, name: 'আঙুলের নখের প্রস্থ', approx: 'প্রায় ১ cm', source: 'দৈনন্দিন পরিমাপ' },
    { exp: -3, name: 'বালুকণা বা পেন্সিলের শিস', approx: 'প্রায় ১ mm', source: 'দৈনন্দিন পরিমাপ' },
    { exp: -4, name: 'মানুষের চুলের ব্যাস', approx: 'প্রায় ৮০–১০০ µm', source: 'NIST / পদার্থবিজ্ঞান পাঠ্যবই' },
    { exp: -5, name: 'লোহিত রক্তকণিকা', approx: 'প্রায় ৭–৮ µm', source: 'জীববিজ্ঞান পাঠ্যবই' },
    { exp: -6, name: 'সাধারণ ব্যাকটেরিয়া (E. coli)', approx: 'প্রায় ১–২ µm', source: 'জীববিজ্ঞান পাঠ্যবই' },
    { exp: -7, name: 'সাধারণ ভাইরাস (ন্যানো সীমার প্রান্ত)', approx: 'প্রায় ১০০ nm', source: 'NIST / NIH' },
    { exp: -8, name: 'অ্যান্টিবডি / আধুনিক চিপের ট্রানজিস্টর', approx: 'প্রায় ১০ nm', source: 'NIST / IEEE' },
    { exp: -9, name: 'কার্বন ফুলারিন C60 ও DNA প্রস্থ', approx: 'প্রায় ০.৭–২ nm', source: 'NIST / NCTB পাঠ্যবই' }
  ];

  function nanoScale(exp) {
    if (!isNum(exp) || exp < -9 || exp > 0) return null;
    const meters = Math.pow(10, exp);
    const mm = meters * 1e3;
    const um = meters * 1e6;
    const nm = meters * 1e9;
    // Cube of side a = meters: surface/volume = 6 / a (m^-1)
    const svPerMeter = 6 / meters;
    const hairMeters = 1e-4; // 100 µm reference human hair
    const ratioToHair = hairMeters / meters;
    const inNanoRange = exp >= -9 && exp <= -7 + 1e-9; // 1 nm to 100 nm
    let nearest = NANO_OBJECTS[0];
    let bestDiff = Infinity;
    for (let i = 0; i < NANO_OBJECTS.length; i++) {
      const diff = Math.abs(NANO_OBJECTS[i].exp - exp);
      if (diff < bestDiff) {
        bestDiff = diff;
        nearest = NANO_OBJECTS[i];
      }
    }
    return { exp, meters, mm, um, nm, svPerMeter, ratioToHair, inNanoRange, nearest };
  }

  function nanoRatio(lenA_m, lenB_m) {
    if (!isNum(lenA_m) || !isNum(lenB_m) || lenA_m <= 0 || lenB_m <= 0) return null;
    const lengthRatio = lenA_m / lenB_m;
    const svRatio = (6 / lenB_m) / (6 / lenA_m); // equals lenA_m / lenB_m
    return { lengthRatio, svRatio };
  }

  /* ---------- 6. Ethics sort game items ---------- */
  const ETHICS_ITEMS = [
    ['ইন্টারনেটের একটি প্রবন্ধ নিজের ভাষায় লিখে শেষে মূল লেখকের নাম ও লিংক দেওয়া', 'ethical', 'তথ্যসূত্র উল্লেখ করে নিজের ভাষায় লেখা নৈতিক—এতে মেধাস্বত্ব রক্ষা হয়।'],
    ['বড় ভাইয়ের পুরোনো অ্যাসাইনমেন্ট সামান্য বদলে নিজের নামে কলেজে জমা দেওয়া', 'unethical', 'এটি প্লেজিয়ারিজম (কুম্ভীলকবৃত্তি)—অন্যের লেখা নিজের নামে চালানো অনৈতিক ও শিক্ষাক্ষেত্রে অপরাধ।'],
    ['টাকা বাঁচাতে লাইসেন্সবিহীন ক্র্যাক করা ভিডিও এডিটিং সফটওয়্যার ইনস্টল করা', 'unethical', 'এটি সফটওয়্যার পাইরেসি—নির্মাতার অনুমতি ছাড়া কপি বা ক্র্যাক ব্যবহার বেআইনি।'],
    ['ব্যাংকের নামে নকল ই-মেইল পাঠিয়ে মানুষের ওটিপি ও পাসওয়ার্ড সংগ্রহ করা', 'unethical', 'এটি ফিশিং (Phishing)—প্রতারণার মাধ্যমে গোপন তথ্য চুরি একটি গুরুতর সাইবার অপরাধ।'],
    ['ওপেন-সোর্স (MIT/GPL) লাইসেন্সের শর্ত মেনে বিনা মূল্যের সফটওয়্যার ব্যবহার করা', 'ethical', 'লাইসেন্সের শর্ত মেনে ওপেন-সোর্স সফটওয়্যার ব্যবহার করা সম্পূর্ণ বৈধ ও নৈতিক।'],
    ['অনুমতি ছাড়াই সহপাঠীর খোলা ল্যাপটপ থেকে তার ব্যক্তিগত ছবি পেনড্রাইভে নেওয়া', 'unethical', 'অন্যের ফাইল বা ডিভাইসে অননুমোদিত প্রবেশ কম্পিউটার নৈতিকতা ও সাইবার আইনের পরিপন্থী।'],
    ['কোনো ওয়েবসাইটের নিরাপত্তা ত্রুটি খুঁজে পেয়ে মালিককে গোপনে জানিয়ে ঠিক করতে সাহায্য করা', 'ethical', 'ক্ষতি না করে দায়িত্বশীলভাবে ত্রুটি জানানো নৈতিক হ্যাকিং (White Hat)-এর উদাহরণ।'],
    ['অপরিচিত হাজারো ই-মেইল ঠিকানায় অনুমতি ছাড়া বিজ্ঞাপনের বার্তা পাঠানো', 'unethical', 'এটি স্প্যামিং (Spamming)—অযাচিত বার্তা পাঠিয়ে অন্যের সময় ও নেটওয়ার্ক নষ্ট করা অনৈতিক।']
  ];

  return {
    DAY_MOMENTS,
    BIOMETRIC_POINTS,
    BIOMETRIC_PROFILES,
    biometricScore,
    biometricRates,
    biometricOutcome,
    armForward,
    armInverse,
    armDistance,
    complementDNA,
    GENE_PRESETS,
    recombineDNA,
    NANO_OBJECTS,
    nanoScale,
    nanoRatio,
    ETHICS_ITEMS
  };
});
