// Run with: node --test
// Fixed rows on sloping ground: shading, view factors and the ground between the rows (issue #83).
const test = require('node:test');
const assert = require('node:assert/strict');
const M = require('../solar-model.js');
const C = require('../capacity.js');
const F = require('./fixtures/slope-rows-pvlib.json');

const DEG = Math.PI / 180;
const SITES = { warsaw: [52.23, 47], lisbon: [38.72, 35], oslo: [59.91, 54], sydney: [-33.87, 30], johannesburg: [-26.2, 24] };
const clim = (name) => M.parsePowerClimatology(require(`./fixtures/nasa-power-${name}.json`));

// The app's front on the fixture's moments, as in row-shading.test.js, on the case's grade.
function appFront(c, blocks = null) {
  const [lat, tilt] = SITES[c.name], cl = clim(c.name), n = M.MEAN_DAY[c.month];
  const H = cl.ghi[c.month], Hd = Math.min(cl.diffuse[c.month], H), H0 = M.extraterrestrialDaily(lat, n);
  const A = H0 > 0 ? Math.min(1, (H - Hd) / H0) : 0;
  return M.frontDayIrradiation(lat, tilt, lat >= 0 ? 180 : 0, n, { H, Hd, profile: 'collares-pereira-rabl' },
    { gcr: c.gcr, blocks, grade: c.grade }, 0.2, A);
}

test('beam on sloping ground matches pvlib shaded_fraction1d (cross_axis_slope) and direct_martinez on 240 days', () => {
  assert.equal(F.beam.length, 240);
  const worst = { beam: 0, beamOpen: 0, shaded: 0, electrical: 0 };
  let shadedDays = 0;
  for (const c of F.beam) {
    const r = appFront(c), r2 = appFront(c, 2);
    worst.beam = Math.max(worst.beam, Math.abs(r.beam - c.beam));
    worst.beamOpen = Math.max(worst.beamOpen, Math.abs(r.beamOpen - c.beamOpen));
    worst.shaded = Math.max(worst.shaded, Math.abs(r.shaded - c.shadedSum));
    worst.electrical = Math.max(worst.electrical, Math.abs(r2.beamElectrical - c.beamElectrical['2']));
    if (c.shadedSum > 0.01) shadedDays++;
  }
  assert.ok(shadedDays > 60, `only ${shadedDays} days with shade: the check would be empty`);
  // Sums rounded to 1e-6 in the fixture.
  assert.ok(Object.values(worst).every(x => x < 2e-6), JSON.stringify(worst));
});

test('view factors on sloping ground match ray casting, including distant ground below the horizon', () => {
  assert.equal(F.views.length, 30);
  let worst = 0, worstGround = 0, far = 0;
  for (const c of F.views) {
    const v = M.rowViews(c.tilt, c.gcr, c.grade);
    for (const side of ['front', 'rear']) {
      for (const k of ['ground', 'row', 'sky', 'far']) worst = Math.max(worst, Math.abs(v[side][k] - c[side][k]));
      far = Math.max(far, c[side].far);
    }
    worstGround = Math.max(worstGround, Math.abs(v.groundSky - c.groundSky));
  }
  assert.ok(far > 0.01, 'the cases include a face that sees below the horizon');
  // The reference integrates along the face at 600 points (400 for the ground).
  assert.ok(worst < 3e-7, `faces: ${worst}`);
  assert.ok(worstGround < 2e-6, `ground: ${worstGround}`);
});

test('the sunlit share of the ground between the rows matches ray casting', () => {
  let worst = 0;
  for (const c of F.sunlit) {
    // In the cross-section the sun is at angle p from the vertical, + in front: the incidence
    // on the modules and on the ground scale with cos(p − β) and cos(p − s).
    const p = c.profile * DEG;
    const share = M.groundSunlitShare(Math.cos(p - c.tilt * DEG), Math.cos(p - Math.atan(c.grade)), c.gcr, c.grade);
    worst = Math.max(worst, Math.abs(share - c.sunlit));
  }
  assert.ok(worst < 2e-5, `${worst}`); // 200 000 rays per case
});

test('on flat ground the views are those of #67 and #79', () => {
  for (const tilt of [0, 10, 25, 39, 60, 90]) {
    for (const gcr of [0.1, 0.3, 0.5, 0.8, 1]) {
      const v = M.rowViews(tilt, gcr, 0), r = M.rearViewFactors(tilt, gcr);
      const close = (a, b) => assert.ok(Math.abs(a - b) < 1e-12, `${tilt}° ${gcr}: ${a} vs ${b}`);
      close(v.front.sky, r.ground); close(v.front.ground, r.sky);
      close(v.rear.sky, r.sky); close(v.rear.ground, r.ground);
      close(v.front.far, 0); close(v.rear.far, 0);
      close(v.groundSky, M.groundSkyView(tilt, gcr));
    }
  }
});

