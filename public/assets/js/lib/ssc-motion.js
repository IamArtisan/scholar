// Formulas used by the SSC Motion chapter's labs and checked by tests/ssc-motion.test.mjs.
// Pure functions, SI units (m, s, m/s, m/s²). Bodies move along a line and never turn back unless a comment says so.
// Works in the browser (window.SscMotion) and in Node (require / import).
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.SscMotion = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  const G = 9.8;
  const EPS = 1e-9;
  const num = x => typeof x === 'number' && Number.isFinite(x);
  const clean = x => (Math.abs(x) < 1e-12 ? 0 : x);

  /* ---------- a car that speeds up or brakes; once a braking car stops it stays put ---------- */
  function roll(u, a, t) {
    if (![u, a, t].every(num) || u < 0 || t < 0) return null;
    const tStop = a < 0 ? u / -a : null;
    const q = tStop !== null ? Math.min(t, tStop) : t;
    return { v: clean(Math.max(0, u + a * q)), s: clean(u * q + 0.5 * a * q * q), tStop, stopped: tStop !== null && t >= tStop - EPS };
  }
  // Distance covered in each whole second up to t: [s(1) − s(0), s(2) − s(1), ...]
  function gaps(u, a, t) {
    const out = [];
    for (let n = 1; n <= Math.floor(t + EPS); n++) out.push(clean(roll(u, a, n).s - roll(u, a, n - 1).s));
    return out;
  }

  /* ---------- walking on a map: moves are 'E', 'W', 'N', 'S', each `step` metres long ---------- */
  const DIR = { E: [1, 0], W: [-1, 0], N: [0, 1], S: [0, -1] };
  function walk(moves, step) {
    let x = 0, y = 0;
    const pts = [[0, 0]];
    for (const m of moves) { x += DIR[m][0] * step; y += DIR[m][1] * step; pts.push([x, y]); }
    // angle: degrees from the east-west line towards north or south, 0 to 90; null with no displacement
    return { pts, x, y, distance: moves.length * step, displacement: Math.hypot(x, y), angle: x || y ? Math.atan2(Math.abs(y), Math.abs(x)) * 180 / Math.PI : null };
  }

  /* ---------- a bus trip: speeds up to V in t1, keeps V for t2, stops in t3 ---------- */
  function trip(V, t1, t2, t3) {
    if (![V, t1, t2, t3].every(num) || V <= 0 || t1 <= 0 || t2 < 0 || t3 <= 0) return null;
    const s1 = V * t1 / 2, s2 = V * t2, s3 = V * t3 / 2, T = t1 + t2 + t3, S = s1 + s2 + s3;
    return { a1: V / t1, a3: -V / t3, s1, s2, s3, T, S, avg: S / T };
  }
  function tripAt(V, t1, t2, t3, t) {
    const r = trip(V, t1, t2, t3);
    if (!r || !num(t)) return null;
    const q = Math.min(Math.max(t, 0), r.T);
    if (q <= t1) return { phase: 0, a: r.a1, v: r.a1 * q, s: r.a1 * q * q / 2 };
    if (q <= t1 + t2) return { phase: 1, a: 0, v: V, s: r.s1 + V * (q - t1) };
    const w = r.T - q; // time left
    return { phase: 2, a: r.a3, v: clean(V * w / t3), s: r.S - (V / t3) * w * w / 2 };
  }

  /* ---------- equations of motion: any three of u, v, a, s, t give the other two ---------- */
  // Each plan lists the two unknowns in solving order: [symbol, right-hand side to show, function].
  const PLANS = {
    uat: [['v', 'u + a × t', k => k.u + k.a * k.t], ['s', 'u × t + ½ × a × t²', k => k.u * k.t + 0.5 * k.a * k.t * k.t]],
    uvt: [['a', '(v − u) ÷ t', k => (k.v - k.u) / k.t], ['s', '(u + v) ÷ 2 × t', k => (k.u + k.v) / 2 * k.t]],
    uva: [['t', '(v − u) ÷ a', k => (k.v - k.u) / k.a], ['s', '(v² − u²) ÷ (2 × a)', k => (k.v * k.v - k.u * k.u) / (2 * k.a)]],
    uvs: [['a', '(v² − u²) ÷ (2 × s)', k => (k.v * k.v - k.u * k.u) / (2 * k.s)], ['t', '2 × s ÷ (u + v)', k => 2 * k.s / (k.u + k.v)]],
    uas: [['v', '√(u² + 2 × a × s)', k => Math.sqrt(root(k.u * k.u, 2 * k.a * k.s))], ['t', '2 × s ÷ (u + v)', k => 2 * k.s / (k.u + k.v)]],
    ust: [['v', '2 × s ÷ t − u', k => 2 * k.s / k.t - k.u], ['a', '(v − u) ÷ t', k => (k.v - k.u) / k.t]],
    vat: [['u', 'v − a × t', k => k.v - k.a * k.t], ['s', '(u + v) ÷ 2 × t', k => (k.u + k.v) / 2 * k.t]],
    vas: [['u', '√(v² − 2 × a × s)', k => Math.sqrt(root(k.v * k.v, -2 * k.a * k.s))], ['t', '2 × s ÷ (u + v)', k => 2 * k.s / (k.u + k.v)]],
    vst: [['u', '2 × s ÷ t − v', k => 2 * k.s / k.t - k.v], ['a', '(v − u) ÷ t', k => (k.v - k.u) / k.t]],
    ast: [['u', 's ÷ t − ½ × a × t', k => k.s / k.t - 0.5 * k.a * k.t], ['v', 'u + a × t', k => k.u + k.a * k.t]]
  };
  const ORDER = ['u', 'v', 'a', 's', 't'];
  // x under a square root: rounding can leave a true zero a hair below zero, so that counts as zero.
  const root = (sq, d) => (sq + d < 0 && sq + d > -1e-9 * sq ? 0 : sq + d);
  // known: an object with exactly three of the five. Returns { ok: true, u, v, a, s, t, steps: [[symbol, rhs], ...] }
  // or { ok: false, why }: 'count' | 'range' | 'aZero' | 'stops' (would have to turn back) | 'before' (moving backwards at the start)
  //   | 'never' (cannot reach that s) | 'past' (time comes out negative) | 'still' (nothing moves).
  function solve(known) {
    const keys = ORDER.filter(k => known[k] !== undefined && known[k] !== null);
    if (keys.length !== 3) return { ok: false, why: 'count' };
    if (keys.some(k => !num(known[k]) || Math.abs(known[k]) > 1e6 || (k !== 'a' && known[k] < 0) || ((k === 's' || k === 't') && known[k] === 0))) return { ok: false, why: 'range' };
    const id = keys.join(''), plan = PLANS[id];
    if (id === 'uva' && known.a === 0) return { ok: false, why: 'aZero' };
    const k = Object.assign({}, known);
    if (id === 'uas' && root(k.u * k.u, 2 * k.a * k.s) < 0) return { ok: false, why: 'never' };
    if (id === 'vas' && root(k.v * k.v, -2 * k.a * k.s) < 0) return { ok: false, why: 'never' };
    if (k.u === 0 && k.v === 0) return { ok: false, why: 'still' };
    for (const [sym, , f] of plan) k[sym] = clean(f(k));
    if (k.v < -EPS) return { ok: false, why: 'stops' };
    if (k.u < -EPS) return { ok: false, why: 'before' };
    if (k.t < 0) return { ok: false, why: 'past' };
    if (!(k.s > 0) || !(k.t > 0) || !ORDER.every(q => num(k[q]))) return { ok: false, why: 'still' };
    k.u = Math.max(0, k.u); k.v = Math.max(0, k.v);
    return { ok: true, u: k.u, v: k.v, a: k.a, s: k.s, t: k.t, steps: plan.map(q => [q[0], q[1]]) };
  }

  /* ---------- falling from rest ---------- */
  const fallTime = (h, g = G) => Math.sqrt(2 * h / g);
  function fallAt(h, t, g = G) {
    const T = fallTime(h, g), q = Math.min(Math.max(t, 0), T);
    return { fallen: Math.min(h, 0.5 * g * q * q), v: g * q, landed: t >= T, T };
  }
  // A light body in air whose drag grows as v²: v = vt·tanh(gt/vt), fallen = (vt²/g)·ln cosh(gt/vt). vt is its steady speed.
  function featherAt(h, t, vt, g = G) {
    const lnCosh = x => x + Math.log1p(Math.exp(-2 * x)) - Math.LN2; // does not overflow for large x
    const T = vt / g * Math.acosh(Math.exp(g * h / (vt * vt))); // time to land
    const land = Number.isFinite(T) ? T : (h + vt * vt / g * Math.LN2) / vt;
    const q = Math.min(Math.max(t, 0), land);
    return { fallen: Math.min(h, vt * vt / g * lnCosh(g * q / vt)), v: vt * Math.tanh(g * q / vt), landed: t >= land, T: land };
  }

  return { G, roll, gaps, walk, trip, tripAt, PLANS, solve, fallTime, fallAt, featherAt };
});
