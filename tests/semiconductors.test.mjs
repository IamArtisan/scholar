// Unit tests for public/assets/js/lib/semiconductors.js: every formula, the printed worked-example answers,
// and sweeps over each lab's slider ranges for NaN / Infinity.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadBrowserScript } from './load.mjs';

const L = loadBrowserScript('public/assets/js/lib/semiconductors.js').Semiconductors;
const { si, ge } = L.MATERIALS;
const PI = Math.PI;
const near = (got, want, tol = 0.01, msg = '') => assert.ok(typeof got === 'number' && Math.abs(got - want) <= tol, `${msg} expected ${want}, got ${got}`);
const finite = (v, where) => assert.ok(Number.isFinite(v), `${where} = ${v}`);
const range = (a, b, s) => { const out = []; for (let x = a; x <= b + 1e-9; x += s) out.push(+x.toFixed(6)); return out; };

test('band gap: joules and wavelength', () => {
  near(L.evToJoule(1.1) * 1e19, 1.76, 1e-9);      // worked example
  near(L.gapWavelength(1.1), 1127, 0.5);          // worked example
  near(L.gapWavelength(1.9), 652.6, 0.05);        // LED example
  for (const bad of [0, -1, NaN, Infinity]) assert.equal(L.gapWavelength(bad), null);
});

test('intrinsic carriers against temperature', () => {
  near(L.intrinsic('si', 300) / 1.5e16, 1, 1e-12);
  near(L.intrinsic('ge', 300) / 2.4e19, 1, 1e-12);
  assert.equal(L.intrinsic('si', 0), 0);
  assert.equal(L.intrinsic('si', -5), null);
  assert.equal(L.intrinsic('metal', 300), null);
  for (const mat of ['si', 'ge', 'diamond']) {
    let last = -1;
    for (const T of range(0, 600, 10)) { const n = L.intrinsic(mat, T); finite(n, `${mat} ${T} K`); assert.ok(n >= last, `${mat} rises at ${T} K`); last = n; }
  }
  // (2)^1.5 exp((Eg/2k)(1/300 − 1/600)), worked out separately
  near(L.intrinsic('si', 600) / 1.5e16 / (2 ** 1.5 * Math.exp(1.1 / (2 * 8.617e-5) / 600)), 1, 1e-9);
});

test('doping: mass action, neutrality, conductivity', () => {
  const q = L.carriers(1.5e16, 5e22, 0);          // worked example and CQ 2
  near(q.n / 5e22, 1, 1e-9); near(q.p / 4.5e9, 1, 1e-9);
  near(L.carriers(2e16, 4e21, 0).p / 1e11, 1, 1e-9); // MCQ
  const p = L.carriers(1.5e16, 0, 1e22);
  assert.ok(p.p > p.n); near(p.p * p.n / 2.25e32, 1, 1e-9);
  assert.deepEqual(L.carriers(1e16, 0, 0), { n: 1e16, p: 1e16 });
  assert.deepEqual(L.carriers(0, 0, 0), { n: 0, p: 0 });
  assert.equal(L.carriers(-1, 0, 0), null);
  for (const mat of ['si', 'ge']) for (const T of range(100, 600, 10)) for (const [d, a] of [[1e22, 0], [0, 1e22]]) {
    const ni = L.intrinsic(mat, T), c = L.carriers(ni, d, a);
    finite(c.n, 'n'); finite(c.p, 'p');
    near((c.n - c.p) / (d - a), 1, 1e-6, 'neutral'); near(c.n * c.p / (ni * ni), 1, 1e-6, 'np');
  }
  const before = L.conductivity(1.5e16, 1.5e16, 0.135, 0.048), after = L.conductivity(q.n, q.p, 0.135, 0.048);
  near(before * 1e4, 4.392, 0.001); near(after, 1080, 0.01);
  near(after / before / 1e6, 2.46, 0.005);        // CQ 2
  near(L.resistivity(before), 2277, 0.5);
  assert.equal(L.resistivity(0), null);
  assert.equal(L.conductivity(-1, 0, 1, 1), null);
});

test('junction field, thermal voltage, depletion width', () => {
  near(L.barrierField(0.7, 0.5e-6) / 1e6, 1.4, 1e-9); // worked example
  assert.equal(L.barrierField(0.7, 0), null);
  near(L.thermalVoltage(300), 0.02585, 1e-5);
  near(L.thermalVoltage(300) * Math.LN10, 0.0595, 1e-4); // worked example
  assert.equal(L.depletion(0, 0.7), 1);
  assert.equal(L.depletion(0.7, 0.7), 0);
  assert.equal(L.depletion(5, 0.7), 0);
  assert.ok(L.depletion(-5, 0.7) > 2);
  assert.equal(L.depletion(1, 0), null);
});

