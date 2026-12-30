// Run with: node --test
// Does the price year move the best grid connection at market value? (issue #132), a study:
// tools/connection-price-years.mjs prints the tables.
const test = require('node:test');
const assert = require('node:assert/strict');

const study = import('../tools/connection-price-years.mjs');
const at = (rows, cost) => rows.find(r => r.cost === cost).choices;
const basis = (choices, name) => choices.find(c => c.basis === name);

test('Warsaw fixed array: the price year moves the best connection far more than the weather year', async () => {
  const { priceYears } = await study;
  const paid = at(priceYears('fixed', false), 50_000), stopped = at(priceYears('fixed', true), 50_000);
  const years = paid.filter(c => /^\d{4}$/.test(c.basis));
  const best = years.map(c => c.ratio);
  // When written 1.20 (2020) to 1.48 (2025); the weather year alone moved it by at most 0.04 (#130).
  assert.ok(Math.max(...best) - Math.min(...best) >= 0.2, `${best}`);
  assert.ok(basis(paid, '2025').ratio > basis(paid, '2020').ratio + 0.2);
  // The same functions as the app: 2025 at 50k per MW gives 1.48 paid below zero (#113), 1.40 switched off (#115).
  assert.equal(basis(paid, '2025').ratio, 1.48);
  assert.equal(basis(stopped, '2025').ratio, 1.40);
  // Sizing on 2025 alone is the costliest choice on six years, and its worst year is 2020.
  const six = paid.map(c => c.onSix);
  assert.equal(Math.max(...six), basis(paid, '2025').onSix);
  assert.equal(basis(paid, '2025').worstYear, 2020);
  // The cost of guessing wrong is lopsided: oversizing for 2025 loses more in 2020 than the
  // six-year choice loses in 2025 (when written 17.6 against 3.4 per kWp).
  assert.ok(basis(paid, '2025').worst > 3 * basis(paid, 'six years').worst);
  // Switching off below zero halves the pull of cheap noon hours.
  assert.ok(basis(stopped, '2025').onSix < basis(paid, '2025').onSix / 2);
});

test('the tracker\'s connection hardly depends on the price year', async () => {
  const { priceYears } = await study;
  for (const stop of [false, true]) {
    const c = at(priceYears('tracker', stop), 50_000);
    const best = c.filter(x => /^\d{4}$/.test(x.basis)).map(x => x.ratio);
    assert.ok(Math.max(...best) - Math.min(...best) <= 0.08, `${best}`);
    // Every choice loses under 1 per kWp in its worst year (when written at most 0.51).
    for (const x of c) assert.ok(x.worst >= 0 && x.worst < 1, `${x.basis}: ${x.worst}`);
  }
});
