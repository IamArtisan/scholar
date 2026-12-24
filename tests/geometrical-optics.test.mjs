// Unit tests for public/assets/js/lib/geometrical-optics.js: every formula, the printed worked-example, CQ and MCQ
// answers, and sweeps over each lab's slider ranges for NaN / Infinity.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadBrowserScript } from './load.mjs';

const L = loadBrowserScript('public/assets/js/lib/geometrical-optics.js').GeometricalOptics;
// want is the printed value; dp is how many decimals it is printed to
const near = (got, want, dp = 2, msg = '') => assert.ok(typeof got === 'number' && Math.abs(got - want) <= 0.5001 * 10 ** -dp, `${msg} expected ${want}, got ${got}`);
const close = (got, want, tol = 1e-9, msg = '') => assert.ok(typeof got === 'number' && Math.abs(got - want) <= tol, `${msg} expected ${want}, got ${got}`);
const finite = (o, where) => { for (const [k, v] of Object.entries(o)) if (typeof v === 'number') assert.ok(Number.isFinite(v), `${where}: ${k} = ${v}`); else if (v && typeof v === 'object') finite(v, `${where}.${k}`); };
const range = (a, b, s) => Array.from({ length: Math.round((b - a) / s) + 1 }, (_, i) => +(a + i * s).toFixed(6));
const sin = d => Math.sin(d * Math.PI / 180);

test('Fermat: the least-time crossing obeys Snell\'s law', () => {
  for (const n2 of range(1, 2.5, 0.05)) {
    const p = L.fermatPoint(4, 4, 8, 1, n2);
    finite(p, `n2=${n2}`);
    close(sin(p.i), n2 * sin(p.r), 1e-9, `n2=${n2}`);
    for (const x of range(0, 8, 0.1)) assert.ok(L.opticalPath(x, 4, 4, 8, 1, n2) >= p.path - 1e-9);
  }
  close(L.fermatPoint(4, 4, 8, 1, 1).x, 4);            // same medium: straight line
  close(L.fermatPoint(4, 4, 0, 1, 1.5).x, 0);
  assert.equal(L.fermatPoint(0, 4, 8, 1, 1.5), null);
  assert.equal(L.opticalPath(1, 4, 4, 8, 0.5, 1), null);
});

test('refraction, speed and apparent depth (worked examples)', () => {
  near(L.refract(1, 1.5, 45).r, 28.13);
  close(L.speed(1.5), 2e8);
  close(L.apparentDepth(2, 4 / 3).apparent, 1.5); close(L.apparentDepth(2, 4 / 3).shift, 0.5);
  assert.equal(L.refract(1, 1.5, 0).r, 0);
  close(L.refract(1.5, 1.5, 60).r, 60); close(L.refract(1.5, 1.5, 90).reflect, 0);
  close(L.refract(1, 1.5, 0).reflect, 0.04);           // 4 % at normal incidence on glass
  near(L.refract(1, 1.5, 90).r, 41.81);                // grazing entry bends to the critical angle
  near(L.refract(1.5, 1, 30).r, 48.59);                // MCQ
  for (const bad of [[0.5, 1, 10], [1, 1.5, -1], [1, 1.5, 91], [NaN, 1, 1]]) assert.equal(L.refract(...bad), null);
  assert.equal(L.speed(0.9), null);
  assert.equal(L.apparentDepth(-1, 1.5), null);
});

test('critical angle and total internal reflection (worked examples)', () => {
  near(L.criticalAngle(4 / 3, 1), 48.59); near(L.criticalAngle(1.5, 1), 41.81); near(L.criticalAngle(2.42, 1), 24.41);
  near(L.criticalAngle(1.5, 4 / 3), 62.73);
  near(L.criticalAngle(2, 1), 30);
  assert.equal(L.criticalAngle(1, 1.5), null); assert.equal(L.criticalAngle(1.5, 1.5), null);
  const at = L.refract(1.5, 1, L.criticalAngle(1.5, 1));
  assert.equal(at.tir, false); close(at.r, 90, 1e-4); assert.equal(at.atCritical, true);
  const past = L.refract(1.5, 1, 45);
  assert.equal(past.tir, true); assert.equal(past.r, null); assert.equal(past.reflect, 1);
  near(L.snellWindow(2, 4 / 3), 2.27);
  assert.equal(L.snellWindow(2, 1), null);
});

test('refraction lab sweep: μ₁, μ₂ 1..2.5, i 0..90°', () => {
  for (const a of range(1, 2.5, 0.1)) for (const b of range(1, 2.5, 0.1)) for (const i of range(0, 90, 1)) {
    const r = L.refract(a, b, i), at = `${a},${b},${i}`;
    finite(r, at);
    assert.ok(r.reflect >= 0 && r.reflect <= 1 + 1e-12, at);
    if (!r.tir) close(a * sin(i), b * sin(r.r), 1e-9, at); else assert.ok(i > r.critical - 1e-9, at);
  }
});

