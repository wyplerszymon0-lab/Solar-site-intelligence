// Run with: node --test
// Grid connection size at market value (issue #113): each step's kept energy at its own value
// factor on the Polish day-ahead market, 2025.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const zlib = require('node:zlib');
const M = require('../solar-model.js');
const E = require('../economics.js');

const INPUTS = { capex: 600, price: 0.1, rate: 0.06, om: 10, lifetime: 25, degradation: 0.005 };
const RATIOS = Array.from({ length: 171 }, (_, i) => Math.round((0.8 + i * 0.01) * 100) / 100);
const FIXTURE = JSON.parse(zlib.gunzipSync(fs.readFileSync(path.join(__dirname, 'fixtures', 'prices-pl.json.gz'))));
const PRICE = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'data', 'prices-pl-2025.json'), 'utf8')).price;
const W = FIXTURE.weather2025;
const HOURS = {
  startMs: Date.parse(W.start), ghi: W.ghi, diffuse: W.diffuse, dni: W.dni,
  temp: W.t2m.map(v => (v == null ? null : v / 10)),
};
// The steps as the app builds them: flat (share only) and at market value (share and value factor).
function steps(options = {}, tilt = 38) {
  const hourly = M.hourlyYield(HOURS, 52.23, 21.01, tilt, 180, { soilingClass: 'Dfb', keepHours: true, ...options }).hourly;
  const total = hourly.reduce((a, v) => a + v, 0);
  return {
    total, hourly,
    flat: RATIOS.map(ratio => ({ ratio, share: M.clippedShare(hourly, ratio) })),
    market: RATIOS.map(ratio => {
      const m = E.marketValue(hourly.map(e => Math.min(e, 1 / ratio)), PRICE);
      return { ratio, share: 1 - m.kwh / total, priceFactor: m.valueFactor };
    }),
  };
}
const FIXED = steps();
const size = (s, costPerMw) => E.connectionSizing({ kWp: 1000, yieldKwh: FIXED.total, steps: s, costPerMw }, INPUTS);

test('priceFactor: 1 gives the old result; by hand otherwise', () => {
  const plain = [{ ratio: 1, share: 0 }, { ratio: 1.5, share: 0.02 }];
  const a = E.connectionSizing({ kWp: 1000, yieldKwh: 1000, steps: plain, costPerMw: 50000 }, INPUTS);
  const b = E.connectionSizing({ kWp: 1000, yieldKwh: 1000, steps: plain.map(s => ({ ...s, priceFactor: 1 })), costPerMw: 50000 }, INPUTS);
  assert.deepEqual(a.rows.map(r => r.siteNpv), b.rows.map(r => r.siteNpv));
  const c = E.connectionSizing({ kWp: 1000, yieldKwh: 1000, steps: [{ ratio: 1.5, share: 0.02, priceFactor: 0.6 }], costPerMw: 50000 }, INPUTS);
  const npv = E.npv(INPUTS.rate, E.cashFlows({ ...INPUTS, price: 0.06, yieldKwh: 980 }));
  assert.ok(Math.abs(c.rows[0].siteNpv - (1000 * npv - 50000 * 1000 / 1000 / 1.5)) < 1e-6);
});

test('the market steps agree with the flat ones on the energy clipped', () => {
  for (let i = 0; i < RATIOS.length; i += 10) {
    assert.ok(Math.abs(FIXED.market[i].share - FIXED.flat[i].share) < 1e-12, `DC/AC ${RATIOS[i]}`);
  }
});

test('Warsaw 2025: the clipped energy is cheap, so the value factor of what is kept rises with DC/AC', () => {
  const at = (r) => FIXED.market.find(s => s.ratio === r);
  assert.ok(at(1.5).priceFactor > at(1).priceFactor);
  // The energy clipped at DC/AC 1.5 alone, priced hour by hour: worth less per kWh than the array's.
  const clipped = FIXED.hourly.map(e => Math.max(0, e - 1 / 1.5));
  const array = E.marketValue(FIXED.hourly, PRICE), lost = E.marketValue(clipped, PRICE);
  assert.ok(lost.kwh > 0);
  assert.ok(lost.valueFactor < array.valueFactor, `${lost.valueFactor} vs ${array.valueFactor}`);
});

test('Warsaw 2025: the best DC/AC is higher at market value than at a flat price', () => {
  for (const cost of [20000, 50000, 150000]) {
    const flat = size(FIXED.flat, cost).best.ratio, market = size(FIXED.market, cost).best.ratio;
    assert.ok(market > flat + 0.1, `${cost}: ${market} vs ${flat}`);
  }
});
