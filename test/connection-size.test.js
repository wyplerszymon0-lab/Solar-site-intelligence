// Run with: node --test
// Sizing the grid connection: the DC/AC ratio that maximises the site NPV (issue #103).
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const zlib = require('node:zlib');
const M = require('../solar-model.js');
const C = require('../capacity.js');
const E = require('../economics.js');

const INPUTS = { capex: 600, price: 0.08, rate: 0.06, om: 10, lifetime: 25, degradation: 0.005 };
const STEPS = Array.from({ length: 171 }, (_, i) => Math.round((0.8 + i * 0.01) * 100) / 100);
const F = JSON.parse(zlib.gunzipSync(fs.readFileSync(path.join(__dirname, 'fixtures', 'hourly-2020.json.gz'))));

// The capacity card's array on 1 ha: optimal tilt, winter-noon spacing, soiling by climate.
const siteArray = (name, koppen) => {
  const s = F.sites.find(x => x.name === name), c = M.parsePowerClimatology(require(`./fixtures/nasa-power-${name}.json`));
  const hours = {
    startMs: Date.parse(s.nasa.start), ghi: s.nasa.ghi, diffuse: s.nasa.diffuse, dni: s.nasa.dni,
    temp: s.nasa.t2m.map(v => (v == null ? null : v / 10)),
  };
  const az = s.lat >= 0 ? 180 : 0, tilt = M.bestTilt(c, s.lat, az, { soilingClass: koppen }).tilt;
  const gcr = C.groundCoverageRatio(s.lat, tilt, 0);
  const profile = M.hourlyYield(hours, s.lat, s.lon, tilt, az, { soilingClass: koppen, keepHours: true }).hourly;
  return {
    kWp: C.siteCapacity({ areaM2: 10000, gcr, moduleEfficiency: 0.21, usableShare: 0.8 }).kWp,
    yieldKwh: M.monthlyYield(c, s.lat, tilt, az, { rowGcr: gcr, rowBlocks: 2, soilingClass: koppen }).annual,
    steps: STEPS.map(ratio => ({ ratio, share: M.clippedShare(profile, ratio) })),
  };
};
const size = (a, costPerMw) => E.connectionSizing({ ...a, costPerMw }, INPUTS);

test('by hand: each step is the clipped NPV less the connection', () => {
  const steps = [{ ratio: 1, share: 0 }, { ratio: 1.25, share: 0.01 }, { ratio: 2, share: 0.2 }];
  const r = E.connectionSizing({ kWp: 1000, yieldKwh: 1000, steps, costPerMw: 100000 }, INPUTS);
  const npvAt = (y) => E.npv(INPUTS.rate, E.cashFlows({ ...INPUTS, yieldKwh: y }));
  assert.ok(Math.abs(r.rows[1].mw - 0.8) < 1e-12);
  assert.ok(Math.abs(r.rows[1].siteNpv - (1000 * npvAt(990) - 80000)) < 1e-6);
  assert.equal(r.best, r.rows.reduce((a, b) => (b.siteNpv > a.siteNpv ? b : a)));
  // With a free connection nothing beats clipping nothing.
  const free = E.connectionSizing({ kWp: 1000, yieldKwh: 1000, steps, costPerMw: 0 }, INPUTS);
  assert.equal(free.best.ratio, 1);
});

test('the best DC/AC rises with the connection cost, and faster where peaks are rare', () => {
  // When written (hourly 2020): Warsaw 1.15, 1.21, 1.29, 1.42 and Lisbon 1.14, 1.18, 1.20, 1.25
  // at 25k, 50k, 100k, 200k per MW; at 100k Warsaw gains 9.6% against DC/AC 1.00, Lisbon 2.0%.
  const best = {};
  for (const [name, koppen] of [['warsaw', 'Dfb'], ['lisbon', 'Csb']]) {
    const a = siteArray(name, koppen);
    best[name] = [25000, 50000, 100000, 200000].map(cost => size(a, cost).best.ratio);
    for (let i = 1; i < 4; i++) assert.ok(best[name][i] >= best[name][i - 1], `${name} ${best[name]}`);
    assert.ok(best[name][0] > 1.05 && best[name][3] < 1.6, `${name} ${best[name]}`);
    const r = size(a, 100000), one = r.rows.find(x => x.ratio === 1);
    assert.ok(r.best.siteNpv > one.siteNpv, name);
  }
  assert.ok(best.warsaw[3] > best.lisbon[3] + 0.1, `${best.warsaw} vs ${best.lisbon}`);
});

test('the best connection clips a little: a few percent at most', () => {
  for (const [name, koppen] of [['warsaw', 'Dfb'], ['lisbon', 'Csb']]) {
    const b = size(siteArray(name, koppen), 100000).best;
    assert.ok(b.share > 0 && b.share < 0.02, `${name} ${b.share}`);
  }
});
