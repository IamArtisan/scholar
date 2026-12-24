// Unit tests for public/assets/js/lib/ssc-motion.js: every formula, the printed worked-example, creative-question
// and MCQ answers, and sweeps over each lab's slider ranges for NaN / Infinity.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadBrowserScript } from './load.mjs';

const S = loadBrowserScript('public/assets/js/lib/ssc-motion.js').SscMotion;
const near = (got, want, tol = 1e-9, msg = '') => assert.ok(Math.abs(got - want) <= tol, `${msg} expected ${want}, got ${got}`);
const finite = (obj, where) => { for (const [k, v] of Object.entries(obj)) if (typeof v === 'number') assert.ok(Number.isFinite(v), `${where}: ${k} = ${v}`); };
const plain = x => JSON.parse(JSON.stringify(x)); // arrays from the script's own realm, comparable with deepEqual
const solved = (known, want, tol = 1e-9) => {
  const r = S.solve(known); assert.ok(r.ok, `${JSON.stringify(known)}: ${r.why}`);
  for (const k in want) near(r[k], want[k], tol, k);
  return r;
};
const fails = (known, why) => { const r = S.solve(known); assert.equal(r.ok, false, JSON.stringify(known)); assert.equal(r.why, why, JSON.stringify(known)); };

test('roll: speeding up, steady, braking and staying stopped', () => {
  near(S.roll(2, 3, 6).v, 20); near(S.roll(2, 3, 6).s, 66);
  near(S.roll(10, 0, 6).s, 60); assert.equal(S.roll(10, 0, 6).tStop, null);
  const b = S.roll(20, -4, 6); near(b.tStop, 5); near(b.s, 50); near(b.v, 0); assert.ok(b.stopped);
  assert.ok(!S.roll(20, -4, 4.9).stopped);
  assert.deepEqual(plain(S.roll(0, -2, 3)), { v: 0, s: 0, tStop: 0, stopped: true });
  for (const bad of [[-1, 0, 1], [1, 0, -1], [NaN, 0, 1], [1, Infinity, 1]]) assert.equal(S.roll(...bad), null);
});

test('drop gaps: equal at steady speed, growing by a each second when speeding up', () => {
  assert.deepEqual(plain(S.gaps(10, 0, 3)), [10, 10, 10]);
  assert.deepEqual(plain(S.gaps(2, 3, 6)), [3.5, 6.5, 9.5, 12.5, 15.5, 18.5]);
  assert.deepEqual(plain(S.gaps(20, -4, 6)), [18, 14, 10, 6, 2, 0]);
  assert.deepEqual(plain(S.gaps(5, 1, 0.99)), []);
  assert.equal(S.gaps(5, 1, 2.9).length, 2);
});

test('drop lab sweep (u 0 to 20, a −4 to 4, t 0 to 6)', () => {
  for (let u = 0; u <= 20; u++) for (let a = -4; a <= 4; a += 0.5) {
    let prev = 0;
    for (let t = 0; t <= 6.0001; t += 0.25) {
      const r = S.roll(u, a, t); finite(r, `u=${u} a=${a} t=${t}`);
      assert.ok(r.v >= 0 && r.s >= prev - 1e-9, 'never moves back'); prev = r.s;
    }
    near(S.gaps(u, a, 6).reduce((x, y) => x + y, 0), S.roll(u, a, 6).s, 1e-9);
    assert.ok(S.roll(u, a, 6).s <= 200, 'fits the longest road');
  }
});

