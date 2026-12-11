// East–west layouts against south-facing rows, with and without a grid limit (issue #101).
// Run from the repo root: node tools/east-west-study.mjs
// One hectare (80% usable, 21% modules), 600/kWp, 0.08/kWh, 6%, 25 years, soiling by climate,
// NASA POWER hourly 2020 (the test fixture) for the clipping. Each layout at its best spacing
// and tilt for the site NPV, both swept from GCR 0.15 to 0.95:
//  - south: at each spacing the tilt that leaves the most energy after clipping (bestTilt, #99);
//  - east–west: tents of two slopes at 5–20°. Each slope sees the next tent's ridge as single
//    rows at half the tent's GCR (the blocking edge and the pitch are the same), so the row
//    model of #79 applies to each slope with rowGcr = GCR / 2. The mean day is symmetric, so one
//    slope's yield stands for both; the clipping uses the hourly mean of the two slopes.
// Then the break-even: how much less a kWp of east–west must cost for its best layout to match
// south's best site NPV.
import { createRequire } from 'node:module';
import fs from 'node:fs';
import zlib from 'node:zlib';
const require = createRequire(import.meta.url);
const M = require('../solar-model.js');
const C = require('../capacity.js');
const E = require('../economics.js');

export const INPUTS = { capex: 600, price: 0.08, rate: 0.06, om: 10, lifetime: 25, degradation: 0.005 };
export const GCRS = Array.from({ length: 33 }, (_, i) => Math.round((0.15 + i * 0.025) * 1000) / 1000);
export const EW_TILTS = [5, 8, 10, 12, 15, 20];
const F = JSON.parse(zlib.gunzipSync(fs.readFileSync(new URL('../test/fixtures/hourly-2020.json.gz', import.meta.url))));

export function siteStudy(name, koppen) {
  const s = F.sites.find(x => x.name === name);
  const clim = M.parsePowerClimatology(require(`../test/fixtures/nasa-power-${name}.json`));
  const hours = {
    startMs: Date.parse(s.nasa.start), ghi: s.nasa.ghi, diffuse: s.nasa.diffuse, dni: s.nasa.dni,
    temp: s.nasa.t2m.map(v => (v == null ? null : v / 10)),
  };
  const south = s.lat >= 0 ? 180 : 0;
  const memo = new Map();
  const once = (key, f) => { if (!memo.has(key)) memo.set(key, f()); return memo.get(key); };
  const hourly = (tilt, az) => once(`h${tilt}/${az}`, () => M.hourlyYield(hours, s.lat, s.lon, tilt, az, { soilingClass: koppen, keepHours: true }).hourly);
  const ewHourly = (tilt) => once(`ew${tilt}`, () => { const a = hourly(tilt, 90), b = hourly(tilt, 270); return a.map((v, i) => (v + b[i]) / 2); });
  const rows = (gcr) => ({ rowGcr: gcr, rowBlocks: 2, soilingClass: koppen });
  const kWpAt = (gcr) => C.siteCapacity({ areaM2: 10000, gcr, moduleEfficiency: 0.21, usableShare: 0.8 }).kWp;
  const kept = (profile, kWp, mw) => (mw ? 1 - M.clippedShare(profile, kWp / 1000 / mw) : 1);
  const value = (p, capex = INPUTS.capex) => {
    const r = E.densityEconomics([{ ...p, haPerKwp: 1 / p.kWp }], { ...INPUTS, capex }, { areaHa: 1 }).rows[0];
    return { ...p, siteNpv: r.siteNpv, lcoe: r.lcoe, dcac: p.mw ? p.kWp / 1000 / p.mw : null };
  };
  const ewYield = (gcr, tilt) => once(`ey${gcr}/${tilt}`, () => M.monthlyYield(clim, s.lat, tilt, 90, rows(gcr / 2)).annual);
  const ewPoints = (mw) => GCRS.flatMap(gcr => EW_TILTS.map(tilt => {
    const kWp = kWpAt(gcr);
    return { layout: 'east-west', gcr, tilt, kWp, mw, yieldKwh: ewYield(gcr, tilt) * kept(ewHourly(tilt), kWp, mw) };
  }));
  const southPoints = (mw) => {
    let start = M.bestTilt(clim, s.lat, south, { soilingClass: koppen }).tilt;
    return GCRS.map(gcr => {
      const kWp = kWpAt(gcr);
      const b = M.bestTilt(clim, s.lat, south, rows(gcr), { lo: 0, hi: 75, start, keep: (t) => kept(hourly(t, south), kWp, mw) });
      start = b.tilt;
      return { layout: 'south', gcr, tilt: b.tilt, kWp, mw, yieldKwh: b.yield };
    });
  };
  const best = (points, capex) => points.map(p => value(p, capex)).reduce((a, b) => (b.siteNpv > a.siteNpv ? b : a));
  // Per kWp in an open field, after clipping: south at its optimal tilt and at 10°, east–west at 10°.
  const opt = M.bestTilt(clim, s.lat, south, { soilingClass: koppen }).tilt;
  const sum = (p, r) => p.reduce((a, v) => a + v, 0) * (1 - M.clippedShare(p, r));
  const perKwp = (r) => ({ ratio: r, south: sum(hourly(opt, south), r), south10: sum(hourly(10, south), r), eastWest10: sum(ewHourly(10), r) });
  return {
    name, lat: s.lat, optTilt: opt, perKwp,
    compare(mw) {
      const sb = best(southPoints(mw)), ew = ewPoints(mw), eb = best(ew);
      // The capex cut per kWp at which east–west's best layout reaches south's best NPV.
      let lo = 0, hi = INPUTS.capex;
      if (eb.siteNpv >= sb.siteNpv) hi = 0;
      for (let i = 0; i < 40 && hi > 0; i++) {
        const mid = (lo + hi) / 2;
        if (best(ew, INPUTS.capex - mid).siteNpv >= sb.siteNpv) hi = mid; else lo = mid;
      }
      return { mw, south: sb, eastWest: eb, typical: value(ew.find(p => p.gcr === 0.9 && p.tilt === 10)), breakEven: hi };
    },
  };
}

if (process.argv[1]?.replace(/\\/g, '/').endsWith('tools/east-west-study.mjs')) {
  const k = (v) => Math.round(v / 100) * 100;
  for (const [name, koppen] of [['warsaw', 'Dfb'], ['lisbon', 'Csb']]) {
    const st = siteStudy(name, koppen);
    console.log(`\n${name} (${koppen}), south optimum ${st.optTilt}°, kWh/kWp after clipping (open field):`);
    for (const r of [1, 1.2, 1.4, 1.6, 2, 2.5, 3, 3.5]) {
      const p = st.perKwp(r);
      console.log(`  DC/AC ${r}: south ${Math.round(p.south)}, south 10° ${Math.round(p.south10)}, east–west 10° ${Math.round(p.eastWest10)}`);
    }
    for (const mw of [null, 1, 0.8, 0.6, 0.5, 0.4]) {
      const c = st.compare(mw);
      const f = (p) => `GCR ${p.gcr} at ${p.tilt}°, ${(p.kWp / 1000).toFixed(2)} MWp${p.dcac ? `, DC/AC ${p.dcac.toFixed(2)}` : ''}: NPV ${k(p.siteNpv)}, LCOE ${p.lcoe.toFixed(4)}`;
      console.log(`${mw ?? 'no limit'} MW\n  south      ${f(c.south)}\n  east–west  ${f(c.eastWest)}\n  E–W 0.9/10° NPV ${k(c.typical.siteNpv)}; break-even: E–W ${Math.round(c.breakEven)}/kWp cheaper`);
    }
  }
}
