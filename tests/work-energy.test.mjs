// Unit tests for public/assets/js/lib/work-energy.js: every formula, the printed worked-example answers,
// and sweeps over each lab's slider ranges for NaN / Infinity.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadBrowserScript } from './load.mjs';

const L = loadBrowserScript('public/assets/js/lib/work-energy.js').WorkEnergy;
const near = (got, want, tol = 0.01, msg = '') => assert.ok(Math.abs(got - want) <= tol, `${msg} expected ${want}, got ${got}`);
const finite = (obj, where) => { for (const [k, v] of Object.entries(obj)) if (typeof v === 'number') assert.ok(Number.isFinite(v), `${where}: ${k} = ${v}`); };

test('library loads', () => { assert.equal(typeof L, 'object'); assert.equal(L.G, 9.8); assert.equal(L.HP, 746); });

test('work by a constant force: W = Fs cosθ, sign and zero cases', () => {
  near(L.work(50, 10, 60), 250, 1e-9);
  assert.equal(L.work(20, 5, 180), -100);
  assert.equal(L.work(30, 4), 120);
  assert.equal(L.work(30, 4, 90), 0);          // perpendicular force does no work
  assert.equal(L.work(30, 0, 30), 0);          // zero displacement, zero work
  assert.equal(L.workKind(10, 2, 30), 'positive');
  assert.equal(L.workKind(10, 2, 120), 'negative');
  assert.equal(L.workKind(10, 2, 90), 'zero');
  assert.equal(L.workKind(10, 0, 0), 'zero');
  const c = L.forceComponents(10, 30); near(c.along, 8.66); near(c.across, 5);
  assert.equal(L.forceComponents(10, 90).along, 0);
  assert.equal(L.workDot([3, 4], [2, -1]), 2);
  assert.equal(L.workDot([1, 2, 3], [4, 5, 6]), 32);
  assert.equal(L.workDot([2, 0], [0, 7]), 0);
});

test('variable force: area under the F–x line', () => {
  const r = L.linearForceWork(4, 2, 0, 3);
  assert.equal(r.W, 21); assert.equal(r.pos, 21); assert.equal(r.neg, 0); assert.equal(r.xZero, null);
  assert.equal(r.F1, 4); assert.equal(r.F2, 10); assert.equal(r.dx, 3);
  // sign change inside: F = −6 + 2x from 0 to 6 crosses at 3, areas −9 and +9
  const s = L.linearForceWork(-6, 2, 0, 6);
  assert.equal(s.xZero, 3); assert.equal(s.pos, 9); assert.equal(s.neg, -9); assert.equal(s.W, 0);
  // moving backwards flips the sign of the work
  assert.equal(L.linearForceWork(4, 2, 3, 0).W, -21);
  assert.equal(L.linearForceWork(4, 2, 3, 0).neg, -21);
  // zero displacement
  assert.equal(L.linearForceWork(5, 3, 2, 2).W, 0);
  // agrees with the trapezoid area and the polynomial integral
  near(L.linearForceWork(1, -0.5, 1, 7).W, L.areaUnder([[1, 0.5], [7, -2.5]]), 1e-9);
  near(L.polyWork([1, -0.5], 1, 7), L.linearForceWork(1, -0.5, 1, 7).W, 1e-9);
  assert.equal(L.polyWork([2, 0, 3], 0, 2), 12);                     // worked example F = 2 + 3x²
  assert.equal(L.areaUnder([[0, 0], [2, 10], [5, 10], [6, 0]]), 45);  // trapezium graph example
});

test('springs: Hooke, k, ½kx² and work between two stretches', () => {
  assert.equal(L.springForce(200, 0.1), -20);
  assert.equal(L.springForce(200, -0.1), 20);
  assert.equal(L.springK(20, 0.04), 500);
  assert.equal(L.springK(20, 0), null);
  near(L.springWork(500, 0.04, 0.1), 2.1, 1e-9);
  assert.equal(L.springWork(500, 0.1, 0.1), 0);
  near(L.springWork(500, 0.1, 0), -2.5, 1e-9);
  assert.equal(L.springPE(800, 0.1), 4);
  assert.equal(L.springPE(800, -0.1), 4);
});

