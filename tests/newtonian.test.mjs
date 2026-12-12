// Unit tests for public/assets/js/lib/newtonian.js: every formula, the printed worked-example and CQ answers,
// and sweeps over each lab's slider ranges for NaN / Infinity.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadBrowserScript } from './load.mjs';

const L = loadBrowserScript('public/assets/js/lib/newtonian.js').Newtonian;
const near = (got, want, tol = 0.01, msg = '') => assert.ok(Math.abs(got - want) <= tol, `${msg} expected ${want}, got ${got}`);
const finite = (obj, where) => { for (const [k, v] of Object.entries(obj)) if (typeof v === 'number') assert.ok(Number.isFinite(v), `${where}: ${k} = ${v}`); };
const steps = (a, b, s) => { const o = []; for (let x = a; x <= b + 1e-9; x += s) o.push(+x.toFixed(6)); return o; };

test('library loads', () => { assert.equal(typeof L, 'object'); assert.equal(L.G, 9.8); });

test('second law, momentum and the lift (worked example)', () => {
  assert.equal(L.momentum(2, 3), 6);
  assert.equal(L.accel(10, 2), 5);
  assert.equal(L.accel(10, 0), null);
  assert.equal(L.accel(10, -1), null);
  near(L.apparentWeight(60, 2), 708, 1e-9);
  near(L.apparentWeight(60, -2), 468, 1e-9);
  near(L.apparentWeight(60, 0), 588, 1e-9);
  assert.equal(L.apparentWeight(60, -9.8), 0);   // free fall: weightless
  assert.equal(L.apparentWeight(60, -12), 0);    // never negative
  assert.equal(L.apparentWeight(0, 2), null);
});

test('block pushed on a floor (worked example)', () => {
  const r = L.push(30, 5, 0.5, 0.4);
  assert.equal(r.moving, true); near(r.fsMax, 24.5, 1e-9); near(r.friction, 19.6, 1e-9); near(r.a, 2.08, 1e-9);
  const s = L.push(20, 5, 0.5, 0.4);
  assert.equal(s.moving, false); assert.equal(s.friction, 20); assert.equal(s.a, 0);
  assert.equal(L.push(10, 0, 0.5, 0.4), null);
  assert.equal(L.push(10, 5, 0.3, 0.6).muK, 0.3);  // μk > μs treated as μs
  assert.equal(L.push(10, 5, 0, 0).a, 2);          // μ = 0
});

test('impulse and force pulses (worked examples)', () => {
  assert.equal(L.impulse(50, 0.2), 10);
  near(L.avgForce(0.16, -30, 20, 0.01), 800, 1e-9);   // cricket ball
  assert.equal(L.avgForce(1, 0, 1, 0), null);
  assert.equal(L.avgForce(0, 0, 1, 1), null);
  near(L.pulseImpulse('tri', 400, 0.05), 10, 1e-9);   // gives a 0.5 kg ball 20 m/s
  near(L.pulseImpulse('tri', 400, 0.05) / 0.5, 20, 1e-9);
  assert.equal(L.pulseImpulse('rect', 100, 0.1), 10);
  near(L.pulseImpulse('sine', 100, 0.1), 20 / Math.PI, 1e-12);
  assert.equal(L.pulseImpulse('rect', 100, 0), 0);
  assert.equal(L.pulseForce('tri', 400, 0.05, 0.025), 400);
  assert.equal(L.pulseForce('rect', 400, 0.05, 0.06), 0);
  assert.equal(L.pulseForce('sine', 400, 0, 0), 0);
  // numerical area agrees with the closed form
  for (const sh of ['rect', 'tri', 'sine']) {
    let a = 0; const n = 4000, dt = 0.08;
    for (let i = 0; i < n; i++) a += L.pulseForce(sh, 500, dt, (i + 0.5) * dt / n) * dt / n;
    near(a, L.pulseImpulse(sh, 500, dt), 1e-3, sh);
  }
});

test('conservation of momentum (worked examples)', () => {
  assert.equal(L.recoil(0.02, 400, 4), -2);
  assert.equal(L.recoil(0.02, 400, 0), null);
  assert.equal(L.recoil(0, 400, 4), 0);
  assert.deepEqual(L.explode(1, 2, 12), { v2: -6, energy: 108 });
  assert.equal(L.explode(0, 2, 12), null);
  assert.equal(L.thrust(2000, 5), 10000);
});

