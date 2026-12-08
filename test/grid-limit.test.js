// Run with: node --test
// Grid connection limit: clipping at the DC/AC ratio from hourly data (issue #91).
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const zlib = require('node:zlib');
const M = require('../solar-model.js');
const C = require('../capacity.js');
const E = require('../economics.js');

const F = JSON.parse(zlib.gunzipSync(fs.readFileSync(path.join(__dirname, 'fixtures', 'hourly-2020.json.gz'))));
const hoursOf = (s) => ({
  startMs: Date.parse(s.nasa.start), ghi: s.nasa.ghi, diffuse: s.nasa.diffuse, dni: s.nasa.dni,
  temp: s.nasa.t2m.map(v => (v == null ? null : v / 10)),
});
const site = (name) => F.sites.find(s => s.name === name);
const profile = (name, tilt, options = {}) => {
  const s = site(name);
  return M.hourlyYield(hoursOf(s), s.lat, s.lon, tilt, s.lat >= 0 ? 180 : 0, { ...options, keepHours: true });
};

test('clipping by hand', () => {
  // Limit 1 / 1.25 = 0.8 kW/kWp: only the 1.0 hour loses 0.2 of a total of 2.0.
  assert.ok(Math.abs(M.clippedShare([0, 0.5, 1.0, 0.5], 1.25) - 0.1) < 1e-12);
  assert.equal(M.clippedShare([0, 0.5, 1.0, 0.5], 1), 0);
  assert.equal(M.clippedShare([0, 0.5, 1.0, 0.5], null), 0);
  assert.equal(M.clippedShare([0, 0.5, 1.0, 0.5], 0), 0);
  assert.equal(M.clippedShare([0, 0, 0], 2), 0);
});

test('the hours add up to the year, and they carry the soiling', () => {
  const r = profile('warsaw', 39);
  assert.ok(Math.abs(r.hourly.reduce((a, b) => a + b, 0) - r.annual) < 1e-9);
  assert.equal(profile('warsaw', 39, {}).hourly.length, site('warsaw').nasa.ghi.length);
  assert.equal(M.hourlyYield(hoursOf(site('warsaw')), 52.23, 21.01, 39, 180).hourly, null);
  const soiled = profile('warsaw', 39, { soilingClass: 'Dfb' });
  assert.ok(Math.abs(soiled.annual / r.annual - M.soilingFactor('Dfb', 39)) < 1e-12);
});

test('at the seven sites: nothing below the peak, then more with the ratio', () => {
  for (const s of F.sites) {
    const p = profile(s.name, Math.round(Math.abs(s.lat) * 0.75)).hourly, peak = Math.max(...p);
    assert.equal(M.clippedShare(p, 0.99 / peak), 0, s.name);
    let prev = 0;
    for (const r of [1.1, 1.2, 1.3, 1.4, 1.5]) {
      const c = M.clippedShare(p, r);
      assert.ok(c >= prev, `${s.name} ${r}`);
      prev = c;
    }
    // When written (2020): 0.02–0.25% at 1.2, 2.3–4.5% at 1.5.
    assert.ok(M.clippedShare(p, 1.2) < 0.003, s.name);
    assert.ok(prev > 0.02 && prev < 0.05, `${s.name} ${prev}`);
  }
});

test('means over longer periods clip less: hourly data give a lower bound', () => {
  // max(0, p − L) is convex, so averaging the power first can only lower the clipping.
  for (const s of F.sites) {
    const p = profile(s.name, Math.round(Math.abs(s.lat) * 0.75)).hourly;
    const pairs = Array.from({ length: Math.floor(p.length / 2) }, (_, i) => (p[2 * i] + p[2 * i + 1]) / 2);
    const twoHour = pairs.flatMap(v => [v, v]);
    for (const r of [1.2, 1.4]) assert.ok(M.clippedShare(twoHour, r) <= M.clippedShare(p, r) + 1e-12, `${s.name} ${r}`);
  }
});

test('density: a grid limit moves the NPV optimum to sparser rows', () => {
  // The #85 illustration (Warsaw, 1 ha, 600/kWp, 0.08/kWh, 6%), soiling by climate, each
  // spacing clipped at its own DC/AC ratio on its own tilt's hourly profile.
  const c = M.parsePowerClimatology(require('./fixtures/nasa-power-warsaw.json'));
  const inputs = { capex: 600, price: 0.08, rate: 0.06, om: 10, lifetime: 25, degradation: 0.005 };
  const profiles = new Map();
  const hourly = (tilt) => {
    if (!profiles.has(tilt)) profiles.set(tilt, profile('warsaw', tilt, { soilingClass: 'Dfb' }).hourly);
    return profiles.get(tilt);
  };
  const free = [];
  let start = 39;
  for (let i = 0; i <= 26; i++) {
    const gcr = Math.round((0.15 + i * 0.025) * 1000) / 1000, o = { rowGcr: gcr, rowBlocks: 2, soilingClass: 'Dfb' };
    const cap = C.siteCapacity({ areaM2: 10000, gcr, moduleEfficiency: 0.21, usableShare: 0.8 });
    const b = M.bestTilt(c, 52.23, 180, o, { start });
    free.push({ gcr, kWp: cap.kWp, haPerKwp: cap.haPerMWp / 1000, yieldKwh: b.yield, tilt: b.tilt });
    start = b.tilt;
  }
  const best = (mw) => E.densityEconomics(mw == null ? free : free.map(p => ({
    ...p, yieldKwh: p.yieldKwh * (1 - M.clippedShare(hourly(p.tilt), p.kWp / 1000 / mw)),
  })), inputs, { landPerHa: 0, areaHa: 1 }).highestNpv;
  const none = best(null), wide = best(1), tight = best(0.6);
  // When written: 0.625 at 16° without a limit and with 1 MW (DC/AC 1.05), 0.525 at 24° with 0.6 MW (1.47).
  assert.equal(wide.gcr, none.gcr);
  assert.ok(tight.gcr < none.gcr && tight.tilt > none.tilt, `${tight.gcr} ${tight.tilt}°`);
  assert.ok(tight.siteNpv < none.siteNpv);
});

