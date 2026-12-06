// Run with: node --test
// Köppen–Geiger class and soiling by climate and tilt (issue #89).
const test = require('node:test');
const assert = require('node:assert/strict');
const M = require('../solar-model.js');

const K = require('./fixtures/nasa-power-koppen.json').sites;
const clim = (name) => M.parsePowerClimatology(require(`./fixtures/nasa-power-${name}.json`));
const flat = (v) => new Array(12).fill(v);
// Months Jan..Dec with January at lo and July at hi: a northern year.
const north = (lo, hi) => [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11].map(m => lo + (hi - lo) * (1 - Math.cos(m * Math.PI / 6)) / 2);

test('Peel et al. 2007\'s worked example: Herberton Post Office is Cw', () => {
  // Table 2 of the paper. It meets both the Cs and the Cw criteria; over 70% of its rain
  // falls in summer (ONDJFM there), so it is Cw. Its hottest month, 23.3 °C, makes it Cwa.
  const P = [238.4, 229.7, 214.4, 86.0, 46.9, 33.3, 22.0, 18.2, 16.5, 25.3, 77.3, 137.9];
  const T = [23.2, 22.8, 21.9, 20.0, 17.9, 16.0, 15.5, 16.5, 18.6, 21.0, 22.4, 23.3];
  assert.equal(M.koppenClass(T, P), 'Cwa');
});

test('each branch of the classification', () => {
  assert.equal(M.koppenClass(flat(26), flat(200)), 'Af');
  // Pdry 30 ≥ 100 − 2900/25 = −16: monsoon. Pdry 0 < 100 − 1200/25 = 52: savannah.
  assert.equal(M.koppenClass(flat(26), [400, 400, 400, 300, 300, 30, 30, 30, 300, 300, 200, 210]), 'Am');
  assert.equal(M.koppenClass(flat(26), [250, 250, 250, 150, 50, 0, 0, 0, 0, 50, 100, 100]), 'Aw');
  // Arid is tested first, even where the temperatures would make it A or C.
  assert.equal(M.koppenClass(flat(26), flat(5)), 'BWh');
  assert.equal(M.koppenClass(north(0, 20), flat(25)), 'BSk');            // MAT 10, Pthreshold 34: 300 mm < 340
  assert.equal(M.koppenClass(north(0, 20), flat(12)), 'BWk');            // 144 mm < 5 × 34
  assert.equal(M.koppenClass(north(0, 20), flat(30)), 'Dfb');            // 360 mm: no longer arid; Tcold ≤ 0
  // Temperate and cold, by the third letter.
  assert.equal(M.koppenClass(north(2, 24), flat(70)), 'Cfa');
  assert.equal(M.koppenClass(north(2, 18), flat(70)), 'Cfb');
  assert.equal(M.koppenClass(north(1, 12), flat(70)), 'Cfc');
  assert.equal(M.koppenClass(north(-8, 18), flat(60)), 'Dfb');
  assert.equal(M.koppenClass(north(-45, 15), flat(40)), 'Dfd');
  // Dry summer, Mediterranean.
  assert.equal(M.koppenClass(north(10, 24), [120, 100, 80, 50, 30, 10, 5, 5, 20, 80, 110, 130]), 'Csa');
  // Polar.
  assert.equal(M.koppenClass(north(-20, 5), flat(30)), 'ET');
  assert.equal(M.koppenClass(north(-30, -2), flat(30)), 'EF');
  // The southern hemisphere: summer is ONDJFM, so the same months mirrored give the same class.
  const southT = north(2, 18).map((_, m, a) => a[(m + 6) % 12]);
  assert.equal(M.koppenClass(southT, flat(70)), 'Cfb');
  assert.throws(() => M.koppenClass(flat(10), flat(10).slice(1)), /12 monthly/);
  assert.throws(() => M.koppenClass(flat(10), flat(-1)), /negative/);
});

test('the validation sites from NASA POWER', () => {
  // Recorded by tools/make-koppen-fixture.mjs.
  const expected = { warsaw: 'Dfb', lisbon: 'Csb', oslo: 'Dfb', cairo: 'BWh', sydney: 'Cfa', madrid: 'Csa', johannesburg: 'Cwb' };
  for (const [name, s] of Object.entries(K)) {
    assert.equal(M.climatologyKoppen({ temp: s.temp, precip: s.precip }), expected[name], name);
    assert.ok(M.KOPPEN_CLASSES.includes(expected[name]));
  }
  // Lisbon's NASA cell has its hottest month under 22 °C: Csb, not Csa. Both take the same soiling row.
  assert.ok(Math.max(...K.lisbon.temp) < 22);
  assert.equal(M.soilingLoss('Csa', 30), M.soilingLoss('Csb', 30));
  assert.equal(M.climatologyKoppen({ temp: K.warsaw.temp, precip: null }), null);
});

test('soiling: IEA T13-12 Table 8, its tilt columns and order', () => {
  assert.equal(M.soilingLoss('Dfb', 4.99), 0.02);
  assert.equal(M.soilingLoss('Dfb', 5), 0.01);
  assert.equal(M.soilingLoss('Dfb', 15), 0.01);
  assert.equal(M.soilingLoss('Dfb', 15.01), 0.005);
  assert.equal(M.soilingLoss('BWh', 30), 0.04);
  assert.equal(M.soilingLoss('Am', 2), 0.01);
  assert.equal(M.soilingLoss('Dwc', 30), 0.015);
  assert.equal(M.soilingLoss('ET', 30), null);
  assert.equal(M.soilingFactor('EF', 30), 1);
  // Lower tilts never lose less, and every class but polar has a value.
  for (const row of Object.values(M.SOILING_BY_CLIMATE)) assert.ok(row[0] >= row[1] && row[1] >= row[2]);
  for (const k of M.KOPPEN_CLASSES) assert.equal(M.soilingLoss(k, 30) == null, k[0] === 'E', k);
  // In place of PVWatts' 2%: a 0.5% site gains (0.995 / 0.98), a 4% site loses.
  assert.equal(M.soilingFactor('Cfb', 30), 0.995 / 0.98);
  assert.equal(M.soilingFactor('BWh', 30), 0.96 / 0.98);
  assert.equal(M.soilingFactor('Dfb', 3), 1);
});