test('collisions: elastic, inelastic, e = 0 and e = 1 (worked examples)', () => {
  const el = L.collide(2, 4, 6, 0, 1);
  assert.equal(el.v1, -2); assert.equal(el.v2, 4); assert.equal(el.loss, 0); assert.equal(el.pAfter, 12);
  const pi = L.collide(2, 4, 6, 0, 0);
  assert.equal(pi.v1, 2); assert.equal(pi.v2, 2); assert.equal(pi.loss, 24); near(pi.lossFrac, 2 / 3, 1e-12);
  assert.equal(L.keLoss(2, 4, 6, 0, 0), 24);
  assert.equal(L.keLoss(2, 4, 6, 0, 1), 0);
  assert.equal(L.keLoss(0, 4, 6, 0, 1), null);
  // equal masses, elastic: velocities swap
  const sw = L.collide(3, 3, 5, -2, 1); assert.equal(sw.v1, -2); assert.equal(sw.v2, 5);
  // not approaching: no collision
  const no = L.collide(1, 1, 1, 3, 0.5); assert.equal(no.meet, false); assert.equal(no.v1, 1); assert.equal(no.v2, 3);
  // rejects bad input
  assert.equal(L.collide(0, 1, 1, 0, 1), null);
  assert.equal(L.collide(1, 1, 1, 0, 1.2), null);
  assert.equal(L.collide(1, 1, 1, 0, -0.1), null);
  // separation speed = e × approach speed, momentum always conserved
  for (const e of [0, 0.3, 0.7, 1]) {
    const c = L.collide(1.5, 4, 8, -3, e);
    near(c.v2 - c.v1, e * 11, 1e-9); near(c.pAfter, c.pBefore, 1e-9);
    near(c.loss, L.keLoss(1.5, 4, 8, -3, e), 1e-9);
  }
  // bouncing ball
  near(L.restitutionFromHeights(2, 1.28), 0.8, 1e-12);
  near(L.bounceHeight(2, 0.8, 2), 0.8192, 1e-12);
  assert.equal(L.restitutionFromHeights(0, 1), null);
});

test('collision timeline for the cart animation', () => {
  const a = L.collisionAt(2, 4, 6, 0, 1, 3, 0.25);
  assert.equal(a.after, false); assert.equal(a.x1, 1.5); assert.equal(a.x2, 3); assert.equal(a.tc, 0.5);
  const b = L.collisionAt(2, 4, 6, 0, 1, 3, 1.5);
  assert.equal(b.after, true); assert.equal(b.x1, 1); assert.equal(b.x2, 7);
  const c = L.collisionAt(1, 1, 1, 2, 1, 3, 2);   // never meet
  assert.equal(c.tc, null); assert.equal(c.x1, 2); assert.equal(c.x2, 7);
  assert.equal(L.collisionAt(0, 1, 1, 0, 1, 3, 1), null);
  assert.equal(L.collisionAt(1, 1, 1, 0, 1, 0, 1), null);
});

test('friction, incline and braking (worked examples)', () => {
  near(L.reposeDeg(0.577), 30, 0.02);
  assert.equal(L.reposeDeg(0), 0);
  assert.equal(L.reposeDeg(-1), null);
  assert.equal(L.frictionCoeff(10, 50), 0.2);
  assert.equal(L.frictionCoeff(10, 0), null);
  const r = L.incline(30, 0.4, 0.3);
  assert.equal(r.slides, true); near(r.a, 2.354, 0.001);
  const flat = L.incline(0, 0.4, 0.3);
  assert.equal(flat.slides, false); assert.equal(flat.a, 0); assert.equal(flat.friction, 0);
  const wall = L.incline(90, 0.4, 0.3);
  assert.equal(wall.N, 0); near(wall.a, 9.8, 1e-9);
  near(L.incline(30, 0, 0).a, 4.9, 1e-9);
  assert.equal(L.incline(95, 0.4, 0.3), null);
  const f = L.inclineForces(30, 0.4, 0.3, 2);
  near(f.steadyUp, 2 * 9.8 * (0.5 + 0.3 * Math.cos(Math.PI / 6)), 1e-9);
  near(L.brakingDistance(20, 0.5), 40.82, 0.01);
  assert.equal(L.brakingDistance(20, 0), null);
});

