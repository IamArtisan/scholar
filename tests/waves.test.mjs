// Unit tests for public/assets/js/lib/waves.js: every formula, the printed worked-example answers,
// and sweeps over each lab's slider ranges for NaN / Infinity.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadBrowserScript } from './load.mjs';

const L = loadBrowserScript('public/assets/js/lib/waves.js').Waves;
const PI = Math.PI;
const near = (got, want, tol = 0.01, msg = '') => assert.ok(Math.abs(got - want) <= tol, `${msg} expected ${want}, got ${got}`);
const finite = (v, where) => {
  if (v && typeof v === 'object') { for (const [k, x] of Object.entries(v)) if (typeof x === 'number') assert.ok(Number.isFinite(x), `${where}: ${k} = ${x}`); }
  else assert.ok(Number.isFinite(v), `${where} = ${v}`);
};
const range = (a, b, s) => { const out = []; for (let x = a; x <= b + 1e-9; x += s) out.push(+x.toFixed(6)); return out; };

test('library loads', () => { assert.equal(typeof L, 'object'); });

test('v = fλ and its rearrangements', () => {
  assert.equal(L.speed(50, 1.5), 75);
  near(L.wavelength(340, 512), 0.664, 0.001);       // worked example
  assert.equal(L.frequency(330, 6.6), 50);
  assert.equal(L.wavelength(340, 0), null);
  assert.equal(L.frequency(340, 0), null);
  assert.equal(L.speed(0, 3), 0);
});

test('fromAfl and fromEquation', () => {
  const r = L.fromAfl(2, 0.5, 1.2);
  near(r.T, 2, 1e-12); near(r.omega, PI, 1e-12); near(r.k, 2 * PI / 1.2, 1e-12); near(r.v, 0.6, 1e-12);
  near(r.vmax, 2 * PI, 1e-12);
  assert.equal(L.fromAfl(1, 0, 1).T, null);
  // worked example y = 0.05 sin(200πt − 0.5πx)
  const e = L.fromEquation(0.05, 200 * PI, 0.5 * PI);
  near(e.f, 100, 1e-9); near(e.lambda, 4, 1e-9); near(e.v, 400, 1e-9); near(e.vmax, 31.42, 0.005); near(e.T, 0.01, 1e-12);
  // CQ 1: y = 0.02 sin(40πt − 0.5πx)
  const c = L.fromEquation(0.02, 40 * PI, 0.5 * PI);
  near(c.f, 20, 1e-9); near(c.lambda, 4, 1e-9); near(c.v, 80, 1e-9);
  // MCQ: y = 0.1 sin(100πt − 2πx) moves at 50 m/s
  near(L.fromEquation(0.1, 100 * PI, 2 * PI).v, 50, 1e-9);
  const z = L.fromEquation(1, 0, 0);
  assert.equal(z.T, null); assert.equal(z.lambda, null); assert.equal(z.v, null);
});

test('progressive wave and particle velocity', () => {
  near(L.progressive(2, 1, 1, 0, 0.25), 2, 1e-12);   // sin(π/2)
  near(L.progressive(2, 1, 1, 0.25, 0.25), 0, 1e-12);
  assert.equal(L.progressive(1, 1, 0, 0.3, 0), 0);   // λ = 0 treated as no spatial change: sin(0)
  near(L.particleVelocity(0.05, 100, 4, 0, 0), 0.05 * 200 * PI, 1e-9);
  // a crest moves forward by vΔt
  const A = 1, f = 2, lam = 0.5, v = f * lam;
  near(L.progressive(A, f, lam, 0.3, 0), L.progressive(A, f, lam, 0.3 + v * 0.1, 0.1), 1e-12);
});

test('phase difference from path difference', () => {
  near(L.phaseFromPath(1.1, 6.6), PI / 3, 1e-12);    // worked example
  near(L.phaseFromPath(1, 4), PI / 2, 1e-12);        // MCQ
  near(L.phaseFromPath(2, 4), PI, 1e-12);            // CQ 1 (ঘ)
  near(L.pathFromPhase(PI, 2), 1, 1e-12);            // worked example
  near(L.pathFromPhase(PI / 2, 2), 0.5, 1e-12);
  assert.equal(L.phaseFromPath(1, 0), null);
});

test('superposition: resultant amplitude', () => {
  near(L.resultantAmplitude(3, 4, PI / 2), 5, 1e-12);
  near(L.resultantAmplitude(3, 4, PI / 3), 6.08, 0.005);
  near(L.resultantAmplitude(3, 4, 0), 7, 1e-12);
  near(L.resultantAmplitude(3, 4, PI), 1, 1e-9);
  near(L.resultantAmplitude(1, 1, PI), 0, 1e-7);
  assert.equal(L.superpose(1, 300, 1, 300, 0.001, PI) , 0);
});

