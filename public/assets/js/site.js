// Scholar browse pages: search over the catalog, reading progress badges, "continue where you left off".
(function () {
  'use strict';
  var bn = function (s) { return String(s).replace(/[0-9]/g, function (d) { return '০১২৩৪৫৬৭৮৯'[d]; }); };
  var esc = function (s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };
  function readJSON(key) { try { return JSON.parse(localStorage.getItem(key)); } catch (e) { return null; } }

  /* ---------- progress badges ---------- */
  function progressHTML(path) {
    var v = readJSON('scholar:progress:' + path);
    if (!v || !v.total || !v.done) return '';
    var n = v.done.length;
    return '<span class="pbar"><i style="width:' + Math.round(n / v.total * 100) + '%"></i></span><span>' + bn(n) + '/' + bn(v.total) + ' অংশ পড়া শেষ</span>';
  }
  document.querySelectorAll('[data-progress]').forEach(function (el) {
    var h = progressHTML(el.getAttribute('data-progress'));
    if (h) { el.innerHTML = h; el.hidden = false; }
  });

  /* ---------- continue ---------- */
  var cont = document.getElementById('continue');
  if (cont) {
    var last = readJSON('scholar:last');
    if (last && last.href && last.title) {
      var q = function (c) { return cont.querySelector(c); };
      cont.setAttribute('href', last.href);
      q('.f-label').textContent = 'যেখানে ছিলে';
      q('.f-title').textContent = last.title;
      q('.f-sub').textContent = last.sub || '';
      q('.f-cta').textContent = 'পড়া চালিয়ে যাও';
      var ph = last.path ? progressHTML(last.path) : '';
      if (ph) { q('.progress').innerHTML = ph; q('.progress').hidden = false; }
    }
  }

  /* ---------- search ---------- */
  var KIND = { level: 'ক্লাস', subject: 'বিষয়', paper: 'পত্র', chapter: 'অধ্যায়', topic: 'টপিক' };
  var index = null, loading = null;
  var PUBLISHED = { 'ready': 1, 'auto-published': 1, 'verified': 1 };
  function isReady(n) { return PUBLISHED[n.status] === 1 || (n.children || []).some(isReady); }
  function buildIndex(cat) {
    var out = [];
    function walk(node, chain) {
      var path = chain.concat(node.slug);
      var href = '/' + path.join('/') + '/';
      var ready = isReady(node);
      var trail = chain.length ? chainTitles.slice(0) : [];
      var label = node.kind === 'paper' ? chainTitles[chainTitles.length - 1] + ' ' + node.title : node.title;
      out.push({
        title: label, en: node.en || '', kind: node.kind, href: ready ? href : null,
        sub: trail.join(' › ') + (ready ? '' : (trail.length ? ' · ' : '') + 'শীঘ্রই আসছে'),
        hay: [label, node.en, node.desc, node.summary, trail.join(' ')].join(' ').toLowerCase(), ready: ready
      });
      if (node.topics && ready) {
        node.topics.forEach(function (t) {
          out.push({
            title: t.t, kind: 'topic', href: href + '#' + t.a, ready: true,
            sub: trail.concat(node.title).join(' › '),
            hay: [t.t, t.k, node.title, node.en].join(' ').toLowerCase()
          });
        });
      }
      chainTitles.push(node.title);
      (node.children || []).forEach(function (c) { walk(c, path); });
      chainTitles.pop();
    }
    var chainTitles = [];
    cat.tree.forEach(function (n) { walk(n, []); });
    index = out;
    return out;
  }
  function load() {
    if (index) return Promise.resolve(index);
    if (!loading) loading = fetch('/assets/data/catalog.json').then(function (r) { return r.json(); }).then(buildIndex);
    return loading;
  }
  function find(q) {
    var terms = q.toLowerCase().trim().split(/\s+/).filter(Boolean);
    if (!terms.length) return [];
    var hits = [];
    index.forEach(function (e) {
      if (!terms.every(function (t) { return e.hay.indexOf(t) !== -1; })) return;
      var tl = e.title.toLowerCase(), s = 0;
      if (tl.indexOf(terms[0]) === 0) s += 4; else if (tl.indexOf(terms[0]) !== -1) s += 2;
      if (e.ready) s += 3;
      if (e.kind === 'chapter') s += 1;
      hits.push({ e: e, s: s });
    });
    hits.sort(function (a, b) { return b.s - a.s; });
    return hits.slice(0, 10).map(function (h) { return h.e; });
  }

  document.querySelectorAll('form[data-search]').forEach(function (form) {
    var input = form.querySelector('input');
    var list = form.querySelector('.results');
    var items = [], active = -1;
    function close() { list.hidden = true; input.setAttribute('aria-expanded', 'false'); active = -1; }
    function mark() {
      list.querySelectorAll('a').forEach(function (a, i) { a.setAttribute('aria-selected', i === active ? 'true' : 'false'); });
      var cur = list.querySelectorAll('a')[active];
      if (cur) { cur.scrollIntoView({ block: 'nearest' }); input.setAttribute('aria-activedescendant', cur.id); }
    }
    function render() {
      var q = input.value;
      if (!q.trim()) { close(); return; }
      load().then(function () {
        if (input.value !== q) return;
        items = find(q);
        var links = 0;
        list.innerHTML = items.length ? items.map(function (e) {
          var inner = '<span class="rt">' + esc(e.title) + '</span><span class="rk">' + KIND[e.kind] + '</span>' + (e.sub ? '<span class="rs">' + esc(e.sub) + '</span>' : '');
          return '<li>' + (e.href ? '<a id="' + list.id + '-' + (links++) + '" role="option" href="' + e.href + '">' + inner + '</a>' : '<span class="off">' + inner + '</span>') + '</li>';
        }).join('') : '<li class="empty">"' + esc(q) + '" দিয়ে কিছু পাওয়া যায়নি। অন্য শব্দে চেষ্টা কর, যেমন অধ্যায়ের নাম।</li>';
        active = -1;
        list.hidden = false; input.setAttribute('aria-expanded', 'true');
      }).catch(function () {
        list.innerHTML = '<li class="empty">খোঁজার তালিকা লোড হয়নি। ইন্টারনেট সংযোগ দেখে আবার চেষ্টা কর।</li>';
        list.hidden = false;
      });
    }
    input.addEventListener('input', render);
    input.addEventListener('focus', function () { load(); if (input.value.trim()) render(); });
    input.addEventListener('keydown', function (e) {
      var links = list.querySelectorAll('a');
      if (e.key === 'ArrowDown' && links.length) { e.preventDefault(); active = (active + 1) % links.length; mark(); }
      else if (e.key === 'ArrowUp' && links.length) { e.preventDefault(); active = (active - 1 + links.length) % links.length; mark(); }
      else if (e.key === 'Escape') { close(); }
    });
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var links = list.querySelectorAll('a');
      var target = links[active >= 0 ? active : 0];
      if (target) location.href = target.getAttribute('href');
      else render();
    });
    document.addEventListener('click', function (e) { if (!form.contains(e.target)) close(); });

    // ?q= from a no-JS submit or a shared link
    var q = new URLSearchParams(location.search).get('q');
    if (q && form.classList.contains('big')) { input.value = q; render(); }
  });
})();
