// Unit tests for public/assets/js/lib/wifi.js: every formula, the printed worked-example answers,
// and sweeps over each lab's control ranges for NaN / Infinity.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadBrowserScript } from './load.mjs';

const L = loadBrowserScript('public/assets/js/lib/wifi.js').Wifi;
const near = (got, want, tol = 0.01, msg = '') => assert.ok(Math.abs(got - want) <= tol, `${msg} expected ${want}, got ${got}`);
const BANDS = ['g2', 'g5'], MATS = ['wood', 'brick', 'concrete'];

test('wavelength: 12.3 cm and 5.79 cm; zero frequency has none', () => {
  near(L.wavelength(2.437e9) * 100, 12.3, 0.01);
  near(L.wavelength(5.18e9) * 100, 5.79, 0.005);
  near(L.wavelength(1e8), 3, 0.01, 'FM');
  near(L.wavelength(4.8e9), L.wavelength(2.4e9) / 2, 1e-12);
  assert.equal(L.wavelength(0), null);
});

test('photon energy is about 1e-5 eV', () => near(L.photonEv(2.437e9), 1.008e-5, 1e-8));

test('dBm and mW convert both ways', () => {
  near(L.mwToDbm(100), 20, 1e-9);
  assert.equal(L.mwToDbm(1), 0);
  near(L.dbmToMw(-67) * 1e7, 2.0, 0.01, 'worked example, 0.2 nW');
  near(L.mwToDbm(L.dbmToMw(-43.2)), -43.2, 1e-9);
  assert.equal(L.mwToDbm(0), null);
  assert.equal(L.mwToDbm(-1), null);
  // the RSSI table, in nW
  near(L.dbmToMw(-55) * 1e6, 3.16, 0.01); near(L.dbmToMw(-75) * 1e6, 0.032, 0.001); near(L.dbmToMw(-82) * 1e6, 0.0063, 0.0001);
  near(L.dbmToMw(-45) / L.dbmToMw(-90), 31623, 1, 'MCQ');
});

test('inverse square: 2 m to 6 m is 1/9, −9.54 dB; doubling is about −6 dB', () => {
  near(L.inverseSquare(2, 6), 1 / 9, 1e-12);
  near(L.ratioToDb(L.inverseSquare(2, 6)), -9.54, 0.005);
  near(L.ratioToDb(L.inverseSquare(1, 2)), -6.02, 0.005);
  near(L.ratioToDb(0.01), -20, 1e-9);
  assert.equal(L.inverseSquare(1, 0), null);
  assert.equal(L.ratioToDb(0), null);
});

test('path loss: follows the inverse square and stops at 1 m', () => {
  near(L.pathLoss(1, 2.437e9), 40.18, 0.01);
  near(L.pathLoss(8, 2.437e9), 58.2, 0.05);
  near(L.pathLoss(8, 5.18e9), 64.8, 0.05);
  near(L.pathLoss(10, 5.18e9) - L.pathLoss(5, 5.18e9), 6.02, 0.005);
  near(L.pathLoss(8, 5.18e9) - L.pathLoss(8, 2.437e9), 6.5, 0.06, '5 GHz penalty');
  assert.equal(L.pathLoss(0, 2.437e9), L.pathLoss(1, 2.437e9));
});

test('link budget worked example: 8 m and two brick walls', () => {
  near(L.received('g2', 8, 2, 'brick').rssi, -56.2, 0.05);
  near(L.received('g5', 8, 2, 'brick').rssi, -74.8, 0.05);
  assert.equal(L.wallLoss('g5', 'brick', 2), 30);
  assert.equal(L.wallLoss('g2', 'concrete', 0), 0);
  for (const m of MATS) assert.ok(L.wallLoss('g5', m) > L.wallLoss('g2', m), m);
});

test('signal levels change exactly at the printed limits', () => {
  assert.deepEqual([-55, -55.1, -67, -67.1, -75, -75.1, -82, -82.1].map(v => L.level(v)), [4, 3, 3, 2, 2, 1, 1, 0]);
});

