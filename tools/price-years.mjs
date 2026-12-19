// Solar's market value and a battery behind the array in every recorded year (issue #124).
// Run from the repo root: node tools/price-years.mjs
// One row a year from tools/price-study.mjs and tools/battery-study.mjs: Warsaw, each year's
// Polish day-ahead prices on the same year's weather.
import { createRequire } from 'node:module';
import { yearData, YEARS, LAT, LON, KOPPEN } from './price-data.mjs';
import { yearStudy } from './price-study.mjs';
import { batteryStudy } from './battery-study.mjs';
const M = createRequire(import.meta.url)('../solar-model.js');

// The mean over the days (UTC) of the dearest hour less the cheapest, EUR/MWh: what a battery
// trades on.
export function dailySpread(price) {
  let sum = 0;
  for (let d = 0; d < price.length; d += 24) {
    const day = price.slice(d, d + 24);
    sum += Math.max(...day) - Math.min(...day);
  }
  return sum / (price.length / 24);
}

// The value factor as a product of two: seasonal, every kWh at its month's mean price (are the
// sunny months dear or cheap?), and hourly, the price earned over that (are the sunny hours dear
// or cheap within their month?).
export function splitFactor(energy, price, startMs) {
  const kwh = new Float64Array(12), sum = new Float64Array(12), n = new Float64Array(12);
  let eur = 0, total = 0, all = 0;
  energy.forEach((e, i) => {
    const m = new Date(startMs + i * 3600000).getUTCMonth();
    kwh[m] += e; sum[m] += price[i]; n[m]++;
    eur += e * price[i]; total += e; all += price[i];
  });
  const atMonth = kwh.reduce((a, k, m) => a + (n[m] ? k * sum[m] / n[m] : 0), 0);
  return { seasonal: atMonth / total / (all / price.length), hourly: eur / atMonth };
}

export function yearRow(year) {
  const s = yearStudy(year), { south, southStopped, tracker, eastWest10 } = s.layouts;
  const { hours, price } = yearData(year);
  const energy = M.hourlyYield(hours, LAT, LON, s.bestEnergy.tilt, 180, { soilingClass: KOPPEN, keepHours: true }).hourly;
  const battery = batteryStudy(year).batteries.find(b => b.power === 0.5 && b.hours === 2);
  return {
    year, mean: s.mean, negativeHours: s.negativeHours, spread: dailySpread(price),
    kwh: south.kwh, eur: south.eur, valueFactor: south.valueFactor, ...splitFactor(energy, price, hours.startMs), trackerFactor: tracker.valueFactor, eastWestFactor: eastWest10.valueFactor,
    stopGain: southStopped.eur / south.eur - 1,
    best: { tilt: s.bestRevenue.tilt, az: s.bestRevenue.az, gain: s.bestRevenue.eur / s.bestEnergy.eur - 1 },
    battery: { extra: battery.extra, breakEvenPerKwh: battery.breakEvenPerKwh, cycles: battery.cycles },
  };
}

if (process.argv[1]?.replace(/\\/g, '/').endsWith('tools/price-years.mjs')) {
  console.log('year | mean | spread EUR/MWh | h<0 | kWh/kWp | EUR/kWp | VF south = seasonal × hourly | VF tracker | VF E–W | off below 0 | best by revenue | battery 0.5 kW × 2 h: EUR/kWp/yr, break-even EUR/kWh, cycles');
  for (const r of YEARS.map(yearRow)) {
    console.log([r.year, r.mean.toFixed(1), r.spread.toFixed(1), r.negativeHours, Math.round(r.kwh), r.eur.toFixed(1),
      `${r.valueFactor.toFixed(3)} = ${r.seasonal.toFixed(3)} × ${r.hourly.toFixed(3)}`, r.trackerFactor.toFixed(3), r.eastWestFactor.toFixed(3), `+${(r.stopGain * 100).toFixed(1)}%`,
      `${r.best.tilt}° at ${r.best.az}° +${(r.best.gain * 100).toFixed(1)}%`,
      `${r.battery.extra.toFixed(1)}, ${Math.round(r.battery.breakEvenPerKwh)}, ${Math.round(r.battery.cycles)}`].join(' | '));
  }
}
