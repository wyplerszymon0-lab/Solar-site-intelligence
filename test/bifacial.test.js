// Run with: node --test
// Bifacial fixed rows: the rear side (issue #67).
const test = require('node:test');
const assert = require('node:assert/strict');
const M = require('../solar-model.js');
const C = require('../capacity.js');
const F = require('./fixtures/bifacial-pvlib.json');

const SITES = {
  lisbon: [38.72, 35], warsaw: [52.23, 47], oslo: [59.91, 54], cairo: [30.04, 27],
  sydney: [-33.87, 30], madrid: [40.42, 36], johannesburg: [-26.2, 24],
};
const clim = (name) => M.parsePowerClimatology(require(`./fixtures/nasa-power-${name}.json`));

test('rear view factors: flat rows see only ground, the three views never exceed the whole', () => {
  const flat = M.rearViewFactors(0, 0.4);
  assert.ok(Math.abs(flat.sky) < 1e-12 && Math.abs(flat.ground - 1) < 1e-12);
  for (const tilt of [10, 30, 60, 90]) {
    for (const gcr of [0.2, 0.5, 0.9]) {
      const v = M.rearViewFactors(tilt, gcr);
      assert.ok(v.sky > 0 && v.ground > 0 && v.sky + v.ground <= 1 + 1e-12, `${tilt}° ${gcr}`);
    }
  }
  // Rows far apart: the rear sees half its own (1 − cos β)/2 sky and (1 + cos β)/2 ground, as a lone plane.
  const lone = M.rearViewFactors(30, 1e-4), c = Math.cos(30 * Math.PI / 180);
  assert.ok(Math.abs(lone.sky - (1 - c) / 2) < 1e-3 && Math.abs(lone.ground - (1 + c) / 2) < 1e-3);
});

test("the ground's sky view in closed form: pvlib's integral to machine precision, no height", () => {
  // Issue #73: 1 − GCR·(F_front→sky + F_rear→sky), by reciprocity. pvlib 0.16.1
  // vf_ground_sky_2d_integ(tilt, gcr, height, 1/gcr) at heights 1.2, 0.6, 2, 1.5 and 3:
  const PVLIB = [[30, 0.4, 0.6223444302115222], [10, 0.7, 0.3136515588831643], [60, 0.3, 0.7339010269933595],
    [45, 0.9, 0.344366402863743], [80, 0.2, 0.8192344904437393]];
  for (const [tilt, gcr, v] of PVLIB) assert.ok(Math.abs(M.groundSkyView(tilt, gcr) - v) < 1e-12, `${tilt}° ${gcr}`);
  // Flat rows hide exactly their own share of the sky (pvlib, counting a finite number of
  // rows, gives 0.4994 at height 1 and 0.4950 at height 3).
  assert.ok(Math.abs(M.groundSkyView(0, 0.5) - 0.5) < 1e-12);
  assert.ok(M.groundSkyView(0, 1) < 1e-12); // touching flat rows: no sky
  assert.ok(M.groundSkyView(30, 0.01) > 0.99);
  assert.ok(M.groundSkyView(30, 0.3) > M.groundSkyView(30, 0.6)); // denser rows hide more sky
});

test('the rear irradiation matches pvlib infinite sheds within 0.1 % at seven sites', () => {
  // pvlib 0.16.1 get_irradiance_poa on the rear, with the app's own mean-day moments as input
  // (tools/bifacial-moments.mjs, make-bifacial-pvlib.py). When written: within 0.03 %.
  assert.equal(F.cases.length, 7 * 12 * 4);
  const sums = new Map();
  for (const c of F.cases) {
    const [lat, tilt] = SITES[c.name], cl = clim(c.name), n = M.MEAN_DAY[c.month];
    const H = cl.ghi[c.month], Hd = Math.min(cl.diffuse[c.month], H), H0 = M.extraterrestrialDaily(lat, n);
    const A = H0 > 0 ? Math.min(1, (H - Hd) / H0) : 0;
    const r = M.rearDayIrradiation(lat, tilt, lat >= 0 ? 180 : 0, n, { H, Hd, profile: 'collares-pereira-rabl' },
      { gcr: c.gcr }, c.albedo, A);
    const key = `${c.name} ${c.gcr} ${c.height} ${c.albedo}`;
    const s = sums.get(key) ?? { js: { total: 0, sky: 0, ground: 0, beam: 0 }, py: { total: 0, sky: 0, ground: 0, beam: 0 } };
    for (const k of ['sky', 'ground', 'beam']) { s.js[k] += r[k]; s.py[k] += c[k]; }
    s.js.total += r.total; s.py.total += c.rear;
    sums.set(key, s);
  }
  assert.equal(sums.size, 28);
  for (const [key, { js, py }] of sums) {
    assert.ok(Math.abs(js.total / py.total - 1) < 0.001, `${key}: ${js.total} vs ${py.total}`);
    for (const k of ['sky', 'ground', 'beam']) assert.ok(Math.abs(js[k] - py[k]) < 0.001 * py.total, `${key} ${k}`);
  }
});