test('OFDM rate: 65 and 390 Mbps, and every table rate comes from the formula', () => {
  near(L.ofdmRate(52, 6, 5 / 6), 65, 1e-9);
  near(L.ofdmRate(234, 8, 5 / 6), 390, 1e-9);
  assert.equal(L.ofdmRate(52, 6, 5 / 6, 0), null);
  const mcs = [[1, 1 / 2], [2, 1 / 2], [2, 3 / 4], [4, 1 / 2], [4, 3 / 4], [6, 2 / 3], [6, 3 / 4], [6, 5 / 6], [8, 3 / 4], [8, 5 / 6]];
  for (const [band, n] of [['g2', 52], ['g5', 234]])
    L.BANDS[band].rates.forEach(([, mbps], i) => near(mbps, L.ofdmRate(n, ...mcs[i]), 0.06, `${band} step ${i}`));
});

test('link rate: thresholds, no link below the lowest, never falls as signal grows', () => {
  assert.equal(L.linkRate('g2', -82), 6.5); assert.equal(L.linkRate('g2', -82.01), 0);
  assert.equal(L.linkRate('g5', -76), 29.3); assert.equal(L.linkRate('g5', -76.01), 0);
  assert.equal(L.linkRate('g2', 0), 65); assert.equal(L.linkRate('g5', 0), 390);
  for (const b of BANDS) for (let v = -100, last = 0; v <= 0; v += 0.5) { const r = L.linkRate(b, v); assert.ok(r >= last); last = r; }
});

test('claims beside the band lab hold', () => {
  const sp = (b, d, n, m) => L.linkRate(b, L.received(b, d, n, m).rssi);
  for (let d = 1; d <= 40; d++) assert.ok(sp('g5', d, 0, 'brick') > sp('g2', d, 0, 'brick'), `no walls, ${d} m`);
  assert.ok(sp('g5', 1, 2, 'brick') > sp('g2', 1, 2, 'brick'));
  assert.ok(sp('g5', 8, 2, 'brick') < sp('g2', 8, 2, 'brick'));
  assert.equal(sp('g5', 1, 2, 'concrete'), 0);
});

test('Shannon limit: 199.3 Mbps at 20 MHz and 30 dB; proportional to bandwidth', () => {
  near(L.shannon(20, 30), 199.3, 0.05);
  near(L.shannon(80, 30), 4 * L.shannon(20, 30), 1e-9);
  near(L.shannon(20, 0), 20, 1e-9);
});

test('shared airtime: 5.91, 32.5 and 20 Mbps', () => {
  near(L.shared([65, 6.5]), 5.91, 0.005);
  near(L.shared([65, 65]), 32.5, 1e-9);
  near(L.shared([60, 30]), 20, 1e-9);
  assert.equal(L.shared([65]), 65);
  assert.equal(L.shared([]), null);
  assert.equal(L.shared([65, 0]), null);
});

test('channels: centre frequencies, overlap, best choice', () => {
  assert.deepEqual([1, 3, 6, 11, 13].map(n => L.channelMHz(n)), [2412, 2422, 2437, 2462, 2472]);
  for (const bad of [0, 14, 2.5]) assert.equal(L.channelMHz(bad), null);
  assert.equal(L.overlap(3, 6), 0.25);
  assert.equal(L.overlap(6, 6), 1);
  assert.equal(L.overlap(1, 5), 0);
  assert.equal(L.overlap(1, 6) + L.overlap(6, 11) + L.overlap(1, 11), 0);
  assert.equal(L.bestChannel([1, 6]), 11);
  assert.equal(L.bestChannel([6, 11]), 1);
  assert.equal(L.bestChannel([1, 11]), 6);
  assert.equal(L.bestChannel([]), 1);
  for (let a = 1; a <= 13; a++) for (let b = 1; b <= 13; b++) {
    const o = L.overlap(a, b);
    assert.ok(o >= 0 && o <= 1 && o === L.overlap(b, a));
    assert.ok([1, 6, 11].includes(L.bestChannel([a, b])));
  }
});

