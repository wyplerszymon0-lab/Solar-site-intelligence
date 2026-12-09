// Run with: node --test
// Row density: one-time site works per hectare (issue #97).
const test = require('node:test');
const assert = require('node:assert/strict');
const M = require('../solar-model.js');
const C = require('../capacity.js');
const E = require('../economics.js');

// The #81 illustration: 600/kWp, 0.08/kWh, 6%, 25 years, 1 ha, rows at the array's tilt, 2 blocks.
const inputs = { capex: 600, price: 0.08, rate: 0.06, om: 10, lifetime: 25, degradation: 0.005 };
const annuity = Array.from({ length: 25 }, (_, i) => 1 / 1.06 ** (i + 1)).reduce((s, v) => s + v, 0);
const sweep = (name, lat, tilt) => {
  const c = M.parsePowerClimatology(require(`./fixtures/nasa-power-${name}.json`));
  return Array.from({ length: 27 }, (_, i) => {
    const gcr = Math.round((0.15 + i * 0.025) * 1000) / 1000;
    const cap = C.siteCapacity({ areaM2: 10000, gcr, moduleEfficiency: 0.21, usableShare: 0.8 });
    return { gcr, kWp: cap.kWp, haPerKwp: cap.haPerMWp / 1000, yieldKwh: M.monthlyYield(c, lat, tilt, 180, { rowGcr: gcr, rowBlocks: 2 }).annual };
  });
};
const warsaw = sweep('warsaw', 52.23, 39), lisbon = sweep('lisbon', 38.72, 29);

test('a one-time cost per hectare is a lease of that cost over the annuity', () => {
  for (const pts of [warsaw, lisbon]) {
    const once = E.densityEconomics(pts, inputs, { sitePerHa: 30000, areaHa: 1 });
    const lease = E.densityEconomics(pts, inputs, { landPerHa: 30000 / annuity, areaHa: 1 });
    once.rows.forEach((r, i) => {
      assert.ok(Math.abs(r.lcoe - lease.rows[i].lcoe) < 1e-12, `${r.gcr}`);
      assert.ok(Math.abs(r.siteNpv - lease.rows[i].siteNpv) < 1e-6, `${r.gcr}`);
    });
    assert.equal(once.lowestLcoe.gcr, lease.lowestLcoe.gcr);
  }
});

test('site works move the lowest LCOE to denser rows but not the site NPV optimum', () => {
  // When written: Warsaw 0.15 / 0.25 / 0.30 / 0.375, Lisbon 0.15 / 0.35 / 0.45 / 0.50 at 0 / 10k / 30k / 60k per ha.
  for (const [pts, expected] of [[warsaw, [0.15, 0.25, 0.3, 0.375]], [lisbon, [0.15, 0.35, 0.45, 0.5]]]) {
    const runs = [0, 10000, 30000, 60000].map(sitePerHa => E.densityEconomics(pts, inputs, { sitePerHa, areaHa: 1 }));
    assert.deepEqual(runs.map(r => r.lowestLcoe.gcr), expected);
    for (const r of runs) assert.equal(r.highestNpv.gcr, runs[0].highestNpv.gcr);
    assert.ok(Math.abs(runs[0].highestNpv.siteNpv - runs[2].highestNpv.siteNpv - 30000) < 1e-6);
  }
});

test('no site works, no change', () => {
  const a = E.densityEconomics(warsaw, inputs, { landPerHa: 1500, areaHa: 1 });
  const b = E.densityEconomics(warsaw, inputs, { landPerHa: 1500, sitePerHa: 0, areaHa: 1 });
  assert.deepEqual(a, b);
});
