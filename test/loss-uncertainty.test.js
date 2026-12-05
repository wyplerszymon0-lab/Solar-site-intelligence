// Run with: node --test
// The uncertainty of soiling, availability and degradation in the P90 (issue #87).
const test = require('node:test');
const assert = require('node:assert/strict');
const M = require('../solar-model.js');

const Z = 1.2816;
const close = (a, b, tol = 1e-9) => Math.abs(a - b) < tol;
const series = (name) => M.parsePowerMonthly(require(`./fixtures/nasa-power-monthly-${name}.json`));
const SITES = [['warsaw', 52.23], ['lisbon', 38.72], ['cairo', 30.04], ['oslo', 59.91],
  ['madrid', 40.42], ['sydney', -33.87], ['johannesburg', -26.2]];

test('the constants come from the sources', () => {
  const L = M.LOSS_UNCERTAINTY;
  assert.equal(L.soiling, 0.02);                                  // IEA T13-12, Table 9
  assert.ok(close(L.availability, (1 - 0.95 / 0.979) / Z));       // NREL: mean 97.9%, P90 0.95
  assert.ok(close(L.availability, 0.0231, 1e-4));
  assert.equal(L.degradationRate, 0.005);                         // IEA T13-12, Table 15
  assert.ok(Object.isFrozen(L) && Object.isFrozen(M.NO_LOSS_UNCERTAINTY));
});

test('every term adds in quadrature; with no loss terms the P90 is #43\'s', () => {
  const e = { mean: 1000, sd: 40 }, L = M.LOSS_UNCERTAINTY;
  for (const years of [1, 10, 25]) {
    const r = M.exceedanceWithEstimate(e, years);
    assert.ok(close(r.sigmaSoiling, 20) && close(r.sigmaAvailability, L.availability * 1000));
    assert.ok(close(r.sigmaDegradation, 0.005 * (years - 1) / 2 * 1000));
    const all = Math.hypot(40 / Math.sqrt(years), 38, r.sigmaSoiling, r.sigmaAvailability, r.sigmaDegradation);
    assert.ok(close(r.sigma, all) && close(r.p90, 1000 - Z * all));
    const old = M.exceedanceWithEstimate(e, years, M.ESTIMATE_UNCERTAINTY, M.NO_LOSS_UNCERTAINTY);
    assert.ok(close(old.sigma, Math.hypot(40 / Math.sqrt(years), 38)));
    assert.ok(close(r.p90WithoutLosses, old.p90) && close(old.p90WithoutLosses, old.p90));
    assert.ok(r.p90 < old.p90 && r.p50 === old.p50);
  }
});

test('degradation is nothing in year 1 and grows with the horizon; soiling and availability stay', () => {
  const e = { mean: 1000, sd: 40 };
  const one = M.exceedanceWithEstimate(e, 1), ten = M.exceedanceWithEstimate(e, 10), long = M.exceedanceWithEstimate(e, 25);
  assert.equal(one.sigmaDegradation, 0);
  assert.ok(close(ten.sigmaDegradation, 22.5));                     // 0.5 %/yr × 4.5 years
  assert.ok(long.sigmaDegradation > ten.sigmaDegradation);
  assert.ok(one.sigmaSoiling === ten.sigmaSoiling && one.sigmaAvailability === ten.sigmaAvailability);
  // Only the degradation term moves: soiling alone, or availability alone, give the same σ every year.
  const soilOnly = { soiling: 0.02, availability: 0, degradationRate: 0 };
  assert.ok(close(M.exceedanceWithEstimate({ mean: 1000, sd: 0 }, 1, 0, soilOnly).sigma, 20));
  assert.ok(close(M.exceedanceWithEstimate({ mean: 1000, sd: 0 }, 40, 0, soilOnly).sigma, 20));
});

test('bad loss terms are refused', () => {
  const e = { mean: 1000, sd: 40 };
  assert.throws(() => M.exceedanceWithEstimate(e, 1, 0.03, { ...M.LOSS_UNCERTAINTY, soiling: -0.01 }), /soiling uncertainty/);
  assert.throws(() => M.exceedanceWithEstimate(e, 1, 0.03, { soiling: 0.02 }), /availability uncertainty/);
});

test('on the yearly series: the 10-year P90 falls by 1.5 to 2.5 points at seven sites', () => {
  for (const [name, lat] of SITES) {
    const tilt = Math.round(Math.abs(lat) * 0.75), az = lat >= 0 ? 180 : 0;
    const e = M.exceedance(M.yearlyYields(series(name), lat, tilt, az).map(y => y.annual));
    const ten = M.exceedanceWithEstimate(e, 10), one = M.exceedanceWithEstimate(e, 1);
    const drop10 = (ten.p90WithoutLosses - ten.p90) / e.p50, drop1 = (one.p90WithoutLosses - one.p90) / e.p50;
    assert.ok(drop10 > 0.015 && drop10 < 0.025, `${name}: ${(drop10 * 100).toFixed(2)} points`);
    // Over one year the weather is the larger share, so the losses move the P90 less.
    assert.ok(drop1 > 0 && drop1 < drop10, `${name}: ${drop1} vs ${drop10}`);
    // The tracker keeps its own estimate uncertainty and gets the same loss terms.
    const t = M.exceedanceWithEstimate(e, 10, M.TRACKER_ESTIMATE_UNCERTAINTY);
    assert.ok(close(t.sigma, Math.hypot(ten.sigmaWeather, M.TRACKER_ESTIMATE_UNCERTAINTY * e.mean,
      ten.sigmaSoiling, ten.sigmaAvailability, ten.sigmaDegradation)));
  }
});
