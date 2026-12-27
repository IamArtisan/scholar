// Unit tests for public/assets/js/lib/ict-network.js: every formula, invalid/boundary inputs,
// printed worked-example & CQ numbers, and full sweeps over every lab's controls.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadBrowserScript } from './load.mjs';

const L = loadBrowserScript('public/assets/js/lib/ict-network.js').IctNetwork;

const approx = (a, b, eps = 1e-6) => assert.ok(Math.abs(a - b) <= eps, `expected ${a} ≈ ${b}`);

test('unit conversions and invalid inputs', () => {
  assert.equal(L.bytesToBits(0), 0);
  assert.equal(L.bytesToBits(10), 80);
  assert.equal(L.kbToBits(25), 200000);
  assert.equal(L.mbToBits(1), 8e6);
  assert.equal(L.bytesToBits(-1), null);
  assert.equal(L.kbToBits(NaN), null);
  assert.equal(L.mbToBits(Infinity), null);
  assert.equal(L.mbToBits('5'), null);
});

test('transferTime: normal, boundary, and invalid inputs', () => {
  // Worked example 1: 150 MB file at 25 Mbps -> 48 s
  const r1 = L.transferTime(150, 25);
  assert.equal(r1.bits, 1.2e9);
  approx(r1.seconds, 48);
  assert.equal(r1.minutes, 0);
  approx(r1.remSeconds, 48);

  // 750 MB at 50 Mbps -> 120 s = 2 min 0 s
  const r2 = L.transferTime(750, 50);
  approx(r2.seconds, 120);
  assert.equal(r2.minutes, 2);
  approx(r2.remSeconds, 0);

  // MCQ 2: 50 MB at 20 Mbps -> 20 s
  approx(L.transferTime(50, 20).seconds, 20);

  // Invalid inputs
  assert.equal(L.transferTime(0, 10), null);
  assert.equal(L.transferTime(10, 0), null);
  assert.equal(L.transferTime(-5, 10), null);
  assert.equal(L.transferTime(10, NaN), null);
});

test('bandwidthCategory boundaries', () => {
  assert.equal(L.bandwidthCategory(45).code, 'narrowband');
  assert.equal(L.bandwidthCategory(300).code, 'narrowband');
  assert.equal(L.bandwidthCategory(301).code, 'voiceband');
  assert.equal(L.bandwidthCategory(9600).code, 'voiceband');
  assert.equal(L.bandwidthCategory(56000).code, 'midband');
  assert.equal(L.bandwidthCategory(1e6).code, 'broadband');
  assert.equal(L.bandwidthCategory(0), null);
  assert.equal(L.bandwidthCategory(-10), null);
});

test('networkPerformance and delay formulas (worked examples & CQ numbers)', () => {
  // Worked example 6: 25 KB file, min 2 s, actual 5 s -> BW = 100 kbps, throughput = 40 kbps, util = 40%
  const p1 = L.networkPerformance(25, 2, 5);
  assert.equal(p1.bits, 200000);
  approx(p1.bandwidthBps, 100000);
  approx(p1.throughputBps, 40000);
  approx(p1.bandwidthKbps, 100);
  approx(p1.throughputKbps, 40);
  approx(p1.utilizationPct, 40);

  // CQ 2: 60 KB file, min 4 s -> BW = 120 kbps; actual 15 s -> throughput = 32 kbps
  const p2 = L.networkPerformance(60, 4, 15);
  assert.equal(p2.bits, 480000);
  approx(p2.bandwidthKbps, 120);
  approx(p2.throughputKbps, 32);

  // Invalid: actualTime < minTime
  assert.equal(L.networkPerformance(10, 5, 3), null);
  assert.equal(L.networkPerformance(0, 2, 4), null);

  // Delay & propagation: Dhaka-Chattogram 250 km fibre at 200,000 km/s -> 1.25 ms
  approx(L.propagationDelayMs(250), 1.25);
  approx(L.totalDelay(12, 1.25, 0.75, 6), 20);
  assert.equal(L.propagationDelayMs(-1), null);
  assert.equal(L.totalDelay(1, -1, 1, 1), null);
});

