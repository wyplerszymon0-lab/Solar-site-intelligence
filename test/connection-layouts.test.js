// Run with: node --test
// Grid connection size for the tracker and bifacial layouts (issue #111).
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const zlib = require('node:zlib');
const M = require('../solar-model.js');
const C = require('../capacity.js');
const E = require('../economics.js');

const INPUTS = { capex: 600, price: 0.08, rate: 0.06, om: 10, lifetime: 25, degradation: 0.005 };
const RATIOS = Array.from({ length: 171 }, (_, i) => Math.round((0.8 + i * 0.01) * 100) / 100);
const F = JSON.parse(zlib.gunzipSync(fs.readFileSync(path.join(__dirname, 'fixtures', 'hourly-2020.json.gz'))));

// The three layouts on 1 ha of one site: fixed rows at 36°, the tracker at GCR 0.35, bifacial
// rows (0.7) on the fixed rows' spacing. The yield is the hourly model's annual sum.
function layouts(name, koppen) {
  const s = F.sites.find(x => x.name === name);
  const hours = {
    startMs: Date.parse(s.nasa.start), ghi: s.nasa.ghi, diffuse: s.nasa.diffuse, dni: s.nasa.dni,
    temp: s.nasa.t2m.map(v => (v == null ? null : v / 10)),
  };
  const gcr = C.groundCoverageRatio(s.lat, 36, 0);
  const kWpAt = (g) => C.siteCapacity({ areaM2: 10000, gcr: g, moduleEfficiency: 0.21, usableShare: 0.8 }).kWp;
  const layout = (tilt, options, kWp) => {
    const hourly = M.hourlyYield(hours, s.lat, s.lon, tilt, 180, { soilingClass: koppen, keepHours: true, ...options }).hourly;
    return { kWp, yieldKwh: hourly.reduce((a, v) => a + v, 0), steps: RATIOS.map(ratio => ({ ratio, share: M.clippedShare(hourly, ratio) })) };
  };
  return {
    fixed: layout(36, {}, kWpAt(gcr)),
    tracker: layout(0, { mounting: 'single-axis', trackerGcr: 0.35 }, kWpAt(0.35)),
    bifacial: layout(36, { bifaciality: 0.7, bifacialGcr: gcr }, kWpAt(gcr)),
  };
}
const size = (l, costPerMw, inputs = INPUTS) => E.connectionSizing({ ...l, costPerMw }, inputs);
const WARSAW = layouts('warsaw', 'Dfb');

test('the best DC/AC does not depend on the investment per kWp', () => {
  for (const l of Object.values(WARSAW)) {
    for (const cost of [20000, 50000, 150000]) {
      const a = size(l, cost), b = size(l, cost, { ...INPUTS, capex: 900 });
      assert.equal(a.best.ratio, b.best.ratio);
      // The investment shifts every step's NPV by the same amount.
      assert.ok(Math.abs((a.best.siteNpv - b.best.siteNpv) - 300 * l.kWp) < 1e-6);
    }
  }
});

test('Warsaw: the tracker clips less than the fixed array at the same DC/AC, bifacial rows more', () => {
  const at = (l, r) => l.steps.find(x => x.ratio === r).share;
  for (const r of [1.2, 1.3, 1.5]) {
    assert.ok(at(WARSAW.tracker, r) < at(WARSAW.fixed, r), `DC/AC ${r}`);
    assert.ok(at(WARSAW.bifacial, r) > at(WARSAW.fixed, r), `DC/AC ${r}`);
  }
});

test('Warsaw at 50,000 per MW AC: each layout\'s own best connection', () => {
  const best = Object.fromEntries(Object.entries(WARSAW).map(([k, l]) => [k, size(l, 50000).best]));
  // The tracker clips less, so it takes a smaller connection per kWp; bifacial rows a larger one.
  assert.ok(best.tracker.ratio > best.fixed.ratio, `${best.tracker.ratio} vs ${best.fixed.ratio}`);
  assert.ok(best.bifacial.ratio < best.fixed.ratio, `${best.bifacial.ratio} vs ${best.fixed.ratio}`);
});
