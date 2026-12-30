// How much the clipped energy changes from year to year (issue #130).
// Run from the repo root: node tools/clipping-years.mjs
// Warsaw, NASA POWER hourly weather of 2020–2025 (tools/price-data.mjs), soiling by climate:
// the fixed south array at 38° and a single-axis tracker at GCR 0.35. For each year: the
// clipped share at DC/AC 1.1 to 1.5 and the best connection at a flat price with the
// connection-size economics (economics.js connectionSizing) on that year's energy.
// "Regret": the connection chosen on one year, judged on all six years' mean clipping,
// against the connection chosen on that mean, in NPV per kWp.
import { createRequire } from 'node:module';
import { yearData, YEARS, LAT, LON, KOPPEN } from './price-data.mjs';
const require = createRequire(import.meta.url);
const M = require('../solar-model.js');
const E = require('../economics.js');

export const RATIOS = [1.1, 1.2, 1.3, 1.4, 1.5];
export const COSTS = [20_000, 50_000, 150_000];
export const INPUTS = { capex: 600, price: 0.10, rate: 0.06, lifetime: 25 };
export const STEPS = Array.from({ length: 121 }, (_, i) => Math.round((1 + i * 0.01) * 100) / 100); // DC/AC 1.00–2.20
export const LAYOUTS = {
  fixed: { tilt: 38, az: 180, options: {} },
  tracker: { tilt: 0, az: 180, options: { mounting: 'single-axis', trackerGcr: 0.35 } },
};

export function profile(year, layout) {
  const { tilt, az, options } = LAYOUTS[layout];
  return M.hourlyYield(yearData(year).hours, LAT, LON, tilt, az, { soilingClass: KOPPEN, keepHours: true, ...options }).hourly;
}

// The best DC/AC at one connection cost, from the clipped share at each step; also the whole sizing.
export function bestRatio(kwh, shareAt, cost) {
  return E.connectionSizing({ kWp: 1000, yieldKwh: kwh, steps: STEPS.map(ratio => ({ ratio, share: shareAt(ratio) })), costPerMw: cost }, INPUTS);
}

export function clippingYears(layout) {
  const years = YEARS.map(year => {
    const p = profile(year, layout), kwh = p.reduce((a, v) => a + v, 0);
    const share = new Map(STEPS.map(r => [r, M.clippedShare(p, r)]));
    return { year, kwh, peak: Math.max(...p), share, best: COSTS.map(c => bestRatio(kwh, r => share.get(r), c).best.ratio) };
  });
  // Six years together: the mean energy and the energy-weighted mean clipped share.
  const kwh = years.reduce((a, y) => a + y.kwh, 0) / years.length;
  const meanShare = (r) => years.reduce((a, y) => a + y.share.get(r) * y.kwh, 0) / years.length / kwh;
  const regret = COSTS.map((c, i) => {
    const all = bestRatio(kwh, meanShare, c);
    const npvAt = (ratio) => all.rows.find(x => x.ratio === ratio).siteNpv / 1000;
    return { cost: c, best: all.best.ratio, worst: Math.max(...years.map(y => all.best.siteNpv / 1000 - npvAt(y.best[i]))) };
  });
  return { layout, years, kwh, meanShare, regret };
}

if (process.argv[1]?.replace(/\\/g, '/').endsWith('tools/clipping-years.mjs')) {
  const pct = (v) => (v * 100).toFixed(2) + '%';
  for (const layout of Object.keys(LAYOUTS)) {
    const s = clippingYears(layout);
    console.log(`\n${layout}: year | kWh/kWp | peak kW/kWp | clipped at DC/AC ${RATIOS.join(' / ')} | best DC/AC at ${COSTS.join(' / ')} per MW`);
    for (const y of s.years) console.log(`  ${y.year} | ${Math.round(y.kwh)} | ${y.peak.toFixed(3)} | ${RATIOS.map(r => pct(y.share.get(r))).join(' / ')} | ${y.best.join(' / ')}`);
    console.log(`  six years | ${Math.round(s.kwh)} | | ${RATIOS.map(r => pct(s.meanShare(r))).join(' / ')} | ${s.regret.map(r => r.best).join(' / ')}`);
    for (const r of s.regret) console.log(`  cost ${r.cost}: best on six years ${r.best}; the worst single year's choice loses ${r.worst.toFixed(3)} per kWp of NPV`);
  }
}
