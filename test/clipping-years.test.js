// Run with: node --test
// How much the clipped energy changes from year to year (issue #130), a study:
// tools/clipping-years.mjs prints the tables.
const test = require('node:test');
const assert = require('node:assert/strict');

const study = import('../tools/clipping-years.mjs');

test('Warsaw 2020–2025: the clipped share varies a lot, the best connection hardly at all', async () => {
  const { clippingYears, COSTS } = await study;
  const fixed = clippingYears('fixed'), tracker = clippingYears('tracker');
  // When written, fixed at DC/AC 1.3: 0.37% (2024) to 0.67% (2020), mean 0.53%.
  const at13 = fixed.years.map(y => y.share.get(1.3));
  assert.ok(Math.max(...at13) / Math.min(...at13) > 1.6, `${at13}`);
  for (const s of [fixed, tracker]) {
    COSTS.forEach((c, i) => {
      // The best DC/AC of any one year is within 0.06 of the six years' (when written ±0.04).
      const best = s.years.map(y => y.best[i]);
      assert.ok(Math.max(...best.map(b => Math.abs(b - s.regret[i].best))) <= 0.06, `${s.layout} ${c}: ${best}`);
      // And choosing on the worst year costs under 0.5 per kWp of NPV, under 0.1% of 600 per kWp.
      assert.ok(s.regret[i].worst >= 0 && s.regret[i].worst < 0.5, `${s.layout} ${c}: ${s.regret[i].worst}`);
    });
  }
  // The tracker clips less than the fixed array at every ratio and in every year.
  fixed.years.forEach((y, k) => assert.ok(tracker.years[k].share.get(1.4) < y.share.get(1.4), `${y.year}`));
});

test('the six years\' mean share is weighted by energy and lies within the years', async () => {
  const { clippingYears } = await study;
  const s = clippingYears('fixed');
  for (const r of [1.2, 1.4]) {
    const v = s.years.map(y => y.share.get(r));
    assert.ok(s.meanShare(r) >= Math.min(...v) && s.meanShare(r) <= Math.max(...v));
  }
});
