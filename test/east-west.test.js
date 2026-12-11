// Run with: node --test
// East–west layouts against south-facing rows under a grid limit (issue #101), a study:
// tools/east-west-study.mjs prints the full tables.
const test = require('node:test');
const assert = require('node:assert/strict');

const study = import('../tools/east-west-study.mjs');

test('per kWp, east–west yields less than south at any DC/AC', async () => {
  const { siteStudy } = await study;
  for (const [name, koppen] of [['warsaw', 'Dfb'], ['lisbon', 'Csb']]) {
    const st = siteStudy(name, koppen);
    for (const r of [1, 1.5, 2, 2.5, 3.5]) {
      const p = st.perKwp(r);
      assert.ok(p.eastWest10 < p.south10 && p.south10 < p.south, `${name} ${r}`);
    }
  }
});

test('Warsaw: south wins, and the tighter the connection the more east–west must save', async () => {
  // When written: break-even 15/kWp without a limit, 78 on 0.5 MW (south 0.45 at 22°, NPV 171,400;
  // east–west 0.525 at 5°, 98,100).
  const { siteStudy } = await study;
  const st = siteStudy('warsaw', 'Dfb');
  const open = st.compare(null), tight = st.compare(0.5);
  for (const c of [open, tight]) assert.ok(c.south.siteNpv > c.eastWest.siteNpv);
  assert.ok(open.breakEven > 5 && open.breakEven < 30, `${open.breakEven}`);
  assert.ok(tight.breakEven > 60 && tight.breakEven < 100, `${tight.breakEven}`);
  // East–west needs the denser rows, the lower tilt and the higher DC/AC.
  assert.ok(tight.eastWest.gcr > tight.south.gcr && tight.eastWest.dcac > tight.south.dcac);
});

test('Lisbon without a limit: dense, nearly flat rows tie, whichever way they face', async () => {
  // When written: south 0.95 at 1° (986,100), east–west 0.95 at 5° (986,300).
  const { siteStudy } = await study;
  const c = siteStudy('lisbon', 'Csb').compare(null);
  assert.ok(Math.abs(c.eastWest.siteNpv / c.south.siteNpv - 1) < 0.005);
  assert.ok(c.south.tilt <= 5 && c.south.gcr >= 0.9);
});
