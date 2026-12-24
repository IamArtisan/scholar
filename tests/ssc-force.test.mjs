// Unit tests for public/assets/js/lib/ssc-force.js: every formula, the printed worked-example, creative-question and
// MCQ answers, and sweeps over each lab's slider ranges for NaN / Infinity.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadBrowserScript } from './load.mjs';

const F = loadBrowserScript('public/assets/js/lib/ssc-force.js').SscForce;
const N = loadBrowserScript('public/assets/js/lib/newtonian.js').Newtonian;
const near = (got, want, tol = 1e-9, msg = '') => assert.ok(typeof got === 'number' && Math.abs(got - want) <= tol, `${msg} expected ${want}, got ${got}`);
const finite = (obj, where) => { assert.ok(obj, where + ': null'); for (const [k, v] of Object.entries(obj)) if (typeof v === 'number') assert.ok(Number.isFinite(v), `${where}: ${k} = ${v}`); };
const range = (a, b, st) => Array.from({ length: Math.round((b - a) / st) + 1 }, (_, i) => +(a + i * st).toFixed(6));

test('slide: stops under friction, never stops without it', () => {
  const s = F.slide(4, 0.2, 100);
  near(s.dStop, 16 / 3.92); near(s.x, s.dStop); near(s.tStop, 4 / 1.96); assert.equal(s.v, 0); assert.equal(s.stopped, true);
  near(F.slide(4, 0.2, 1).x, 4 - 0.98); near(F.slide(4, 0.2, 1).v, 2.04);
  assert.deepEqual(F.slide(4, 0, 10), { x: 40, v: 4, a: 0, stopped: false, tStop: null, dStop: null });
  assert.equal(F.slide(0, 0.2, 0).stopped, true); assert.equal(F.slide(0, 0, 5).x, 0);
  assert.equal(F.slide(-1, 0.2, 1), null); assert.equal(F.slide(1, -0.2, 1), null); assert.equal(F.slide(1, 0.2, -1), null); assert.equal(F.slide(NaN, 0.2, 1), null);
});

test('slide lab sweep: smoother surface goes further, friction lanes stay on the 20 m track', () => {
  for (const u of range(0, 4, 0.1)) for (const t of range(0, 10, 0.25)) {
    const S = F.LANES.map(l => F.slide(u, l.mu, t));
    S.forEach((s, i) => { finite(s, `u=${u} t=${t} lane ${i}`); assert.ok(s.v >= 0 && s.v <= u); });
    for (let i = 1; i < 4; i++) assert.ok(S[i].x >= S[i - 1].x - 1e-12);
    assert.ok(S[2].x <= 20);
  }
});

test('two forces: net, acceleration, motion', () => {
  assert.deepEqual(F.twoForces(40, 80, 50, 0, 2), { net: 40, a: 0.8, v: 1.6, x: 1.6, balanced: false });
  assert.deepEqual(F.twoForces(60, 60, 50, 1, 3), { net: 0, a: 0, v: 1, x: 3, balanced: true });
  assert.equal(F.twoForces(1, 1, 0, 0, 1), null); assert.equal(F.twoForces(-1, 1, 5, 0, 1), null); assert.equal(F.twoForces(1, 1, 5, 0, -1), null);
  for (const L of range(0, 100, 5)) for (const R of range(0, 100, 5)) for (const u of [0, 1]) for (const t of range(0, 3, 0.5)) {
    const s = F.twoForces(L, R, 50, u, t); finite(s, `${L} ${R} ${u} ${t}`);
    // the cart and both arrows stay inside the 420 px drawing
    const cx = 190 + s.x * 7; assert.ok(cx - 20 - L * 0.85 >= 0 && cx + 20 + R * 0.85 <= 420, `off screen: ${L} ${R} ${u} ${t}`);
  }
});

test('collision lab sweep: momentum kept, energy never gained, carts stay in view', () => {
  for (const m1 of range(1, 5, 0.5)) for (const m2 of range(1, 5, 0.5)) for (const u1 of range(1, 6, 0.5)) for (const u2 of range(-4, 0, 0.5)) for (const e of [0, 1]) {
    const c = N.collide(m1, m2, u1, u2, e), at = `${m1} ${m2} ${u1} ${u2} ${e}`;
    finite(c, at); near(c.pAfter, c.pBefore, 1e-9, at); assert.ok(c.KEa <= c.KEb + 1e-9);
    if (e) near(c.KEa, c.KEb, 1e-9, at); else near(c.v1, c.v2, 1e-9, at);
    for (const p of [m1 * u1, m2 * u2, m1 * c.v1, m2 * c.v2, c.pBefore]) assert.ok(Math.abs(p) * 4.2 <= 200, 'bar too long: ' + at);
    for (const k of [0, 0.5, 1]) {
      const s = N.collisionAt(m1, m2, u1, u2, e, 4, k * 1.8 * 4 / (u1 - u2)); assert.ok(s && Number.isFinite(s.x1) && Number.isFinite(s.x2), at);
      assert.ok(s.x2 >= s.x1 - 1e-9, 'overlap ' + at); assert.ok(151 + s.x1 * 22 - 44 >= 0 && 151 + s.x2 * 22 + 44 <= 420, 'off screen ' + at);
    }
  }
});

test('elastic formulas on the page agree with the general one', () => {
  for (const m1 of [1, 2, 4]) for (const m2 of [1, 3, 5]) {
    const c = N.collide(m1, m2, 5, 0, 1);
    near(c.v1, (m1 - m2) / (m1 + m2) * 5); near(c.v2, 2 * m1 / (m1 + m2) * 5);
  }
  const same = N.collide(2, 2, 5, 0, 1); near(same.v1, 0); near(same.v2, 5);
});

