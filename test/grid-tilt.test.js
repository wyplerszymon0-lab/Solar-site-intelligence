// Run with: node --test
// The best tilt at each row spacing with the grid limit's clipping in it (issue #99).
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const zlib = require('node:zlib');
const M = require('../solar-model.js');
const C = require('../capacity.js');

const F = JSON.parse(zlib.gunzipSync(fs.readFileSync(path.join(__dirname, 'fixtures', 'hourly-2020.json.gz'))));
const setup = (name, soilingClass) => {
  const s = F.sites.find(x => x.name === name);
  const hours = {
    startMs: Date.parse(s.nasa.start), ghi: s.nasa.ghi, diffuse: s.nasa.diffuse, dni: s.nasa.dni,
    temp: s.nasa.t2m.map(v => (v == null ? null : v / 10)),
  };
  const profiles = new Map();
  const hourly = (tilt) => {
    if (!profiles.has(tilt)) profiles.set(tilt, M.hourlyYield(hours, s.lat, s.lon, tilt, 180, { soilingClass, keepHours: true }).hourly);
    return profiles.get(tilt);
  };
  const clim = M.parsePowerClimatology(require(`./fixtures/nasa-power-${name}.json`));
  const options = (gcr) => ({ rowGcr: gcr, rowBlocks: 2, soilingClass });
  const kept = (gcr, mw) => {
    const { kWp } = C.siteCapacity({ areaM2: 10000, gcr, moduleEfficiency: 0.21, usableShare: 0.8 });
    return (tilt) => 1 - M.clippedShare(hourly(tilt), kWp / 1000 / mw);
  };
  return { lat: s.lat, clim, options, kept };
};
const SITES = [['warsaw', 'Dfb'], ['lisbon', 'Csb']];

test('a constant share kept, or none given, changes no tilt', () => {
  const { lat, clim, options } = setup('warsaw', 'Dfb');
  const plain = M.bestTilt(clim, lat, 180, options(0.5), { start: 30 });
  const half = M.bestTilt(clim, lat, 180, options(0.5), { start: 30, keep: () => 0.5 });
  assert.equal(half.tilt, plain.tilt);
  assert.ok(Math.abs(half.yield / plain.yield - 0.5) < 1e-12);
});

test('the search with clipping reaches the full scan, and never ends below the unclipped choice', () => {
  for (const [name, koppen] of SITES) {
    const { lat, clim, options, kept } = setup(name, koppen);
    for (const gcr of [0.3, 0.45, 0.6, 0.75]) {
      const o = options(gcr), curve = M.tiltCurve(clim, lat, 180, 75, o);
      for (const mw of [0.5, 0.6, 0.8]) {
        const keep = kept(gcr, mw), tag = `${name} GCR ${gcr}, ${mw} MW`;
        const free = M.bestTilt(clim, lat, 180, o, { start: 35 });
        const b = M.bestTilt(clim, lat, 180, o, { start: free.tilt, keep });
        const scan = Math.max(...curve.map((y, t) => y * keep(t)));
        assert.ok(b.yield >= free.yield * keep(free.tilt), tag);
        assert.ok(b.yield >= scan * (1 - 2e-3), `${tag}: ${b.yield} vs ${scan}`);
        // Nothing clipped at the unclipped best: it stays the best (the app skips the search).
        if (keep(free.tilt) === 1) assert.equal(b.tilt, free.tilt, tag);
      }
    }
  }
});

test('the limit lowers the best tilt', () => {
  // When written : Warsaw, GCR 0.45 on 0.5 MW 25° → 22°, Lisbon, 0.5 25° → 22°;
  // Warsaw, GCR 0.7 on 0.5 MW (DC/AC 2.35) 18° → 7° and 2.6% more energy.
  for (const [name, koppen, gcr, least] of [['warsaw', 'Dfb', 0.45, 0], ['lisbon', 'Csb', 0.5, 0], ['warsaw', 'Dfb', 0.7, 0.01]]) {
    const { lat, clim, options, kept } = setup(name, koppen), keep = kept(gcr, 0.5);
    const free = M.bestTilt(clim, lat, 180, options(gcr), { start: 30 });
    const b = M.bestTilt(clim, lat, 180, options(gcr), { start: free.tilt, keep });
    assert.ok(b.tilt < free.tilt, `${name} ${gcr}: ${free.tilt}° → ${b.tilt}°`);
    assert.ok(b.yield / (free.yield * keep(free.tilt)) - 1 > least, `${name} ${gcr}`);
  }
});
