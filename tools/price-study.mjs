// What solar energy is worth on the Polish day-ahead market, 2020 against 2025 (issue #105).
// Run from the repo root: node tools/price-study.mjs
// Warsaw, the hourly model (open field, 14% losses, soiling by climate) on NASA POWER hourly
// weather of the same year as the prices (test/fixtures/prices-pl.json.gz, recorded by
// tools/make-price-fixture.mjs; 2020 weather from hourly-2020.json.gz). Each hour's energy
// earns that hour's price. The value factor is the price earned over the year's mean price.
import { createRequire } from 'node:module';
import fs from 'node:fs';
import zlib from 'node:zlib';
const require = createRequire(import.meta.url);
const M = require('../solar-model.js');

const gz = (name) => JSON.parse(zlib.gunzipSync(fs.readFileSync(new URL(`../test/fixtures/${name}`, import.meta.url))));
const PRICES = gz('prices-pl.json.gz');
const H2020 = gz('hourly-2020.json.gz').sites.find(s => s.name === 'warsaw');
const LAT = 52.23, LON = 21.01, KOPPEN = 'Dfb';
const hoursOf = (s) => ({
  startMs: Date.parse(s.start ?? s.nasa.start), ...(['ghi', 'diffuse', 'dni'].reduce((o, k) => ({ ...o, [k]: (s.nasa ?? s)[k] }), {})),
  temp: (s.nasa ?? s).t2m.map(v => (v == null ? null : v / 10)),
});

export function yearStudy(year) {
  const hours = hoursOf(year === 2020 ? H2020 : PRICES.weather2025);
  const price = PRICES.prices.years[year].price;
  if (price.length !== hours.ghi.length) throw new Error(`${year}: ${price.length} prices for ${hours.ghi.length} hours`);
  const memo = new Map();
  const profile = (tilt, az, extra = {}) => {
    const key = `${tilt}/${az}/${extra.mounting ?? ''}`;
    if (!memo.has(key)) memo.set(key, M.hourlyYield(hours, LAT, LON, tilt, az, { soilingClass: KOPPEN, keepHours: true, ...extra }).hourly);
    return memo.get(key);
  };
  const mean = price.reduce((a, v) => a + v, 0) / price.length;
  // kWh/kWp, EUR/kWp and the value factor; `stop` leaves out the hours below zero.
  const value = (p, { stop = false } = {}) => {
    let kwh = 0, eur = 0;
    p.forEach((e, i) => { if (!(stop && price[i] < 0)) { kwh += e; eur += e * price[i] / 1000; } });
    return { kwh, eur, valueFactor: eur / kwh * 1000 / mean };
  };
  let bestEnergy = null;
  for (let t = 0; t <= 75; t++) { const v = value(profile(t, 180)); if (!bestEnergy || v.kwh > bestEnergy.kwh) bestEnergy = { ...v, tilt: t, az: 180 }; }
  let bestRevenue = null;
  for (let t = 20; t <= 60; t += 2) for (let az = 120; az <= 240; az += 5) {
    const v = value(profile(t, az));
    if (!bestRevenue || v.eur > bestRevenue.eur) bestRevenue = { ...v, tilt: t, az };
  }
  const south = profile(bestEnergy.tilt, 180);
  const ew = (() => { const a = profile(10, 90), b = profile(10, 270); return a.map((v, i) => (v + b[i]) / 2); })();
  const monthly = Array.from({ length: 12 }, (_, m) => {
    const i0 = (Date.UTC(year, m, 1) - hours.startMs) / 3600000, i1 = (Date.UTC(year, m + 1, 1) - hours.startMs) / 3600000;
    let kwh = 0, eur = 0, sum = 0;
    for (let i = i0; i < i1; i++) { kwh += south[i]; eur += south[i] * price[i]; sum += price[i]; }
    return eur / kwh / (sum / (i1 - i0));
  });
  return {
    year, mean, negativeHours: price.filter(v => v < 0).length, bestEnergy, bestRevenue, monthly,
    layouts: {
      south: value(south), southStopped: value(south, { stop: true }), eastWest10: value(ew),
      east35: value(profile(35, 90)), west35: value(profile(35, 270)),
      tracker: value(profile(0, 180, { mounting: 'single-axis', trackerGcr: 0.35 })),
    },
  };
}

if (process.argv[1]?.replace(/\\/g, '/').endsWith('tools/price-study.mjs')) {
  console.log(`Prices: ${PRICES.prices.source}, retrieved ${PRICES.retrieved}`);
  for (const year of [2020, 2025]) {
    const s = yearStudy(year), f = (v) => `${Math.round(v.kwh)} kWh/kWp, ${v.eur.toFixed(2)} EUR/kWp, value factor ${v.valueFactor.toFixed(3)}`;
    console.log(`\n${year}: mean ${s.mean.toFixed(2)} EUR/MWh, ${s.negativeHours} hours below zero`);
    for (const [k, v] of Object.entries(s.layouts)) console.log(`  ${k.padEnd(13)} ${f(v)}`);
    console.log(`  best by energy  ${s.bestEnergy.tilt}° ${s.bestEnergy.az}°: ${f(s.bestEnergy)}`);
    console.log(`  best by revenue ${s.bestRevenue.tilt}° ${s.bestRevenue.az}°: ${f(s.bestRevenue)} (+${((s.bestRevenue.eur / s.bestEnergy.eur - 1) * 100).toFixed(2)}%)`);
    console.log(`  monthly value factor (south): ${s.monthly.map(v => v.toFixed(2)).join(' ')}`);
  }
}
