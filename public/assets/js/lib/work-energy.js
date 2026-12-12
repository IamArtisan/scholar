// Formulas used by the Work, Energy and Power page's labs and examples, checked by tests/work-energy.test.mjs.
// Pure functions in SI units (N, m, kg, s, J, W), angles in degrees where named "Deg".
// Works in the browser (window.WorkEnergy) and in Node. No randomness.
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.WorkEnergy = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  const G = 9.8;
  const DEG = Math.PI / 180;
  const EPS = 1e-9;
  const clean = x => (Math.abs(x) < 1e-9 ? 0 : x);

  /* ---------- work by a constant force ---------- */
  // W = F s cosθ, θ = angle between force and displacement.
  const work = (F, s, thetaDeg = 0) => clean(F * s * Math.cos(thetaDeg * DEG));
  // 'positive' | 'negative' | 'zero'
  function workKind(F, s, thetaDeg = 0) {
    const w = work(F, s, thetaDeg);
    return w > 0 ? 'positive' : w < 0 ? 'negative' : 'zero';
  }
  // Components of F along (x) and across (y) the displacement.
  const forceComponents = (F, thetaDeg) => ({ along: clean(F * Math.cos(thetaDeg * DEG)), across: clean(F * Math.sin(thetaDeg * DEG)) });
  // Work from vectors: W = F·s = FxSx + FySy (+ FzSz).
  const workDot = (F, s) => clean(F.reduce((t, f, i) => t + f * (s[i] || 0), 0));

  /* ---------- work by a variable force: area under F–x ---------- */
  // Straight-line force F(x) = F0 + b x, moved from x1 to x2.
  // W = ∫ F dx = F0(x2 − x1) + ½ b (x2² − x1²). pos / neg are the areas above / below the x-axis
  // (signed by the direction of travel), xZero is where F = 0 inside the interval (or null).
  function linearForceWork(F0, b, x1, x2) {
    const F = x => F0 + b * x;
    const W = F0 * (x2 - x1) + 0.5 * b * (x2 * x2 - x1 * x1);
    const lo = Math.min(x1, x2), hi = Math.max(x1, x2), dir = x2 >= x1 ? 1 : -1;
    let xZero = null;
    if (Math.abs(b) > EPS) { const z = -F0 / b; if (z > lo + EPS && z < hi - EPS) xZero = z; }
    const area = (a, c) => F0 * (c - a) + 0.5 * b * (c * c - a * a); // a ≤ c
    let up = 0, down = 0;
    const parts = xZero === null ? [[lo, hi]] : [[lo, xZero], [xZero, hi]];
    for (const [a, c] of parts) { const v = area(a, c); if (v >= 0) up += v; else down += v; }
    return { W: clean(W), pos: clean(dir > 0 ? up : -down), neg: clean(dir > 0 ? down : -up), xZero, F1: clean(F(x1)), F2: clean(F(x2)), dx: clean(x2 - x1) };
  }
  // Polynomial force F(x) = c0 + c1 x + c2 x² + ...: W = ∫ F dx from x1 to x2.
  function polyWork(coeffs, x1, x2) {
    const P = x => coeffs.reduce((t, c, i) => t + (c * Math.pow(x, i + 1)) / (i + 1), 0);
    return clean(P(x2) - P(x1));
  }
  // Area under a polyline F–x graph [[x, F], ...] by trapezoids (x increasing).
  function areaUnder(points) {
    let W = 0;
    for (let i = 1; i < points.length; i++) W += 0.5 * (points[i][1] + points[i - 1][1]) * (points[i][0] - points[i - 1][0]);
    return clean(W);
  }

  /* ---------- springs (Hooke's law) ---------- */
  const springForce = (k, x) => clean(-k * x);                     // restoring force on the body
  const springK = (F, x) => (Math.abs(x) < EPS ? null : Math.abs(F / x));
  const springPE = (k, x) => 0.5 * k * x * x;
  // Work done BY AN EXTERNAL AGENT stretching from x1 to x2 (= gain in spring PE). The spring does the negative of this.
  const springWork = (k, x1, x2) => clean(0.5 * k * (x2 * x2 - x1 * x1));

  /* ---------- kinetic and potential energy ---------- */
  const ke = (m, v) => 0.5 * m * v * v;
  const pe = (m, h, g = G) => clean(m * g * h);
  function speedFromKE(m, K) {
    if (!(m > 0) || K < -EPS) return null;
    return Math.sqrt(Math.max(0, 2 * K / m));
  }
  const momentumFromKE = (m, K) => (m > 0 && K >= 0 ? Math.sqrt(2 * m * K) : null);
  const keFromMomentum = (p, m) => (m > 0 ? (p * p) / (2 * m) : null);
  // Factor by which KE changes when speed is multiplied by f (or momentum, at fixed mass).
  const keFactor = f => f * f;

  /* ---------- work–energy theorem ---------- */
  // W_net = ½mv² − ½mu²  →  v = √(u² + 2W/m). null if the work would take away more KE than there is.
  function finalSpeed(m, u, W) {
    if (!(m > 0)) return null;
    const v2 = u * u + (2 * W) / m;
    return v2 < -EPS ? null : Math.sqrt(Math.max(0, v2));
  }
  const netWork = (m, u, v) => clean(0.5 * m * (v * v - u * u));
  // Average force needed to change speed u → v over distance s (negative = retarding).
  const avgForce = (m, u, v, s) => (Math.abs(s) < EPS ? null : clean((0.5 * m * (v * v - u * u)) / s));
  // Sliding to rest on a level floor with kinetic friction μ.
  const stoppingDistance = (u, mu, g = G) => (mu > 0 ? (u * u) / (2 * mu * g) : null);
  // Speed after dropping height h from rest (no air resistance).
  const fallSpeed = (h, g = G) => Math.sqrt(Math.max(0, 2 * g * h));
  // Slide from rest down a slope of height h and horizontal base d with friction μ:
  // friction work = μ mg cosθ × length = μ mg d, so v² = 2g(h − μd). 0 if it does not start or stops.
  function slideSpeed(h, d, mu = 0, g = G) {
    if (d > 0 && mu >= h / d) return 0;
    return Math.sqrt(Math.max(0, 2 * g * (h - mu * d)));
  }
  // Simple pendulum released from angle θ0: speed at angle θ (both measured from the vertical).
  function pendulumSpeed(L, theta0Deg, thetaDeg = 0, g = G) {
    const c = Math.cos(thetaDeg * DEG) - Math.cos(theta0Deg * DEG);
    return c < -EPS ? null : Math.sqrt(Math.max(0, 2 * g * L * c));
  }

  /* ---------- power and efficiency ---------- */
  const power = (W, t) => (t > 0 ? W / t : null);
  const powerFv = (F, v, thetaDeg = 0) => clean(F * v * Math.cos(thetaDeg * DEG));
  const HP = 746;
  const wToHp = P => P / HP;
  const hpToW = hp => hp * HP;
  const kWh = (watts, hours) => (watts * hours) / 1000;       // electrical energy in "units"
  const kWhToJ = u => u * 3.6e6;
  // Efficiency = useful output / input, as a fraction. Capped at 1 (100%): out > in is impossible.
  function efficiency(out, inp) {
    if (!(inp > 0) || out < 0) return { eta: 0, percent: 0, possible: inp > 0 && out === 0, waste: Math.max(0, inp || 0) };
    const raw = out / inp;
    return { eta: Math.min(1, raw), percent: Math.min(100, raw * 100), possible: raw <= 1 + EPS, waste: Math.max(0, inp - out) };
  }
  // Lifting mass m through height h in time t with a motor of input power Pin.
  function lift(m, h, t, Pin, g = G) {
    const Wout = m * g * h;
    const Pout = t > 0 ? Wout / t : null;
    const tMin = Pin > 0 ? Wout / Pin : null;          // fastest possible lift (100% efficient)
    const e = Pout === null ? { eta: 0, percent: 0, possible: false, waste: 0 } : efficiency(Pout, Pin);
    return { Wout, Pout, tMin, eta: e.eta, percent: e.percent, possible: e.possible && Pout !== null, waste: Pout === null ? 0 : Math.max(0, Pin - Pout) };
  }
  // Time for a motor of input power P and efficiency eta (0..1] to lift m through h.
  const liftTime = (m, h, P, eta = 1, g = G) => (P > 0 && eta > 0 ? (m * g * h) / (P * Math.min(1, eta)) : null);
  // Pump raising volume V (m³) of water through h in time t: useful power.
  const pumpPower = (V, h, t, rho = 1000, g = G) => (t > 0 ? (rho * V * g * h) / t : null);

  /* ---------- roller-coaster track (hero lab) ---------- */
  // Height h(x) for x in [0, 100] m: a drop from H at x = 0 to the valley at 25, a hill of height H2 at 50,
  // a valley (2 m) at 72, and a tall end wall (48 m) at 100 that always turns the car back.
  const KNOTS = H2 => [[25, 0], [50, H2], [72, 2], [100, 48]];
  const TRACK_END = 100;
  function trackHeight(x, H, H2) {
    const xc = Math.min(Math.max(x, 0), TRACK_END);
    if (xc <= 25) return H - H * Math.sin((Math.PI / 2) * (xc / 25)); // steep start, flat valley
    const k = KNOTS(H2);
    for (let i = 1; i < k.length; i++) if (xc <= k[i][0]) {
      const [a, ha] = k[i - 1], [b, hb] = k[i], t = (xc - a) / (b - a);
      return ha + (hb - ha) * (1 - Math.cos(Math.PI * t)) / 2;
    }
    return 48;
  }
  function trackSlope(x, H, H2) {
    const xc = Math.min(Math.max(x, 0), TRACK_END);
    if (xc <= 25) return -H * (Math.PI / 50) * Math.cos((Math.PI / 2) * (xc / 25));
    const k = KNOTS(H2);
    for (let i = 1; i < k.length; i++) if (xc <= k[i][0]) {
      const [a, ha] = k[i - 1], [b, hb] = k[i], t = (xc - a) / (b - a);
      return (hb - ha) * Math.PI * Math.sin(Math.PI * t) / (2 * (b - a));
    }
    return 0;
  }
  // p = { H, H2, v0, mu, m, g }. Friction on a slope does μ mg cosθ ds = μ mg dx of work, so the heat made
  // is μ mg × (horizontal path length D). Energy is tracked exactly from position, so it never drifts.
  function coasterInit(p) {
    return { x: 0, dir: 1, D: 0, t: 0, stopped: false, bounces: 0 };
  }
  function coasterEnergy(s, p) {
    const g = p.g || G, m = p.m;
    const E0 = m * g * p.H + 0.5 * m * p.v0 * p.v0;
    const PE = m * g * trackHeight(s.x, p.H, p.H2);
    const heat = p.mu * m * g * s.D;
    const KE = Math.max(0, E0 - PE - heat);
    return { E0, PE, KE, heat, v: Math.sqrt(2 * KE / m), h: trackHeight(s.x, p.H, p.H2) };
  }
  const keAt = (x, D, p) => { const g = p.g || G; return p.m * g * p.H + 0.5 * p.m * p.v0 * p.v0 - p.m * g * trackHeight(x, p.H, p.H2) - p.mu * p.m * g * D; };
  function coasterStep(s0, p, dt) {
    const s = Object.assign({}, s0);
    if (s.stopped || !(dt > 0)) return s;
    const g = p.g || G;
    const slope = trackSlope(s.x, p.H, p.H2);
    const cos = 1 / Math.sqrt(1 + slope * slope), sin = slope * cos;
    const v = Math.sqrt(Math.max(0, 2 * keAt(s.x, s.D, p) / p.m));
    if (v < 1e-6) {
      // at rest: static friction holds the car if the slope is gentle enough, otherwise it starts downhill
      if (Math.abs(slope) <= p.mu || Math.abs(slope) < 1e-6) { s.stopped = true; return s; }
      s.dir = slope > 0 ? -1 : 1;
    }
    // tangential acceleration along the direction of travel (gravity component and friction)
    const a = -g * sin * s.dir - p.mu * g * cos;
    let ds = Math.max(v * dt + 0.5 * a * dt * dt, 0.5 * Math.abs(a) * dt * dt);
    let dx = ds * cos * s.dir;
    let nx = s.x + dx;
    if (nx < 0) { nx = -nx; s.dir = 1; s.bounces++; dx = Math.abs(dx); } // elastic buffer at the station
    let nD = s.D + Math.abs(dx);
    if (keAt(nx, nD, p) < 0) {
      // turning point inside this step: bisect for the place where KE = 0
      let lo = 0, hi = 1;
      for (let i = 0; i < 40; i++) {
        const mid = (lo + hi) / 2, xm = s.x + dx * mid, Dm = s.D + Math.abs(dx) * mid;
        if (keAt(xm, Dm, p) >= 0) lo = mid; else hi = mid;
      }
      nx = s.x + dx * lo; nD = s.D + Math.abs(dx) * lo;
      const sl = trackSlope(nx, p.H, p.H2);
      if (Math.abs(sl) <= p.mu || Math.abs(sl) < 1e-6) s.stopped = true;
      else s.dir = sl > 0 ? -1 : 1;
    }
    s.x = Math.min(Math.max(nx, 0), TRACK_END); s.D = nD; s.t += dt;
    return s;
  }
  // Run the coaster for T seconds with step dt; returns the final state (used by tests).
  function coasterRun(p, T, dt = 1 / 60) {
    let s = coasterInit(p);
    for (let t = 0; t < T && !s.stopped; t += dt) s = coasterStep(s, p, dt);
    return s;
  }

  return { G, HP, work, workKind, forceComponents, workDot, linearForceWork, polyWork, areaUnder,
    springForce, springK, springPE, springWork, ke, pe, speedFromKE, momentumFromKE, keFromMomentum, keFactor,
    finalSpeed, netWork, avgForce, stoppingDistance, fallSpeed, slideSpeed, pendulumSpeed,
    power, powerFv, wToHp, hpToW, kWh, kWhToJ, efficiency, lift, liftTime, pumpPower,
    TRACK_END, trackHeight, trackSlope, coasterInit, coasterEnergy, coasterStep, coasterRun };
});