test('asyncEfficiency and syncEfficiency: normal, boundary, and worked examples', () => {
  // Worked example 3: 50 chars, 1 start + 1 stop -> 400 useful / 500 total = 80%
  const a1 = L.asyncEfficiency(50, 8, 1, 1);
  assert.equal(a1.usefulBits, 400);
  assert.equal(a1.overheadBits, 100);
  assert.equal(a1.totalBits, 500);
  approx(a1.efficiencyPct, 80);

  // 1 start + 2 stop -> 8/11 = 72.727272...%
  const a2 = L.asyncEfficiency(50, 8, 1, 2);
  assert.equal(a2.totalBits, 550);
  approx(a2.efficiencyPct, (400 / 550) * 100);

  // Worked example 4: Sync 100 chars, 16-bit header + 16-bit trailer -> 800 / 832 = 96.153846%
  const s1 = L.syncEfficiency(100, 8, 16, 16, 100);
  assert.equal(s1.blocks, 1);
  assert.equal(s1.usefulBits, 800);
  assert.equal(s1.overheadBits, 32);
  assert.equal(s1.totalBits, 832);
  approx(s1.efficiencyPct, (800 / 832) * 100);

  // Edge case n = 1: sync has lower efficiency than async!
  const aSmall = L.asyncEfficiency(1, 8, 1, 1);
  const sSmall = L.syncEfficiency(1, 8, 16, 16, 100);
  approx(aSmall.efficiencyPct, 80);
  approx(sSmall.efficiencyPct, 20);
  assert.ok(aSmall.efficiencyPct > sSmall.efficiencyPct);

  // Multi-block sync: 250 chars -> 3 blocks of 100 -> 2000 / 2096
  const sMulti = L.syncEfficiency(250, 8, 16, 16, 100);
  assert.equal(sMulti.blocks, 3);
  assert.equal(sMulti.totalBits, 2096);
  approx(sMulti.efficiencyPct, (2000 / 2096) * 100);

  // CQ 1: 120 chars async (1 start + 1 stop -> 80%) vs sync (blockChars=100 -> 2 blocks, 960/1024 = 93.75%)
  const cq1Async = L.asyncEfficiency(120, 8, 1, 1);
  assert.equal(cq1Async.usefulBits, 960);
  assert.equal(cq1Async.totalBits, 1200);
  approx(cq1Async.efficiencyPct, 80);
  const cq1Sync = L.syncEfficiency(120, 8, 16, 16, 100);
  assert.equal(cq1Sync.blocks, 2);
  assert.equal(cq1Sync.totalBits, 1024);
  approx(cq1Sync.efficiencyPct, 93.75);

  // Invalid inputs
  assert.equal(L.asyncEfficiency(0), null);
  assert.equal(L.asyncEfficiency(1.5), null);
  assert.equal(L.syncEfficiency(-3), null);
  assert.equal(L.syncEfficiency(10, 8, 16, 16, 0), null);
});

test('hookRoute: primary path, backup rerouting, and total disconnect', () => {
  const intact = L.hookRoute([]);
  assert.equal(intact.delivered, true);
  assert.equal(intact.isBackup, false);
  assert.equal(intact.latencyMs, 42);
  assert.deepEqual(intact.path, ['dhaka', 'tower1', 'isp', 'fibre', 'tower2', 'village']);

  // Cut main backbone isp-fibre -> reroutes via tower1-fibre (5 + 28 + 9 + 6 = 48 ms)
  const cutBackbone = L.hookRoute(['isp-fibre']);
  assert.equal(cutBackbone.delivered, true);
  assert.equal(cutBackbone.isBackup, true);
  assert.equal(cutBackbone.latencyMs, 48);

  // Cut both isp-fibre and tower1-fibre -> reroutes via isp-tower2 (5 + 8 + 32 + 6 = 51 ms)
  const cutTwo = L.hookRoute(['isp-fibre', 'tower1-fibre']);
  assert.equal(cutTwo.delivered, true);
  assert.equal(cutTwo.isBackup, true);
  assert.equal(cutTwo.latencyMs, 51);

  // Cut last-mile link -> not delivered
  const cutLastMile = L.hookRoute(['tower2-village']);
  assert.equal(cutLastMile.delivered, false);
  assert.equal(cutLastMile.latencyMs, null);

  assert.equal(L.hookRoute('invalid'), null);
});