test('the yield takes the factor for its tilt; a tracker the middle column; off gives today\'s yield', () => {
  const c = clim('warsaw'), lat = 52.23;
  for (const tilt of [3, 10, 35]) {
    const off = M.monthlyYield(c, lat, tilt, 180), on = M.monthlyYield(c, lat, tilt, 180, { soilingClass: 'Dfb' });
    assert.ok(Math.abs(on.annual / off.annual - M.soilingFactor('Dfb', tilt)) < 1e-12, `${tilt}°`);
    assert.equal(on.soilingFactor, M.soilingFactor('Dfb', tilt));
    assert.equal(off.soilingFactor, 1);
    assert.deepEqual(M.monthlyYield(c, lat, tilt, 180, { soilingClass: null }).monthly, off.monthly);
  }
  const tr = { mounting: 'single-axis', trackerGcr: 0.33 };
  const t = M.monthlyYield(c, lat, 0, 180, { ...tr, soilingClass: 'Dfb' }).annual / M.monthlyYield(c, lat, 0, 180, tr).annual;
  assert.ok(Math.abs(t - M.soilingFactor('Dfb', M.TRACKER_SOILING_TILT)) < 1e-12);
  assert.throws(() => M.monthlyYield(c, lat, 35, 180, { soilingClass: 'Xyz' }), /Köppen/);
});

test('at the validation sites: ordinary tilts gain 1–1.5%, Cairo loses 2%; the open-field optimum stays', () => {
  for (const [name, s] of Object.entries(K)) {
    const c = clim(name), az = s.lat >= 0 ? 180 : 0, tilt = Math.round(Math.abs(s.lat) * 0.75);
    const r = M.monthlyYield(c, s.lat, tilt, az, { soilingClass: s.koppen }).annual / M.monthlyYield(c, s.lat, tilt, az).annual - 1;
    if (name === 'cairo') assert.ok(Math.abs(r + 0.0204) < 1e-3, `${name} ${r}`);
    else assert.ok(r > 0.01 && r < 0.016, `${name} ${r}`);
    // The optimum is far above 15°, where the loss is flat in tilt.
    assert.equal(M.bestTilt(c, s.lat, az, { soilingClass: s.koppen }).tilt, M.bestTilt(c, s.lat, az).tilt, name);
  }
});

test('dense rows: the search still meets the full scan; Warsaw\'s rows stay above 15° longer', () => {
  const c = clim('warsaw'), lat = 52.23;
  let start = 40;
  const tilts = {};
  for (const gcr of [0.5, 0.6, 0.65, 0.7, 0.75, 0.8]) {
    const o = { rowGcr: gcr, rowBlocks: 2, soilingClass: 'Dfb' };
    const curve = M.tiltCurve(c, lat, 180, 60, o), best = Math.max(...curve);
    const b = M.bestTilt(c, lat, 180, o, { lo: 0, hi: 60, start });
    assert.ok(b.yield >= best * (1 - 5e-4), `GCR ${gcr}: ${b.tilt}° vs ${curve.indexOf(best)}°`);
    tilts[gcr] = { on: b.tilt, off: M.bestTilt(c, lat, 180, { rowGcr: gcr, rowBlocks: 2 }, { start }).tilt };
    start = b.tilt;
  }
  // When written: at GCR 0.65 and 0.7 the rows keep 17–18° instead of 14° and 11°, out of the 5–15° column.
  assert.ok(tilts[0.7].on > 15 && tilts[0.7].off <= 15, JSON.stringify(tilts));
});

test('NASA responses: precipitation is optional; a series averages it only when every year has it', () => {
  const j = require('./fixtures/nasa-power-warsaw.json');
  assert.equal(M.parsePowerClimatology(j).precip, null);
  const withP = structuredClone(j);
  withP.properties.parameter.PRECTOTCORR = Object.fromEntries(
    ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'].map((k, m) => [k, K.warsaw.precip[m]]));
  assert.deepEqual(M.parsePowerClimatology(withP).precip, K.warsaw.precip);
  assert.match(M.powerClimatologyUrl(52.2297, 21.0122), /parameters=ALLSKY_SFC_SW_DWN,ALLSKY_SFC_SW_DIFF,T2M,PRECTOTCORR&/);
  assert.match(M.powerMonthlyUrl(52.2297, 21.0122, 2025), /T2M,PRECTOTCORR&/);
  const years = M.parsePowerMonthly(require('./fixtures/nasa-power-monthly-warsaw.json'));
  assert.ok(years.every(y => y.precip === null));
  assert.equal(M.climatologyFromSeries(years).precip, null);
  const wet = years.map(y => ({ ...y, precip: K.warsaw.precip }));
  assert.deepEqual(M.climatologyFromSeries(wet).precip.map(v => Math.round(v * 100) / 100), K.warsaw.precip);
  assert.equal(M.climatologyFromSeries([{ ...wet[0], precip: null }, ...wet.slice(1)]).precip, null);
});