test('the setting: blank or not positive is no limit', () => {
  assert.equal(C.gridLimitSetting(''), null);
  assert.equal(C.gridLimitSetting('0'), null);
  assert.equal(C.gridLimitSetting('-2'), null);
  assert.equal(C.gridLimitSetting('abc'), null);
  assert.equal(C.gridLimitSetting('1,5'), 1.5);
  assert.equal(C.gridLimitSetting('0.001'), C.GRID_MW_RANGE[0]);
  assert.equal(C.gridLimitSetting('1e9'), C.GRID_MW_RANGE[1]);
  assert.match(M.powerHourlyUrl(52.2297, 21.0122, 2025), /hourly\/point\?parameters=ALLSKY_SFC_SW_DWN,ALLSKY_SFC_SW_DIFF,ALLSKY_SFC_SW_DNI,T2M&.*start=20250101&end=20251231&format=JSON&time-standard=UTC$/);
});

// The single-axis tracker at the same connection (issue #93).
const trackerProfile = (name, options = {}) => {
  const s = site(name);
  return M.hourlyYield(hoursOf(s), s.lat, s.lon, 0, s.lat >= 0 ? 180 : 0,
    { mounting: 'single-axis', trackerGcr: 0.35, ...options, keepHours: true });
};

test('tracker: the hours add up to the year, with the soiling at 10°', () => {
  const r = trackerProfile('lisbon');
  assert.ok(Math.abs(r.hourly.reduce((a, b) => a + b, 0) - r.annual) < 1e-9);
  const soiled = trackerProfile('lisbon', { soilingClass: 'Csb' });
  assert.ok(Math.abs(soiled.annual / r.annual - M.soilingFactor('Csb', M.TRACKER_SOILING_TILT)) < 1e-12);
});

test('tracker: at the same DC/AC it clips less at high latitudes, about as much near the tropics', () => {
  // When written (2020, fixed at ¾ latitude, tracker GCR 0.35), at 1.5: Warsaw 2.28 vs 0.82%,
  // Oslo 3.30 vs 1.29%; Cairo 2.82 vs 3.21%, Johannesburg 3.76 vs 3.82%.
  const at = (name, r) => {
    const s = site(name);
    return [M.clippedShare(profile(name, Math.round(Math.abs(s.lat) * 0.75)).hourly, r), M.clippedShare(trackerProfile(name).hourly, r)];
  };
  for (const name of ['warsaw', 'oslo']) {
    const [f, t] = at(name, 1.5);
    assert.ok(t < f / 2, `${name} ${f} ${t}`);
  }
  for (const name of ['cairo', 'johannesburg', 'sydney']) {
    const [f, t] = at(name, 1.5);
    assert.ok(Math.abs(t / f - 1) < 0.2, `${name} ${f} ${t}`);
  }
});

test('tracker break-even: clipped at each layout\'s own DC/AC on the same parcel', () => {
  // Lisbon, 1 ha, 600/kWp, 0.08/kWh, 6%: fixed rows at the optimal tilt and the winter-noon
  // spacing carry 898 kWp, tracker rows at GCR 0.35 588 kWp. On 0.5 MW the fixed layout runs
  // at DC/AC 1.80 and clips 12%, the tracker at 1.18 almost nothing, so the tracker may cost
  // more: when written 330 → 508 a kWp.
  const s = site('lisbon'), c = M.parsePowerClimatology(require('./fixtures/nasa-power-lisbon.json'));
  const inputs = { capex: 600, price: 0.08, rate: 0.06, om: 10, lifetime: 25, degradation: 0.005 };
  const o = { soilingClass: 'Csb' };
  const tilt = M.bestTilt(c, s.lat, 180, o).tilt, gcr = C.groundCoverageRatio(s.lat, tilt, 0);
  const fy = M.monthlyYield(c, s.lat, tilt, 180, { ...o, rowGcr: gcr, rowBlocks: 2 }).annual;
  const ty = M.monthlyYield(c, s.lat, 0, 180, { ...o, mounting: 'single-axis', trackerGcr: 0.35 }).annual;
  const kWp = (g) => C.siteCapacity({ areaM2: 10000, gcr: g, moduleEfficiency: 0.21, usableShare: 0.8 }).kWp;
  const fs_ = M.clippedShare(profile('lisbon', tilt, o).hourly, kWp(gcr) / 500);
  const ts = M.clippedShare(trackerProfile('lisbon', o).hourly, kWp(0.35) / 500);
  const be = (a, b) => E.compareAlternative(inputs, [{ yieldKwh: a, altYieldKwh: b }])[0].breakEven;
  assert.ok(kWp(gcr) > kWp(0.35));
  assert.ok(fs_ > 0.1 && ts < 0.005, `${fs_} ${ts}`);
  assert.ok(be(fy * (1 - fs_), ty * (1 - ts)) > be(fy, ty) * 1.4);
  // No limit: nothing changes.
  assert.equal(be(fy * (1 - M.clippedShare(profile('lisbon', tilt, o).hourly, null)), ty), be(fy, ty));
});

