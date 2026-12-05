// Run with: node --test
// Row density with the tilt free: the best tilt for each GCR (issue #85).
const test = require('node:test');
const assert = require('node:assert/strict');
const M = require('../solar-model.js');
const C = require('../capacity.js');
const E = require('../economics.js');

const clim = (name) => M.parsePowerClimatology(require(`./fixtures/nasa-power-${name}.json`));
const SITES = { warsaw: 52.23, lisbon: 38.72, sydney: -33.87 };

// With diode blocks the yield ripples by a few hundredths of a percent near its peak, so the
// search is held to the scan's best yield, not to its exact degree.
test('the search reaches the full scan\'s best yield, from any start', () => {
  for (const [name, lat] of Object.entries(SITES)) {
    const c = clim(name), az = lat >= 0 ? 180 : 0;
    for (const gcr of [0.2, 0.5, 0.8]) {
      const o = { rowGcr: gcr, rowBlocks: 2 };
      const curve = M.tiltCurve(c, lat, az, 60, o), scan = curve.indexOf(Math.max(...curve));
      for (const start of [0, 30, 60]) {
        const b = M.bestTilt(c, lat, az, o, { lo: 0, hi: 60, start });
        assert.ok(b.yield >= curve[scan] * (1 - 5e-4), `${name} GCR ${gcr} from ${start}°: ${b.tilt}° vs ${scan}°`);
        assert.ok(Math.abs(b.tilt - scan) <= 8, `${name} GCR ${gcr} from ${start}°: ${b.tilt}° vs ${scan}°`);
      }
    }
    // An open field too: the app's optimal tilt.
    const open = M.tiltCurve(c, lat, az, 75);
    assert.equal(M.bestTilt(c, lat, az).tilt, open.indexOf(Math.max(...open)), name);
  }
});

test('denser rows want lower tilts, and the best tilt never yields less than the array\'s', () => {
  const c = clim('warsaw'), lat = 52.23, arrayTilt = 39;
  let start = 40, prev = Infinity, runs = 0, n = 0;
  for (let gcr = 0.15; gcr <= 0.801; gcr += 0.05) {
    const o = { rowGcr: gcr, rowBlocks: 2 };
    const b = M.bestTilt(c, lat, 180, o, { start });
    // Falling, up to the ripples' few degrees.
    assert.ok(b.tilt <= prev + 3, `GCR ${gcr.toFixed(2)}: ${b.tilt}° after ${prev}°`);
    assert.ok(b.yield >= M.monthlyYield(c, lat, arrayTilt, 180, o).annual);
    prev = start = b.tilt; runs += b.runs; n++;
  }
  assert.ok(prev < 15, `densest rows at ${prev}°`);
  // Warm-started from the neighbouring GCR, a search takes about ten runs.
  assert.ok(runs / n < 12, `${runs / n} runs per GCR`);
});

test('sparse rows: the best tilt is close to the open-field optimum', () => {
  for (const [name, lat] of Object.entries(SITES)) {
    const c = clim(name), az = lat >= 0 ? 180 : 0;
    const open = M.bestTilt(c, lat, az).tilt, sparse = M.bestTilt(c, lat, az, { rowGcr: 0.05, rowBlocks: 2 }, { start: open }).tilt;
    assert.ok(Math.abs(sparse - open) <= 2, `${name}: ${sparse}° vs ${open}°`);
  }
});

test('with the tilt free the optima are at least as good, and the NPV optimum moves to denser rows', () => {
  const c = clim('warsaw'), lat = 52.23, tilt = 39;
  const inputs = { capex: 600, price: 0.08, rate: 0.06, om: 10, lifetime: 25, degradation: 0.005 };
  const fixed = [], free = [];
  let start = tilt;
  for (let i = 0; i <= 13; i++) {
    const gcr = Math.round((0.15 + i * 0.05) * 100) / 100, o = { rowGcr: gcr, rowBlocks: 2 };
    const cap = C.siteCapacity({ areaM2: 10000, gcr, moduleEfficiency: 0.21, usableShare: 0.8 });
    const p = { gcr, kWp: cap.kWp, haPerKwp: cap.haPerMWp / 1000 };
    fixed.push({ ...p, yieldKwh: M.monthlyYield(c, lat, tilt, 180, o).annual });
    const b = M.bestTilt(c, lat, 180, o, { start });
    free.push({ ...p, yieldKwh: b.yield, tilt: b.tilt });
    start = b.tilt;
  }
  for (const landPerHa of [0, 1500, 5000]) {
    const a = E.densityEconomics(fixed, inputs, { landPerHa, areaHa: 1 }), b = E.densityEconomics(free, inputs, { landPerHa, areaHa: 1 });
    assert.ok(b.lowestLcoe.lcoe <= a.lowestLcoe.lcoe && b.highestNpv.siteNpv >= a.highestNpv.siteNpv, `lease ${landPerHa}`);
    assert.ok(b.highestNpv.gcr > a.highestNpv.gcr && b.highestNpv.tilt < tilt, `lease ${landPerHa}`);
  }
});

test('the tilt bounds hold, and on a slope the rows stay steeper than the ground', () => {
  const c = clim('warsaw');
  assert.throws(() => M.bestTilt(c, 52.23, 180, {}, { lo: 30, hi: 20 }), /bounds/);
  assert.throws(() => M.bestTilt(c, 52.23, 180, {}, { lo: 0.5 }), /bounds/);
  // 20% ground: tilts below atan(0.2) ≈ 11.3° would put the rows' tops under it.
  const lo = Math.ceil(Math.atan(0.2) / Math.PI * 180);
  const b = M.bestTilt(c, 52.23, 180, { rowGcr: 0.8, rowBlocks: 2, rowGrade: 0.2 }, { lo, start: lo });
  assert.ok(b.tilt >= lo);
  assert.equal(M.bestTilt(c, 52.23, 180, {}, { lo: 10, hi: 10 }).tilt, 10);
});