test('mirrors (worked examples)', () => {
  const c = L.image(20, 15); close(c.v, 60); close(c.m, -3); assert.equal(c.kind, 'real');
  const x = L.image(30, -20); close(x.v, -12); close(x.m, 0.4); assert.equal(x.kind, 'virtual');
  close(L.image(10, 10 * 1e9).m, 1, 1e-6);             // nearly flat mirror
});

test('lenses (worked examples, CQ 1, MCQs)', () => {
  const a = L.image(30, 20); close(a.v, 60); close(a.m, -2); assert.equal(a.kind, 'real');
  const b = L.image(10, 20); close(b.v, -20); close(b.m, 2); assert.equal(b.kind, 'virtual');
  const c = L.image(20, -20); close(c.v, -10); close(c.m, 0.5);
  const q1 = L.image(20, 15), q2 = L.image(10, 15);
  close(q1.v, 60); close(q1.m, -3); close(q2.v, -30); close(q2.m, 3);
  const two = L.image(40, 20); close(two.v, 40); close(two.m, -1);
  close(L.focalLength(30, 60), 20); close(L.focalLength(10, -20), 20);
  assert.equal(L.focalLength(10, -10), null); assert.equal(L.focalLength(0, 5), null);
});

test('image edge cases: object at F, at the lens, invalid', () => {
  assert.deepEqual(L.image(15, 15), { v: null, m: null, kind: 'infinity' });
  assert.deepEqual(L.image(0, 15), { v: 0, m: 1, kind: 'contact' });
  assert.deepEqual(L.image(0, -15), { v: 0, m: 1, kind: 'contact' });
  assert.equal(L.image(10, 0), null); assert.equal(L.image(-1, 10), null); assert.equal(L.image(Infinity, 10), null);
  assert.equal(L.rays(0, 10, 3), null);
  assert.equal(L.rays(10, 10, 3).focal, null);
});

test('ray tracer sweep: f ±5..±20 cm, u 0..60 cm; all three rays meet at the image', () => {
  for (const s of [1, -1]) for (const fa of range(5, 20, 0.5)) for (const u of range(0, 60, 0.5)) {
    const f = s * fa, im = L.image(u, f), at = `u=${u} f=${f}`;
    finite(im, at);
    if (s < 0 && u > 0) { assert.equal(im.kind, 'virtual', at); assert.ok(im.m > 0 && im.m < 1, at); }
    if (s > 0 && u > 0) assert.equal(im.kind, u === f ? 'infinity' : u > f ? 'real' : 'virtual', at);
    const r = L.rays(u, f, 4);
    if (u === 0) { assert.equal(r, null); continue; }
    finite(r, at);
    if (im.v === null) { close(r.parallel.slope, r.centre.slope, 1e-9, at); continue; }
    close(im.m, -im.v / u, 1e-9, at);
    const y = im.m * 4;
    for (const k of ['parallel', 'centre', 'focal']) close(r[k].y0 + r[k].slope * im.v, y, 1e-6 * (1 + Math.abs(y)), `${at} ${k}`);
  }
});

test('curved surface and lens maker\'s formula (worked examples, CQ 3)', () => {
  close(L.surfaceImage(1, 1.5, 30, 10).v, 90, 1e-9);
  assert.equal(L.surfaceImage(1, 1.5, 20, 10).kind, 'infinity');
  near(L.surfaceImage(4 / 3, 1, 2, Infinity).v, -1.5);  // flat surface gives the apparent depth
  assert.equal(L.surfaceImage(1, 1.5, 30, 0), null);
  close(L.lensMaker(1.5, 1, 20, -20).f, 20);
  close(L.lensMaker(1.5, 4 / 3, 20, -20).f, 80, 1e-9);
  const g = L.lensMaker(1.5, 1, 10, -15); close(g.f, 12); near(L.power(g.f / 100), 8.33);
  const liq = L.lensMaker(1.5, 1.6, 10, -15); close(liq.f, -96, 1e-9); assert.equal(liq.kind, 'diverging');
  close(L.lensMaker(1.5, 1, Infinity, -10).f, 20);     // MCQ: plano-convex
  assert.deepEqual(L.lensMaker(1.5, 1.5, 10, -10), { inv: 0, f: null, kind: 'none' });
  assert.equal(L.lensMaker(1.5, 1, 20, 20).f, null);
  assert.equal(L.lensMaker(1.5, 1, 0, 20), null);
});

test('lens designer sweep: μ 1.3..1.9, medium 1..1.7, R 5..60 cm, five shapes', () => {
  const shapes = [[1, -1], [0, -1], [-1, 1], [0, 1], [1, 1]];
  for (const [a, b] of shapes) for (const n of range(1.3, 1.9, 0.1)) for (const m of range(1, 1.7, 0.1)) for (const R1 of range(5, 60, 5)) for (const R2 of range(5, 60, 5)) {
    const l = L.lensMaker(n, m, a ? a * R1 : Infinity, b * R2);
    finite(l, `${n},${m},${R1},${R2}`);
    if (Math.abs(n - m) < 1e-9) assert.equal(l.f, null);
    if (a === 1 && b === -1 && n > m + 1e-9) assert.equal(l.kind, 'converging');
    if (a === -1 && b === 1 && n > m + 1e-9) assert.equal(l.kind, 'diverging');
  }
});

