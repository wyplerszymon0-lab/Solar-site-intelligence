// ─── Project economics per kWp ──────────────────────────────
// Cash flows of 1 kWp over its lifetime from the annual yield and the user's own
// prices (any currency), so nothing depends on the plant size. Year 0 is the
// investment; in year t = 1…L the array produces Y·(1 − d)^(t−1) kWh, worth that
// times the energy price, minus a fixed O&M cost. All money is in real terms
// (today's prices), discounted at a real rate. Left out: taxes, subsidies, loans,
// inverter replacement, decommissioning. Works in the browser (window.SolarEconomics)
// and in Node (require).

(function (root) {
  const DEFAULTS = {
    degradation: 0.005, // per year; median of field measurements (Jordan & Kurtz 2013, NREL)
    lifetime: 25,       // years; the usual module performance warranty
    om: 0,              // O&M per kWp per year, in the user's currency
  };

  // Energy in each year 1…lifetime, kWh per kWp.
  function energyByYear(yieldKwh, degradation, lifetime) {
    return Array.from({ length: lifetime }, (_, i) => yieldKwh * (1 - degradation) ** i);
  }

  // flows[0] is year 0 (the investment, negative), flows[t] the net cash of year t.
  function cashFlows({ capex, price, yieldKwh, om = DEFAULTS.om, degradation = DEFAULTS.degradation, lifetime = DEFAULTS.lifetime }) {
    return [-capex, ...energyByYear(yieldKwh, degradation, lifetime).map(e => e * price - om)];
  }

  function npv(rate, flows) {
    return flows.reduce((s, cash, t) => s + cash / (1 + rate) ** t, 0);
  }

  // Rate at which NPV = 0, by bisection. With one investment followed by positive
  // years NPV falls as the rate rises, so there is at most one root. A project that
  // never earns its investment back has a negative IRR; null when no year is
  // positive at all (O&M above revenue) or the rate would exceed 100 % a year.
  function irr(flows) {
    let lo = -0.99, hi = 1;
    if (npv(lo, flows) < 0 || npv(hi, flows) > 0) return null;
    for (let i = 0; i < 200; i++) {
      const mid = (lo + hi) / 2;
      if (npv(mid, flows) > 0) lo = mid; else hi = mid;
    }
    return (lo + hi) / 2;
  }

  // Years until the cumulative cash flow turns positive, interpolated within the
  // year (cash assumed spread evenly over it); null if it never does.
  function payback(flows) {
    let cumulative = flows[0];
    for (let t = 1; t < flows.length; t++) {
      if (cumulative + flows[t] >= 0) return t - 1 + (flows[t] > 0 ? -cumulative / flows[t] : 0);
      cumulative += flows[t];
    }
    return null;
  }

  // Levelised cost of energy: discounted lifetime costs over discounted lifetime
  // energy, per kWh. An energy price equal to the LCOE gives NPV = 0 at that rate.
  function lcoe({ capex, yieldKwh, rate, om = DEFAULTS.om, degradation = DEFAULTS.degradation, lifetime = DEFAULTS.lifetime }) {
    const energy = energyByYear(yieldKwh, degradation, lifetime);
    const costs = capex + energy.reduce((s, _, i) => s + om / (1 + rate) ** (i + 1), 0);
    const discountedEnergy = energy.reduce((s, e, i) => s + e / (1 + rate) ** (i + 1), 0);
    return costs / discountedEnergy;
  }

  // Everything the UI shows, for one annual yield.
  function evaluate(inputs) {
    const flows = cashFlows(inputs);
    return {
      firstYearRevenue: inputs.yieldKwh * inputs.price,
      payback: payback(flows),
      lcoe: lcoe(inputs),
      npv: npv(inputs.rate, flows),
      irr: irr(flows),
    };
  }

  // How much more per kWp a second layout (a tracker, issue #55) may cost before its NPV
  // falls to the first's. NPV is linear in the investment, so it is the difference of the
  // two NPVs at the same investment: altYieldKwh with om + extraOm against yieldKwh with om.
  // Positive: the alternative is worth up to that much extra; negative: it loses even at
  // no extra cost. Same price, rate, degradation and lifetime for both.
  // altPrice (issue #109): the alternative's own energy price, when its energy is worth more or
  // less per kWh than the base case's (a different value factor on the market); default: the same.
  function breakEvenExtraInvestment({ yieldKwh, altYieldKwh, extraOm = 0, altPrice = null, ...inputs }) {
    const om = inputs.om ?? DEFAULTS.om;
    return npv(inputs.rate, cashFlows({ ...inputs, price: altPrice ?? inputs.price, om: om + extraOm, yieldKwh: altYieldKwh })) -
      npv(inputs.rate, cashFlows({ ...inputs, om, yieldKwh }));
  }

  // An alternative (a tracker, issue #55; bifacial modules, issue #69) against the base case,
  // at each yield level given (P50, P90): what it may cost extra, and with extraCapex given,
  // its own LCOE, payback and NPV at capex + extraCapex and om + extraOm.
  function compareAlternative(inputs, levels, { extraCapex = null, extraOm = 0 } = {}) {
    const om = inputs.om ?? DEFAULTS.om;
    return levels.map(({ yieldKwh, altYieldKwh }) => ({
      yieldKwh: altYieldKwh,
      breakEven: breakEvenExtraInvestment({ ...inputs, yieldKwh, altYieldKwh, extraOm }),
      priced: extraCapex != null,
      firstYearRevenue: altYieldKwh * inputs.price,
      ...(extraCapex != null
        ? evaluate({ ...inputs, capex: inputs.capex + extraCapex, om: om + extraOm, yieldKwh: altYieldKwh })
        : {}),
    }));
  }

  // Row density (issue #81): the same fixed rows at several ground coverage ratios. Each point
  // is { gcr, yieldKwh, kWp, haPerKwp }: the yield per kWp at that spacing, the parcel's kWp,
  // and the land each kWp takes. Two answers, because they ask different questions:
  //  - lcoe, with the land's lease (landPerHa a year) as O&M on the kWp each hectare carries:
  //    the cost of energy, where sparse rows waste land and dense rows waste modules;
  //  - siteNpv on the given parcel (areaHa), whose lease does not depend on the spacing: rows
  //    are worth adding while the last kWp still earns its cost.
  // sitePerHa (issue #97): one-time costs per hectare (fence, roads, site preparation, the cable
  // across the rows), as capex on each kWp's land in the LCOE and on the whole parcel in the
  // site NPV. It is the same as a lease of sitePerHa / annuity a year.
  // Returns the points with lcoe, npvPerKwp (no land), siteNpv and mwh, and the two optima.
  function densityEconomics(points, inputs, { landPerHa = 0, sitePerHa = 0, areaHa = 0 } = {}) {
    const om = inputs.om ?? DEFAULTS.om, lifetime = inputs.lifetime ?? DEFAULTS.lifetime;
    const annuity = Array.from({ length: lifetime }, (_, i) => 1 / (1 + inputs.rate) ** (i + 1)).reduce((s, v) => s + v, 0);
    const rows = points.map(p => {
      const landPerKwp = landPerHa * p.haPerKwp;
      const npvPerKwp = npv(inputs.rate, cashFlows({ ...inputs, om, yieldKwh: p.yieldKwh }));
      return {
        ...p, landPerKwp, mwh: p.yieldKwh * p.kWp / 1000, npvPerKwp,
        lcoe: lcoe({ ...inputs, capex: inputs.capex + sitePerHa * p.haPerKwp, om: om + landPerKwp, yieldKwh: p.yieldKwh }),
        siteNpv: p.kWp * npvPerKwp - landPerHa * areaHa * annuity - sitePerHa * areaHa,
      };
    });
    const best = (key, better) => rows.reduce((a, b) => (better(b[key], a[key]) ? b : a));
    return { rows, lowestLcoe: best('lcoe', (b, a) => b < a), highestNpv: best('siteNpv', (b, a) => b > a) };
  }

  // Grid connection size (issue #103): the NPV of an array of kWp, yieldKwh per kWp a year before
  // clipping, behind connections of several sizes. Each step is { ratio, share }: the DC/AC ratio
  // and the share of the energy clipped there. The connection costs costPerMw per MW AC, once.
  // A bigger connection clips less and costs more; returns the steps with mw and siteNpv, and the best.
  // priceFactor (issue #113), optional per step: the energy left after clipping earns the price
  // times it (its value factor on the market); default 1.
  function connectionSizing({ kWp, yieldKwh, steps, costPerMw }, inputs) {
    const om = inputs.om ?? DEFAULTS.om;
    const rows = steps.map(({ ratio, share, priceFactor = 1 }) => {
      const mw = kWp / 1000 / ratio;
      const npvPerKwp = npv(inputs.rate, cashFlows({ ...inputs, price: inputs.price * priceFactor, om, yieldKwh: yieldKwh * (1 - share) }));
      return { ratio, share, priceFactor, mw, siteNpv: kWp * npvPerKwp - costPerMw * mw };
    });
    return { rows, best: rows.reduce((a, b) => (b.siteNpv > a.siteNpv ? b : a)) };
  }

  // Market value (issue #107): each hour's energy (kWh per kWp, hourlyYield with keepHours)
  // earns that hour's price (per MWh, the same hours). The value factor is the price earned
  // over the year's mean price: below 1 when the array produces most in cheap hours.
  // stopped: the same with the array switched off in the hours below zero. stopFactor is its
  // revenue over the whole year's energy at the mean price, so price × stopFactor on the
  // unchanged yield gives the stopped revenue.
  function marketValue(energy, price) {
    if (energy.length !== price.length) throw new Error(`${energy.length} hours of energy for ${price.length} prices`);
    let kwh = 0, revenue = 0, negKwh = 0, negRevenue = 0, sum = 0, negativeHours = 0;
    energy.forEach((e, i) => {
      const p = price[i];
      sum += p;
      kwh += e; revenue += e * p / 1000;
      if (p < 0) { negativeHours++; negKwh += e; negRevenue += e * p / 1000; }
    });
    const mean = sum / price.length;
    const stoppedRevenue = revenue - negRevenue;
    return {
      mean, kwh, revenue, negativeHours, negativeShare: kwh > 0 ? negKwh / kwh : 0,
      captured: kwh > 0 ? revenue / kwh * 1000 : null,
      valueFactor: kwh > 0 ? revenue / kwh * 1000 / mean : null,
      stopped: { kwh: kwh - negKwh, revenue: stoppedRevenue, stopFactor: kwh > 0 ? stoppedRevenue / kwh * 1000 / mean : null },
    };
  }

  // A number typed by the user ("1 200", "0,85") or null when empty or unusable.
  function parseAmount(input) {
    const s = String(input ?? '').replace(/\s/g, '').replace(',', '.');
    if (s === '') return null;
    const n = Number(s);
    return Number.isFinite(n) ? n : null;
  }

  const api = { cashFlows, npv, irr, payback, lcoe, evaluate, breakEvenExtraInvestment, compareAlternative, densityEconomics, connectionSizing, marketValue, parseAmount, energyByYear, DEFAULTS };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.SolarEconomics = api;
})(typeof window !== 'undefined' ? window : globalThis);
