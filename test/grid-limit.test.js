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