test('centripetal force and banking (worked examples)', () => {
  assert.equal(L.centripetal(1000, 20, 80), 5000);
  assert.equal(L.centripetal(1000, 20, 0), null);
  near(L.flatCurveMu(20, 80), 0.51, 0.001);
  near(L.minTopSpeed(0.9), 2.97, 0.001);
  near(L.bankAngleDeg(20, 100), 22.2, 0.01);
  assert.equal(L.bankAngleDeg(20, 0), null);
  const b = L.banked(50, 15, 15, 0.3);
  near(b.ideal, 11.46, 0.01); near(b.vMax, 17.40, 0.01); assert.equal(b.vMin, 0); assert.equal(b.safe, true); near(b.need, 0.17, 0.001);
  // at the ideal speed no friction is needed
  const id = L.banked(50, b.ideal, 15, 0); assert.equal(id.fDir, 0); assert.equal(id.safe, true);
  // flat road, μ = 0: any motion is unsafe
  const ice = L.banked(50, 5, 0, 0); assert.equal(ice.safe, false); assert.equal(ice.vMax, 0);
  assert.equal(L.banked(50, 0, 0, 0).safe, true);
  // μ ≥ cotθ: no top speed
  assert.equal(L.banked(50, 10, 60, 0.6).vMax, Infinity);
  assert.equal(L.banked(50, 10, 90, 0.3), null);
  assert.equal(L.banked(0, 10, 10, 0.3), null);
  // too slow on a steep frictionless bank: slides in
  const slow = L.banked(50, 2, 40, 0.1); assert.equal(slow.fDir, -1); assert.equal(slow.safe, false); assert.ok(slow.vMin > 2);
});

test('torque, moment of inertia, angular momentum (worked examples)', () => {
  assert.equal(L.torque(0.25, 40), 10);
  near(L.torque(0.25, 40, 30), 5, 1e-9);
  assert.equal(L.torque(0.25, 40, 0), 0);
  assert.equal(L.torque(0.25, 40, 180), 0);
  assert.equal(L.inertia('disc', 2, 0.5), 0.25);
  assert.equal(L.angularAccel(1, 0.25), 4);
  assert.equal(L.angularAccel(1, 0), null);
  near(L.inertia('rodEnd', 0.5, 1.2), 0.24, 1e-12);
  near(L.inertia('rodCentre', 0.5, 1.2), 0.06, 1e-12);
  near(L.parallelAxis(0.06, 0.5, 0.6), 0.24, 1e-12);
  assert.equal(L.inertia('ring', 2, 0.5), 0.5);
  near(L.inertia('solidSphere', 5, 1), 2, 1e-12);
  near(L.inertia('hollowSphere', 3, 1), 2, 1e-12);
  assert.equal(L.inertia('ring', 0, 1), null);
  assert.equal(L.inertia('cone', 1, 1), null);
  near(L.gyration(L.inertia('disc', 3, 0.4), 3), 0.283, 0.001);
  assert.equal(L.gyration(1, 0), null);
  assert.equal(L.pointInertia([[1, 2], [2, 1]]), 6);
  assert.equal(L.perpendicularAxis(0.25, 0.25), 0.5);  // ring about a diameter is half of I_z
  assert.equal(L.angularMomentum(2, 3), 6);
  assert.equal(L.newOmega(4, 3, 1.5), 8);              // skater
  assert.equal(L.newOmega(4, 3, 0), null);
  assert.equal(L.rotKE(4, 3), 18); assert.equal(L.rotKE(1.5, 8), 48);
  near(L.rpmToOmega(600), 62.83, 0.01);
  near(L.rotKE(2, L.rpmToOmega(600)), 3947.8, 0.1);    // flywheel
  assert.equal(L.kmhToMs(72), 20);
});

test('rolling down an incline (worked examples)', () => {
  assert.deepEqual(L.rollingKE(2, 3, 0.5), { trans: 9, rot: 4.5, total: 13.5 });
  near(L.roll(L.K2.solidSphere, 30, 2).v, 5.29, 0.01);
  near(L.roll(L.K2.ring, 30, 2).v, 4.43, 0.01);
  near(L.roll(L.K2.block, 30, 2).v, 6.26, 0.01);
  const flat = L.roll(0.5, 0, 2);
  assert.equal(flat.a, 0); assert.equal(flat.v, 0); assert.equal(flat.t, null); assert.equal(flat.L, null);
  const wall = L.roll(0.5, 90, 2);
  near(wall.L, 2, 1e-12); assert.equal(wall.muMin, Infinity);
  assert.equal(L.roll(0, 90, 2).muMin, 0);
  const h0 = L.roll(0.5, 30, 0); assert.equal(h0.v, 0); assert.equal(h0.t, 0);
  assert.equal(L.roll(-1, 30, 2), null);
  assert.equal(L.roll(0.5, 100, 2), null);
  // order of arrival: block, solid sphere, disc, hollow sphere, ring
  const order = Object.entries(L.K2).sort((a, b) => a[1] - b[1]).map(([k]) => k);
  const ts = order.map(k => L.roll(L.K2[k], 25, 1.5).t);
  for (let i = 1; i < ts.length; i++) assert.ok(ts[i] > ts[i - 1]);
});

