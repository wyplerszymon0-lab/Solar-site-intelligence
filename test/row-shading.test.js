// Run with: node --test
// Fixed rows among neighbours: the front side's shading, sky masking and bypass diodes (issue #79).
const test = require('node:test');
const assert = require('node:assert/strict');
const M = require('../solar-model.js');
const C = require('../capacity.js');
const F = require('./fixtures/front-rows-pvlib.json');

const SITES = {
  lisbon: [38.72, 35], warsaw: [52.23, 47], oslo: [59.91, 54], cairo: [30.04, 27],
  sydney: [-33.87, 30], madrid: [40.42, 36], johannesburg: [-26.2, 24],
};
const clim = (name) => M.parsePowerClimatology(require(`./fixtures/nasa-power-${name}.json`));

// The app's front on the fixture's moments: isotropic plus circumsolar as beam, no glass reflection.
function appFront(c, blocks = null) {
  const [lat, tilt] = SITES[c.name], cl = clim(c.name), n = M.MEAN_DAY[c.month];
  const H = cl.ghi[c.month], Hd = Math.min(cl.diffuse[c.month], H), H0 = M.extraterrestrialDaily(lat, n);
  const A = H0 > 0 ? Math.min(1, (H - Hd) / H0) : 0;
  return M.frontDayIrradiation(lat, tilt, lat >= 0 ? 180 : 0, n, { H, Hd, profile: 'collares-pereira-rabl' },
    { gcr: c.gcr, blocks }, c.albedo, A);
}

test('shaded fraction: the row in front shades 1 − cos Z / (GCR · cos θ) of the slant', () => {
  assert.equal(M.rowShadedFraction(Math.cos(30 * Math.PI / 180), 0.9, 0.4), 0); // high sun: no shade
  assert.ok(Math.abs(M.rowShadedFraction(0.2, 0.8, 0.5) - 0.5) < 1e-12);
  assert.equal(M.rowShadedFraction(0.01, 0.5, 0.9), 1 - 0.01 / 0.45);
  assert.equal(M.rowShadedFraction(0.3, -0.1, 0.5), 0); // sun behind the row: its front is not lit
});

test('front of fixed rows matches pvlib (infinite_sheds, shaded_fraction1d, direct_martinez) on 252 days', () => {
  assert.equal(F.cases.length, 252);
  const worst = { beam: 0, beamOpen: 0, shaded: 0, sky: 0, ground: 0, electrical: 0 };
  for (const c of F.cases) {
    const r = appFront(c);
    worst.beam = Math.max(worst.beam, Math.abs(r.beam - c.beam));
    worst.beamOpen = Math.max(worst.beamOpen, Math.abs(r.beamOpen - c.beamOpen));
    worst.shaded = Math.max(worst.shaded, Math.abs(r.shaded - c.shadedSum));
    worst.sky = Math.max(worst.sky, Math.abs(r.sky / c.sky - 1));
    // pvlib's integrated ground view counts 20 rows; the app's closed form is the exact integral
    // of pvlib's own pointwise view factor. Scaled to pvlib's, the ground terms agree.
    assert.ok(Math.abs(c.groundViewExact / c.groundViewInteg - 1) < 0.013);
    worst.ground = Math.max(worst.ground, Math.abs(r.ground * c.groundViewInteg / c.groundViewExact / c.ground - 1));
    for (const b of [1, 2, 3]) {
      worst.electrical = Math.max(worst.electrical, Math.abs(appFront(c, b).beamElectrical - c.beamElectrical[b]));
    }
  }
  // Sums rounded to 1e-6 kWh/m² in the fixture.
  assert.ok(worst.beam < 2e-6 && worst.beamOpen < 2e-6 && worst.electrical < 2e-6, JSON.stringify(worst));
  assert.ok(worst.shaded < 2e-6, `shaded fractions ${worst.shaded}`);
  assert.ok(worst.sky < 1e-5, JSON.stringify(worst));
  // The ground's light (its sunlit share averaged over the pitch) differs from pvlib's by under
  // 0.03% of itself, a few millionths of the front, as for the rear (bifacial.test.js).
  assert.ok(worst.ground < 3e-4, JSON.stringify(worst));
});