test('walking: distance, displacement and direction', () => {
  const w = S.walk(['E', 'E', 'E', 'E', 'N', 'N', 'N'], 10);
  assert.equal(w.distance, 70); near(w.displacement, 50); near(w.angle, 36.87, 0.01);
  const loop = S.walk([...'EEEENNNWWWWSSS'], 10);
  assert.equal(loop.distance, 140); assert.equal(loop.displacement, 0); assert.equal(loop.angle, null);
  assert.deepEqual([S.walk(['W'], 10).x, S.walk(['S'], 10).y, S.walk(['S'], 10).angle], [-10, -10, 90]);
  assert.deepEqual(plain(S.walk([], 10).pts), [[0, 0]]);
  // displacement never exceeds distance, for every walk of six steps
  for (let i = 0; i < 4096; i++) {
    const r = S.walk([...i.toString(4).padStart(6, '0')].map(d => 'ENWS'[d]), 10);
    assert.ok(r.displacement <= r.distance + 1e-9);
  }
});

test('bus trip: areas, average and both graphs agree', () => {
  const r = S.trip(20, 10, 20, 5);
  assert.deepEqual([r.a1, r.a3, r.s1, r.s2, r.s3, r.S, r.T], [2, -4, 100, 400, 50, 550, 35]);
  near(r.avg, 15.714, 0.001);
  near(S.tripAt(20, 10, 20, 5, 5).s, 25); near(S.tripAt(20, 10, 20, 5, 20).s, 300);
  near(S.tripAt(20, 10, 20, 5, 35).s, 550); near(S.tripAt(20, 10, 20, 5, 35).v, 0);
  near(S.tripAt(20, 10, 20, 5, 99).s, 550); near(S.tripAt(20, 10, 20, 5, -1).s, 0);
  for (const bad of [[0, 1, 1, 1], [5, 0, 1, 1], [5, 1, -1, 1], [5, 1, 1, 0], [NaN, 1, 1, 1]]) assert.equal(S.trip(...bad), null);
});

test('bus lab sweep: finite, continuous, s is the area under v', () => {
  for (const V of [2, 15, 30]) for (const t1 of [2, 9, 20]) for (const t2 of [0, 17, 40]) for (const t3 of [2, 11, 20]) {
    const r = S.trip(V, t1, t2, t3); finite(r, 'trip');
    let area = 0, last = S.tripAt(V, t1, t2, t3, 0); const n = 2000, h = r.T / n;
    for (let i = 1; i <= n; i++) {
      const q = S.tripAt(V, t1, t2, t3, i * h); finite(q, 'tripAt');
      assert.ok(q.v >= 0 && q.v <= V + 1e-9 && q.s >= last.s - 1e-9);
      area += (q.v + last.v) / 2 * h; last = q;
    }
    near(area, r.S, r.S * 1e-3); near(last.s, r.S, 1e-6);
  }
});

test('solver: every choice of three knowns recovers the other two', () => {
  const ORDER = ['u', 'v', 'a', 's', 't'];
  const plans = Object.keys(S.PLANS); assert.equal(plans.length, 10);
  for (const u of [0, 3, 12.5]) for (const a of [-2, -0.5, 0, 1.5, 9.8]) for (const t of [0.4, 2, 6]) {
    const v = u + a * t, s = u * t + a * t * t / 2;
    if (v < 0 || s <= 0) continue;
    const all = { u, v, a, s, t };
    for (const id of plans) {
      const known = Object.fromEntries(ORDER.filter(k => id.includes(k)).map(k => [k, all[k]]));
      if (id === 'uva' && a === 0) { fails(known, 'aZero'); continue; }
      const r = solved(known, all, 1e-6); finite(r, id);
      assert.equal(r.steps.length, 2);
    }
  }
});

