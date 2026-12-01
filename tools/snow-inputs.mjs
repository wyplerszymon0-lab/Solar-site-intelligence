// Inputs for the pvlib reference of the Townsend snow loss (issue #77). Run from the repo root:
//   node tools/snow-inputs.mjs > snow-inputs.json
//   python test/fixtures/make-snow-pvlib.py snow-inputs.json > test/fixtures/snow-pvlib.json
// Each case is one year of monthly inputs as monthlyYield hands them to townsendSnowLoss:
// the snow climatology of the recorded NASA POWER daily series, or a single year of it, with
// the app's own monthly temperature and plane-of-array irradiation. The JSON is not committed.
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { fileURLToPath } from 'node:url';
const require = createRequire(import.meta.url);
const M = require('../solar-model.js');
const fixture = (name) => fileURLToPath(new URL('../test/fixtures/' + name, import.meta.url));

export const SITES = [['warsaw', 52.23], ['oslo', 59.91], ['madrid', 40.42], ['lisbon', 38.72],
  ['cairo', 30.04], ['sydney', -33.87], ['johannesburg', -26.2]];
export const GEOMETRIES = [
  { mounting: 'fixed', slantHeight: 1.7, lowerEdgeHeight: 0.5, stringFactor: 1 },
  { mounting: 'fixed', slantHeight: 1.7, lowerEdgeHeight: 1.0, stringFactor: 1 },
  { mounting: 'fixed', slantHeight: 3.4, lowerEdgeHeight: 1.5, stringFactor: 0.75 },
  { mounting: 'fixed', slantHeight: 1.7, lowerEdgeHeight: 1.0, stringFactor: 1, bifaciality: 0.7, gcr: 0.4 },
  { mounting: 'single-axis', slantHeight: 0.85, lowerEdgeHeight: 1.0, stringFactor: 1, limit: 60 },
];

export function snowSite(name) {
  const series = M.parsePowerMonthly(require(fixture(`nasa-power-monthly-${name}.json`)));
  const snow = M.parsePowerSnow(JSON.parse(gunzipSync(readFileSync(fixture(`nasa-power-snow-${name}.json.gz`)))));
  return { series, clim: M.climatologyFromSeries(series), snow, snowClim: M.snowClimatology(snow) };
}

export function yieldOptions(lat, g, snow) {
  const o = { snow, snowRows: { slantHeight: g.slantHeight, lowerEdgeHeight: g.lowerEdgeHeight, stringFactor: g.stringFactor } };
  if (g.mounting === 'single-axis') Object.assign(o, { mounting: 'single-axis', trackerLimit: g.limit });
  if (g.bifaciality) Object.assign(o, { bifaciality: g.bifaciality, bifacialGcr: g.gcr });
  return { o, tilt: Math.round(Math.abs(lat) * 0.75), az: lat >= 0 ? 180 : 0 };
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const cases = [];
  for (const [name, lat] of SITES) {
    const s = snowSite(name);
    // The climatology, and the year with the most snow.
    const worst = s.snow.reduce((a, b) => (b.snow.reduce((x, y) => x + y) > a.snow.reduce((x, y) => x + y) ? b : a));
    const runs = [['mean', s.clim, s.snowClim], [String(worst.year), s.series.find(y => y.year === worst.year), worst]];
    for (const [label, clim, snow] of runs) {
      for (const g of GEOMETRIES) {
        const { o, tilt, az } = yieldOptions(lat, g, snow);
        const r = M.monthlyYield(clim, lat, tilt, az, o);
        cases.push({ name, year: label, ...g, tilt: r.snowInputs.tilt,
          snow: snow.snow, events: snow.events, rh: snow.rh, temp: clim.temp,
          poa: r.snowInputs.poa, frontFraction: r.snowInputs.frontFraction });
      }
    }
  }
  console.log(JSON.stringify({ cases }));
}