test('beats', () => {
  assert.equal(L.beatFrequency(256, 260), 4);
  assert.equal(L.beatPeriod(256, 260), 0.25);        // MCQ
  assert.equal(L.beatPeriod(320, 325), 0.2);         // CQ 2 (গ)
  assert.equal(L.beatPeriod(300, 300), null);
  // envelope swings between |A1 − A2| and A1 + A2
  near(L.envelope(1, 300, 0.5, 304, 0), 1.5, 1e-12);
  near(L.envelope(1, 300, 0.5, 304, 0.125), 0.5, 1e-9);
  // the sum never exceeds the envelope
  for (const t of range(0, 0.5, 0.0007)) assert.ok(Math.abs(L.superpose(1, 300, 0.7, 303, t)) <= L.envelope(1, 300, 0.7, 303, t) + 1e-9);
});

test('unknown frequency from loading or filing', () => {
  assert.equal(L.unknownFrequency(256, 4, 'load', 6), 252);   // worked example
  assert.equal(L.unknownFrequency(384, 5, 'load', 3), 389);   // worked example
  assert.equal(L.unknownFrequency(320, 5, 'load', 3), 325);   // CQ 2 (ঘ)
  assert.equal(L.unknownFrequency(256, 4, 'file', 2), 252);
  assert.equal(L.unknownFrequency(256, 4, 'file', 6), 260);
  assert.equal(L.unknownFrequency(256, 4, 'load', 4), null);
  assert.equal(L.unknownFrequency(256, 0, 'load', 2), 256);
});

test('stationary wave', () => {
  near(L.standingAmplitude(1, 2, 0.5), 2, 1e-12);
  assert.equal(L.standingAmplitude(1, 2, 1), 0);
  assert.equal(L.standingAmplitude(1, 0, 1), 0);
  near(L.standing(1, 2, 1, 0.5, 0), 2, 1e-12);
});

test('stretched string', () => {
  near(L.stringSpeed(100, 0.01), 100, 1e-9);
  assert.equal(L.stringSpeed(100, 0), null);
  const m1 = L.stringMode(1, 0.5, 100, 0.01), m3 = L.stringMode(3, 0.5, 100, 0.01);
  near(m1.f, 100, 1e-9); near(m3.f, 300, 1e-9);                 // worked example
  near(L.stringTension(200, 1, 0.5, 0.01), 400, 1e-9);          // worked example
  const c = L.stringMode(1, 0.6, 72, 0.005);
  near(c.v, 120, 1e-9); near(c.f, 100, 1e-9);                    // CQ 3 (গ)
  near(L.stringMode(3, 0.6, 72, 0.005).f, 300, 1e-9);           // CQ 3 (ঘ)
  // four times the tension doubles the frequency (MCQ)
  near(L.stringMode(1, 1, 400, 0.01).f / L.stringMode(1, 1, 100, 0.01).f, 2, 1e-12);
  assert.equal(L.stringMode(0, 1, 100, 0.01), null);
  assert.equal(L.stringMode(1, 0, 100, 0.01), null);
});

test('pipes and resonance tube', () => {
  near(L.openPipe(1, 0.85, 340).f, 200, 1e-9);                   // worked example
  near(L.closedPipe(1, 0.85, 340).f, 100, 1e-9);
  const c2 = L.closedPipe(2, 0.85, 340);
  assert.equal(c2.harmonic, 3); near(c2.f, 300, 1e-9);           // worked example, CQ 3 (ঘ)
  near(L.openPipe(1, 1, 340).f / L.closedPipe(1, 1, 340).f, 2, 1e-12); // MCQ 2 : 1
  assert.equal(L.openPipe(1, 0, 340), null);
  assert.equal(L.closedPipe(1, 1, 0), null);
  near(L.resonanceSpeed(512, 0.16, 0.49), 337.92, 1e-6);         // worked example
  near(L.endCorrection(0.16, 0.49), 0.005, 1e-9);
  near(L.resonanceSpeed(480, 0.175, 0.54), 350.4, 1e-6);         // CQ 5
  near(L.endCorrection(0.175, 0.54), 0.0075, 1e-9);
  near(L.soundSpeedAtTemp(332, 30), 349.8, 0.05);
  assert.equal(L.soundSpeedAtTemp(332, -273), null);
});

