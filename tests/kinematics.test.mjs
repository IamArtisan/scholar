// Unit tests for public/assets/js/lib/kinematics.js: every formula the Dynamics chapter and its labs use,
// the worked examples' printed answers, and sweeps over each lab's slider ranges for NaN / Infinity.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadBrowserScript } from './load.mjs';

const K = loadBrowserScript('public/assets/js/lib/kinematics.js').Kinematics;
const near = (got, want, tol = 0.01, msg = '') => assert.ok(Math.abs(got - want) <= tol, `${msg} expected ${want}, got ${got}`);
const finite = (obj, where) => { for (const [k, v] of Object.entries(obj)) if (typeof v === 'number') assert.ok(Number.isFinite(v), `${where}: ${k} = ${v}`); };

test('uniform acceleration: v = u + at, s = ut + ½at²', () => {
  const r = K.uniform(0, 2, 10);
  assert.equal(r.v, 20); assert.equal(r.s, 100); assert.equal(r.distance, 100);
  assert.deepEqual(K.uniform(5, 0, 4), { v: 5, s: 20, distance: 20 });
  assert.deepEqual(K.uniform(7, 3, 0), { v: 7, s: 0, distance: 0 });
});

test('distance counts the way back when the body turns around', () => {
  // u = 10, a = −2: stops at t = 5 after 25 m, then comes back 9 m by t = 8
  const r = K.uniform(10, -2, 8);
  assert.equal(r.v, -6); assert.equal(r.s, 16); assert.equal(r.distance, 34);
  // exactly at the turning point there is nothing to add
  assert.equal(K.uniform(10, -2, 5).distance, 25);
});

test('v² = u² + 2as', () => {
  near(K.speedAfter(0, 9.8, 78.4), 39.2);
  assert.equal(K.speedAfter(10, -2, 25), 0);
  assert.equal(K.speedAfter(10, -2, 30), null);
});

test('distance in the n-th second', () => {
  assert.equal(K.nthSecond(0, 4, 5), 18);   // worked example
  assert.equal(K.nthSecond(10, 2, 3), 15);  // worked example
  // agrees with s(n) − s(n−1)
  for (const [u, a, n] of [[3, 1.5, 4], [0, 9.8, 1], [-2, 3, 7]]) near(K.nthSecond(u, a, n), K.uniform(u, a, n).s - K.uniform(u, a, n - 1).s, 1e-9);
  // from rest: 1 : 3 : 5
  assert.deepEqual([1, 2, 3].map(n => K.nthSecond(0, 2, n)), [1, 3, 5]);
});

test('stopping time and distance', () => {
  assert.deepEqual(K.stopping(20, -1), { t: 20, s: 200 });   // 72 km/h train, worked example
  assert.equal(K.stopping(20, 0), null);
  assert.equal(K.stopping(20, 2), null);
});

test('average speed', () => {
  assert.equal(K.avgSpeedEqualDistance(30, 60), 40);
  assert.equal(K.avgSpeedEqualTime(30, 60), 45);
  assert.equal(K.avgSpeedEqualDistance(0, 0), 0);
});

test('free fall and throwing up', () => {
  near(K.fallTime(78.4), 4, 1e-9);
  near(K.fallSpeed(78.4), 39.2, 1e-9);
  assert.equal(K.fallTime(0), 0);
  const t = K.throwUp(19.6);
  near(t.tUp, 2, 1e-9); near(t.H, 19.6, 1e-9); near(t.tTotal, 4, 1e-9);
  const ts = K.timesAtHeight(49, 78.4);
  near(ts[0], 2, 1e-9); near(ts[1], 8, 1e-9);
  // exactly the top: one time; above the top: never
  assert.equal(K.timesAtHeight(19.6, 19.6).length, 1);
  assert.deepEqual(K.timesAtHeight(19.6, 30), []);
});

test('projectile from the ground', () => {
  const p = K.projectile(20, 30);
  near(p.T, 2.04); near(p.H, 5.10); near(p.R, 35.35);
  near(p.vLand, 20, 1e-9); near(p.landAngleDeg, 30, 1e-9); // lands as it left, mirrored
  // 45° gives the maximum range u²/g, and complementary angles give equal ranges
  near(K.projectile(20, 45).R, K.maxRange(20), 1e-9);
  for (const th of [10, 25, 30, 40]) near(K.projectile(25, th).R, K.projectile(25, 90 - th).R, 1e-9);
  // range equals height at tanθ = 4
  const th = K.angleRangeEqualsHeightDeg();
  near(th, 75.96); const q = K.projectile(15, th); near(q.R, q.H, 1e-9);
  // straight up: no range, flight time 2u/g
  const v = K.projectile(19.6, 90); assert.equal(v.R, 0); near(v.T, 4, 1e-9);
});

