// Run with: node --test
// Snow: Townsend's monthly loss on the modules and the snow-covered ground's albedo (issue #77).
const test = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { gunzipSync } = require('node:zlib');
const path = require('node:path');
const M = require('../solar-model.js');
const C = require('../capacity.js');
const F = require('./fixtures/snow-pvlib.json');

const LAT = { warsaw: 52.23, oslo: 59.91, madrid: 40.42, lisbon: 38.72, cairo: 30.04, sydney: -33.87, johannesburg: -26.2 };
const rawSnow = (name) => JSON.parse(gunzipSync(readFileSync(path.join(__dirname, 'fixtures', `nasa-power-snow-${name}.json.gz`))));
const site = (name) => {
  const series = M.parsePowerMonthly(require(`./fixtures/nasa-power-monthly-${name}.json`));
  const snow = M.parsePowerSnow(rawSnow(name));
  return { series, clim: M.climatologyFromSeries(series), snow, snowClim: M.snowClimatology(snow) };
};
const ROWS = { slantHeight: 1.7, lowerEdgeHeight: 1.0 };
const fixedRun = (s, lat, extra = {}) =>
  M.monthlyYield(s.clim, lat, Math.round(Math.abs(lat) * 0.75), lat >= 0 ? 180 : 0, { snow: s.snowClim, snowRows: ROWS, ...extra });

test('snow URL asks for daily snowfall, humidity and snow cover over the series years', () => {
  const url = M.powerSnowUrl(52.23, 21.01, 2025);
  assert.match(url, /temporal\/daily\/point\?parameters=PRECSNO,RH2M,FRSNO&community=RE/);
  assert.match(url, /start=20010101&end=20251231/);
});

test('parsePowerSnow: monthly snow depth at 10:1, events over 1 inch, mean humidity and cover', () => {
  const raw = rawSnow('warsaw');
  const years = M.parsePowerSnow(raw);
  assert.equal(years.length, 25);
  assert.equal(years[0].year, 2001);
  // January 2021 by hand from the daily values.
  const p = raw.properties.parameter;
  const jan = Object.keys(p.PRECSNO).filter(k => k.startsWith('202101'));
  const y2021 = years.find(y => y.year === 2021);
  const water = jan.reduce((s, k) => s + p.PRECSNO[k], 0);
  assert.ok(Math.abs(y2021.snow[0] - water) < 1e-9, 'at 10:1, cm of snow = mm of water');
  assert.equal(y2021.events[0], jan.filter(k => p.PRECSNO[k] > 2.54).length);
  assert.ok(Math.abs(y2021.rh[0] - jan.reduce((s, k) => s + p.RH2M[k], 0) / jan.length) < 1e-9);
  assert.ok(Math.abs(y2021.cover[0] - jan.reduce((s, k) => s + p.FRSNO[k], 0) / jan.length) < 1e-9);
  // Another ratio scales the depth and moves the event threshold.
  const at7 = M.parsePowerSnow(raw, 7).find(y => y.year === 2021);
  assert.ok(Math.abs(at7.snow[0] - water * 0.7) < 1e-9);
  assert.equal(at7.events[0], jan.filter(k => p.PRECSNO[k] * 0.7 > 2.54).length);
});

test('parsePowerSnow leaves out a year with a day missing', () => {
  const raw = rawSnow('oslo');
  raw.properties.parameter.RH2M['20100315'] = -999;
  const years = M.parsePowerSnow(raw);
  assert.equal(years.length, 24);
  assert.ok(!years.some(y => y.year === 2010));
});

test('townsendSnowLoss matches pvlib.snow.loss_townsend on the app\'s monthly inputs', () => {
  assert.equal(F.cases.length, 70);
  let worst = 0;
  for (const c of F.cases) {
    const loss = M.townsendSnowLoss(c, c.tilt, {
      slantHeight: c.slantHeight, lowerEdgeHeight: c.lowerEdgeHeight, stringFactor: c.stringFactor, frontFraction: c.frontFraction,
    });
    loss.forEach((v, m) => { worst = Math.max(worst, Math.abs(v - c.loss[m])); });
  }
  assert.ok(worst < 1e-8, `largest difference ${worst}`);
});

test('the inputs in the pvlib fixture are the ones monthlyYield passes today', () => {
  // Guards the fixture against model changes: regenerate it when this fails.
  const c = F.cases.find(x => x.name === 'warsaw' && x.year === 'mean' && x.mounting === 'fixed' && x.lowerEdgeHeight === 1 && !x.bifaciality);
  const r = fixedRun(site('warsaw'), LAT.warsaw);
  r.snowInputs.poa.forEach((v, m) => assert.ok(Math.abs(v - c.poa[m]) < 1e-9));
  r.snowLoss.forEach((v, m) => assert.ok(Math.abs(v - c.loss[m]) < 1e-8));
});

test('monthlyYield takes each month\'s loss off that month\'s yield', () => {
  const s = site('oslo');
  const withSnow = fixedRun(s, LAT.oslo);
  const noLoss = fixedRun(s, LAT.oslo, { snow: { ...s.snowClim, events: Array(12).fill(0) } });
  withSnow.monthly.forEach((v, m) => assert.ok(Math.abs(v - noLoss.monthly[m] * (1 - withSnow.snowLoss[m])) < 1e-9));
  assert.ok(Math.abs(withSnow.snowFreeAnnual - noLoss.annual) < 1e-9);
  // July and August lose nothing. June still loses a little: a third of each month's effective
  // snow is the month before's, and it snows in May in Oslo.
  [6, 7].forEach(m => assert.equal(withSnow.snowLoss[m], 0));
  assert.ok(withSnow.snowLoss[5] > 0 && withSnow.snowLoss[5] < 0.002);
});

