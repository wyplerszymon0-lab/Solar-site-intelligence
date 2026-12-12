// Run with: node --test
// What solar energy is worth on the Polish day-ahead market, 2020 against 2025 (issue #105),
// a study: tools/price-study.mjs prints the full tables.
const test = require('node:test');
const assert = require('node:assert/strict');

const study = import('../tools/price-study.mjs');
let cache = null;
const years = async () => {
  if (!cache) { const { yearStudy } = await study; cache = { 2020: yearStudy(2020), 2025: yearStudy(2025) }; }
  return cache;
};

test('the recorded prices: whole years, hourly, with the source and its licence', async () => {
  const zlib = require('node:zlib'), fs = require('node:fs'), path = require('node:path');
  const f = JSON.parse(zlib.gunzipSync(fs.readFileSync(path.join(__dirname, 'fixtures', 'prices-pl.json.gz'))));
  assert.match(f.prices.source, /SMARD\.de, CC BY 4\.0/);
  assert.equal(f.prices.years[2020].price.length, 8784);
  assert.equal(f.prices.years[2025].price.length, 8760);
  assert.equal(f.weather2025.ghi.length, 8760);
});

test('solar lost its premium: value factor above 1 in 2020, far below in 2025', async () => {
  // When written: south 1.04 in 2020 and 0.58 in 2025, mean price 46.7 and 104.3 EUR/MWh,
  // no hour below zero in 2020 and 311 in 2025.
  const y = await years();
  assert.ok(y[2020].layouts.south.valueFactor > 1);
  assert.ok(y[2025].layouts.south.valueFactor < 0.65);
  assert.equal(y[2020].negativeHours, 0);
  assert.ok(y[2025].negativeHours > 200);
});

test('2025: the best orientation by revenue turns south-east, and stopping below zero pays', async () => {
  // When written: 46° at 150° earns 2.7% more than the energy optimum (40° south); in 2020 0.2%.
  const y = await years(), gain = (s) => s.bestRevenue.eur / s.bestEnergy.eur - 1;
  assert.ok(y[2025].bestRevenue.az < 170, `${y[2025].bestRevenue.az}`);
  assert.ok(gain(y[2025]) > 0.015 && gain(y[2020]) < 0.005, `${gain(y[2025])} ${gain(y[2020])}`);
  assert.ok(y[2025].layouts.east35.valueFactor > y[2025].layouts.west35.valueFactor);
  // Stopping at negative prices: when written +4.5% revenue.
  assert.ok(y[2025].layouts.southStopped.eur / y[2025].layouts.south.eur - 1 > 0.03);
});

test('east–west still earns less than south, at market prices too', async () => {
  const y = await years();
  for (const s of Object.values(y)) assert.ok(s.layouts.eastWest10.eur < s.layouts.south.eur * 0.85, `${s.year}`);
});
