// Does the price year move the best grid connection at market value? (issue #132)
// Run from the repo root: node tools/connection-price-years.mjs
// Warsaw, fixed south at 38° and a tracker at GCR 0.35 (as in issue #130). Each year 2020–2025
// pairs its NASA POWER hourly weather with that year's Polish day-ahead prices, as the app does,
// and the user's price (0.10) is the year's mean price. At each DC/AC step the clipped profile
// is priced hour by hour (economics.js marketValue), so the step keeps some energy at its own
// value factor (connectionSizing priceFactor, issue #113); optionally switched off below zero
// (issue #115).
// A connection is chosen on one basis (flat price, one price year, all six years) and judged on
// another: its "regret" is the NPV per kWp it gives up against the best connection there.
import { createRequire } from 'node:module';
import { yearData, YEARS } from './price-data.mjs';
import { profile, COSTS, INPUTS, STEPS, LAYOUTS } from './clipping-years.mjs';
const require = createRequire(import.meta.url);
const M = require('../solar-model.js');
const E = require('../economics.js');

const KWP = 1000;

// One year: energy before clipping and, at each step, the energy kept and its value in kWh
// at the year's mean price (revenue / mean), so years with different price levels add up.
export function yearSteps(year, layout, stop) {
  const hourly = profile(year, layout), price = yearData(year).price;
  const kwh = hourly.reduce((a, v) => a + v, 0);
  const steps = STEPS.map(ratio => {
    const m = E.marketValue(hourly.map(e => Math.min(e, 1 / ratio)), price);
    const kept = stop ? m.stopped : m;
    return { ratio, kept: kept.kwh, value: kept.revenue * 1000 / m.mean, flatShare: M.clippedShare(hourly, ratio) };
  });
  return { year, kwh, steps };
}

// connectionSizing inputs from kept energy and value: share clipped (or stopped) and the kept
// energy's value factor.
function sizing({ kwh, steps }, cost, flat = false) {
  return E.connectionSizing({
    kWp: KWP, yieldKwh: kwh, costPerMw: cost,
    steps: steps.map(s => (flat
      ? { ratio: s.ratio, share: s.flatShare }
      : { ratio: s.ratio, share: 1 - s.kept / kwh, priceFactor: s.kept > 0 ? s.value / s.kept : 0 })),
  }, INPUTS);
}

function mean(years) {
  const n = years.length, kwh = years.reduce((a, y) => a + y.kwh, 0) / n;
  return {
    year: 'six years', kwh,
    steps: STEPS.map((ratio, i) => ({
      ratio,
      kept: years.reduce((a, y) => a + y.steps[i].kept, 0) / n,
      value: years.reduce((a, y) => a + y.steps[i].value, 0) / n,
      flatShare: years.reduce((a, y) => a + y.steps[i].flatShare * y.kwh, 0) / n / kwh,
    })),
  };
}

export function priceYears(layout, stop) {
  const years = YEARS.map(y => yearSteps(y, layout, stop));
  const all = mean(years);
  const bases = [...years, all];
  return COSTS.map(cost => {
    const judged = bases.map(b => sizing(b, cost));
    const npvAt = (j, ratio) => judged[j].rows.find(r => r.ratio === ratio).siteNpv / KWP;
    const loss = (j, ratio) => judged[j].best.siteNpv / KWP - npvAt(j, ratio);
    const last = bases.length - 1;
    const choices = [
      { basis: 'flat price, six years', ratio: sizing(all, cost, true).best.ratio },
      ...bases.map((b, j) => ({ basis: String(b.year), ratio: judged[j].best.ratio, vf: judged[j].best.priceFactor })),
    ].map(c => {
      const losses = years.map((_, j) => loss(j, c.ratio)), worst = Math.max(...losses);
      return { ...c, onSix: loss(last, c.ratio), worst, worstYear: years[losses.indexOf(worst)].year };
    });
    return { cost, choices };
  });
}

if (process.argv[1]?.replace(/\\/g, '/').endsWith('tools/connection-price-years.mjs')) {
  for (const layout of Object.keys(LAYOUTS)) {
    for (const stop of [false, true]) {
      console.log(`\n${layout}, ${stop ? 'switched off below zero' : 'paid below zero'}`);
      for (const { cost, choices } of priceYears(layout, stop)) {
        console.log(`  connection ${cost} per MW: basis | best DC/AC | kept value factor | NPV lost per kWp on six years | in the worst year`);
        for (const c of choices) console.log(`    ${c.basis} | ${c.ratio.toFixed(2)} | ${c.vf?.toFixed(3) ?? ''} | ${c.onSix.toFixed(3)} | ${c.worst.toFixed(3)} (${c.worstYear})`);
      }
    }
  }
}
