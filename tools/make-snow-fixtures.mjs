// Records NASA POWER daily snowfall and relative humidity at the seven validation sites (issue #77):
//   node tools/make-snow-fixtures.mjs   → test/fixtures/nasa-power-snow-<site>.json.gz
// Same requests as the app makes (SolarModel.powerSnowUrl). One request at a time, with a
// pause, as NASA asks of automated clients.
import { createRequire } from 'node:module';
import { writeFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const M = require('../solar-model.js');
const fixture = (name) => fileURLToPath(new URL('../test/fixtures/' + name, import.meta.url));
const headers = { 'User-Agent': 'solar-site-intelligence validation probe' };
const today = new Date().toISOString().slice(0, 10);
const lastYear = new Date().getUTCFullYear() - 1;
const pause = (ms) => new Promise(r => setTimeout(r, ms));

const SITES = {
  warsaw: [52.23, 21.01], lisbon: [38.72, -9.14], oslo: [59.91, 10.75], cairo: [30.04, 31.24],
  madrid: [40.42, -3.70], sydney: [-33.87, 151.21], johannesburg: [-26.2, 28.04],
};

async function fetchJson(url) {
  for (let i = 1; ; i++) {
    try {
      const r = await fetch(url, { headers });
      if (!r.ok) throw new Error(`HTTP ${r.status} ${(await r.text()).slice(0, 100)}`);
      return await r.json();
    } catch (err) {
      if (i === 3) throw err;
      console.warn(`  ${err.message}; retrying in ${30 * i} s`);
      await pause(30_000 * i);
    }
  }
}

for (const [site, [lat, lon]] of Object.entries(SITES)) {
  const json = await fetchJson(M.powerSnowUrl(lat, lon, lastYear));
  const years = M.parsePowerSnow(json);
  writeFileSync(fixture(`nasa-power-snow-${site}.json.gz`), gzipSync(JSON.stringify({
    source: `NASA POWER daily API ${json.header?.api?.version ?? ''}, ${site} (${lat}, ${lon}), ` +
      `${years[0].year}-${years.at(-1).year}, retrieved ${today}`,
    parameters: json.parameters,
    properties: json.properties,
  }) + '\n'));
  console.log(`${site}: ${years.length} complete years`);
  await pause(5_000);
}