test('diode equation', () => {
  assert.equal(L.diodeCurrent(0, si.is, 300), 0);
  near(L.diodeCurrent(-5, ge.is, 300) / ge.is, -1, 1e-9);  // reverse saturation: −0.1 µA in the lab
  near(ge.is * 1e6, 0.1, 1e-12); near(si.is / 2e-14, 1, 1e-12);
  const v = 0.6;
  near(L.diodeCurrent(v + 0.05952, si.is, 300) / L.diodeCurrent(v, si.is, 300), 10, 0.01);
  finite(L.diodeCurrent(1e6, si.is, 300), 'huge forward voltage');
  assert.equal(L.diodeCurrent(1, si.is, 0), null);
  assert.equal(L.diodeCurrent(NaN, si.is, 300), null);
});

test('diode lab: the operating point satisfies both the diode and the loop', () => {
  for (const m of [si, ge]) for (const E of range(-6, 6, 0.1)) for (const R of range(100, 1000, 50)) {
    const q = L.diodeCircuit(E, R, m.is, 300);
    finite(q.v, 'v'); finite(q.i, 'i');
    near(q.v + q.i * R, E, 1e-9);
    near(q.i, L.diodeCurrent(q.v, m.is, 300), Math.max(1e-9, Math.abs(q.i) * 1e-6));
    if (E < 0) assert.ok(q.v < 0 && q.v >= E); else assert.ok(q.v >= 0 && q.v < 0.8);
  }
  assert.equal(L.diodeCircuit(0, 300, si.is, 300).i, 0);
  near(L.diodeCircuit(5, 430, si.is, 300).v, 0.7, 0.01);   // knee voltages the page quotes, at about 10 mA
  near(L.diodeCircuit(5, 470, ge.is, 300).v, 0.3, 0.01);
  assert.equal(L.diodeCircuit(5, 0, si.is, 300), null);
});

test('textbook diode model, dynamic resistance, series resistor', () => {
  near(L.kneeCurrent(6, 530, 0.7), 0.01, 1e-12);   // worked example
  near(L.kneeCurrent(9, 1000, 0.7) * 1e3, 8.3, 1e-9); // MCQ
  assert.equal(L.kneeCurrent(-6, 530, 0.7), 0);
  assert.equal(L.kneeCurrent(0.5, 530, 0.7), 0);
  assert.equal(L.kneeCurrent(6, 0, 0.7), null);
  near(L.dynamicResistance(0.05, 0.01), 5, 1e-9);  // worked example
  near(L.dynamicResistance(0.1, 0.02), 5, 1e-9);   // MCQ
  assert.equal(L.dynamicResistance(0.1, 0), null);
  near(L.seriesResistor(5, 2, 0.015), 200, 1e-9);  // LED example
  assert.equal(L.seriesResistor(1, 2, 0.015), null);
  assert.equal(L.seriesResistor(5, 2, 0), null);
});

test('Zener regulator', () => {
  const z = L.zener(12, 320, 1120, 5.6);           // worked example
  assert.ok(z.on); near(z.i, 0.02, 1e-12); near(z.il, 0.005, 1e-12); near(z.iz, 0.015, 1e-12);
  near(12 * 1120 / 1440, 9.33, 0.005);
  const off = L.zener(5, 320, 1120, 5.6);
  assert.equal(off.on, false); assert.equal(off.iz, 0); near(off.vout, 5 * 1120 / 1440, 1e-12);
  assert.equal(L.zener(0, 320, 1120, 5.6).vout, 0);
  assert.equal(L.zener(12, 0, 1120, 5.6), null);
  for (const v of range(0, 20, 0.5)) assert.ok(L.zener(v, 320, 1120, 5.6).iz >= 0);
});

