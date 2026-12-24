// Scholar chapter pages: shared helpers and the parts every chapter has.
//
// Load it at the end of <body>, before the chapter's own script:
//   <script src="/assets/js/chapter.js"></script>
//   <script> (function () { const { $, $$, bn, ... } = Scholar; ... })(); </script>
//
// On load it sets up, with no code in the chapter:
//   - the contents sidebar (#toc) and mobile contents (#tocM), built from <section class="chap" data-n data-title>
//   - the "পড়া শেষ" buttons (.done-btn in each section), the top progress bar, and saved progress
//   - "continue where you left off" for the home page
//   - the formula search (#fq, #flist .fitem, #fnone) when the page has one
//   - MathJax, with \( \) inline and \[ \] display delimiters
// It reads the chapter's identity from <body>:
//   data-chapter="hsc/physics/1st-paper/vector"   (also the progress key: scholar:progress:<data-chapter>)
//   data-chapter-title="ভেক্টর"
//   data-chapter-sub="এইচএসসি পদার্থবিজ্ঞান প্রথম পত্র, অধ্যায় ২"
//
// The chapter's script can then call Scholar.mcq(questions), Scholar.sortGame(...) and Scholar.flashcards(...),
// draw graphs with Scholar.plot(svg, opt) and animate with Scholar.loop(step) (see the comments above each).
(function () {
  'use strict';

  /* ---------- helpers ---------- */
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const NS = 'http://www.w3.org/2000/svg';
  const bn = s => String(s).replace(/[0-9]/g, d => '০১২৩৪৫৬৭৮৯'[d]);
  const deg = Math.PI / 180;
  const fmt = (n, d = 2) => {
    if (!isFinite(n)) return '∞';
    if (Math.abs(n) < 1e-9) n = 0;
    return (+n.toFixed(d)).toString().replace('-', '−');
  };
  // a value ready to drop into a calculation: negatives get brackets
  const p = (n, d = 2) => (n < 0 && Math.abs(n) >= 1e-9 ? '(' + fmt(n, d) + ')' : fmt(n, d));
  const store = {
    get(k, f) { try { const v = localStorage.getItem(k); return v === null ? f : JSON.parse(v); } catch (e) { return f; } },
    set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
  };
  // SVG element
  function el(tag, attrs, parent) {
    const e = document.createElementNS(NS, tag);
    for (const k in attrs) {
      if (k === 'text') e.textContent = attrs[k];
      else e.setAttribute(k, attrs[k]);
    }
    if (parent) parent.appendChild(e);
    return e;
  }
  // arrow in colour var(color), with arrowhead marker #mk (hA, hB, hR, hC, hK are defined in the page's <defs>)
  function arrow(svg, x1, y1, x2, y2, color, mk, extra) {
    const len = Math.hypot(x2 - x1, y2 - y1);
    const a = el('line', Object.assign({ x1, y1, x2, y2, style: 'stroke:var(' + color + ')', 'stroke-width': 2.6, 'stroke-linecap': 'round' }, extra || {}), svg);
    if (len > 6) a.setAttribute('marker-end', 'url(#' + mk + ')');
    return a;
  }
  function text(svg, x, y, s, color, extra) {
    return el('text', Object.assign({ x, y, class: 'lbl', style: 'fill:var(' + color + ')', text: s }, extra || {}), svg);
  }
  // rows: [label, value] pairs into a <dl class="readout">
  function readout(dl, rows) {
    dl.innerHTML = rows.map(r => '<dt>' + r[0] + '</dt><dd>' + r[1] + '</dd>').join('');
  }
  // steps: [explanation, calculation] pairs into an <ol> inside .work
  function work(ol, steps) {
    ol.innerHTML = steps.map(s => '<li><span class="why">' + s[0] + '</span>' + (s[1] ? '<span class="calc">' + s[1] + '</span>' : '') + '</li>').join('');
  }
  // <input type=range id=ID> with its value shown in <output id=IDo>
  function bindRange(id, unit, fn) {
    const inp = $('#' + id), out = $('#' + id + 'o');
    const upd = () => { out.textContent = fmt(+inp.value, 2) + (unit || ''); fn(); };
    inp.addEventListener('input', upd);
    return { inp, upd };
  }
  const ang = (y, x) => Math.atan2(y, x) / deg;

  /* ---------- graphs and animation (shared by every lab) ---------- */
  // Draws axes, grid and curves into an <svg viewBox="0 0 W H"> and returns the coordinate maps.
  //   opt: { x: [min, max], y: [min, max], xl: 'x-axis label', yl: 'y-axis label', ticks: true,
  //          series: [{ f: x => y } or { pts: [[x, y], ...] }, color: '--a', width, dash, fill: true (shade to y = 0)],
  //          dots: [{ x, y, color, r, label }] }
  // Non-finite points break the line instead of drawing a spike, so asymptotes are safe.
  function plot(svg, opt) {
    const vb = svg.viewBox && svg.viewBox.baseVal && svg.viewBox.baseVal.width ? svg.viewBox.baseVal : { width: 360, height: 220 };
    const W = vb.width, H = vb.height, L = 40, R = 12, T = 12, B = 30;
    const [x0, x1] = opt.x, [y0, y1] = opt.y;
    const X = x => L + (x - x0) / (x1 - x0 || 1) * (W - L - R);
    const Y = y => H - B - (y - y0) / (y1 - y0 || 1) * (H - T - B);
    svg.textContent = '';
    const nice = (a, b) => { const span = Math.abs(b - a) || 1, m = Math.pow(10, Math.floor(Math.log10(span / 5))); const st = [1, 2, 5, 10].map(k => k * m).find(k => span / k <= 6) || 10 * m; const out = []; for (let v = Math.ceil(a / st) * st; v <= b + 1e-9; v += st) out.push(+v.toFixed(10)); return out; };
    if (opt.ticks !== false) {
      for (const v of nice(x0, x1)) { el('line', { x1: X(v), y1: T, x2: X(v), y2: H - B, class: 'grid' }, svg); el('text', { x: X(v), y: H - B + 15, class: 'tick', 'text-anchor': 'middle', text: bn(fmt(v, 2)) }, svg); }
      for (const v of nice(y0, y1)) { el('line', { x1: L, y1: Y(v), x2: W - R, y2: Y(v), class: 'grid' }, svg); el('text', { x: L - 5, y: Y(v) + 4, class: 'tick', 'text-anchor': 'end', text: bn(fmt(v, 2)) }, svg); }
    }
    const ax = (a, b, c, d) => el('line', { x1: a, y1: b, x2: c, y2: d, class: 'axis' }, svg);
    ax(L, Math.min(Math.max(Y(0), T), H - B), W - R, Math.min(Math.max(Y(0), T), H - B));
    ax(Math.min(Math.max(X(0), L), W - R), T, Math.min(Math.max(X(0), L), W - R), H - B);
    if (opt.xl) el('text', { x: W - R, y: H - 4, class: 'tick', 'text-anchor': 'end', text: opt.xl }, svg);
    if (opt.yl) el('text', { x: L + 4, y: T + 10, class: 'tick', text: opt.yl }, svg);
    const clipY = y => Math.min(Math.max(y, y0 - (y1 - y0)), y1 + (y1 - y0));
    for (const sr of opt.series || []) {
      let pts = sr.pts;
      if (!pts && sr.f) { pts = []; const n = sr.n || 200; for (let i = 0; i <= n; i++) { const x = x0 + (x1 - x0) * i / n; pts.push([x, sr.f(x)]); } }
      let d = '', pen = false;
      for (const [x, y] of pts) {
        if (!Number.isFinite(y) || !Number.isFinite(x)) { pen = false; continue; }
        d += (pen ? 'L' : 'M') + X(x).toFixed(1) + ',' + Y(clipY(y)).toFixed(1); pen = true;
      }
      if (sr.fill && pts.length) {
        const f = pts.filter(q => Number.isFinite(q[1]));
        if (f.length) el('path', { d: 'M' + X(f[0][0]) + ',' + Y(0) + f.map(q => 'L' + X(q[0]).toFixed(1) + ',' + Y(clipY(q[1])).toFixed(1)).join('') + 'L' + X(f[f.length - 1][0]) + ',' + Y(0) + 'Z', style: 'fill:var(' + (sr.color || '--a') + ');opacity:.18' }, svg);
      }
      el('path', { d, fill: 'none', style: 'stroke:var(' + (sr.color || '--a') + ')', 'stroke-width': sr.width || 2.4, 'stroke-dasharray': sr.dash || '', 'stroke-linejoin': 'round' }, svg);
    }
    for (const dt of opt.dots || []) {
      if (!Number.isFinite(dt.x) || !Number.isFinite(dt.y)) continue;
      el('circle', { cx: X(dt.x), cy: Y(dt.y), r: dt.r || 4.5, style: 'fill:var(' + (dt.color || '--a') + ')' }, svg);
      if (dt.label) text(svg, X(dt.x) + 7, Y(dt.y) - 7, dt.label, dt.color || '--ink');
    }
    return { X, Y, W, H, L, R, T, B };
  }
  // Animation loop: step(dt in seconds, t total) runs each frame until it returns false or stop() is called.
  // With prefers-reduced-motion the loop does not run; call step yourself to show the end state.
  const reduced = !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);
  function loop(step) {
    let id = 0, last = 0, t = 0;
    const tick = now => {
      const dt = last ? Math.min((now - last) / 1000, 0.05) : 0; last = now; t += dt;
      if (step(dt, t) === false) { id = 0; return; }
      id = requestAnimationFrame(tick);
    };
    return {
      start() { if (id || reduced) return false; last = 0; id = requestAnimationFrame(tick); return true; },
      stop() { if (id) cancelAnimationFrame(id); id = 0; },
      reset() { this.stop(); t = 0; },
      get running() { return !!id; }
    };
  }
  // re-typeset maths in nodes added or revealed after load
  const typeset = nodes => { if (window.MathJax && MathJax.typesetPromise) MathJax.typesetPromise(nodes).catch(() => {}); };

  /* ---------- MathJax ---------- */
  const BENGALI = /[\u0980-\u09ff]/;
  const MATH_TEXT_FONT = '"Anek Bangla","Noto Sans Bengali",sans-serif';
  if (!window.MathJax) {
    window.MathJax = {
      tex: { inlineMath: [['\\(', '\\)']], displayMath: [['\\[', '\\]']] },
      svg: { fontCache: 'global' },
      options: { enableMenu: false },
      startup: {
        // MathJax's fonts have no Bengali, so it draws \text{ব্যবহৃত} one code point at a time and the conjuncts and
        // vowel signs fall apart. A text node with its own font family is drawn as one run, which the browser shapes.
        ready() {
          MathJax.startup.defaultReady();
          MathJax.startup.input[0].postFilters.add(({ data }) => data.root.walkTree(node => {
            if (!node.isKind('mtext') || !BENGALI.test(node.childNodes.map(c => c.getText ? c.getText() : '').join(''))) return;
            const attrs = node.attributes.getAllAttributes();
            if (/bold/.test(attrs.mathvariant || '')) node.attributes.set('fontweight', 'bold');
            delete attrs.mathvariant;
            node.attributes.set('fontfamily', MATH_TEXT_FONT);
          }));
        },
        // Those runs are measured in the page, so the web font has to be there first (but never wait long for it).
        pageReady() {
          const font = document.fonts ? document.fonts.load('16px ' + MATH_TEXT_FONT, 'ব্য').catch(() => {}) : null;
          return Promise.race([font, new Promise(r => setTimeout(r, 3000))]).then(() => MathJax.startup.defaultPageReady());
        }
      }
    };
    const mj = document.createElement('script');
    mj.src = 'https://cdnjs.cloudflare.com/ajax/libs/mathjax/3.2.2/es5/tex-svg-full.js';
    mj.defer = true;
    document.head.appendChild(mj);
  }

  /* ---------- progress + contents ---------- */
  const body = document.body;
  const path = body.dataset.chapter;
  const secs = $$('section.chap');
  const toc = $('#toc'), tocM = $('#tocM');
  if (path && secs.length) {
    const PKEY = 'scholar:progress:' + path;
    const saved = store.get(PKEY, null);
    const legacy = body.dataset.legacyProgress; // an older key this chapter once saved to
    const done = new Set(saved && saved.done ? saved.done : (legacy ? store.get(legacy, []) : []));
    const saveProgress = () => store.set(PKEY, { done: Array.from(done), total: secs.length });
    saveProgress();
    store.set('scholar:last', { href: '/' + path + '/', path, title: body.dataset.chapterTitle || document.title, sub: body.dataset.chapterSub || '', at: Date.now() });

    secs.forEach(s => {
      if (toc) {
        const li = document.createElement('li');
        li.innerHTML = '<a href="#' + s.id + '"><span class="n">' + s.dataset.n + '</span><span>' + s.dataset.title + '</span></a>';
        toc.appendChild(li);
      }
      if (tocM) {
        const li2 = document.createElement('li');
        li2.innerHTML = '<a href="#' + s.id + '">' + s.dataset.n + ' · ' + s.dataset.title + '</a>';
        tocM.appendChild(li2);
      }
    });
    const paintProgress = () => {
      let n = 0;
      secs.forEach((s, i) => {
        const on = done.has(s.id); if (on) n++;
        const b = $('.done-btn', s);
        if (b) {
          b.setAttribute('aria-pressed', on ? 'true' : 'false');
          b.textContent = on ? '✓ পড়া শেষ' : 'পড়া শেষ';
        }
        if (toc && toc.children[i]) toc.children[i].firstChild.classList.toggle('done', on);
      });
      const t = $('#progTxt'), bar = $('#progBar');
      if (t) t.textContent = bn(n) + '/' + bn(secs.length) + ' অংশ পড়া শেষ';
      if (bar) bar.style.width = (n / secs.length * 100) + '%';
    };
    secs.forEach(s => {
      const b = $('.done-btn', s);
      if (b) b.addEventListener('click', () => {
        done.has(s.id) ? done.delete(s.id) : done.add(s.id);
        saveProgress();
        paintProgress();
      });
    });
    paintProgress();
  }

  /* ---------- formula search ---------- */
  const fq = $('#fq');
  if (fq) fq.addEventListener('input', e => {
    const q = e.target.value.trim().toLowerCase(); let shown = 0;
    $$('#flist .fitem').forEach(f => { const ok = !q || f.textContent.toLowerCase().includes(q); f.hidden = !ok; if (ok) shown++; });
    const none = $('#fnone'); if (none) none.hidden = shown > 0;
  });

  /* ---------- MCQ ---------- */
  // questions: [question, [4 options], index of the right option, explanation]
  // Needs <div class="mcq" id="mcqList"></div> and <div class="score"><span id="mcqScore"></span><button id="mcqReset"></button></div>
  function mcq(Q) {
    const list = $('#mcqList'); if (!list) return;
    const ans = {};
    const K = ['ক', 'খ', 'গ', 'ঘ'];
    const score = () => {
      const n = Object.keys(ans).length, ok = Object.keys(ans).filter(i => ans[i] === Q[i][2]).length;
      $('#mcqScore').textContent = bn(ok) + '/' + bn(n) + ' সঠিক · মোট ' + bn(Q.length) + 'টি প্রশ্ন';
    };
    Q.forEach((q, i) => {
      const d = document.createElement('div'); d.className = 'mq';
      d.innerHTML = '<div class="qt"><span class="qn">' + bn(i + 1) + '.</span><span>' + q[0] + '</span></div><div class="opts">' +
        q[1].map((o, j) => '<button type="button" data-j="' + j + '"><span class="k">' + K[j] + '</span><span>' + o + '</span></button>').join('') +
        '</div><div class="why" hidden></div>';
      d.querySelector('.opts').addEventListener('click', e => {
        const b = e.target.closest('button'); if (!b || ans[i] !== undefined) return;
        const j = +b.dataset.j; ans[i] = j;
        const bs = d.querySelectorAll('.opts button');
        bs[q[2]].classList.add('right'); if (j !== q[2]) b.classList.add('wrong');
        const w = d.querySelector('.why'); w.hidden = false;
        w.innerHTML = (j === q[2] ? '<b style="color:var(--good)">সঠিক।</b> ' : '<b style="color:var(--bad)">ভুল।</b> সঠিক উত্তর (' + K[q[2]] + ')। ') + q[3];
        typeset([w]);
        score();
      });
      list.appendChild(d);
    });
    score();
    $('#mcqReset').addEventListener('click', () => {
      Object.keys(ans).forEach(k => delete ans[k]);
      $$('.mq', list).forEach(d => { d.querySelectorAll('button').forEach(b => b.classList.remove('right', 'wrong')); d.querySelector('.why').hidden = true; });
      score();
    });
  }

  /* ---------- sort game ---------- */
  // items: [name, answer key, why]; choices: [[key, label], [key, label]]
  // Needs a container (.sort) and a score <span>.
  function sortGame(box, scoreEl, items, choices) {
    let ok = 0, n = 0;
    const label = k => choices.find(c => c[0] === k)[1];
    items.forEach(([name, ans, why]) => {
      const row = document.createElement('div'); row.className = 'sort-row';
      row.innerHTML = '<span class="nm">' + name + '</span>' +
        choices.map(c => '<button class="b" type="button" data-v="' + c[0] + '">' + c[1] + '</button>').join('') +
        '<span class="fb" hidden></span>';
      row.addEventListener('click', e => {
        const b = e.target.closest('button'); if (!b || row.dataset.done) return;
        row.dataset.done = 1; n++;
        const right = b.dataset.v === ans; if (right) ok++;
        row.classList.add(right ? 'ok' : 'no');
        const fb = $('.fb', row); fb.hidden = false;
        fb.innerHTML = (right ? 'ঠিক। ' : 'ভুল, এটি ' + label(ans) + '। ') + why;
        typeset([fb]);
        scoreEl.textContent = bn(ok) + '/' + bn(n) + ' সঠিক' + (n === items.length ? ' · সব শেষ!' : '');
      });
      box.appendChild(row);
    });
  }

  /* ---------- flashcards ---------- */
  // cards: [name, English name, definition, example or ''] into a .cards container; toggle hides definitions for self-testing
  function flashcards(box, toggle, cards) {
    cards.forEach(([n, en, d, eg]) => {
      const c = document.createElement('div'); c.className = 'card';
      c.innerHTML = '<h5>' + n + '<small>' + en + '</small></h5><p>' + d + (eg ? '<br><span class="eg">' + eg + '</span>' : '') + '</p>';
      c.addEventListener('click', () => { if (box.classList.contains('quizmode')) c.classList.toggle('shown'); });
      c.addEventListener('keydown', e => { if ((e.key === 'Enter' || e.key === ' ') && box.classList.contains('quizmode')) { e.preventDefault(); c.classList.toggle('shown'); } });
      box.appendChild(c);
    });
    toggle.addEventListener('click', e => {
      const on = box.classList.toggle('quizmode');
      e.currentTarget.setAttribute('aria-pressed', on);
      e.currentTarget.textContent = on ? 'সব সংজ্ঞা দেখাও' : 'নিজেকে যাচাই: সংজ্ঞা লুকাও';
      $$('.card', box).forEach(c => { c.classList.remove('shown'); c.tabIndex = on ? 0 : -1; if (on) c.setAttribute('role', 'button'); else c.removeAttribute('role'); });
    });
  }

  window.Scholar = { $, $$, NS, bn, deg, fmt, p, store, el, arrow, text, readout, work, bindRange, ang, typeset, plot, loop, reduced, mcq, sortGame, flashcards };
})();
