// ─── Export builders ────────────────────────────────────────
// Pure functions that turn survey points and computeSiteStats() output into
// export formats: the GeoJSON download and the monthly-yield table in the
// printed (PDF) report.
// Works in the browser (window.SiteExport) and in Node (require).

(function (root) {
  // Machine-readable yield source. While satellite data is still loading the
  // numbers come from the rough formula, so they are labelled 'heuristic' too.
  function yieldSourceId(yieldSource) {
    return yieldSource === 'satellite' ? 'nasa_power' : 'heuristic';
  }

  const round = (x, digits) => Math.round(x * 10 ** digits) / 10 ** digits;

  function buildGeoJSON(data, stats) {
    const features = data.map((pt, i) => ({
      type: 'Feature',
      geometry: { type: 'Point', coordinates: [pt.lon, pt.lat] },
      properties: {
        id: i + 1,
        elevation: pt.elevation,
        slope: pt.slope,
        azimuth: pt.azimuth,
        rating: stats.ratings[i],
        shading_risk: stats.shadingFlags[i],
        elevation_outlier: stats.outlierFlags[i],
      },
    }));
    if (stats.hull.length >= 3) {
      const ring = stats.hull.map(([lon, lat]) => [lon, lat]);
      ring.push(ring[0]);
      features.push({
        type: 'Feature',
        geometry: { type: 'Polygon', coordinates: [ring] },
        properties: {
          name: 'site_boundary',
          area_m2: stats.area,
          yield_annual_kwh_per_kwp: stats.yieldEst,
          yield_monthly_kwh_per_kwp: stats.seasonal.slice(),
          yield_source: yieldSourceId(stats.yieldSource),
          // Date the satellite data was fetched (YYYY-MM-DD), null for the heuristic.
          yield_data_retrieved: stats.yieldSource === 'satellite' && stats.climFetchedAt
            ? stats.climFetchedAt.slice(0, 10) : null,
          // Years the satellite data averages, e.g. "2001-2025"; null for the heuristic.
          yield_data_years: stats.yieldSource === 'satellite' && stats.climPeriod
            ? `${stats.climPeriod.first}-${stats.climPeriod.last}` : null,
          system_loss_pct: stats.systemLossPct,
          // Ground albedo in use (issue #71) and its source: a surface of pvlib's table, or 'custom'.
          ground_albedo: stats.ground ? stats.ground.albedo : null,
          ground_surface: stats.ground ? stats.ground.surface : null,
          // Shading between the fixed rows (issue #79), % of the yield (negative); null where no rows fit.
          row_shading_loss_pct: stats.rowShading ? stats.rowShading.lossPct : null,
          // Snow loss on the modules (issue #77), % of the yield (negative); null with snow off or not loaded.
          snow_loss_pct: stats.snow ? stats.snow.lossPct : null,
          snow_lower_edge_m: stats.snow ? stats.snow.lowerEdgeHeight : null,
          // Köppen–Geiger class and the soiling at the array's tilt (issue #89), % of the yield;
          // soiling is null when it stays inside the system losses (setting, polar climate) or before the data.
          koppen_class: stats.soiling ? stats.soiling.koppen : null,
          soiling_loss_pct: stats.soiling?.mode === 'climate' ? stats.soiling.pct : null,
          // Grid connection (issue #91): the AC limit, the DC/AC ratio and the % of the energy clipped;
          // null without a limit or before the hourly data. The energy fields above are after clipping.
          grid_connection_mw: stats.clipping ? stats.clipping.mw : null,
          dc_ac_ratio: stats.clipping ? Math.round(stats.clipping.ratio * 100) / 100 : null,
          clipping_loss_pct: stats.clipping ? stats.clipping.pct : null,
          // Whole-site DC capacity and energy (issue #45); null where no row layout fits.
          capacity_kwp: stats.capacity ? Math.round(stats.capacity.kWp) : null,
          ground_coverage_ratio: stats.capacity ? Math.round(stats.capacity.gcr * 1000) / 1000 : null,
          // Grade the rows follow (issue #65, positive = facing the equator; null = flat assumed) and
          // the capacity the same site would have on flat ground.
          row_grade_pct: stats.capacity && stats.capacity.gradePct != null ? round(stats.capacity.gradePct, 2) : null,
          capacity_flat_kwp: stats.capacity && stats.capacity.flatKWp != null ? Math.round(stats.capacity.flatKWp) : null,
          energy_mwh_per_year_p50: stats.capacity ? Math.round(stats.capacity.mwhP50) : null,
          energy_mwh_per_year_p90: stats.capacity && stats.capacity.mwhP90 != null ? Math.round(stats.capacity.mwhP90) : null,
          // Ideal single-axis tracker, horizontal N–S axis (issue #49); null for the heuristic.
          tracker_yield_kwh_per_kwp: stats.yieldSource === 'satellite' && stats.tracker ? stats.tracker.yield : null,
          tracker_gain_pct: stats.yieldSource === 'satellite' && stats.tracker ? stats.tracker.gainPct : null,
          // Tracker rows with backtracking (issue #53): GCR, rotation limit (null = none), capacity, energy.
          tracker_gcr: stats.yieldSource === 'satellite' && stats.tracker ? stats.tracker.gcr : null,
          tracker_rotation_limit_deg: stats.yieldSource === 'satellite' && stats.tracker ? stats.tracker.limit : null,
          tracker_capacity_kwp: stats.yieldSource === 'satellite' && stats.tracker?.capacity ? Math.round(stats.tracker.capacity.kWp) : null,
          tracker_energy_mwh_per_year: stats.yieldSource === 'satellite' && stats.tracker?.capacity ? Math.round(stats.tracker.capacity.mwh) : null,
          // The tracker layout at the same grid connection (issue #93); its energy above is after clipping.
          tracker_dc_ac_ratio: stats.tracker?.clipping ? Math.round(stats.tracker.clipping.ratio * 100) / 100 : null,
          tracker_clipping_loss_pct: stats.tracker?.clipping ? stats.tracker.clipping.pct : null,
          // The bifacial layouts at the same connection, with the rear side in the hourly model (issue #95).
          bifacial_clipping_loss_pct: stats.bifacial?.clipping ? stats.bifacial.clipping.pct : null,
          tracker_bifacial_clipping_loss_pct: stats.tracker?.bifacial?.clipping ? stats.tracker.bifacial.clipping.pct : null,
          // Tracker P50 / 1-year P90 per kWp and the site's P90 energy (issue #75); null without the yearly series.
          tracker_p50_kwh_per_kwp: stats.tracker?.variability ? stats.tracker.variability.p50 : null,
          tracker_p90_kwh_per_kwp: stats.tracker?.variability ? stats.tracker.variability.p90Year : null,
          tracker_energy_mwh_per_year_p90: stats.tracker?.capacity?.mwhP90 != null ? Math.round(stats.tracker.capacity.mwhP90) : null,
          // Bifacial tracker rows (issue #73); null when monofacial.
          tracker_bifacial_yield_kwh_per_kwp: stats.yieldSource === 'satellite' && stats.tracker?.bifacial ? stats.tracker.bifacial.yield : null,
          tracker_bifacial_gain_pct: stats.yieldSource === 'satellite' && stats.tracker?.bifacial ? stats.tracker.bifacial.gainPct : null,
          // Bifacial fixed rows (issue #67); null when monofacial.
          bifacial_yield_kwh_per_kwp: stats.bifacial ? stats.bifacial.yield : null,
          bifacial_gain_pct: stats.bifacial ? stats.bifacial.gainPct : null,
          bifaciality: stats.bifacial ? stats.bifacial.bifaciality : null,
          bifacial_p50_kwh_per_kwp: stats.bifacial?.variability ? stats.bifacial.variability.p50 : null,
          bifacial_p90_kwh_per_kwp: stats.bifacial?.variability ? stats.bifacial.variability.p90Year : null,
          bifacial_energy_mwh_per_year_p50: stats.bifacial?.mwhP50 != null ? Math.round(stats.bifacial.mwhP50) : null,
          bifacial_energy_mwh_per_year_p90: stats.bifacial?.mwhP90 != null ? Math.round(stats.bifacial.mwhP90) : null,
          // The ground as a least-squares plane through the surveyed heights (issue #63); null if undefined.
          terrain_slope_deg: stats.terrain ? round(stats.terrain.slopeDeg, 2) : null,
          terrain_aspect_deg: stats.terrain && stats.terrain.aspectDeg != null ? round(stats.terrain.aspectDeg, 1) : null,
          terrain_grade_north_pct: stats.terrain ? round(stats.terrain.gradeNorthPct, 2) : null,
          terrain_grade_east_pct: stats.terrain ? round(stats.terrain.gradeEastPct, 2) : null,
          terrain_rms_m: stats.terrain ? round(stats.terrain.rmsM, 3) : null,
        },
      });
    }
    return { type: 'FeatureCollection', features };
  }

  // Two-row table (month names, values) for the print header. Only numbers and
  // the caller's own month labels are interpolated, never survey text.
  function monthlyYieldTableHTML(values, monthNames, caption) {
    const esc = (s) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
    const head = monthNames.map((m) => `<th>${esc(m)}</th>`).join('');
    const cells = values.map((v) => `<td>${Math.round(v).toLocaleString('en-US')}</td>`).join('');
    return `<table class="print-monthly-table"><caption>${esc(caption)}</caption>` +
      `<thead><tr>${head}</tr></thead>` +
      `<tbody><tr>${cells}</tr></tbody></table>`;
  }

  const api = { yieldSourceId, buildGeoJSON, monthlyYieldTableHTML };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.SiteExport = api;
})(typeof window !== 'undefined' ? window : globalThis);
