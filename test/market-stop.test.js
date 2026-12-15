// Run with: node --test
// Switching the array off below zero (issue #115): the connection steps at market value keep
// only the hours at or above zero.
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
const HOURLY = M.hourlyYield(HOURS, 52.23, 21.01, 38, 180, { soilingClass: 'Dfb', keepHours: true }).hourly;
const TOTAL = HOURLY.reduce((a, v) => a + v, 0);

// As in app.js: each step's kept energy and its value factor, feeding or switched off.
const stepsOf = (stop) => RATIOS.map(ratio => {
  const m = E.marketValue(HOURLY.map(e => Math.min(e, 1 / ratio)), PRICE);
  const kept = stop ? m.stopped : m;
  return { ratio, share: 1 - kept.kwh / TOTAL, priceFactor: kept.revenue / kept.kwh * 1000 / m.mean, revenue: kept.revenue };
});
const FEED = stepsOf(false), STOP = stepsOf(true);

test('switched off, a step keeps the energy of the hours at or above zero and never earns less', () => {
  for (let i = 0; i < RATIOS.length; i += 10) {
    const limit = 1 / RATIOS[i];
    const kept = HOURLY.reduce((a, e, h) => a + (PRICE[h] >= 0 ? Math.min(e, limit) : 0), 0);
    assert.ok(Math.abs((1 - STOP[i].share) * TOTAL - kept) < 1e-9, `DC/AC ${RATIOS[i]}`);
    assert.ok(STOP[i].revenue >= FEED[i].revenue);
    assert.ok(STOP[i].share >= FEED[i].share);
  }
});

test('Warsaw 2025: switched off, the best DC/AC at market value is lower than feeding', () => {
  const best = (steps, cost) => E.connectionSizing({ kWp: 1000, yieldKwh: TOTAL, steps, costPerMw: cost }, INPUTS).best.ratio;
  for (const cost of [20000, 50000, 150000]) {
    const feed = best(FEED, cost), stop = best(STOP, cost);
    assert.ok(stop < feed, `${cost}: ${stop} vs ${feed}`);
  }
});