test('kinetic and potential energy', () => {
  assert.equal(L.ke(1000, 20), 200000);
  assert.equal(L.ke(2, -3), 9);
  assert.equal(L.pe(2, 5), 98);
  assert.equal(L.pe(2, -5), -98);
  assert.equal(L.pe(2, 0), 0);
  assert.equal(L.keFromMomentum(20, 4), 50);
  assert.equal(L.keFromMomentum(20, 0), null);
  assert.equal(L.momentumFromKE(4, 50), 20);
  assert.equal(L.momentumFromKE(4, -1), null);
  near(L.speedFromKE(0.2, 4), 6.32);
  assert.equal(L.speedFromKE(0, 4), null);
  assert.equal(L.speedFromKE(2, -5), null);
  assert.equal(L.speedFromKE(2, 0), 0);
  assert.equal(L.keFactor(2), 4);
  assert.equal(L.keFactor(0.5), 0.25);
});

test('work–energy theorem and friction', () => {
  assert.equal(L.finalSpeed(2, 10, -64), 6);
  assert.equal(L.finalSpeed(2, 10, -100), 0);
  assert.equal(L.finalSpeed(2, 10, -200), null);
  assert.equal(L.finalSpeed(0, 10, 5), null);
  assert.equal(L.netWork(2, 10, 6), -64);
  assert.equal(L.avgForce(0.02, 400, 0, 0.1), -16000);
  assert.equal(L.avgForce(1, 1, 2, 0), null);
  near(L.stoppingDistance(20, 0.5), 40.82);
  assert.equal(L.stoppingDistance(20, 0), null);
  near(L.fallSpeed(20), 19.80);
  assert.equal(L.fallSpeed(-3), 0);
  near(L.slideSpeed(5, 12, 0.2), 7.14);
  near(L.slideSpeed(5, 0, 0), L.fallSpeed(5), 1e-12);
  assert.equal(L.slideSpeed(5, 10, 0.6), 0);                // too rough: it never starts
  near(L.pendulumSpeed(1, 60), 3.13);
  assert.equal(L.pendulumSpeed(1, 60, 60), 0);
  assert.equal(L.pendulumSpeed(1, 30, 60), null);
});

test('power, horsepower, units and efficiency', () => {
  near(L.power(50 * 9.8 * 10, 20), 245, 1e-9);
  assert.equal(L.power(100, 0), null);
  near(L.wToHp(245), 0.33);
  assert.equal(L.hpToW(5), 3730);
  assert.equal(L.powerFv(2000, 25), 50000);
  assert.equal(L.powerFv(2000, 25, 90), 0);
  assert.equal(L.kWh(1500, 60), 90);
  assert.equal(L.kWhToJ(1), 3.6e6);
  const e = L.efficiency(75, 100); near(e.percent, 75, 1e-9); assert.equal(e.possible, true); assert.equal(e.waste, 25);
  const over = L.efficiency(120, 100); assert.equal(over.percent, 100); assert.equal(over.eta, 1); assert.equal(over.possible, false);
  assert.equal(L.efficiency(100, 100).possible, true);
  assert.equal(L.efficiency(50, 0).percent, 0);
  assert.equal(L.efficiency(0, 0).percent, 0);
  assert.equal(L.efficiency(-5, 10).percent, 0);
});

test('lift, lift time and pump', () => {
  const r = L.lift(200, 15, 20, 2000);
  near(r.Wout, 29400, 1e-6); near(r.Pout, 1470, 1e-6); near(r.percent, 73.5, 1e-6); near(r.tMin, 14.7, 1e-9); assert.equal(r.possible, true);
  const z = L.lift(200, 15, 0, 2000); assert.equal(z.Pout, null); assert.equal(z.possible, false); assert.equal(z.percent, 0);
  const fast = L.lift(200, 15, 10, 2000); assert.equal(fast.percent, 100); assert.equal(fast.possible, false);
  assert.equal(L.lift(200, 15, 20, 0).tMin, null);
  near(L.liftTime(300, 20, 3730), 15.76);
  near(L.liftTime(200, 15, 2000, 0.5), 29.4, 1e-9);
  assert.equal(L.liftTime(200, 15, 0), null);
  near(L.pumpPower(0.5, 10, 120), 408.33);
  near(L.pumpPower(0.5, 10, 120) / 0.6, 680.56);
  assert.equal(L.pumpPower(0.5, 10, 0), null);
});

