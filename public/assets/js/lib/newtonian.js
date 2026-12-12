// Formulas used by the Newtonian Mechanics page's labs and examples, checked by tests/newtonian.test.mjs.
// Pure functions in SI units (kg, m, s, N, J, rad); angles named "Deg" are in degrees.
// Functions return null for impossible input (zero or negative mass, e outside 0…1) so a lab can show a
// message instead of NaN. Works in the browser (window.Newtonian) and in Node.
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.Newtonian = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  const G = 9.8;
  const DEG = Math.PI / 180;
  const clean = x => (Math.abs(x) < 1e-12 ? 0 : x);
  const ok = m => typeof m === 'number' && m > 0 && Number.isFinite(m);
  // sin/cos that are exactly 0 or 1 at 0° and 90°
  const sinD = d => clean(Math.sin(d * DEG));
  const cosD = d => clean(Math.cos(d * DEG));

  /* ---------- Newton's second law, momentum, lift ---------- */
  const momentum = (m, v) => m * v;
  const accel = (F, m) => (ok(m) ? F / m : null);
  // Apparent weight (normal force from the floor) in a lift whose acceleration a is positive upwards.
  // Never negative: if the lift falls faster than g the person leaves the floor.
  const apparentWeight = (m, a, g = G) => (ok(m) ? Math.max(0, m * (g + a)) : null);

  /* ---------- block pushed on a level floor ---------- */
  // Horizontal push F on mass m with static μs and kinetic μk. Stays put while F ≤ μs·mg (static
  // friction just balances F); once it moves, friction is μk·mg. μk above μs is treated as μs.
  function push(F, m, muS, muK, g = G) {
    if (!ok(m) || F < 0 || muS < 0 || muK < 0) return null;
    const N = m * g, mk = Math.min(muK, muS), fsMax = muS * N;
    if (F <= fsMax) return { N, fsMax, friction: F, a: 0, moving: false, muK: mk };
    const f = mk * N;
    return { N, fsMax, friction: f, a: (F - f) / m, moving: true, muK: mk };
  }

  /* ---------- impulse ---------- */
  const impulse = (F, dt) => F * dt;
  // Average force that changes the velocity of m from u to v in time dt.
  const avgForce = (m, u, v, dt) => (dt > 0 && ok(m) ? (m * (v - u)) / dt : null);
  // Force pulse of peak Fmax lasting dt: 'rect', 'tri' (rises then falls) or 'sine' (half sine).
  function pulseForce(shape, Fmax, dt, t) {
    if (!(dt > 0) || t < 0 || t > dt) return 0;
    const q = t / dt;
    if (shape === 'rect') return Fmax;
    if (shape === 'tri') return Fmax * (q <= 0.5 ? 2 * q : 2 - 2 * q);
    return Fmax * Math.sin(Math.PI * q);
  }
  // Area under the pulse = impulse.
  function pulseImpulse(shape, Fmax, dt) {
    if (!(dt > 0)) return 0;
    if (shape === 'rect') return Fmax * dt;
    if (shape === 'tri') return 0.5 * Fmax * dt;
    return (2 / Math.PI) * Fmax * dt;
  }

  /* ---------- conservation of momentum ---------- */
  // Recoil velocity of a gun (mass M) firing a bullet m at v. Opposite sign to v.
  const recoil = (m, v, M) => (ok(M) && m >= 0 ? clean((-m * v) / M) : null);
  // Body at rest splits into m1 and m2; m1 moves at v1. Returns v2 and the kinetic energy released.
  function explode(m1, m2, v1) {
    if (!ok(m1) || !ok(m2)) return null;
    const v2 = clean((-m1 * v1) / m2);
    return { v2, energy: 0.5 * m1 * v1 * v1 + 0.5 * m2 * v2 * v2 };
  }
  // Rocket thrust: exhaust speed u, mass ejected per second rate.
  const thrust = (u, rate) => u * rate;

  /* ---------- collisions on a line (velocities signed, right positive) ---------- */
  // Body 1 behind body 2; coefficient of restitution e in [0, 1]. They only meet when u1 > u2.
  function collide(m1, m2, u1, u2, e) {
    if (!ok(m1) || !ok(m2) || !(e >= 0 && e <= 1)) return null;
    const M = m1 + m2, P = m1 * u1 + m2 * u2, rel = u1 - u2;
    const meet = rel > 1e-12;
    const v1 = meet ? (P - m2 * e * rel) / M : u1;
    const v2 = meet ? (P + m1 * e * rel) / M : u2;
    const KEb = 0.5 * m1 * u1 * u1 + 0.5 * m2 * u2 * u2;
    const KEa = 0.5 * m1 * v1 * v1 + 0.5 * m2 * v2 * v2;
    const loss = Math.max(0, KEb - KEa);
    return { meet, v1: clean(v1), v2: clean(v2), pBefore: clean(P), pAfter: clean(m1 * v1 + m2 * v2),
      KEb, KEa, loss: clean(loss), lossFrac: KEb > 0 ? clean(loss / KEb) : 0, vcm: clean(P / M) };
  }
  // KE lost in a collision: ½·m1m2/(m1+m2)·(1 − e²)(u1 − u2)².
  const keLoss = (m1, m2, u1, u2, e) => (ok(m1) && ok(m2) ? 0.5 * (m1 * m2) / (m1 + m2) * (1 - e * e) * (u1 - u2) * (u1 - u2) : null);
  // Positions for the cart animation: front of cart 1 starts at 0, back of cart 2 at gap (> 0).
  // Before contact both move at u1, u2; from the contact time tc they move at v1, v2. tc = null if they never meet.
  function collisionAt(m1, m2, u1, u2, e, gap, t) {
    const c = collide(m1, m2, u1, u2, e);
    if (!c || !(gap > 0) || t < 0) return null;
    const tc = c.meet ? gap / (u1 - u2) : null;
    if (tc === null || t <= tc) return { x1: clean(u1 * t), x2: clean(gap + u2 * t), tc, after: false, v1: u1, v2: u2 };
    const xc = u1 * tc, dt = t - tc;
    return { x1: clean(xc + c.v1 * dt), x2: clean(xc + c.v2 * dt), tc, after: true, v1: c.v1, v2: c.v2 };
  }
  // Ball dropped from h1 bounces to h2: e = √(h2/h1). Height after n bounces: e^(2n)·h.
  const restitutionFromHeights = (h1, h2) => (h1 > 0 && h2 >= 0 ? Math.sqrt(h2 / h1) : null);
  const bounceHeight = (h, e, n = 1) => h * Math.pow(e, 2 * n);

  /* ---------- friction and the incline ---------- */
  const frictionCoeff = (f, N) => (N > 0 ? f / N : null);
  // Angle of repose (= angle of friction): tanθ = μs.
  const reposeDeg = mu => (mu >= 0 ? Math.atan(mu) / DEG : null);
  // Block on an incline θ (0…90°). Slides when mg sinθ > μs·mg cosθ; then a = g(sinθ − μk cosθ).
  function incline(thetaDeg, muS, muK, m = 1, g = G) {
    if (!ok(m) || muS < 0 || muK < 0 || thetaDeg < 0 || thetaDeg > 90) return null;
    const s = sinD(thetaDeg), c = cosD(thetaDeg), mk = Math.min(muK, muS);
    const N = m * g * c, along = m * g * s, fsMax = muS * N;
    const slides = along > fsMax + 1e-12;
    const friction = slides ? mk * N : along;
    const a = slides ? clean(g * (s - mk * c)) : 0;
    return { N: clean(N), along: clean(along), fsMax: clean(fsMax), slides, friction: clean(friction), a, repose: reposeDeg(muS) };
  }
  // Force along an incline needed to just hold the block (static), and to push it up at steady speed.
  function inclineForces(thetaDeg, muS, muK, m, g = G) {
    const s = sinD(thetaDeg), c = cosD(thetaDeg);
    return { hold: Math.max(0, m * g * (s - muS * c)), startUp: m * g * (s + muS * c), steadyUp: m * g * (s + muK * c) };
  }
  // Stopping distance of a skidding car: v²/(2μg).
  const brakingDistance = (v, mu, g = G) => (mu > 0 ? (v * v) / (2 * mu * g) : null);

  /* ---------- centripetal force, banking ---------- */
  const centripetal = (m, v, r) => (r > 0 ? (m * v * v) / r : null);
  // Lowest speed at the top of a vertical circle: √(gr).
  const minTopSpeed = (r, g = G) => Math.sqrt(g * r);
  // Friction needed on a flat curve: μ ≥ v²/(rg).
  const flatCurveMu = (v, r, g = G) => (r > 0 ? (v * v) / (r * g) : null);
  // Banking (or cyclist lean) angle with no friction: tanθ = v²/(rg).
  const bankAngleDeg = (v, r, g = G) => (r > 0 ? Math.atan((v * v) / (r * g)) / DEG : null);
  // Car of speed v on a curve of radius r banked at θ (0…<90°) with friction μ.
  //   ideal: speed that needs no friction, √(rg tanθ)
  //   vMin, vMax: safe band (vMax = Infinity when μ ≥ cotθ, the road can't be taken too fast)
  //   need: friction the car needs as a fraction of N, fDir: +1 down the slope (car would slide out),
  //   −1 up the slope (car would slide in), 0 none; safe: need ≤ μ
  function banked(r, v, thetaDeg, mu, g = G) {
    if (!(r > 0) || v < 0 || mu < 0 || thetaDeg < 0 || thetaDeg >= 90) return null;
    const s = sinD(thetaDeg), c = cosD(thetaDeg), ac = (v * v) / r;
    const ideal = Math.sqrt(r * g * s / c);
    const den = c - mu * s;
    const vMax = den > 1e-12 ? Math.sqrt(r * g * (s + mu * c) / den) : Infinity;
    const lo = s - mu * c;
    const vMin = lo > 0 ? Math.sqrt(r * g * lo / (c + mu * s)) : 0;
    const f = ac * c - g * s;          // friction per unit mass along the slope (down-slope positive)
    const N = g * c + ac * s;          // normal force per unit mass
    const need = Math.abs(f) / N;
    return { ideal: clean(ideal), vMin: clean(vMin), vMax, need: clean(need), fDir: Math.abs(f) < 1e-9 ? 0 : Math.sign(f),
      safe: need <= mu + 1e-9, ac, N, f: clean(f) };
  }

  /* ---------- torque, moment of inertia, angular momentum ---------- */
  const torque = (r, F, thetaDeg = 90) => clean(r * F * sinD(thetaDeg));
  const angularAccel = (tau, I) => (I > 0 ? tau / I : null);
  // I / (M R²) for bodies that roll; 0 for a frictionless sliding block.
  const K2 = { ring: 1, hollowSphere: 2 / 3, disc: 1 / 2, solidSphere: 2 / 5, block: 0 };
  // Moment of inertia about the usual axis (through the centre unless named "End").
  function inertia(shape, M, R) {
    if (!ok(M) || !(R > 0)) return null;
    switch (shape) {
      case 'ring': return M * R * R;
      case 'disc': case 'cylinder': return 0.5 * M * R * R;
      case 'solidSphere': return 0.4 * M * R * R;
      case 'hollowSphere': return (2 / 3) * M * R * R;
      case 'rodCentre': return (M * R * R) / 12; // R is the rod's length here
      case 'rodEnd': return (M * R * R) / 3;
      default: return null;
    }
  }
  const pointInertia = masses => masses.reduce((t, [m, r]) => t + m * r * r, 0);
  const parallelAxis = (Icm, M, d) => Icm + M * d * d;
  const perpendicularAxis = (Ix, Iy) => Ix + Iy;
  const gyration = (I, M) => (ok(M) && I >= 0 ? Math.sqrt(I / M) : null);
  const angularMomentum = (I, w) => I * w;
  // Conservation of angular momentum: I1 ω1 = I2 ω2.
  const newOmega = (I1, w1, I2) => (I2 > 0 ? (I1 * w1) / I2 : null);
  const rotKE = (I, w) => 0.5 * I * w * w;
  // Rolling without slipping at speed v: total KE = ½mv²(1 + k), k = I/(mR²).
  function rollingKE(m, v, k) {
    const trans = 0.5 * m * v * v, rot = trans * k;
    return { trans, rot, total: trans + rot };
  }
  // Rolling from rest down height h on an incline θ: a = g sinθ/(1+k), v = √(2gh/(1+k)).
  // At θ = 0 nothing moves (t = null). muMin is the least static friction for pure rolling: k tanθ/(1+k).
  function roll(k, thetaDeg, h, g = G) {
    if (!(k >= 0) || thetaDeg < 0 || thetaDeg > 90 || h < 0) return null;
    const s = sinD(thetaDeg), c = cosD(thetaDeg);
    const a = clean((g * s) / (1 + k));
    const v = Math.sqrt((2 * g * h) / (1 + k));
    const L = s > 0 ? h / s : null;
    const t = a > 0 && L !== null ? Math.sqrt((2 * L) / a) : null;
    const muMin = k === 0 ? 0 : c > 1e-12 ? (k * s / c) / (1 + k) : Infinity;
    return { a, v: s > 0 ? v : 0, L, t, rotFrac: k / (1 + k), muMin: clean(muMin) };
  }

  const rpmToOmega = n => (2 * Math.PI * n) / 60;
  const kmhToMs = v => v / 3.6;

  return { G, momentum, accel, apparentWeight, push, impulse, avgForce, pulseForce, pulseImpulse,
    recoil, explode, thrust, collide, keLoss, collisionAt, restitutionFromHeights, bounceHeight,
    frictionCoeff, reposeDeg, incline, inclineForces, brakingDistance,
    centripetal, minTopSpeed, flatCurveMu, bankAngleDeg, banked,
    torque, angularAccel, K2, inertia, pointInertia, parallelAxis, perpendicularAxis, gyration,
    angularMomentum, newOmega, rotKE, rollingKE, roll, rpmToOmega, kmhToMs };
});
