// Records NASA POWER's monthly temperature and precipitation climatology at the PVGIS
// validation sites, for the Köppen–Geiger class and the soiling by climate (issue #89):
//   node tools/make-koppen-fixture.mjs   → test/fixtures/nasa-power-koppen.json
// Only T2M and PRECTOTCORR are kept (°C; mm a day), with the API's version and period.
// One request at a time, with a pause, as NASA asks of automated clients.
import { createRequire } from 'node:module';
import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const M = require('../solar-model.js');
const out = fileURLToPath(new URL('../test/fixtures/nasa-power-koppen.json', import.meta.url));
const headers = { 'User-Agent': 'solar-site-intelligence validation probe' };
const pause = (ms) => new Promise(r => setTimeout(r, ms));

// The coordinates of the sites' other fixtures (tools/make-monthly-fixtures.mjs, check-power-period.mjs).
const SITES = {
  warsaw: [52.2297, 21.0122], lisbon: [38.72, -9.14], oslo: [59.91, 10.75], cairo: [30.04, 31.24],
  sydney: [-33.87, 151.21], madrid: [40.42, -3.70], johannesburg: [-26.2, 28.04],
};

const sites = {};
let api = null, range = null;
for (const [site, [lat, lon]] of Object.entries(SITES)) {
  const r = await fetch(M.powerClimatologyUrl(lat, lon), { headers });
  if (!r.ok) throw new Error(`${site}: HTTP ${r.status}`);
  const json = await r.json();
  const clim = M.parsePowerClimatology(json);
  if (!clim.precip) throw new Error(`${site}: no precipitation in the response`);
  api = json.header?.api?.version ?? api;
  range = json.header?.range ?? range;
  sites[site] = { lat, lon, temp: clim.temp, precip: clim.precip, koppen: M.climatologyKoppen(clim) };
  console.log(site, sites[site].koppen);
  await pause(2000);
}
const source = `NASA POWER climatology API ${api}, T2M and PRECTOTCORR, ${range}, retrieved ${new Date().toISOString().slice(0, 10)}`;
// One line per array of months.
const text = JSON.stringify({ source, sites }, null, 1).replace(/\[[^\]{}]*\]/g, (a) => a.replace(/\s+/g, ''));
writeFileSync(out, text + '\n');
