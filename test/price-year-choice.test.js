// Run with: node --test
// The price year in the app (issue #126): every year the setting offers has its price file, and
// the app's code path gives the six-year study's numbers.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const M = require('../solar-model.js');
const E = require('../economics.js');
const B = require('../battery.js');

const root = path.join(__dirname, '..');
const read = (f) => fs.readFileSync(path.join(root, f), 'utf8');
const prices = (y) => JSON.parse(read(`data/prices-pl-${y}.json`));
const data = import('../tools/price-data.mjs');

test('the setting offers exactly the recorded years, each with its price file and licence', async () => {
  const { yearData, YEARS } = await data;
  const options = [...read('index.html').matchAll(/<option value="pl-(\d{4})" data-i18n="econ\.marketPlOpt" data-i18n-year="(\d{4})">([^<]*)</g)];
  assert.deepEqual(options.map(o => Number(o[1])), [...YEARS].reverse());
  for (const [, value, label, text] of options) {
    assert.equal(value, label);
    assert.ok(text.endsWith(value));
    const p = prices(value), d = yearData(Number(value));
    assert.equal(p.year, d.year);
    assert.equal(Date.parse(p.start), d.hours.startMs, 'the prices start with the weather');
    assert.deepEqual(p.price, d.price);
    assert.match(p.license, /CC BY 4\.0.*SMARD/);
  }
});

test('Warsaw, every year: the app\'s files give the study\'s numbers, and the note quotes their range', async () => {
  const { yearData, YEARS, LAT, LON, KOPPEN } = await data;
  const { batteryStudy, RATE } = await import('../tools/battery-study.mjs');
  const breakEven = {};
  for (const y of YEARS) {
    const s = batteryStudy(y), { price } = prices(y);
    breakEven[y] = s.batteries.find(b => b.power === 0.5 && b.hours === 2).breakEvenPerKwh;
    const energy = M.hourlyYield(yearData(y).hours, LAT, LON, s.tilt, 180, { soilingClass: KOPPEN, keepHours: true }).hourly;
    assert.ok(Math.abs(E.marketValue(energy, price).stopped.stopFactor - s.stopped.valueFactor) < 1e-12, `${y}`);
    const o = { power: 0.5, energy: 1, limit: Infinity, stopBelowZero: true };
    const extra = B.yearWithBattery(energy, price, o).revenue - B.yearWithoutBattery(energy, price, o);
    assert.ok(Math.abs(extra * B.annuity(RATE, B.LIFE_YEARS) - breakEven[y]) < 1e-6, `${y}`);
  }
  const v = [2022, 2023, 2024, 2025].map(y => Math.round(breakEven[y])), app = read('app.js');
  assert.ok(app.includes(`breaks even at ${Math.min(...v)} to ${Math.max(...v)} EUR per kWh`));
  assert.ok(app.includes(`od ${Math.min(...v)} do ${Math.max(...v)} EUR za kWh`));
});