const lisbon = clim('lisbon');
const yieldWith = (o) => M.monthlyYield(lisbon, 38.72, 30, 180, o);
const base = { bifaciality: 0.8, bifacialGcr: 0.4 };

test('bifacial yield: monofacial unchanged, more light from a brighter ground and sparser rows', () => {
  const mono = yieldWith({}), bi = yieldWith(base);
  assert.equal(mono.rearAnnual, 0);
  assert.equal(mono.annual, M.monthlyYield(lisbon, 38.72, 30, 180).annual);
  // When written: +8.0 % at Lisbon, 30°, GCR 0.4, albedo 0.2.
  const gain = bi.annual / mono.annual - 1;
  assert.ok(gain > 0.05 && gain < 0.12, `${gain}`);
  // The rear adds in proportion to the bifaciality and to 1 − the racking loss.
  const half = yieldWith({ ...base, bifaciality: 0.4 }), noLoss = yieldWith({ ...base, rearLoss: 0 });
  assert.ok(Math.abs((bi.annual - mono.annual) / (half.annual - mono.annual) - 2) < 1e-9);
  assert.ok(Math.abs((bi.annual - mono.annual) / (noLoss.annual - mono.annual) - 0.98) < 1e-9);
  assert.ok(yieldWith({ ...base, groundAlbedo: 0.5 }).annual > bi.annual);
  assert.ok(yieldWith({ ...base, bifacialGcr: 0.7 }).annual < bi.annual);
});

test('a skyline that hides the sun also darkens the ground and the rear', () => {
  const walled = yieldWith({ ...base, horizon: new Array(48).fill(30) });
  assert.ok(walled.rearAnnual < yieldWith(base).rearAnnual * 0.9);
});

test('bifacial inputs are checked', () => {
  assert.throws(() => yieldWith({ ...base, mounting: 'single-axis' }), /set trackerGcr/);
  assert.throws(() => yieldWith({ ...base, bifaciality: 1.2 }), /bifaciality/);
  assert.throws(() => yieldWith({ ...base, bifacialGcr: 0 }), /GCR/);
  assert.throws(() => yieldWith({ ...base, rearLoss: 1 }), /rear loss/);
});

test('the bifaciality setting: blank is monofacial, values are clamped', () => {
  assert.equal(C.bifacialitySetting(''), null);
  assert.equal(C.bifacialitySetting('0,75'), 0.75);
  assert.equal(C.bifacialitySetting(3), 1);
});

test('bifacial P50/P90: every year gets its own rear side, and the bifacial yield varies less', () => {
  // Issue #69. Same rows as the app: the no-shading GCR at three quarters of the latitude.
  for (const [name, lat] of [['warsaw', 52.23], ['lisbon', 38.72], ['cairo', 30.04], ['oslo', 59.91]]) {
    const years = M.parsePowerMonthly(require(`./fixtures/nasa-power-monthly-${name}.json`));
    const tilt = Math.round(lat * 0.75), opts = { bifaciality: 0.8, bifacialGcr: C.groundCoverageRatio(lat, tilt) };
    const mono = M.yearlyYields(years, lat, tilt, 180), bi = M.yearlyYields(years, lat, tilt, 180, opts);
    bi.forEach((y, i) => {
      assert.equal(y.annual, M.monthlyYield(years[i], lat, tilt, 180, opts).annual);
      assert.ok(y.annual > mono[i].annual, `${name} ${y.year}`);
    });
    // The P50 gain is the climatology's gain to 0.05 points.
    const eMono = M.exceedance(mono.map(y => y.annual)), eBi = M.exceedance(bi.map(y => y.annual));
    const clim = M.climatologyFromSeries(years);
    const climGain = M.monthlyYield(clim, lat, tilt, 180, opts).annual / M.monthlyYield(clim, lat, tilt, 180).annual;
    assert.ok(Math.abs(eBi.p50 / eMono.p50 - climGain) < 5e-4, `${name} ${eBi.p50 / eMono.p50} vs ${climGain}`);
    // The gain is larger in weaker years (correlation with the monofacial yield −0.56 to −0.93
    // at these sites; with the diffuse share +0.7 at three of them, none at Oslo), so the spread
    // of the bifacial yield is a little smaller.
    assert.ok(eBi.cov < eMono.cov, `${name} cov ${eBi.cov} vs ${eMono.cov}`);
  }
});