test('power and combination (worked examples, MCQs)', () => {
  close(L.power(0.2), 5); close(L.power(-0.5), -2); close(L.power(-2), -0.5); close(L.power(0.25), 4);
  assert.equal(L.power(0), null);
  const c = L.combine([0.2, -0.5]); close(c.inv, 3); near(c.f * 100, 33.33);
  close(L.combine([10, 10]).f, 5);
  assert.deepEqual(L.combine([20, -20]), { inv: 0, f: null });
  assert.equal(L.combine([10, 0]), null); assert.equal(L.combine([]), null);
});

test('prism (worked examples, CQ 2)', () => {
  const p = L.prism(60, 1.5, 50);
  near(p.r1, 30.71); near(p.r2, 29.29); near(p.i2, 47.21); near(p.dev, 37.21);
  near(L.prismIndex(60, 30), 1.414, 3); near(L.minDeviation(60, Math.SQRT2).i, 45);
  near(L.minDeviation(60, 1.5).dev, 37.18); near(L.minDeviation(60, 1.5).i, 48.59);
  near(L.minDeviation(60, 1.5 / (4 / 3)).dev, 8.46);
  close(L.thinPrism(5, 1.5), 2.5);
  near(L.minDeviation(5, 1.5).dev, 2.5, 1);
  assert.equal(L.prism(60, 1.5, 0).tir, true);          // r₂ = 60° is beyond the critical angle
  assert.equal(L.minDeviation(90, 1.5), null);          // no ray gets through a 90° glass prism
  assert.equal(L.prism(0, 1.5, 30), null); assert.equal(L.prism(60, 0.9, 30), null); assert.equal(L.prismIndex(60, 130), null);
});

test('prism lab sweep: A 20..75°, μ 1.3..1.8, i 0..90°; δ never drops below δm', () => {
  for (const A of range(20, 75, 5)) for (const n of range(1.3, 1.8, 0.05)) {
    const md = L.minDeviation(A, n);
    for (const i of range(0, 90, 1)) {
      const p = L.prism(A, n, i), at = `A=${A} μ=${n} i=${i}`;
      finite(p, at);
      if (!p.tir) { assert.ok(md, at); assert.ok(p.dev >= md.dev - 1e-9, at); }
    }
    if (md) close(L.prism(A, n, md.i).dev, md.dev, 1e-9);
  }
});

test('dispersion (worked example)', () => {
  near(L.dispersivePower(1.523, 1.514, 1.517), 0.0174, 4);
  close(L.thinPrism(10, 1.523) - L.thinPrism(10, 1.514), 0.09, 1e-9); close(L.thinPrism(10, 1.517), 5.17, 1e-9);
  assert.equal(L.dispersivePower(1.5, 1.5, 1), null);
  for (const n of range(1.3, 1.8, 0.05)) {
    close(L.dispersivePower(L.colourIndex(n, 0.03, 1), L.colourIndex(n, 0.03, 0), L.colourIndex(n, 0.03, 0.4)), 0.03, 1e-9);
    assert.ok(L.colourIndex(n, 0.03, 1) > L.colourIndex(n, 0.03, 0));
  }
});

test('instruments (worked examples, CQ 4)', () => {
  close(L.eyepiece(5, false).m, 6); close(L.eyepiece(5, true).m, 5); near(L.eyepiece(5, false).u, 4.17);
  const m = L.microscope(1, 5, 1.1, false);
  close(m.vo, 11, 1e-9); close(m.mo, 10, 1e-9); close(m.M, -60, 1e-9); near(m.L, 15.17);
  const t = L.telescope(100, 5, true); close(t.M, -20); close(t.L, 105);
  const n = L.telescope(100, 5, false); close(n.M, -24, 1e-9); near(n.L, 104.17);
  close(L.telescope(150, 5, true).M, -30); close(L.telescope(150, 5, true).L, 155);
  close(L.telescope(150, 5, false).M, -36, 1e-9); near(L.telescope(150, 5, false).L, 154.17);
  close(n.M, -(100 / 5) * (1 + 5 / 25), 1e-9);           // matches the textbook form
  assert.equal(L.microscope(1, 5, 1, false), null); assert.equal(L.telescope(100, 0, true), null); assert.equal(L.eyepiece(-5, true), null);
});

test('instrument lab sweep: telescope fo 20..100, fe 2..20; microscope fo 0.5..2, fe 2..8, vo 10..25', () => {
  for (const relaxed of [true, false]) {
    for (const fo of range(20, 100, 5)) for (const fe of range(2, 20, 1)) { const t = L.telescope(fo, fe, relaxed); finite(t, `${fo},${fe}`); assert.ok(t.M < 0); }
    for (const fo of range(0.5, 2, 0.1)) for (const fe of range(2, 8, 0.5)) for (const vo of range(10, 25, 1)) {
      const m = L.microscope(fo, fe, vo * fo / (vo - fo), relaxed);
      finite(m, `${fo},${fe},${vo}`); close(m.vo, vo, 1e-6); assert.ok(m.M < 0);
    }
  }
});