// The bifacial rear in the hourly model (issue #95).
const PV = require('./fixtures/bifacial-hourly-pvlib.json');
const rearRun = (c, extra = {}) => {
  const s = site(c.name);
  const o = { keepHours: true, bifaciality: 0.7, groundAlbedo: c.albedo, ...extra,
    ...(c.mount === 'tracker' ? { mounting: 'single-axis', trackerGcr: c.gcr, trackerLimit: c.limit } : { bifacialGcr: c.gcr }) };
  return M.hourlyYield(hoursOf(s), s.lat, s.lon, c.mount === 'tracker' ? 0 : Math.round(Math.abs(s.lat) * 0.75), s.lat >= 0 ? 180 : 0, o);
};

test('hourly rear matches pvlib infinite sheds at seven sites, fixed and tracker', () => {
  // pvlib 0.16.1 on the app's own hourly sun and light split (tools/bifacial-hourly-moments.mjs,
  // make-bifacial-hourly-pvlib.py). When written: within 0.07% a year, 0.15% in the brightest hours.
  assert.equal(PV.cases.length, 28);
  for (const c of PV.cases) {
    const r = rearRun(c), tag = `${c.name} ${c.mount} ${c.gcr}`;
    assert.ok(Math.abs(r.rearAnnual / c.rearAnnual - 1) < 0.001, `${tag}: ${r.rearAnnual} vs ${c.rearAnnual}`);
    for (const [i, v] of c.peakHours) assert.ok(Math.abs(r.hourlyRear[i] / v - 1) < 0.003, `${tag} hour ${i}`);
  }
});

test('bifacial hours: the rear adds to the plane of array, and nothing changes without it', () => {
  const c = PV.cases.find(x => x.name === 'madrid' && x.mount === 'fixed');
  const mono = rearRun(c, { bifaciality: null }), both = rearRun(c);
  assert.equal(mono.rearAnnual, 0);
  assert.equal(mono.hourlyRear, null);
  assert.ok(Math.abs(both.poaAnnual - mono.poaAnnual - 0.7 * (1 - M.DEFAULTS.rearLoss) * both.rearAnnual) < 1e-9);
  assert.throws(() => M.hourlyYield(hoursOf(site('madrid')), 40.42, -3.7, 30, 180, { bifaciality: 0.7 }), /bifacialGcr/);
});

test('the rear raises the peak, so the same DC/AC clips more', () => {
  for (const c of PV.cases.filter(x => x.albedo === 0.25)) {
    const mono = rearRun(c, { bifaciality: null }).hourly, both = rearRun(c).hourly;
    assert.ok(Math.max(...both) > Math.max(...mono), c.name);
    assert.ok(M.clippedShare(both, 1.3) > M.clippedShare(mono, 1.3), `${c.name} ${c.mount}`);
  }
});

test('hourly and mean-day bifacial gains agree within a point', () => {
  // When written (bifaciality 0.7, albedo 0.25, fixed GCR 0.4, tracker 0.35): within 0.8 points.
  for (const name of ['lisbon', 'warsaw', 'oslo', 'cairo', 'sydney', 'madrid', 'johannesburg']) {
    const s = site(name), clim = M.parsePowerClimatology(require(`./fixtures/nasa-power-${name}.json`));
    const az = s.lat >= 0 ? 180 : 0, tilt = Math.round(Math.abs(s.lat) * 0.75);
    for (const [t, o] of [[tilt, { bifacialGcr: 0.4 }], [0, { mounting: 'single-axis', trackerGcr: 0.35 }]]) {
      const gain = (f, args) => f(...args, { groundAlbedo: 0.25, ...o, bifaciality: 0.7 }).annual / f(...args, { groundAlbedo: 0.25, ...o }).annual - 1;
      const hourly = gain(M.hourlyYield, [hoursOf(s), s.lat, s.lon, t, az]);
      const meanDay = gain(M.monthlyYield, [clim, s.lat, t, az]);
      assert.ok(Math.abs(hourly - meanDay) < 0.01, `${name} ${o.mounting ?? 'fixed'}: ${hourly} vs ${meanDay}`);
    }
  }
});