test('ground albedo: the rear and the front are affine in it, grass leaves the results unchanged', () => {
  // Issue #71. Lisbon at 35°, rows at the no-shading GCR.
  const c = clim('lisbon'), gcr = C.groundCoverageRatio(38.72, 35);
  const opts = (groundAlbedo) => ({ bifaciality: 0.8, bifacialGcr: gcr, ...(groundAlbedo == null ? {} : { groundAlbedo }) });
  const run = (a) => M.monthlyYield(c, 38.72, 35, 180, opts(a));
  const [r0, r1, r2] = [0.1, 0.25, 0.4].map(run);
  // Equal steps of albedo, equal steps of rear and front irradiation.
  assert.ok(Math.abs((r2.rearAnnual - r1.rearAnnual) - (r1.rearAnnual - r0.rearAnnual)) < 1e-9 * r1.rearAnnual);
  assert.ok(Math.abs((r2.poaAnnual - r1.poaAnnual) - (r1.poaAnnual - r0.poaAnnual)) < 1e-9 * r1.poaAnnual);
  // The rear gains about four times what the front gains (Lisbon: 92 against 21 kWh/m² per
  // +0.15): the ground is the rear's largest source of light, and the front's smallest.
  assert.ok(r1.rearAnnual - r0.rearAnnual > 4 * (M.monthlyYield(c, 38.72, 35, 180, { groundAlbedo: 0.25 }).poaAnnual -
    M.monthlyYield(c, 38.72, 35, 180, { groundAlbedo: 0.1 }).poaAnnual));
  // Grass (0.20) is the default.
  assert.equal(run(0.2).annual, run(null).annual);
  // Out of range is refused, also for the tracker.
  assert.throws(() => M.monthlyYield(c, 38.72, 35, 180, { groundAlbedo: 1.2 }), /ground albedo/);
  assert.throws(() => M.monthlyYield(c, 38.72, 0, 180, { mounting: 'single-axis', groundAlbedo: -0.1 }), /ground albedo/);
});

// ─── Bifacial trackers (issue #73) ───
const T = require('./fixtures/bifacial-tracker-pvlib.json');

test('the tracker rear matches pvlib infinite sheds within 0.1 % at seven sites, with backtracking', () => {
  // pvlib 0.16.1 on the app's own moments and tracker rotations (tools/bifacial-tracker-moments.mjs,
  // make-bifacial-tracker-pvlib.py). When written: within 0.03 % a year, 0.04 % in any month.
  assert.equal(T.cases.length, 7 * 12 * 4);
  const sums = new Map();
  for (const c of T.cases) {
    const lat = SITES[c.name][0], cl = clim(c.name), n = M.MEAN_DAY[c.month];
    const H = cl.ghi[c.month], Hd = Math.min(cl.diffuse[c.month], H), H0 = M.extraterrestrialDaily(lat, n);
    const A = H0 > 0 ? Math.min(1, (H - Hd) / H0) : 0;
    const r = M.trackerRearDayIrradiation(lat, n, { H, Hd, profile: 'collares-pereira-rabl' }, { gcr: c.gcr, limit: c.limit }, c.albedo, A);
    const key = `${c.name} ${c.gcr} ${c.albedo} ${c.limit}`;
    const s = sums.get(key) ?? { js: { total: 0, sky: 0, ground: 0, beam: 0 }, py: { total: 0, sky: 0, ground: 0, beam: 0 } };
    for (const k of ['sky', 'ground', 'beam']) { s.js[k] += r[k]; s.py[k] += c[k]; }
    s.js.total += r.total; s.py.total += c.rear;
    sums.set(key, s);
  }
  assert.equal(sums.size, 28);
  for (const [key, { js, py }] of sums) {
    assert.ok(Math.abs(js.total / py.total - 1) < 0.001, `${key}: ${js.total} vs ${py.total}`);
    for (const k of ['sky', 'ground', 'beam']) assert.ok(Math.abs(js[k] - py[k]) < 0.001 * py.total, `${key} ${k}`);
  }
});

test('a bifacial tracker: monofacial unchanged, the rear in proportion, denser rows see less', () => {
  const tr = { mounting: 'single-axis', trackerGcr: 0.33 };
  const mono = yieldWith(tr), bi = yieldWith({ ...tr, bifaciality: 0.8 });
  assert.equal(mono.rearAnnual, 0);
  const gain = bi.annual / mono.annual - 1;
  assert.ok(gain > 0.03 && gain < 0.12, `${gain}`);
  const half = yieldWith({ ...tr, bifaciality: 0.4 });
  assert.ok(Math.abs((bi.annual - mono.annual) / (half.annual - mono.annual) - 2) < 1e-9);
  assert.ok(yieldWith({ ...tr, trackerGcr: 0.5, bifaciality: 0.8 }).rearAnnual < bi.rearAnnual);
  assert.ok(yieldWith({ ...tr, bifaciality: 0.8, groundAlbedo: 0.4 }).rearAnnual > bi.rearAnnual);
});
