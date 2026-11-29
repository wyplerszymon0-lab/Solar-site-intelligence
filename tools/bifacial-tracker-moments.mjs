// Inputs for the pvlib reference of the bifacial tracker's rear (issue #73). Run from the repo root:
//   node tools/bifacial-tracker-moments.mjs > bifacial-tracker-moments.json
//   python test/fixtures/make-bifacial-tracker-pvlib.py bifacial-tracker-moments.json > test/fixtures/bifacial-tracker-pvlib.json
// As tools/bifacial-moments.mjs, plus each moment's tracker rotation from the app's own
// trackerAngles (backtracking at the rows' GCR, the rotation limit), so pvlib gets the same
// row positions and only the rear geometry is compared. The JSON is not committed.
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const M = require('../solar-model.js');

const DEG = Math.PI / 180;
const SITES = [['lisbon', 38.72], ['warsaw', 52.23], ['oslo', 59.91], ['cairo', 30.04],
  ['sydney', -33.87], ['madrid', 40.42], ['johannesburg', -26.2]];
export const GEOMETRIES = [
  { gcr: 0.3, albedo: 0.2, limit: null }, { gcr: 0.45, albedo: 0.2, limit: 60 },
  { gcr: 0.3, albedo: 0.4, limit: 60 }, { gcr: 0.45, albedo: 0.4, limit: null },
];

const cases = [];
for (const [name, lat] of SITES) {
  const c = M.parsePowerClimatology(require(`../test/fixtures/nasa-power-${name}.json`));
  const phi = lat * DEG;
  M.MEAN_DAY.forEach((n, m) => {
    const H = c.ghi[m], Hd = Math.min(c.diffuse[m], H), H0 = M.extraterrestrialDaily(lat, n);
    const A = H0 > 0 ? Math.min(1, (H - Hd) / H0) : 0;
    const d = (23.45 * Math.sin(2 * Math.PI * (284 + n) / 365)) * DEG;
    const moments = M.dayMoments(phi, d, { H, Hd, profile: 'collares-pereira-rabl' });
    const beamWeight = moments.reduce((s, x) => s + x.beam, 0);
    for (const g of GEOMETRIES) {
      const rows = moments.map(x => {
        const Dh = Hd * x.diffuse, Bh = beamWeight > 0 ? Math.max(0, H - Hd) * x.beam / beamWeight : 0;
        const azSouth = Math.atan2(Math.sin(x.omega) * Math.cos(d), Math.sin(phi) * Math.cos(d) * Math.cos(x.omega) - Math.cos(phi) * Math.sin(d));
        const { rotation } = M.trackerAngles(lat, n, x.omega / DEG, { limit: g.limit, gcr: g.gcr });
        // Front: tilt |R|, facing east (90°) for R ≥ 0, west (270°) otherwise.
        return [Math.acos(x.cosZ) / DEG, (azSouth / DEG + 180 + 360) % 360, Bh + A * Dh, Dh - A * Dh,
          Math.abs(rotation), rotation >= 0 ? 90 : 270];
      });
      cases.push({ name, lat, month: m, ...g, moments: rows });
    }
  });
}
process.stdout.write(JSON.stringify({ cases }));