test('creative questions: printed answers', () => {
  // CQ1 trolleys 3 kg at 4 m/s, 1 kg at rest
  const s = L.collide(3, 1, 4, 0, 0); assert.equal(s.v1, 3); assert.equal(s.loss, 6);
  const h = L.collide(3, 1, 4, 0, 0.5); assert.equal(h.v1, 2.5); assert.equal(h.v2, 4.5); assert.equal(h.loss, 4.5);
  const e1 = L.collide(3, 1, 4, 0, 1); assert.equal(e1.v1, 2); assert.equal(e1.v2, 6);
  // CQ2 banked road r = 60, θ = 12°, μ = 0.25
  const b = L.banked(60, 20, 12, 0.25);
  near(b.ideal, 11.18, 0.01); near(b.vMax, 16.95, 0.01); assert.equal(b.safe, false); near(b.need, 0.409, 0.001);
  // CQ3 race on a 30° incline, h = 1.5 m
  const sp = L.roll(L.K2.solidSphere, 30, 1.5), rg = L.roll(L.K2.ring, 30, 1.5);
  near(sp.v, 4.58, 0.01); near(sp.t, 1.309, 0.001); near(rg.t, 1.565, 0.001); near(rg.t - sp.t, 0.256, 0.001);
  // CQ4 flywheel 10 kg, 0.3 m, 300 rpm, identical disc dropped on it
  const I = L.inertia('disc', 10, 0.3), w = L.rpmToOmega(300);
  near(I, 0.45, 1e-12); near(L.rotKE(I, w), 222.07, 0.01);
  const w2 = L.newOmega(I, w, 2 * I); near(w2, 15.71, 0.01); near(L.rotKE(2 * I, w2), 111.03, 0.01);
});

test('lab sweeps: collision lab (m 0.5…10, u −10…10, e 0…1)', () => {
  for (const m1 of [0.5, 1, 4, 10]) for (const m2 of [0.5, 3, 10]) for (const u1 of steps(-10, 10, 2.5)) for (const u2 of steps(-10, 10, 2.5)) for (const e of steps(0, 1, 0.25)) {
    const c = L.collide(m1, m2, u1, u2, e);
    finite(c, `collide ${m1},${m2},${u1},${u2},${e}`);
    near(c.pAfter, c.pBefore, 1e-9);
    assert.ok(c.KEa <= c.KEb + 1e-9);
    for (const t of [0, 0.5, 2, 6]) finite(L.collisionAt(m1, m2, u1, u2, e, 3, t), 'collisionAt');
  }
  // m = 0 is rejected rather than producing NaN
  assert.equal(L.collide(0, 2, 5, 0, 1), null);
  assert.equal(L.collide(2, 0, 5, 0, 1), null);
});

test('lab sweeps: impulse lab (Fmax 0…1000, dt 0.01…0.2, m 0.1…1)', () => {
  for (const sh of ['rect', 'tri', 'sine']) for (const F of steps(0, 1000, 250)) for (const dt of steps(0.01, 0.2, 0.01)) {
    const J = L.pulseImpulse(sh, F, dt);
    assert.ok(Number.isFinite(J) && J >= 0);
    for (const m of [0.1, 0.5, 1]) assert.ok(Number.isFinite(J / m));
    for (let i = 0; i <= 20; i++) assert.ok(Number.isFinite(L.pulseForce(sh, F, dt, dt * i / 20)));
  }
});

test('lab sweeps: banked curve (r 10…200, v 0…40, θ 0…89, μ 0…1)', () => {
  for (const r of steps(10, 200, 38)) for (const v of steps(0, 40, 5)) for (const th of steps(0, 89, 1)) for (const mu of steps(0, 1, 0.25)) {
    const b = L.banked(r, v, th, mu);
    for (const k of ['ideal', 'vMin', 'need', 'ac', 'N', 'f']) assert.ok(Number.isFinite(b[k]), `banked ${r},${v},${th},${mu}: ${k}=${b[k]}`);
    assert.ok(b.vMax === Infinity || Number.isFinite(b.vMax));
    assert.ok(b.N > 0);
  }
  assert.equal(L.banked(100, 20, 90, 0.5), null);  // 90° is a wall, the lab shows a message
});

test('lab sweeps: rolling lab (θ 0…90, h 0…5, every shape)', () => {
  for (const k of Object.values(L.K2)) for (const th of steps(0, 90, 1)) for (const h of steps(0, 5, 0.5)) {
    const r = L.roll(k, th, h);
    for (const key of ['a', 'v', 'rotFrac']) assert.ok(Number.isFinite(r[key]), `roll ${k},${th},${h}: ${key}`);
    if (r.t !== null) assert.ok(Number.isFinite(r.t));
    if (r.L !== null) assert.ok(Number.isFinite(r.L));
    assert.ok(r.muMin >= 0);
  }
});
