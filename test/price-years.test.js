// Run with: node --test
// Solar's market value and a battery in every year 2020–2025 (issue #124), a study:
// tools/price-years.mjs prints the table.
const test = require('node:test');
const assert = require('node:assert/strict');

const data = import('../tools/price-data.mjs');
const study = import('../tools/price-years.mjs');

test('every recorded year is whole, hourly and carries its licence', async () => {
  const { yearData, YEARS } = await data;
  assert.deepEqual(YEARS, [2020, 2021, 2022, 2023, 2024, 2025]);
  for (const y of YEARS) {
    const d = yearData(y), hours = (Date.UTC(y + 1, 0, 1) - Date.UTC(y, 0, 1)) / 3600000;
    assert.equal(d.price.length, hours, `${y}`);
    assert.ok(d.price.every(Number.isFinite), `${y}`);
    for (const k of ['ghi', 'diffuse', 'dni', 'temp']) assert.equal(d.hours[k].length, hours, `${y} ${k}`);
    assert.equal(d.hours.startMs, Date.UTC(y, 0, 1));
    assert.match(d.license, /^CC BY 4\.0.*SMARD\.de/);
  }
  assert.throws(() => yearData(2019), /no recorded prices/);
});

test('by hand: the seasonal and hourly parts, and the daily spread', async () => {
  const { splitFactor, dailySpread } = await study;
  // Two hours in January at 10 and 30 (mean 20), two in February at 50 and 70 (mean 60); the
  // year's mean is 40. All the energy falls in the cheap hour of each month, 1 and 3 kWh.
  const start = Date.UTC(2023, 0, 31, 22);
  const s = splitFactor([1, 0, 3, 0], [10, 30, 50, 70], start);
  assert.ok(Math.abs(s.seasonal - (1 * 20 + 3 * 60) / 4 / 40) < 1e-12);
  assert.ok(Math.abs(s.hourly - (1 * 10 + 3 * 50) / (1 * 20 + 3 * 60)) < 1e-12);
  const day = Array.from({ length: 24 }, (_, h) => h);
  assert.equal(dailySpread([...day, ...day.map(v => 2 * v)]), (23 + 46) / 2);
});

test('six years: the sunny hours lose value, and a battery follows the daily spread', async () => {
  // When written, the hourly part: 1.069, 1.020, 0.849, 0.884, 0.716, 0.615.
  const { yearRow } = await study;
  const r = Object.fromEntries([2020, 2021, 2022, 2023, 2024, 2025].map(y => [y, yearRow(y)]));
  for (const x of Object.values(r)) assert.ok(Math.abs(x.seasonal * x.hourly - x.valueFactor) < 1e-9, `${x.year}`);
  assert.ok(r[2020].hourly > r[2021].hourly && r[2021].hourly > 1);
  assert.ok(r[2022].hourly < 0.9 && r[2023].hourly < 0.9);
  assert.ok(r[2023].hourly > r[2022].hourly, 'not a straight line: 2023 recovered a little');
  assert.ok(r[2024].hourly < r[2023].hourly - 0.1 && r[2025].hourly < r[2024].hourly - 0.05);
  // 2022 had no hour below zero, and a battery was already worth most of what it was in 2025.
  assert.equal(r[2022].negativeHours, 0);
  assert.ok(r[2022].battery.extra > 0.8 * r[2025].battery.extra);
  const order = (key) => Object.values(r).sort((a, b) => key(a) - key(b)).map(x => x.year);
  assert.deepEqual(order(x => x.battery.extra).slice(0, 4), order(x => x.spread).slice(0, 4));
});