test('solver: the shown formula gives the shown value', () => {
  const val = { u: 4, v: 10, a: 2, s: 21, t: 3 };
  for (const [id, plan] of Object.entries(S.PLANS)) for (const [k, rhs, f] of plan) {
    const js = rhs.replace(/√\(/g, 'Math.sqrt(').replace(/([uvt])²/g, '($1*$1)').replace(/½/g, '0.5').replace(/×/g, '*').replace(/÷/g, '/').replace(/−/g, '-');
    near(new Function('u', 'v', 'a', 's', 't', 'return ' + js)(val.u, val.v, val.a, val.s, val.t), val[k], 1e-9, `${id} ${k}`);
    near(f(val), val[k], 1e-9, `${id} ${k}`);
  }
});

test('solver: impossible or incomplete input says why', () => {
  fails({}, 'count'); fails({ u: 1, a: 1 }, 'count'); fails({ u: 1, v: 2, a: 1, t: 1 }, 'count');
  fails({ u: -1, a: 1, t: 1 }, 'range'); fails({ u: 1, a: 1, t: 0 }, 'range'); fails({ u: 1, v: 2, s: 0 }, 'range');
  fails({ u: NaN, a: 1, t: 1 }, 'range'); fails({ u: 1e7, a: 1, t: 1 }, 'range');
  fails({ u: 5, v: 5, a: 0 }, 'aZero');
  fails({ u: 5, a: -2, t: 10 }, 'stops'); fails({ u: 20, s: 10, t: 5 }, 'stops');
  fails({ v: 5, a: 2, t: 10 }, 'before'); fails({ a: 5, s: 1, t: 10 }, 'before');
  fails({ u: 10, a: -4, s: 100 }, 'never'); fails({ v: 2, a: 4, s: 100 }, 'never');
  fails({ u: 10, v: 20, a: -1 }, 'past');
  fails({ u: 0, v: 0, a: 1 }, 'still'); fails({ u: 0, v: 0, s: 5 }, 'still'); fails({ u: 5, v: 5, a: 2 }, 'still');
  fails({ u: 0, a: 0, t: 5 }, 'still'); fails({ u: 0, a: 0, s: 5 }, 'still');
});

test('solver: no input makes it return a non-finite answer', () => {
  const vals = [-3, 0, 0.5, 7, 1e6];
  for (const id of Object.keys(S.PLANS)) for (const x of vals) for (const y of vals) for (const z of vals) {
    const r = S.solve({ [id[0]]: x, [id[1]]: y, [id[2]]: z });
    if (r.ok) { finite(r, id); assert.ok(r.u >= 0 && r.v >= 0 && r.s > 0 && r.t > 0); near(r.v, r.u + r.a * r.t, 1e-6 * Math.max(1, r.v, r.u)); }
    else assert.ok(['range', 'aZero', 'stops', 'before', 'never', 'past', 'still'].includes(r.why));
  }
});

test('falling ball', () => {
  near(S.fallTime(44.1), 3); near(S.fallAt(44.1, 3).v, 29.4); near(S.fallAt(44.1, 1).fallen, 4.9);
  assert.ok(S.fallAt(44.1, 5).landed); near(S.fallAt(44.1, 5).fallen, 44.1);
  assert.equal(S.fallAt(20, 0).fallen, 0); assert.equal(S.fallAt(20, 0).v, 0);
  // gaps in equal times go 1 : 3 : 5 : 7
  const d = [0, 1, 2, 3, 4].map(n => S.fallAt(1000, n / 2).fallen);
  for (let n = 1; n <= 4; n++) near((d[n] - d[n - 1]) / d[1], 2 * n - 1);
});

test('falling lab sweep (5 to 50 m, Earth, air, Moon)', () => {
  for (let h = 5; h <= 50; h++) {
    assert.ok(S.fallTime(h, 1.62) <= 8, 'the Moon drop ends inside the time slider');
    let prev = 0;
    for (let t = 0; t <= 8; t += 0.1) {
      const b = S.fallAt(h, t), m = S.fallAt(h, t, 1.62), f = S.featherAt(h, t, 1.5);
      finite(b, 'ball'); finite(m, 'moon'); finite(f, 'feather');
      assert.ok(f.fallen <= b.fallen + 1e-9 && f.v <= 1.5 + 1e-9 && f.fallen >= prev - 1e-9 && f.fallen <= h); prev = f.fallen;
    }
    const T = S.featherAt(h, 0, 1.5).T; near(S.featherAt(h, T, 1.5).fallen, h, 1e-6);
  }
  near(S.featherAt(20, 0.01, 1.5).fallen, 0.5 * 9.8 * 1e-4, 1e-6); // starts like free fall
  assert.ok(Number.isFinite(S.featherAt(5000, 1, 0.5).T)); // exp overflows here
});

test('worked examples', () => {
  near(1500 / 600, 2.5); near(2.5 * 3.6, 9);
  near(Math.PI * 50, 157.08, 0.005); near(Math.PI * 50 / 40, 3.93, 0.005); near(100 / 40, 2.5);
  near(240 / (120 / 40 + 120 / 60), 48);
  solved({ u: 18 / 3.6, v: 54 / 3.6, t: 5 }, { a: 2 });
  solved({ u: 72 / 3.6, v: 0, t: 25 }, { a: -0.8 });
  solved({ u: 0, a: 2, t: 10 }, { v: 20, s: 100 });
  solved({ u: 5, s: 100, t: 10 }, { v: 15, a: 1 });
  near(20 * 0.5 + solved({ u: 20, v: 0, a: -4 }, { s: 50, t: 5 }).s, 60);
  solved({ u: 300, v: 0, s: 0.3 }, { a: -1.5e5, t: 0.002 }, 1e-6);
  near(19.6 ** 2, 384.16, 1e-9); solved({ u: 19.6, v: 0, a: -9.8 }, { s: 19.6, t: 2 });
  near(S.fallTime(0.2), 0.2, 0.005);
});

test('CQ 1: bus and the speed limit', () => {
  near(solved({ u: 0, a: 2, t: 10 }, { v: 20 }).s + 20 * 30 + solved({ u: 20, v: 0, a: -4 }, { t: 5 }).s, 750);
  near(20 * 3.6, 72);
  const V = 60 / 3.6, up = solved({ u: 0, v: V, a: 2 }, { t: 8.33, s: 69.44 }, 0.006), dn = solved({ u: V, v: 0, a: -4 }, { t: 4.17, s: 34.72 }, 0.006);
  const rest = 750 - up.s - dn.s; near(rest, 645.83, 0.006); near(rest / V, 38.75, 1e-9);
  near(up.t + rest / V + dn.t, 51.25, 1e-9);
});

test('CQ 2: braking for a child', () => {
  solved({ u: 20, v: 0, a: -5 }, { s: 40 });
  solved({ u: 25, v: 0, a: -5 }, { s: 62.5 });
  const v = solved({ u: 25, a: -5, s: 55 - 12.5 }, {}).v; near(v, 14.14, 0.005); near(v * 3.6, 51, 0.1);
  near(1.25 ** 2, 1.56, 0.005);
});

test('CQ 3: two stones', () => {
  near(2 * 9.8 * 78.4, 1536.64, 1e-9); near(S.fallTime(78.4), 4); near(S.fallAt(78.4, 4).v, 39.2);
  near(10 * 3 + 0.5 * 9.8 * 9, 74.1);
  solved({ a: 9.8, s: 78.4, t: 3 }, { u: 11.43 }, 0.005);
});

test('CQ 4: catching the bus', () => {
  solved({ u: 0, a: 2, t: 10 }, { s: 100 }); solved({ u: 0, a: 2, t: 8 }, { s: 64 });
  solved({ u: 0, s: 80, t: 8 }, { a: 2.5 });
});

test('MCQ numbers', () => {
  near(2 * Math.PI * 7, 44, 0.02); near(Math.hypot(6, 8), 10); near(36 / 3.6, 10); near(36 * 3.6, 129.6, 1e-9);
  solved({ u: 0, a: 3, t: 4 }, { s: 24, v: 12 }); solved({ u: 10, v: 25, t: 5 }, { a: 3 });
  near(S.solve({ u: 20, v: 0, a: -4 }).s / S.solve({ u: 10, v: 0, a: -4 }).s, 4);
  near(S.fallAt(1000, 3).fallen / S.fallAt(1000, 1).fallen, 9); near(S.fallAt(1000, 2).v, 19.6);
});
