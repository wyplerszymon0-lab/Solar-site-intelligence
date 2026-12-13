// The app's market prices (issue #107): the 2025 Polish day-ahead prices of the study's fixture
// (test/fixtures/prices-pl.json.gz, recorded by tools/make-price-fixture.mjs) as a plain JSON
// file the browser fetches only when the market setting is on. Run from the repo root:
//   node tools/make-price-data.mjs   → data/prices-pl-2025.json
import fs from 'node:fs';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';

const YEAR = 2025;
const fixture = JSON.parse(zlib.gunzipSync(fs.readFileSync(new URL('../test/fixtures/prices-pl.json.gz', import.meta.url))));
const y = fixture.prices.years[YEAR];
const data = {
  zone: fixture.prices.zone, unit: fixture.prices.unit, year: YEAR,
  start: y.start, step: 'hour (UTC); 15-minute prices averaged to the hour',
  source: fixture.prices.source, license: y.license, retrieved: fixture.retrieved,
  price: y.price,
};
const out = fileURLToPath(new URL(`../data/prices-pl-${YEAR}.json`, import.meta.url));
fs.mkdirSync(new URL('../data/', import.meta.url), { recursive: true });
fs.writeFileSync(out, JSON.stringify(data) + '\n');
console.log(`${out}: ${y.price.length} hours, ${fs.statSync(out).size} bytes`);
