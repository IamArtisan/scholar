// Formulas used by the How Wi-Fi works page's labs and examples, checked by tests/wifi.test.mjs.
// Pure functions. SI units unless the name says otherwise; powers are in dBm or mW, losses in dB,
// link rates in Mbps. Wall losses are rough typical values, not measurements.
// Works in the browser (window.Wifi) and in Node.
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.Wifi = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  const C = 299792458;          // speed of light, m/s
  const H_EV = 4.135667696e-15; // Planck constant, eV·s
  const PT = 20;                // transmit power used by every lab, dBm (100 mW)
  const D0 = 1;                 // the path-loss model is not used closer than this, m

  // f: the channel the labs use (channel 6 and channel 36). bw: channel width in MHz.
  // rates: one-stream link rates with an 800 ns guard interval, each with the minimum receive power (dBm)
  // the 802.11n (20 MHz) and 802.11ac (80 MHz) standards ask a receiver to handle.
  const BANDS = {
    g2: { f: 2.437e9, bw: 20, rates: [[-82, 6.5], [-79, 13], [-77, 19.5], [-74, 26], [-70, 39], [-66, 52], [-65, 58.5], [-64, 65]] },
    g5: { f: 5.18e9, bw: 80, rates: [[-76, 29.3], [-73, 58.5], [-71, 87.8], [-68, 117], [-64, 175.5], [-60, 234], [-59, 263.3], [-58, 292.5], [-53, 351], [-51, 390]] }
  };
  // Approximate loss of one wall in dB.
  const WALLS = { wood: { g2: 3, g5: 5 }, brick: { g2: 9, g5: 15 }, concrete: { g2: 18, g5: 28 } };

  /* ---------- waves ---------- */
  const wavelength = f => (f > 0 ? C / f : null);
  // Photon energy E = hf in electronvolts.
  const photonEv = f => H_EV * f;

  /* ---------- power and decibels ---------- */
  const dbmToMw = dbm => Math.pow(10, dbm / 10);
  const mwToDbm = mw => (mw > 0 ? 10 * Math.log10(mw) : null);
  // How many dB a power ratio is worth.
  const ratioToDb = r => (r > 0 ? 10 * Math.log10(r) : null);
  // Inverse square: power at d2 as a fraction of the power at d1.
  const inverseSquare = (d1, d2) => (d1 > 0 && d2 > 0 ? (d1 / d2) * (d1 / d2) : null);
  // Free-space path loss, 20 log10(4πdf/c). Distances under D0 count as D0.
  const pathLoss = (d, f) => 20 * Math.log10(4 * Math.PI * Math.max(d, D0) * f / C);
  const wallLoss = (band, material, n = 1) => WALLS[material][band] * n;
  // Received power (dBm) = transmit power − path loss − walls.
  function received(band, d, walls = 0, material = 'brick', pt = PT) {
    const fspl = pathLoss(d, BANDS[band].f), wl = wallLoss(band, material, walls);
    return { fspl, walls: wl, rssi: pt - fspl - wl };
  }
  // 0 (no link) to 4 (strong), by common rules of thumb.
  const level = rssi => (rssi >= -55 ? 4 : rssi >= -67 ? 3 : rssi >= -75 ? 2 : rssi >= -82 ? 1 : 0);

  /* ---------- speed ---------- */
  // Fastest one-stream rate the received power supports, in Mbps; 0 means no link.
  function linkRate(band, rssi) {
    let r = 0;
    for (const [min, mbps] of BANDS[band].rates) if (rssi >= min) r = mbps;
    return r;
  }
  // OFDM: data subcarriers × bits per subcarrier × coding rate ÷ symbol time (µs) gives Mbps.
  const ofdmRate = (subcarriers, bits, coding, symbolUs = 4) => (symbolUs > 0 ? subcarriers * bits * coding / symbolUs : null);
  // Shannon limit for a bandwidth in MHz and a signal-to-noise ratio in dB; result in Mbps.
  const shannon = (bwMHz, snrDb) => bwMHz * Math.log2(1 + Math.pow(10, snrDb / 10));
  // Devices take turns sending the same amount of data each: everyone gets 1 / Σ(1/R).
  function shared(rates) {
    if (!rates.length || rates.some(r => !(r > 0))) return null;
    return 1 / rates.reduce((t, r) => t + 1 / r, 0);
  }

  /* ---------- 2.4 GHz channels ---------- */
  // Centre frequency in MHz of channels 1 to 13.
  const channelMHz = n => (Number.isInteger(n) && n >= 1 && n <= 13 ? 2407 + 5 * n : null);
  // Fraction of a 20 MHz channel shared by channels a and b: 1 (same) down to 0 (4 or more apart).
  const overlap = (a, b, width = 20) => Math.max(0, 1 - Math.abs(channelMHz(a) - channelMHz(b)) / width);
  // Of 1, 6 and 11, the one that shares the least with the neighbours (ties go to the lowest).
  function bestChannel(neighbours) {
    const cost = c => neighbours.reduce((t, n) => t + overlap(c, n), 0);
    return [1, 6, 11].reduce((best, c) => (cost(c) < cost(best) - 1e-9 ? c : best));
  }

  /* ---------- bits on a wave (phase-shift keying) ---------- */
  // 8 bits of an ASCII character, or null.
  function charBits(ch) {
    const code = typeof ch === 'string' && ch.length === 1 ? ch.charCodeAt(0) : -1;
    return code >= 0 && code < 128 ? code.toString(2).padStart(8, '0') : null;
  }
  // Splits bits into symbols and gives each one's phase in degrees. perSymbol: 1 (BPSK) or 2 (QPSK, Gray coded).
  function phases(bits, perSymbol) {
    const map = perSymbol === 1 ? { 0: 0, 1: 180 } : perSymbol === 2 ? { '00': 45, '01': 135, 11: 225, 10: 315 } : null;
    if (!map || bits.length % perSymbol) return null;
    const out = [];
    for (let i = 0; i < bits.length; i += perSymbol) { const b = bits.slice(i, i + perSymbol); out.push({ bits: b, phase: map[b] }); }
    return out;
  }
  // Bits per symbol for M different symbols.
  const bitsPerSymbol = M => Math.log2(M);

  /* ---------- floor plan ---------- */
  const PLAN = {
    w: 12, h: 9, // metres; y grows downwards, as on screen
    walls: [[5.1, 0, 5.1, 3.1], [5.1, 4.1, 5.1, 9], [5.1, 5.1, 6.1, 5.1], [7.1, 5.1, 12, 5.1], [9.1, 6.1, 9.1, 9], [0, 5.1, 2.1, 5.1], [3.1, 5.1, 5.1, 5.1]]
  };
  // True when the straight path p→q crosses wall [x1, y1, x2, y2]. Paths that only end on a wall or run along it don't count.
  function crosses(p, q, [x1, y1, x2, y2]) {
    const rx = q.x - p.x, ry = q.y - p.y, sx = x2 - x1, sy = y2 - y1;
    const den = rx * sy - ry * sx;
    if (Math.abs(den) < 1e-12) return false;
    const t = ((x1 - p.x) * sy - (y1 - p.y) * sx) / den, u = ((x1 - p.x) * ry - (y1 - p.y) * rx) / den;
    return t > 1e-9 && t < 1 - 1e-9 && u >= 0 && u <= 1;
  }
  const wallsBetween = (p, q, walls = PLAN.walls) => walls.filter(w => crosses(p, q, w)).length;
  function signalAt(router, q, band, material, plan = PLAN) {
    const d = Math.hypot(q.x - router.x, q.y - router.y), n = wallsBetween(router, q, plan.walls);
    return Object.assign({ d, n }, received(band, d, n, material));
  }
  // Signal at the centre of every step × step cell, and the share of cells at or above a usable level.
  function heatmap(router, band, material, step = 0.5, usable = -67, plan = PLAN) {
    const cells = [];
    for (let y = step / 2; y < plan.h; y += step) for (let x = step / 2; x < plan.w; x += step) cells.push({ x, y, rssi: signalAt(router, { x, y }, band, material, plan).rssi });
    return { cells, coverage: cells.filter(c => c.rssi >= usable).length / cells.length, worst: Math.min(...cells.map(c => c.rssi)) };
  }

  return { C, PT, D0, BANDS, WALLS, PLAN, wavelength, photonEv, dbmToMw, mwToDbm, ratioToDb, inverseSquare, pathLoss, wallLoss, received, level,
    linkRate, ofdmRate, shannon, shared, channelMHz, overlap, bestChannel, charBits, phases, bitsPerSymbol, crosses, wallsBetween, signalAt, heatmap };
});
