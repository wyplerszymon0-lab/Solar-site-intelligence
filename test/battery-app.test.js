// Run with: node --test
// The battery in the app (issue #119): the shared dispatch with the grid limit and the rule below zero.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const zlib = require('node:zlib');
const M = require('../solar-model.js');
const B = require('../battery.js');

const close = (a, b, tol = 1e-9) => assert.ok(Math.abs(a - b) < tol, `${a} vs ${b}`);
const ONE = { power: 1, energy: 1, roundTrip: 0.81 }; // 0.9 each way

test('the study\'s numbers: the defaults are no limit and the array off below zero', async () => {
  const { batteryStudy } = await import('../tools/battery-study.mjs');
  const b = batteryStudy(2025).batteries.find(x => x.power === 0.5 && x.hours === 4);
  close(b.extra, 49.34, 0.005);
  const r1 = B.dispatchDay([0.2, 0.6, 0.1], [-5, 20, 90], { power: 0.5, energy: 0.5 });
  const r2 = B.dispatchDay([0.2, 0.6, 0.1], [-5, 20, 90], { power: 0.5, energy: 0.5, limit: Infinity, stopBelowZero: true });
  assert.deepEqual(r1, r2);
});

test('by hand: under a grid limit the battery takes energy that would be clipped', () => {
  // 1 kWh of sun at 50 per MWh behind a 0.5 kW limit, then dark at 60. Without a battery 0.5 kWh
  // is sold (0.025). With one, the other 0.5 kWh is stored (0.45) and 0.405 sold later at 60.
  close(B.yearWithoutBattery([1, 0], [50, 60], { limit: 0.5 }), 0.025);
  const r = B.dispatchDay([1, 0], [50, 60], { ...ONE, limit: 0.5 });
  close(r.revenue, 0.025 + 0.405 * 60 / 1000);
  close(r.charged, 0.45);
});

test('by hand: feeding below zero, the battery soaks up the paid-for hour', () => {
  // 1 kWh of sun at −20 per MWh, then dark at 30. Feeding, no battery pays 0.02; the battery
  // takes all of it (0.9 stored) and sells 0.81 at 30.
  close(B.yearWithoutBattery([1, 0], [-20, 30], { stopBelowZero: false }), -0.02);
  const r = B.dispatchDay([1, 0], [-20, 30], { ...ONE, stopBelowZero: false });
  close(r.revenue, 0.81 * 30 / 1000);
});

test('Warsaw 2025 with a limit and feeding: a battery never earns less than none', () => {
  const F = JSON.parse(zlib.gunzipSync(fs.readFileSync(path.join(__dirname, 'fixtures', 'prices-pl.json.gz'))));
  const W = F.weather2025, price = F.prices.years[2025].price;
  const hours = { startMs: Date.parse(W.start), ghi: W.ghi, diffuse: W.diffuse, dni: W.dni, temp: W.t2m.map(v => (v == null ? null : v / 10)) };
  const energy = M.hourlyYield(hours, 52.23, 21.01, 38, 180, { soilingClass: 'Dfb', keepHours: true }).hourly;
  for (const options of [{ limit: 1 / 1.3, stopBelowZero: false }, { limit: 1 / 1.3, stopBelowZero: true }]) {
    const base = B.yearWithoutBattery(energy, price, options);
    const r = B.yearWithBattery(energy, price, { power: 0.25, energy: 0.5, ...options });
    assert.ok(r.revenue >= base - 1e-9, JSON.stringify(options));
    assert.ok(r.discharged <= r.charged * Math.sqrt(B.ROUND_TRIP) + 1e-9);
  }
  // Feeding below zero costs money, so the battery is worth more than with the array off.
  const extra = (o) => B.yearWithBattery(energy, price, { power: 0.25, energy: 0.5, ...o }).revenue - B.yearWithoutBattery(energy, price, o);
  assert.ok(extra({ stopBelowZero: false }) > extra({ stopBelowZero: true }));
});
