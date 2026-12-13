// Run with: node --test
// Market value of the energy in the app (issue #107): each hour's energy at that hour's
// Polish day-ahead price, 2025.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const zlib = require('node:zlib');
const M = require('../solar-model.js');
const E = require('../economics.js');

const FIXTURE = JSON.parse(zlib.gunzipSync(fs.readFileSync(path.join(__dirname, 'fixtures', 'prices-pl.json.gz'))));
const DATA = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'data', 'prices-pl-2025.json'), 'utf8'));

// Warsaw 2025 as in tools/price-study.mjs: open field, soiling by climate, NASA POWER hourly 2025.
const W = FIXTURE.weather2025;
const HOURS = {
  startMs: Date.parse(W.start), ghi: W.ghi, diffuse: W.diffuse, dni: W.dni,
  temp: W.t2m.map(v => (v == null ? null : v / 10)),
};
const warsaw = (tilt, az) => M.hourlyYield(HOURS, 52.23, 21.01, tilt, az, { soilingClass: 'Dfb', keepHours: true }).hourly;

test('the app\'s price file is the study\'s 2025 prices, with their source and licence', () => {
  const y = FIXTURE.prices.years[2025];
  assert.deepEqual(DATA.price, y.price);
  assert.equal(DATA.start, y.start);
  assert.equal(DATA.start, '2025-01-01T00:00Z');
  assert.equal(DATA.price.length, 8760);
  assert.equal(DATA.unit, 'EUR/MWh');
  assert.match(DATA.license, /CC BY 4\.0/);
  assert.match(DATA.license, /SMARD/);
  assert.equal(Date.parse(DATA.start), HOURS.startMs, 'the prices start with the weather');
});

test('by hand: value factor, hours below zero and switching off', () => {
  const m = E.marketValue([0, 1, 2, 1], [100, 50, -10, 60]);
  assert.equal(m.mean, 50);
  assert.equal(m.kwh, 4);
  assert.ok(Math.abs(m.revenue - (50 - 20 + 60) / 1000) < 1e-12);
  assert.ok(Math.abs(m.captured - 22.5) < 1e-9);
  assert.ok(Math.abs(m.valueFactor - 0.45) < 1e-9);
  assert.equal(m.negativeHours, 1);
  assert.equal(m.negativeShare, 0.5);
  assert.equal(m.stopped.kwh, 2);
  assert.ok(Math.abs(m.stopped.revenue - 0.11) < 1e-12);
  assert.ok(Math.abs(m.stopped.stopFactor - 0.55) < 1e-9);
  assert.throws(() => E.marketValue([1, 2], [1, 2, 3]), /2 hours of energy for 3 prices/);
});

test('the app\'s code path gives the study\'s value factor for Warsaw 2025', async () => {
  const { yearStudy } = await import('../tools/price-study.mjs');
  const s = yearStudy(2025);
  const m = E.marketValue(warsaw(s.bestEnergy.tilt, 180), DATA.price);
  assert.ok(Math.abs(m.valueFactor - s.layouts.south.valueFactor) < 1e-12);
  assert.ok(Math.abs(m.stopped.revenue - s.layouts.southStopped.eur) < 1e-9);
  assert.ok(Math.abs(m.mean - s.mean) < 1e-9);
  assert.equal(m.negativeHours, s.negativeHours);
});

test('switching off below zero never earns less', () => {
  for (const [tilt, az] of [[35, 180], [10, 90], [35, 270], [60, 180]]) {
    const m = E.marketValue(warsaw(tilt, az), DATA.price);
    assert.ok(m.stopped.revenue >= m.revenue);
    assert.ok(m.stopped.stopFactor >= m.valueFactor);
    assert.ok(m.valueFactor > 0.4 && m.valueFactor < 0.8, `${tilt}/${az}: ${m.valueFactor}`);
  }
});

test('the price factor on the flat-price economics gives the market revenue', () => {
  const inputs = { capex: 600, price: 0.1043, rate: 0.06, om: 10, lifetime: 25, degradation: 0.005 };
  const energy = warsaw(38, 180), m = E.marketValue(energy, DATA.price);
  const at = E.evaluate({ ...inputs, price: inputs.price * m.valueFactor, yieldKwh: m.kwh });
  // With the user's price equal to the mean market price, the first year's revenue is the market's.
  const flatAtMean = E.evaluate({ ...inputs, price: m.mean / 1000, yieldKwh: m.kwh });
  assert.ok(Math.abs(flatAtMean.firstYearRevenue * m.valueFactor - m.revenue) < 1e-9);
  assert.ok(at.npv < E.evaluate({ ...inputs, yieldKwh: m.kwh }).npv);
});
