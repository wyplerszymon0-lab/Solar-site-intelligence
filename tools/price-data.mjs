// The recorded years of the price and battery studies (issues #105, #117, #124): Polish
// day-ahead prices (EUR/MWh, hourly from 1 January 00:00 UTC; Bundesnetzagentur | SMARD.de,
// CC BY 4.0, through the Energy-Charts API) and NASA POWER hourly weather for Warsaw in the
// same year, in the form hourlyYield takes.
import fs from 'node:fs';
import zlib from 'node:zlib';

export const YEARS = [2020, 2021, 2022, 2023, 2024, 2025];
export const LAT = 52.23, LON = 21.01, KOPPEN = 'Dfb';
const gz = (name) => JSON.parse(zlib.gunzipSync(fs.readFileSync(new URL(`../test/fixtures/${name}`, import.meta.url))));
let first = null; // 2020 and 2025 share the fixture of issue #105

export function yearData(year) {
  if (!YEARS.includes(year)) throw new Error(`no recorded prices for ${year}`);
  let weather, price, source, license, retrieved;
  if (year === 2020 || year === 2025) {
    first ??= gz('prices-pl.json.gz');
    ({ source } = first.prices); ({ retrieved } = first); ({ price, license } = first.prices.years[year]);
    weather = year === 2025 ? first.weather2025 : gz('hourly-2020.json.gz').sites.find(s => s.name === 'warsaw').nasa;
  } else ({ weather, price, source, license, retrieved } = gz(`prices-pl-${year}.json.gz`));
  const hours = {
    startMs: Date.parse(weather.start), ghi: weather.ghi, diffuse: weather.diffuse, dni: weather.dni,
    temp: weather.t2m.map(v => (v == null ? null : v / 10)),
  };
  if (price.length !== hours.ghi.length) throw new Error(`${year}: ${price.length} prices for ${hours.ghi.length} hours`);
  return { year, hours, price, source, license, retrieved };
}
