// Formulas used by the Semiconductors and Electronics page's labs and examples, checked by tests/semiconductors.test.mjs.
// Pure functions in SI units (band gaps in eV). Impossible inputs return null, never NaN or Infinity.
// Works in the browser (window.Semiconductors) and in Node.
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.Semiconductors = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  const E = 1.6e-19;          // electron charge, C (textbook value)
  const K_EV = 8.617e-5;      // Boltzmann constant, eV/K
  const HC_EV_NM = 1240;      // hc in eV nm
  const num = (...v) => v.every(Number.isFinite);
  const pos = (...v) => num(...v) && v.every(x => x > 0);

  // eg: band gap (eV); ni300: intrinsic carriers per m³ at 300 K; is: saturation current of the model diode (A); vk: knee voltage (V)
  const MATERIALS = {
    si: { eg: 1.1, ni300: 1.5e16, is: 2e-14, vk: 0.7 },
    ge: { eg: 0.7, ni300: 2.4e19, is: 1e-7, vk: 0.3 },
    diamond: { eg: 5.5, ni300: 1e-20 }
  };

  /* ---------- bands and carriers ---------- */
  const evToJoule = ev => (num(ev) ? ev * E : null);
  // longest wavelength (nm) that can lift an electron across the gap; also the colour of an LED with that gap
  const gapWavelength = eg => (pos(eg) ? HC_EV_NM / eg : null);
  // n_i(T) = n_i(300) (T/300)^1.5 exp(−(Eg/2k)(1/T − 1/300)); no carriers at 0 K
  function intrinsic(mat, T) {
    const m = MATERIALS[mat];
    if (!m || !num(T) || T < 0) return null;
    if (T === 0) return 0;
    return m.ni300 * Math.pow(T / 300, 1.5) * Math.exp(-m.eg / (2 * K_EV) * (1 / T - 1 / 300));
  }
  // electrons and holes with every donor (nd) and acceptor (na) ionised: n − p = nd − na and np = ni²
  function carriers(ni, nd, na) {
    if (!num(ni, nd, na) || ni < 0 || nd < 0 || na < 0) return null;
    const d = (nd - na) / 2, big = Math.abs(d) + Math.sqrt(d * d + ni * ni);
    const small = big === 0 ? 0 : ni * ni / big;
    return d >= 0 ? { n: big, p: small } : { n: small, p: big };
  }
  // σ = e(nμₑ + pμₕ)
  const conductivity = (n, p, mue, muh) => (num(n, p, mue, muh) && Math.min(n, p, mue, muh) >= 0 ? E * (n * mue + p * muh) : null);
  const resistivity = s => (pos(s) ? 1 / s : null);

  /* ---------- p-n junction and diode ---------- */
  const barrierField = (v, d) => (pos(v, d) ? v / d : null);
  const thermalVoltage = T => (num(T) && T >= 0 ? K_EV * T : null);
  // I = Is (e^(V/V_T) − 1)
  function diodeCurrent(v, is, T) {
    if (!num(v) || !pos(is, T)) return null;
    return is * (Math.exp(Math.min(v / (K_EV * T), 600)) - 1);
  }
  // depletion width relative to zero bias, √(1 − V/V₀); it closes at V = V₀
  const depletion = (v, v0) => (num(v) && pos(v0) ? Math.sqrt(Math.max(0, 1 - v / v0)) : null);
  // supply, resistor and diode in series: finds the diode voltage where both carry the same current
  function diodeCircuit(supply, R, is, T) {
    if (!num(supply) || !pos(R, is, T)) return null;
    let lo = Math.min(0, supply), hi = Math.max(0, supply);
    for (let i = 0; i < 100; i++) {
      const mid = (lo + hi) / 2;
      if (diodeCurrent(mid, is, T) > (supply - mid) / R) hi = mid; else lo = mid;
    }
    const v = (lo + hi) / 2;
    return { v, i: (supply - v) / R, vr: supply - v };
  }
  // textbook model: no current below the knee voltage, constant drop above it
  const kneeCurrent = (supply, R, vk) => (num(supply, vk) && vk >= 0 && pos(R) ? Math.max(0, supply - vk) / R : null);
  const dynamicResistance = (dv, di) => (num(dv, di) && di !== 0 ? dv / di : null);
  const seriesResistor = (supply, vd, i) => (num(supply, vd) && pos(i) && supply >= vd ? (supply - vd) / i : null);
  // Zener regulator. Below Vz the diode is off and the output is a plain voltage divider.
  function zener(vin, rs, rl, vz) {
    if (!num(vin) || vin < 0 || !pos(rs, rl, vz)) return null;
    const divider = vin * rl / (rs + rl);
    if (divider <= vz) return { on: false, vout: divider, i: divider / rl, il: divider / rl, iz: 0 };
    const i = (vin - vz) / rs, il = vz / rl;
    return { on: true, vout: vz, i, il, iz: i - il };
  }

  /* ---------- rectifiers ---------- */
  const peak = rms => (num(rms) && rms >= 0 ? rms * Math.SQRT2 : null);
  const dcAverage = (vm, full) => (num(vm) && vm >= 0 ? (full ? 2 : 1) * vm / Math.PI : null);
  const rmsOut = (vm, full) => (num(vm) && vm >= 0 ? vm / (full ? Math.SQRT2 : 2) : null);
  const rippleFrequency = (f, full) => (pos(f) ? (full ? 2 : 1) * f : null);
  // η = 4/π² (half) or 8/π² (full), divided by (1 + r_f/R_L)
  const efficiency = (full, rf, rl) => (num(rf) && rf >= 0 && pos(rl) ? (full ? 8 : 4) / (Math.PI * Math.PI) / (1 + rf / rl) : null);
  // output without a capacitor; drop is the total diode drop in the path
  function rectified(v, full, drop) {
    if (!num(v, drop) || drop < 0) return null;
    return Math.max(0, (full ? Math.abs(v) : v) - drop);
  }
  // Steady-state output samples over `cycles` input cycles, n samples per cycle. c = 0 means no filter.
  function rectifierWave(o) {
    const { vm, f, rl, c, full, drop, cycles, n } = o;
    if (!num(vm, c, drop) || vm < 0 || c < 0 || drop < 0 || !pos(f, rl, cycles, n)) return null;
    const dt = 1 / f / n, keep = c > 0 ? Math.exp(-dt / (rl * c)) : 0, lead = c > 0 ? 3 * n : 0;
    const t = [], vin = [], vout = [];
    let last = 0;
    for (let k = -lead; k <= cycles * n; k++) {
      const v = vm * Math.sin(2 * Math.PI * k / n);
      last = Math.max(rectified(v, full, drop), last * keep);
      if (k >= 0) { t.push(k * dt); vin.push(v); vout.push(last); }
    }
    const one = vout.slice(0, n), sum = one.reduce((a, b) => a + b, 0);
    return { t, vin, vout, dc: sum / n, ripple: Math.max(...one) - Math.min(...one) };
  }

  /* ---------- transistor ---------- */
  const alphaFromBeta = b => (num(b) && b >= 0 ? b / (1 + b) : null);
  const betaFromAlpha = a => (num(a) && a >= 0 && a < 1 ? a / (1 - a) : null);
  const emitterCurrent = (ib, ic) => (num(ib, ic) ? ib + ic : null);
  const baseCurrent = (vbb, vbe, rb) => (num(vbb, vbe) && pos(rb) ? Math.max(0, vbb - vbe) / rb : null);
  // Common-emitter stage. The collector current can't exceed what V_CC and R_C allow.
  function commonEmitter(ib, beta, vcc, rc, vsat) {
    if (!num(ib, vsat) || ib < 0 || vsat < 0 || !pos(beta, vcc, rc) || vcc <= vsat) return null;
    const max = (vcc - vsat) / rc, want = beta * ib;
    const region = ib === 0 ? 'cutoff' : want >= max ? 'saturation' : 'active';
    const ic = Math.min(want, max);
    return { ic, ie: ic + ib, vce: vcc - ic * rc, max, region };
  }
  // CE amplifier gains (magnitudes): voltage β R_C/R_in, power β² R_C/R_in
  function gains(beta, rc, rin) {
    if (!pos(beta, rc, rin)) return null;
    const v = beta * rc / rin;
    return { voltage: v, power: v * beta };
  }

  /* ---------- number systems ---------- */
  const DIGITS = '0123456789ABCDEF';
  const okBase = b => Number.isInteger(b) && b >= 2 && b <= 16;
  // non-negative decimal to another base, with up to `places` digits after the point
  function toBase(x, base, places) {
    if (!num(x) || x < 0 || x > Number.MAX_SAFE_INTEGER || !okBase(base)) return null;
    let s = Math.floor(x).toString(base).toUpperCase(), f = x - Math.floor(x);
    if (f > 0 && places > 0) {
      let t = '';
      for (let i = 0; i < places && f > 0; i++) { f *= base; t += DIGITS[Math.floor(f)]; f -= Math.floor(f); }
      s += '.' + t;
    }
    return s;
  }
  function fromBase(text, base) {
    if (!okBase(base) || typeof text !== 'string') return null;
    const m = text.trim().toUpperCase().match(/^([0-9A-F]+)(?:\.([0-9A-F]+))?$/);
    if (!m) return null;
    let v = 0, w = 1;
    for (const ch of m[1]) { const d = DIGITS.indexOf(ch); if (d >= base) return null; v = v * base + d; }
    for (const ch of m[2] || '') { const d = DIGITS.indexOf(ch); if (d >= base) return null; w /= base; v += d * w; }
    return v;
  }
  // repeated division: rows of [number, quotient, remainder digit]
  function divisionSteps(n, base) {
    if (!Number.isInteger(n) || n < 0 || !okBase(base)) return null;
    const rows = [];
    do { const q = Math.floor(n / base); rows.push([n, q, DIGITS[n % base]]); n = q; } while (n > 0);
    return rows;
  }
  const isBin = s => typeof s === 'string' && /^[01]{1,30}$/.test(s);
  const addBinary = (a, b) => (isBin(a) && isBin(b) ? (parseInt(a, 2) + parseInt(b, 2)).toString(2) : null);
  const subBinary = (a, b) => (isBin(a) && isBin(b) && parseInt(a, 2) >= parseInt(b, 2) ? (parseInt(a, 2) - parseInt(b, 2)).toString(2) : null);

  /* ---------- logic gates ---------- */
  const GATES = {
    OR: (a, b) => a | b, AND: (a, b) => a & b, NOT: a => 1 - a,
    NOR: (a, b) => 1 - (a | b), NAND: (a, b) => 1 - (a & b),
    XOR: (a, b) => a ^ b, XNOR: (a, b) => 1 - (a ^ b)
  };
  const bit = x => x === 0 || x === 1;
  function gate(name, a, b) {
    if (!Object.prototype.hasOwnProperty.call(GATES, name) || !bit(a) || (name !== 'NOT' && !bit(b))) return null;
    return GATES[name](a, b);
  }
  // the same gate built from NAND gates only; `used` counts them
  function viaNand(name, a, b) {
    if (gate(name, a, b) === null) return null;
    let used = 0;
    const N = (x, y) => { used++; return 1 - (x & y); };
    const xor = () => { const m = N(a, b); return N(N(a, m), N(b, m)); };
    let y;
    if (name === 'NAND') y = N(a, b);
    else if (name === 'NOT') y = N(a, a);
    else if (name === 'AND') { const m = N(a, b); y = N(m, m); }
    else if (name === 'OR') y = N(N(a, a), N(b, b));
    else if (name === 'NOR') { const m = N(N(a, a), N(b, b)); y = N(m, m); }
    else if (name === 'XOR') y = xor();
    else { const m = xor(); y = N(m, m); }
    return { y, used };
  }

  return { E, K_EV, HC_EV_NM, MATERIALS, evToJoule, gapWavelength, intrinsic, carriers, conductivity, resistivity,
    barrierField, thermalVoltage, diodeCurrent, depletion, diodeCircuit, kneeCurrent, dynamicResistance, seriesResistor, zener,
    peak, dcAverage, rmsOut, rippleFrequency, efficiency, rectified, rectifierWave,
    alphaFromBeta, betaFromAlpha, emitterCurrent, baseCurrent, commonEmitter, gains,
    toBase, fromBase, divisionSteps, addBinary, subBinary, gate, viaNand };
});