test('worked examples: printed answers', () => {
  near(L.work(50, 10, 60), 250);                              // 250 J
  assert.equal(L.work(20, 5, 180), -100);                     // −100 J
  assert.equal(L.workDot([3, 4], [2, -1]), 2);                // 2 J
  assert.equal(L.linearForceWork(4, 2, 0, 3).W, 21);          // 21 J
  assert.equal(L.polyWork([2, 0, 3], 0, 2), 12);              // 12 J
  assert.equal(L.springK(20, 0.04), 500); near(L.springWork(500, 0.04, 0.1), 2.1);
  assert.equal(L.ke(1000, 72 / 3.6) / 1000, 200);             // 200 kJ
  assert.equal(L.keFromMomentum(20, 4), 50);                  // 50 J
  assert.equal(L.pe(2, 5), 98);                               // 98 J
  assert.equal(L.finalSpeed(2, 10, -64), 6);                  // 6 m/s
  assert.equal(L.avgForce(0.02, 400, 0, 0.1), -16000);        // 16000 N
  near(L.stoppingDistance(20, 0.5), 40.82);                   // 40.82 m
  near(L.fallSpeed(20), 19.80); near(L.pendulumSpeed(1, 60), 3.13); near(L.slideSpeed(5, 12, 0.2), 7.14);
  near(L.power(50 * 9.8 * 10, 20), 245); near(L.wToHp(245), 0.33);
  assert.equal(L.powerFv(2000, 25) / 1000, 50);               // 50 kW
  assert.equal(L.kWh(1500, 2 * 30), 90);                      // 90 units
  near(L.lift(200, 15, 20, 2000).percent, 73.5);
  near(L.pumpPower(0.5, 10, 120), 408.33); near(L.pumpPower(0.5, 10, 120) / 0.6, 680.56);
});

test('creative questions: printed answers', () => {
  // CQ1: 0.5 kg dropped from 40 m
  near(L.pe(0.5, 40 - 15), 122.5);
  near(L.pe(0.5, 30), 3 * L.pe(0.5, 10), 1e-9);               // at 10 m, KE = 3 × PE
  near(L.fallSpeed(40), 28);
  // CQ2: spring k = 800, x = 0.1 m, 0.2 kg block, μ = 0.25
  assert.equal(L.springPE(800, 0.1), 4);
  near(L.speedFromKE(0.2, 4), 6.32);
  near(L.stoppingDistance(L.speedFromKE(0.2, 4), 0.25), 8.16);
  // CQ3: 5 hp motor, 300 kg through 20 m in 25 s
  const m = L.lift(300, 20, 25, L.hpToW(5));
  assert.equal(m.Wout, 58800); assert.equal(m.Pout, 2352); near(m.percent, 63.06); near(m.tMin, 15.76);
  // CQ4: 400 kg coaster car, 30 m start, 20 m hill, 50 kJ lost to friction
  near(L.fallSpeed(30), 24.25);
  near(L.pe(400, 30) - L.pe(400, 20) - 50000, -10800, 1e-6);
  near(L.pe(400, 30) - L.pe(400, 20), 39200, 1e-6);
});

test('coaster track: shape, slope and energy bookkeeping', () => {
  assert.equal(L.trackHeight(0, 30, 20), 30);
  near(L.trackHeight(25, 30, 20), 0, 1e-9);
  near(L.trackHeight(50, 30, 20), 20, 1e-9);
  near(L.trackHeight(72, 30, 20), 2, 1e-9);
  near(L.trackHeight(100, 30, 20), 48, 1e-9);
  assert.equal(L.trackHeight(-5, 30, 20), 30);
  near(L.trackHeight(150, 30, 20), 48, 1e-9);
  // slope agrees with a numeric derivative
  for (const x of [5, 30, 60, 80, 95]) near(L.trackSlope(x, 30, 20), (L.trackHeight(x + 1e-5, 30, 20) - L.trackHeight(x - 1e-5, 30, 20)) / 2e-5, 1e-4);
  const p = { H: 30, H2: 20, v0: 0, mu: 0, m: 400 };
  const e = L.coasterEnergy(L.coasterInit(p), p);
  near(e.E0, 117600, 1e-6); near(e.PE, 117600, 1e-6); assert.equal(e.KE, 0); assert.equal(e.heat, 0);
});

