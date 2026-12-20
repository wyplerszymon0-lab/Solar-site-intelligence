// The app's market prices (issues #107, #126): the Polish day-ahead prices of the studies'
// fixtures (tools/price-data.mjs) as one plain JSON file a year. The browser fetches only the
// year the market setting asks for. Run from the repo root:
//   node tools/make-price-data.mjs   → data/prices-pl-<year>.json, 2020–2025
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { yearData, YEARS } from './price-data.mjs';

fs.mkdirSync(new URL('../data/', import.meta.url), { recursive: true });
for (const year of YEARS) {
  const { price, source, license, retrieved } = yearData(year);
  const data = {
    zone: 'PL', unit: 'EUR/MWh', year,
    start: `${year}-01-01T00:00Z`, step: 'hour (UTC); 15-minute prices averaged to the hour',
    source, license, retrieved, price,
  };
  const out = fileURLToPath(new URL(`../data/prices-pl-${year}.json`, import.meta.url));
  fs.writeFileSync(out, JSON.stringify(data) + '\n');
  console.log(`${out}: ${price.length} hours, ${fs.statSync(out).size} bytes`);
}