test('letters become bits and phases, and the bits can be read back', () => {
  assert.equal(L.charBits('W'), '01010111');
  assert.equal(L.charBits('ক'), null);
  assert.equal(L.charBits(''), null);
  assert.deepEqual(L.phases('01', 1), [{ bits: '0', phase: 0 }, { bits: '1', phase: 180 }]);
  assert.deepEqual(L.phases('00011110', 2).map(q => q.phase), [45, 135, 225, 315]);
  assert.equal(L.phases('010', 2), null);
  assert.equal(L.phases('01', 3), null);
  for (let c = 65; c <= 90; c++) for (const per of [1, 2]) {
    const bits = L.charBits(String.fromCharCode(c)), s = L.phases(bits, per);
    assert.equal(s.length, 8 / per);
    assert.equal(s.map(q => q.bits).join(''), bits);
    s.forEach(q => assert.ok(Number.isFinite(q.phase)));
  }
  assert.equal(L.bitsPerSymbol(64), 6);
  assert.equal(L.bitsPerSymbol(256), 8);
});

test('wall crossing: through, past, touching, along', () => {
  const wall = [5, 0, 5, 3];
  assert.equal(L.crosses({ x: 0, y: 1 }, { x: 9, y: 1 }, wall), true);
  assert.equal(L.crosses({ x: 0, y: 4 }, { x: 9, y: 4 }, wall), false);
  assert.equal(L.crosses({ x: 0, y: 1 }, { x: 5, y: 1 }, wall), false, 'ends on the wall');
  assert.equal(L.crosses({ x: 5, y: 0 }, { x: 5, y: 3 }, wall), false, 'runs along it');
  assert.equal(L.crosses({ x: 2, y: 2 }, { x: 2, y: 2 }, wall), false, 'same point');
  // through the living-room doorway, then through the wall beside it
  assert.equal(L.wallsBetween({ x: 4, y: 3.5 }, { x: 6, y: 3.5 }), 0);
  assert.equal(L.wallsBetween({ x: 4, y: 2 }, { x: 6, y: 2 }), 1);
});

test('floor plan: the centre preset beats the corner preset for every band and wall', () => {
  for (const b of BANDS) for (const m of MATS) {
    const corner = L.heatmap({ x: 0.75, y: 0.75 }, b, m), mid = L.heatmap({ x: 5.5, y: 3.75 }, b, m);
    assert.equal(corner.cells.length, 432);
    assert.ok(mid.coverage >= corner.coverage, `${b} ${m}`);
    assert.ok(mid.worst > corner.worst, `${b} ${m}`);
  }
  assert.ok(L.heatmap({ x: 5.5, y: 3.75 }, 'g5', 'concrete').coverage > L.heatmap({ x: 0.75, y: 0.75 }, 'g5', 'concrete').coverage + 0.3);
});

test('hero and band-lab sweep: distance 1–40 m, 0–4 walls', () => {
  for (const b of BANDS) for (const m of MATS) for (let n = 0; n <= 4; n++) {
    let last = Infinity;
    for (let d = 1; d <= 40; d += 0.5) {
      const s = L.received(b, d, n, m);
      for (const v of [s.fspl, s.walls, s.rssi, L.dbmToMw(s.rssi), L.linkRate(b, s.rssi)]) assert.ok(Number.isFinite(v));
      assert.ok(s.rssi < last); last = s.rssi;
    }
  }
});

test('floor-plan sweep: router anywhere it can be dragged', () => {
  for (let x = 0.25; x <= 11.75; x += 1.25) for (let y = 0.25; y <= 8.75; y += 1.25) for (const b of BANDS) for (const m of MATS) {
    const h = L.heatmap({ x, y }, b, m);
    assert.ok(h.coverage >= 0 && h.coverage <= 1 && Number.isFinite(h.worst));
    h.cells.forEach(c => assert.ok(Number.isFinite(c.rssi)));
    const at = L.signalAt({ x, y }, { x, y }, b, m);
    assert.ok(at.d === 0 && at.n === 0 && Number.isFinite(at.rssi), 'phone on the router');
  }
});