test('snow loss at the seven sites: none where it does not snow, a few percent in Warsaw and Oslo', () => {
  const pct = {};
  for (const [name, lat] of Object.entries(LAT)) {
    const r = fixedRun(site(name), lat);
    pct[name] = (1 - r.annual / r.snowFreeAnnual) * 100;
  }
  for (const name of ['lisbon', 'cairo', 'sydney']) assert.equal(pct[name], 0, name);
  assert.ok(pct.johannesburg < 0.05);
  assert.ok(pct.madrid > 0.3 && pct.madrid < 1);
  assert.ok(pct.warsaw > 2 && pct.warsaw < 3.5, `warsaw ${pct.warsaw}`);
  assert.ok(pct.oslo > 4.5 && pct.oslo < 7, `oslo ${pct.oslo}`);
});

test('a higher lower edge and steeper rows lose less; a tracker without a limit loses nothing', () => {
  const s = site('warsaw');
  const loss = (r) => 1 - r.annual / r.snowFreeAnnual;
  const at = (edge, tilt) => loss(M.monthlyYield(s.clim, LAT.warsaw, tilt, 180, { snow: s.snowClim, snowRows: { slantHeight: 1.7, lowerEdgeHeight: edge } }));
  assert.ok(at(0.5, 39) > at(1.0, 39) && at(1.0, 39) > at(1.5, 39));
  assert.ok(at(1.0, 20) > at(1.0, 39) && at(1.0, 39) > at(1.0, 60));
  const tracker = (limit) => M.monthlyYield(s.clim, LAT.warsaw, 0, 180, {
    mounting: 'single-axis', trackerLimit: limit, snow: s.snowClim, snowRows: { slantHeight: 0.85, lowerEdgeHeight: 1.0 },
  });
  assert.ok(loss(tracker(null)) < 1e-12);
  assert.equal(tracker(60).snowInputs.tilt, 60);
  assert.ok(loss(tracker(60)) > 0 && loss(tracker(60)) < at(1.0, 39));
});

test('snow-covered ground: each month\'s albedo is the cover at 0.65, the rest at the ground\'s', () => {
  const s = site('oslo');
  const bif = { bifaciality: 0.7, bifacialGcr: 0.4 };
  const cover = 0.5, mixed = cover * M.SNOW_ALBEDO + (1 - cover) * 0.2;
  const noSnowfall = { snow: Array(12).fill(0), events: Array(12).fill(0), rh: s.snowClim.rh, cover: Array(12).fill(cover) };
  const withCover = M.monthlyYield(s.clim, LAT.oslo, 45, 180, { ...bif, snow: noSnowfall, snowRows: ROWS });
  const asAlbedo = M.monthlyYield(s.clim, LAT.oslo, 45, 180, { ...bif, groundAlbedo: mixed });
  assert.ok(Math.abs(withCover.annual - asAlbedo.annual) < 1e-9);
  assert.ok(Math.abs(withCover.rearAnnual - asAlbedo.rearAnnual) < 1e-9);
  // Oslo's real cover lifts the rear by several percent.
  const real = fixedRun(s, LAT.oslo, bif), none = fixedRun(s, LAT.oslo, { ...bif, snow: { ...s.snowClim, cover: Array(12).fill(0) } });
  assert.ok(real.rearAnnual / none.rearAnnual > 1.03);
});

test('yearlyYields runs each year with its own snow', () => {
  const s = site('warsaw');
  const years = M.yearlyYields(s.series, LAT.warsaw, 39, 180, { snow: s.snow, snowRows: ROWS });
  assert.equal(years.length, 25);
  const y = s.series.find(x => x.year === 2010);
  const direct = M.monthlyYield(y, LAT.warsaw, 39, 180, { snow: s.snow.find(x => x.year === 2010), snowRows: ROWS }).annual;
  assert.ok(Math.abs(years.find(x => x.year === 2010).annual - direct) < 1e-9);
  // Snow widens the spread a little: it takes most in the snowy years.
  const plain = M.exceedance(M.yearlyYields(s.series, LAT.warsaw, 39, 180).map(x => x.annual));
  const snowy = M.exceedance(years.map(x => x.annual));
  assert.ok(snowy.p50 < plain.p50);
});

test('snow needs the rows', () => {
  const s = site('warsaw');
  assert.throws(() => M.monthlyYield(s.clim, LAT.warsaw, 39, 180, { snow: s.snowClim }), /snowRows/);
});

test('snowEdgeSetting: blank turns snow off, else clamped to 0–5 m', () => {
  assert.equal(C.snowEdgeSetting(''), null);
  assert.equal(C.snowEdgeSetting('abc'), null);
  assert.equal(C.snowEdgeSetting('1,2'), 1.2);
  assert.equal(C.snowEdgeSetting('-1'), 0);
  assert.equal(C.snowEdgeSetting('9'), 5);
});
