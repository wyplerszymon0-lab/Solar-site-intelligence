// A battery behind the solar array on the Polish day-ahead market (issue #117).
// Run from the repo root: node tools/battery-study.mjs
// Warsaw, the fixed south array of the price study (#105) on NASA POWER hourly weather of 2020
// and 2025, with the Polish day-ahead prices of the same year (test/fixtures/prices-pl.json.gz).
// The battery charges from the array only and discharges to the grid. Each day is dispatched on
// its known day-ahead prices by dynamic programming over the state of charge, empty at midnight.
// The array is switched off below zero with and without the battery, so the battery is credited
// only with what it adds. Round-trip efficiency 85% and a 15-year life: NREL Annual Technology
// Baseline 2020, a 4-hour utility-scale lithium-ion system
// (https://atb-archive.nlr.gov/electricity/2020/index.php?t=st).
import { createRequire } from 'node:module';
import fs from 'node:fs';
import zlib from 'node:zlib';
const require = createRequire(import.meta.url);
const M = require('../solar-model.js');
const E = require('../economics.js');

const B = require('../battery.js');
// The dispatch lives in battery.js (issue #119), shared with the app.
export const { ROUND_TRIP, LIFE_YEARS, STEP, dispatchDay, yearWithBattery } = B;
export const RATE = 0.06;
const gz = (name) => JSON.parse(zlib.gunzipSync(fs.readFileSync(new URL(`../test/fixtures/${name}`, import.meta.url))));
const LAT = 52.23, LON = 21.01, KOPPEN = 'Dfb';

export const SIZES = [0.25, 0.5].flatMap(power => [1, 2, 4].map(hours => ({ power, hours, energy: power * hours })));

export function batteryStudy(year) {
  const prices = gz('prices-pl.json.gz');
  const s = year === 2020 ? gz('hourly-2020.json.gz').sites.find(x => x.name === 'warsaw').nasa : prices.weather2025;
  const hours = {
    startMs: Date.parse(s.start), ghi: s.ghi, diffuse: s.diffuse, dni: s.dni,
    temp: s.t2m.map(v => (v == null ? null : v / 10)),
  };
  const price = prices.prices.years[year].price;
  // The fixed south array at its best tilt by energy, as in the price study.
  let best = null;
  for (let t = 20; t <= 50; t++) {
    const e = M.hourlyYield(hours, LAT, LON, t, 180, { soilingClass: KOPPEN, keepHours: true }).hourly;
    const kwh = e.reduce((a, v) => a + v, 0);
    if (!best || kwh > best.kwh) best = { tilt: t, kwh, energy: Array.from(e) };
  }
  const mean = price.reduce((a, v) => a + v, 0) / price.length;
  const base = E.marketValue(best.energy, price);
  const annuity = B.annuity(RATE, LIFE_YEARS);
  return {
    year, tilt: best.tilt, kwh: best.kwh, mean,
    // Revenue per kWh the array produced, over the mean price: the same measure with and without the battery.
    stopped: { revenue: base.stopped.revenue, valueFactor: base.stopped.revenue / best.kwh * 1000 / mean },
    batteries: SIZES.map(b => {
      const r = yearWithBattery(best.energy, price, b);
      const extra = r.revenue - base.stopped.revenue;
      return {
        ...b, revenue: r.revenue, extra, cycles: r.cycles,
        valueFactor: r.revenue / best.kwh * 1000 / mean,
        breakEvenPerKwh: extra * annuity / b.energy,
      };
    }),
  };
}

if (process.argv[1]?.replace(/\\/g, '/').endsWith('tools/battery-study.mjs')) {
  for (const year of [2020, 2025]) {
    const s = batteryStudy(year);
    console.log(`\n${year}: south ${s.tilt}°, ${Math.round(s.kwh)} kWh/kWp, mean price ${s.mean.toFixed(2)} EUR/MWh`);
    console.log(`  no battery, off below zero: ${s.stopped.revenue.toFixed(2)} EUR/kWp, value factor ${s.stopped.valueFactor.toFixed(3)}`);
    for (const b of s.batteries) {
      console.log(`  ${b.power} kW × ${b.hours} h (${b.energy} kWh): +${b.extra.toFixed(2)} EUR/kWp a year, ` +
        `${Math.round(b.cycles)} cycles, value factor ${b.valueFactor.toFixed(3)}, break-even ${Math.round(b.breakEvenPerKwh)} EUR/kWh`);
    }
  }
}