test('simulateDevice: hub, switch, router across LAN-A and LAN-B', () => {
  const hubSame = L.simulateDevice('hub', 'PC-1', 'PC-3');
  assert.equal(hubSame.reachable, true);
  assert.equal(hubSame.broadcast, true);
  assert.equal(hubSame.copiesCount, 3);
  assert.deepEqual(hubSame.deliveredTo, ['PC-3']);

  const hubCross = L.simulateDevice('hub', 'PC-1', 'Server');
  assert.equal(hubCross.reachable, false);

  const swSame = L.simulateDevice('switch', 'PC-1', 'PC-3');
  assert.equal(swSame.reachable, true);
  assert.equal(swSame.broadcast, false);
  assert.equal(swSame.copiesCount, 1);
  assert.deepEqual(swSame.copiesSentTo, ['PC-3']);

  const swCross = L.simulateDevice('switch', 'PC-1', 'Server');
  assert.equal(swCross.reachable, false);
  assert.equal(swCross.copiesCount, 0);

  const rtCross = L.simulateDevice('router', 'PC-1', 'Server');
  assert.equal(rtCross.reachable, true);
  assert.equal(rtCross.crossNetwork, true);
  assert.equal(rtCross.copiesCount, 1);

  // Invalid
  assert.equal(L.simulateDevice('bridge', 'PC-1', 'PC-2'), null);
  assert.equal(L.simulateDevice('hub', 'PC-1', 'PC-1'), null);
  assert.equal(L.simulateDevice('router', 'Server', 'PC-1'), null);
});

test('meshLinks, meshPortsPerNode, and topology fault analysis', () => {
  // Edge case n = 1
  assert.equal(L.meshLinks(1), 0);
  assert.equal(L.meshPortsPerNode(1), 0);
  // CQ 3: n = 5 -> 10 cables, 4 ports; n = 30 -> 435 cables
  assert.equal(L.meshLinks(5), 10);
  assert.equal(L.meshPortsPerNode(5), 4);
  assert.equal(L.meshLinks(30), 435);
  // Worked example 7: n = 6 -> 15 cables; adding 1 more (n = 7) -> 21 cables (+6 cables)
  assert.equal(L.meshLinks(6), 15);
  assert.equal(L.meshLinks(7), 21);
  assert.equal(L.meshLinks(8), 28);
  assert.equal(L.meshLinks(0), null);
  assert.equal(L.meshLinks(-2), null);

  // Ring with 1 cut breaks unidirectional ring
  const ringCut = L.analyzeTopology('ring', 5, [], ['e-1-2']);
  assert.equal(ringCut.statusCode, 'ring-broken');
  assert.equal(ringCut.communicatingPairs, 0);

  // Star with centre down isolates all
  const starDown = L.analyzeTopology('star', 6, ['SW'], []);
  assert.equal(starDown.statusCode, 'down');
  assert.equal(starDown.communicatingPairs, 0);

  // Star with 1 PC down leaves remaining 5 connected (10 pairs)
  const starOnePc = L.analyzeTopology('star', 6, ['PC-2'], []);
  assert.equal(starOnePc.statusCode, 'partial');
  assert.equal(starOnePc.communicatingPairs, 10);

  // Bus with backbone down -> whole network down
  const busDown = L.analyzeTopology('bus', 5, [], ['backbone']);
  assert.equal(busDown.statusCode, 'backbone-down');
  assert.equal(busDown.communicatingPairs, 0);

  // Bus with 1 drop cable cut -> other 4 stay connected (6 pairs)
  const busDrop = L.analyzeTopology('bus', 5, [], ['drop-3']);
  assert.equal(busDrop.statusCode, 'partial');
  assert.equal(busDrop.communicatingPairs, 6);

  // Mesh with 1 link cut still fully connected for n >= 3
  const meshCut = L.analyzeTopology('mesh', 5, [], ['e-1-2']);
  assert.equal(meshCut.allConnected, true);
  assert.equal(meshCut.communicatingPairs, 10);

  // Hybrid with bridge cut -> two isolated sub-networks
  const hybCut = L.analyzeTopology('hybrid', 6, [], ['e-bridge']);
  assert.equal(hybCut.statusCode, 'partial');
  assert.ok(hybCut.communicatingPairs > 0 && hybCut.communicatingPairs < 15);

  assert.equal(L.analyzeTopology('unknown', 5), null);
  assert.equal(L.analyzeTopology('star', 2), null);
  assert.equal(L.analyzeTopology('star', 9), null);
});

