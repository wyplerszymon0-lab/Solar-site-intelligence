// Run with: node --test
// A battery behind the solar array on the Polish day-ahead market (issue #117).
const test = require('node:test');
const assert = require('node:assert/strict');

const study = import('../tools/battery-study.mjs');
const close = (a, b, tol = 1e-9) => assert.ok(Math.abs(a - b) < tol, `${a} vs ${b}`);

test('by hand: a two-hour day, cheap then dear', async () => {
  const { dispatchDay } = await study;
  // 1 kWh of sun at 10 per MWh, then dark at 100. Efficiency 0.81 = 0.9 each way: all 1 kWh is
  // drawn to store 0.9, and 0.81 is sold at 100 (0.081), better than selling it at once (0.01).
  const r = dispatchDay([1, 0], [10, 100], { power: 1, energy: 1, roundTrip: 0.81 });
  close(r.revenue, 0.81 * 100 / 1000);
  close(r.charged, 0.9);
  close(r.discharged, 0.81);
  // Below zero the array is off, but the battery can still take its energy for free.
  const neg = dispatchDay([1, 0], [-10, 50], { power: 1, energy: 1, roundTrip: 0.81 });
  close(neg.revenue, 0.81 * 50 / 1000);
  // With no spread to earn, the battery stays empty.
  const flat = dispatchDay([1, 0], [50, 50], { power: 1, energy: 1, roundTrip: 0.81 });
  close(flat.revenue, 50 / 1000);
  close(flat.charged, 0);
});

test('Warsaw: energy balance, never worse than no battery, bigger never worse, 2025 above 2020', async () => {
  const { batteryStudy, ROUND_TRIP, yearWithBattery } = await study;
  const s2020 = batteryStudy(2020), s2025 = batteryStudy(2025);
  for (const s of [s2020, s2025]) {
    for (const b of s.batteries) {
      assert.ok(b.extra >= -1e-9, `${s.year} ${b.power}×${b.hours}: ${b.extra}`);
      const bigger = s.batteries.find(x => x.hours === b.hours && x.power === 0.5);
      assert.ok(bigger.revenue >= b.revenue - 1e-9);
    }
  }
  s2025.batteries.forEach((b, i) => assert.ok(b.extra > 10 * s2020.batteries[i].extra, `${b.power}×${b.hours}`));
  // The energy delivered is the energy stored times the efficiency, never more.
  const energy = Array.from({ length: 48 }, (_, h) => Math.max(0, Math.sin((h % 24 - 6) / 12 * Math.PI)) * 0.7);
  const price = Array.from({ length: 48 }, (_, h) => (h % 24 < 16 ? 20 : 150));
  const r = yearWithBattery(energy, price, { power: 0.5, energy: 1 });
  assert.ok(r.charged > 0);
  assert.ok(r.discharged <= r.charged * Math.sqrt(ROUND_TRIP) + 1e-9);
});
