// Records one more year for the price and battery studies (issue #124). Run from the repo root:
//   node tools/make-price-year.mjs 2021 2022 2023 2024   → test/fixtures/prices-pl-<year>.json.gz
// The same sources as tools/make-price-fixture.mjs (2020 and 2025): Polish day-ahead prices from
// the Energy-Charts API (Fraunhofer ISE), source Bundesnetzagentur | SMARD.de, CC BY 4.0, and
// NASA POWER hourly weather for Warsaw in the same year. The API answers up to three weeks at a
// time here and limits its rate, so one request every 10 s. A year already recorded is skipped.
import { existsSync, writeFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import { fileURLToPath } from 'node:url';

const headers = { 'User-Agent': 'solar-site-intelligence validation probe' };
const pause = (ms) => new Promise(r => setTimeout(r, ms));
const DAY = 86400000, WINDOW = 21;
const day = (ms) => new Date(ms).toISOString().slice(0, 10);
const hoursIn = (year) => (Date.UTC(year + 1, 0, 1) - Date.UTC(year, 0, 1)) / 3600000;

async function fetchJson(url) {
  for (let i = 1; ; i++) {
    try {
      const r = await fetch(url, { headers, signal: AbortSignal.timeout(60_000) }); // a stalled answer is retried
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
  const start = Date.UTC(year, 0, 1), hours = hoursIn(year);
  const sum = new Float64Array(hours), n = new Uint8Array(hours);
  let license = null;
  // From the day before (UTC midnight is 01:00 local) to the day after the year.
  for (let d = start - DAY; d <= start + hours * 3600000; d += WINDOW * DAY) {
    const j = await fetchJson(`https://api.energy-charts.info/price?bzn=PL&start=${day(d)}&end=${day(d + (WINDOW - 1) * DAY)}`);
    if (!/^CC BY 4\.0.*SMARD\.de/.test(j.license_info)) throw new Error(`${year}: unexpected licence ${j.license_info}`);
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
  return { license, price };
}

async function weather(year) {
  const j = await fetchJson('https://power.larc.nasa.gov/api/temporal/hourly/point' +
    '?parameters=ALLSKY_SFC_SW_DWN,ALLSKY_SFC_SW_DIFF,ALLSKY_SFC_SW_DNI,T2M&community=RE' +
    `&latitude=52.2300&longitude=21.0100&start=${year}0101&end=${year}1231&format=JSON&time-standard=UTC`);
  const p = j.properties.parameter, keys = Object.keys(p.ALLSKY_SFC_SW_DWN).sort();
  if (keys.length !== hoursIn(year) || keys[0] !== `${year}010100`) throw new Error(`unexpected hours ${keys.length} from ${keys[0]}`);
  const col = (param, scale) => keys.map(k => (p[param][k] < -900 ? null : Math.round(p[param][k] * scale)));
  return {
    name: 'warsaw', lat: 52.23, lon: 21.01, api: j.header?.api?.version ?? null, start: `${year}-01-01T00:00Z`,
    ghi: col('ALLSKY_SFC_SW_DWN', 1), diffuse: col('ALLSKY_SFC_SW_DIFF', 1), dni: col('ALLSKY_SFC_SW_DNI', 1), t2m: col('T2M', 10),
  };
}

const years = process.argv.slice(2).map(Number);
if (!years.length || years.some(y => !(y >= 2015 && y <= 2100))) throw new Error('usage: node tools/make-price-year.mjs <year> …');
for (const year of years) {
  const out = fileURLToPath(new URL(`../test/fixtures/prices-pl-${year}.json.gz`, import.meta.url));
  if (existsSync(out)) { console.log(year, 'already recorded'); continue; }
  const [w, p] = await Promise.all([weather(year), prices(year)]);
  writeFileSync(out, gzipSync(JSON.stringify({
    retrieved: new Date().toISOString().slice(0, 10), year, zone: 'PL', unit: 'EUR/MWh',
    source: 'Energy-Charts API (Fraunhofer ISE): Bundesnetzagentur | SMARD.de, CC BY 4.0',
    start: `${year}-01-01T00:00Z`, license: p.license, price: p.price, weather: w,
  })));
  console.log(year, p.price.length, 'hours, mean', (p.price.reduce((a, v) => a + v, 0) / p.price.length).toFixed(2));
}
