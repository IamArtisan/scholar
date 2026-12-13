// Thermodynamics formulas used by the Thermodynamics page (HSC Physics 2nd paper, chapter 1), its labs and
// worked examples, checked by tests/thermo.test.mjs.
// Pure functions in SI units (Pa, m³, K, J, J/K). Sign convention: Q > 0 heat given TO the gas,
// W > 0 work done BY the gas, so the first law reads Q = ΔU + W.
// Invalid input (V ≤ 0, T ≤ 0, T_c ≥ T_h, …) returns null instead of NaN / Infinity.
// Works in the browser (window.Thermo) and in Node.
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.Thermo = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  const R = 8.314;   // J mol⁻¹ K⁻¹
  const T0 = 273;    // 0 °C in kelvin (textbook rounding)
  const ok = x => typeof x === 'number' && Number.isFinite(x);
  const pos = x => ok(x) && x > 0;
  const clean = x => (Math.abs(x) < 1e-9 ? 0 : x);
  const cToK = c => c + T0;
  const kToC = k => k - T0;

  /* ---------- gases: degrees of freedom, Cv, Cp, γ ---------- */
  // f = 3 (monatomic: He, Ne, Ar), 5 (diatomic: O₂, N₂, air), 6 (polyatomic, non-linear)
  const GASES = { mono: { f: 3, name: 'এক-পরমাণুক' }, di: { f: 5, name: 'দ্বি-পরমাণুক' }, poly: { f: 6, name: 'বহু-পরমাণুক' } };
  const fOf = g => (typeof g === 'number' ? g : (GASES[g] || GASES.mono).f);
  const cv = g => (fOf(g) / 2) * R;            // molar heat capacity at constant volume
  const cp = g => (fOf(g) / 2 + 1) * R;        // Cp = Cv + R (Mayer)
  const gamma = g => 1 + 2 / fOf(g);           // γ = Cp / Cv: 5/3, 7/5, 4/3
  // Mayer's relation and its consequences, from measured molar heats
  const mayer = (Cp, Cv) => Cp - Cv;
  const gammaFromCp = Cp => (Cp > R ? Cp / (Cp - R) : null);

  /* ---------- first law ---------- */
  const firstLawDU = (Q, W) => Q - W;          // ΔU = Q − W
  const firstLawQ = (dU, W) => dU + W;         // Q = ΔU + W
  const deltaU = (n, g, dT) => clean(n * cv(g) * dT);
  // work done by a gas at constant pressure: W = PΔV
  const workIsobaric = (P, V1, V2) => clean(P * (V2 - V1));
  // isothermal: W = nRT ln(V2/V1); null for V ≤ 0 or T ≤ 0
  const workIsothermal = (n, T, V1, V2) => (pos(V1) && pos(V2) && pos(T) && pos(n) ? clean(n * R * T * Math.log(V2 / V1)) : null);
  // adiabatic: W = (P1V1 − P2V2)/(γ − 1)
  const workAdiabatic = (P1, V1, P2, V2, g) => (g > 1 ? clean((P1 * V1 - P2 * V2) / (g - 1)) : null);
  // adiabatic relations PV^γ = const, TV^(γ−1) = const, P^(1−γ)T^γ = const
  const adiabaticP = (P1, V1, V2, g) => (pos(V1) && pos(V2) && P1 >= 0 ? P1 * Math.pow(V1 / V2, g) : null);
  const adiabaticT = (T1, V1, V2, g) => (pos(V1) && pos(V2) && T1 >= 0 ? T1 * Math.pow(V1 / V2, g - 1) : null);
  const adiabaticTfromP = (T1, P1, P2, g) => (pos(P1) && pos(P2) && T1 >= 0 ? T1 * Math.pow(P2 / P1, (g - 1) / g) : null);
  const pressure = (n, T, V) => (pos(V) && n >= 0 && T >= 0 ? (n * R * T) / V : null);

  /* ---------- a whole process for the PV lab ---------- */
  // kind: 'isobaric' | 'isothermal' | 'adiabatic' | 'isochoric'
  // n mol of gas g starting at T1 (K) and V1 (m³). r = V2/V1, except isochoric where r = T2/T1.
  // Returns states, W (by gas), Q (to gas), ΔU and a sampled path [[V, P], ...]; null for bad input.
  function process(kind, n, T1, V1, r, g) {
    if (!pos(n) || !pos(T1) || !pos(V1) || !pos(r)) return null;
    const G = gamma(g), Cv = cv(g), Cp = cp(g);
    const P1 = (n * R * T1) / V1;
    let V2 = V1 * r, T2, P2, W, Q, dU, path;
    const N = 60, sample = f => { const out = []; for (let i = 0; i <= N; i++) { const V = V1 + (V2 - V1) * i / N; out.push([V, f(V)]); } return out; };
    if (kind === 'isobaric') {
      T2 = T1 * r; P2 = P1;
      W = P1 * (V2 - V1); dU = n * Cv * (T2 - T1); Q = n * Cp * (T2 - T1);
      path = sample(() => P1);
    } else if (kind === 'isothermal') {
      T2 = T1; P2 = P1 / r;
      W = n * R * T1 * Math.log(r); dU = 0; Q = W;
      path = sample(V => (n * R * T1) / V);
    } else if (kind === 'adiabatic') {
      T2 = T1 * Math.pow(r, 1 - G); P2 = P1 * Math.pow(r, -G);
      dU = n * Cv * (T2 - T1); W = -dU; Q = 0;
      path = sample(V => P1 * Math.pow(V1 / V, G));
    } else if (kind === 'isochoric') {
      V2 = V1; T2 = T1 * r; P2 = P1 * r;
      W = 0; dU = n * Cv * (T2 - T1); Q = dU;
      path = []; for (let i = 0; i <= N; i++) path.push([V1, P1 + (P2 - P1) * i / N]);
    } else return null;
    return { kind, n, gamma: G, P1, V1, T1, P2, V2, T2, W: clean(W), Q: clean(Q), dU: clean(dU), path };
  }

  /* ---------- heat engines, Carnot, refrigerators ---------- */
  // efficiency from heats: η = W/Q1 = 1 − Q2/Q1 (Q1 taken from the source, Q2 given to the sink)
  const efficiency = (Q1, Q2) => (pos(Q1) && Q2 >= 0 && Q2 <= Q1 ? 1 - Q2 / Q1 : null);
  // valid reservoir pair: 0 < Tc < Th (absolute zero cannot be a sink)
  const validPair = (Th, Tc) => pos(Th) && pos(Tc) && Tc < Th;
  const carnotEff = (Th, Tc) => (validPair(Th, Tc) ? 1 - Tc / Th : null);
  // Carnot refrigerator: K = Q2/W = Tc/(Th − Tc); heat pump: Q1/W = Th/(Th − Tc)
  const copFridge = (Th, Tc) => (validPair(Th, Tc) ? Tc / (Th - Tc) : null);
  const copHeatPump = (Th, Tc) => (validPair(Th, Tc) ? Th / (Th - Tc) : null);
  const copFromHeat = (Q2, W) => (pos(W) && Q2 >= 0 ? Q2 / W : null);
  // Source temperature needed for efficiency eta with sink Tc
  const sourceForEff = (Tc, eta) => (pos(Tc) && eta >= 0 && eta < 1 ? Tc / (1 - eta) : null);
  // Full Carnot cycle of n mol gas g: A (V1, Th) → B isothermal to V1·ratio → C adiabatic to Tc
  // → D isothermal → A adiabatic. Returns states, Q1, Q2, W, η and the four branches as [[V, P], ...].
  function carnotCycle(Th, Tc, n, V1, ratio, g) {
    if (!validPair(Th, Tc) || !pos(n) || !pos(V1) || !(ratio > 1) || !ok(ratio)) return null;
    const G = gamma(g), k = Math.pow(Th / Tc, 1 / (G - 1));
    const VA = V1, VB = V1 * ratio, VC = VB * k, VD = VA * k;
    const P = (T, V) => (n * R * T) / V;
    const Q1 = n * R * Th * Math.log(ratio), Q2 = n * R * Tc * Math.log(VC / VD), W = Q1 - Q2;
    const N = 50;
    const iso = (T, a, b) => { const o = []; for (let i = 0; i <= N; i++) { const V = a + (b - a) * i / N; o.push([V, P(T, V)]); } return o; };
    const adi = (Va, Ta, b) => { const o = []; const Pa = P(Ta, Va); for (let i = 0; i <= N; i++) { const V = Va + (b - Va) * i / N; o.push([V, Pa * Math.pow(Va / V, G)]); } return o; };
    return {
      gamma: G,
      A: { V: VA, P: P(Th, VA), T: Th }, B: { V: VB, P: P(Th, VB), T: Th },
      C: { V: VC, P: P(Tc, VC), T: Tc }, D: { V: VD, P: P(Tc, VD), T: Tc },
      Q1, Q2, W, eta: W / Q1, dS: Q1 / Th,
      branches: [iso(Th, VA, VB), adi(VB, Th, VC), iso(Tc, VC, VD), adi(VD, Tc, VA)]
    };
  }

  /* ---------- entropy ---------- */
  const entropyQT = (Q, T) => (pos(T) ? Q / T : null);                          // ΔS = Q/T at constant T
  const entropyIsothermal = (n, V1, V2) => (pos(V1) && pos(V2) ? clean(n * R * Math.log(V2 / V1)) : null);
  const entropyHeating = (m, c, T1, T2) => (pos(T1) && pos(T2) ? clean(m * c * Math.log(T2 / T1)) : null); // ΔS = mc ln(T2/T1)
  const entropyPhase = (m, L, T) => (pos(T) ? (m * L) / T : null);              // ΔS = mL/T
  // Final temperature when two bodies (m1, c1, T1) and (m2, c2, T2) are mixed with no loss
  const mixTemp = (m1, c1, T1, m2, c2, T2) => { const a = m1 * c1, b = m2 * c2; return a + b > 0 ? (a * T1 + b * T2) / (a + b) : null; };
  // Entropy change of the whole mix: always ≥ 0
  function mixEntropy(m1, c1, T1, m2, c2, T2) {
    const Tf = mixTemp(m1, c1, T1, m2, c2, T2);
    if (Tf === null || !pos(T1) || !pos(T2)) return null;
    const s1 = entropyHeating(m1, c1, T1, Tf), s2 = entropyHeating(m2, c2, T2, Tf);
    return { Tf, s1, s2, total: clean(s1 + s2) };
  }

  /* ---------- seeded randomness (gas particles in the piston picture) ---------- */
  function rng(seed) {
    let a = seed >>> 0;
    return function () {
      a = (a + 0x6d2b79f5) >>> 0;
      let t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  // n numbers from seed (an array, so Node tests can compare runs)
  const randoms = (seed, n) => { const r = rng(seed); return Array.from({ length: n }, r); };

  return {
    R, T0, GASES, cToK, kToC, cv, cp, gamma, mayer, gammaFromCp,
    firstLawDU, firstLawQ, deltaU, workIsobaric, workIsothermal, workAdiabatic,
    adiabaticP, adiabaticT, adiabaticTfromP, pressure, process,
    efficiency, validPair, carnotEff, copFridge, copHeatPump, copFromHeat, sourceForEff, carnotCycle,
    entropyQT, entropyIsothermal, entropyHeating, entropyPhase, mixTemp, mixEntropy, rng, randoms
  };
});
