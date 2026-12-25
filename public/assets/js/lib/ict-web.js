// Pure functions for the Web Design and HTML (HSC ICT Chapter 4) page, checked by tests/ict-web.test.mjs.
// Covers HTML escaping, hero code-preview presets, URL parsing, safe tag builder (for sandboxed iframe srcdoc),
// table rowspan/colspan grid solver (including span-overflow edge cases), site-structure BFS click counter,
// HTML bug-finder cases, and CSS cascade precedence.
// Invalid input returns null. Works in the browser (window.IctWeb) and in Node.
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.IctWeb = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const isInt = (n, min, max) => Number.isInteger(n) && n >= min && n <= max;

  /* ---------- HTML escaping ---------- */
  function escapeHtml(val) {
    if (typeof val !== 'string' && typeof val !== 'number') return null;
    return String(val)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  /* ---------- 1. Hero hook: side-by-side page and HTML presets ---------- */
  const HOOK_PRESETS = {
    notice: {
      id: 'notice',
      titleBn: 'কলেজ নোটিশ',
      items: [
        {
          id: 'h1',
          tag: 'h1',
          isVoid: false,
          attrs: [],
          text: 'বিজ্ঞান মেলা ২০২৬',
          code: '<h1>বিজ্ঞান মেলা ২০২৬</h1>',
          roleBn: 'প্রধান শিরোনাম',
          explainBn: 'h1 হলো সবচেয়ে বড় শিরোনাম (heading) ট্যাগ। ওপেনিং <h1> ও ক্লোজিং </h1>-এর মাঝের লেখাটি বড় ও মোটা দেখায়।'
        },
        {
          id: 'p',
          tag: 'p',
          isVoid: false,
          attrs: [],
          text: 'আগামী রবিবার সকাল ১০টায় কলেজ প্রাঙ্গণে প্রদর্শনী শুরু হবে।',
          code: '<p>আগামী রবিবার সকাল ১০টায় কলেজ প্রাঙ্গণে প্রদর্শনী শুরু হবে।</p>',
          roleBn: 'অনুচ্ছেদ (প্যারাগ্রাফ)',
          explainBn: 'p ট্যাগ নতুন অনুচ্ছেদ তৈরি করে এবং ওপরে-নিচে স্বয়ংক্রিয়ভাবে একটু ফাঁকা জায়গা রাখে।'
        },
        {
          id: 'strong',
          tag: 'strong',
          isVoid: false,
          attrs: [],
          text: 'প্রজেক্ট জমার শেষ সময়: বৃহস্পতিবার',
          code: '<p><strong>প্রজেক্ট জমার শেষ সময়: বৃহস্পতিবার</strong></p>',
          roleBn: 'গুরুত্বপূর্ণ মোটা লেখা',
          explainBn: 'strong ট্যাগ লেখাকে গুরুত্বপূর্ণ হিসেবে চিহ্নিত করে এবং ব্রাউজারে মোটা (bold) দেখায়।'
        },
        {
          id: 'hr',
          tag: 'hr',
          isVoid: true,
          attrs: [],
          text: '',
          code: '<hr>',
          roleBn: 'আনুভূমিক রেখা (ফাঁকা ট্যাগ)',
          explainBn: 'hr একটি ফাঁকা (empty/void) ট্যাগ—এর কোনো বিষয়বস্তু বা ক্লোজিং ট্যাগ নেই; এটি পাতায় একটি বিভাজক রেখা টানে।'
        },
        {
          id: 'a',
          tag: 'a',
          isVoid: false,
          attrs: [
            { name: 'href', value: 'https://example.com/notice' },
            { name: 'target', value: '_blank' }
          ],
          text: 'বিস্তারিত সময়সূচি দেখো',
          code: '<a href="https://example.com/notice" target="_blank">বিস্তারিত সময়সূচি দেখো</a>',
          roleBn: 'হাইপারলিংক',
          explainBn: 'a (anchor) ট্যাগ হাইপারলিংক বানায়। href অ্যাট্রিবিউটে গন্তব্য ঠিকানা আর target="_blank" দিলে নতুন ট্যাবে খোলে।'
        }
      ]
    },
    routine: {
      id: 'routine',
      titleBn: 'পড়ার তালিকা',
      items: [
        {
          id: 'h2',
          tag: 'h2',
          isVoid: false,
          attrs: [],
          text: 'আইসিটি ল্যাব প্রস্তুতি',
          code: '<h2>আইসিটি ল্যাব প্রস্তুতি</h2>',
          roleBn: 'উপ-শিরোনাম',
          explainBn: 'h2 হলো দ্বিতীয় স্তরের শিরোনাম—h1-এর চেয়ে একটু ছোট, তবে সাধারণ লেখার চেয়ে বড়।'
        },
        {
          id: 'ul',
          tag: 'ul',
          isVoid: false,
          attrs: [],
          text: 'HTML কাঠামো, টেবিল ও স্প্যান, CSS স্টাইল',
          listItems: ['HTML কাঠামো', 'টেবিল ও স্প্যান', 'CSS স্টাইল'],
          code: '<ul>\n  <li>HTML কাঠামো</li>\n  <li>টেবিল ও স্প্যান</li>\n  <li>CSS স্টাইল</li>\n</ul>',
          roleBn: 'অক্রমবদ্ধ তালিকা (Unordered List)',
          explainBn: 'ul ট্যাগের ভেতরে প্রতিটি আইটেম li ট্যাগে থাকে এবং ব্রাউজার সামনে বুলেট (•) চিহ্ন বসায়।'
        },
        {
          id: 'sub',
          tag: 'p',
          isVoid: false,
          attrs: [],
          text: 'পানির সংকেত H₂O এবং (a + b)²',
          code: '<p>পানির সংকেত H<sub>2</sub>O এবং (a + b)<sup>2</sup></p>',
          roleBn: 'সাবস্ক্রিপ্ট ও সুপারস্ক্রিপ্ট',
          explainBn: 'sub ট্যাগ সংখ্যাকে নিচে নামায় (H₂O) আর sup ট্যাগ ঘাতকে ওপরে তোলে (a+b)²।'
        }
      ]
    },
    card: {
      id: 'card',
      titleBn: 'ছবিসহ কার্ড',
      items: [
        {
          id: 'img',
          tag: 'img',
          isVoid: true,
          attrs: [
            { name: 'src', value: 'campus.svg' },
            { name: 'alt', value: 'সবুজ কলেজ ক্যাম্পাস' },
            { name: 'width', value: '180' },
            { name: 'height', value: '72' }
          ],
          text: 'সবুজ কলেজ ক্যাম্পাস',
          code: '<img src="campus.svg" alt="সবুজ কলেজ ক্যাম্পাস" width="180" height="72">',
          roleBn: 'ছবি (ফাঁকা ট্যাগ)',
          explainBn: 'img একটি ফাঁকা (void) ট্যাগ। src-এ ছবির পথ, alt-এ বিকল্প লেখা (ছবি না এলে দেখায়) এবং width/height-এ পিক্সেল মাপ থাকে।'
        },
        {
          id: 'div',
          tag: 'div',
          isVoid: false,
          attrs: [{ name: 'style', value: 'border: 2px solid #0b57d0; padding: 8px;' }],
          text: 'কলেজ লাইব্রেরি খোলা: সকাল ৯টা – বিকাল ৪টা',
          code: '<div style="border: 2px solid #0b57d0; padding: 8px;">\n  কলেজ লাইব্রেরি খোলা: <span style="color: #b3261e;">সকাল ৯টা – বিকাল ৪টা</span>\n</div>',
          roleBn: 'ব্লক ধারক (div) ও ইনলাইন অংশ (span)',
          explainBn: 'div পুরো বাক্সটিকে ঘিরে রাখে (ব্লক এলিমেন্ট), আর ভেতরের span শুধু সময়ের অংশটুকুকে লাল রং দেয় (ইনলাইন এলিমেন্ট)।'
        }
      ]
    }
  };

  function getHookPreset(id) {
    if (typeof id !== 'string' || !Object.prototype.hasOwnProperty.call(HOOK_PRESETS, id)) return null;
    return HOOK_PRESETS[id];
  }

  /* ---------- 2. URL splitter ---------- */
  const URL_SAMPLES = [
    {
      id: 'college-result',
      labelBn: 'কলেজ ফলাফল (HTTPS)',
      url: 'https://result.example.com/hsc/2026/marksheet.html'
    },
    {
      id: 'plain-http',
      labelBn: 'সাধারণ HTTP পাতা',
      url: 'http://notice.example.com/campus/routine.pdf'
    },
    {
      id: 'with-port',
      labelBn: 'নির্দিষ্ট পোর্ট ও কোয়েরি',
      url: 'https://portal.example.com:8443/student/profile.html?roll=1042#marks'
    },
    {
      id: 'root-home',
      labelBn: 'শুধু হোমপেজ',
      url: 'https://www.example.com/'
    },
    {
      id: 'library-book',
      labelBn: 'ই-লাইব্রেরি বই',
      url: 'http://library.example.com:80/books/ict/chapter4.html'
    }
  ];

  function parseUrl(raw) {
    if (typeof raw !== 'string') return null;
    const s = raw.trim();
    if (!s || /\s/.test(s)) return null;

    const protoIdx = s.indexOf('://');
    if (protoIdx < 1) return null;
    const protocol = s.slice(0, protoIdx).toLowerCase();
    if (protocol !== 'http' && protocol !== 'https') return null;

    let rest = s.slice(protoIdx + 3);
    if (!rest) return null;

    let fragment = '';
    const hashIdx = rest.indexOf('#');
    if (hashIdx >= 0) {
      fragment = rest.slice(hashIdx + 1);
      rest = rest.slice(0, hashIdx);
    }

    let query = '';
    const qIdx = rest.indexOf('?');
    if (qIdx >= 0) {
      query = rest.slice(qIdx + 1);
      rest = rest.slice(0, qIdx);
    }

    const slashIdx = rest.indexOf('/');
    const authority = slashIdx >= 0 ? rest.slice(0, slashIdx) : rest;
    const fullPath = slashIdx >= 0 ? rest.slice(slashIdx) : '/';
    if (!authority || authority.includes('@')) return null;

    let domain = authority;
    let explicitPort = null;
    const colonIdx = authority.indexOf(':');
    if (colonIdx >= 0) {
      domain = authority.slice(0, colonIdx);
      const portStr = authority.slice(colonIdx + 1);
      if (!/^\d+$/.test(portStr)) return null;
      const pNum = Number(portStr);
      if (!isInt(pNum, 1, 65535)) return null;
      explicitPort = pNum;
    }

    if (!domain || !/^[a-z0-9.-]+$/i.test(domain) || !domain.includes('.') || domain.startsWith('.') || domain.endsWith('.') || domain.includes('..')) {
      return null;
    }

    const defaultPort = protocol === 'https' ? 443 : 80;
    const port = explicitPort !== null ? explicitPort : defaultPort;
    const labels = domain.toLowerCase().split('.');
    const tld = '.' + labels[labels.length - 1];

    // Split path into directory path and file
    const trimmed = fullPath.replace(/^\/+/, '');
    const segs = trimmed ? trimmed.split('/').filter(Boolean) : [];
    let file = '';
    let dirPath = '/';
    if (fullPath.endsWith('/') || segs.length === 0) {
      dirPath = fullPath || '/';
      file = '';
    } else {
      file = segs[segs.length - 1];
      dirPath = segs.length > 1 ? '/' + segs.slice(0, -1).join('/') + '/' : '/';
    }
    const dotIdx = file.lastIndexOf('.');
    const extension = dotIdx > 0 && dotIdx < file.length - 1 ? file.slice(dotIdx + 1).toLowerCase() : '';

    const parts = [
      {
        key: 'protocol',
        labelBn: 'প্রোটোকল',
        value: protocol + '://',
        color: '--a',
        detailBn: protocol === 'https'
          ? 'HTTPS (HyperText Transfer Protocol Secure) — এনক্রিপ্ট করা নিরাপদ যোগাযোগ, ডিফল্ট পোর্ট 443।'
          : 'HTTP (HyperText Transfer Protocol) — সাধারণ ওয়েব যোগাযোগ, ডিফল্ট পোর্ট 80 (এনক্রিপশন নেই)।'
      },
      {
        key: 'domain',
        labelBn: 'ডোমেইন নেম',
        value: domain,
        color: '--b',
        detailBn: 'মানুষের মনে রাখার মতো সার্ভারের নাম। DNS সার্ভার এই নামকে সংখ্যার IP অ্যাড্রেসে বদলে দেয়। এর TLD হলো ' + tld + '।'
      }
    ];

    if (explicitPort !== null) {
      parts.push({
        key: 'port',
        labelBn: 'পোর্ট নম্বর',
        value: ':' + explicitPort,
        color: '--c',
        detailBn: 'সার্ভারের ভেতরে ঠিক কোন সেবায় (service) অনুরোধ যাবে তা বলে। এখানে ' + explicitPort + ' সরাসরি লেখা আছে (ডিফল্ট ' + defaultPort + ')।'
      });
    }

    parts.push({
      key: 'path',
      labelBn: 'পাথ (ফোল্ডার)',
      value: dirPath,
      color: '--r',
      detailBn: dirPath === '/'
        ? 'সার্ভারের মূল (root) ফোল্ডার নির্দেশ করছে।'
        : 'সার্ভারের ভেতরে ফোল্ডারের ক্রম (' + dirPath + ') যেখানে কাঙ্ক্ষিত ফাইলটি রাখা আছে।'
    });

    if (file) {
      parts.push({
        key: 'file',
        labelBn: 'ফাইলের নাম',
        value: file,
        color: '--a',
        detailBn: 'সার্ভার থেকে যে নির্দিষ্ট ফাইলটি চাওয়া হয়েছে' + (extension ? ' (ধরন: .' + extension + ')' : '') + '।'
      });
    }

    if (query) {
      parts.push({
        key: 'query',
        labelBn: 'কোয়েরি স্ট্রিং',
        value: '?' + query,
        color: '--c',
        detailBn: 'প্রশ্নবোধক (?) চিহ্নের পর সার্ভারকে পাঠানো বাড়তি তথ্য (যেমন রোল নম্বর বা খোঁজার শব্দ)।'
      });
    }

    if (fragment) {
      parts.push({
        key: 'fragment',
        labelBn: 'ফ্র্যাগমেন্ট (#অ্যাঙ্কর)',
        value: '#' + fragment,
        color: '--b',
        detailBn: 'হ্যাশ (#) চিহ্নের পরের অংশ পাতার নির্দিষ্ট একটি অনুচ্ছেদ বা আইডিতে সরাসরি নিয়ে যায়।'
      });
    }

    return {
      raw: s,
      protocol,
      isSecure: protocol === 'https',
      defaultPort,
      explicitPort,
      port,
      domain,
      labels,
      tld,
      fullPath,
      dirPath,
      file,
      extension,
      query,
      fragment,
      parts
    };
  }

  /* ---------- 3. Safe Tag Builder (menus only -> sandboxed iframe srcdoc) ---------- */
  const VOID_TAGS = new Set(['br', 'hr', 'img', 'meta', 'input', 'link']);

  const ALLOWED_TAGS = {
    h1: { labelBn: '<h1> প্রধান শিরোনাম', isVoid: false, defaultText: 'স্বাগতম আমাদের কলেজে', supportsStyle: true },
    h2: { labelBn: '<h2> উপ-শিরোনাম', isVoid: false, defaultText: 'বার্ষিক ক্রীড়া প্রতিযোগিতা', supportsStyle: true },
    p: { labelBn: '<p> অনুচ্ছেদ', isVoid: false, defaultText: 'HTML হলো ওয়েবপেজ তৈরির মার্কআপ ভাষা।', supportsStyle: true },
    strong: { labelBn: '<strong> গুরুত্বপূর্ণ (মোটা)', isVoid: false, defaultText: 'অবশ্যই সময়মতো উপস্থিত থাকবে।', supportsStyle: true },
    em: { labelBn: '<em> জোর দেওয়া (বাঁকা)', isVoid: false, defaultText: 'প্রতিটি ট্যাগ সঠিকভাবে বন্ধ করো।', supportsStyle: true },
    u: { labelBn: '<u> নিচে দাগ', isVoid: false, defaultText: 'জরুরি বিজ্ঞপ্তি', supportsStyle: true },
    sup: { labelBn: '<sup> ঘাত (উপরে)', isVoid: false, defaultText: '2', around: [['(a + b)', ' = a² + 2ab + b²'], ['10', ' = 1000'], ['x', ' হলো x-এর n-তম ঘাত']], supportsStyle: false },
    sub: { labelBn: '<sub> সাবস্ক্রিপ্ট (নিচে)', isVoid: false, defaultText: '2', around: [['H', 'O হলো পানির সংকেত'], ['(45)', ' একটি দশমিক সংখ্যা'], ['(2D)', ' একটি হেক্সাডেসিমেল সংখ্যা']], supportsStyle: false },
    a: { labelBn: '<a> হাইপারলিংক', isVoid: false, defaultText: 'কলেজ পোর্টাল দেখো', supportsHref: true, supportsStyle: false },
    img: { labelBn: '<img> ছবি (ফাঁকা ট্যাগ)', isVoid: true, defaultText: 'সবুজ কলেজ ভবন', supportsImg: true, supportsStyle: false },
    br: { labelBn: '<br> লাইন ভাঙা (ফাঁকা ট্যাগ)', isVoid: true, defaultText: '', supportsStyle: false },
    hr: { labelBn: '<hr> আনুভূমিক রেখা (ফাঁকা ট্যাগ)', isVoid: true, defaultText: '', supportsStyle: false },
    div: { labelBn: '<div> ব্লক বাক্স', isVoid: false, defaultText: 'এটি একটি div ধারক বাক্স, যা পুরো প্রস্থ জুড়ে বসে।', supportsStyle: true }
  };

  const ALLOWED_TEXTS = {
    h1: ['স্বাগতম আমাদের কলেজে', 'এইচএসসি আইসিটি অধ্যায় ৪', 'বিজ্ঞান মেলা ২০২৬'],
    h2: ['বার্ষিক ক্রীড়া প্রতিযোগিতা', 'ক্লাস রুটিন ও নোটিশ', 'পরীক্ষার ফলাফল'],
    p: ['HTML হলো ওয়েবপেজ তৈরির মার্কআপ ভাষা।', 'আগামীকাল সকাল ৯টায় আইসিটি প্র্যাকটিক্যাল।', 'প্রতিটি কনটেইনার ট্যাগের শুরু ও শেষ থাকে।'],
    strong: ['অবশ্যই সময়মতো উপস্থিত থাকবে।', 'রেজিস্ট্রেশনের শেষ তারিখ ১৫ মে।', 'ফাইলটি .html দিয়ে সেভ করো।'],
    em: ['প্রতিটি ট্যাগ সঠিকভাবে বন্ধ করো।', 'বিশেষ দ্রষ্টব্য: পোর্ট 443 নিরাপদ।', 'বই পড়ে নিজে কোড অনুশীলন করো।'],
    u: ['জরুরি বিজ্ঞপ্তি', 'অধ্যক্ষের কার্যালয়', 'সংরক্ষিত আসন'],
    sup: ['2', '3', 'n'],
    sub: ['2', '10', '16'],
    a: ['কলেজ পোর্টাল দেখো', 'বোর্ড ফলাফল পাতা', 'লাইব্রেরি ক্যাটালগ'],
    img: ['সবুজ কলেজ ভবন', 'বিজ্ঞান ল্যাবের লোগো', 'শহীদ মিনারের ছবি'],
    br: [''],
    hr: [''],
    div: ['এটি একটি div ধারক বাক্স, যা পুরো প্রস্থ জুড়ে বসে।', 'নোটিশ বোর্ড: নতুন বই এসেছে।', 'CSS দিয়ে এই বাক্সের রং ও প্রান্ত সাজানো হয়েছে।']
  };

  const ALLOWED_COLORS = {
    default: { labelBn: 'ডিফল্ট (কালো)', css: '' },
    blue: { labelBn: 'নীল (#0b57d0)', css: '#0b57d0' },
    crimson: { labelBn: 'লাল (#b3261e)', css: '#b3261e' },
    forest: { labelBn: 'সবুজ (#146c2e)', css: '#146c2e' }
  };

  const ALLOWED_BGS = {
    none: { labelBn: 'নেই', css: '' },
    sky: { labelBn: 'হালকা নীল (#e8f0fe)', css: '#e8f0fe' },
    butter: { labelBn: 'হালকা হলুদ (#fef3c7)', css: '#fef3c7' },
    mint: { labelBn: 'হালকা সবুজ (#dcfce7)', css: '#dcfce7' }
  };

  const ALLOWED_ALIGNS = {
    left: { labelBn: 'বামে (left)', css: '' },
    center: { labelBn: 'মাঝে (center)', css: 'center' },
    right: { labelBn: 'ডানে (right)', css: 'right' }
  };

  const ALLOWED_HREFS = {
    notice: 'https://example.com/notice',
    result: 'https://example.com/result',
    library: 'https://example.com/library'
  };

  // Inline SVG data URI for working image preview inside sandboxed iframe (zero external requests)
  const SAMPLE_IMG_DATA_URI = 'data:image/svg+xml,' + encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 120">' +
    '<rect width="240" height="120" rx="12" fill="#e8f0fe"/>' +
    '<rect x="0" y="88" width="240" height="32" fill="#bbf7d0"/>' +
    '<rect x="64" y="42" width="112" height="50" rx="4" fill="#ffffff" stroke="#0b57d0" stroke-width="3"/>' +
    '<polygon points="56,44 120,16 184,44" fill="#0b57d0"/>' +
    '<rect x="108" y="64" width="24" height="28" fill="#93c5fd"/>' +
    '<rect x="76" y="54" width="20" height="16" fill="#dbeafe" stroke="#0b57d0" stroke-width="1.5"/>' +
    '<rect x="144" y="54" width="20" height="16" fill="#dbeafe" stroke="#0b57d0" stroke-width="1.5"/>' +
    '<circle cx="204" cy="26" r="12" fill="#facc15"/>' +
    '</svg>'
  );

  function buildTag(cfg) {
    if (!cfg || typeof cfg !== 'object') return null;
    const tag = cfg.tag;
    if (typeof tag !== 'string' || !Object.prototype.hasOwnProperty.call(ALLOWED_TAGS, tag)) return null;
    const spec = ALLOWED_TAGS[tag];

    const textChoices = ALLOWED_TEXTS[tag];
    const textIdx = cfg.textIdx === undefined ? 0 : cfg.textIdx;
    if (!isInt(textIdx, 0, textChoices.length - 1)) return null;
    const textVal = textChoices[textIdx];

    const attrs = [];
    let previewHtml = '';
    let rawCode = '';

    if (tag === 'a') {
      const hrefKey = cfg.hrefKey || 'notice';
      if (!Object.prototype.hasOwnProperty.call(ALLOWED_HREFS, hrefKey)) return null;
      const href = ALLOWED_HREFS[hrefKey];
      const target = cfg.target === undefined ? '_self' : cfg.target;
      if (target !== '_blank' && target !== '_self') return null;
      attrs.push({ name: 'href', value: href });
      if (target === '_blank') attrs.push({ name: 'target', value: '_blank' });
      const attrStr = attrs.map(a => `${a.name}="${a.value}"`).join(' ');
      rawCode = `<a ${attrStr}>${textVal}</a>`;
      // Inside sandboxed iframe, clicking an external link is blocked; keep href safe
      previewHtml = `<p style="margin:0"><a ${attrStr} style="color:#0b57d0;font-weight:600;text-decoration:underline">${escapeHtml(textVal)}</a></p><p style="margin:8px 0 0;font-size:12px;color:#555">গন্তব্য: <code>${escapeHtml(href)}</code> (${target === '_blank' ? 'নতুন ট্যাব' : 'একই ট্যাব'})</p>`;
    } else if (tag === 'img') {
      const w = cfg.width === undefined ? 180 : cfg.width;
      const h = cfg.height === undefined ? 90 : cfg.height;
      if (!isInt(w, 60, 320) || !isInt(h, 40, 180)) return null;
      const broken = Boolean(cfg.broken);
      const srcShown = broken ? 'missing-photo.jpg' : 'campus.svg';
      attrs.push({ name: 'src', value: srcShown });
      attrs.push({ name: 'alt', value: textVal });
      attrs.push({ name: 'width', value: String(w) });
      attrs.push({ name: 'height', value: String(h) });
      const attrStr = attrs.map(a => `${a.name}="${a.value}"`).join(' ');
      rawCode = `<img ${attrStr}>`;
      if (broken) {
        // Use an invalid data URI / broken image so offline & online both reliably show alt text without any network hit
        previewHtml = `<img src="data:image/png;base64,INVALID" alt="${escapeHtml(textVal)}" width="${w}" height="${h}" style="border:1.5px dashed #b3261e;padding:6px;display:inline-block;color:#b3261e;font-size:14px;background:#fef2f2"><p style="margin:8px 0 0;font-size:12px;color:#b3261e">ছবিটি লোড হয়নি, তাই ব্রাউজার <code>alt</code> লেখাটি (“${escapeHtml(textVal)}”) দেখাচ্ছে!</p>`;
      } else {
        previewHtml = `<img src="${SAMPLE_IMG_DATA_URI}" alt="${escapeHtml(textVal)}" width="${w}" height="${h}" style="display:block;border-radius:8px;max-width:100%;height:auto">`;
      }
    } else if (tag === 'br') {
      rawCode = '<p>প্রথম লাইন<br>দ্বিতীয় লাইন</p>';
      previewHtml = '<p style="margin:0;line-height:1.8">প্রথম লাইন<br>দ্বিতীয় লাইন</p>';
    } else if (tag === 'hr') {
      rawCode = '<p>উপরের অনুচ্ছেদ</p>\n<hr>\n<p>নিচের অনুচ্ছেদ</p>';
      previewHtml = '<p style="margin:0 0 8px">উপরের অনুচ্ছেদ</p><hr style="border:0;border-top:2px solid #94a3b8;margin:10px 0"><p style="margin:8px 0 0">নিচের অনুচ্ছেদ</p>';
    } else if (tag === 'sup' || tag === 'sub') {
      // Each choice brings its own surrounding text, so every combination stays a true statement
      const [pre, suf] = spec.around[textIdx];
      rawCode = `<p>${pre}<${tag}>${textVal}</${tag}>${suf}</p>`;
      previewHtml = `<p style="margin:0;font-size:20px">${escapeHtml(pre)}<${tag}>${escapeHtml(textVal)}</${tag}>${escapeHtml(suf)}</p>`;
    } else {
      const colorKey = cfg.colorKey || 'default';
      const bgKey = cfg.bgKey || 'none';
      const alignKey = cfg.alignKey || 'left';
      if (!Object.prototype.hasOwnProperty.call(ALLOWED_COLORS, colorKey)) return null;
      if (!Object.prototype.hasOwnProperty.call(ALLOWED_BGS, bgKey)) return null;
      if (!Object.prototype.hasOwnProperty.call(ALLOWED_ALIGNS, alignKey)) return null;

      const styles = [];
      if (ALLOWED_COLORS[colorKey].css) styles.push('color: ' + ALLOWED_COLORS[colorKey].css);
      if (ALLOWED_BGS[bgKey].css) styles.push('background-color: ' + ALLOWED_BGS[bgKey].css);
      if (ALLOWED_ALIGNS[alignKey].css) styles.push('text-align: ' + ALLOWED_ALIGNS[alignKey].css);
      if (tag === 'div') styles.push('border: 2px solid #64748b', 'padding: 10px');

      if (styles.length) attrs.push({ name: 'style', value: styles.join('; ') + ';' });
      const attrStr = attrs.length ? ' ' + attrs.map(a => `${a.name}="${a.value}"`).join(' ') : '';
      rawCode = `<${tag}${attrStr}>${textVal}</${tag}>`;
      previewHtml = `<${tag}${attrStr}>${escapeHtml(textVal)}</${tag}>`;
    }

    const srcdoc =
      '<!doctype html><html lang="bn"><head><meta charset="utf-8"><style>' +
      'body{font-family:system-ui,-apple-system,"Noto Sans Bengali",sans-serif;margin:14px;color:#111827;background:#ffffff;line-height:1.6;font-size:16px}' +
      'h1{font-size:24px;margin:0 0 6px}h2{font-size:20px;margin:0 0 6px}p{margin:0}' +
      '</style></head><body>' + previewHtml + '</body></html>';

    const steps = [];
    if (spec.isVoid) {
      steps.push(['ফাঁকা (empty/void) ট্যাগ: এর কোনো ক্লোজিং ট্যাগ নেই।', `<${tag}>`]);
    } else {
      steps.push(['ওপেনিং ও ক্লোজিং ট্যাগ জোড়া', `<${tag}> … </${tag}>`]);
    }
    if (attrs.length) {
      steps.push(['অ্যাট্রিবিউট (নাম="মান" জোড়া)', attrs.map(a => `${a.name}="${a.value}"`).join('  |  ')]);
    } else {
      steps.push(['অ্যাট্রিবিউট', 'কোনো বাড়তি অ্যাট্রিবিউট নেই']);
    }
    if (tag === 'img' && cfg.broken) {
      steps.push(['বিশেষ অবস্থা (ভাঙা ছবি)', 'ছবি না পেলে alt অ্যাট্রিবিউটের লেখাটি ব্রাউজারে দেখা যায়']);
    } else if (tag === 'img') {
      steps.push(['ছবির মাপ (HTML অ্যাট্রিবিউটে শুধু সংখ্যা, px নয়)', `width="${attrs[2].value}" height="${attrs[3].value}"`]);
    }

    return {
      tag,
      isVoid: spec.isVoid,
      attrs,
      attrCount: attrs.length,
      text: textVal,
      rawCode,
      escapedCode: escapeHtml(rawCode),
      srcdoc,
      steps
    };
  }

  /* ---------- 4. Table & rowspan/colspan solver ---------- */
  function buildTableModel(opts) {
    if (!opts || typeof opts !== 'object') return null;
    const rows = opts.rows;
    const cols = opts.cols;
    const spanRow = opts.spanRow === undefined ? 1 : opts.spanRow;
    const spanCol = opts.spanCol === undefined ? 1 : opts.spanCol;
    const colspan = opts.colspan === undefined ? 1 : opts.colspan;
    const rowspan = opts.rowspan === undefined ? 1 : opts.rowspan;
    const border = opts.border === undefined ? true : Boolean(opts.border);
    const cellspacing = opts.cellspacing === undefined ? 0 : opts.cellspacing;
    const cellpadding = opts.cellpadding === undefined ? 6 : opts.cellpadding;

    if (!isInt(rows, 1, 5) || !isInt(cols, 1, 5)) return null;
    if (!isInt(spanRow, 1, rows) || !isInt(spanCol, 1, cols)) return null;
    if (!isInt(colspan, 1, 3) || !isInt(rowspan, 1, 3)) return null;
    if (!isInt(cellspacing, 0, 20) || !isInt(cellpadding, 0, 20)) return null;

    const maxColspan = cols - spanCol + 1;
    const maxRowspan = rows - spanRow + 1;
    const colOverflow = Math.max(0, colspan - maxColspan);
    const rowOverflow = Math.max(0, rowspan - maxRowspan);
    const overflows = colOverflow > 0 || rowOverflow > 0;
    const effColspan = Math.min(colspan, maxColspan);
    const effRowspan = Math.min(rowspan, maxRowspan);

    // Build rows x cols grid (1-indexed r, c)
    const grid = [];
    const absorbedCoords = [];
    const rowTdCounts = [];

    for (let r = 1; r <= rows; r++) {
      const rowArr = [];
      let tdCount = 0;
      for (let c = 1; c <= cols; c++) {
        const inRowRange = r >= spanRow && r < spanRow + effRowspan;
        const inColRange = c >= spanCol && c < spanCol + effColspan;
        let state = 'normal';
        if (r === spanRow && c === spanCol) {
          state = 'master';
          tdCount++;
        } else if (inRowRange && inColRange) {
          state = 'absorbed';
          absorbedCoords.push({ r, c, label: `R${r}C${c}` });
        } else {
          tdCount++;
        }
        rowArr.push({
          r,
          c,
          label: `R${r}C${c}`,
          state,
          colspan: state === 'master' ? effColspan : 1,
          rowspan: state === 'master' ? effRowspan : 1
        });
      }
      grid.push(rowArr);
      rowTdCounts.push(tdCount);
    }

    const totalGridCells = rows * cols;
    const disappearedCount = effColspan * effRowspan - 1;
    const emittedTdCount = totalGridCells - disappearedCount;

    // Generate clean HTML table code
    const tblAttrs = [];
    if (border) tblAttrs.push('border="1"');
    if (cellspacing !== 0 || border) tblAttrs.push(`cellspacing="${cellspacing}"`);
    if (cellpadding !== 0) tblAttrs.push(`cellpadding="${cellpadding}"`);
    const lines = [`<table${tblAttrs.length ? ' ' + tblAttrs.join(' ') : ''}>`];
    for (let r = 1; r <= rows; r++) {
      lines.push('  <tr>');
      for (let c = 1; c <= cols; c++) {
        const cell = grid[r - 1][c - 1];
        if (cell.state === 'absorbed') continue;
        if (cell.state === 'master') {
          const sa = [];
          if (effColspan > 1) sa.push(`colspan="${effColspan}"`);
          if (effRowspan > 1) sa.push(`rowspan="${effRowspan}"`);
          lines.push(`    <td${sa.length ? ' ' + sa.join(' ') : ''}>${cell.label}</td>`);
        } else {
          lines.push(`    <td>${cell.label}</td>`);
        }
      }
      lines.push('  </tr>');
    }
    lines.push('</table>');
    const rawHtml = lines.join('\n');

    return {
      rows,
      cols,
      spanRow,
      spanCol,
      colspan,
      rowspan,
      effColspan,
      effRowspan,
      maxColspan,
      maxRowspan,
      colOverflow,
      rowOverflow,
      overflows,
      border,
      cellspacing,
      cellpadding,
      grid,
      rowTdCounts,
      totalGridCells,
      emittedTdCount,
      disappearedCount,
      absorbedCoords,
      rawHtml,
      escapedHtml: escapeHtml(rawHtml)
    };
  }

  /* ---------- 5. Website structures (Extra / বাড়তি জানা) & BFS shortest clicks ---------- */
  const SITE_NODES = [
    { id: 'A', nameBn: 'হোমপেজ' },
    { id: 'B', nameBn: 'নোটিশ' },
    { id: 'C', nameBn: 'রুটিন' },
    { id: 'D', nameBn: 'ফলাফল' },
    { id: 'E', nameBn: 'গ্যালারি' },
    { id: 'F', nameBn: 'যোগাযোগ' }
  ];

  const SITE_STRUCTURES = {
    linear: {
      key: 'linear',
      nameBn: 'লিনিয়ার (Linear)',
      descBn: 'একটি পাতা থেকে পরের বা আগের পাতায় ক্রমানুসারে যেতে হয় (বইয়ের পাতা ওল্টানোর মতো)।',
      positions: {
        A: { x: 42, y: 120 }, B: { x: 109, y: 120 }, C: { x: 176, y: 120 },
        D: { x: 243, y: 120 }, E: { x: 310, y: 120 }, F: { x: 378, y: 120 }
      },
      edges: [['A', 'B'], ['B', 'C'], ['C', 'D'], ['D', 'E'], ['E', 'F']]
    },
    tree: {
      key: 'tree',
      nameBn: 'ট্রি বা হায়ারার্কিক্যাল (Tree)',
      descBn: 'হোমপেজ (A) থেকে শাখা-প্রশাখার মতো সাব-পেজে ভাগ হয়; এক শাখা থেকে অন্য শাখায় যেতে ওপরের পাতা ঘুরে আসতে হয়।',
      positions: {
        A: { x: 210, y: 38 },
        B: { x: 115, y: 118 }, C: { x: 305, y: 118 },
        D: { x: 60, y: 204 }, E: { x: 170, y: 204 }, F: { x: 305, y: 204 }
      },
      edges: [['A', 'B'], ['A', 'C'], ['B', 'D'], ['B', 'E'], ['C', 'F']]
    },
    network: {
      key: 'network',
      nameBn: 'নেটওয়ার্ক বা ওয়েব-লিংকড (Network)',
      descBn: 'প্রতিটি পাতা অন্য সব পাতার সাথে সরাসরি যুক্ত; তাই যেকোনো পাতা থেকে অন্য যেকোনো পাতায় ১ ক্লিকেই যাওয়া যায়।',
      positions: {
        A: { x: 210, y: 28 }, B: { x: 334, y: 74 }, C: { x: 334, y: 162 },
        D: { x: 210, y: 204 }, E: { x: 86, y: 162 }, F: { x: 86, y: 74 }
      },
      edges: [
        ['A', 'B'], ['A', 'C'], ['A', 'D'], ['A', 'E'], ['A', 'F'],
        ['B', 'C'], ['B', 'D'], ['B', 'E'], ['B', 'F'],
        ['C', 'D'], ['C', 'E'], ['C', 'F'],
        ['D', 'E'], ['D', 'F'],
        ['E', 'F']
      ]
    },
    hybrid: {
      key: 'hybrid',
      nameBn: 'হাইব্রিড বা মিশ্র (Hybrid)',
      descBn: 'ট্রি কাঠামোর মূল বিন্যাসের সাথে কিছু দরকারি শর্টকাট লিংক (যেমন D–E, E–F ও B–C) যোগ করে চলাচল দ্রুত করা হয়।',
      positions: {
        A: { x: 210, y: 38 },
        B: { x: 115, y: 118 }, C: { x: 305, y: 118 },
        D: { x: 60, y: 204 }, E: { x: 170, y: 204 }, F: { x: 305, y: 204 }
      },
      edges: [['A', 'B'], ['A', 'C'], ['B', 'D'], ['B', 'E'], ['C', 'F'], ['D', 'E'], ['E', 'F'], ['B', 'C']]
    }
  };

  function shortestClicks(structureKey, fromId, toId) {
    if (typeof structureKey !== 'string' || !Object.prototype.hasOwnProperty.call(SITE_STRUCTURES, structureKey)) return null;
    const st = SITE_STRUCTURES[structureKey];
    const validIds = new Set(SITE_NODES.map(n => n.id));
    if (!validIds.has(fromId) || !validIds.has(toId)) return null;

    // Build adjacency list (undirected web navigation links)
    const adj = {};
    for (const n of SITE_NODES) adj[n.id] = [];
    for (const [u, v] of st.edges) {
      adj[u].push(v);
      adj[v].push(u);
    }

    if (fromId === toId) {
      return {
        structure: structureKey,
        from: fromId,
        to: toId,
        clicks: 0,
        path: [fromId],
        pathCount: 1,
        edgesUsed: [],
        totalEdges: st.edges.length,
        reachable: true
      };
    }

    // BFS for shortest path and exact count of equal-length shortest paths
    for (const k of Object.keys(adj)) adj[k].sort();
    const dist = { [fromId]: 0 };
    const ways = { [fromId]: 1 };
    const firstPath = { [fromId]: [fromId] };
    const queue = [fromId];
    while (queue.length) {
      const cur = queue.shift();
      for (const nxt of adj[cur]) {
        if (dist[nxt] === undefined) {
          dist[nxt] = dist[cur] + 1;
          ways[nxt] = ways[cur];
          firstPath[nxt] = [...firstPath[cur], nxt];
          queue.push(nxt);
        } else if (dist[nxt] === dist[cur] + 1) {
          ways[nxt] += ways[cur];
        }
      }
    }

    const foundPath = firstPath[toId] || null;
    if (!foundPath) {
      return {
        structure: structureKey,
        from: fromId,
        to: toId,
        clicks: null,
        path: [],
        pathCount: 0,
        edgesUsed: [],
        totalEdges: st.edges.length,
        reachable: false
      };
    }

    const edgesUsed = [];
    for (let i = 0; i < foundPath.length - 1; i++) {
      edgesUsed.push([foundPath[i], foundPath[i + 1]]);
    }

    return {
      structure: structureKey,
      from: fromId,
      to: toId,
      clicks: foundPath.length - 1,
      path: foundPath,
      pathCount: ways[toId],
      edgesUsed,
      totalEdges: st.edges.length,
      reachable: true
    };
  }

  /* ---------- 6. Find the Bug: 6 short HTML snippets, 1 bug each ---------- */
  const BUG_CASES = [
    {
      id: 1,
      titleBn: 'সমস্যা ১: শিরোনাম',
      lines: [
        '<h1>কলেজ বার্ষিকী ২০২৬',
        '<p>লেখা জমা দেওয়ার শেষ তারিখ ২০ মে।</p>'
      ],
      bugLine: 1,
      bugTypeBn: 'ক্লোজিং ট্যাগ বাদ পড়েছে',
      options: [
        '১ম লাইনে </h1> ক্লোজিং ট্যাগ বাদ পড়েছে',
        '২য় লাইনে <p> ট্যাগটি ফাঁকা ট্যাগ হওয়া উচিত',
        '<h1>-এর বদলে <head> লিখতে হবে',
        'কোনো ভুল নেই'
      ],
      answer: 0,
      fixedLines: [
        '<h1>কলেজ বার্ষিকী ২০২৬</h1>',
        '<p>লেখা জমা দেওয়ার শেষ তারিখ ২০ মে।</p>'
      ],
      explainBn: 'h1 একটি কনটেইনার ট্যাগ, তাই শুরু করলে </h1> দিয়ে শেষ করতে হবে। না করলে পরের অনুচ্ছেদও শিরোনামের ভেতরে ঢুকে যেতে পারে।'
    },
    {
      id: 2,
      titleBn: 'সমস্যা ২: ট্যাগের নেস্টিং',
      lines: [
        '<p><strong>জরুরি নোটিশ:</p></strong>',
        '<p>আগামীকাল কলেজ বন্ধ থাকবে।</p>'
      ],
      bugLine: 1,
      bugTypeBn: 'ভুল নেস্টিং (ট্যাগ ওভারল্যাপ)',
      options: [
        'strong ট্যাগ p-এর ভেতরে লেখা যায় না',
        '১ম লাইনে </strong> আগে বন্ধ না করে </p> আগে বন্ধ করা হয়েছে',
        '২য় লাইনে <br> দিতে হবে',
        'strong-এর বদলে <b> লিখলেই ঠিক হবে'
      ],
      answer: 1,
      fixedLines: [
        '<p><strong>জরুরি নোটিশ:</strong></p>',
        '<p>আগামীকাল কলেজ বন্ধ থাকবে।</p>'
      ],
      explainBn: 'নেস্টিং নিয়ম হলো যে ট্যাগ পরে খোলা হয়, সেটি আগে বন্ধ করতে হয় (গণিতের বন্ধনীর মতো)। তাই <p><strong>…</strong></p> সঠিক।'
    },
    {
      id: 3,
      titleBn: 'সমস্যা ৩: হাইপারলিংক',
      lines: [
        '<a href="https://example.com>ফলাফল দেখো</a>'
      ],
      bugLine: 1,
      bugTypeBn: 'অ্যাট্রিবিউটের উদ্ধৃতি চিহ্ন বন্ধ হয়নি',
      options: [
        'https লেখা যাবে না, শুধু http লিখতে হবে',
        'target অ্যাট্রিবিউট না থাকলে লিংক কাজ করে না',
        'href-এর মানের শেষে বন্ধ উদ্ধৃতি চিহ্ন (") বাদ পড়েছে',
        '</a> এর বদলে </href> লিখতে হবে'
      ],
      answer: 2,
      fixedLines: [
        '<a href="https://example.com">ফলাফল দেখো</a>'
      ],
      explainBn: 'অ্যাট্রিবিউটের মান উদ্ধৃতি চিহ্ন ("…") দিয়ে শুরু করলে অবশ্যই " দিয়ে শেষ করতে হবে, নইলে ব্রাউজার পরের লেখাটিকেও ঠিকানার অংশ ভেবে ফেলে।'
    },
    {
      id: 4,
      titleBn: 'সমস্যা ৪: ফাঁকা ট্যাগ',
      lines: [
        '<img src="logo.png" alt="কলেজ লোগো" width="120" height="80"></img>'
      ],
      bugLine: 1,
      bugTypeBn: 'ফাঁকা (void) ট্যাগে ক্লোজিং ট্যাগ',
      options: [
        'alt অ্যাট্রিবিউট বাংলায় লেখা যাবে না',
        'width-এর পাশে px লিখতে হবে',
        'src-এর বদলে href লিখতে হবে',
        'img একটি ফাঁকা (void) ট্যাগ, তাই </img> লেখা ভুল'
      ],
      answer: 3,
      fixedLines: [
        '<img src="logo.png" alt="কলেজ লোগো" width="120" height="80">'
      ],
      explainBn: 'img, br, hr, meta—এগুলো ফাঁকা বা এম্পটি (void) ট্যাগ। এদের কোনো ক্লোজিং ট্যাগ (</img>) হয় না। আর HTML width/height অ্যাট্রিবিউটে শুধু সংখ্যা লেখা হয়, px নয়।'
    },
    {
      id: 5,
      titleBn: 'সমস্যা ৫: হাইপারলিংকের অ্যাট্রিবিউট',
      lines: [
        '<a src="https://example.com/books">ই-বুক লাইব্রেরি</a>'
      ],
      bugLine: 1,
      bugTypeBn: 'ভুল অ্যাট্রিবিউট নাম (src বনাম href)',
      options: [
        '<a> ট্যাগে ঠিকানা দিতে src নয়, href অ্যাট্রিবিউট ব্যবহার করতে হয়',
        '<a> ট্যাগের ভেতরে বাংলা লেখা যায় না',
        '</a> বাদ দিতে হবে',
        'ঠিকানার শেষে .html থাকা বাধ্যতামূলক'
      ],
      answer: 0,
      fixedLines: [
        '<a href="https://example.com/books">ই-বুক লাইব্রেরি</a>'
      ],
      explainBn: 'হাইপারলিংক <a>-এর গন্তব্য ঠিকানা দিতে হয় href অ্যাট্রিবিউটে; src ব্যবহৃত হয় <img>-এর মতো ছবি বা রিসোর্স আনতে।'
    },
    {
      id: 6,
      titleBn: 'সমস্যা ৬: টেবিলের colspan',
      lines: [
        '<table border="1">',
        '  <tr><th colspan="2">ফলাফল</th></tr>',
        '  <tr><td>বাংলা</td><td>85</td><td>A+</td></tr>',
        '</table>'
      ],
      bugLine: 2,
      bugTypeBn: 'সারিতে কলামের সংখ্যা অমিল',
      options: [
        'border="1" লেখা ভুল',
        '২য় লাইনের হেডারে colspan="2" দেওয়া হয়েছে, অথচ নিচের সারিতে ৩টি <td> (৩ কলাম) আছে',
        '<th> এর বদলে <td> লিখতে হবে',
        '</table> এর আগে </tbody> থাকা বাধ্যতামূলক'
      ],
      answer: 1,
      fixedLines: [
        '<table border="1">',
        '  <tr><th colspan="3">ফলাফল</th></tr>',
        '  <tr><td>বাংলা</td><td>85</td><td>A+</td></tr>',
        '</table>'
      ],
      explainBn: 'নিচের সারিতে ৩টি কলাম (বাংলা, 85, A+) আছে, তাই ২য় লাইনের হেডারটি পুরো প্রস্থ জুড়ে থাকতে হলে colspan="3" হতে হবে (অথবা নিচের সারিতে ২টি <td> থাকতে হবে)।'
    }
  ];

  function checkBugAnswer(caseId, selectedOption) {
    if (!isInt(caseId, 1, BUG_CASES.length)) return null;
    if (!isInt(selectedOption, 0, 3)) return null;
    const c = BUG_CASES[caseId - 1];
    return {
      caseId,
      correct: selectedOption === c.answer,
      answer: c.answer,
      bugLine: c.bugLine,
      bugTypeBn: c.bugTypeBn,
      fixedCode: c.fixedLines.join('\n'),
      explainBn: c.explainBn
    };
  }

  /* ---------- 7. CSS cascade / style overriding helper ---------- */
  // rules: array of { source: 'external' | 'internal' | 'inline', prop: string, value: string }
  // Real CSS cascade (equal selector specificity): inline (2) > stylesheet (external/internal = 1);
  // among stylesheet rules of equal priority, the later-declared rule overrides the earlier one.
  const CSS_PRIORITY = { external: 1, internal: 1, inline: 2 };

  function resolveCssCascade(rules) {
    if (!Array.isArray(rules) || rules.length === 0) return null;
    const winners = {};
    for (let i = 0; i < rules.length; i++) {
      const r = rules[i];
      if (!r || typeof r.prop !== 'string' || !r.prop.trim() || typeof r.value !== 'string' || !r.value.trim()) return null;
      if (!Object.prototype.hasOwnProperty.call(CSS_PRIORITY, r.source)) return null;
      const key = r.prop.trim().toLowerCase();
      const prio = CSS_PRIORITY[r.source];
      if (!winners[key] || prio >= winners[key].priority) {
        winners[key] = { prop: key, value: r.value.trim(), source: r.source, priority: prio, order: i };
      }
    }
    return winners;
  }

  return {
    escapeHtml,
    HOOK_PRESETS,
    getHookPreset,
    URL_SAMPLES,
    parseUrl,
    VOID_TAGS,
    ALLOWED_TAGS,
    ALLOWED_TEXTS,
    ALLOWED_COLORS,
    ALLOWED_BGS,
    ALLOWED_ALIGNS,
    ALLOWED_HREFS,
    SAMPLE_IMG_DATA_URI,
    buildTag,
    buildTableModel,
    SITE_NODES,
    SITE_STRUCTURES,
    shortestClicks,
    BUG_CASES,
    checkBugAnswer,
    CSS_PRIORITY,
    resolveCssCascade
  };
});
