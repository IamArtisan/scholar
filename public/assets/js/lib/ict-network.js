// Formulas and simulations for the Communication Systems and Networking chapter (HSC ICT, Chapter 2).
// Pure functions in SI networking units (1 KB = 1000 B, 1 MB = 10^6 B, 1 byte = 8 bits).
// Invalid input returns null. Works in the browser (window.IctNetwork) and in Node.
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.IctNetwork = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const BITS_PER_BYTE = 8;
  const BYTES_PER_KB = 1000;
  const BYTES_PER_MB = 1e6;
  const BYTES_PER_GB = 1e9;
  const FIBRE_SPEED_KMS = 200000; // ~2 x 10^8 m/s in silica glass fibre

  const isPos = n => typeof n === 'number' && Number.isFinite(n) && n > 0;
  const isNonNeg = n => typeof n === 'number' && Number.isFinite(n) && n >= 0;
  const isPosInt = n => Number.isSafeInteger(n) && n > 0;
  const isNonNegInt = n => Number.isSafeInteger(n) && n >= 0;

  /* ---------- bandwidth, transfer time and network performance ---------- */
  const bytesToBits = bytes => (isNonNeg(bytes) ? bytes * BITS_PER_BYTE : null);
  const kbToBits = kb => (isNonNeg(kb) ? kb * BYTES_PER_KB * BITS_PER_BYTE : null);
  const mbToBits = mb => (isNonNeg(mb) ? mb * BYTES_PER_MB * BITS_PER_BYTE : null);

  function transferTime(sizeMB, speedMbps) {
    if (!isPos(sizeMB) || !isPos(speedMbps)) return null;
    const bits = sizeMB * BYTES_PER_MB * BITS_PER_BYTE;
    const speedBps = speedMbps * 1e6;
    const seconds = (sizeMB * BITS_PER_BYTE) / speedMbps;
    const minutes = Math.floor(seconds / 60);
    const remSeconds = seconds - minutes * 60;
    return { sizeMB, speedMbps, bits, speedBps, seconds, minutes, remSeconds };
  }

  function bandwidthCategory(bps) {
    if (!isPos(bps)) return null;
    if (bps <= 300) return { code: 'narrowband', bn: 'ন্যারোব্যান্ড' };
    if (bps <= 9600) return { code: 'voiceband', bn: 'ভয়েসব্যান্ড' };
    if (bps < 1e6) return { code: 'midband', bn: 'মধ্যম ব্যান্ড' };
    return { code: 'broadband', bn: 'ব্রডব্যান্ড' };
  }

  function networkPerformance(sizeKB, minTimeSec, actualTimeSec) {
    if (!isPos(sizeKB) || !isPos(minTimeSec) || !isPos(actualTimeSec) || actualTimeSec < minTimeSec) return null;
    const bits = kbToBits(sizeKB);
    const bandwidthBps = bits / minTimeSec;
    const throughputBps = bits / actualTimeSec;
    const utilizationPct = (throughputBps / bandwidthBps) * 100;
    return {
      sizeKB,
      bits,
      bandwidthBps,
      throughputBps,
      bandwidthKbps: bandwidthBps / 1000,
      throughputKbps: throughputBps / 1000,
      utilizationPct
    };
  }

  function totalDelay(txMs, propMs, procMs, queueMs) {
    if (!isNonNeg(txMs) || !isNonNeg(propMs) || !isNonNeg(procMs) || !isNonNeg(queueMs)) return null;
    return txMs + propMs + procMs + queueMs;
  }

  function propagationDelayMs(distanceKm, speedKmPerSec = FIBRE_SPEED_KMS) {
    if (!isNonNeg(distanceKm) || !isPos(speedKmPerSec)) return null;
    return (distanceKm / speedKmPerSec) * 1000;
  }

  /* ---------- transmission efficiency: asynchronous vs synchronous ---------- */
  function asyncEfficiency(chars, dataBits = 8, startBits = 1, stopBits = 1) {
    if (!isPosInt(chars) || !isPosInt(dataBits) || !isNonNegInt(startBits) || !isNonNegInt(stopBits)) return null;
    const overheadPerChar = startBits + stopBits;
    const frameBits = dataBits + overheadPerChar;
    const usefulBits = chars * dataBits;
    const overheadBits = chars * overheadPerChar;
    const totalBits = usefulBits + overheadBits;
    const efficiencyPct = (usefulBits / totalBits) * 100;
    const overheadPct = (overheadBits / totalBits) * 100;
    return { chars, dataBits, startBits, stopBits, frameBits, usefulBits, overheadBits, totalBits, efficiencyPct, overheadPct };
  }

  function syncEfficiency(chars, dataBits = 8, headerBits = 16, trailerBits = 16, blockChars = 100) {
    if (!isPosInt(chars) || !isPosInt(dataBits) || !isNonNegInt(headerBits) || !isNonNegInt(trailerBits) || !isPosInt(blockChars)) return null;
    const blocks = Math.ceil(chars / blockChars);
    const usefulBits = chars * dataBits;
    const overheadBits = blocks * (headerBits + trailerBits);
    const totalBits = usefulBits + overheadBits;
    const efficiencyPct = (usefulBits / totalBits) * 100;
    const overheadPct = (overheadBits / totalBits) * 100;
    return { chars, blocks, blockChars, headerBits, trailerBits, usefulBits, overheadBits, totalBits, efficiencyPct, overheadPct };
  }

  /* ---------- hook lab: Dhaka to village hop-by-hop routing ---------- */
  const HOOK_NODES = [
    { id: 'dhaka', bn: 'ঢাকার ফোন', x: 52, y: 72 },
    { id: 'tower1', bn: 'ঢাকা টাওয়ার', x: 190, y: 72 },
    { id: 'isp', bn: 'আইএসপি কোর', x: 330, y: 72 },
    { id: 'fibre', bn: 'জেলা ফাইবার', x: 330, y: 222 },
    { id: 'tower2', bn: 'গ্রামের টাওয়ার', x: 190, y: 222 },
    { id: 'village', bn: 'গ্রামের ফোন', x: 52, y: 222 }
  ];

  // lx, ly, anchor, lines: where the label goes; cutAt: where the ✕ sits (the two backups cross in the middle)
  const HOOK_LINKS = [
    { id: 'dhaka-tower1', from: 'dhaka', to: 'tower1', ms: 5, label: '4G', primary: true, lx: 121, ly: 62, anchor: 'middle', lines: ['4G ৫ ms'] },
    { id: 'tower1-isp', from: 'tower1', to: 'isp', ms: 8, label: 'ফাইবার', primary: true, lx: 260, ly: 62, anchor: 'middle', lines: ['ফাইবার ৮ ms'] },
    { id: 'isp-fibre', from: 'isp', to: 'fibre', ms: 14, label: 'ব্যাকবোন', primary: true, lx: 342, ly: 143, anchor: 'start', lines: ['ব্যাকবোন', '১৪ ms'] },
    { id: 'fibre-tower2', from: 'fibre', to: 'tower2', ms: 9, label: 'ফাইবার', primary: true, lx: 260, ly: 240, anchor: 'middle', lines: ['ফাইবার ৯ ms'] },
    { id: 'tower2-village', from: 'tower2', to: 'village', ms: 6, label: '4G', primary: true, lx: 121, ly: 240, anchor: 'middle', lines: ['4G ৬ ms'] },
    { id: 'tower1-fibre', from: 'tower1', to: 'fibre', ms: 28, label: 'বিকল্প মাইক্রোওয়েভ', primary: false, cutAt: 0.27, lx: 196, ly: 118, anchor: 'end', lines: ['বিকল্প মাইক্রোওয়েভ', '২৮ ms'] },
    { id: 'isp-tower2', from: 'isp', to: 'tower2', ms: 32, label: 'বিকল্প রেডিও', primary: false, cutAt: 0.73, lx: 196, ly: 170, anchor: 'end', lines: ['বিকল্প রেডিও', '৩২ ms'] }
  ];

  function hookRoute(cutLinks = []) {
    let cut;
    if (cutLinks instanceof Set) cut = cutLinks;
    else if (Array.isArray(cutLinks)) cut = new Set(cutLinks);
    else return null;

    const adj = {};
    for (const n of HOOK_NODES) adj[n.id] = [];
    for (const lk of HOOK_LINKS) {
      if (cut.has(lk.id)) continue;
      adj[lk.from].push({ to: lk.to, ms: lk.ms, id: lk.id, primary: lk.primary });
      adj[lk.to].push({ to: lk.from, ms: lk.ms, id: lk.id, primary: lk.primary });
    }

    const dist = { dhaka: 0 };
    const prev = {};
    const visited = new Set();

    while (true) {
      let u = null;
      let best = Infinity;
      for (const id of Object.keys(dist)) {
        if (!visited.has(id) && dist[id] < best) {
          best = dist[id];
          u = id;
        }
      }
      if (u === null || u === 'village') break;
      visited.add(u);
      for (const edge of adj[u]) {
        const nd = dist[u] + edge.ms;
        if (nd < (dist[edge.to] ?? Infinity)) {
          dist[edge.to] = nd;
          prev[edge.to] = { node: u, linkId: edge.id, primary: edge.primary };
        }
      }
    }

    if (!Number.isFinite(dist.village)) {
      return { delivered: false, path: [], linksUsed: [], latencyMs: null, isBackup: false };
    }

    const path = [];
    const linksUsed = [];
    let isBackup = false;
    let cur = 'village';
    while (cur) {
      path.unshift(cur);
      if (prev[cur]) {
        linksUsed.unshift(prev[cur].linkId);
        if (!prev[cur].primary) isBackup = true;
        cur = prev[cur].node;
      } else {
        cur = null;
      }
    }
    return { delivered: true, path, linksUsed, latencyMs: dist.village, isBackup };
  }

  /* ---------- hub, switch and router lab ---------- */
  const DEVICE_HOSTS = {
    'PC-1': { lan: 'A', ip: '192.168.1.11', mac: 'AA:01' },
    'PC-2': { lan: 'A', ip: '192.168.1.12', mac: 'AA:02' },
    'PC-3': { lan: 'A', ip: '192.168.1.13', mac: 'AA:03' },
    'PC-4': { lan: 'A', ip: '192.168.1.14', mac: 'AA:04' },
    'Server': { lan: 'B', ip: '10.0.2.50', mac: 'BB:50' }
  };
  const LAN_A_PCS = ['PC-1', 'PC-2', 'PC-3', 'PC-4'];

  function simulateDevice(device, src, dst) {
    if (!['hub', 'switch', 'router'].includes(device)) return null;
    if (!LAN_A_PCS.includes(src)) return null;
    if (!DEVICE_HOSTS[dst] || src === dst) return null;

    const crossNetwork = DEVICE_HOSTS[dst].lan !== 'A';
    const othersInLanA = LAN_A_PCS.filter(id => id !== src);

    if (device === 'hub') {
      return {
        device,
        src,
        dst,
        layer: 1,
        crossNetwork,
        reachable: !crossNetwork,
        copiesSentTo: othersInLanA,
        deliveredTo: crossNetwork ? [] : [dst],
        copiesCount: othersInLanA.length,
        broadcast: true,
        collisionRisk: true
      };
    }

    if (device === 'switch') {
      return {
        device,
        src,
        dst,
        layer: 2,
        crossNetwork,
        reachable: !crossNetwork,
        copiesSentTo: crossNetwork ? [] : [dst],
        deliveredTo: crossNetwork ? [] : [dst],
        copiesCount: crossNetwork ? 0 : 1,
        broadcast: false,
        collisionRisk: false
      };
    }

    return {
      device,
      src,
      dst,
      layer: 3,
      crossNetwork,
      reachable: true,
      copiesSentTo: [dst],
      deliveredTo: [dst],
      copiesCount: 1,
      broadcast: false,
      collisionRisk: false
    };
  }

  /* ---------- topology and fault lab ---------- */
  const meshLinks = n => (isPosInt(n) ? (n * (n - 1)) / 2 : null);
  const meshPortsPerNode = n => (isPosInt(n) ? n - 1 : null);

  function topologyGraph(type, n) {
    if (!['bus', 'ring', 'star', 'tree', 'mesh', 'hybrid'].includes(type)) return null;
    if (!Number.isSafeInteger(n) || n < 3 || n > 8) return null;

    const nodes = [];
    const edges = [];
    const hosts = [];
    for (let i = 1; i <= n; i++) hosts.push('PC-' + i);

    if (type === 'bus') {
      // Backbone cable + n drop cables
      nodes.push({ id: 'BUS', kind: 'infra', label: 'ব্যাকবোন বাস' });
      for (let i = 0; i < n; i++) {
        nodes.push({ id: hosts[i], kind: 'host', label: hosts[i] });
        edges.push({ id: 'drop-' + (i + 1), from: hosts[i], to: 'BUS', kind: 'drop' });
      }
      edges.push({ id: 'backbone', from: 'BUS', to: 'BUS', kind: 'backbone' });
    } else if (type === 'ring') {
      for (let i = 0; i < n; i++) nodes.push({ id: hosts[i], kind: 'host', label: hosts[i] });
      for (let i = 0; i < n; i++) {
        const next = (i + 1) % n;
        edges.push({ id: 'e-' + (i + 1) + '-' + (next + 1), from: hosts[i], to: hosts[next], kind: 'ring' });
      }
    } else if (type === 'star') {
      nodes.push({ id: 'SW', kind: 'infra', label: 'সুইচ / হাব' });
      for (let i = 0; i < n; i++) {
        nodes.push({ id: hosts[i], kind: 'host', label: hosts[i] });
        edges.push({ id: 'e-sw-' + (i + 1), from: 'SW', to: hosts[i], kind: 'spoke' });
      }
    } else if (type === 'tree') {
      // Binary tree of n hosts: PC-1 is root, parent of i (1-based) is floor(i/2)
      for (let i = 0; i < n; i++) nodes.push({ id: hosts[i], kind: 'host', label: hosts[i] });
      for (let i = 2; i <= n; i++) {
        const parent = Math.floor(i / 2);
        edges.push({ id: 'e-' + parent + '-' + i, from: 'PC-' + parent, to: 'PC-' + i, kind: 'branch' });
      }
    } else if (type === 'mesh') {
      for (let i = 0; i < n; i++) nodes.push({ id: hosts[i], kind: 'host', label: hosts[i] });
      for (let i = 0; i < n; i++) {
        for (let j = i + 1; j < n; j++) {
          edges.push({ id: 'e-' + (i + 1) + '-' + (j + 1), from: hosts[i], to: hosts[j], kind: 'mesh' });
        }
      }
    } else if (type === 'hybrid') {
      // Star group (SW + first ceil(n/2) hosts) linked to a chain/ring group (rest of hosts)
      const starCount = Math.max(2, Math.ceil(n / 2));
      nodes.push({ id: 'SW', kind: 'infra', label: 'স্টার সুইচ' });
      for (let i = 0; i < n; i++) nodes.push({ id: hosts[i], kind: 'host', label: hosts[i] });
      for (let i = 0; i < starCount; i++) {
        edges.push({ id: 'e-sw-' + (i + 1), from: 'SW', to: hosts[i], kind: 'spoke' });
      }
      // Bridge from SW to first node of second group
      edges.push({ id: 'e-bridge', from: 'SW', to: hosts[starCount], kind: 'bridge' });
      for (let i = starCount; i < n - 1; i++) {
        edges.push({ id: 'e-sub-' + (i + 1) + '-' + (i + 2), from: hosts[i], to: hosts[i + 1], kind: 'branch' });
      }
      // Close loop on second group if 3+ nodes in it
      if (n - starCount >= 3) {
        edges.push({ id: 'e-sub-close', from: hosts[n - 1], to: hosts[starCount], kind: 'ring' });
      }
    }

    const totalCables = type === 'bus' ? n + 1 : edges.length;
    return { type, n, nodes, edges, hosts, totalCables };
  }

  function analyzeTopology(type, n, failedNodes = [], failedEdges = []) {
    const g = topologyGraph(type, n);
    if (!g) return null;
    if (!Array.isArray(failedNodes) && !(failedNodes instanceof Set)) return null;
    if (!Array.isArray(failedEdges) && !(failedEdges instanceof Set)) return null;

    const badNodes = failedNodes instanceof Set ? failedNodes : new Set(failedNodes);
    const badEdges = failedEdges instanceof Set ? failedEdges : new Set(failedEdges);
    const totalPossiblePairs = (n * (n - 1)) / 2;

    // Special physical semantics for Bus backbone and unidirectional Ring
    if (type === 'bus' && (badNodes.has('BUS') || badEdges.has('backbone'))) {
      return {
        type, n, nodes: g.nodes, edges: g.edges, totalCables: g.totalCables,
        activeHosts: [],
        isolatedHosts: g.hosts.slice(),
        communicatingPairs: 0,
        totalPossiblePairs,
        allConnected: false,
        statusCode: 'backbone-down'
      };
    }

    if (type === 'ring') {
      const anyHostDown = g.hosts.some(h => badNodes.has(h));
      const anyEdgeDown = g.edges.some(e => badEdges.has(e.id));
      if (anyHostDown || anyEdgeDown) {
        return {
          type, n, nodes: g.nodes, edges: g.edges, totalCables: g.totalCables,
          activeHosts: [],
          isolatedHosts: g.hosts.slice(),
          communicatingPairs: 0,
          totalPossiblePairs,
          allConnected: false,
          statusCode: 'ring-broken'
        };
      }
      return {
        type, n, nodes: g.nodes, edges: g.edges, totalCables: g.totalCables,
        activeHosts: g.hosts.slice(),
        isolatedHosts: [],
        communicatingPairs: totalPossiblePairs,
        totalPossiblePairs,
        allConnected: true,
        statusCode: 'ok'
      };
    }

    // Undirected connectivity on surviving nodes & edges
    const adj = {};
    for (const nd of g.nodes) {
      if (!badNodes.has(nd.id)) adj[nd.id] = [];
    }
    for (const e of g.edges) {
      if (e.kind === 'backbone' || badEdges.has(e.id)) continue;
      if (adj[e.from] && adj[e.to]) {
        adj[e.from].push(e.to);
        adj[e.to].push(e.from);
      }
    }

    const seen = new Set();
    const hostComponents = [];
    for (const nd of g.nodes) {
      if (badNodes.has(nd.id) || seen.has(nd.id)) continue;
      const q = [nd.id];
      seen.add(nd.id);
      const compHosts = [];
      while (q.length) {
        const cur = q.shift();
        if (cur.startsWith('PC-')) compHosts.push(cur);
        for (const nxt of adj[cur]) {
          if (!seen.has(nxt)) {
            seen.add(nxt);
            q.push(nxt);
          }
        }
      }
      if (compHosts.length) hostComponents.push(compHosts);
    }

    let communicatingPairs = 0;
    const activeHosts = [];
    const isolatedHosts = [];
    for (const comp of hostComponents) {
      if (comp.length >= 2) {
        communicatingPairs += (comp.length * (comp.length - 1)) / 2;
        for (const h of comp) activeHosts.push(h);
      } else {
        for (const h of comp) isolatedHosts.push(h);
      }
    }
    for (const h of g.hosts) {
      if (badNodes.has(h) && !isolatedHosts.includes(h)) isolatedHosts.push(h);
    }

    const allConnected = communicatingPairs === totalPossiblePairs;
    const statusCode = allConnected ? 'ok' : communicatingPairs === 0 ? 'down' : 'partial';

    return {
      type, n, nodes: g.nodes, edges: g.edges, totalCables: g.totalCables,
      activeHosts,
      isolatedHosts,
      communicatingPairs,
      totalPossiblePairs,
      allConnected,
      statusCode
    };
  }

  /* ---------- OSI 7-layer model lab ---------- */
  const OSI_LAYERS = [
    { number: 7, en: 'Application', bn: 'অ্যাপ্লিকেশন লেয়ার', pdu: 'Data', pduBn: 'ডেটা', deviceBn: 'সফটওয়্যার / হোস্ট', protocols: 'HTTP, HTTPS, FTP, SMTP, DNS', jobBn: 'ব্যবহারকারীর অ্যাপকে নেটওয়ার্ক সেবা দেয়', headerTag: 'L7: HTTP' },
    { number: 6, en: 'Presentation', bn: 'প্রেজেন্টেশন লেয়ার', pdu: 'Data', pduBn: 'ডেটা', deviceBn: 'হোস্ট (সফটওয়্যার)', protocols: 'TLS/SSL, JPEG, MP4, UTF-8', jobBn: 'ফরম্যাটিং, এনক্রিপশন ও কমপ্রেশন করে', headerTag: 'L6: TLS' },
    { number: 5, en: 'Session', bn: 'সেশন লেয়ার', pdu: 'Data', pduBn: 'ডেটা', deviceBn: 'হোস্ট (সফটওয়্যার)', protocols: 'NetBIOS, RPC, সেশন কন্ট্রোল', jobBn: 'যোগাযোগ সেশন শুরু, নিয়ন্ত্রণ ও শেষ করে', headerTag: 'L5: SES' },
    { number: 4, en: 'Transport', bn: 'ট্রান্সপোর্ট লেয়ার', pdu: 'Segment', pduBn: 'সেগমেন্ট', deviceBn: 'হোস্ট / গেটওয়ে', protocols: 'TCP, UDP', jobBn: 'ডেটাকে সেগমেন্টে ভাগ ও নির্ভরযোগ্য ডেলিভারি নিশ্চিত করে', headerTag: 'L4: TCP' },
    { number: 3, en: 'Network', bn: 'নেটওয়ার্ক লেয়ার', pdu: 'Packet', pduBn: 'প্যাকেট', deviceBn: 'রাউটার (Router)', protocols: 'IP, ICMP', jobBn: 'IP অ্যাড্রেসিং ও সেরা পথ (Routing) নির্ণয় করে', headerTag: 'L3: IP' },
    { number: 2, en: 'Data Link', bn: 'ডেটা লিঙ্ক লেয়ার', pdu: 'Frame', pduBn: 'ফ্রেম', deviceBn: 'সুইচ (Switch), ব্রিজ, NIC', protocols: 'Ethernet, Wi-Fi (MAC)', jobBn: 'MAC অ্যাড্রেস দিয়ে লোকাল ফ্রেম পাঠায় ও ত্রুটি যাচাই করে', headerTag: 'L2: MAC' },
    { number: 1, en: 'Physical', bn: 'ফিজিক্যাল লেয়ার', pdu: 'Bit', pduBn: 'বিট', deviceBn: 'হাব, রিপিটার, ক্যাবল', protocols: 'বৈদ্যুতিক সিগন্যাল / আলো / রেডিও', jobBn: 'মাধ্যম দিয়ে বিট (0 ও 1) পরিবহন করে', headerTag: 'L1: 0101' }
  ];

  // step: 0 (compose) -> 1..7 (encapsulate L7..L1) -> 8..14 (decapsulate L1..L7)
  function osiStep(step) {
    if (!Number.isSafeInteger(step) || step < 0 || step > 14) return null;
    if (step === 0) {
      return {
        step: 0,
        phase: 'start',
        layerNumber: 7,
        layer: OSI_LAYERS[0],
        activeHeaders: [],
        directionBn: 'প্রেরক অ্যাপে মূল বার্তা তৈরি হয়েছে'
      };
    }
    if (step <= 7) {
      const idx = step - 1; // 0 = L7, 6 = L1
      const activeHeaders = OSI_LAYERS.slice(0, step).map(l => l.headerTag);
      return {
        step,
        phase: step === 7 ? 'transmit' : 'encapsulate',
        layerNumber: OSI_LAYERS[idx].number,
        layer: OSI_LAYERS[idx],
        activeHeaders,
        directionBn: step === 7 ? 'বিট স্রোত (0 ও 1) হিসেবে মাধ্যমে যাচ্ছে' : 'প্রেরক প্রান্তে খাম যোগ হচ্ছে (Encapsulation)'
      };
    }
    // 8..14: peel from L1 (idx 6) up to L7 (idx 0)
    const peeled = step - 7; // 1..7
    const idx = 7 - peeled; // 6 down to 0
    const activeHeaders = OSI_LAYERS.slice(0, idx).map(l => l.headerTag);
    return {
      step,
      phase: step === 14 ? 'done' : 'decapsulate',
      layerNumber: OSI_LAYERS[idx].number,
      layer: OSI_LAYERS[idx],
      activeHeaders,
      directionBn: step === 14 ? 'প্রাপকের অ্যাপে মূল বার্তা খোলা হয়েছে' : 'প্রাপক প্রান্তে খাম খোলা হচ্ছে (Decapsulation)'
    };
  }

  return {
    BITS_PER_BYTE,
    BYTES_PER_KB,
    BYTES_PER_MB,
    BYTES_PER_GB,
    FIBRE_SPEED_KMS,
    HOOK_NODES,
    HOOK_LINKS,
    DEVICE_HOSTS,
    OSI_LAYERS,
    bytesToBits,
    kbToBits,
    mbToBits,
    transferTime,
    bandwidthCategory,
    networkPerformance,
    totalDelay,
    propagationDelayMs,
    asyncEfficiency,
    syncEfficiency,
    hookRoute,
    simulateDevice,
    meshLinks,
    meshPortsPerNode,
    topologyGraph,
    analyzeTopology,
    osiStep
  };
});
