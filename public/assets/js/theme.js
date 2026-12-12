// Runs in <head> before paint: applies the saved theme, then wires the toggle button (#themeBtn).
(function () {
  var KEY = 'scholar:theme';
  var root = document.documentElement;
  function get() { try { return localStorage.getItem(KEY); } catch (e) { return null; } }
  function set(v) { try { v ? localStorage.setItem(KEY, v) : localStorage.removeItem(KEY); } catch (e) {} }
  function apply(t) {
    if (t === 'light' || t === 'dark') root.setAttribute('data-theme', t);
    else root.removeAttribute('data-theme');
  }
  apply(get());

  var LABEL = { light: '☀ লাইট', dark: '☾ ডার্ক', system: '◐ সিস্টেম' };
  document.addEventListener('DOMContentLoaded', function () {
    var btn = document.getElementById('themeBtn');
    if (!btn) return;
    function paint() {
      var t = get() || 'system';
      btn.textContent = LABEL[t];
      btn.setAttribute('aria-label', 'থিম বদলাও (এখন: ' + LABEL[t].slice(2) + ')');
    }
    btn.addEventListener('click', function () {
      var t = get();
      var next = t === null ? 'light' : t === 'light' ? 'dark' : null;
      set(next); apply(next); paint();
    });
    paint();
  });
})();
