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

export const ROUND_TRIP = 0.85, LIFE_YEARS = 15, RATE = 0.06;
export const STEP = 0.01; // kWh per kWp: the state-of-charge grid
const gz = (name) => JSON.parse(zlib.gunzipSync(fs.readFileSync(new URL(`../test/fixtures/${name}`, import.meta.url))));
const LAT = 52.23, LON = 21.01, KOPPEN = 'Dfb';

// One day: pv[h] kWh/kWp and price[h] per MWh, h = 0…n−1. The battery: power kW and energy kWh
// per kWp, efficiency split evenly between charging and discharging. Returns the best revenue
// (per kWp, the price's currency) and the energy charged and discharged.
export function dispatchDay(pv, price, { power, energy, roundTrip = ROUND_TRIP, step = STEP }) {
  const leg = Math.sqrt(roundTrip), levels = Math.round(energy / step), n = pv.length;
  const NEG = -Infinity;
  // value[i]: the best revenue from hour h to the end with the battery at level i (empty at the end).
  let value = new Float64Array(levels + 1).fill(NEG); value[0] = 0;
  const choice = [];
  for (let h = n - 1; h >= 0; h--) {
    const next = value, cur = new Float64Array(levels + 1).fill(NEG), pick = new Int32Array(levels + 1);
    const p = price[h] / 1000, sold = p >= 0 ? pv[h] : 0; // below zero the array is off
    const up = Math.min(levels, Math.floor(Math.min(pv[h], power) * leg / step + 1e-9)); // levels charged this hour
    const down = Math.floor(power / step + 1e-9);                                           // levels discharged
    for (let i = 0; i <= levels; i++) {
      let best = NEG, arg = i;
      for (let j = Math.max(0, i - down); j <= Math.min(levels, i + up); j++) {
        if (next[j] === NEG) continue;
        let cash;
        if (j > i) { // charge (j − i)·step into the battery from the array's energy
          const drawn = (j - i) * step / leg;
          cash = (p >= 0 ? pv[h] - drawn : 0) * p;
        } else cash = (sold + (i - j) * step * leg) * p;
        if (cash + next[j] > best) { best = cash + next[j]; arg = j; }
      }
      cur[i] = best; pick[i] = arg;
    }
    choice[h] = pick; value = cur;
  }
  let i = 0, charged = 0, discharged = 0;
  for (let h = 0; h < n; h++) {
    const j = choice[h][i];
    if (j > i) charged += (j - i) * step; else discharged += (i - j) * step * leg;
    i = j;
  }
  return { revenue: value[0], charged, discharged };
}

// A year: hourly energy and prices from 00:00 UTC, in days of 24 hours. A day starts at 01:00 or
// 02:00 Polish time, after the evening peak and before sunrise, so ending each day empty costs little.
export function yearWithBattery(energy, price, battery) {
  let revenue = 0, charged = 0, discharged = 0;
  for (let d = 0; d < energy.length; d += 24) {
    const r = dispatchDay(energy.slice(d, d + 24), price.slice(d, d + 24), battery);
    revenue += r.revenue; charged += r.charged; discharged += r.discharged;
  }
  return { revenue, charged, discharged };
}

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
  const annuity = Array.from({ length: LIFE_YEARS }, (_, t) => 1 / (1 + RATE) ** (t + 1)).reduce((a, v) => a + v, 0);
  return {
    year, tilt: best.tilt, kwh: best.kwh, mean,
    // Revenue per kWh the array produced, over the mean price: the same measure with and without the battery.
    stopped: { revenue: base.stopped.revenue, valueFactor: base.stopped.revenue / best.kwh * 1000 / mean },
    batteries: SIZES.map(b => {
      const r = yearWithBattery(best.energy, price, b);
      const extra = r.revenue - base.stopped.revenue;
      return {
        ...b, revenue: r.revenue, extra, cycles: r.discharged / (b.energy * Math.sqrt(ROUND_TRIP)),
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
