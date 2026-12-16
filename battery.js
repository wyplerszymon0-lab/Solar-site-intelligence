// ─── A battery behind the array (issues #117, #119) ─────────
// The battery charges from the array only and sells to the grid. Each day is dispatched on its
// known day-ahead prices by dynamic programming over the state of charge, starting and ending
// empty. Round-trip efficiency and life: NREL Annual Technology Baseline 2020, a 4-hour
// utility-scale lithium-ion system (https://atb-archive.nlr.gov/electricity/2020/index.php?t=st).
// Works in the browser (window.SolarBattery) and in Node (require).

(function (root) {
  const ROUND_TRIP = 0.85, LIFE_YEARS = 15;
  const STEP = 0.01; // kWh per kWp: the state-of-charge grid

  // One day: pv[h] kWh/kWp and price[h] per MWh. The battery: power kW and energy kWh per kWp,
  // the efficiency split evenly between charging and discharging. Options:
  //  - limit (kW per kWp, default none): the most sold in an hour, the grid connection; the
  //    array's energy above it is lost unless the battery takes it;
  //  - stopBelowZero (default true): the array is off in the hours below zero; with false it
  //    keeps feeding them, and pays for it.
  // Returns the best revenue (per kWp, the price's currency per kWh) and the energy stored and
  // delivered.
  function dispatchDay(pv, price, { power, energy, roundTrip = ROUND_TRIP, step = STEP, limit = Infinity, stopBelowZero = true }) {
    const leg = Math.sqrt(roundTrip), levels = Math.round(energy / step), n = pv.length;
    const NEG = -Infinity;
    // value[i]: the best revenue from hour h to the end with the battery at level i (empty at the end).
    let value = new Float64Array(levels + 1).fill(NEG); value[0] = 0;
    const choice = [];
    for (let h = n - 1; h >= 0; h--) {
      const next = value, cur = new Float64Array(levels + 1).fill(NEG), pick = new Int32Array(levels + 1);
      const p = price[h] / 1000, feeds = p >= 0 || !stopBelowZero;
      const up = Math.min(levels, Math.floor(Math.min(pv[h], power) * leg / step + 1e-9)); // levels charged this hour
      const down = Math.floor(power / step + 1e-9);                                           // levels discharged
      for (let i = 0; i <= levels; i++) {
        let best = NEG, arg = i;
        for (let j = Math.max(0, i - down); j <= Math.min(levels, i + up); j++) {
          if (next[j] === NEG) continue;
          // Charge (j − i)·step into the battery from the array, or deliver (i − j)·step·leg.
          const drawn = j > i ? (j - i) * step / leg : 0, delivered = j < i ? (i - j) * step * leg : 0;
          const sold = Math.min((feeds ? pv[h] - drawn : 0) + delivered, limit);
          const cash = sold * p;
          if (cash + next[j] > best) { best = cash + next[j]; arg = j; }
        }
        cur[i] = best; pick[i] = arg;
      }
      choice[h] = pick; value = cur;
    }
    let i = 0, charged = 0, discharged = 0;
    for (let h = 0; h < n; h++) {
      const j = choice[h][i];
      if (j > i) charged += (j - i) * step; else discharged += (i - j) * step * leg;
      i = j;
    }
    return { revenue: value[0], charged, discharged };
  }

  // A year of hourly energy and prices from 00:00 UTC, in days of 24 hours. A day starts at 01:00
  // or 02:00 Polish time, after the evening peak and before sunrise, so ending each day empty
  // costs little.
  function yearWithBattery(energy, price, battery) {
    let revenue = 0, charged = 0, discharged = 0;
    for (let d = 0; d < energy.length; d += 24) {
      const r = dispatchDay(Array.prototype.slice.call(energy, d, d + 24), price.slice(d, d + 24), battery);
      revenue += r.revenue; charged += r.charged; discharged += r.discharged;
    }
    return { revenue, charged, discharged, cycles: battery.energy > 0 ? discharged / (battery.energy * Math.sqrt(battery.roundTrip ?? ROUND_TRIP)) : 0 };
  }

  // The same year with no battery, under the same limit and rule below zero.
  function yearWithoutBattery(energy, price, { limit = Infinity, stopBelowZero = true } = {}) {
    let revenue = 0;
    for (let h = 0; h < energy.length; h++) {
      const p = price[h] / 1000;
      if (p >= 0 || !stopBelowZero) revenue += Math.min(energy[h], limit) * p;
    }
    return revenue;
  }

  // Present value of 1 a year for `years` years at `rate`.
  function annuity(rate, years = LIFE_YEARS) {
    return Array.from({ length: years }, (_, t) => 1 / (1 + rate) ** (t + 1)).reduce((a, v) => a + v, 0);
  }

  const api = { dispatchDay, yearWithBattery, yearWithoutBattery, annuity, ROUND_TRIP, LIFE_YEARS, STEP };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.SolarBattery = api;
})(typeof window !== 'undefined' ? window : globalThis);