test('the front ground view in closed form is the exact integral of pvlib\'s pointwise view factor', () => {
  for (const c of F.cases.filter(x => x.month === 0)) {
    const v = M.rearViewFactors(SITES[c.name][1], c.gcr).sky; // front→ground = rear→sky by symmetry
    assert.ok(Math.abs(v - c.groundViewExact) < 1e-9, `${c.name} ${c.gcr}: ${v} vs ${c.groundViewExact}`);
  }
});

test('with rows far apart the front is the open-field front', () => {
  for (const [name, [lat, tilt]] of Object.entries(SITES)) {
    const open = M.monthlyYield(clim(name), lat, tilt, lat >= 0 ? 180 : 0).annual;
    const sparse = M.monthlyYield(clim(name), lat, tilt, lat >= 0 ? 180 : 0, { rowGcr: 1e-6, rowBlocks: 2 }).annual;
    assert.ok(Math.abs(sparse / open - 1) < 1e-5, name);
  }
});

test('denser rows and fewer diode blocks lose more; blank blocks = the shaded light alone', () => {
  const [lat, tilt] = SITES.warsaw, c = clim('warsaw');
  const y = (o) => M.monthlyYield(c, lat, tilt, 180, o).annual;
  assert.ok(y({ rowGcr: 0.3 }) > y({ rowGcr: 0.45 }) && y({ rowGcr: 0.45 }) > y({ rowGcr: 0.6 }));
  assert.ok(y({ rowGcr: 0.5 }) > y({ rowGcr: 0.5, rowBlocks: 6 }));
  assert.ok(y({ rowGcr: 0.5, rowBlocks: 6 }) > y({ rowGcr: 0.5, rowBlocks: 2 }));
  assert.ok(y({ rowGcr: 0.5, rowBlocks: 2 }) > y({ rowGcr: 0.5, rowBlocks: 1 }));
  const r = M.monthlyYield(c, lat, tilt, 180, { rowGcr: 0.5 });
  assert.ok(r.poaOpenAnnual > r.poaAnnual);
});

test('at the capacity card\'s winter-noon spacing the seven sites lose 2–3.5% of the light, 2.5–7% with 2 blocks', () => {
  for (const [name, [lat]] of Object.entries(SITES)) {
    const tilt = Math.round(Math.abs(lat) * 0.75), az = lat >= 0 ? 180 : 0, gcr = C.groundCoverageRatio(lat, tilt);
    const open = M.monthlyYield(clim(name), lat, tilt, az).annual;
    const light = (M.monthlyYield(clim(name), lat, tilt, az, { rowGcr: gcr }).annual / open - 1) * 100;
    const two = (M.monthlyYield(clim(name), lat, tilt, az, { rowGcr: gcr, rowBlocks: 2 }).annual / open - 1) * 100;
    assert.ok(light < -1.5 && light > -3.5, `${name} light ${light}`);
    assert.ok(two < light && two > -7, `${name} 2 blocks ${two}`);
  }
});

test('row options are checked', () => {
  const [lat, tilt] = SITES.lisbon, c = clim('lisbon');
  assert.throws(() => M.monthlyYield(c, lat, tilt, 180, { rowGcr: 1.2 }));
  assert.throws(() => M.monthlyYield(c, lat, tilt, 180, { rowGcr: 0.4, rowBlocks: 1.5 }), /blocks/);
});

test('rowBlocksSetting: blank = linear, else a whole number 1–12', () => {
  assert.equal(C.rowBlocksSetting(''), null);
  assert.equal(C.rowBlocksSetting('x'), null);
  assert.equal(C.rowBlocksSetting('2'), 2);
  assert.equal(C.rowBlocksSetting('2,6'), 3);
  assert.equal(C.rowBlocksSetting('0'), 1);
  assert.equal(C.rowBlocksSetting('40'), 12);
});
