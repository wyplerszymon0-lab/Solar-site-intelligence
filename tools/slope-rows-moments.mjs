// Inputs for the pvlib reference of fixed rows on sloping ground (issue #83). Run from the
// repo root:
//   node tools/slope-rows-moments.mjs > slope-rows-moments.json
//   python test/fixtures/make-slope-rows-pvlib.py slope-rows-moments.json > test/fixtures/slope-rows-pvlib.json
// As tools/front-rows-moments.mjs: for each site, month and grade, the mean day's moments as
// the app spreads them (dayMoments): sun zenith and compass azimuth, and the horizontal beam
// (with the Hay–Davies circumsolar share) and isotropic diffuse of each moment. pvlib then
// shades each moment from the same inputs. The JSON is an intermediate file, not committed.
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const M = require('../solar-model.js');

const DEG = Math.PI / 180;
// name, lat, validation tilt (test/solar-model.test.js); two southern sites face north.
export const SITES = [['warsaw', 52.23, 47], ['lisbon', 38.72, 35], ['oslo', 59.91, 54],
  ['sydney', -33.87, 30], ['johannesburg', -26.2, 24]];
export const GRADES = [-0.1, -0.05, 0.05, 0.1];
export const GCR = 0.4;
export const BLOCKS = [2];

const cases = [];
for (const [name, lat, tilt] of SITES) {
  const c = M.parsePowerClimatology(require(`../test/fixtures/nasa-power-${name}.json`));
  const az = lat >= 0 ? 180 : 0, phi = lat * DEG;
  M.MEAN_DAY.forEach((n, m) => {
    const H = c.ghi[m], Hd = Math.min(c.diffuse[m], H), H0 = M.extraterrestrialDaily(lat, n);
    const A = H0 > 0 ? Math.min(1, (H - Hd) / H0) : 0;
    const d = (23.45 * Math.sin(2 * Math.PI * (284 + n) / 365)) * DEG;
    const moments = M.dayMoments(phi, d, { H, Hd, profile: 'collares-pereira-rabl' });
    const beamWeight = moments.reduce((s, x) => s + x.beam, 0);
    const rows = moments.map(x => {
      const Dh = Hd * x.diffuse, Bh = beamWeight > 0 ? Math.max(0, H - Hd) * x.beam / beamWeight : 0;
      const azSouth = Math.atan2(Math.sin(x.omega) * Math.cos(d), Math.sin(phi) * Math.cos(d) * Math.cos(x.omega) - Math.cos(phi) * Math.sin(d));
      return [Math.acos(x.cosZ) / DEG, (azSouth / DEG + 180 + 360) % 360, Bh + A * Dh, Dh - A * Dh];
    });
    for (const grade of GRADES) cases.push({ name, lat, tilt, azimuth: az, month: m, gcr: GCR, grade, blocks: BLOCKS, moments: rows });
  });
}
process.stdout.write(JSON.stringify({ cases }));