test('osiStep: all 15 steps (0..14) and invalid bounds', () => {
  assert.equal(L.OSI_LAYERS.length, 7);
  const s0 = L.osiStep(0);
  assert.equal(s0.phase, 'start');
  assert.equal(s0.activeHeaders.length, 0);

  const s7 = L.osiStep(7);
  assert.equal(s7.phase, 'transmit');
  assert.equal(s7.layerNumber, 1);
  assert.equal(s7.activeHeaders.length, 7);

  const s14 = L.osiStep(14);
  assert.equal(s14.phase, 'done');
  assert.equal(s14.layerNumber, 7);
  assert.equal(s14.activeHeaders.length, 0);

  for (let i = 0; i <= 14; i++) {
    const st = L.osiStep(i);
    assert.ok(st && st.layer && typeof st.directionBn === 'string');
  }
  assert.equal(L.osiStep(-1), null);
  assert.equal(L.osiStep(15), null);
  assert.equal(L.osiStep(2.5), null);
});

test('full lab slider sweeps produce zero NaN, Infinity, or undefined', () => {
  // Transfer time sweep: 1..1000 MB x sampled speeds 1..1000 Mbps
  for (const mb of [1, 5, 25, 100, 250, 500, 1000]) {
    for (const mbps of [1, 5, 10, 25, 100, 500, 1000]) {
      const r = L.transferTime(mb, mbps);
      assert.ok(r && Number.isFinite(r.seconds) && Number.isFinite(r.bits) && r.seconds > 0);
    }
  }

  // Async vs Sync sweep: 1..100 chars, 1 and 2 stop bits
  for (let c = 1; c <= 100; c++) {
    for (const stop of [1, 2]) {
      const a = L.asyncEfficiency(c, 8, 1, stop);
      assert.ok(a && Number.isFinite(a.efficiencyPct) && a.efficiencyPct > 0 && a.efficiencyPct < 100);
    }
    const s = L.syncEfficiency(c, 8, 16, 16, 100);
    assert.ok(s && Number.isFinite(s.efficiencyPct) && s.efficiencyPct > 0 && s.efficiencyPct < 100);
  }

  // Topology sweep: all 6 types x n=3..8, intact + single-edge cut + single-node cut
  for (const type of ['bus', 'ring', 'star', 'tree', 'mesh', 'hybrid']) {
    for (let n = 3; n <= 8; n++) {
      const g = L.topologyGraph(type, n);
      const intact = L.analyzeTopology(type, n);
      assert.equal(intact.allConnected, true);
      assert.equal(intact.communicatingPairs, (n * (n - 1)) / 2);

      for (const e of g.edges) {
        const res = L.analyzeTopology(type, n, [], [e.id]);
        assert.ok(Number.isFinite(res.communicatingPairs) && res.communicatingPairs >= 0);
      }
      for (const nd of g.nodes) {
        const res = L.analyzeTopology(type, n, [nd.id], []);
        assert.ok(Number.isFinite(res.communicatingPairs) && res.communicatingPairs >= 0);
      }
    }
  }

  // Hub/Switch/Router sweep: all devices x all sources x all valid destinations
  for (const dev of ['hub', 'switch', 'router']) {
    for (const src of ['PC-1', 'PC-2', 'PC-3', 'PC-4']) {
      for (const dst of ['PC-1', 'PC-2', 'PC-3', 'PC-4', 'Server']) {
        if (src === dst) continue;
        const r = L.simulateDevice(dev, src, dst);
        assert.ok(r && typeof r.reachable === 'boolean' && Number.isInteger(r.copiesCount));
      }
    }
  }
});