test('coaster: frictionless energy is conserved, friction brings it to rest', () => {
  const p = { H: 30, H2: 20, v0: 0, mu: 0, m: 500 };
  let s = L.coasterInit(p);
  for (let i = 0; i < 60 * 30; i++) {
    s = L.coasterStep(s, p, 1 / 60);
    const e = L.coasterEnergy(s, p);
    near(e.PE + e.KE, e.E0, 1e-6, 'conservation');
    assert.ok(s.x >= 0 && s.x <= L.TRACK_END);
  }
  // reaches the valley at the bottom of the first drop with v = √(2gH)
  let q = L.coasterInit(p), best = 0;
  for (let i = 0; i < 600; i++) { q = L.coasterStep(q, p, 1 / 120); best = Math.max(best, L.coasterEnergy(q, p).v); }
  near(best, L.fallSpeed(30), 0.05);
  for (const mu of [0.05, 0.1, 0.3]) {
    const f = { H: 30, H2: 20, v0: 0, mu, m: 500 };
    const r = L.coasterRun(f, 400);
    assert.equal(r.stopped, true, `μ = ${mu} stops`);
    const en = L.coasterEnergy(r, f);
    near(en.KE, 0, 1e-6); near(en.PE + en.heat, en.E0, 1e-3);
  }
  // a hill taller than the start is never crossed without friction
  const tall = { H: 20, H2: 30, v0: 0, mu: 0, m: 500 };
  let t = L.coasterInit(tall), maxX = 0;
  for (let i = 0; i < 60 * 40; i++) { t = L.coasterStep(t, tall, 1 / 60); maxX = Math.max(maxX, t.x); }
  assert.ok(maxX < 50, `stays before the hill top, maxX = ${maxX}`);
  // a stopped car or dt = 0 does not move
  const st = Object.assign(L.coasterInit(p), { stopped: true });
  assert.deepEqual(L.coasterStep(st, p, 0.1), st);
  assert.deepEqual(L.coasterStep(L.coasterInit(p), p, 0), L.coasterInit(p));
});

test('lab slider ranges never produce NaN or Infinity', () => {
  // hero coaster: H 10–40, H2 0–45, v0 0–10, m 100–1000, μ 0–0.3
  for (const H of [10, 25, 40]) for (const H2 of [0, 20, 45]) for (const v0 of [0, 5, 10]) for (const m of [100, 1000]) for (const mu of [0, 0.15, 0.3]) {
    const p = { H, H2, v0, mu, m };
    let s = L.coasterInit(p);
    for (let i = 0; i < 300; i++) { s = L.coasterStep(s, p, 1 / 30); }
    finite(s, 'coaster state'); finite(L.coasterEnergy(s, p), `coaster ${JSON.stringify(p)}`);
  }
  // work lab: F 0–100, s 0–10, θ 0–180
  for (let F = 0; F <= 100; F += 25) for (let s = 0; s <= 10; s += 2.5) for (let th = 0; th <= 180; th += 15) {
    assert.ok(Number.isFinite(L.work(F, s, th))); finite(L.forceComponents(F, th), 'components');
  }
  // F–x lab: F0 −20–20, b −10–10, x1, x2 0–10
  for (let F0 = -20; F0 <= 20; F0 += 5) for (let b = -10; b <= 10; b += 2.5) for (let x1 = 0; x1 <= 10; x1 += 2.5) for (let x2 = 0; x2 <= 10; x2 += 2.5) {
    const r = L.linearForceWork(F0, b, x1, x2);
    finite(r, 'F–x'); near(r.pos + r.neg, r.W, 1e-9, 'parts add up');
  }
  // efficiency lab: m 0–500, h 0–30, t 0–60, Pin 0–5000
  for (const m of [0, 250, 500]) for (const h of [0, 15, 30]) for (const t of [0, 1, 30, 60]) for (const P of [0, 100, 5000]) {
    const r = L.lift(m, h, t, P);
    for (const [k, v] of Object.entries(r)) if (v !== null && typeof v === 'number') assert.ok(Number.isFinite(v), `lift ${k}`);
    assert.ok(r.percent >= 0 && r.percent <= 100);
  }
});