test('rectifier formulas', () => {
  const vm = L.peak(22);
  near(vm, 31.11, 0.005); near(L.dcAverage(vm, false), 9.90, 0.005); near(L.dcAverage(vm, true), 19.81, 0.005); // worked example
  near(L.dcAverage(15, false), 4.77, 0.005); near(L.dcAverage(15, true), 9.55, 0.005); // CQ 1
  near(L.dcAverage(31.4, false), 10, 0.01);        // MCQ
  near(L.rmsOut(10, false), 5, 1e-12); near(L.rmsOut(10, true), 7.071, 0.001);
  near(L.efficiency(false, 0, 1000) * 100, 40.5, 0.05); near(L.efficiency(true, 0, 1000) * 100, 81.1, 0.05);
  near(L.efficiency(false, 20, 980), 0.397, 0.0005); // worked example
  near(L.efficiency(false, 0, 1), (L.dcAverage(7, false) / L.rmsOut(7, false)) ** 2, 1e-12); // P_dc / P_ac
  near(L.efficiency(true, 0, 1), (L.dcAverage(7, true) / L.rmsOut(7, true)) ** 2, 1e-12);
  assert.equal(L.rippleFrequency(50, false), 50); assert.equal(L.rippleFrequency(50, true), 100);
  assert.equal(L.efficiency(true, 0, 0), null); assert.equal(L.dcAverage(-1, true), null);
});

test('rectifier lab waveform', () => {
  const base = { f: 50, rl: 1000, cycles: 2, n: 400 };
  near(L.rectifierWave({ ...base, vm: 10, c: 0, full: false, drop: 0 }).dc, 10 / PI, 0.001);
  near(L.rectifierWave({ ...base, vm: 10, c: 0, full: true, drop: 0 }).dc, 20 / PI, 0.001);
  for (const vm of range(1, 20, 0.5)) for (const c of [0, 10e-6, 100e-6, 470e-6]) for (const full of [false, true]) for (const si07 of [false, true]) {
    const drop = si07 ? (full ? 1.4 : 0.7) : 0, w = L.rectifierWave({ ...base, vm, c, full, drop }), top = Math.max(0, vm - drop);
    assert.equal(w.vout.length, 801);
    w.vout.forEach(v => { finite(v, 'vout'); assert.ok(v >= 0 && v <= top + 1e-9); });
    finite(w.dc, 'dc'); assert.ok(w.ripple >= 0 && w.ripple <= top + 1e-9);
    near(w.vout[0], w.vout[400], 1e-6 + top * 1e-3, 'steady state repeats'); 
  }
  const a = c => L.rectifierWave({ ...base, vm: 10, c, full: false, drop: 0 });
  assert.ok(a(470e-6).ripple < a(100e-6).ripple && a(100e-6).ripple < a(0).ripple);
  assert.ok(a(470e-6).dc > a(0).dc);
  assert.ok(L.rectifierWave({ ...base, vm: 10, c: 100e-6, full: true, drop: 0 }).ripple < a(100e-6).ripple);
  assert.equal(L.rectifierWave({ ...base, vm: 1, c: 0, full: true, drop: 1.4 }).dc, 0); // too small to open two diodes
  assert.equal(L.rectifierWave({ ...base, rl: 0, vm: 10, c: 0, full: true, drop: 0 }), null);
});

test('transistor currents and gains', () => {
  near(L.emitterCurrent(0.05, 4.95), 5, 1e-12);
  near(L.betaFromAlpha(0.99), 99, 1e-9);           // worked example
  near(L.betaFromAlpha(0.98), 49, 1e-9);           // MCQ
  near(L.alphaFromBeta(120), 0.992, 0.0005);       // worked example
  near((4.4e-3 - 2e-3) / (40e-6 - 20e-6), 120, 1e-9);
  assert.equal(L.betaFromAlpha(1), null);
  assert.equal(L.alphaFromBeta(0), 0);
  for (const b of range(50, 200, 10)) near(L.betaFromAlpha(L.alphaFromBeta(b)), b, 1e-6);
  near(L.baseCurrent(5, 0.7, 43e3) * 1e6, 100, 1e-9); // worked example
  assert.equal(L.baseCurrent(0.3, 0.7, 43e3), 0);
  assert.equal(L.baseCurrent(5, 0.7, 0), null);
  const g = L.gains(100, 5000, 1000);
  near(g.voltage, 500, 1e-9); near(g.power, 5e4, 1e-6); // worked example
  assert.equal(L.gains(100, 5000, 0), null);
});