test('F = ma, crash and weight lab sweeps', () => {
  for (const f of range(0, 20, 1)) for (const m of range(2, 10, 1)) { const a = F.accel(f, m); near(F.force(m, a), f); assert.ok(5 * a <= 50); }
  for (const v of range(10, 100, 5)) for (const t of range(0.02, 0.2, 0.01)) {
    const c = F.crash(60, v, t); finite(c, `${v} ${t}`); near(c.F * t, c.p, 1e-6); near(c.dist, c.v * t / 2);
  }
  assert.equal(F.crash(60, 0, 0.1).F, 0); assert.equal(F.crash(60, 50, 0), null); assert.equal(F.crash(0, 50, 0.1), null);
  assert.equal(F.accel(5, 0), null); assert.equal(F.forceFromChange(1, 0, 1, 0), null);
  for (const m of range(0, 100, 1)) for (const w of F.WORLDS) { const W = F.weight(m, w.g); assert.ok(W >= 0 && W <= 2480); }
  assert.equal(F.weight(-1), null);
});

test('friction lab sweep: static friction equals the push, then drops to μk N', () => {
  for (const S of Object.values(F.SURFACES)) {
    assert.ok(S.muK < S.muS);
    for (const m of range(5, 40, 1)) for (const f of range(0, 300, 1)) {
      const r = N.push(f, m, S.muS, S.muK); finite(r, `${S.name} ${m} ${f}`);
      if (r.moving) { near(r.friction, S.muK * m * 9.8, 1e-9); assert.ok(r.a > 0); } else { assert.equal(r.friction, f); assert.equal(r.a, 0); }
    }
  }
});

test('gravity: inverse square and impossible input', () => {
  const f = F.gravity(5, 7, 2);
  near(F.gravity(5, 7, 4), f / 4, 1e-20); near(F.gravity(5, 7, 6), f / 9, 1e-20); near(F.gravity(5, 7, 1), f * 4, 1e-20);
  assert.equal(F.gravity(5, 7, 0), null); assert.equal(F.gravity(0, 7, 1), null); assert.equal(F.surfaceG(1, 0), null);
  const ratio = 8.988e9 * 1.602e-19 ** 2 / (F.G * 1.6726e-27 ** 2); // two protons: electric over gravitational
  assert.equal(Math.floor(Math.log10(ratio)), 36);
});

test('worked examples', () => {
  const two = F.twoForces(18, 30, 4, 0, 0); assert.equal(two.net, 12); assert.equal(two.a, 3);
  near(F.momentum(1500, F.kmhToMs(72)), 30000); near(F.momentum(0.16, 25) / 2, 2);
  const st = N.collide(2, 4, 6, 0, 0); near(st.v1, 2); near(st.KEb, 36); near(st.KEa, 12); near(st.loss, 24);
  const el = N.collide(4, 1, 5, 0, 1); near(el.v1, 3); near(el.v2, 8);
  near(N.recoil(0.01, 400, 4), -1);
  near(F.forceFromChange(1000, 10, 20, 5), 2000);
  const a = F.accel(10, 2.5); near(a, 4); near(a * 3, 12); near(0.5 * a * 9, 18);
  near(F.forceFromChange(0.15, 0, 20, 0.02), 150, 1e-9); near(F.forceFromChange(0.15, 0, 20, 0.1), 30, 1e-9);
  near(F.gravity(50, 50, 1), 1.67e-7, 5e-10); near(F.surfaceG(5.97e24, 6.37e6), 9.82, 0.005);
  near(F.G * 5.97e24, 3.984e14, 5e10); near(6.37e6 ** 2, 4.058e13, 5e9);
  near(F.weight(60), 588); near(F.weight(60, 1.62), 97.2);
  near(N.recoil(60, 3, 120), -1.5);
  const i = N.push(80, 20, 0.5, 0.3), ii = N.push(100, 20, 0.5, 0.3);
  near(i.N, 196); near(i.fsMax, 98); assert.equal(i.moving, false); assert.equal(i.friction, 80); near(ii.friction, 58.8); near(ii.a, 2.06);
  near(N.brakingDistance(20, 0.8), 25.5, 0.05); near(N.brakingDistance(20, 0.4), 51.0, 0.05); near(F.slide(20, 0.8, 99).dStop, N.brakingDistance(20, 0.8));
});

test('creative questions', () => {
  const c = N.collide(2000, 1000, 15, 0, 0); near(c.v1, 10);
  const f1 = F.forceFromChange(2000, 15, 10, 0.1), f2 = F.forceFromChange(1000, 0, 10, 0.1);
  near(f1, -1e5, 1e-6); near(f2, 1e5, 1e-6); near(F.accel(f1, 2000), -50, 1e-9); near(F.accel(f2, 1000), 100, 1e-9);
  const net = F.force(25, 8 / 4), fr = 150 - net; near(net, 50); near(fr, 100);
  const s1 = 0.5 * 2 * 16, s2 = 64 / (2 * fr / 25); near(s1, 16); near(s2, 8); assert.ok(s1 + s2 < 25);
  near(F.weight(200, 1.62), 324); near(F.weight(200), 1960); near(F.accel(100, 200), 0.5);
  near(F.crash(60, 90, 0.15).p, 1500); near(F.crash(60, 90, 0.15).F, 10000, 1e-6); near(F.crash(60, 90, 0.01).F, 150000, 1e-6);
});

test('MCQ numbers', () => {
  near(40 / 5, 8); near(N.collide(3, 1, 4, 0, 0).v1, 3); near(F.force(6, 3), 18); near(F.forceFromChange(2, 3, 11, 4), 4);
  assert.equal(N.push(60, 10, 100 / 98, 0.5).friction, 60); near(N.push(100, 10, 0.3, 0.2).friction, 19.6);
});
