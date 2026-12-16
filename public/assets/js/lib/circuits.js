// Formulas used by the Current Electricity page's labs and examples, checked by tests/circuits.test.mjs.
// Pure functions in SI units (A, V, Ω, m, s, W, J). Invalid input (negative, zero where a divisor is needed,
// non-numbers) returns null, so nothing here ever returns NaN or Infinity.
// Works in the browser (window.Circuits) and in Node.
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.Circuits = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  const E_CHARGE = 1.6e-19;
  const EPS = 1e-12;
  const num = x => typeof x === 'number' && Number.isFinite(x);
  const nonNeg = x => num(x) && x >= 0;
  const pos = x => num(x) && x > 0;
  const clean = x => (Math.abs(x) < 1e-12 ? 0 : x);

  /* ---------- current and drift velocity ---------- */
  // I = Q/t
  const current = (Q, t) => (num(Q) && pos(t) ? Q / t : null);
  // I = nAev_d solved for v_d (n: free electrons per m³, A: cross-section m²)
  const driftVelocity = (I, n, A, e = E_CHARGE) => (nonNeg(I) && pos(n) && pos(A) && pos(e) ? I / (n * A * e) : null);
  // current density J = I/A
  const currentDensity = (I, A) => (num(I) && pos(A) ? I / A : null);

  /* ---------- Ohm's law and resistivity ---------- */
  const voltage = (I, R) => (num(I) && nonNeg(R) ? clean(I * R) : null);
  // I = V/R; R = 0 is a short (no finite answer) so null
  const ohmCurrent = (V, R) => (num(V) && pos(R) ? V / R : null);
  const resistanceFromVI = (V, I) => (num(V) && num(I) && Math.abs(I) > EPS && V / I >= 0 ? V / I : null);
  // R = ρL/A
  const resistance = (rho, L, A) => (nonNeg(rho) && nonNeg(L) && pos(A) ? rho * L / A : null);
  // ρ = RA/L
  const resistivity = (R, A, L) => (nonNeg(R) && pos(A) && pos(L) ? R * A / L : null);
  // conductance and conductivity: reciprocals
  const reciprocal = x => (pos(x) ? 1 / x : null);
  // wire stretched to n times its length (volume constant): R' = n²R
  const stretched = (R, n) => (nonNeg(R) && pos(n) ? R * n * n : null);
  // R_t = R₀(1 + αt), t in °C
  function rAtTemp(R0, alpha, t) {
    if (!nonNeg(R0) || !num(alpha) || !num(t)) return null;
    const R = R0 * (1 + alpha * t);
    return R < 0 ? null : clean(R);
  }
  // α from two readings: α = (R₂ − R₁)/(R₁t₂ − R₂t₁)
  function alphaFrom(R1, t1, R2, t2) {
    if (!pos(R1) || !pos(R2) || !num(t1) || !num(t2)) return null;
    const d = R1 * t2 - R2 * t1;
    return Math.abs(d) < EPS ? null : (R2 - R1) / d;
  }
  // R₀ from one reading
  const r0From = (Rt, alpha, t) => { if (!nonNeg(Rt) || !num(alpha) || !num(t)) return null; const d = 1 + alpha * t; return d > EPS ? Rt / d : null; };

  /* ---------- combinations ---------- */
  const valid = list => Array.isArray(list) && list.length > 0 && list.every(nonNeg);
  const series = list => (valid(list) ? list.reduce((s, r) => s + r, 0) : null);
  // any zero resistor shorts the whole parallel group
  function parallel(list) {
    if (!valid(list)) return null;
    if (list.some(r => r < EPS)) return 0;
    return 1 / list.reduce((s, r) => s + 1 / r, 0);
  }
  // current divider for a parallel group carrying I: each branch's current
  function divide(I, list) {
    if (!num(I) || !valid(list)) return null;
    const zeros = list.filter(r => r < EPS).length;
    if (zeros) return list.map(r => (r < EPS ? I / zeros : 0));
    const Rp = parallel(list);
    return list.map(r => clean(I * Rp / r));
  }

  /* ---------- whole circuit: cell (E, r) driving R1, R2, R3 ---------- */
  // mode: 'series' (R1+R2+R3), 'parallel' (R1‖R2‖R3), 'mixed' (R1 + R2‖R3).  open: switch open.
  // Returns totals and one entry per resistor {R, I, V, P}. With R_ext = 0 and r = 0 the current has
  // no finite value: short = true, ideal = true and every current/power is null.
  function circuit(cfg) {
    const { E, r, R, mode = 'series', open = false } = cfg || {};
    if (!nonNeg(E) || !nonNeg(r) || !valid(R) || R.length !== 3 || ['series', 'parallel', 'mixed'].indexOf(mode) < 0) return null;
    const [R1, R2, R3] = R;
    const Rext = mode === 'series' ? R1 + R2 + R3 : mode === 'parallel' ? parallel(R) : R1 + parallel([R2, R3]);
    const base = { E, r, Rext: clean(Rext), mode, open: !!open, short: Rext < EPS && !open, ideal: false };
    if (open) {
      return Object.assign(base, { I: 0, V: E, lost: 0, Ptotal: 0, Pext: 0, Pint: 0, eta: null, parts: R.map(x => ({ R: x, I: 0, V: 0, P: 0 })) });
    }
    const Rt = Rext + r;
    if (Rt < EPS) {
      return Object.assign(base, { ideal: true, I: null, V: null, lost: null, Ptotal: null, Pext: null, Pint: null, eta: null, parts: R.map(x => ({ R: x, I: null, V: null, P: null })) });
    }
    const I = E / Rt;
    const V = clean(I * Rext);
    let Is;
    if (mode === 'series') Is = [I, I, I];
    else if (mode === 'parallel') Is = divide(I, R);
    else Is = [I].concat(divide(I, [R2, R3]));
    const parts = R.map((x, i) => {
      const Ii = clean(Is[i]);
      // in a shorted parallel group the zero resistor carries current at zero voltage
      const Vi = mode === 'parallel' ? V : mode === 'mixed' && i > 0 ? clean(I * parallel([R2, R3])) : clean(Ii * x);
      return { R: x, I: Ii, V: Vi, P: clean(Ii * Vi) };
    });
    return Object.assign(base, {
      I, V, lost: clean(I * r), Ptotal: E * I, Pext: clean(I * V), Pint: clean(I * I * r),
      eta: E > 0 ? clean(V / E) : null, parts
    });
  }

  /* ---------- cells ---------- */
  // terminal voltage V = E − Ir
  const terminal = (E, I, r) => (nonNeg(E) && nonNeg(I) && nonNeg(r) ? clean(E - I * r) : null);
  // I = E/(R + r)
  const cellCurrent = (E, R, r) => (nonNeg(E) && nonNeg(R) && nonNeg(r) && R + r > EPS ? E / (R + r) : null);
  // internal resistance from open-circuit E and terminal V across R: r = R(E − V)/V
  const internalR = (E, V, R) => (pos(E) && pos(V) && V <= E && pos(R) ? R * (E - V) / V : null);
  // n cells in series in each of m parallel rows: I = nE/(R + nr/m)
  function cells(n, m, E, r, R) {
    if (!(Number.isInteger(n) && n > 0 && Number.isInteger(m) && m > 0) || !nonNeg(E) || !nonNeg(r) || !nonNeg(R)) return null;
    const d = R + n * r / m;
    return d > EPS ? n * E / d : null;
  }
  // largest power into R is at R = r: P = E²/4r
  const maxPower = (E, r) => (nonNeg(E) && pos(r) ? E * E / (4 * r) : null);

  /* ---------- Kirchhoff: two cells in parallel branches feeding a common R3 ---------- */
  // Branch 1: E1 with R1, branch 2: E2 with R2, both pushing current up into the top node; R3 joins top to bottom.
  // Node voltage V = (E1/R1 + E2/R2)/(1/R1 + 1/R2 + 1/R3). Currents positive in the direction of each cell.
  function twoLoop(E1, R1, E2, R2, R3) {
    if (!num(E1) || !num(E2) || !pos(R1) || !pos(R2) || !pos(R3)) return null;
    const V = (E1 / R1 + E2 / R2) / (1 / R1 + 1 / R2 + 1 / R3);
    return { V: clean(V), I1: clean((E1 - V) / R1), I2: clean((E2 - V) / R2), I3: clean(V / R3) };
  }

  /* ---------- Wheatstone bridge ---------- */
  // Arms: P (A→B), Q (B→C), R (A→D), S (D→C). Ideal cell E across A–C, galvanometer G between B and D.
  // Thevenin seen by the galvanometer: Vth = E[Q/(P+Q) − S/(R+S)], Rth = P‖Q + R‖S, Ig = Vth/(Rth + G) (B → D positive).
  function wheatstone(P, Q, R, S, E = 2, G = 50) {
    if (![P, Q, R, S, G].every(nonNeg) || !nonNeg(E) || P + Q < EPS || R + S < EPS) return null;
    const Vth = E * (Q / (P + Q) - S / (R + S));
    const Rth = P * Q / (P + Q) + R * S / (R + S);
    const den = Rth + G;
    const Ig = den > EPS ? Vth / den : 0;
    const scale = Math.max(P * S, Q * R, EPS);
    return { Vth: clean(Vth), Rth, Ig: clean(Ig), balanced: Math.abs(P * S - Q * R) / scale < 1e-9 };
  }
  // the fourth arm at balance: S = QR/P
  const bridgeUnknown = (P, Q, R) => (pos(P) && nonNeg(Q) && nonNeg(R) ? Q * R / P : null);

  /* ---------- metre bridge (wire of length Lw cm) ---------- */
  // unknown X in the left gap, known R in the right gap, balance l cm from the left: X = Rl/(Lw − l)
  const metreX = (R, l, Lw = 100) => (nonNeg(R) && pos(l) && pos(Lw) && l < Lw ? R * l / (Lw - l) : null);
  // where the balance point falls: l = Lw·X/(X + R)
  const balancePoint = (X, R, Lw = 100) => (nonNeg(X) && nonNeg(R) && X + R > EPS && pos(Lw) ? Lw * X / (X + R) : null);
  // galvanometer current with the jockey at l (wire resistance rw Ω per cm)
  function metreBridge(X, R, l, rw = 0.02, E = 2, G = 50, Lw = 100) {
    if (!nonNeg(l) || !pos(Lw) || l > Lw || !pos(rw)) return null;
    return wheatstone(X, R, rw * l, rw * (Lw - l), E, G);
  }

  /* ---------- potentiometer ---------- */
  // potential gradient k = (E_driver·Rwire/(Rwire + Rh + r))/L   (V per m)
  function gradient(E, Rwire, L, Rh = 0, r = 0) {
    if (!nonNeg(E) || !pos(Rwire) || !pos(L) || !nonNeg(Rh) || !nonNeg(r)) return null;
    return E * Rwire / (Rwire + Rh + r) / L;
  }
  // E1/E2 = l1/l2 → E2 = E1·l2/l1
  const compareEmf = (E1, l1, l2) => (nonNeg(E1) && pos(l1) && nonNeg(l2) ? E1 * l2 / l1 : null);
  // internal resistance: r = R(l1 − l2)/l2  (l1 balance with cell open, l2 with R across it)
  const potInternalR = (l1, l2, R) => (pos(l1) && pos(l2) && l2 <= l1 && nonNeg(R) ? R * (l1 - l2) / l2 : null);

  /* ---------- energy and power ---------- */
  const energy = (V, I, t) => (num(V) && num(I) && nonNeg(t) ? clean(V * I * t) : null);
  const power = (V, I) => (num(V) && num(I) ? clean(V * I) : null);
  const powerIR = (I, R) => (num(I) && nonNeg(R) ? clean(I * I * R) : null);
  const powerVR = (V, R) => (num(V) && pos(R) ? V * V / R : null);
  // Joule heat H = I²Rt (J); in calories with J = 4.2 J/cal
  const heat = (I, R, t) => (num(I) && nonNeg(R) && nonNeg(t) ? clean(I * I * R * t) : null);
  // electrical units: kWh = W × h / 1000
  const kWh = (P, hours) => (nonNeg(P) && nonNeg(hours) ? P * hours / 1000 : null);
  // a rated lamp (P0 at V0) run on V: R = V0²/P0, P = V²/R
  function ratedOn(P0, V0, V) {
    if (!pos(P0) || !pos(V0) || !nonNeg(V)) return null;
    const R = V0 * V0 / P0;
    return { R, I: V / R, P: V * V / R };
  }

  return {
    E_CHARGE,
    current, driftVelocity, currentDensity,
    voltage, ohmCurrent, resistanceFromVI, resistance, resistivity, reciprocal, stretched, rAtTemp, alphaFrom, r0From,
    series, parallel, divide, circuit,
    terminal, cellCurrent, internalR, cells, maxPower,
    twoLoop,
    wheatstone, bridgeUnknown, metreX, balancePoint, metreBridge,
    gradient, compareEmf, potInternalR,
    energy, power, powerIR, powerVR, heat, kWh, ratedOn
  };
});