test('nodes and antinodes', () => {
  assert.deepEqual(L.nodes('string', 2, 1), { nodes: [0, 0.5, 1], antinodes: [0.25, 0.75] });
  assert.deepEqual(L.nodes('open', 1, 1), { nodes: [0.5], antinodes: [0, 1] });
  assert.deepEqual(L.nodes('closed', 2, 1.5), { nodes: [0, 1], antinodes: [0.5, 1.5] });
  assert.deepEqual(L.nodes('string', 1, 0), { nodes: [], antinodes: [] });
  // shapes agree with the node lists
  for (const kind of ['string', 'open', 'closed']) for (const n of [1, 2, 3, 6]) {
    const nd = L.nodes(kind, n, 1.3);
    for (const x of nd.nodes) near(L.modeShape(kind, n, 1.3, x), 0, 1e-9, `${kind} n=${n} node ${x}`);
    for (const x of nd.antinodes) near(Math.abs(L.modeShape(kind, n, 1.3, x)), 1, 1e-9, `${kind} n=${n} antinode ${x}`);
  }
});

test('intensity and decibels', () => {
  near(L.intensity(0.1, 10), 7.96e-5, 0.01e-5);                  // worked example
  near(L.levelAt(0.1, 10), 79.0, 0.05);
  near(L.levelChange(1, 2), -6.02, 0.005);
  near(L.addLevels([60, 60]), 63.01, 0.005);                     // worked example
  near(L.addLevels([70, 70]), 73, 0.05);                         // MCQ
  near(L.level(1e-10) - L.level(1e-12), 20, 1e-9);               // MCQ, 100 times the intensity
  assert.equal(L.level(L.I0), 0);
  near(L.intensityFromLevel(60), 1e-6, 1e-15);
  assert.equal(L.level(0), null);
  assert.equal(L.intensity(1, 0), null);
  assert.equal(L.addLevels([]), null);
  // CQ 4
  near(L.intensity(1.2, 5), 3.82e-3, 0.005e-3);
  near(L.levelAt(1.2, 5), 95.8, 0.05);
  near(L.levelAt(1.2, 10), 89.8, 0.05);
  const rSafe = 5 * Math.pow(10, (L.levelAt(1.2, 5) - 85) / 20);
  near(rSafe, 17.4, 0.05); near(L.levelAt(1.2, rSafe), 85, 1e-9);
  near(L.waveIntensity(1, 1, 1, 1), 2 * PI * PI, 1e-12);
});

test('hero lab sweep: superposition and beats', () => {
  for (const A1 of [0, 0.1, 1, 2]) for (const A2 of [0, 1.3, 2]) for (const f1 of [200, 301, 600]) for (const f2 of [200, 304, 450, 600]) for (const deg of [0, 90, 180, 360]) {
    const ph = deg * PI / 180, N = L.beatFrequency(f1, f2);
    const win = N > 0.01 ? Math.min(2, 4 / N) : 1;
    finite(win, 'window');
    for (const t of [0, win / 3, win]) {
      finite(L.superpose(A1, f1, A2, f2, t, ph), 'sum');
      finite(L.envelope(A1, f1, A2, f2, t, ph), 'envelope');
      finite(L.wave2(A2, f2, t, ph), 'wave2');
    }
    finite(L.resultantAmplitude(A1, A2, ph), 'resultant');
    const Tb = L.beatPeriod(f1, f2);
    assert.ok(Tb === null || Number.isFinite(Tb));
  }
});

test('progressive lab sweep', () => {
  for (const A of range(0, 3, 0.5)) for (const f of range(0.1, 2, 0.3)) for (const lam of range(0.4, 3, 0.4)) for (const x of [0, 1.55, 3]) for (const t of [0, 0.37, 100]) {
    finite(L.fromAfl(A, f, lam), 'fromAfl');
    finite(L.progressive(A, f, lam, x, t), 'y');
    finite(L.particleVelocity(A / 100, f, lam, x, t), 'u');
  }
});

test('stationary lab sweep', () => {
  for (const n of [1, 2, 3, 4, 5, 6]) for (const len of range(0.3, 2, 0.35)) {
    for (const T of [10, 72, 200]) for (const mu of [1, 5, 20]) finite(L.stringMode(n, len, T, mu / 1000), 'string');
    for (const tc of [0, 30, 40]) {
      const v = L.soundSpeedAtTemp(332, tc);
      finite(L.openPipe(n, len, v), 'open'); finite(L.closedPipe(n, len, v), 'closed');
    }
    for (const kind of ['string', 'open', 'closed']) for (const x of range(0, len, len / 20)) finite(L.modeShape(kind, n, len, x), 'shape');
  }
});

test('decibel lab sweep', () => {
  for (const e of range(-4, 1, 0.1)) for (const r of range(0.5, 50, 0.5)) for (const two of [1, 2]) {
    const P = two * Math.pow(10, e);
    const I = L.intensity(P, r);
    finite(I, 'I'); finite(L.level(I), 'β'); finite(L.levelAt(P, r), 'levelAt');
  }
});