test('point symmetry: what one face sees through the top, the other sees through the bottom', () => {
  for (const tilt of [15, 39, 60]) {
    for (const gcr of [0.25, 0.5]) {
      for (const g of [-0.2, -0.05, 0.05, 0.2]) {
        const v = M.rowViews(tilt, gcr, g);
        assert.ok(Math.abs(v.front.sky + v.front.far - v.rear.ground) < 1e-12);
        assert.ok(Math.abs(v.rear.sky + v.rear.far - v.front.ground) < 1e-12);
        assert.ok(Math.abs(v.front.row - v.rear.row) < 1e-12);
      }
    }
  }
});

test('rows far apart on a slope: the faces see the open sky and the sloping plane', () => {
  for (const tilt of [20, 45]) {
    for (const g of [-0.15, 0.15]) {
      const v = M.rowViews(tilt, 1e-6, g), b = tilt * DEG, s = Math.atan(g);
      const close = (a, e, what) => assert.ok(Math.abs(a - e) < 1e-5, `${tilt}° ${g} ${what}: ${a} vs ${e}`);
      // Above the horizon, unchanged by the slope where the face looks downhill; below it, the
      // plane down to its own angle, then the distant ground.
      close(v.front.ground, (1 - Math.cos(b - s)) / 2, 'front ground');
      close(v.rear.ground, (1 + Math.cos(b - s)) / 2, 'rear ground');
      if (g > 0) {
        close(v.front.sky, (1 + Math.cos(b)) / 2, 'front sky');
        close(v.front.far, (Math.cos(b - s) - Math.cos(b)) / 2, 'front far');
        close(v.rear.far, 0, 'rear far');
      } else {
        close(v.rear.sky, (1 - Math.cos(b)) / 2, 'rear sky');
        close(v.rear.far, (Math.cos(b) - Math.cos(b - s)) / 2, 'rear far');
        close(v.front.far, 0, 'front far');
      }
      close(v.groundSky, (1 + Math.cos(s)) / 2, 'ground sky');
    }
  }
});

test('at the same spacing an equator-facing slope shades less and a pole-facing one more', () => {
  for (const name of ['warsaw', 'sydney']) {
    const [lat, tilt] = SITES[name], c = clim(name), az = lat >= 0 ? 180 : 0;
    const y = (g) => M.monthlyYield(c, lat, tilt, az, { rowGcr: 0.4, rowBlocks: 2, rowGrade: g }).annual;
    assert.ok(y(0.1) > y(0.05) && y(0.05) > y(0) && y(0) > y(-0.05) && y(-0.05) > y(-0.1), name);
  }
});

test('rows spaced for their slope lose about as much as on flat ground; shaded as flat, they did not', () => {
  // Warsaw at 39°: the layout's GCR on −5%, flat and +5% ground (#65).
  const c = clim('warsaw'), lat = 52.23, tilt = 39;
  const open = M.monthlyYield(c, lat, tilt, 180).annual;
  const loss = (g, shadeGrade) => M.monthlyYield(c, lat, tilt, 180,
    { rowGcr: C.groundCoverageRatio(lat, tilt, g), rowBlocks: 2, rowGrade: shadeGrade }).annual / open - 1;
  const onSlope = [-0.05, 0, 0.05].map(g => loss(g, g)), asFlat = [-0.05, 0, 0.05].map(g => loss(g, 0));
  const spread = (xs) => Math.max(...xs) - Math.min(...xs);
  assert.ok(spread(onSlope) < 0.006 && spread(asFlat) > 0.03, `${onSlope} vs ${asFlat}`);
  assert.ok(asFlat[2] < onSlope[2] && asFlat[0] > onSlope[0]);
});

test('the bifacial rear on a slope: looking uphill it sees more ground, downhill more sky', () => {
  const c = clim('warsaw'), lat = 52.23, tilt = 30;
  const rear = (g) => M.monthlyYield(c, lat, tilt, 180, { bifaciality: 0.7, bifacialGcr: 0.4, rowGrade: g }).rearAnnual;
  const v = (g) => M.rowViews(tilt, 0.4, g).rear;
  assert.ok(v(0.1).ground > v(0).ground && v(-0.1).ground < v(0).ground);
  assert.ok(rear(0.1) > 0 && rear(-0.1) > 0 && rear(0.1) !== rear(-0.1));
});

test('row grade options are checked', () => {
  const c = clim('warsaw');
  assert.throws(() => M.monthlyYield(c, 52.23, 39, 180, { rowGcr: 0.4, rowGrade: NaN }), /grade/);
  // Panels at 5° cannot stand on 20% ground: their top would be under it.
  assert.throws(() => M.rowViews(5, 0.4, 0.2), /steeper/);
  // Lying on the ground is the limit and allowed.
  assert.doesNotThrow(() => M.rowViews(Math.atan(0.2) / DEG, 0.4, 0.2));
  // A tracker ignores it.
  assert.equal(M.monthlyYield(c, 52.23, 0, 180, { mounting: 'single-axis', rowGrade: 0.1 }).annual,
    M.monthlyYield(c, 52.23, 0, 180, { mounting: 'single-axis' }).annual);
});
