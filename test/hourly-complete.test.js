// Run with: node --test
// The last complete year of hourly data (issue #128): NASA POWER publishes hourly irradiance
// about three months late and fills the rest of the year with -999.
const test = require('node:test');
const assert = require('node:assert/strict');
const M = require('../solar-model.js');

// A NASA POWER hourly answer for one year at Warsaw, with irradiance up to (not including)
// cutoff and -999 after it, as on 2026-12-28 (irradiance ended on 2026-09-30 23:00 UTC).
function answer(year, cutoff = null) {
  const p = { ALLSKY_SFC_SW_DWN: {}, ALLSKY_SFC_SW_DIFF: {}, ALLSKY_SFC_SW_DNI: {}, T2M: {} };
  for (let t = Date.UTC(year, 0, 1); t < Date.UTC(year + 1, 0, 1); t += 3600000) {
    const d = new Date(t), k = d.toISOString().slice(0, 13).replace(/[-T]/g, '');
    const gone = cutoff != null && t >= cutoff, h = d.getUTCHours();
    const ghi = h >= 6 && h <= 16 ? 300 : 0;
    p.ALLSKY_SFC_SW_DWN[k] = gone ? -999 : ghi;
    p.ALLSKY_SFC_SW_DIFF[k] = gone ? -999 : ghi / 2;
    p.ALLSKY_SFC_SW_DNI[k] = gone ? -999 : ghi;
    p.T2M[k] = 10;
  }
  return { properties: { parameter: p } };
}
const OCTOBER = Date.UTC(2026, 9, 1);

test('missing hours: none in a whole year, a quarter after September, and a wrong year', () => {
  assert.equal(M.missingHours(M.parsePowerHourly(answer(2025)), 2025), 0);
  assert.equal(M.missingHours(M.parsePowerHourly(answer(2024)), 2024), 0, 'a leap year has 8,784 hours');
  const partial = M.parsePowerHourly(answer(2026, OCTOBER));
  assert.equal(M.missingHours(partial, 2026), 92 * 24);
  assert.equal(M.missingHours(partial, 2025), 8760, 'the series must start with the year');
  const short = M.parsePowerHourly(answer(2025));
  short.ghi = short.ghi.slice(0, 8000);
  assert.equal(M.missingHours(short, 2025), 760, 'hours not in the series count');
  short.temp[5] = null;
  assert.equal(M.missingHours(short, 2025), 761);
});

test('the missing quarter would have counted as zero output', () => {
  const full = M.hourlyYield(M.parsePowerHourly(answer(2026)), 52.23, 21.01, 35, 180).annual;
  const partial = M.hourlyYield(M.parsePowerHourly(answer(2026, OCTOBER)), 52.23, 21.01, 35, 180).annual;
  assert.ok(partial < 0.85 * full, `${partial} vs ${full}`);
});

test('the last complete year: last year when whole, else the year before, else an error', async () => {
  const asked = [];
  const nasa = (answers) => async (url) => {
    const year = Number(/start=(\d{4})0101/.exec(url)[1]);
    asked.push(year);
    return answers[year];
  };
  const r = await M.completeHourlyYear(nasa({ 2026: answer(2026, OCTOBER), 2025: answer(2025) }), 52.23, 21.01, [2026, 2025]);
  assert.equal(r.year, 2025);
  assert.equal(r.hours.startMs, Date.UTC(2025, 0, 1));
  assert.deepEqual(asked, [2026, 2025]);

  asked.length = 0;
  assert.equal((await M.completeHourlyYear(nasa({ 2025: answer(2025) }), 52.23, 21.01, [2025, 2024])).year, 2025);
  assert.deepEqual(asked, [2025], 'a complete year asks for nothing more');

  await assert.rejects(
    M.completeHourlyYear(nasa({ 2026: answer(2026, OCTOBER) }), 52.23, 21.01, [2026]),
    /no complete year of hourly data \(2026: 2208 hours missing\)/,
  );
});
