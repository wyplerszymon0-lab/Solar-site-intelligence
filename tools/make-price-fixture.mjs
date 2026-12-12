// Records the data of the day-ahead price study (issue #105). Run from the repo root:
//   node tools/make-price-fixture.mjs   → test/fixtures/prices-pl.json.gz
// - Polish day-ahead prices for 2020 and 2025, EUR/MWh, from the Energy-Charts API
//   (Fraunhofer ISE), source Bundesnetzagentur | SMARD.de, CC BY 4.0. Stamps are the start of
//   each interval; 15-minute prices (since October 2025) are averaged to the UTC hour.
//   The API answers a week at a time and limits its rate, so one request every 10 s.
// - NASA POWER hourly weather for Warsaw in 2025, in the compact form of hourly-2020.json.gz
//   (the 2020 weather is already there).
import { writeFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import { fileURLToPath } from 'node:url';

const out = fileURLToPath(new URL('../test/fixtures/prices-pl.json.gz', import.meta.url));
const headers = { 'User-Agent': 'solar-site-intelligence validation probe' };
const pause = (ms) => new Promise(r => setTimeout(r, ms));
const day = (ms) => new Date(ms).toISOString().slice(0, 10);

async function fetchJson(url) {
  for (let i = 1; ; i++) {
    try {
      const r = await fetch(url, { headers });
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      return JSON.parse(await r.text());
    } catch (err) {
      if (i === 6) throw err;
      console.warn(`  ${err.message}; retrying in ${30 * i} s`);
      await pause(30_000 * i);
    }
  }
}

async function prices(year) {
  const start = Date.UTC(year, 0, 1), hours = (Date.UTC(year + 1, 0, 1) - start) / 3600000;
  const sum = new Float64Array(hours), n = new Uint8Array(hours);
  let license = null;
  // From the day before (UTC midnight is 01:00 local) to the day after the year, a week at a time.
  for (let d = start - 86400000; d <= Date.UTC(year + 1, 0, 1); d += 7 * 86400000) {
    const j = await fetchJson(`https://api.energy-charts.info/price?bzn=PL&start=${day(d)}&end=${day(d + 6 * 86400000)}`);
    license = j.license_info;
    j.unix_seconds.forEach((s, i) => {
      const h = Math.floor((s * 1000 - start) / 3600000);
      if (h >= 0 && h < hours && j.price[i] != null) { sum[h] += j.price[i]; n[h]++; }
    });
    console.log(year, day(d));
    await pause(10_000);
  }
  const price = Array.from(sum, (v, i) => (n[i] ? Math.round(v / n[i] * 100) / 100 : null));
  const missing = price.filter(v => v == null).length;
  if (missing) throw new Error(`${year}: ${missing} hours without a price`);
  return { start: `${year}-01-01T00:00Z`, license, price };
}

const nasa = await fetchJson('https://power.larc.nasa.gov/api/temporal/hourly/point' +
  '?parameters=ALLSKY_SFC_SW_DWN,ALLSKY_SFC_SW_DIFF,ALLSKY_SFC_SW_DNI,T2M&community=RE' +
  '&latitude=52.2300&longitude=21.0100&start=20250101&end=20251231&format=JSON&time-standard=UTC');
const p = nasa.properties.parameter, keys = Object.keys(p.ALLSKY_SFC_SW_DWN).sort();
if (keys.length !== 8760 || keys[0] !== '2025010100') throw new Error(`unexpected hours ${keys.length} from ${keys[0]}`);
const col = (param, scale) => keys.map(k => (p[param][k] < -900 ? null : Math.round(p[param][k] * scale)));

const fixture = {
  retrieved: new Date().toISOString().slice(0, 10),
  prices: { zone: 'PL', unit: 'EUR/MWh', source: 'Energy-Charts API (Fraunhofer ISE): Bundesnetzagentur | SMARD.de, CC BY 4.0', years: {} },
  weather2025: {
    name: 'warsaw', lat: 52.23, lon: 21.01, api: nasa.header?.api?.version ?? null, start: '2025-01-01T00:00Z',
    ghi: col('ALLSKY_SFC_SW_DWN', 1), diffuse: col('ALLSKY_SFC_SW_DIFF', 1), dni: col('ALLSKY_SFC_SW_DNI', 1), t2m: col('T2M', 10),
  },
};
for (const year of [2020, 2025]) fixture.prices.years[year] = await prices(year);
writeFileSync(out, gzipSync(JSON.stringify(fixture)));
console.log('written', out);
