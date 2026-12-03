// Run with: node --test
// Row density economics: the GCR with the lowest LCOE and the highest site NPV (issue #81).
const test = require('node:test');
const assert = require('node:assert/strict');
const M = require('../solar-model.js');
const C = require('../capacity.js');
const E = require('../economics.js');

// Warsaw's fixed rows at 39°, 2 diode blocks, on a 1 ha parcel (80% usable, 21% modules),
// at GCR 0.15–0.8: the points the app builds.
const clim = M.climatologyFromSeries(M.parsePowerMonthly(require('./fixtures/nasa-power-monthly-warsaw.json')));
const points = Array.from({ length: 27 }, (_, i) => Math.round((0.15 + i * 0.025) * 1000) / 1000).map(gcr => {
  const c = C.siteCapacity({ areaM2: 10000, gcr, moduleEfficiency: 0.21, usableShare: 0.8 });
  return { gcr, yieldKwh: M.monthlyYield(clim, 52.23, 39, 180, { rowGcr: gcr, rowBlocks: 2 }).annual, kWp: c.kWp, haPerKwp: c.haPerMWp / 1000 };
});
// Illustrative prices only.
const inputs = { capex: 600, price: 0.08, rate: 0.06, om: 10, degradation: 0.005, lifetime: 25 };

test("denser rows: less yield per kWp, more kWp; the parcel's energy rises to GCR 0.7 and then levels off", () => {
  const energy = (p) => p.yieldKwh * p.kWp;
  for (let i = 1; i < points.length; i++) {
    assert.ok(points[i].yieldKwh < points[i - 1].yieldKwh);
    assert.ok(points[i].kWp > points[i - 1].kWp);
    if (points[i].gcr <= 0.7) assert.ok(energy(points[i]) > energy(points[i - 1]), `GCR ${points[i].gcr}`);
  }
  // At 39° in Warsaw, rows this dense shade each other so much that the energy peaks near 0.78.
  const peak = points.reduce((a, b) => (energy(b) > energy(a) ? b : a));
  assert.ok(peak.gcr > 0.7 && peak.gcr < 0.8, `peak at ${peak.gcr}`);
});

test('LCOE with the land lease: selling at it gives NPV = 0 with the lease as O&M', () => {
  const d = E.densityEconomics(points, inputs, { landPerHa: 1500, areaHa: 1 });
  for (const r of d.rows) {
    const flows = E.cashFlows({ ...inputs, price: r.lcoe, om: inputs.om + 1500 * r.haPerKwp, yieldKwh: r.yieldKwh });
    assert.ok(Math.abs(E.npv(inputs.rate, flows)) < 1e-9, `GCR ${r.gcr}`);
  }
});

test('no land cost: the sparsest rows have the lowest LCOE; a costly land: the densest', () => {
  assert.equal(E.densityEconomics(points, inputs).lowestLcoe.gcr, 0.15);
  // With land dear enough the cheapest energy is the most energy per hectare.
  const peak = points.reduce((a, b) => (b.yieldKwh * b.kWp > a.yieldKwh * a.kWp ? b : a));
  assert.equal(E.densityEconomics(points, inputs, { landPerHa: 1e7, areaHa: 1 }).lowestLcoe.gcr, peak.gcr);
  // In between the optimum moves denser as land gets dearer.
  const at = (land) => E.densityEconomics(points, inputs, { landPerHa: land, areaHa: 1 }).lowestLcoe.gcr;
  assert.ok(at(500) <= at(1500) && at(1500) <= at(5000) && at(5000) < peak.gcr && at(500) > 0.15);
});

test('site NPV: highest where the last rows stop paying, unmoved by the parcel\'s lease', () => {
  const d = E.densityEconomics(points, inputs, { landPerHa: 0, areaHa: 1 });
  const i = d.rows.indexOf(d.highestNpv);
  assert.ok(i > 0 && i < d.rows.length - 1, 'an interior optimum at these prices');
  // Marginal NPV of densifying: positive before the optimum, negative after.
  assert.ok(d.rows[i].siteNpv > d.rows[i - 1].siteNpv && d.rows[i].siteNpv > d.rows[i + 1].siteNpv);
  const leased = E.densityEconomics(points, inputs, { landPerHa: 3000, areaHa: 1 });
  assert.equal(leased.highestNpv.gcr, d.highestNpv.gcr);
  const annuity = Array.from({ length: 25 }, (_, t) => 1 / 1.06 ** (t + 1)).reduce((s, v) => s + v, 0);
  assert.ok(Math.abs(d.highestNpv.siteNpv - leased.highestNpv.siteNpv - 3000 * annuity) < 1e-6);
  // A dearer kWp pushes the NPV optimum to sparser rows.
  const dear = E.densityEconomics(points, { ...inputs, capex: 750 }, { areaHa: 1 });
  assert.ok(dear.highestNpv.gcr < d.highestNpv.gcr);
});

test('site NPV is the kWp times the NPV of one kWp, less the parcel\'s lease', () => {
  const d = E.densityEconomics(points, inputs, { landPerHa: 2000, areaHa: 1.25 });
  const annuity = Array.from({ length: 25 }, (_, t) => 1 / 1.06 ** (t + 1)).reduce((s, v) => s + v, 0);
  for (const r of d.rows) {
    const perKwp = E.npv(inputs.rate, E.cashFlows({ ...inputs, yieldKwh: r.yieldKwh }));
    assert.ok(Math.abs(r.siteNpv - (r.kWp * perKwp - 2000 * 1.25 * annuity)) < 1e-6);
    assert.ok(Math.abs(r.mwh - r.yieldKwh * r.kWp / 1000) < 1e-9);
  }
});