test('projectile thrown horizontally from a height', () => {
  const p = K.projectile(10, 0, 19.6);
  near(p.T, 2, 1e-9); near(p.R, 20, 1e-9); near(p.vLand, 22.0, 0.01); near(p.landAngleDeg, 63.0, 0.05);
  assert.equal(p.H, 19.6);
  // dropped (u = 0) is plain free fall
  const d = K.projectile(0, 0, 78.4); near(d.T, 4, 1e-9); assert.equal(d.R, 0);
});

test('trajectory equation matches the step-by-step position', () => {
  for (const t of [0.3, 1, 1.7]) {
    const at = K.projectileAt(20, 45, t);
    near(K.trajectoryY(20, 45, at.x), at.y, 1e-9);
  }
  // CQ: ball at 20 m/s, 45°, crossbar 36 m away
  near(K.trajectoryY(20, 45, 36), 4.248, 0.001);
  assert.equal(K.trajectoryY(20, 90, 1), null);
});

test('circular motion', () => {
  const w = K.rpmToOmega(300);
  near(w, 31.42); const c = K.circular(0.5, w);
  near(c.v, 15.71); near(c.a, 493.48); near(c.T, 0.2, 1e-9); near(c.f, 5, 1e-9);
  near(K.circular(50, 10 / 50).a, 2, 1e-9); // car on a 50 m bend at 10 m/s: v²/r
  near(2 * Math.PI / 3600, 1.745e-3, 1e-6);  // minute hand
  assert.equal(K.circular(1, 0), null);
  assert.equal(K.circular(0, 1), null);
  const a = K.angular(0, K.rpmToOmega(600) / 10, 10);
  near(a.omega, 62.83); near(a.theta / (2 * Math.PI), 50, 1e-9); // 50 turns
});

test('relative velocity and crossing trains', () => {
  assert.equal(K.relative(60, 40), 20);
  assert.equal(K.relative(60, -40), 100);
  near(K.crossingTime(100, 150, 20, 15, true), 7.14);
  assert.equal(K.crossingTime(100, 150, 20, 15, false), 50);
  assert.equal(K.crossingTime(100, 150, 20, 20, false), null);
  assert.equal(K.kmhToMs(72), 20);
});

test('creative questions: printed answers', () => {
  // CQ1: 0 → 20 m/s in 10 s, 20 s steady, stops in 5 s
  const total = K.uniform(0, 2, 10).s + 20 * 20 + K.stopping(20, -4).s;
  assert.equal(total, 550); near(total / 35, 15.71);
  // CQ2: thrown up at 19.6 m/s from a 24.5 m roof
  const top = 24.5 + K.throwUp(19.6).H; near(top, 44.1, 1e-9);
  near(K.throwUp(19.6).tUp + K.fallTime(top), 5, 1e-9); near(K.fallSpeed(top), 29.4, 1e-9);
  // CQ3: kick at 20 m/s, 45°
  near(K.projectile(20, 45).H, 10.20); near(K.projectile(20, 45).R, 40.82);
  // CQ4: stone on a 0.5 m string, 2 turns per second, string breaks 1.8 m above the ground
  const w = 2 * 2 * Math.PI; near(K.circular(0.5, w).a, 78.96);
  near(K.projectile(w * 0.5, 0, 1.8).R, 3.81);
  // CQ5: thief at 20 m/s; police from rest at 4 m/s², top speed 30 m/s
  const tCatchNoLimit = 2 * 20 / 4; assert.equal(tCatchNoLimit, 10);
  const tTop = 30 / 4, sTop = K.uniform(0, 4, tTop).s; assert.equal(sTop, 112.5);
  const t = (sTop - 30 * tTop) / (20 - 30); assert.equal(t, 11.25); assert.equal(20 * t, 225);
});

test('lab slider ranges never produce NaN or Infinity', () => {
  // motion lab: u −10…20, a −4…4, t 0…10
  for (let u = -10; u <= 20; u += 2.5) for (let a = -4; a <= 4; a += 0.5) for (let t = 0; t <= 10; t += 0.5) finite(K.uniform(u, a, t), `uniform(${u},${a},${t})`);
  // projectile lab: u 5…40, θ 0…90, h0 0…40
  for (let u = 5; u <= 40; u += 5) for (let th = 0; th <= 90; th += 5) for (let h = 0; h <= 40; h += 10) {
    const p = K.projectile(u, th, h); finite(p, `projectile(${u},${th},${h})`);
    assert.ok(p.T >= 0 && p.R >= 0 && p.H >= h, `projectile(${u},${th},${h}) sign`);
  }
  // circular lab: r 0.5…3, n 5…120 rpm
  for (let r = 0.5; r <= 3; r += 0.5) for (let n = 5; n <= 120; n += 5) finite(K.circular(r, K.rpmToOmega(n)), `circular(${r},${n})`);
});