test('common-emitter lab: regions and load line', () => {
  let q = L.commonEmitter(30e-6, 100, 12, 2000, 0.2); // worked example
  assert.equal(q.region, 'active'); near(q.ic * 1e3, 3, 1e-9); near(q.vce, 6, 1e-9);
  q = L.commonEmitter(100e-6, 100, 12, 2000, 0.2);
  assert.equal(q.region, 'saturation'); near(q.ic * 1e3, 5.9, 1e-9); near(q.vce, 0.2, 1e-9);
  q = L.commonEmitter(20e-6, 100, 10, 2000, 0.2); near(q.vce, 6, 1e-9);     // CQ 3
  q = L.commonEmitter(60e-6, 100, 10, 2000, 0.2); assert.equal(q.region, 'saturation'); near(q.max * 1e3, 4.9, 1e-9); near(q.max / 100 * 1e6, 49, 1e-9);
  near(9 - 2e-3 * 3000, 3, 1e-9);                  // MCQ
  assert.deepEqual([L.commonEmitter(0, 100, 12, 2000, 0.2).region, L.commonEmitter(0, 100, 12, 2000, 0.2).vce], ['cutoff', 12]);
  for (const ib of range(0, 140, 1)) for (const beta of range(50, 200, 10)) for (const rk of range(1, 5, 0.5)) {
    const s = L.commonEmitter(ib * 1e-6, beta, 12, rk * 1e3, 0.2);
    finite(s.ic, 'ic'); assert.ok(s.vce >= 0.2 - 1e-9 && s.vce <= 12);
    near(s.vce + s.ic * rk * 1e3, 12, 1e-9); near(s.ie, s.ic + ib * 1e-6, 1e-15);
  }
  assert.equal(L.commonEmitter(-1e-6, 100, 12, 2000, 0.2), null);
  assert.equal(L.commonEmitter(1e-6, 100, 12, 0, 0.2), null);
});

test('number systems', () => {
  assert.deepEqual([L.toBase(45, 2), L.toBase(45, 8), L.toBase(45, 16)], ['101101', '55', '2D']); // worked example
  assert.equal(L.divisionSteps(45, 2).map(r => r[2]).join(''), '101101'); // reads the same both ways; order is checked below
  assert.equal(L.fromBase('1101.101', 2), 13.625); assert.equal(L.fromBase('A7', 16), 167);
  assert.equal(L.fromBase('1101', 2), 13); assert.equal(L.fromBase('2f', 16), 47); // MCQ
  assert.equal(L.toBase(0.625, 2, 8), '0.101'); assert.equal(L.toBase(0, 2), '0');
  assert.equal(L.fromBase('102', 2), null); assert.equal(L.fromBase('', 2), null); assert.equal(L.fromBase('1', 1), null);
  assert.equal(L.toBase(-1, 2), null); assert.equal(L.toBase(5, 17), null);
  for (const n of range(0, 255, 1)) for (const b of [2, 8, 16]) {
    assert.equal(L.fromBase(L.toBase(n, b), b), n);
    assert.equal(L.divisionSteps(n, b).map(r => r[2]).reverse().join(''), L.toBase(n, b));
  }
  assert.equal(L.addBinary('1011', '1101'), '11000'); assert.equal(L.subBinary('11010', '1011'), '1111'); // worked example
  assert.equal(L.subBinary('1', '10'), null); assert.equal(L.addBinary('12', '1'), null);
});

test('logic gates, De Morgan, NAND-only versions', () => {
  const T = { OR: '0111', AND: '0001', NOR: '1000', NAND: '1110', XOR: '0110', XNOR: '1001' };
  const all = [[0, 0], [0, 1], [1, 0], [1, 1]];
  for (const [g, y] of Object.entries(T)) assert.equal(all.map(q => L.gate(g, ...q)).join(''), y, g);
  assert.equal(L.gate('NOT', 0), 1); assert.equal(L.gate('NOT', 1), 0);
  assert.equal(L.gate('MAYBE', 0, 1), null); assert.equal(L.gate('AND', 2, 1), null); assert.equal(L.gate('AND', 1), null);
  const not = a => L.gate('NOT', a);
  for (const [a, b] of all) {
    assert.equal(L.gate('NOR', a, b), L.gate('AND', not(a), not(b)));
    assert.equal(L.gate('NAND', a, b), L.gate('OR', not(a), not(b)));
    assert.equal(L.gate('AND', L.gate('OR', a, b), L.gate('NAND', a, b)), L.gate('XOR', a, b)); // worked example
    for (const g of [...Object.keys(T), 'NOT']) assert.equal(L.viaNand(g, a, b).y, L.gate(g, a, b), g);
  }
  const used = g => L.viaNand(g, 1, 0).used;
  assert.deepEqual(['NAND', 'NOT', 'AND', 'OR', 'NOR', 'XOR', 'XNOR'].map(used), [1, 1, 2, 3, 4, 4, 5]); // XOR = 4 in CQ 4
});
