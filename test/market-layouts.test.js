// Run with: node --test
// Market value of the tracker and bifacial layouts (issue #109): the break-even extra
// investment when each side's energy is worth its own value factor.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const zlib = require('node:zlib');
const M = require('../solar-model.js');
const E = require('../economics.js');

const INPUTS = { capex: 600, price: 0.1, rate: 0.06, om: 10, lifetime: 25, degradation: 0.005 };
const FIXTURE = JSON.parse(zlib.gunzipSync(fs.readFileSync(path.join(__dirname, 'fixtures', 'prices-pl.json.gz'))));
const PRICE = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'data', 'prices-pl-2025.json'), 'utf8')).price;
const W = FIXTURE.weather2025;
const HOURS = {
  startMs: Date.parse(W.start), ghi: W.ghi, diffuse: W.diffuse, dni: W.dni,
  temp: W.t2m.map(v => (v == null ? null : v / 10)),
};
const warsaw = (tilt, az, extra = {}) => E.marketValue(
  M.hourlyYield(HOURS, 52.23, 21.01, tilt, az, { soilingClass: 'Dfb', keepHours: true, ...extra }).hourly, PRICE);

test('altPrice: the same price gives the old break-even; by hand otherwise', () => {
  const base = { ...INPUTS, yieldKwh: 1000, altYieldKwh: 1100, extraOm: 2 };
  assert.equal(E.breakEvenExtraInvestment({ ...base, altPrice: INPUTS.price }), E.breakEvenExtraInvestment(base));
  const npvOf = (price, om, y) => E.npv(INPUTS.rate, E.cashFlows({ ...INPUTS, price, om, yieldKwh: y }));
  const expected = npvOf(0.07, 12, 1100) - npvOf(0.06, 10, 1000);
  const got = E.breakEvenExtraInvestment({ ...base, price: 0.06, altPrice: 0.07 });
  assert.ok(Math.abs(got - expected) < 1e-9);
});

test('Warsaw 2025: the tracker is worth more per kWh than the fixed array, as in the study', async () => {
  const { yearStudy } = await import('../tools/price-study.mjs');
  const s = yearStudy(2025);
  const fixed = warsaw(s.bestEnergy.tilt, 180);
  const tracker = warsaw(0, 180, { mounting: 'single-axis', trackerGcr: 0.35 });
  assert.ok(Math.abs(tracker.valueFactor - s.layouts.tracker.valueFactor) < 1e-12);
  assert.ok(tracker.valueFactor > fixed.valueFactor);
  // With the user's price as the mean market price, the tracker may cost more at market value.
  const level = { yieldKwh: fixed.kwh, altYieldKwh: tracker.kwh };
  const flat = E.breakEvenExtraInvestment({ ...INPUTS, ...level });
  const market = E.breakEvenExtraInvestment({
    ...INPUTS, ...level, price: INPUTS.price * fixed.valueFactor, altPrice: INPUTS.price * tracker.valueFactor,
  });
  // The market lowers both sides' revenue, but the tracker's less: its energy comes more in the
  // morning and evening, so it may cost more than at a flat price (76 → 121 per kWp here).
  assert.ok(market > flat * 1.5, `${market} vs ${flat}`);
});

test('bifacial rows keep a value factor close to the monofacial rows\'', () => {
  const mono = warsaw(38, 180), bi = warsaw(38, 180, { bifaciality: 0.7, bifacialGcr: 0.4 });
  assert.ok(bi.kwh > mono.kwh);
  assert.ok(Math.abs(bi.valueFactor - mono.valueFactor) < 0.03, `${bi.valueFactor} vs ${mono.valueFactor}`);
});
