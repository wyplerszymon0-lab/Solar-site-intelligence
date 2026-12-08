// Inputs for the pvlib reference of the hourly bifacial rear (issue #95). Run from the repo root:
//   node tools/bifacial-hourly-moments.mjs > bifacial-hourly-moments.json
//   python test/fixtures/make-bifacial-hourly-pvlib.py bifacial-hourly-moments.json > test/fixtures/bifacial-hourly-pvlib.json
// Every daylight hour of the NASA POWER hourly 2020 fixture at the seven sites, with the sun
// where hourlyYield puts it (sunPosition at the half hour) and the light split as it splits
// it: beam-like on the horizontal (beam + Hay–Davies circumsolar) and isotropic diffuse.
// Trackers get the app's own rotations (backtracking at the rows' GCR, the limit), so pvlib
// sees the same row positions and only the rear geometry is compared. Not committed.
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
const require = createRequire(import.meta.url);
const M = require('../solar-model.js');

const DEG = Math.PI / 180, E0 = 1361; // W/m², as hourlyYield's SOLAR_CONSTANT × 1000
export const CASES = [
  { mount: 'fixed', gcr: 0.4, albedo: 0.25 },
  { mount: 'fixed', gcr: 0.6, albedo: 0.5 },
  { mount: 'tracker', gcr: 0.35, albedo: 0.25, limit: null },
  { mount: 'tracker', gcr: 0.45, albedo: 0.5, limit: 60 },
];
const F = JSON.parse(gunzipSync(readFileSync(new URL('../test/fixtures/hourly-2020.json.gz', import.meta.url))));
const cases = [];
for (const s of F.sites) {
  const startMs = Date.parse(s.nasa.start), tilt = Math.round(Math.abs(s.lat) * 0.75), az = s.lat >= 0 ? 180 : 0;
  for (const c of CASES) {
    const rows = [];
    s.nasa.ghi.forEach((G, i) => {
      const Dh = s.nasa.diffuse[i], B = s.nasa.dni[i];
      if (G == null || Dh == null || B == null || s.nasa.t2m[i] == null || G <= 0) return;
      const p = M.sunPosition(s.lat, s.lon, startMs + i * 3600000 + 1800000);
      const up = p.up > 0;
      const A = up ? Math.min(1, B / (E0 * (1 + 0.033 * Math.cos(2 * Math.PI * p.dayOfYear / 365)))) : 0;
      const cosZ = Math.max(p.up, 1e-9);
      const Bh = up ? (B + Dh * A / Math.max(p.up, 0.087)) * cosZ : 0;
      const zen = Math.acos(Math.min(1, Math.max(-1, p.up))) / DEG;
      const sunAz = (Math.atan2(p.east, p.north) / DEG + 360) % 360;
      let rowTilt = tilt, rowAz = az;
      if (c.mount === 'tracker') {
        const maxR = c.limit == null ? Math.PI / 2 : c.limit * DEG;
        const R = M.trackerRotation(p.east, cosZ, maxR, c.gcr).R;
        rowTilt = Math.abs(R) / DEG; rowAz = R >= 0 ? 90 : 270;
      }
      rows.push([i, Math.min(zen, 90), sunAz, Bh, Dh * (1 - A), rowTilt, rowAz].map(v => Math.round(v * 1e6) / 1e6));
    });
    cases.push({ name: s.name, lat: s.lat, lon: s.lon, tilt, azimuth: az, ...c, hours: rows });
  }
}
process.stdout.write(JSON.stringify({ cases }));
