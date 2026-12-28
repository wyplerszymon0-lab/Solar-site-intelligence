// ─── Constants ──────────────────────────────────────────────

const DEMO_DATA = [
  { lat: 38.7223, lon: -9.1393, elevation: 145, slope: 12, azimuth: 175 },
  { lat: 38.7225, lon: -9.1390, elevation: 147, slope: 11, azimuth: 178 },
  { lat: 38.7227, lon: -9.1387, elevation: 149, slope: 13, azimuth: 172 },
  { lat: 38.7220, lon: -9.1396, elevation: 143, slope: 10, azimuth: 180 },
  { lat: 38.7229, lon: -9.1384, elevation: 151, slope: 15, azimuth: 168 },
  { lat: 38.7218, lon: -9.1399, elevation: 141, slope: 9,  azimuth: 182 },
  { lat: 38.7231, lon: -9.1381, elevation: 153, slope: 16, azimuth: 165 },
  { lat: 38.7216, lon: -9.1402, elevation: 139, slope: 8,  azimuth: 185 },
  { lat: 38.7233, lon: -9.1378, elevation: 155, slope: 18, azimuth: 162 },
  { lat: 38.7214, lon: -9.1405, elevation: 137, slope: 7,  azimuth: 188 },
];

const CLUSTER_THRESHOLD   = 150;    // switch to marker clustering above this many points
const TABLE_ROW_CAP       = 500;    // render at most this many rows in the points table
const PANEL_ROW_HEIGHT_M  = 1.7;    // assumed slant height of a panel row, for row-spacing estimate

const API_KEY_STORAGE     = 'solarSite.apiKey';
// Without an API key, reports go through the demo proxy (server/ in this repo, on Cloud Run):
// Claude Haiku 5.5, a few reports per visitor and a fixed number per day.
const DEMO_API_URL        = 'https://solar-ai-503894811516.europe-central2.run.app';
const LANG_STORAGE        = 'solarSite.lang';
const HISTORY_STORAGE     = 'solarSite.history';
const LAST_SESSION_STORAGE = SiteSession.LAST_SESSION_KEY;  // session.js decides what Clear forgets
const SYSTEM_LOSS_STORAGE = 'solarSite.systemLossPct';
const MODULE_EFF_STORAGE  = 'solarSite.moduleEfficiencyPct';
const USABLE_SHARE_STORAGE = 'solarSite.usableSharePct';
const TRACKER_GCR_STORAGE = 'solarSite.trackerGcr';
const TRACKER_LIMIT_STORAGE = 'solarSite.trackerLimitDeg';
const BIFACIALITY_STORAGE = 'solarSite.bifaciality';
const ALBEDO_STORAGE = 'solarSite.groundAlbedo';
const SNOW_EDGE_STORAGE = 'solarSite.snowEdgeM';
const SOILING_STORAGE = 'solarSite.soilingMode'; // 'climate' (issue #89) or 'fixed'
const GRID_STORAGE = 'solarSite.gridMw';          // grid connection, MW AC (issue #91)
const ROW_BLOCKS_STORAGE = 'solarSite.rowBlocks';
const CRS_STORAGE         = 'solarSite.crs';
const ECONOMICS_STORAGE   = 'solarSite.economics';
const HISTORY_LIMIT      = 15;

const SECTION_HEADERS = {
  en: ['Site Assessment', 'Optimal Panel Configuration', 'Estimated Energy Yield', 'Risk Factors', 'Recommendations'],
  pl: ['Ocena Lokalizacji', 'Optymalna Konfiguracja Paneli', 'Szacowana Wydajność Energetyczna', 'Czynniki Ryzyka', 'Rekomendacje'],
};

// ─── i18n ───────────────────────────────────────────────────

const I18N = {
  en: {
    'header.ready': 'SYSTEM READY',
    'header.pointsLoaded': '{n} POINTS LOADED',
    'cfg.label': 'Configuration',
    'cfg.apiKey': 'ANTHROPIC API KEY',
    'cfg.remember': 'Remember on this device (stored only in this browser)',
    'cfg.keyNote': 'Optional. Without a key, reports use the free demo: Claude Haiku 5.5 through this project’s server, limited per day. With a key, requests go straight from your browser to api.anthropic.com and never touch a backend; only use a key on devices you trust.',
    'cfg.model': 'AI MODEL (WITH YOUR KEY)',
    'cfg.systemLoss': 'SYSTEM LOSSES (%)',
    'cfg.systemLossNote': 'Wiring, inverter, soiling and mismatch. Typical installations: 8–20%. 14% is the PVGIS default.',
    'cfg.moduleEff': 'MODULE EFFICIENCY (%)',
    'cfg.usableShare': 'USABLE SHARE OF THE SITE (%)',
    'cfg.capacityNote': 'For the site\'s capacity. Current crystalline modules: about 20–23%. Lower the usable share for roads, setbacks and inverter stations; 100% counts the whole surveyed area.',
    'stat.capacity': 'Site capacity (DC) · energy per year (P50 / P90)',
    'stat.capacityTitle': '{area} ha × {share}% usable × ground coverage {gcr} (rows spaced for no shading at winter-solstice noon, {tilt}° tilt) × {eff}% module efficiency = {kwp} kWp, {haPerMWp} ha per MWp. Energy: {p50} / {p90} kWh per kWp a year (P50 / 1-year P90). DC at standard test conditions; the hull of the survey points stands in for the parcel.',
    'stat.capacityPolar': 'No row layout: the winter sun stays too low here.',
    'stat.capacitySlope': 'No row layout: the ground falls away from the winter sun too steeply.',
    'stat.capacityFlat': 'Flat ground assumed (no terrain plane).',
    'stat.capacityGrade': 'Rows follow the surveyed ground, a north–south grade of {grade}% (positive: facing the equator). On flat ground: coverage {flatGcr}, {flatKwp} kWp.',
    'econ.site': 'Whole site, {mwp} MWp',
    'econ.investment': 'Investment',
    'model.opus': 'Opus 5.5 — highest quality, slower',
    'model.sonnet': 'Sonnet 5.5 — balanced (recommended)',
    'model.haiku': 'Haiku 5.5 — fastest, cheapest',
    'data.label': 'Data Input',
    'upload.title': 'Upload CSV File',
    'upload.subtitle': 'Drop geodetic measurement data',
    'csv.expected': 'Expected columns:',
    'csv.min': 'lat, lon, elevation (minimum)',
    'csv.plane': 'or easting, northing instead of lat, lon',
    'crs.label': 'COORDINATES IN THE FILE',
    'crs.latlon': 'Latitude / longitude (WGS84)',
    'crs.utm': 'UTM, any zone (WGS84)',
    'crs.pl1992': 'Poland PL-1992 (EPSG:2180)',
    'crs.pl2000z5': 'Poland PL-2000 zone 5 (EPSG:2176)',
    'crs.pl2000z6': 'Poland PL-2000 zone 6 (EPSG:2177)',
    'crs.pl2000z7': 'Poland PL-2000 zone 7 (EPSG:2178)',
    'crs.pl2000z8': 'Poland PL-2000 zone 8 (EPSG:2179)',
    'crs.pttm06': 'Portugal PT-TM06 (EPSG:3763)',
    'crs.zoneAria': 'UTM zone (1–60)',
    'crs.hemisphereAria': 'Hemisphere',
    'crs.north': 'North',
    'crs.south': 'South',
    'crs.note': 'Plane coordinates: columns easting, northing (or x, y). In the Polish grids x is northing.',
    'demo.btn': '⬡ Load Demo Data (Portugal)',
    'data.clear': '✕ Clear data',
    'demo.siteLabel': 'Portugal PV Site (Demo)',
    'history.label': 'Saved Analyses (this browser)',
    'history.save': '💾 Save Current Analysis',
    'history.empty': 'No saved analyses yet',
    'history.promptName': 'Name this analysis:',
    'stats.label': 'Site Statistics',
    'stat.points': 'Measure Points',
    'stat.avgSlope': 'Avg Slope °',
    'stat.avgAz': 'Avg Azimuth °',
    'stat.avgElev': 'Avg Elevation m',
    'stat.terrain': 'Terrain, best-fit plane through the surveyed heights: slope · falls towards · grade N–S / E–W',
    'stat.terrainTitle': 'Least-squares plane through the {n} points with an elevation, in local metres. The ground falls {slope}° towards {aspect}° (compass, 0° = north). Going north it rises {north}% (per 100 m), going east {east}%; a negative grade falls. The heights depart from the plane by {rms} m (RMS): a large value means uneven ground or an elevation outlier, and the plane is then only a rough summary. The north–south grade sets the fixed rows\' spacing, their capacity and the shading between them; the yield\'s orientation does not use the plane.',
    'stat.terrainNone': 'Needs at least three points with an elevation, spread out in both directions: points along one line (a transect) give the slope along it only.',
    'stat.area': 'Site Area est. m²',
    'stat.rows': 'Est. Panel Rows',
    'stat.benchmark': 'Yield vs optimal orientation at this site',
    'stat.p90': 'P50 / P90, kWh/kWp per year',
    'stat.p90Years': 'P50 / P90, kWh/kWp per year ({first}–{last})',
    'stat.p90Title': 'Same model run on each year {first}–{last}. P50 is the average year. P90 is exceeded in 9 years out of 10, counting the weather (σ {cov}%) and the {est}% uncertainty of the estimate itself, measured against PVGIS. Weather alone: {weather} (empirical: {emp}). Average of 10 years: {longTerm}.',
    'stat.p90Losses': ' Also counted: the uncertainty of the losses the system-loss setting stands for (σ, % of the yield): soiling {soil}% (IEA PVPS T13), availability {avail}% (NREL fleet data, US plants), degradation rate ±{rate}%/yr, {deg}% over ten years. Total σ: {year}% for 1 year, {long}% for 10. Without these: {noLossYear} and {noLossLong}. Curtailment is not included.',
    'stat.tracker': 'Single-axis tracker (N–S axis, backtracking): kWh/kWp per year · gain over the best fixed array · capacity · MWh per year',
    'stat.trackerTitle': 'Tracker rows on a horizontal north–south axis at ground coverage {gcr}, {limit}, on flat ground. At low sun the rows turn back towards flat so they do not shade each other (backtracking): {loss}% against an ideal tracker without neighbours ({ideal} kWh/kWp). Compared with a fixed array at the optimal {tilt}° tilt: {fixed} kWh/kWp. Capacity: {area} ha × {share}% usable × {gcr} × {eff}% module efficiency = {kwp} kWp, {haPerMWp} ha per MWp. Against PVGIS (ideal tracker, seven sites) the model is {unc}% off (RMS) and overrates the gain by about 3 points, and too much beam at low sun also overstates the backtracking loss: read the yield as uncertain in both directions by several percent. The P50 / P90 and the economics of the tracker are below the card and in the economics table.',
    'stat.trackerNoLimit': 'no rotation limit',
    'stat.trackerLimit': 'rotation limit ±{limit}°',
    'cfg.bifaciality': 'BIFACIALITY (BLANK = MONOFACIAL)',
    'cfg.bifacialNote': 'For the bifacial card: the rear\'s efficiency relative to the front, from the module\'s datasheet. The rows are the fixed rows of the capacity card, at its ground coverage ratio.',
    'cfg.ground': 'GROUND UNDER THE ROWS (ALBEDO)',
    'cfg.groundGrass': 'Grass (0.20)',
    'cfg.groundFreshGrass': 'Fresh grass (0.26)',
    'cfg.groundSoil': 'Bare soil (0.17)',
    'cfg.groundSand': 'Sand (0.40)',
    'cfg.groundConcrete': 'Concrete (0.30)',
    'cfg.groundUrban': 'Urban (0.18)',
    'cfg.groundCustom': 'Own value',
    'cfg.groundAlbedoAria': 'Albedo',
    'cfg.groundNote': 'The share of sunlight the ground reflects: a little on the front, the largest source of light on a bifacial module\'s rear. Typical values from pvlib\'s table (PVsyst, Loutzenhiser et al. 2007), not a measurement of the site; a measured value goes under "Own value". Under snow the ground is lighter: see below.',
    'stat.bifacialAlbedo': ' Albedo +0.1 would add {rear} kWh/m² to the rear and {gain} points to the gain.',
    'stat.bifacial': 'Bifacial modules, fixed rows: kWh/kWp per year · gain from the rear side',
    'stat.bifacialOff': 'Monofacial modules. Enter the bifaciality in Configuration to see what the rear side adds.',
    'stat.bifacialTitle': 'The rear of the fixed rows receives {rear} kWh/m² a year, {ratio}% of the front: sky light between the rows, light reflected by the ground (albedo {albedo}, partly shaded by the rows) and low sun from behind. Yield = front + {bf} bifaciality × (1 − {loss}% for the racking) × rear. Rows at ground coverage {gcr}, {tilt}° tilt, on flat ground. 2-D view-factor model of long rows (infinite sheds), within 0.1% of pvlib\'s rear irradiance; like pvlib\'s, it averages the ground\'s brightness between the rows, so the rows\' height does not enter. The capacity card and the economics table show the bifacial case next to the monofacial one.',
    'cfg.trackerGcr': 'TRACKER GROUND COVERAGE RATIO',
    'cfg.trackerLimit': 'TRACKER ROTATION LIMIT (°, BLANK = NONE)',
    'cfg.snowEdge': 'SNOW: ROWS\' LOWER EDGE ABOVE GROUND (M, BLANK = NO SNOW)',
    'cfg.rowBlocks': 'ROW SHADING: BYPASS-DIODE BLOCKS UP THE ROW (BLANK = LINEAR)',
    'cfg.rowBlocksNote': 'The fixed rows of the capacity card shade each other on winter mornings and evenings, and the row in front hides part of the sky all day (infinite rows, as pvlib). A shaded cell takes its whole bypass-diode block down (Martínez-Moreno et al. 2010): 2 for a half-cut module in portrait, 1 for a full-cell one, 3 in landscape; two modules up the row double it. Blank counts only the shaded light.',
    'cfg.snowNote': 'Snow on the modules, Townsend\'s monthly model (as pvlib), on NASA POWER\'s daily snowfall and humidity: the lower the edge, the sooner snow piled on the ground holds the snow on the modules. The 1 m default is an assumption, not a standard; the 10:1 snow-to-water ratio is another. The snow-covered ground also reflects more (albedo 0.65).',
    'cfg.trackerNote': 'For the single-axis tracker card: module width over row pitch, typically 0.25–0.40 for tracking plants (Bolinger & Bolinger 2022). Denser rows backtrack more. The limit is the tracker\'s mechanical stop from its datasheet.',
    'econ.label': 'Economics (your prices)',
    'econ.currency': 'CURRENCY',
    'econ.capex': 'INVESTMENT / kWp',
    'econ.price': 'ENERGY VALUE / kWh',
    'econ.om': 'O&M / kWp / YEAR',
    'econ.rate': 'DISCOUNT RATE % (REAL)',
    'econ.degradation': 'DEGRADATION % / YEAR',
    'econ.lifetime': 'LIFETIME, YEARS',
    'econ.note': "Per kWp, in today's money. Enter investment, energy value and discount rate; prices are not guessed. Taxes, subsidies and loans are left out.",
    'econ.missing': 'Economics: enter investment, energy value and discount rate under Economics to see payback and LCOE.',
    'econ.perKwp': 'PER kWp',
    'econ.yield': 'Yield, first year',
    'econ.revenue': 'Revenue, first year',
    'econ.lcoe': 'LCOE',
    'econ.payback': 'Payback',
    'econ.npv': 'NPV at {rate}%',
    'econ.irr': 'IRR (real)',
    'econ.never': 'not within lifetime',
    'econ.trackerCapex': 'TRACKER: EXTRA INVESTMENT / kWp',
    'econ.trackerOm': 'TRACKER: EXTRA O&M / kWp / YEAR',
    'econ.trackerCol': 'Tracker {p}',
    'econ.breakEven': 'Tracker pays off against the fixed array (same NPV)',
    'econ.trackerBifacialCol': 'Tracker, bifacial {p}',
    'econ.breakEvenBifacial': 'Bifacial tracker pays off against bifacial fixed rows (same NPV)',
    'econ.trackerBifacialNote': 'With a bifaciality set, the tracker is bifacial too and is compared with the bifacial fixed rows: the modules\' extra cost is common to both and cancels out of the break-even; its priced column needs both extra investments.',
    'stat.trackerBifacial': ' With bifacial modules (bifaciality {bf}): {yield} kWh/kWp, +{gain}% over monofacial tracker rows. The rear gets {rear} kWh/m² a year, {ratio}% of the front, from the fixed rows\' view-factor model at each moment\'s rotation, within 0.1% of pvlib.',
    'stat.trackerBifacialVsFixed': ' Against the bifacial fixed rows of the Bifacial card: {pct}%.',
    'stat.trackerP90': ' P50 / P90 ({first}–{last}): {p50} / {p90} kWh/kWp, the year-to-year spread (σ {cov}%) with the tracker\'s {est}% estimate uncertainty and the same loss uncertainties as the fixed array.',
    'stat.trackerBifacialP90': ' Bifacial P50 / P90: {p50} / {p90} kWh/kWp.',
    'econ.breakEvenUpTo': 'if it costs at most {v} per kWp more',
    'econ.breakEvenNever': 'never: even at no extra cost it is {v} per kWp worse',
    'econ.trackerNote': 'Tracker: its yield with backtracking from the tracker card. Its P90 uses the estimate uncertainty of the tracker (5.6% against PVGIS, measured on the ideal tracker), larger than that of the fixed array; set against the fixed P90 as if the two errors were independent, which is cautious for the tracker, since both come from the same data. Enter its extra investment to see its LCOE, payback and NPV; the break-even needs none. Whole site: each layout at its own MWp on the same land.',
    'econ.years': '{n} yr',
    'econ.bifacialCapex': 'BIFACIAL: EXTRA INVESTMENT / kWp',
    'econ.land': 'LAND LEASE / ha / YEAR',
    'econ.siteWorks': 'SITE WORKS / ha (ONE-TIME)',
    'econ.gridCost': 'GRID CONNECTION / MW AC (ONE-TIME)',
    'econ.connHead': 'Grid connection size: the capacity card\'s fixed array',
    'econ.connSummary': 'At {cost} per MW AC the array earns the most behind {mw} MW AC: DC/AC {ratio}, {pct}% of the energy clipped, NPV {npv}. That is {gain} more than a connection as large as the array (DC/AC 1.00: {npv1}).',
    'econ.connLimit': ' The grid connection set in Configuration, {mw} MW AC (DC/AC {ratio}): NPV {npv}.',
    'econ.connCols': 'DC/AC|MW AC|Clipped|NPV, array and connection',
    'econ.connLayoutCols': 'Layout|MWp|Best MW AC|DC/AC|Clipped|NPV, array and connection',
    'econ.connLayoutMarketCol': 'DC/AC at market value',
    'econ.connMarket': ' At market value (Polish day-ahead prices {year}, your price as the year\'s mean) the best connection is {mw} MW AC: DC/AC {ratio} against {flat} at a flat price, {pct} of the energy clipped, the kept energy at a value factor of {vf}. The clipped hours are the midday peaks, the cheapest of the day, so clipping them costs less.',
    'econ.connLayout_fixed': 'Fixed array',
    'econ.connLayout_tracker': 'Tracker',
    'econ.connLayout_bifacial': 'Bifacial fixed rows',
    'econ.connLayout_trackerBifacial': 'Bifacial tracker',
    'econ.connLayoutNote': 'Each layout at its own kWp and P50, clipped on its own hourly profile, at the investment and O&M of its own column. The best DC/AC does not depend on the investment per kWp, which only shifts the NPV, so it is shown even without the extra investment; the NPV needs it.',
    'econ.connNote': 'The array\'s P50, clipped at each DC/AC on one year of NASA POWER hourly data ({year}), from 0.80 to 2.50. Hourly means smooth out short peaks, so real clipping is higher and the best DC/AC a little lower. The NPV counts the array and the connection only: land and site works do not depend on the connection\'s size. The inverters stay in the investment per kWp.',
    'econ.connWaiting': 'Connection size: waiting for satellite irradiance, the capacity card and one year of hourly data.',
    'econ.connError': 'Connection size: hourly data unavailable.',
    'econ.market': 'ENERGY PRICE',
    'econ.marketFlatOpt': 'Flat: the price above',
    'econ.marketPlOpt': 'Polish day-ahead market {year}',
    'econ.marketHead': 'Market value: Polish day-ahead prices {year}',
    'econ.market_outside': 'Market value: the prices are Poland\'s and this site lies outside Poland, so they are not used.',
    'econ.market_waiting': 'Market value: waiting for satellite irradiance, the capacity card, the prices and the hourly weather of {year}.',
    'econ.market_error': 'Market value: the prices or the hourly weather of {year} are unavailable.',
    'econ.marketSummary': 'On the Polish day-ahead market this array would have earned {captured} EUR/MWh against a mean price of {mean}: a value factor of {vf}. The price was below zero in {hours} hours, when the array produced {neg} of its energy. Switched off in those hours it gives up {lost} of its energy and earns {gain} more.',
    'econ.marketFlat': 'Flat price',
    'econ.marketValue': 'Market value',
    'econ.marketStopped': 'Off below zero',
    'econ.batteryPower': 'BATTERY: kW PER kWp (MARKET)',
    'econ.batteryHours': 'BATTERY: HOURS AT FULL POWER',
    'econ.batteryCost': 'BATTERY: COST / kWh OF CAPACITY',
    'econ.batteryHead': 'Battery: {power} kW and {hours} h per kWp ({energy} kWh per kWp)',
    'econ.batteryExtra': 'Extra revenue a year, per kWp',
    'econ.batterySite': 'site',
    'econ.batteryCycles': 'Full cycles a year',
    'econ.batteryVf': 'Value factor, without → with the battery',
    'econ.batteryBreakEven': 'Break-even battery cost per kWh of capacity',
    'econ.batteryNpv': 'Battery NPV per kWp at your cost',
    'econ.batteryNote': 'The battery charges from the array only and sells to the grid. Each day is planned on its known day-ahead prices of {year} (dynamic programming over the state of charge, empty at 00:00 UTC). Round-trip efficiency 85% and a 15-year life (NREL Annual Technology Baseline 2020). The break-even is the extra revenue\'s present value over 15 years at your rate, per kWh of capacity. Left out: the battery\'s O&M, its fade and grid fees, and the array\'s output known in advance. One year is not a forecast: in Warsaw a battery of 0.5 kW and 2 h per kWp breaks even at 105 to 319 EUR per kWh over the years 2022–2025 (6%), so compare the years.',
    'econ.batteryClipped': 'Each hour sells at most the grid limit; energy above it can go into the battery instead of being clipped.',
    'econ.marketStop': 'BELOW ZERO (MARKET)',
    'econ.marketStopFeed': 'Keep feeding',
    'econ.marketStopOff': 'Switch the array off',
    'econ.marketStopOn': ' The array is switched off in the hours below zero (Economics setting), so those hours neither earn nor cost anything.',
    'econ.marketFactor': 'Price factor',
    'econ.marketNote': 'Your energy price is read as the year\'s mean market price, so the array earns it times the factor. P50 yield. Prices: Energy-Charts API (Fraunhofer ISE), Bundesnetzagentur | SMARD.de, CC BY 4.0; 15-minute prices averaged to the hour. Weather: NASA POWER hourly {year}, the capacity card\'s fixed array at its tilt and azimuth. One year of prices, one site against a national price, hourly means: past prices do not predict future ones.',
    'econ.marketClipped': 'The energy above the grid limit set in Configuration is clipped hour by hour first.',
    'econ.marketCompareCols': 'Comparison (P50)|Value factors|Break-even, flat price|Break-even, market value',
    'econ.marketCompare_tracker': 'Tracker against the fixed array',
    'econ.marketCompare_trackerBifacial': 'Bifacial tracker against bifacial fixed rows',
    'econ.marketCompare_bifacial': 'Bifacial against monofacial modules',
    'econ.marketCompareNote': 'The extra investment per kWp at which each alternative earns the same NPV, at the P50 yields of the comparison above. At market value each side earns your price times its own value factor (the alternative\'s first), on its own hourly profile of {year} clipped at its own DC/AC.',
    'econ.densityHead': 'Row density: the capacity card\'s fixed rows at other spacings',
    'econ.densitySummary': 'Lowest LCOE at GCR {lcoeGcr} ({lcoe}/kWh with the land lease); highest NPV on this parcel at GCR {npvGcr} ({npv}). The winter-noon rule gives GCR {rule}: {ruleLcoe}/kWh, NPV {ruleNpv}.',
    'econ.densityNoLand': ' With no land lease or site works the sparsest rows have the lowest LCOE: enter one to weigh land against modules.',
    'econ.densityNote': 'P50 yield per kWp at each spacing, with the shading between rows and the diode setting (Configuration), at the array\'s tilt; the parcel\'s area and usable share stay. LCOE counts the land lease and the site works per kWp; NPV counts the whole parcel\'s, which do not move its optimum. Racking and the cable along the rows scale with the kWp and are in the investment; the fence, roads, site preparation and the cable across the rows scale with hectares and go in the site works.',
    'econ.densityRule': 'Winter-noon rule',
    'econ.densityLowestLcoe': 'Lowest LCOE',
    'econ.densityHighestNpv': 'Highest NPV',
    'econ.densityCols': 'GCR|Tilt|kWh/kWp|MWp|MWh/yr|LCOE|NPV, site',
    'econ.densityRatio': 'DC/AC',
    'econ.densityFree': ' With the tilt free, at each spacing the tilt with the highest yield: lowest LCOE at GCR {lcoeGcr} and {lcoeTilt}° ({lcoe}/kWh); highest NPV at GCR {npvGcr} and {npvTilt}° ({npv}).',
    'econ.densityEdge': ' The highest NPV is at the densest spacing swept (GCR {gcr}), so denser rows might pay more still.',
    'econ.densityFreeLcoe': 'Lowest LCOE, tilt free',
    'econ.densityFreeNpv': 'Highest NPV, tilt free',
    'econ.densityFreeNote': 'With the tilt free, low tilts gather more dirt and shed less rain, which the fixed system loss does not count; snow, when on, is included.',
    'econ.densityFreeSoiling': 'With the tilt free, soiling follows the climate ({koppen}) and the tilt by the IEA table, so it steps up below 15° and below 5°; snow, when on, is included.',
    'charts.densityLcoe': 'LCOE with the land lease against GCR',
    'charts.densityNpv': 'NPV of the parcel against GCR',
    'charts.densityTilt': 'Best tilt against GCR',
    'charts.densityArrayTilt': 'Array\'s tilt ({tilt}°)',
    'charts.densityBestTilt': 'Best tilt for each GCR',
    'aria.density': '{title}: from GCR {from} to {to}; best at GCR {best}; winter-noon rule at {rule}.',
    'aria.densityTilt': '{title}: the best tilt falls from {first}° at GCR {from} to {last}° at GCR {to}; the array\'s tilt is {tilt}°.',
    'econ.bifacialCol': 'Bifacial {p}',
    'econ.bifacialBreakEven': 'Bifacial modules pay off against monofacial ones (same NPV)',
    'econ.bifacialNote': 'Bifacial: the same rows, capacity and O&M, with the rear side from the Bifacial card. Its P90 has the same uncertainty as the monofacial P90; the rear model\'s own, above all the assumed albedo, is not in it. Enter the extra investment for bifacial modules to see their LCOE, payback and NPV; the break-even needs none.',
    'stat.bifacialP90': ' P50 / P90 with the rear side: {p50} / {p90} kWh/kWp ({first}–{last}), the same years and estimate uncertainty as the monofacial P50 / P90.',
    'stat.capacityBifacial': ' With bifacial modules: {p50} / {p90} MWh a year.',
    'econ.resultNote': '{years} years, {deg}% degradation a year. P90 is the 10-year P90 every year: the average yield exceeded with 90% confidence, with the uncertainty of the weather, the estimate and the losses. A cautious case, not a forecast.',
    'charts.horizon': 'Horizon and Sun Path',
    'charts.horizonSkyline': 'skyline',
    'horizon.btn': '⛰ Compute horizon from terrain',
    'horizon.open': 'Open horizon assumed. Computing it uses 577 terrain heights (Copernicus DEM via Open-Meteo), about a minute of the free service.',
    'horizon.computed': 'Horizon computed; it applies once satellite irradiance is in.',
    'rows.none': 'Row shading applies to the capacity card\'s rows, once satellite irradiance is in and rows fit.',
    'rows.grade': ' The rows stand on the surveyed grade of {grade}% (positive: facing the equator); the same rows on flat ground would lose {flat}%.',
    'rows.loss': 'Row shading: {pct}% of the array\'s yield (rows at GCR {gcr}; the shaded light alone: {light}%). The array\'s yield, P50/P90, energy and bifacial front include it; the optimal tilt and the tracker comparison are for one array in an open field.',
    'snow.off': 'Snow off: the yields leave it out.',
    'snow.loading': 'Loading NASA POWER snow data…',
    'snow.error': 'Snow data unavailable: the yields leave snow out.',
    'snow.waiting': 'Snow applies once satellite irradiance is in.',
    'snow.none': 'No snowfall over 1 inch a day here ({first}–{last}): no snow loss.',
    'snow.loss': 'Snow on the modules: {pct}% of the yield at the surveyed orientation (snow climatology {first}–{last}; snowiest year {worstYear}: {worst}%). Tracker: {tracker}%. All yields above include it, and P50/P90 take each year\'s own snow.',
    'cfg.grid': 'GRID CONNECTION (MW AC, BLANK = NO LIMIT)',
    'cfg.gridNote': 'The AC power the site may feed: the grid connection or the inverters\' rating. Above it the power is clipped. The clipped share comes from one year of NASA POWER hourly data at the array\'s orientation (about 650 kB, fetched only when this is set). Hourly means smooth out short peaks, so it is a lower bound.',
    'grid.off': 'No limit: all the DC power reaches the grid.',
    'grid.loading': 'Loading the last complete year of NASA POWER hourly data…',
    'grid.error': 'Hourly data unavailable: no clipping counted.',
    'grid.waiting': 'Clipping applies once satellite irradiance and the capacity card are in.',
    'grid.loss': 'DC/AC {ratio} ({mwp} MWp on {mw} MW AC): {pct}% of the energy clipped (NASA POWER hourly {year}, a lower bound). The capacity card\'s energy, the fixed array\'s economics and every spacing of the density sweep include it.',
    'grid.bifacial': ' Bifacial fixed rows: {pct}% clipped, with the rear side in the hourly model; their energy and their comparison include it.',
    'grid.tracker': ' Tracker layout: DC/AC {ratio} ({mwp} MWp), {pct}% clipped; its energy and its comparison with the fixed array include it.',
    'grid.trackerBifacial': ' Tracker layout: DC/AC {ratio} ({mwp} MWp), {pct}% clipped, {bpct}% with bifacial modules; its energy and its comparison with the fixed rows include it.',
    'econ.densityGrid': ' Grid connection {mw} MW AC: each spacing is clipped at its own DC/AC ratio, so denser rows lose more. With the tilt free, the tilt is the one that leaves the most energy after the clipping.',
    'econ.densityNoGrid': ' No grid connection limit is set (Configuration), so every spacing feeds all its power.',
    'cfg.soiling': 'SOILING',
    'cfg.soilingClimate': 'By climate and tilt (IEA table)',
    'cfg.soilingFixed': 'Inside the system losses',
    'cfg.soilingNote': 'The site\'s Köppen–Geiger climate class comes from NASA POWER\'s monthly temperature and precipitation (Peel et al. 2007). By climate, soiling follows IEA PVPS Task 13\'s table (Fraunhofer ISE, with regular cleaning): more for low tilts and in dry climates. It takes the place of the 2% that a 14% system loss holds for soiling (as PVWatts\' defaults).',
    'soiling.waiting': 'Soiling by climate applies once NASA POWER\'s precipitation is in.',
    'soiling.loss': 'Climate {koppen} (Köppen–Geiger, NASA POWER): soiling {pct}% at the array\'s {tilt}° tilt instead of 2% (IEA table, regular cleaning). Below 15° it is {low}%, below 5° {lowest}%; a tracker {tracker}%. Every yield above includes it.',
    'soiling.polar': 'Climate {koppen} (Köppen–Geiger, NASA POWER): the IEA table has no value for polar climates, so soiling stays at the 2% inside the system losses.',
    'soiling.fixed': 'Climate {koppen} (Köppen–Geiger, NASA POWER). Soiling stays inside the system losses, the same at every tilt.',
    'horizon.loss': 'Terrain shading: {pct}% yield at the surveyed orientation (skyline up to {max}°). All yields above include it.',
    'horizon.progress': 'Fetching terrain heights… {done}/{total}',
    'horizon.limit': 'The free terrain service allows about 600 heights a minute. Try again in a minute.',
    'horizon.error': 'Terrain heights unavailable: ',
    'aria.horizon': 'Skyline around the site, up to {max} degrees, with the sun path on 21 June and 21 December',
    'aria.horizonOpen': 'Sun path on 21 June and 21 December over an open horizon',
    'export.csv': '↓ CSV',
    'export.geojson': '↓ GeoJSON',
    'export.pdf': '🖨 PDF Report',
    'export.share': '🔗 Share Link',
    'charts.label': 'Site Charts',
    'charts.rating': 'Rating Distribution',
    'charts.elevation': 'Elevation Profile',
    'charts.slope': 'Slope per Point °',
    'charts.azimuth': 'Azimuth vs Optimal',
    'charts.seasonal': 'Est. Monthly Yield',
    'charts.tilt': 'Annual Yield vs Tilt (equator-facing)',
    'charts.tiltOptimum': 'optimum',
    'charts.tiltSurveyed': 'surveyed',
    'charts.tiltNeedsSatellite': 'Needs satellite irradiance data',
    'charts.empty': 'Not enough data',
    'charts.yearly': 'Annual Yield by Year',
    'charts.yearlyNeedsData': 'Needs year-by-year satellite data',
    'charts.yearlyBelowP90': 'below the weather-only P90',
    'charts.compassAvg': 'Avg azimuth',
    'charts.compassOptimal': 'Optimal',
    'rating.good': 'Good',
    'rating.mid': 'Mid',
    'rating.bad': 'Bad',
    'table.label': 'Measurement Points',
    'table.hash': '#',
    'table.lat': 'LAT',
    'table.lon': 'LON',
    'table.elev': 'ELEV',
    'table.slope': 'SLOPE',
    'table.az': 'AZ',
    'table.rating': 'RATING',
    'table.flags': 'FLAGS',
    'table.truncated': 'Showing first {shown} of {total} rows — use CSV/GeoJSON export for the full dataset',
    'map.awaiting': 'AWAITING GEODETIC DATA',
    'map.uploadPrompt': 'UPLOAD CSV TO BEGIN ANALYSIS',
    'map.markers': 'Markers',
    'map.heatmap': 'Heatmap',
    'map.site': 'SITE:',
    'map.tilt': 'OPTIMAL TILT:',
    'map.facing': 'PANEL FACING:',
    'map.yield': 'EST. YIELD:',
    'facing.south': 'South',
    'facing.north': 'North',
    'ai.title': 'AI Site Analysis',
    'ai.copy': '⎘ Copy Report',
    'ai.analyze': 'Analyze Site →',
    'ai.analyzing': 'Analyzing...',
    'ai.loading': 'Running AI analysis',
    'ai.pointsLoaded': '{n} points loaded — click "Analyze Site →" to run AI analysis',
    'ai.placeholder1': 'Waiting for geodetic data upload',
    'ai.placeholder2': 'AI will analyze slope, azimuth, location',
    'ai.placeholder3': 'Recommendations for PV panel layout',
    'ai.placeholder4': 'Estimated annual energy yield',
    'ai.you': 'You',
    'chat.placeholder': 'Ask a follow-up question...',
    'chat.send': 'Send',
    'toast.noData': 'No data to analyze',
    'toast.analysisComplete': 'Analysis complete',
    'toast.analysisFailed': 'Analysis failed: ',
    'toast.csvLoaded': 'Loaded {n} measurement points',
    'toast.csvError': 'CSV Error: ',
    'toast.demoLoaded': 'Demo data loaded — Lisbon region, Portugal',
    'toast.cleared': 'Cleared — back to the start screen',
    'toast.csvExported': 'CSV exported',
    'toast.geojsonExported': 'GeoJSON exported',
    'toast.copySuccess': 'Report copied to clipboard',
    'toast.copyFail': 'Copy failed — select the text manually',
    'toast.historyLoaded': 'Loaded saved analysis: {name}',
    'toast.historySaved': 'Analysis saved',
    'toast.shareCopied': 'Share link copied to clipboard',
    'toast.shareCopyFallback': 'Copy this link:',
    'toast.shareLoaded': 'Loaded data from share link',
    'toast.shareLong': 'Share link is long — for big datasets, Saved Analyses works better',
    'toast.lastSessionRestored': 'Restored your last session',
    'source.satellite': 'NASA POWER satellite data {period}',
    'source.retrieved': 'retrieved {date}',
    'upload.aria': 'Upload CSV file with survey points',
    'aria.language': 'Language',
    'aria.mapView': 'Map view',
    'aria.marker': 'Point {n}: {rating}',
    'aria.historyLoad': 'Load saved analysis {name}',
    'aria.historyDelete': 'Delete saved analysis {name}',
    'aria.ratingBar': 'Point ratings: {good} good, {mid} moderate, {bad} poor',
    'aria.elevation': 'Elevation profile of {n} points, from {min} m to {max} m',
    'aria.slope': 'Slope of each of {n} points, from {min}° to {max}°',
    'aria.compass': 'Average panel azimuth {avg}, optimal {target}°',
    'aria.seasonal': 'Estimated monthly yield in kWh/kWp: {values}',
    'aria.yearly': 'Annual yield in kWh/kWp by year: {values}. P50 {p50}, P90 {p90}.',
    'aria.tilt': 'Annual yield by tilt: optimum {opt}° with {max} kWh/kWp',
    'aria.tiltSurveyed': ', surveyed tilt {st}° reaches {pct}% of it',
    'source.loading': 'Fetching satellite irradiance…',
    'source.heuristic': 'Rough estimate — satellite data unavailable',
    'print.months': 'Jan,Feb,Mar,Apr,May,Jun,Jul,Aug,Sep,Oct,Nov,Dec',
    'print.monthly': 'Monthly yield, kWh/kWp ({annual} per year) · {source}',
  },
  pl: {
    'header.ready': 'SYSTEM GOTOWY',
    'header.pointsLoaded': '{n} WCZYTANYCH PUNKTÓW',
    'cfg.label': 'Konfiguracja',
    'cfg.apiKey': 'KLUCZ API ANTHROPIC',
    'cfg.remember': 'Zapamiętaj na tym urządzeniu (zapisywane tylko w tej przeglądarce)',
    'cfg.keyNote': 'Opcjonalny. Bez klucza raporty korzystają z darmowego demo: Claude Haiku 5.5 przez serwer projektu, z dziennym limitem. Z kluczem zapytania idą prosto z Twojej przeglądarki do api.anthropic.com i nie trafiają na żaden backend; używaj klucza tylko na zaufanych urządzeniach.',
    'cfg.model': 'MODEL AI (Z WŁASNYM KLUCZEM)',
    'cfg.systemLoss': 'STRATY SYSTEMU (%)',
    'cfg.systemLossNote': 'Okablowanie, falownik, zabrudzenie i niedopasowanie modułów. Typowo 8–20%. 14% to wartość domyślna PVGIS.',
    'cfg.moduleEff': 'SPRAWNOŚĆ MODUŁÓW (%)',
    'cfg.usableShare': 'UŻYTECZNA CZĘŚĆ TERENU (%)',
    'cfg.capacityNote': 'Do mocy całego terenu. Obecne moduły krystaliczne: około 20–23%. Zmniejsz użyteczną część o drogi, odległości od granic i stacje falowników; 100% to cały teren pomiaru.',
    'stat.capacity': 'Moc terenu (DC) · energia rocznie (P50 / P90)',
    'stat.capacityTitle': '{area} ha × {share}% użytecznej części × pokrycie terenu {gcr} (rzędy bez zacienienia w południe przesilenia zimowego, nachylenie {tilt}°) × sprawność modułów {eff}% = {kwp} kWp, {haPerMWp} ha na MWp. Energia: {p50} / {p90} kWh na kWp rocznie (P50 / P90 dla 1 roku). Moc DC w warunkach STC; obrys punktów pomiaru zastępuje granice działki.',
    'stat.capacityPolar': 'Brak układu rzędów: zimowe słońce jest tu za nisko.',
    'stat.capacitySlope': 'Brak układu rzędów: teren zbyt stromo opada w stronę przeciwną do zimowego słońca.',
    'stat.capacityFlat': 'Założono płaski teren (brak płaszczyzny terenu).',
    'stat.capacityGrade': 'Rzędy na zmierzonym terenie, spadek północ–południe {grade}% (dodatni: zbocze zwrócone ku równikowi). Na płaskim terenie: pokrycie {flatGcr}, {flatKwp} kWp.',
    'econ.site': 'Cały teren, {mwp} MWp',
    'econ.investment': 'Inwestycja',
    'model.opus': 'Opus 5.5 — najwyższa jakość, wolniejszy',
    'model.sonnet': 'Sonnet 5.5 — zbalansowany (zalecany)',
    'model.haiku': 'Haiku 5.5 — najszybszy, najtańszy',
    'data.label': 'Dane wejściowe',
    'upload.title': 'Wgraj plik CSV',
    'upload.subtitle': 'Upuść dane pomiarów geodezyjnych',
    'csv.expected': 'Oczekiwane kolumny:',
    'csv.min': 'lat, lon, elevation (minimum)',
    'csv.plane': 'albo easting, northing zamiast lat, lon',
    'crs.label': 'WSPÓŁRZĘDNE W PLIKU',
    'crs.latlon': 'Szerokość / długość geograficzna (WGS84)',
    'crs.utm': 'UTM, dowolna strefa (WGS84)',
    'crs.pl1992': 'Polska PL-1992 (EPSG:2180)',
    'crs.pl2000z5': 'Polska PL-2000 strefa 5 (EPSG:2176)',
    'crs.pl2000z6': 'Polska PL-2000 strefa 6 (EPSG:2177)',
    'crs.pl2000z7': 'Polska PL-2000 strefa 7 (EPSG:2178)',
    'crs.pl2000z8': 'Polska PL-2000 strefa 8 (EPSG:2179)',
    'crs.pttm06': 'Portugalia PT-TM06 (EPSG:3763)',
    'crs.zoneAria': 'Strefa UTM (1–60)',
    'crs.hemisphereAria': 'Półkula',
    'crs.north': 'Północna',
    'crs.south': 'Południowa',
    'crs.note': 'Współrzędne płaskie: kolumny easting, northing (albo x, y). W polskich układach x to współrzędna północna.',
    'demo.btn': '⬡ Wczytaj dane demo (Portugalia)',
    'data.clear': '✕ Wyczyść dane',
    'demo.siteLabel': 'Portugalia (dane demo)',
    'history.label': 'Zapisane analizy (ta przeglądarka)',
    'history.save': '💾 Zapisz bieżącą analizę',
    'history.empty': 'Brak zapisanych analiz',
    'history.promptName': 'Nazwij tę analizę:',
    'stats.label': 'Statystyki lokalizacji',
    'stat.points': 'Punkty pomiarowe',
    'stat.avgSlope': 'Śr. nachylenie °',
    'stat.avgAz': 'Śr. azymut °',
    'stat.avgElev': 'Śr. wysokość m',
    'stat.terrain': 'Teren, płaszczyzna dopasowana do zmierzonych wysokości: spadek · kierunek spadku · spadek N–S / E–W',
    'stat.terrainTitle': 'Płaszczyzna najmniejszych kwadratów przez {n} punktów z wysokością, w lokalnych metrach. Teren opada o {slope}° w kierunku {aspect}° (kompas, 0° = północ). Na północ wznosi się o {north}% (na 100 m), na wschód o {east}%; wartość ujemna oznacza spadek. Wysokości odbiegają od płaszczyzny o {rms} m (RMS): duża wartość oznacza nierówny teren albo odstającą wysokość i wtedy płaszczyzna jest tylko przybliżeniem. Spadek północ–południe wpływa na odstępy rzędów układu stałego, ich moc i zacienienie między nimi; orientacja przyjęta do uzysku nie korzysta z płaszczyzny.',
    'stat.terrainNone': 'Potrzeba co najmniej trzech punktów z wysokością, rozłożonych w obu kierunkach: punkty na jednej linii (przekrój) dają spadek tylko wzdłuż niej.',
    'stat.area': 'Szac. powierzchnia m²',
    'stat.rows': 'Szac. liczba rzędów',
    'stat.benchmark': 'Wydajność vs optymalna orientacja w tym miejscu',
    'stat.p90': 'P50 / P90, kWh/kWp rocznie',
    'stat.p90Years': 'P50 / P90, kWh/kWp rocznie ({first}–{last})',
    'stat.p90Title': 'Ten sam model policzony dla każdego roku {first}–{last}. P50 to przeciętny rok. P90 jest przekraczany w 9 latach na 10, licząc pogodę (σ {cov}%) i {est}% niepewności samego szacunku, zmierzonej względem PVGIS. Sama pogoda: {weather} (empirycznie: {emp}). Średnia z 10 lat: {longTerm}.',
    'stat.p90Losses': ' Liczona jest też niepewność strat, które obejmuje ustawienie strat systemu (σ, % uzysku): zabrudzenie {soil}% (IEA PVPS T13), dostępność {avail}% (dane floty NREL, elektrownie w USA), tempo degradacji ±{rate}%/rok, {deg}% w ciągu dziesięciu lat. Łącznie σ: {year}% dla 1 roku, {long}% dla 10. Bez nich: {noLossYear} i {noLossLong}. Ograniczenia mocy przez sieć nie są uwzględnione.',
    'stat.tracker': 'Tracker jednoosiowy (oś N–S, backtracking): kWh/kWp rocznie · zysk względem najlepszego układu stałego · moc · MWh rocznie',
    'stat.trackerTitle': 'Rzędy trackerów na poziomej osi północ–południe przy pokryciu terenu {gcr}, {limit}, na płaskim terenie. Przy niskim słońcu rzędy wracają w stronę poziomu, żeby się nie zacieniać (backtracking): {loss}% względem idealnego trackera bez sąsiadów ({ideal} kWh/kWp). Porównanie z układem stałym o optymalnym nachyleniu {tilt}°: {fixed} kWh/kWp. Moc: {area} ha × {share}% użytecznej części × {gcr} × sprawność modułów {eff}% = {kwp} kWp, {haPerMWp} ha na MWp. Względem PVGIS (idealny tracker, siedem miejsc) model myli się o {unc}% (RMS) i zawyża zysk o około 3 punkty, a za dużo promieniowania bezpośredniego przy niskim słońcu zawyża też stratę z backtrackingu: uzysk jest niepewny o kilka procent w obie strony. P50 / P90 i ekonomia trackera są niżej w podpowiedzi i w tabeli ekonomii.',
    'stat.trackerNoLimit': 'bez limitu obrotu',
    'stat.trackerLimit': 'limit obrotu ±{limit}°',
    'cfg.bifaciality': 'BIFACJALNOŚĆ (PUSTE = MODUŁY JEDNOSTRONNE)',
    'cfg.bifacialNote': 'Do karty modułów bifacjalnych: sprawność tylnej strony względem przedniej, z karty katalogowej modułu. Rzędy to rzędy stałe z karty mocy, przy jej pokryciu terenu.',
    'cfg.ground': 'GRUNT POD RZĘDAMI (ALBEDO)',
    'cfg.groundGrass': 'Trawa (0,20)',
    'cfg.groundFreshGrass': 'Świeża trawa (0,26)',
    'cfg.groundSoil': 'Goła gleba (0,17)',
    'cfg.groundSand': 'Piasek (0,40)',
    'cfg.groundConcrete': 'Beton (0,30)',
    'cfg.groundUrban': 'Teren zabudowany (0,18)',
    'cfg.groundCustom': 'Własna wartość',
    'cfg.groundAlbedoAria': 'Albedo',
    'cfg.groundNote': 'Jaką część światła słonecznego odbija grunt: trochę na przód modułów, a dla tyłu modułu bifacjalnego to największe źródło światła. Typowe wartości z tabeli pvlib (PVsyst, Loutzenhiser i in. 2007), nie pomiar terenu; zmierzoną wartość wpisz jako „Własna wartość”. Pod śniegiem grunt jest jaśniejszy: patrz niżej.',
    'stat.bifacialAlbedo': ' Albedo większe o 0,1 dodałoby {rear} kWh/m² na tył i {gain} pkt do zysku.',
    'stat.bifacial': 'Moduły bifacjalne, rzędy stałe: kWh/kWp rocznie · zysk z tylnej strony',
    'stat.bifacialOff': 'Moduły jednostronne. Wpisz bifacjalność w konfiguracji, żeby zobaczyć, co dodaje tylna strona.',
    'stat.bifacialTitle': 'Tył rzędów stałych dostaje {rear} kWh/m² rocznie, {ratio}% tego co przód: światło nieba między rzędami, światło odbite od gruntu (albedo {albedo}, częściowo w cieniu rzędów) i niskie słońce od tyłu. Uzysk = przód + bifacjalność {bf} × (1 − {loss}% na konstrukcję) × tył. Rzędy przy pokryciu terenu {gcr}, nachyleniu {tilt}°, na płaskim gruncie. Dwuwymiarowy model współczynników widoku długich rzędów (infinite sheds), w granicach 0,1% od pvlib dla promieniowania na tył; jak w pvlib jasność gruntu jest uśredniona między rzędami, więc wysokość rzędów nie ma wpływu. Karta mocy i tabela ekonomii pokazują wariant bifacjalny obok jednostronnego.',
    'cfg.trackerGcr': 'POKRYCIE TERENU PRZEZ TRACKERY (GCR)',
    'cfg.trackerLimit': 'LIMIT OBROTU TRACKERA (°, PUSTE = BRAK)',
    'cfg.snowEdge': 'ŚNIEG: DOLNA KRAWĘDŹ RZĘDÓW NAD GRUNTEM (M, PUSTE = BEZ ŚNIEGU)',
    'cfg.rowBlocks': 'ZACIENIENIE RZĘDÓW: BLOKI DIOD BYPASS W GÓRĘ RZĘDU (PUSTE = LINIOWO)',
    'cfg.rowBlocksNote': 'Rzędy stałe z karty mocy cienią się nawzajem zimą rano i wieczorem, a rząd z przodu cały dzień zasłania część nieba (nieskończone rzędy, jak w pvlib). Zacienione ogniwo wyłącza cały blok diody bypass (Martínez-Moreno i in. 2010): 2 dla modułu half-cut w pionie, 1 dla modułu z pełnych ogniw, 3 w poziomie; dwa moduły w górę rzędu to podwajają. Puste pole liczy tylko zacienione światło.',
    'cfg.snowNote': 'Śnieg na modułach, miesięczny model Townsenda (jak w pvlib), na dziennych danych NASA POWER o opadzie śniegu i wilgotności: im niżej krawędź, tym szybciej śnieg zalegający na gruncie trzyma śnieg na modułach. Domyślny 1 m to założenie, nie norma; przelicznik śniegu na wodę 10:1 to drugie. Zaśnieżony grunt też mocniej odbija światło (albedo 0,65).',
    'cfg.trackerNote': 'Do karty trackera jednoosiowego: szerokość modułu przez rozstaw rzędów, zwykle 0,25–0,40 w farmach z trackerami (Bolinger & Bolinger 2022). Gęstsze rzędy częściej robią backtracking. Limit to mechaniczny zakres obrotu z karty katalogowej trackera.',
    'econ.label': 'Ekonomia (twoje ceny)',
    'econ.currency': 'WALUTA',
    'econ.capex': 'INWESTYCJA / kWp',
    'econ.price': 'WARTOŚĆ ENERGII / kWh',
    'econ.om': 'EKSPLOATACJA / kWp / ROK',
    'econ.rate': 'STOPA DYSKONTOWA % (REALNA)',
    'econ.degradation': 'DEGRADACJA % / ROK',
    'econ.lifetime': 'ŻYWOTNOŚĆ, LATA',
    'econ.note': 'Na kWp, w dzisiejszych pieniądzach. Wpisz inwestycję, wartość energii i stopę dyskontową; ceny nie są zgadywane. Bez podatków, dotacji i kredytu.',
    'econ.missing': 'Ekonomia: wpisz inwestycję, wartość energii i stopę dyskontową w sekcji Ekonomia, żeby zobaczyć zwrot i LCOE.',
    'econ.perKwp': 'NA kWp',
    'econ.yield': 'Uzysk, pierwszy rok',
    'econ.revenue': 'Przychód, pierwszy rok',
    'econ.lcoe': 'LCOE',
    'econ.payback': 'Okres zwrotu',
    'econ.npv': 'NPV przy {rate}%',
    'econ.irr': 'IRR (realna)',
    'econ.never': 'nie w okresie życia',
    'econ.trackerCapex': 'TRACKER: DOPŁATA DO INWESTYCJI / kWp',
    'econ.trackerOm': 'TRACKER: DOPŁATA DO EKSPLOATACJI / kWp / ROK',
    'econ.trackerCol': 'Tracker {p}',
    'econ.breakEven': 'Tracker opłaca się względem układu stałego (to samo NPV)',
    'econ.trackerBifacialCol': 'Tracker bifacjalny {p}',
    'econ.breakEvenBifacial': 'Tracker bifacjalny opłaca się względem bifacjalnych rzędów stałych (to samo NPV)',
    'econ.trackerBifacialNote': 'Przy wpisanej bifacjalności tracker też ma moduły bifacjalne i jest porównywany z bifacjalnymi rzędami stałymi: dopłata za moduły jest wspólna i znosi się w progu opłacalności; kolumna z ceną wymaga obu dopłat.',
    'stat.trackerBifacial': ' Z modułami bifacjalnymi (bifacjalność {bf}): {yield} kWh/kWp, +{gain}% względem trackera z modułami jednostronnymi. Tył dostaje {rear} kWh/m² rocznie, {ratio}% tego co przód, z modelu współczynników widoku rzędów stałych przy chwilowym kącie obrotu, w granicach 0,1% od pvlib.',
    'stat.trackerBifacialVsFixed': ' Względem bifacjalnych rzędów stałych z karty modułów bifacjalnych: {pct}%.',
    'stat.trackerP90': ' P50 / P90 ({first}–{last}): {p50} / {p90} kWh/kWp, zmienność między latami (σ {cov}%) z {est}% niepewności szacunku trackera i tą samą niepewnością strat co układ stały.',
    'stat.trackerBifacialP90': ' Bifacjalne P50 / P90: {p50} / {p90} kWh/kWp.',
    'econ.breakEvenUpTo': 'jeśli kosztuje najwyżej {v} na kWp więcej',
    'econ.breakEvenNever': 'nigdy: nawet bez dopłaty jest o {v} na kWp gorszy',
    'econ.trackerNote': 'Tracker: jego uzysk z backtrackingiem z karty trackera. Jego P90 ma własną niepewność szacunku trackera (5,6% względem PVGIS, zmierzoną dla idealnego trackera), większą niż układ stały; porównanie z P90 układu stałego traktuje oba błędy jak niezależne, co jest ostrożne dla trackera, bo oba szacunki pochodzą z tych samych danych. Wpisz dopłatę do inwestycji, żeby zobaczyć jego LCOE, zwrot i NPV; próg opłacalności jej nie wymaga. Cały teren: każdy układ przy własnej mocy MWp na tym samym terenie.',
    'econ.years': '{n} lat',
    'econ.bifacialCapex': 'BIFACJALNE: DOPŁATA DO INWESTYCJI / kWp',
    'econ.land': 'DZIERŻAWA ZIEMI / ha / ROK',
    'econ.siteWorks': 'PRACE NA TERENIE / ha (JEDNORAZOWO)',
    'econ.gridCost': 'PRZYŁĄCZE / MW AC (JEDNORAZOWO)',
    'econ.connHead': 'Moc przyłącza: układ stały z karty mocy',
    'econ.connSummary': 'Przy {cost} za MW AC układ zarabia najwięcej z przyłączem {mw} MW AC: DC/AC {ratio}, obcięte {pct}% energii, NPV {npv}. To o {gain} więcej niż z przyłączem równym mocy układu (DC/AC 1,00: {npv1}).',
    'econ.connLimit': ' Przyłącze ustawione w Konfiguracji, {mw} MW AC (DC/AC {ratio}): NPV {npv}.',
    'econ.connCols': 'DC/AC|MW AC|Obcięte|NPV, układ i przyłącze',
    'econ.connLayoutCols': 'Układ|MWp|Najlepsze MW AC|DC/AC|Obcięte|NPV, układ i przyłącze',
    'econ.connLayoutMarketCol': 'DC/AC przy wartości rynkowej',
    'econ.connMarket': ' Przy wartości rynkowej (polskie ceny dnia następnego {year}, Twoja cena jako średnia roku) najlepsze przyłącze to {mw} MW AC: DC/AC {ratio} wobec {flat} przy cenie stałej, {pct} energii obcięte, a zachowana energia ma współczynnik wartości {vf}. Obcinane są szczyty w południe, najtańsze godziny dnia, więc ich obcięcie kosztuje mniej.',
    'econ.connLayout_fixed': 'Instalacja stała',
    'econ.connLayout_tracker': 'Tracker',
    'econ.connLayout_bifacial': 'Stałe rzędy dwustronne',
    'econ.connLayout_trackerBifacial': 'Tracker dwustronny',
    'econ.connLayoutNote': 'Każdy układ przy własnej mocy kWp i P50, obcinany na własnym profilu godzinowym, z inwestycją i O&M własnej kolumny. Najlepsze DC/AC nie zależy od inwestycji na kWp, która tylko przesuwa NPV, więc jest pokazane nawet bez dodatkowej inwestycji; NPV jej wymaga.',
    'econ.connNote': 'P50 układu, obcinane przy każdym DC/AC na rocznych danych godzinowych NASA POWER ({year}), od 0,80 do 2,50. Średnie godzinowe wygładzają krótkie szczyty, więc w rzeczywistości obcinanie jest większe, a najlepsze DC/AC nieco niższe. NPV liczy tylko układ i przyłącze: ziemia i prace na terenie nie zależą od mocy przyłącza. Falowniki zostają w inwestycji na kWp.',
    'econ.connWaiting': 'Moc przyłącza: czekam na dane satelitarne, kartę mocy i roczne dane godzinowe.',
    'econ.connError': 'Moc przyłącza: dane godzinowe niedostępne.',
    'econ.market': 'CENA ENERGII',
    'econ.marketFlatOpt': 'Stała: cena powyżej',
    'econ.marketPlOpt': 'Polski rynek dnia następnego {year}',
    'econ.marketHead': 'Wartość rynkowa: polskie ceny dnia następnego {year}',
    'econ.market_outside': 'Wartość rynkowa: ceny dotyczą Polski, a ta lokalizacja leży poza nią, więc nie są użyte.',
    'econ.market_waiting': 'Wartość rynkowa: czekam na dane satelitarne, kartę mocy, ceny i godzinową pogodę z {year}.',
    'econ.market_error': 'Wartość rynkowa: ceny lub godzinowa pogoda z {year} są niedostępne.',
    'econ.marketSummary': 'Na polskim rynku dnia następnego ta instalacja zarobiłaby {captured} EUR/MWh przy średniej cenie {mean}: współczynnik wartości {vf}. Cena była ujemna przez {hours} godzin, a instalacja wyprodukowała w nich {neg} energii. Wyłączona w tych godzinach traci {lost} energii i zarabia o {gain} więcej.',
    'econ.marketFlat': 'Cena stała',
    'econ.marketValue': 'Wartość rynkowa',
    'econ.marketStopped': 'Wyłączona poniżej zera',
    'econ.batteryPower': 'BATERIA: kW NA kWp (RYNEK)',
    'econ.batteryHours': 'BATERIA: GODZINY PRZY PEŁNEJ MOCY',
    'econ.batteryCost': 'BATERIA: KOSZT / kWh POJEMNOŚCI',
    'econ.batteryHead': 'Bateria: {power} kW i {hours} h na kWp ({energy} kWh na kWp)',
    'econ.batteryExtra': 'Dodatkowy przychód rocznie, na kWp',
    'econ.batterySite': 'cała farma',
    'econ.batteryCycles': 'Pełne cykle w roku',
    'econ.batteryVf': 'Współczynnik wartości bez → z baterią',
    'econ.batteryBreakEven': 'Próg opłacalności baterii na kWh pojemności',
    'econ.batteryNpv': 'NPV baterii na kWp przy Twoim koszcie',
    'econ.batteryNote': 'Bateria ładuje się tylko z instalacji i sprzedaje do sieci. Każdy dzień jest planowany na znanych cenach dnia następnego z {year} (programowanie dynamiczne po stanie naładowania, pusta o 00:00 UTC). Sprawność w obie strony 85% i życie 15 lat (NREL Annual Technology Baseline 2020). Próg opłacalności to wartość bieżąca dodatkowego przychodu przez 15 lat przy Twojej stopie, na kWh pojemności. Pominięte: O&M baterii, jej zużycie, opłaty sieciowe oraz to, że produkcja instalacji jest znana z góry. Jeden rok to nie prognoza: w Warszawie próg baterii 0,5 kW i 2 h na kWp wynosi od 105 do 319 EUR za kWh w latach 2022–2025 (6%), więc porównaj lata.',
    'econ.batteryClipped': 'W każdej godzinie sprzedaż jest ograniczona limitem przyłącza; energia ponad nim może trafić do baterii zamiast być obcięta.',
    'econ.marketStop': 'PONIŻEJ ZERA (RYNEK)',
    'econ.marketStopFeed': 'Oddawaj energię dalej',
    'econ.marketStopOff': 'Wyłączaj instalację',
    'econ.marketStopOn': ' Instalacja jest wyłączana w godzinach z ceną poniżej zera (ustawienie w Ekonomii), więc te godziny ani nie przynoszą, ani nie kosztują.',
    'econ.marketFactor': 'Mnożnik ceny',
    'econ.marketNote': 'Twoja cena energii to średnia cena rynkowa roku, więc instalacja dostaje ją razy mnożnik. Uzysk P50. Ceny: Energy-Charts API (Fraunhofer ISE), Bundesnetzagentur | SMARD.de, CC BY 4.0; ceny 15-minutowe uśrednione do godziny. Pogoda: NASA POWER godzinowo {year}, stała instalacja z karty mocy przy jej nachyleniu i azymucie. Jeden rok cen, jedna lokalizacja wobec ceny krajowej, średnie godzinowe: dawne ceny nie przewidują przyszłych.',
    'econ.marketClipped': 'Energia powyżej limitu przyłącza z Konfiguracji jest najpierw obcinana godzina po godzinie.',
    'econ.marketCompareCols': 'Porównanie (P50)|Współczynniki wartości|Próg opłacalności, cena stała|Próg opłacalności, wartość rynkowa',
    'econ.marketCompare_tracker': 'Tracker wobec stałej instalacji',
    'econ.marketCompare_trackerBifacial': 'Tracker dwustronny wobec stałych rzędów dwustronnych',
    'econ.marketCompare_bifacial': 'Panele dwustronne wobec jednostronnych',
    'econ.marketCompareNote': 'Dodatkowa inwestycja na kWp, przy której alternatywa daje to samo NPV, przy uzyskach P50 z porównania powyżej. Przy wartości rynkowej każda strona dostaje Twoją cenę razy własny współczynnik wartości (najpierw alternatywa), na własnym profilu godzinowym z {year}, obciętym przy własnym DC/AC.',
    'econ.densityHead': 'Gęstość rzędów: rzędy stałe z karty mocy przy innym rozstawie',
    'econ.densitySummary': 'Najniższe LCOE przy GCR {lcoeGcr} ({lcoe}/kWh z dzierżawą ziemi); najwyższe NPV tej działki przy GCR {npvGcr} ({npv}). Zasada zimowego południa daje GCR {rule}: {ruleLcoe}/kWh, NPV {ruleNpv}.',
    'econ.densityNoLand': ' Bez dzierżawy ziemi i prac na terenie najniższe LCOE mają najrzadsze rzędy: wpisz jedno z nich, żeby zważyć ziemię względem modułów.',
    'econ.densityNote': 'Uzysk P50 na kWp przy każdym rozstawie, z zacienieniem między rzędami i ustawieniem diod (Konfiguracja), przy nachyleniu układu; powierzchnia działki i jej użyteczna część się nie zmieniają. LCOE liczy dzierżawę ziemi i prace na terenie na kWp; NPV liczy je dla całej działki, więc nie przesuwają jego optimum. Konstrukcja i kable wzdłuż rzędów rosną z kWp i są w inwestycji; ogrodzenie, drogi, przygotowanie terenu i kable w poprzek rzędów rosną z hektarami i należą do prac na terenie.',
    'econ.densityRule': 'Zasada zimowego południa',
    'econ.densityLowestLcoe': 'Najniższe LCOE',
    'econ.densityHighestNpv': 'Najwyższe NPV',
    'econ.densityCols': 'GCR|Nachylenie|kWh/kWp|MWp|MWh/rok|LCOE|NPV, teren',
    'econ.densityRatio': 'DC/AC',
    'econ.densityFree': ' Przy dowolnym nachyleniu, dla każdego rozstawu nachylenie z najwyższym uzyskiem: najniższe LCOE przy GCR {lcoeGcr} i {lcoeTilt}° ({lcoe}/kWh); najwyższe NPV przy GCR {npvGcr} i {npvTilt}° ({npv}).',
    'econ.densityEdge': ' Najwyższe NPV wypada przy najgęstszym sprawdzonym rozstawie (GCR {gcr}), więc jeszcze gęstsze rzędy mogą się opłacać bardziej.',
    'econ.densityFreeLcoe': 'Najniższe LCOE, dowolne nachylenie',
    'econ.densityFreeNpv': 'Najwyższe NPV, dowolne nachylenie',
    'econ.densityFreeNote': 'Przy dowolnym nachyleniu niskie kąty zbierają więcej brudu i słabiej spłukuje je deszcz, czego stałe straty systemu nie uwzględniają; śnieg, gdy jest włączony, jest uwzględniony.',
    'econ.densityFreeSoiling': 'Przy dowolnym nachyleniu zabrudzenie idzie za klimatem ({koppen}) i kątem wg tabeli IEA, więc rośnie skokowo poniżej 15° i poniżej 5°; śnieg, gdy jest włączony, jest uwzględniony.',
    'charts.densityLcoe': 'LCOE z dzierżawą ziemi względem GCR',
    'charts.densityNpv': 'NPV działki względem GCR',
    'charts.densityTilt': 'Najlepsze nachylenie względem GCR',
    'charts.densityArrayTilt': 'Nachylenie układu ({tilt}°)',
    'charts.densityBestTilt': 'Najlepsze nachylenie dla każdego GCR',
    'aria.density': '{title}: od GCR {from} do {to}; najlepiej przy GCR {best}; zasada zimowego południa przy {rule}.',
    'aria.densityTilt': '{title}: najlepsze nachylenie spada z {first}° przy GCR {from} do {last}° przy GCR {to}; nachylenie układu to {tilt}°.',
    'econ.bifacialCol': 'Bifacjalne {p}',
    'econ.bifacialBreakEven': 'Moduły bifacjalne opłacają się względem jednostronnych (to samo NPV)',
    'econ.bifacialNote': 'Bifacjalne: te same rzędy, moc i O&M, z tylną stroną z karty modułów bifacjalnych. Ich P90 ma tę samą niepewność co P90 modułów jednostronnych; nie ma w nim niepewności samego modelu tyłu, przede wszystkim przyjętego albedo. Wpisz dopłatę za moduły bifacjalne, żeby zobaczyć ich LCOE, zwrot i NPV; próg opłacalności jej nie wymaga.',
    'stat.bifacialP90': ' P50 / P90 z tylną stroną: {p50} / {p90} kWh/kWp ({first}–{last}), te same lata i niepewność szacunku co P50 / P90 modułów jednostronnych.',
    'stat.capacityBifacial': ' Z modułami bifacjalnymi: {p50} / {p90} MWh rocznie.',
    'econ.resultNote': '{years} lat, degradacja {deg}% rocznie. P90 to 10-letnie P90 co roku: średni uzysk przekraczany z 90% pewnością, z niepewnością pogody, szacunku i strat. Wariant ostrożny, nie prognoza.',
    'charts.horizon': 'Horyzont i droga słońca',
    'charts.horizonSkyline': 'linia horyzontu',
    'horizon.btn': '⛰ Policz horyzont z terenu',
    'horizon.open': 'Założony otwarty horyzont. Policzenie go zużywa 577 wysokości terenu (Copernicus DEM przez Open-Meteo), około minuty darmowego limitu.',
    'horizon.computed': 'Horyzont policzony; zadziała, gdy dojdą dane satelitarne.',
    'rows.none': 'Zacienienie między rzędami dotyczy rzędów z karty mocy, gdy są dane satelitarne i rzędy się mieszczą.',
    'rows.grade': ' Rzędy stoją na zmierzonym spadku {grade}% (dodatni: zbocze zwrócone ku równikowi); te same rzędy na płaskim terenie straciłyby {flat}%.',
    'rows.loss': 'Zacienienie między rzędami: {pct}% uzysku układu (rzędy przy GCR {gcr}; samo zacienione światło: {light}%). Uzysk układu, P50/P90, energia i przód modułów bifacjalnych je uwzględniają; optymalne nachylenie i porównanie z trackerem dotyczą jednego układu w otwartym terenie.',
    'snow.off': 'Śnieg wyłączony: uzyski go pomijają.',
    'snow.loading': 'Wczytuję dane o śniegu z NASA POWER…',
    'snow.error': 'Brak danych o śniegu: uzyski go pomijają.',
    'snow.waiting': 'Śnieg zadziała, gdy dojdą dane satelitarne.',
    'snow.none': 'Brak dni z opadem śniegu powyżej 2,5 cm ({first}–{last}): bez strat od śniegu.',
    'snow.loss': 'Śnieg na modułach: {pct}% uzysku przy zmierzonej orientacji (klimatologia śniegu {first}–{last}; najbardziej śnieżny rok {worstYear}: {worst}%). Tracker: {tracker}%. Wszystkie uzyski wyżej go uwzględniają, a P50/P90 biorą śnieg każdego roku.',
    'cfg.grid': 'PRZYŁĄCZE DO SIECI (MW AC, PUSTE = BEZ LIMITU)',
    'cfg.gridNote': 'Moc AC, jaką teren może oddać: przyłącze albo moc znamionowa falowników. Powyżej moc jest obcinana. Obcięta część pochodzi z jednego roku godzinowych danych NASA POWER przy orientacji układu (ok. 650 kB, pobierane tylko gdy to pole jest wypełnione). Średnie godzinowe wygładzają krótkie szczyty, więc to dolne oszacowanie.',
    'grid.off': 'Bez limitu: cała moc DC trafia do sieci.',
    'grid.loading': 'Wczytuję ostatni pełny rok godzinowych danych NASA POWER…',
    'grid.error': 'Dane godzinowe niedostępne: obcinanie nie jest liczone.',
    'grid.waiting': 'Obcinanie zadziała, gdy wczytają się dane satelitarne i karta mocy.',
    'grid.loss': 'DC/AC {ratio} ({mwp} MWp na {mw} MW AC): obcięte {pct}% energii (godzinowe dane NASA POWER {year}, dolne oszacowanie). Uwzględniają to energia na karcie mocy, ekonomia układu stałego i każdy rozstaw w analizie gęstości.',
    'grid.bifacial': ' Bifacjalne rzędy stałe: obcięte {pct}%, z tylną stroną w modelu godzinowym; uwzględniają to ich energia i porównanie.',
    'grid.tracker': ' Układ z trackerami: DC/AC {ratio} ({mwp} MWp), obcięte {pct}%; uwzględniają to jego energia i porównanie z układem stałym.',
    'grid.trackerBifacial': ' Układ z trackerami: DC/AC {ratio} ({mwp} MWp), obcięte {pct}%, z modułami bifacjalnymi {bpct}%; uwzględniają to jego energia i porównanie z rzędami stałymi.',
    'econ.densityGrid': ' Przyłącze {mw} MW AC: każdy rozstaw jest obcinany przy własnym stosunku DC/AC, więc gęstsze rzędy tracą więcej. Przy dowolnym nachyleniu wybierany jest kąt, który daje najwięcej energii po obcięciu.',
    'econ.densityNoGrid': ' Nie ustawiono limitu przyłącza (Konfiguracja), więc każdy rozstaw oddaje całą moc.',
    'cfg.soiling': 'ZABRUDZENIE',
    'cfg.soilingClimate': 'Wg klimatu i kąta (tabela IEA)',
    'cfg.soilingFixed': 'W stratach systemu',
    'cfg.soilingNote': 'Klasa klimatu Köppena–Geigera działki pochodzi z miesięcznej temperatury i opadów NASA POWER (Peel i in. 2007). Wg klimatu zabrudzenie idzie za tabelą IEA PVPS Task 13 (Fraunhofer ISE, przy regularnym myciu): więcej przy niskich kątach i w suchym klimacie. Zastępuje 2%, które 14% strat systemu zawiera na zabrudzenie (jak domyślne straty PVWatts).',
    'soiling.waiting': 'Zabrudzenie wg klimatu zadziała, gdy wczytają się opady z NASA POWER.',
    'soiling.loss': 'Klimat {koppen} (Köppen–Geiger, NASA POWER): zabrudzenie {pct}% przy nachyleniu układu {tilt}° zamiast 2% (tabela IEA, regularne mycie). Poniżej 15° to {low}%, poniżej 5° {lowest}%; tracker {tracker}%. Każdy uzysk powyżej je uwzględnia.',
    'soiling.polar': 'Klimat {koppen} (Köppen–Geiger, NASA POWER): tabela IEA nie ma wartości dla klimatów polarnych, więc zabrudzenie zostaje na 2% w stratach systemu.',
    'soiling.fixed': 'Klimat {koppen} (Köppen–Geiger, NASA POWER). Zabrudzenie zostaje w stratach systemu, takie samo przy każdym kącie.',
    'horizon.loss': 'Zacienienie od terenu: {pct}% uzysku przy zmierzonej orientacji (horyzont do {max}°). Wszystkie uzyski wyżej je uwzględniają.',
    'horizon.progress': 'Pobieranie wysokości terenu… {done}/{total}',
    'horizon.limit': 'Darmowa usługa pozwala na ok. 600 wysokości na minutę. Spróbuj ponownie za minutę.',
    'horizon.error': 'Wysokości terenu niedostępne: ',
    'aria.horizon': 'Linia horyzontu wokół działki, do {max} stopni, z drogą słońca 21 czerwca i 21 grudnia',
    'aria.horizonOpen': 'Droga słońca 21 czerwca i 21 grudnia nad otwartym horyzontem',
    'export.csv': '↓ CSV',
    'export.geojson': '↓ GeoJSON',
    'export.pdf': '🖨 Raport PDF',
    'export.share': '🔗 Link do udostępnienia',
    'charts.label': 'Wykresy lokalizacji',
    'charts.rating': 'Rozkład ocen',
    'charts.elevation': 'Profil wysokości',
    'charts.slope': 'Nachylenie wg punktu °',
    'charts.azimuth': 'Azymut vs optymalny',
    'charts.seasonal': 'Szac. wydajność miesięczna',
    'charts.tilt': 'Roczna wydajność vs kąt (w stronę równika)',
    'charts.tiltOptimum': 'optimum',
    'charts.tiltSurveyed': 'pomiar',
    'charts.tiltNeedsSatellite': 'Wymaga danych satelitarnych',
    'charts.empty': 'Za mało danych',
    'charts.yearly': 'Roczny uzysk w kolejnych latach',
    'charts.yearlyNeedsData': 'Wymaga danych satelitarnych rok po roku',
    'charts.yearlyBelowP90': 'poniżej P90 samej pogody',
    'charts.compassAvg': 'Śr. azymut',
    'charts.compassOptimal': 'Optymalny',
    'rating.good': 'Dobra',
    'rating.mid': 'Średnia',
    'rating.bad': 'Słaba',
    'table.label': 'Punkty pomiarowe',
    'table.hash': '#',
    'table.lat': 'LAT',
    'table.lon': 'LON',
    'table.elev': 'WYS',
    'table.slope': 'NACH',
    'table.az': 'AZ',
    'table.rating': 'OCENA',
    'table.flags': 'FLAGI',
    'table.truncated': 'Wyświetlono pierwsze {shown} z {total} wierszy — pełne dane pobierz przez eksport CSV/GeoJSON',
    'map.awaiting': 'OCZEKIWANIE NA DANE',
    'map.uploadPrompt': 'WGRAJ CSV, ABY ROZPOCZĄĆ',
    'map.markers': 'Markery',
    'map.heatmap': 'Mapa cieplna',
    'map.site': 'LOKALIZACJA:',
    'map.tilt': 'OPTYMALNY KĄT:',
    'map.facing': 'KIERUNEK PANELI:',
    'map.yield': 'SZAC. WYDAJNOŚĆ:',
    'facing.south': 'Południe',
    'facing.north': 'Północ',
    'ai.title': 'Analiza AI lokalizacji',
    'ai.copy': '⎘ Kopiuj raport',
    'ai.analyze': 'Analizuj lokalizację →',
    'ai.analyzing': 'Analizowanie...',
    'ai.loading': 'Trwa analiza AI',
    'ai.pointsLoaded': 'Wczytano {n} punktów — kliknij „Analizuj lokalizację →”, aby uruchomić analizę AI',
    'ai.placeholder1': 'Oczekiwanie na dane geodezyjne',
    'ai.placeholder2': 'AI przeanalizuje nachylenie, azymut, lokalizację',
    'ai.placeholder3': 'Rekomendacje układu paneli PV',
    'ai.placeholder4': 'Szacowana roczna wydajność energetyczna',
    'ai.you': 'Ty',
    'chat.placeholder': 'Zadaj dodatkowe pytanie...',
    'chat.send': 'Wyślij',
    'toast.noData': 'Brak danych do analizy',
    'toast.analysisComplete': 'Analiza zakończona',
    'toast.analysisFailed': 'Analiza nie powiodła się: ',
    'toast.csvLoaded': 'Wczytano {n} punktów pomiarowych',
    'toast.csvError': 'Błąd CSV: ',
    'toast.demoLoaded': 'Wczytano dane demo — region Lizbony, Portugalia',
    'toast.cleared': 'Wyczyszczono — strona wróciła do stanu początkowego',
    'toast.csvExported': 'Wyeksportowano CSV',
    'toast.geojsonExported': 'Wyeksportowano GeoJSON',
    'toast.copySuccess': 'Raport skopiowany do schowka',
    'toast.copyFail': 'Kopiowanie nie powiodło się — zaznacz tekst ręcznie',
    'toast.historyLoaded': 'Wczytano zapisaną analizę: {name}',
    'toast.historySaved': 'Analiza zapisana',
    'toast.shareCopied': 'Link skopiowany do schowka',
    'toast.shareCopyFallback': 'Skopiuj ten link:',
    'toast.shareLoaded': 'Wczytano dane z linku',
    'toast.shareLong': 'Link jest długi — dla dużych zbiorów lepiej sprawdzi się zapis w Zapisanych analizach',
    'toast.lastSessionRestored': 'Przywrócono ostatnią sesję',
    'source.satellite': 'Dane satelitarne NASA POWER {period}',
    'source.retrieved': 'pobrano {date}',
    'upload.aria': 'Wczytaj plik CSV z punktami pomiarowymi',
    'aria.language': 'Język',
    'aria.mapView': 'Widok mapy',
    'aria.marker': 'Punkt {n}: {rating}',
    'aria.historyLoad': 'Wczytaj zapisaną analizę {name}',
    'aria.historyDelete': 'Usuń zapisaną analizę {name}',
    'aria.ratingBar': 'Oceny punktów: {good} dobrych, {mid} średnich, {bad} słabych',
    'aria.elevation': 'Profil wysokości {n} punktów, od {min} m do {max} m',
    'aria.slope': 'Nachylenie każdego z {n} punktów, od {min}° do {max}°',
    'aria.compass': 'Średni azymut paneli {avg}, optymalny {target}°',
    'aria.seasonal': 'Szacowany uzysk miesięczny w kWh/kWp: {values}',
    'aria.yearly': 'Roczny uzysk w kWh/kWp w kolejnych latach: {values}. P50 {p50}, P90 {p90}.',
    'aria.tilt': 'Uzysk roczny w zależności od nachylenia: optimum {opt}°, {max} kWh/kWp',
    'aria.tiltSurveyed': ', zmierzone nachylenie {st}° daje {pct}% tej wartości',
    'source.loading': 'Pobieranie danych satelitarnych…',
    'source.heuristic': 'Przybliżony szacunek — brak danych satelitarnych',
    'print.months': 'Sty,Lut,Mar,Kwi,Maj,Cze,Lip,Sie,Wrz,Paź,Lis,Gru',
    'print.monthly': 'Uzysk miesięczny, kWh/kWp ({annual} rocznie) · {source}',
  },
};

function t(key, vars) {
  const dict = I18N[currentLang] || I18N.en;
  let str = dict[key] ?? I18N.en[key] ?? key;
  if (vars) Object.keys(vars).forEach(k => { str = str.replace(`{${k}}`, vars[k]); });
  return str;
}

function applyLanguage(lang) {
  currentLang = (lang === 'pl') ? 'pl' : 'en';
  try { localStorage.setItem(LANG_STORAGE, currentLang); } catch { /* ignore */ }
  document.documentElement.lang = currentLang;

  document.querySelectorAll('[data-i18n]').forEach(el => {
    el.textContent = t(el.getAttribute('data-i18n'), el.dataset.i18nYear ? { year: el.dataset.i18nYear } : undefined);
  });
  document.querySelectorAll('[data-i18n-placeholder]').forEach(el => {
    el.placeholder = t(el.getAttribute('data-i18n-placeholder'));
  });
  document.querySelectorAll('[data-i18n-aria]').forEach(el => {
    el.setAttribute('aria-label', t(el.getAttribute('data-i18n-aria')));
  });
  document.querySelectorAll('#lang-switch button').forEach(b => {
    const on = b.dataset.lang === currentLang;
    b.classList.toggle('active', on);
    b.setAttribute('aria-pressed', String(on));
  });

  renderHistoryList();

  if (currentData.length) renderData(currentData, { resetAI: false });
}

// ─── Globals ────────────────────────────────────────────────

let map = null;
let markerLayer = null;
let heatLayer = null;
let boundaryLayer = null;
let currentData = [];
let lastAiText = '';
let conversation = [];
let currentLang = 'en';
let currentMapView = 'markers';

// ─── Map ──────────────────────────────────────────────────

function initMap() {
  // Zoom sits bottom-right so it doesn't cover the site badges in the top-left corner.
  map = L.map('map', { zoomControl: false, attributionControl: true }).setView([38.7223, -9.1393], 2);
  L.control.zoom({ position: 'bottomright' }).addTo(map);
  // OpenStreetMap's standard tiles need no API key (CARTO's basemaps now do and
  // render "API KEY REQUIRED" instead). style.css darkens them to fit the theme.
  L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
    maxZoom: 19,
    attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
  }).addTo(map);
}

initMap();

// The AI panel as it is before any data, so Clear can bring the first-visit state back.
const INITIAL_AI_BODY = document.getElementById('ai-body').innerHTML;

// ─── Toast ────────────────────────────────────────────────

function showToast(msg, type = '') {
  const el = document.getElementById('toast');
  el.textContent = msg;
  el.className = 'toast ' + type;
  el.classList.add('show');
  setTimeout(() => el.classList.remove('show'), 3500);
}

// ─── API key persistence (opt-in, this browser only) ──────
// Off by default. The key never leaves the browser except in the direct
// request to api.anthropic.com — storing it is purely a local convenience.

(function initApiKeyPersistence() {
  const keyInput   = document.getElementById('api-key');
  const rememberCb = document.getElementById('remember-key');

  try {
    const saved = localStorage.getItem(API_KEY_STORAGE);
    if (saved) { keyInput.value = saved; rememberCb.checked = true; }
  } catch { /* localStorage unavailable (private mode, etc.) — ignore */ }

  rememberCb.addEventListener('change', () => {
    try {
      if (rememberCb.checked) localStorage.setItem(API_KEY_STORAGE, keyInput.value);
      else localStorage.removeItem(API_KEY_STORAGE);
    } catch { /* ignore */ }
  });

  keyInput.addEventListener('input', () => {
    if (!rememberCb.checked) return;
    try { localStorage.setItem(API_KEY_STORAGE, keyInput.value); } catch { /* ignore */ }
  });
})();

// ─── System losses (user setting, remembered in this browser) ───

function currentSystemLoss() {
  return SolarModel.systemLossFraction(document.getElementById('system-loss').value);
}

(function initSystemLoss() {
  const input = document.getElementById('system-loss');
  try {
    const saved = localStorage.getItem(SYSTEM_LOSS_STORAGE);
    if (saved != null) input.value = Math.round(SolarModel.systemLossFraction(saved) * 1000) / 10;
  } catch { /* ignore */ }

  input.addEventListener('change', () => {
    const pct = Math.round(currentSystemLoss() * 1000) / 10;
    input.value = pct; // show the value actually used (clamped, or the default)
    try { localStorage.setItem(SYSTEM_LOSS_STORAGE, String(pct)); } catch { /* ignore */ }
    if (currentData.length) renderStats(currentData, computeSiteStats(currentData));
  });
})();

// MWp with two decimals below 10 MWp, one above.
const mwpLabel = (kWp) => (kWp >= 10000 ? (kWp / 1000).toFixed(1) : (kWp / 1000).toFixed(2));

// ─── Capacity settings (issue #45; remembered in this browser) ───

function currentModuleEfficiency() {
  return SiteCapacity.moduleEfficiencyFraction(document.getElementById('module-efficiency').value);
}
function currentUsableShare() {
  return SiteCapacity.usableShareFraction(document.getElementById('usable-share').value);
}

[['module-efficiency', MODULE_EFF_STORAGE, SiteCapacity.moduleEfficiencyFraction],
 ['usable-share', USABLE_SHARE_STORAGE, SiteCapacity.usableShareFraction]].forEach(([id, key, toFraction]) => {
  const input = document.getElementById(id);
  try {
    const saved = localStorage.getItem(key);
    if (saved != null) input.value = Math.round(toFraction(saved) * 1000) / 10;
  } catch { /* ignore */ }
  input.addEventListener('change', () => {
    const pct = Math.round(toFraction(input.value) * 1000) / 10;
    input.value = pct; // show the value actually used (clamped, or the default)
    try { localStorage.setItem(key, String(pct)); } catch { /* ignore */ }
    if (currentData.length) renderStats(currentData, computeSiteStats(currentData));
  });
});

// Tracker settings (issue #53): a ratio and an optional limit in degrees, not percents.
function currentTrackerGcr() {
  return SiteCapacity.trackerGcrSetting(document.getElementById('tracker-gcr').value);
}
function currentTrackerLimit() {
  return SiteCapacity.trackerLimitSetting(document.getElementById('tracker-limit').value);
}
// Row shading setting (issue #79): bypass-diode blocks up the row, blank = linear loss.
function currentRowBlocks() {
  return SiteCapacity.rowBlocksSetting(document.getElementById('row-blocks').value);
}
// Snow setting (issue #77): the rows' lower edge in metres, blank = snow off.
function currentSnowEdge() {
  return SiteCapacity.snowEdgeSetting(document.getElementById('snow-edge').value);
}
// Grid connection setting (issue #91): MW AC, blank = no limit.
function currentGridMw() {
  return SiteCapacity.gridLimitSetting(document.getElementById('grid-mw').value);
}
(() => {
  const input = document.getElementById('grid-mw');
  const show = (v) => (v == null ? '' : String(Math.round(v * 1000) / 1000));
  try {
    const saved = localStorage.getItem(GRID_STORAGE);
    if (saved != null) input.value = show(SiteCapacity.gridLimitSetting(saved));
  } catch { /* ignore */ }
  input.addEventListener('change', () => {
    const v = currentGridMw();
    input.value = show(v);
    try { localStorage.setItem(GRID_STORAGE, show(v)); } catch { /* ignore */ }
    if (!currentData.length) return;
    const stats = computeSiteStats(currentData);
    renderStats(currentData, stats);
    if (v != null) ensureHourly(stats.centerLat, stats.centerLon, () => {
      if (currentData.length) renderStats(currentData, computeSiteStats(currentData));
    });
  });
})();

// One year of NASA POWER hourly data per site (issue #91), only while the grid limit or the
// connection cost (issue #103) is set.
// About 650 kB, so it stays in memory and is not saved in this browser.
// The market value (issue #107) asks the same way for the year of its prices.
// LATEST is the last complete year (issue #128): last year, or the year before while NASA has
// not yet published all of last year's hours. A price year must be complete itself.
const LATEST = 'latest';
const hourlyData = new Map(); // site key and year → 'loading' | 'error' | { hours, year }
const hourlyFor = (lat, lon, year = LATEST) => hourlyData.get(`${climatologyKey(lat, lon)}|${year}`);
async function ensureHourly(lat, lon, onReady, year = LATEST) {
  const key = `${climatologyKey(lat, lon)}|${year}`;
  if (hourlyData.has(key)) return;
  hourlyData.set(key, 'loading');
  try {
    const last = new Date().getUTCFullYear() - 1;
    const getJson = async (url) => {
      const res = await fetch(url);
      if (!res.ok) throw new Error(`NASA POWER HTTP ${res.status}`);
      return res.json();
    };
    hourlyData.set(key, await SolarModel.completeHourlyYear(getJson, lat, lon, year === LATEST ? [last, last - 1] : [year]));
  } catch (err) {
    console.warn('[Solar Site] hourly data unavailable:', err);
    hourlyData.set(key, 'error');
  }
  onReady();
}

// Polish day-ahead prices, one file a year (issues #107, #126; data/prices-pl-<year>.json, made
// by tools/make-price-data.mjs from the studies' fixtures): about 56 kB, fetched only for the
// year the market setting asks for. year → 'loading' | 'error' | { price[], start, year, ... }.
const marketPrices = new Map();
async function ensurePrices(year, onReady) {
  if (marketPrices.has(year)) return;
  marketPrices.set(year, 'loading');
  try {
    const res = await fetch(`data/prices-pl-${year}.json`);
    if (!res.ok) throw new Error(`prices HTTP ${res.status}`);
    marketPrices.set(year, await res.json());
  } catch (err) {
    console.warn('[Solar Site] market prices unavailable:', err);
    marketPrices.set(year, 'error');
  }
  onReady();
}
// A box around Poland: the Polish prices are used only inside it.
const inPoland = (lat, lon) => lat >= 49 && lat <= 54.9 && lon >= 14.1 && lon <= 24.2;
// The year of the prices the market setting asks for, or null at a flat price.
const currentMarketYear = () => Number(/^pl-(\d{4})$/.exec(econInput('market').value)?.[1]) || null;
// Switch the array off in the hours below zero (issue #115), with the market on.
const currentMarketStop = () => econInput('market-stop').value === 'stop';
// The battery (issue #119): power in kW and duration in hours per kWp of PV, or null when either
// is blank or not above zero. Used only with the market on.
function currentBattery() {
  const power = SolarEconomics.parseAmount(econInput('battery-power').value), hours = SolarEconomics.parseAmount(econInput('battery-hours').value);
  if (power == null || hours == null || !(power > 0) || !(hours > 0)) return null;
  return { power: Math.min(power, 5), hours: Math.min(hours, 12) };
}
// One year's dispatch takes a moment, so it is kept per profile and setting.
const batteryCache = new Map();
function batteryYear(year, energy, price, battery, limit, stopBelowZero) {
  let sum = 0; for (let h = 0; h < energy.length; h += 97) sum += energy[h] * (h + 1);
  const key = [year, sum.toFixed(9), energy.length, battery.power, battery.hours, limit, stopBelowZero].join('|');
  if (!batteryCache.has(key)) {
    if (batteryCache.size > 20) batteryCache.clear();
    const options = { power: battery.power, energy: battery.power * battery.hours, limit, stopBelowZero };
    batteryCache.set(key, {
      ...SolarBattery.yearWithBattery(energy, price, options),
      base: SolarBattery.yearWithoutBattery(energy, price, options),
    });
  }
  return batteryCache.get(key);
}
// What the market setting needs for this site: the prices and the hourly weather of their year.
function ensureMarket(lat, lon, onReady) {
  const year = currentMarketYear();
  if (!year || !inPoland(lat, lon)) return;
  ensurePrices(year, onReady);
  ensureHourly(lat, lon, onReady, year);
}

// Soiling setting (issue #89): 'climate' (the IEA table by Köppen class and tilt) or 'fixed'.
function currentSoilingMode() {
  return document.getElementById('soiling-mode').value === 'fixed' ? 'fixed' : 'climate';
}
(() => {
  const select = document.getElementById('soiling-mode');
  try {
    const saved = localStorage.getItem(SOILING_STORAGE);
    if (saved === 'fixed' || saved === 'climate') select.value = saved;
  } catch { /* ignore */ }
  select.addEventListener('change', () => {
    try { localStorage.setItem(SOILING_STORAGE, currentSoilingMode()); } catch { /* ignore */ }
    if (currentData.length) renderStats(currentData, computeSiteStats(currentData));
  });
})();
// Bifacial setting (issue #67): a factor, blank = monofacial.
function currentBifaciality() {
  return SiteCapacity.bifacialitySetting(document.getElementById('bifaciality').value);
}
[['tracker-gcr', TRACKER_GCR_STORAGE, SiteCapacity.trackerGcrSetting],
 ['tracker-limit', TRACKER_LIMIT_STORAGE, SiteCapacity.trackerLimitSetting],
 ['bifaciality', BIFACIALITY_STORAGE, SiteCapacity.bifacialitySetting],
 ['snow-edge', SNOW_EDGE_STORAGE, SiteCapacity.snowEdgeSetting],
 ['row-blocks', ROW_BLOCKS_STORAGE, SiteCapacity.rowBlocksSetting]].forEach(([id, key, parse]) => {
  const input = document.getElementById(id);
  const show = (v) => (v == null ? '' : String(Math.round(v * 100) / 100));
  try {
    const saved = localStorage.getItem(key);
    if (saved != null) input.value = show(parse(saved));
  } catch { /* ignore */ }
  input.addEventListener('change', () => {
    const v = parse(input.value);
    input.value = show(v); // the value actually used (clamped, the default, or blank for none)
    try { localStorage.setItem(key, show(v)); } catch { /* ignore */ }
    if (currentData.length) renderStats(currentData, computeSiteStats(currentData));
  });
});

// Ground albedo (issue #71): a surface from pvlib's table or the user's own value. The
// number field always shows the albedo in use; typing in it switches to "own value".
function currentAlbedo() {
  return SiteCapacity.albedoSetting(document.getElementById('ground-surface').value, document.getElementById('ground-albedo').value);
}
(() => {
  const select = document.getElementById('ground-surface'), input = document.getElementById('ground-albedo');
  const apply = () => {
    const a = currentAlbedo();
    select.value = a.surface;
    input.value = String(Math.round(a.albedo * 100) / 100);
    try { localStorage.setItem(ALBEDO_STORAGE, JSON.stringify(a)); } catch { /* ignore */ }
  };
  try {
    const saved = JSON.parse(localStorage.getItem(ALBEDO_STORAGE) || 'null');
    if (saved && typeof saved.surface === 'string') {
      const a = SiteCapacity.albedoSetting(saved.surface, saved.albedo);
      select.value = a.surface;
      input.value = String(Math.round(a.albedo * 100) / 100);
    }
  } catch { /* ignore */ }
  const changed = () => { apply(); if (currentData.length) renderStats(currentData, computeSiteStats(currentData)); };
  select.addEventListener('change', changed);
  input.addEventListener('change', () => { select.value = 'custom'; changed(); });
})();

// ─── Coordinate system of uploaded files (remembered in this browser) ───
// '' = lat/lon; otherwise a crs.js id such as 'utm:34N', 'pl2000:7' or 'pttm06'.

function currentCRS() {
  const choice = document.getElementById('crs-select').value;
  if (choice !== 'utm') return choice;
  const zone = Math.min(60, Math.max(1, Math.round(Number(document.getElementById('utm-zone').value)) || 33));
  return `utm:${zone}${document.getElementById('utm-hemisphere').value}`;
}

(function initCRS() {
  const select = document.getElementById('crs-select');
  const zone = document.getElementById('utm-zone');
  const hemisphere = document.getElementById('utm-hemisphere');
  const sync = () => { document.getElementById('crs-utm').hidden = select.value !== 'utm'; };
  try {
    const saved = localStorage.getItem(CRS_STORAGE) || '';
    const utm = /^utm:(\d+)([NS])$/.exec(saved);
    if (utm) { select.value = 'utm'; zone.value = utm[1]; hemisphere.value = utm[2]; }
    else if ([...select.options].some(o => o.value === saved)) select.value = saved;
  } catch { /* ignore */ }
  sync();

  const save = () => {
    sync();
    if (select.value === 'utm') zone.value = currentCRS().slice(4, -1); // show the zone actually used (clamped)
    try { localStorage.setItem(CRS_STORAGE, currentCRS()); } catch { /* ignore */ }
  };
  [select, zone, hemisphere].forEach(el => el.addEventListener('change', save));
})();

// ─── Economics inputs (the user's own prices, remembered in this browser) ───

const ECONOMICS_FIELDS = ['currency', 'capex', 'price', 'om', 'rate', 'degradation', 'lifetime', 'tracker-capex', 'tracker-om', 'bifacial-capex', 'land', 'site-works', 'grid-cost', 'market', 'market-stop', 'battery-power', 'battery-hours', 'battery-cost'];
const econInput = (field) => document.getElementById('econ-' + field);
// The grid connection's one-time cost per MW AC (issue #103), or null when blank: it alone
// asks for the hourly data, even before the other economics inputs are in.
function currentConnectionCost() {
  const v = SolarEconomics.parseAmount(econInput('grid-cost').value);
  return v != null && v >= 0 ? v : null;
}

// The inputs as numbers for economics.js, or null until investment, energy value
// and discount rate are all given. Percentages are typed as percent.
function currentEconomics() {
  const n = (field) => SolarEconomics.parseAmount(econInput(field).value);
  const capex = n('capex'), price = n('price'), ratePct = n('rate');
  if (capex == null || price == null || ratePct == null || capex <= 0 || price < 0 || ratePct <= -100) return null;
  const degradationPct = n('degradation');
  const lifetime = Math.round(n('lifetime') ?? SolarEconomics.DEFAULTS.lifetime);
  return {
    currency: econInput('currency').value.trim().toUpperCase().slice(0, 3),
    capex, price, rate: ratePct / 100,
    om: Math.max(0, n('om') ?? SolarEconomics.DEFAULTS.om),
    degradation: degradationPct == null ? SolarEconomics.DEFAULTS.degradation : Math.min(5, Math.max(0, degradationPct)) / 100,
    lifetime: Math.min(50, Math.max(1, lifetime)),
    // Tracker over the fixed array (issue #55): optional. With no extra investment the
    // tracker's own NPV, LCOE and payback are not shown; the break-even always is.
    trackerExtraCapex: n('tracker-capex'),
    trackerExtraOm: Math.max(0, n('tracker-om') ?? 0),
    // Bifacial over monofacial modules (issue #69): optional, the same way.
    bifacialExtraCapex: n('bifacial-capex'),
    // Row density (issue #81): the land's lease per hectare a year, blank = 0.
    landPerHa: Math.max(0, n('land') ?? 0),
    // One-time site works per hectare (issue #97), blank = 0.
    sitePerHa: Math.max(0, n('site-works') ?? 0),
    // The grid connection's one-time cost per MW AC (issue #103), blank = not sized.
    connectionPerMw: currentConnectionCost(),
    // The battery's cost per kWh of capacity (issue #119), blank = only its break-even.
    batteryCostPerKwh: (() => { const v = n('battery-cost'); return v != null && v >= 0 ? v : null; })(),
  };
}

(function initEconomics() {
  try {
    const saved = JSON.parse(localStorage.getItem(ECONOMICS_STORAGE) || '{}');
    ECONOMICS_FIELDS.forEach(f => { if (typeof saved[f] === 'string') econInput(f).value = saved[f]; });
  } catch { /* ignore */ }

  ECONOMICS_FIELDS.forEach(f => econInput(f).addEventListener('change', () => {
    const plain = Object.fromEntries(ECONOMICS_FIELDS.map(k => [k, econInput(k).value]));
    try { localStorage.setItem(ECONOMICS_STORAGE, JSON.stringify(plain)); } catch { /* ignore */ }
    if (!currentData.length) return;
    const stats = computeSiteStats(currentData);
    renderStats(currentData, stats);
    if (f === 'grid-cost' && currentConnectionCost() != null) ensureHourly(stats.centerLat, stats.centerLon, () => {
      if (currentData.length) renderStats(currentData, computeSiteStats(currentData));
    });
    if (f === 'market') ensureMarket(stats.centerLat, stats.centerLon, () => {
      if (currentData.length) renderStats(currentData, computeSiteStats(currentData));
    });
  }));
})();

// The tracker and bifacial comparisons at market value (issue #109): the same P50 yields as at
// the flat price, but each side's energy at the price times its own value factor. The tracker
// against the fixed array, or bifacial against bifacial when both layouts have the rear side.
function marketComparisons(m, tracker, bifacial, inputs) {
  // Switched off below zero (issue #115), each side's stop factor in place of its value factor.
  const L = m.layouts, out = [], factor = (x) => (m.stop ? x.stopped.stopFactor : x.valueFactor);
  const add = (key, base, alt, level, flatBreakEven, extraOm) => {
    if (!base || !alt || !level) return;
    out.push({
      key, baseFactor: factor(base), altFactor: factor(alt), flat: flatBreakEven,
      market: SolarEconomics.breakEvenExtraInvestment({
        ...inputs, price: inputs.price * factor(base), altPrice: inputs.price * factor(alt),
        yieldKwh: level.yieldKwh, altYieldKwh: level.altYieldKwh, extraOm,
      }),
    });
  };
  if (tracker) {
    add(tracker.bifacial ? 'trackerBifacial' : 'tracker', tracker.bifacial ? L.bifacial : m, tracker.bifacial ? L.trackerBifacial : L.tracker,
      tracker.level, tracker.breakEven, inputs.trackerExtraOm);
  }
  if (bifacial) add('bifacial', m, L.bifacial, bifacial.level, bifacial.p50.breakEven, 0);
  return out;
}

// The battery in the user's money (issue #119). Its extra revenue over the year's energy at the
// mean price is a price factor, like the value factor: times the user's price and the P50 before
// clipping, it gives the extra revenue a year per kWp. Over the battery's life at the user's rate
// that is what the battery may cost.
function batteryEconomics(m, p50Yield, capacity, inputs) {
  const b = m.battery;
  if (!b) return null;
  const perMean = b.kwh * m.mean / 1000;                 // the year's energy at the mean price, EUR/kWp
  const extraFactor = b.extra / perMean;
  const extraYear = inputs.price * p50Yield * extraFactor; // the user's money per kWp a year
  const pv = SolarBattery.annuity(inputs.rate, SolarBattery.LIFE_YEARS);
  const npv = inputs.batteryCostPerKwh != null ? extraYear * pv - inputs.batteryCostPerKwh * b.energy : null;
  return {
    ...b, extraFactor, extraYear, breakEvenPerKwh: extraYear * pv / b.energy, npv,
    valueFactorWith: b.revenue / perMean, valueFactorWithout: b.base / perMean,
    siteKWp: capacity?.kWp ?? null,
  };
}

// P50 and (when the yearly series is in) P90 results for one kWp.
function economicsFor(stats) {
  const inputs = currentEconomics();
  if (!inputs) return null;
  const run = (yieldKwh) => ({ yieldKwh, ...SolarEconomics.evaluate({ ...inputs, yieldKwh }) });
  const runAtFactor = (yieldKwh, factor) => ({ yieldKwh, ...SolarEconomics.evaluate({ ...inputs, price: inputs.price * factor, yieldKwh }) });
  const p50Yield = stats.variability ? stats.variability.p50 : stats.yieldEst;
  // With a grid limit (issue #91) the fixed array's own columns lose the clipped share, and
  // every comparison is clipped on both sides, each layout on its own hourly profile at its own
  // DC/AC: the tracker (issue #93) and the bifacial layouts with their rear side (issue #95).
  const kept = stats.clipping ? 1 - stats.clipping.share : 1;
  const keptOf = (x) => (stats.clipping && x?.clipping ? 1 - x.clipping.share : 1);
  let tracker = null;
  if (stats.tracker && stats.yieldSource === 'satellite') {
    // With bifacial modules on both (issue #73), bifacial tracker against bifacial fixed rows:
    // the modules' extra cost is common to both and cancels out of the break-even, but the
    // priced column needs it too.
    // At P50 and, with the yearly series (issue #75), at the 10-year P90 of each.
    const bt = stats.tracker.bifacial, bf = stats.bifacial, both = !!(bt && bf);
    const fixedSide = both ? bf : { yield: stats.yieldEst, variability: stats.variability };
    const trackerSide = both ? bt : stats.tracker;
    const clipped = !!(stats.clipping && (both ? bf.clipping && bt.clipping : stats.tracker.clipping));
    const keptFixed = clipped ? (both ? keptOf(bf) : kept) : 1, keptTracker = clipped ? keptOf(trackerSide) : 1;
    const levels = [{
      yieldKwh: (fixedSide.variability ? fixedSide.variability.p50 : fixedSide.yield) * keptFixed,
      altYieldKwh: (trackerSide.variability ? trackerSide.variability.p50 : trackerSide.yield) * keptTracker,
    }];
    if (fixedSide.variability && trackerSide.variability) {
      levels.push({ yieldKwh: fixedSide.variability.p90LongTerm * keptFixed, altYieldKwh: trackerSide.variability.p90LongTerm * keptTracker });
    }
    const extraCapex = inputs.trackerExtraCapex == null || (both && inputs.bifacialExtraCapex == null)
      ? null : inputs.trackerExtraCapex + (both ? inputs.bifacialExtraCapex : 0);
    const [p50, p90 = null] = SolarEconomics.compareAlternative(inputs, levels, { extraCapex, extraOm: inputs.trackerExtraOm });
    tracker = { ...p50, p90, bifacial: both, extraCapex, clipped, level: levels[0] };
  }
  // Bifacial modules on the same rows (issue #69), at P50 and the 10-year P90 when the
  // yearly series is in; same O&M as monofacial modules.
  let bifacial = null;
  const bf = stats.bifacial;
  if (bf) {
    const keptBf = bf.clipping ? keptOf(bf) : 1, keptMono = bf.clipping ? kept : 1;
    const levels = [{ yieldKwh: p50Yield * keptMono, altYieldKwh: (bf.variability ? bf.variability.p50 : bf.yield) * keptBf }];
    if (stats.variability && bf.variability) {
      levels.push({ yieldKwh: stats.variability.p90LongTerm * keptMono, altYieldKwh: bf.variability.p90LongTerm * keptBf });
    }
    const [p50, p90 = null] = SolarEconomics.compareAlternative(inputs, levels, { extraCapex: inputs.bifacialExtraCapex });
    bifacial = { p50, p90, level: levels[0] };
  }
  return {
    inputs,
    p50: run(p50Yield * kept),
    p90: stats.variability ? run(stats.variability.p90LongTerm * kept) : null, // issue #43: the 10-year P90
    tracker,
    bifacial,
    // Connection size (issue #103): the P50 before clipping behind each connection, and the one set.
    connection: inputs.connectionPerMw != null && stats.connection
      ? (stats.connection.steps
        ? (() => {
          const size = (steps) => SolarEconomics.connectionSizing({ kWp: stats.connection.kWp, yieldKwh: p50Yield, steps, costPerMw: inputs.connectionPerMw }, inputs);
          return {
            ...size(stats.connection.steps), year: stats.connection.year, kWp: stats.connection.kWp,
            // At market value (issue #113): the same P50, each step's kept energy at the price
            // times its value factor (Polish prices of marketYear), when the market setting is on.
            marketBest: stats.connection.marketSteps ? size(stats.connection.marketSteps).best : null,
            marketYear: stats.connection.marketYear, marketStop: stats.connection.marketStop,
            limit: stats.clipping ? { ...size([{ ratio: stats.clipping.ratio, share: stats.clipping.share }]).rows[0] } : null,
            // The other layouts (issue #111) at the investment and O&M of their own column. The best
            // DC/AC does not depend on the investment (the kWp is fixed, so it only shifts the NPV),
            // so it is shown even where the extra investment is blank; the NPV is not.
            layouts: (stats.connection.layouts ?? []).map(l => {
              const extra = {
                tracker: [inputs.trackerExtraCapex, inputs.trackerExtraOm],
                bifacial: [inputs.bifacialExtraCapex, 0],
                trackerBifacial: [inputs.trackerExtraCapex == null || inputs.bifacialExtraCapex == null ? null : inputs.trackerExtraCapex + inputs.bifacialExtraCapex, inputs.trackerExtraOm],
              }[l.key];
              const sizeAt = (steps) => SolarEconomics.connectionSizing({ kWp: l.kWp, yieldKwh: l.yieldKwh, steps, costPerMw: inputs.connectionPerMw },
                { ...inputs, capex: inputs.capex + (extra[0] ?? 0), om: inputs.om + extra[1] }).best;
              return { key: l.key, kWp: l.kWp, best: sizeAt(l.steps), marketBest: l.marketSteps ? sizeAt(l.marketSteps) : null, priced: extra[0] != null };
            }),
          };
        })()
        : { status: stats.connection.status })
      : null,
    // Market value (issue #107): the user's price read as the year's mean market price, so the
    // array earns it times the value factor; switched off below zero, times the stop factor on
    // the same yield. The P50 after the grid limit, like the first column.
    market: stats.market
      ? (stats.market.valueFactor != null
        ? {
          ...stats.market,
          flat: run(p50Yield * kept),
          atMarket: runAtFactor(p50Yield * kept, stats.market.valueFactor),
          stopped: { ...stats.market.stopped, ...runAtFactor(p50Yield * kept, stats.market.stopped.stopFactor) },
          // The comparisons at market value (issue #109): each side earns the price times its own
          // value factor, at the P50 yields of the comparison above.
          comparisons: marketComparisons(stats.market, tracker, bifacial, inputs),
          battery: batteryEconomics(stats.market, p50Yield, stats.capacity, inputs),
        }
        : { status: stats.market.status ?? 'error', year: stats.market.year })
      : null,
    density: stats.density
      ? { ...SolarEconomics.densityEconomics(stats.density.points, inputs, { landPerHa: inputs.landPerHa, sitePerHa: inputs.sitePerHa, areaHa: stats.area / 10000 }),
        ruleGcr: stats.density.ruleGcr, tilt: stats.density.tilt, soilingClass: stats.density.soilingClass, gridMw: stats.density.gridMw ?? null,
        // The same spacings with the best tilt at each (issue #85).
        free: SolarEconomics.densityEconomics(stats.density.free, inputs, { landPerHa: inputs.landPerHa, sitePerHa: inputs.sitePerHa, areaHa: stats.area / 10000 }) }
      : null,
  };
}

// ─── Domain logic ─────────────────────────────────────────
// Survey geometry lives in geometry.js (window.SiteGeometry), with its own tests.
const {
  optimalAzimuth, azimuthDiff, circularMeanDeg, solarRating,
  detectShading, detectOutliers, convexHull, polygonAreaM2, terrainPlane,
} = SiteGeometry;

function estimateYield(lat, avgSlope, avgAzimuth) {
  const optTilt = Math.abs(lat) * 0.9;
  const tiltDiff = Math.abs((avgSlope ?? optTilt) - optTilt);
  const azDiff = azimuthDiff(avgAzimuth ?? optimalAzimuth(lat), optimalAzimuth(lat));
  return Math.round(1600 - Math.abs(Math.abs(lat) - 38) * 15 - tiltDiff * 3 - azDiff * 2);
}

function formatLatLon(lat, lon) {
  return `${Math.abs(lat).toFixed(4)}°${lat >= 0 ? 'N' : 'S'}, ${Math.abs(lon).toFixed(4)}°${lon >= 0 ? 'E' : 'W'}`;
}

// Relative monthly share of the annual yield, from solar declination + a
// simplified fixed-tilt incidence-angle model. A rough seasonal estimate,
// not a substitute for real irradiance data (TMY/PVGIS).
function seasonalYieldFactors(lat, tiltDeg) {
  const factors = [];
  for (let m = 0; m < 12; m++) {
    const dayOfYear = Math.round(30.44 * m + 15);
    const decl = 23.45 * Math.sin(2 * Math.PI * (284 + dayOfYear) / 365);
    const noonElevation = 90 - Math.abs(lat - decl);
    if (noonElevation <= 0) { factors.push(0); continue; }
    const incidence = Math.abs(lat - decl - (lat >= 0 ? tiltDeg : -tiltDeg));
    factors.push(Math.max(0, Math.cos(incidence * Math.PI / 180)));
  }
  const sum = factors.reduce((a, b) => a + b, 0) || 1;
  return factors.map(f => f / sum);
}

// ─── Satellite irradiance (NASA POWER) ─────────────────────
// Two requests per site centre, each cached in memory and in this browser (the
// data changes only yearly): the monthly climatology (~40 numbers) that drives
// the yield, and the month-by-month series since 2001 for year-to-year spread.

function climatologyKey(lat, lon) {
  return `${lat.toFixed(2)},${lon.toFixed(2)}`;
}

// get(lat, lon) → data object | 'loading' | 'error' | undefined.
// ensure(lat, lon, onReady) fetches when missing or older than CLIMATOLOGY_MAX_AGE_DAYS
// and calls onReady() once the new data (or a failure) is known. A stale entry stays
// in use while it is refetched, and is kept if the refetch fails.
function powerCache(storageKey, urlFor, parse, label, complete = () => true) {
  const cache = new Map();
  const refreshing = new Set(); // keys whose stale entry is being refetched
  try {
    const stored = JSON.parse(localStorage.getItem(storageKey) || '{}');
    Object.entries(stored).forEach(([k, v]) => cache.set(k, v));
  } catch { /* ignore */ }

  function store() {
    const plain = {};
    cache.forEach((v, k) => { if (typeof v === 'object') plain[k] = v; });
    try { localStorage.setItem(storageKey, JSON.stringify(plain)); } catch { /* ignore */ }
  }

  async function ensure(lat, lon, onReady) {
    const key = climatologyKey(lat, lon);
    const cached = cache.get(key);
    if (cached === 'loading' || cached === 'error' || refreshing.has(key) ||
        (SolarModel.climatologyIsFresh(cached) && complete(cached))) return;
    const stale = typeof cached === 'object' ? cached : null;
    if (stale) refreshing.add(key);
    else cache.set(key, 'loading');
    try {
      const res = await fetch(urlFor(lat, lon));
      if (!res.ok) throw new Error(`NASA POWER HTTP ${res.status}`);
      cache.set(key, { ...parse(await res.json()), fetchedAt: new Date().toISOString() });
      store();
    } catch (err) {
      console.warn(`[Solar Site] ${label} unavailable` + (stale ? ', using cached data' : '') + ':', err);
      if (!stale) cache.set(key, 'error');
    }
    refreshing.delete(key);
    onReady();
  }

  return { get: (lat, lon) => cache.get(climatologyKey(lat, lon)), ensure };
}

// Entries saved before the precipitation was asked for (issue #89) are fetched again.
const climatology = powerCache('solarSite.climatology', SolarModel.powerClimatologyUrl,
  SolarModel.parsePowerClimatology, 'satellite irradiance (using the rough estimate)', (c) => Array.isArray(c.precip));
// Asks up to last year; years NASA has not completed yet are dropped by the parser.
const yearlySeries = powerCache('solarSite.yearlySeries',
  (lat, lon) => SolarModel.powerMonthlyUrl(lat, lon, new Date().getUTCFullYear() - 1),
  (json) => ({ years: SolarModel.parsePowerMonthly(json) }), 'year-by-year irradiance',
  (c) => Array.isArray(c.years) && c.years.every(y => Array.isArray(y.precip)));
// Daily snowfall, humidity and snow cover since 2001 (issue #77), kept as monthly totals.
const snowSeries = powerCache('solarSite.snowSeries',
  (lat, lon) => SolarModel.powerSnowUrl(lat, lon, new Date().getUTCFullYear() - 1),
  (json) => ({ years: SolarModel.parsePowerSnow(json) }), 'snow data');

// ─── Horizon from terrain (Open-Meteo elevations, on request) ───
// 577 elevations per site, about the per-minute allowance of the free API, so it
// runs only when the user asks and is kept in this browser per site (~100 m key).

const HORIZON_STORAGE = 'solarSite.horizon';
const horizonKey = (lat, lon) => `${lat.toFixed(3)},${lon.toFixed(3)}`;
const horizonStore = (() => {
  try { return JSON.parse(localStorage.getItem(HORIZON_STORAGE) || '{}'); } catch { return {}; }
})();

function siteHorizon(lat, lon) {
  const entry = horizonStore[horizonKey(lat, lon)];
  return Array.isArray(entry?.profile) && entry.profile.length === SiteHorizon.DIRECTIONS ? entry.profile : null;
}

// onProgress(done, total) after each request. Throws with a message for the user.
async function computeHorizon(lat, lon, onProgress) {
  const urls = SiteHorizon.elevationUrls(SiteHorizon.samplePoints(lat, lon));
  const elevations = [];
  for (const [i, url] of urls.entries()) {
    const res = await fetch(url);
    if (res.status === 429) throw new Error(t('horizon.limit'));
    if (!res.ok) throw new Error(`Open-Meteo HTTP ${res.status}`);
    elevations.push(...(await res.json()).elevation);
    onProgress(i + 1, urls.length);
  }
  const profile = SiteHorizon.profileFromElevations(elevations);
  horizonStore[horizonKey(lat, lon)] = { profile, fetchedAt: new Date().toISOString() };
  try { localStorage.setItem(HORIZON_STORAGE, JSON.stringify(horizonStore)); } catch { /* ignore */ }
  return profile;
}

document.getElementById('horizon-btn').addEventListener('click', async (e) => {
  if (!currentData.length) return;
  const btn = e.currentTarget, status = document.getElementById('horizon-status');
  const { centerLat, centerLon } = computeSiteStats(currentData);
  btn.disabled = true;
  try {
    await computeHorizon(centerLat, centerLon, (done, total) => { status.textContent = t('horizon.progress', { done, total }); });
    renderStats(currentData, computeSiteStats(currentData));
  } catch (err) {
    console.warn('[Solar Site] horizon unavailable:', err);
    status.textContent = err.message === t('horizon.limit') ? err.message : t('horizon.error') + err.message;
  }
  btn.disabled = false;
});

function formatRetrievedDate(iso) {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return null;
  return d.toLocaleDateString(currentLang === 'pl' ? 'pl-PL' : 'en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
}

// Tilt (whole degrees, equator-facing) that maximises annual yield in this climate.
// Also returns the whole curve (annual yield per degree of tilt) for the tilt chart.
function optimalTiltFor(clim, lat, options) {
  const curve = SolarModel.tiltCurve(clim, lat, optimalAzimuth(lat), 75, options);
  const tilt = curve.indexOf(Math.max(...curve));
  return { tilt, yield: curve[tilt], curve };
}

// The monthly climatology behind every satellite yield (issue #39): the mean of the
// month-by-month series when it is in, so the yield and P50/P90 cover the same years;
// NASA's precomputed climatology while the series loads or when it fails. NASA labels
// that one 2001–2025, but its values are the 2001–2020 means (issue #37).
const NASA_CLIMATOLOGY_PERIOD = { first: 2001, last: 2020 };
const seriesClimatologies = new WeakMap(); // series entry → its climatology, built once
function siteClimatology(lat, lon) {
  const series = yearlySeries.get(lat, lon);
  if (series && typeof series === 'object') {
    if (!seriesClimatologies.has(series)) {
      seriesClimatologies.set(series, { ...SolarModel.climatologyFromSeries(series.years), fetchedAt: series.fetchedAt });
    }
    return { clim: seriesClimatologies.get(series), fromSeries: true };
  }
  const clim = climatology.get(lat, lon);
  if (clim && typeof clim === 'object') return { clim: { ...clim, period: NASA_CLIMATOLOGY_PERIOD }, fromSeries: false };
  return { clim, fromSeries: false }; // 'loading' | 'error' | undefined
}

const periodLabel = (period) => `${period.first}–${period.last}`;

// Single source of truth for every derived number shown in the UI, and
// reused by the exports, the AI prompt, and the chart renderers.
function computeSiteStats(data) {
  const ratings = data.map(pt => solarRating(pt.lat, pt.slope, pt.azimuth));
  const counts = { good: 0, mid: 0, bad: 0 };
  ratings.forEach(r => counts[r]++);

  let totalSlope = 0, totalElev = 0, validSlope = 0, validElev = 0;
  data.forEach(pt => {
    if (pt.slope     != null) { totalSlope += pt.slope;     validSlope++; }
    if (pt.elevation != null) { totalElev  += pt.elevation; validElev++; }
  });
  const avgSlope = validSlope ? totalSlope / validSlope : null;
  const avgAz    = circularMeanDeg(data.filter(p => p.azimuth != null).map(p => p.azimuth));
  const avgElev  = validElev  ? totalElev  / validElev  : null;

  const centerLat = data.reduce((s, p) => s + p.lat, 0) / data.length;
  const centerLon = data.reduce((s, p) => s + p.lon, 0) / data.length;

  const facingAz  = optimalAzimuth(centerLat);
  const facing    = facingAz === 180 ? 'S' : 'N';

  // Yield: from satellite irradiance when available, otherwise the old rough formula.
  const systemLoss = currentSystemLoss();
  const horizon = siteHorizon(centerLat, centerLon);
  const ground = currentAlbedo(); // issue #71: the ground under every array below
  // Snow (issue #77): with the setting on and the data in, every yield below loses its
  // snow; the yearly runs take each year's own (snowYears), the rest the mean months.
  const snowEdge = currentSnowEdge();
  const snowEntry = snowEdge != null ? snowSeries.get(centerLat, centerLon) : null;
  const snowYears = snowEntry && typeof snowEntry === 'object' ? snowEntry.years : null;
  const snowOptions = snowYears
    ? { snow: SolarModel.snowClimatology(snowYears), snowRows: { slantHeight: PANEL_ROW_HEIGHT_M, lowerEdgeHeight: snowEdge } }
    : {};
  const { clim, fromSeries } = siteClimatology(centerLat, centerLon);
  // Soiling (issue #89): the site's Köppen–Geiger class from the climatology's temperature
  // and precipitation; with the setting on, every yield below takes the IEA table's soiling
  // for its tilt in place of the 2% inside the system losses. The yearly runs keep the class
  // of the mean climate.
  const soilingMode = currentSoilingMode();
  const koppen = clim && typeof clim === 'object' ? SolarModel.climatologyKoppen(clim) : null;
  const soilingClass = soilingMode === 'climate' ? koppen : null;
  const modelOptions = { systemLoss, horizon, groundAlbedo: ground.albedo, soilingClass, ...snowOptions }; // every yield below sees the skyline, once computed
  // The yearly runs: each year with its own snow.
  const yearOptions = (options) => (snowYears ? { ...options, snow: snowYears } : options);
  let yieldEst, optTilt, optimalYield, seasonal, yieldSource, ghiAnnual = null, tiltCurve = null, climFetchedAt = null;
  let climPeriod = null;
  let horizonLossPct = null;
  let tracker = null;
  let snow = null; // the snow loss, with snow on and its data in
  let trackerRunOptions = null; // the tracker rows' model options, for its yearly runs
  // The ground as a plane (issue #63), null if undefined: its north–south grade sets how
  // close the rows can stand (issue #65). Without a plane the ground counts as flat.
  const terrain = terrainPlane(data);
  const rowGrade = terrain ? SiteCapacity.gradeAwayFromEquator(centerLat, terrain.gradeNorthPct) : 0;
  // The array's own model options: the capacity card's rows shade each other (issue #79).
  // The optimal tilt, the tilt curve and the tracker's reference stay one open-field array.
  let arrayOptions = modelOptions;
  let rowShading = null;
  if (clim && typeof clim === 'object') {
    const opt = optimalTiltFor(clim, centerLat, modelOptions);
    optTilt = opt.tilt;
    optimalYield = opt.yield;
    tiltCurve = opt.curve.slice(0, 61).map(Math.round); // chart shows 0–60°
    const rowTilt = Math.min(Math.max(avgSlope ?? optTilt, 0), 90);
    const layoutGcr = SiteCapacity.groundCoverageRatio(centerLat, rowTilt, rowGrade);
    const rowBlocks = currentRowBlocks();
    // The rows shade each other on the same ground (issue #83). Where the ground is steeper
    // than the panels, they are taken as lying on it.
    const shadeGrade = Math.min(rowGrade, Math.tan(rowTilt * Math.PI / 180));
    if (layoutGcr) arrayOptions = { ...modelOptions, rowGcr: layoutGcr, rowBlocks, rowGrade: shadeGrade };
    const site = SolarModel.monthlyYield(clim, centerLat, avgSlope ?? optTilt, avgAz ?? facingAz, arrayOptions);
    // The same array in an open field: the benchmark against the optimal orientation.
    const siteOpen = SolarModel.monthlyYield(clim, centerLat, avgSlope ?? optTilt, avgAz ?? facingAz, modelOptions);
    yieldEst = Math.round(site.annual);
    seasonal = site.monthly.map(Math.round);
    if (layoutGcr) {
      const light = SolarModel.monthlyYield(clim, centerLat, avgSlope ?? optTilt, avgAz ?? facingAz, { ...arrayOptions, rowBlocks: null }).annual;
      rowShading = {
        gcr: layoutGcr, blocks: rowBlocks, openYield: Math.round(siteOpen.annual),
        lossPct: Math.round((site.annual / siteOpen.annual - 1) * 1000) / 10 || 0,
        lightLossPct: Math.round((light / siteOpen.annual - 1) * 1000) / 10 || 0,
        // On a terrain plane: its grade and the loss the same rows would have on flat ground.
        gradePct: terrain ? shadeGrade * 100 : null,
        flatLossPct: terrain
          ? Math.round((SolarModel.monthlyYield(clim, centerLat, avgSlope ?? optTilt, avgAz ?? facingAz, { ...arrayOptions, rowGrade: 0 }).annual /
            siteOpen.annual - 1) * 1000) / 10 || 0
          : null,
      };
    }
    if (horizon) {
      const { horizon: _skyline, ...noSkyline } = arrayOptions;
      const open = SolarModel.monthlyYield(clim, centerLat, avgSlope ?? optTilt, avgAz ?? facingAz, noSkyline).annual;
      horizonLossPct = Math.round((site.annual / open - 1) * 1000) / 10;
    }
    ghiAnnual = Math.round(clim.ghi.reduce((s, v, m) => s + v * [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][m], 0));
    // Single-axis tracker on the same data and skyline (issue #49), against the best fixed
    // array: rows at the tracker GCR with backtracking (issue #53), next to the ideal tracker.
    const trackerGcr = currentTrackerGcr(), trackerLimit = currentTrackerLimit();
    // A tracker sheds snow from half its table (Townsend's advice, in pvlib's notes).
    const trackerOptions = { ...modelOptions, mounting: 'single-axis', trackerLimit,
      ...(snowYears ? { snowRows: { slantHeight: PANEL_ROW_HEIGHT_M / 2, lowerEdgeHeight: snowEdge } } : {}) };
    const idealYield = SolarModel.monthlyYield(clim, centerLat, 0, facingAz, trackerOptions).annual;
    trackerRunOptions = { ...trackerOptions, trackerGcr };
    const trackerRun = SolarModel.monthlyYield(clim, centerLat, 0, facingAz, trackerRunOptions);
    const trackerYield = trackerRun.annual;
    tracker = {
      yield: Math.round(trackerYield),
      idealYield: Math.round(idealYield),
      backtrackingLossPct: Math.round((trackerYield / idealYield - 1) * 1000) / 10,
      gainPct: Math.round((trackerYield / optimalYield - 1) * 1000) / 10,
      gcr: trackerGcr, limit: trackerLimit,
      uncertaintyPct: Math.round(SolarModel.TRACKER_ESTIMATE_UNCERTAINTY * 1000) / 10,
      bifacial: null, variability: null,
    };
    // Bifacial tracker rows (issue #73): the same rows and rotations, plus the rear side.
    const trackerBifaciality = currentBifaciality();
    if (trackerBifaciality != null) {
      const both = SolarModel.monthlyYield(clim, centerLat, 0, facingAz, { ...trackerOptions, trackerGcr, bifaciality: trackerBifaciality });
      tracker.bifacial = {
        yield: Math.round(both.annual), gainPct: Math.round((both.annual / trackerYield - 1) * 1000) / 10,
        rear: Math.round(both.rearAnnual), ratioPct: Math.round(both.rearAnnual / trackerRun.poaAnnual * 1000) / 10,
        bifaciality: trackerBifaciality, vsFixedPct: null, mwh: null, variability: null,
      };
    }
    if (snowYears) {
      const pct = (r) => Math.round((r.annual / r.snowFreeAnnual - 1) * 1000) / 10 || 0; // no -0
      tracker.snowLossPct = pct(trackerRun);
      snow = { lossPct: pct(site), trackerLossPct: tracker.snowLossPct, lowerEdgeHeight: snowEdge,
        snowCm: Math.round(snowOptions.snow.snow.reduce((s, v) => s + v, 0)),
        events: Math.round(snowOptions.snow.events.reduce((s, v) => s + v, 0) * 10) / 10,
        first: snowYears[0].year, last: snowYears.at(-1).year, worst: null };
    }
    yieldSource = 'satellite';
    climFetchedAt = clim.fetchedAt ?? null; // null for entries cached before timestamps existed
    climPeriod = { ...clim.period, fromSeries };
  } else {
    optTilt = Math.abs(centerLat) * 0.9;
    // The rough formula was calibrated at the default losses; scale it to the user's setting.
    const lossScale = (1 - systemLoss) / (1 - SolarModel.DEFAULTS.systemLoss);
    yieldEst = Math.round(estimateYield(centerLat, avgSlope, avgAz) * lossScale);
    optimalYield = estimateYield(centerLat, optTilt, facingAz) * lossScale;
    seasonal = seasonalYieldFactors(centerLat, optTilt).map(f => Math.round(f * yieldEst));
    yieldSource = clim === 'error' ? 'heuristic' : 'loading';
  }

  // Year-to-year spread: the same model run on every year since 2001, at the same
  // orientation. Only next to the satellite yield, so both use the same physics.
  const series = yearlySeries.get(centerLat, centerLon);
  let variability = null;
  if (yieldSource === 'satellite' && series && typeof series === 'object') {
    const years = SolarModel.yearlyYields(series.years, centerLat, avgSlope ?? optTilt, avgAz ?? facingAz, yearOptions(arrayOptions));
    const e = SolarModel.exceedance(years.map(y => y.annual));
    // p90 is the weather alone (the chart's line: 9 years in 10 above it); p90Year and
    // p90LongTerm add the uncertainty of the estimate, for one year and for ten (issue #43),
    // and of soiling, availability and degradation (issue #87); budget lists the terms.
    const one = SolarModel.exceedanceWithEstimate(e, 1), ten = SolarModel.exceedanceWithEstimate(e, 10);
    const pctOf = (x) => Math.round(x / e.mean * 1000) / 10;
    variability = {
      years: years.map(y => ({ year: y.year, annual: Math.round(y.annual) })),
      p50: Math.round(e.p50), p90: Math.round(e.p90), p90Empirical: Math.round(e.p90Empirical),
      p90Year: Math.round(one.p90), p90LongTerm: Math.round(ten.p90),
      p90YearNoLoss: Math.round(one.p90WithoutLosses), p90LongTermNoLoss: Math.round(ten.p90WithoutLosses),
      estimatePct: Math.round(SolarModel.ESTIMATE_UNCERTAINTY * 1000) / 10,
      budget: {
        soilingPct: pctOf(ten.sigmaSoiling), availabilityPct: pctOf(ten.sigmaAvailability),
        degradationRatePct: SolarModel.LOSS_UNCERTAINTY.degradationRate * 100, degradationLongTermPct: pctOf(ten.sigmaDegradation),
        yearPct: pctOf(one.sigma), longTermPct: pctOf(ten.sigma),
      },
      covPct: Math.round(e.cov * 1000) / 10, first: years[0].year, last: years.at(-1).year,
    };
    // The tracker rows on the same years (issue #75), monofacial and bifacial, with the
    // tracker's own estimate uncertainty (measured on the ideal tracker against PVGIS, #49).
    if (tracker) {
      const trackerP = (options) => {
        const te = SolarModel.exceedance(SolarModel.yearlyYields(series.years, centerLat, 0, facingAz, yearOptions(options)).map(y => y.annual));
        const u = SolarModel.TRACKER_ESTIMATE_UNCERTAINTY;
        return {
          p50: Math.round(te.p50), covPct: Math.round(te.cov * 1000) / 10,
          p90Year: Math.round(SolarModel.exceedanceWithEstimate(te, 1, u).p90),
          p90LongTerm: Math.round(SolarModel.exceedanceWithEstimate(te, 10, u).p90),
        };
      };
      tracker.variability = trackerP(trackerRunOptions);
      if (tracker.bifacial) tracker.bifacial.variability = trackerP({ ...trackerRunOptions, bifaciality: tracker.bifacial.bifaciality });
    }
    // The snowiest year's loss at the surveyed orientation.
    if (snow) {
      const byYear = new Map(snowYears.map(s => [s.year, s]));
      series.years.filter(y => byYear.has(y.year)).forEach(y => {
        const r = SolarModel.monthlyYield(y, centerLat, avgSlope ?? optTilt, avgAz ?? facingAz, { ...arrayOptions, snow: byYear.get(y.year) });
        const pct = Math.round((r.annual / r.snowFreeAnnual - 1) * 1000) / 10 || 0;
        if (!snow.worst || pct < snow.worst.pct) snow.worst = { year: y.year, pct };
      });
    }
  }

  let hull = [], area;
  if (data.length >= 3) {
    hull = convexHull(data);
    area = Math.round(polygonAreaM2(hull, centerLat));
  } else {
    const lats = data.map(p => p.lat), lons = data.map(p => p.lon);
    const dLat = (Math.max(...lats) - Math.min(...lats)) * 111000;
    const dLon = (Math.max(...lons) - Math.min(...lons)) * 111000 * Math.cos(centerLat * Math.PI / 180);
    area = Math.round(dLat * dLon);
  }

  // Rows, capacity, yield and P50/P90 all describe one array: the surveyed tilt, or the
  // optimal one where the file has no slope (issue #45; rows used the optimal tilt before).
  const arrayTilt = avgSlope ?? optTilt;
  const rowTilt = Math.min(Math.max(arrayTilt, 0), 90);
  const gcr = SiteCapacity.groundCoverageRatio(centerLat, rowTilt, rowGrade);
  const flatGcr = SiteCapacity.groundCoverageRatio(centerLat, rowTilt);
  const spacing = gcr ? PANEL_ROW_HEIGHT_M / gcr : null;
  let rows = null;
  if (spacing) {
    const lats = data.map(p => p.lat);
    const depthM = (Math.max(...lats) - Math.min(...lats)) * 111000;
    rows = Math.max(1, Math.floor(depthM / spacing) + 1);
  }

  // Capacity of the whole site (issue #45): area × usable share × GCR × module efficiency.
  let capacity = null;
  if (gcr && area > 0) {
    const moduleEfficiency = currentModuleEfficiency(), usableShare = currentUsableShare();
    const c = SiteCapacity.siteCapacity({ areaM2: area, gcr, moduleEfficiency, usableShare });
    const p50PerKwp = variability ? variability.p50 : yieldEst;
    capacity = {
      kWp: c.kWp, haPerMWp: c.haPerMWp, gcr, tilt: arrayTilt, moduleEfficiency, usableShare,
      // Same site on flat ground, for comparison; the grade is null without a terrain plane.
      gradePct: terrain ? rowGrade * 100 : null, flatGcr, flatKWp: c.kWp * flatGcr / gcr,
      p50PerKwp, p90PerKwp: variability ? variability.p90Year : null,
      mwhP50: c.kWp * p50PerKwp / 1000,
      mwhP90: variability ? c.kWp * variability.p90Year / 1000 : null,
    };
  }

  // The tracker layout's capacity: same area, usable share and modules, the tracker GCR.
  // Row density (issue #81): the capacity card's rows at other spacings, same tilt, parcel and
  // modules, with the shading between rows. Yields are scaled to the P50 by its ratio to the
  // climatology at the rule's spacing (they agree to 0.2%), so the rule's point is the card's.
  let density = null;
  if (capacity && yieldSource === 'satellite' && arrayOptions.rowGcr != null) {
    const scale = capacity.p50PerKwp / yieldEst;
    const gcrs = [...new Set([...Array.from({ length: 27 }, (_, i) => Math.round((0.15 + i * 0.025) * 1000) / 1000), gcr])].sort((a, b) => a - b);
    density = {
      ruleGcr: gcr, tilt: arrayTilt, soilingClass: arrayOptions.soilingClass ?? null,
      points: gcrs.map(g => {
        const c = SiteCapacity.siteCapacity({ areaM2: area, gcr: g, moduleEfficiency: capacity.moduleEfficiency, usableShare: capacity.usableShare });
        const y = g === gcr ? yieldEst : SolarModel.monthlyYield(clim, centerLat, arrayTilt, avgAz ?? facingAz, { ...arrayOptions, rowGcr: g }).annual;
        return { gcr: g, yieldKwh: y * scale, kWp: c.kWp, haPerKwp: c.haPerMWp / 1000 };
      }),
    };
    // With the tilt free (issue #85): at each GCR the tilt with the highest yield. At a given GCR
    // the modules per hectare do not depend on the tilt, so that tilt is also the best for the
    // LCOE and the NPV there. Each search starts from the previous GCR's tilt; on a slope the
    // rows stay steeper than the ground (#83).
    const lo = Math.ceil(Math.atan(Math.max(rowGrade, 0)) * 180 / Math.PI);
    let start = optTilt;
    Object.assign(density, { scale, freeLo: lo });
    density.free = density.points.map(p => {
      const b = SolarModel.bestTilt(clim, centerLat, avgAz ?? facingAz, { ...arrayOptions, rowGcr: p.gcr, rowGrade }, { lo, hi: 75, start });
      start = b.tilt;
      return { ...p, tilt: b.tilt, yieldKwh: b.yield * scale };
    });
  }

  // Grid connection limit (issue #91): the share of the energy clipped at the DC/AC ratio,
  // from one year of hourly data at the array's orientation (open field, the same losses,
  // skyline and soiling), applied to the mean-day energy as a ratio. The capacity card's
  // energy, the fixed array's economics and each spacing of the density sweep (at its own
  // kWp and, tilt free, its own tilt) take it; the tracker and bifacial layouts are clipped below.
  const gridMw = currentGridMw(), connectionCost = currentConnectionCost();
  const hourlyEntry = gridMw != null || connectionCost != null ? hourlyFor(centerLat, centerLon) : null;
  const hourlyReady = capacity && yieldSource === 'satellite' && hourlyEntry && typeof hourlyEntry === 'object';
  const profiles = new Map();
  const hourOptions = { systemLoss, horizon, groundAlbedo: ground.albedo, soilingClass, keepHours: true };
  const profile = (tilt) => {
    if (!profiles.has(tilt)) profiles.set(tilt, SolarModel.hourlyYield(hourlyEntry.hours, centerLat, centerLon, tilt, avgAz ?? facingAz, hourOptions).hourly);
    return profiles.get(tilt);
  };
  // Connection size (issue #103): with a connection cost, the capacity card's array clipped at
  // each DC/AC from 0.80 to 2.50 on the same hourly profile; economicsFor prices the steps.
  let connection = null;
  if (connectionCost != null) {
    connection = hourlyReady
      ? { kWp: capacity.kWp, year: hourlyEntry.year, steps: Array.from({ length: 171 }, (_, i) => {
        const ratio = Math.round((0.8 + i * 0.01) * 100) / 100;
        return { ratio, share: SolarModel.clippedShare(profile(arrayTilt), ratio) };
      }) }
      : { status: hourlyEntry === 'error' ? 'error' : 'waiting' };
  }
  // Market value (issue #107): the capacity card's array on the hourly weather of the prices'
  // year (not the last year above), clipped hour by hour at the grid limit when one is set, each
  // hour's energy at that hour's Polish day-ahead price.
  let market = null;
  // A layout's hourly energy (kWh/kWp) on the prices' year, clipped at its own DC/AC: for the
  // tracker and bifacial layouts below (issue #109). null until the data are in.
  let marketValueOf = null;
  // The same layout's hourly energy on the prices' year, not clipped (issue #113).
  let marketProfile = null;
  const marketYear = currentMarketYear();
  if (marketYear) {
    const entry = hourlyFor(centerLat, centerLon, marketYear), prices = marketPrices.get(marketYear);
    if (!inPoland(centerLat, centerLon)) market = { status: 'outside' };
    else if (prices === 'error' || entry === 'error') market = { status: 'error' };
    else if (!capacity || yieldSource !== 'satellite' || typeof prices !== 'object' || typeof entry !== 'object' || !entry) market = { status: 'waiting' };
    else if (entry.hours.startMs !== Date.parse(prices.start) || entry.hours.ghi.length !== prices.price.length) market = { status: 'error' };
    else {
      marketProfile = (tilt, az, options) => SolarModel.hourlyYield(entry.hours, centerLat, centerLon, tilt, az, { ...hourOptions, ...options }).hourly;
      marketValueOf = (tilt, az, options, kWp) => {
        const limit = gridMw != null ? gridMw * 1000 / kWp : Infinity; // kW per kWp
        return SolarEconomics.marketValue(marketProfile(tilt, az, options).map(e => Math.min(e, limit)), prices.price);
      };
      market = { clipped: gridMw != null, stop: currentMarketStop(), ...marketValueOf(arrayTilt, avgAz ?? facingAz, {}, capacity.kWp), layouts: {} };
      // A battery behind the capacity card's array (issue #119): the same hourly profile, the grid
      // limit and the rule below zero, with and without it.
      const battery = currentBattery();
      if (battery) {
        const energy = marketProfile(arrayTilt, avgAz ?? facingAz, {});
        const limit = gridMw != null ? gridMw * 1000 / capacity.kWp : Infinity;
        const r = batteryYear(marketYear, energy, prices.price, battery, limit, market.stop);
        const kwh = energy.reduce((a, v) => a + v, 0);
        market.battery = { ...battery, energy: battery.power * battery.hours, kwh, revenue: r.revenue, base: r.base, extra: r.revenue - r.base, cycles: r.cycles };
      }
    }
  }
  if (market) market.year = marketYear;
  let clipping = null;
  if (gridMw != null && hourlyReady) {
    const shareAt = (tilt, kWp) => SolarModel.clippedShare(profile(tilt), kWp / 1000 / gridMw);
    const share = shareAt(arrayTilt, capacity.kWp);
    clipping = { mw: gridMw, year: hourlyEntry.year, ratio: capacity.kWp / 1000 / gridMw, share, pct: Math.round(share * 1000) / 10 };
    capacity.mwhP50 *= 1 - share;
    if (capacity.mwhP90 != null) capacity.mwhP90 *= 1 - share;
    if (density) {
      density.gridMw = gridMw;
      density.points = density.points.map(p => ({ ...p, yieldKwh: p.yieldKwh * (1 - shareAt(arrayTilt, p.kWp)) }));
      // With the tilt free, the tilt that leaves the most energy after the clipping (issue #99).
      // A tilt that clips nothing and is the best without the limit is the best with it too;
      // otherwise the search goes on from there, so it cannot end lower.
      density.free = density.free.map(p => {
        if (shareAt(p.tilt, p.kWp) === 0) return p;
        const b = SolarModel.bestTilt(clim, centerLat, avgAz ?? facingAz, { ...arrayOptions, rowGcr: p.gcr, rowGrade },
          { lo: density.freeLo, hi: 75, start: p.tilt, keep: (tilt) => 1 - shareAt(tilt, p.kWp) });
        return { ...p, tilt: b.tilt, yieldKwh: b.yield * density.scale };
      });
    }
  }

  if (tracker && area > 0) {
    const moduleEfficiency = currentModuleEfficiency(), usableShare = currentUsableShare();
    const c = SiteCapacity.siteCapacity({ areaM2: area, gcr: tracker.gcr, moduleEfficiency, usableShare });
    const tv = tracker.variability;
    tracker.capacity = {
      kWp: c.kWp, haPerMWp: c.haPerMWp, moduleEfficiency, usableShare,
      mwh: c.kWp * (tv ? tv.p50 : tracker.yield) / 1000, mwhP90: tv ? c.kWp * tv.p90Year / 1000 : null,
    };
    // Grid connection (issue #93): the tracker layout on the same parcel and connection, clipped
    // at its own DC/AC on its own hourly profile (backtracking, GCR, limit, soiling at 10°).
    if (gridMw != null && yieldSource === 'satellite' && hourlyEntry && typeof hourlyEntry === 'object') {
      const hourly = SolarModel.hourlyYield(hourlyEntry.hours, centerLat, centerLon, 0, facingAz, {
        systemLoss, horizon, groundAlbedo: ground.albedo, soilingClass, keepHours: true,
        mounting: 'single-axis', trackerGcr: tracker.gcr, trackerLimit: tracker.limit,
      }).hourly;
      const ratio = c.kWp / 1000 / gridMw, share = SolarModel.clippedShare(hourly, ratio);
      tracker.clipping = { ratio, share, pct: Math.round(share * 1000) / 10 };
      tracker.capacity.mwh *= 1 - share;
      if (tracker.capacity.mwhP90 != null) tracker.capacity.mwhP90 *= 1 - share;
    }
  }

  // Bifacial fixed rows (issue #67): the same array, layout and data, plus the rear side.
  // Only next to the satellite yield and where rows fit. The rows' height does not enter: the
  // model averages the ground between the rows, and that average does not depend on it (#73).
  let bifacial = null;
  const bifaciality = currentBifaciality();
  if (bifaciality != null && yieldSource === 'satellite' && gcr) {
    const opts = { ...arrayOptions, bifaciality, bifacialGcr: gcr };
    const front = SolarModel.monthlyYield(clim, centerLat, rowTilt, avgAz ?? facingAz, arrayOptions);
    const both = SolarModel.monthlyYield(clim, centerLat, rowTilt, avgAz ?? facingAz, opts);
    bifacial = {
      yield: Math.round(both.annual), gainPct: Math.round((both.annual / front.annual - 1) * 1000) / 10,
      rear: Math.round(both.rearAnnual), ratioPct: Math.round(both.rearAnnual / front.poaAnnual * 1000) / 10,
      bifaciality, gcr, tilt: rowTilt, albedo: ground.albedo, surface: ground.surface,
      rearLossPct: SolarModel.DEFAULTS.rearLoss * 100, variability: null,
    };
    // Sensitivity (issue #71): the same at albedo + 0.1, front and rear. The rear is affine
    // in the albedo; the gain is a ratio, so it is computed rather than scaled.
    const up = { groundAlbedo: Math.min(1, ground.albedo + 0.1) };
    const frontUp = SolarModel.monthlyYield(clim, centerLat, rowTilt, avgAz ?? facingAz, { ...arrayOptions, ...up });
    const bothUp = SolarModel.monthlyYield(clim, centerLat, rowTilt, avgAz ?? facingAz, { ...opts, ...up });
    bifacial.albedoStep = {
      rear: Math.round(bothUp.rearAnnual - both.rearAnnual),
      gainPts: Math.round(((bothUp.annual / frontUp.annual) - (both.annual / front.annual)) * 1000) / 10,
    };
    // P50/P90 with the rear side (issue #69): the same years and the same estimate
    // uncertainty as the monofacial P50/P90; the rear model's own uncertainty is not in it.
    if (variability) {
      const e = SolarModel.exceedance(SolarModel.yearlyYields(series.years, centerLat, rowTilt, avgAz ?? facingAz, yearOptions(opts)).map(y => y.annual));
      bifacial.variability = {
        p50: Math.round(e.p50),
        p90Year: Math.round(SolarModel.exceedanceWithEstimate(e, 1).p90),
        p90LongTerm: Math.round(SolarModel.exceedanceWithEstimate(e, 10).p90),
      };
    }
    if (capacity) {
      const v = bifacial.variability;
      bifacial.mwhP50 = capacity.kWp * (v ? v.p50 : bifacial.yield) / 1000;
      bifacial.mwhP90 = v ? capacity.kWp * v.p90Year / 1000 : null;
    }
  }

  // The bifacial tracker against the bifacial fixed rows (issue #73), and its site energy.
  if (tracker?.bifacial) {
    if (bifacial) tracker.bifacial.vsFixedPct = Math.round((tracker.bifacial.yield / bifacial.yield - 1) * 1000) / 10;
    if (tracker.capacity) {
      const bv = tracker.bifacial.variability;
      tracker.bifacial.mwh = tracker.capacity.kWp * (bv ? bv.p50 : tracker.bifacial.yield) / 1000;
      tracker.bifacial.mwhP90 = bv ? tracker.capacity.kWp * bv.p90Year / 1000 : null;
    }
  }

  // Grid connection (issue #95): the bifacial layouts on their own hourly profiles with the rear
  // side, at the same DC/AC as their monofacial rows (same modules, same kWp): the bifacial fixed
  // rows at the capacity card's, the bifacial tracker at the tracker layout's.
  if (gridMw != null && yieldSource === 'satellite' && hourlyEntry && typeof hourlyEntry === 'object') {
    const base = { systemLoss, horizon, groundAlbedo: ground.albedo, soilingClass, keepHours: true };
    const clip = (hourly, kWp) => {
      const ratio = kWp / 1000 / gridMw, share = SolarModel.clippedShare(hourly, ratio);
      return { ratio, share, pct: Math.round(share * 1000) / 10 };
    };
    if (bifacial && capacity) {
      bifacial.clipping = clip(SolarModel.hourlyYield(hourlyEntry.hours, centerLat, centerLon, rowTilt, avgAz ?? facingAz, {
        ...base, bifaciality: bifacial.bifaciality, bifacialGcr: bifacial.gcr, rowGrade: arrayOptions.rowGrade ?? 0,
      }).hourly, capacity.kWp);
      bifacial.mwhP50 *= 1 - bifacial.clipping.share;
      if (bifacial.mwhP90 != null) bifacial.mwhP90 *= 1 - bifacial.clipping.share;
    }
    if (tracker?.bifacial && tracker.capacity) {
      tracker.bifacial.clipping = clip(SolarModel.hourlyYield(hourlyEntry.hours, centerLat, centerLon, 0, facingAz, {
        ...base, mounting: 'single-axis', trackerGcr: tracker.gcr, trackerLimit: tracker.limit, bifaciality: tracker.bifacial.bifaciality,
      }).hourly, tracker.capacity.kWp);
      tracker.bifacial.mwh *= 1 - tracker.bifacial.clipping.share;
      if (tracker.bifacial.mwhP90 != null) tracker.bifacial.mwhP90 *= 1 - tracker.bifacial.clipping.share;
    }
  }

  // Market value of the other layouts (issue #109), each with the options its grid clipping
  // uses above and at its own DC/AC: the tracker, the bifacial fixed rows, the bifacial tracker.
  if (marketValueOf) {
    const trackerOptions = tracker ? { mounting: 'single-axis', trackerGcr: tracker.gcr, trackerLimit: tracker.limit } : null;
    if (tracker?.capacity) market.layouts.tracker = marketValueOf(0, facingAz, trackerOptions, tracker.capacity.kWp);
    if (bifacial) {
      market.layouts.bifacial = marketValueOf(rowTilt, avgAz ?? facingAz,
        { bifaciality: bifacial.bifaciality, bifacialGcr: bifacial.gcr, rowGrade: arrayOptions.rowGrade ?? 0 }, capacity.kWp);
    }
    if (tracker?.bifacial && tracker.capacity) {
      market.layouts.trackerBifacial = marketValueOf(0, facingAz, { ...trackerOptions, bifaciality: tracker.bifacial.bifaciality }, tracker.capacity.kWp);
    }
  }

  // Connection size for the other layouts (issue #111): each clipped at the same DC/AC steps on
  // its own hourly profile (the options of its grid clipping above), at its own kWp and its P50
  // before clipping; economicsFor prices them.
  // At market value (issue #113), with the market setting on: each layout also on its own hourly
  // profile of the prices' year, clipped at each step and priced hour by hour, so each step
  // carries the energy it keeps and that energy's value factor.
  if (connection?.steps) {
    const stepsOf = (tilt, az, options) => {
      const hourly = SolarModel.hourlyYield(hourlyEntry.hours, centerLat, centerLon, tilt, az, { ...hourOptions, ...options }).hourly;
      return connection.steps.map(({ ratio }) => ({ ratio, share: SolarModel.clippedShare(hourly, ratio) }));
    };
    const marketStepsOf = (tilt, az, options) => {
      if (!marketProfile) return null;
      const hourly = marketProfile(tilt, az, options), total = hourly.reduce((a, v) => a + v, 0);
      return connection.steps.map(({ ratio }) => {
        const m = SolarEconomics.marketValue(hourly.map(e => Math.min(e, 1 / ratio)), marketPrices.get(marketYear).price);
        // Switched off below zero (issue #115): only the hours at or above zero are kept.
        const kept = market.stop ? m.stopped : m;
        return { ratio, share: total > 0 ? 1 - kept.kwh / total : 0, priceFactor: kept.kwh > 0 ? kept.revenue / kept.kwh * 1000 / m.mean : 0 };
      });
    };
    connection.marketSteps = marketStepsOf(arrayTilt, avgAz ?? facingAz, {});
    connection.marketYear = marketProfile ? marketYear : null;
    connection.marketStop = !!market?.stop;
    const p50 = (x) => (x.variability ? x.variability.p50 : x.yield);
    const trackerOptions = tracker ? { mounting: 'single-axis', trackerGcr: tracker.gcr, trackerLimit: tracker.limit } : null;
    connection.layouts = [];
    if (tracker?.capacity) {
      connection.layouts.push({
        key: 'tracker', kWp: tracker.capacity.kWp, yieldKwh: p50(tracker),
        steps: stepsOf(0, facingAz, trackerOptions), marketSteps: marketStepsOf(0, facingAz, trackerOptions),
      });
    }
    if (bifacial && capacity) {
      connection.layouts.push({
        key: 'bifacial', kWp: capacity.kWp, yieldKwh: p50(bifacial),
        ...(() => {
          const options = { bifaciality: bifacial.bifaciality, bifacialGcr: bifacial.gcr, rowGrade: arrayOptions.rowGrade ?? 0 };
          return { steps: stepsOf(rowTilt, avgAz ?? facingAz, options), marketSteps: marketStepsOf(rowTilt, avgAz ?? facingAz, options) };
        })(),
      });
    }
    if (tracker?.bifacial && tracker.capacity) {
      connection.layouts.push({
        key: 'trackerBifacial', kWp: tracker.capacity.kWp, yieldKwh: p50(tracker.bifacial),
        steps: stepsOf(0, facingAz, { ...trackerOptions, bifaciality: tracker.bifacial.bifaciality }),
        marketSteps: marketStepsOf(0, facingAz, { ...trackerOptions, bifaciality: tracker.bifacial.bifaciality }),
      });
    }
  }

  // Orientation alone: the array in an open field against the optimal one.
  const benchmarkPct = Math.round(((rowShading ? rowShading.openYield : yieldEst) - optimalYield) / optimalYield * 100);
  const shadingFlags = detectShading(data, centerLat);
  const outlierFlags = detectOutliers(data);

  const stats = {
    ratings, counts, avgSlope, avgAz, avgElev, centerLat, centerLon,
    yieldEst, optTilt, optimalYield: Math.round(optimalYield), yieldSource, ghiAnnual, tiltCurve,
    systemLossPct: Math.round(systemLoss * 1000) / 10, ground, snow, snowEdge, rowShading, climFetchedAt, climPeriod, variability, horizon, horizonLossPct,
    soiling: soilingSummary(soilingMode, koppen, yieldSource === 'satellite' ? avgSlope ?? optTilt : null),
    gridMw, clipping, connection, market,
    facing, facingAz, hull, area, capacity, tracker, bifacial, density,
    spacing, rows, benchmarkPct, shadingFlags, outlierFlags, seasonal, terrain,
    // No rows because of the slope alone: flat ground at this latitude would take them.
    noRowsFromSlope: !gcr && !!flatGcr,
  };
  stats.economics = economicsFor(stats);
  return stats;
}

// ─── Charts (inline SVG, numeric data only — no user text is interpolated) ─

// Charts are images to assistive technology: role="img" with a sentence that
// carries the same numbers as the drawing (the SVG's own text is not read).
function imgRole(label) {
  const esc = String(label).replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);
  return ` role="img" aria-label="${esc}"`;
}

function chartRatingBar(counts) {
  const total = counts.good + counts.mid + counts.bad;
  if (!total) return `<div class="chart-empty">${t('charts.empty')}</div>`;
  const seg = (key, color) => {
    const pct = counts[key] / total * 100;
    return pct > 0 ? `<div style="flex:${pct.toFixed(2)};background:${color}"></div>` : '';
  };
  return `<div class="bar-chart"${imgRole(t('aria.ratingBar', counts))}>${seg('good', '#3ddc84')}${seg('mid', '#f0c040')}${seg('bad', '#ff5252')}</div>` +
    `<div class="bar-chart-legend">` +
    `<span><i style="background:#3ddc84"></i>${t('rating.good')} ${counts.good}</span>` +
    `<span><i style="background:#f0c040"></i>${t('rating.mid')} ${counts.mid}</span>` +
    `<span><i style="background:#ff5252"></i>${t('rating.bad')} ${counts.bad}</span>` +
    `</div>`;
}

function chartLineProfile(values) {
  if (values.length < 2) return `<div class="chart-empty">${t('charts.empty')}</div>`;
  const w = 260, h = 60, pad = 8;
  const min = Math.min(...values), max = Math.max(...values);
  const range = (max - min) || 1;
  const stepX = (w - 2 * pad) / (values.length - 1);
  const pts = values.map((v, i) => {
    const x = pad + i * stepX;
    const y = h - pad - ((v - min) / range) * (h - 2 * pad);
    return `${x.toFixed(1)},${y.toFixed(1)}`;
  }).join(' ');
  const label = t('aria.elevation', { n: values.length, min: min.toFixed(0), max: max.toFixed(0) });
  return `<svg class="site-chart-svg" viewBox="0 0 ${w} ${h}"${imgRole(label)}>` +
    `<polyline points="${pts}" fill="none" stroke="#f0c040" stroke-width="1.5"/>` +
    `<text x="${pad}" y="${h - 2}" font-size="8" fill="#838c90">${min.toFixed(0)}m</text>` +
    `<text x="${w - pad}" y="${h - 2}" font-size="8" fill="#838c90" text-anchor="end">${max.toFixed(0)}m</text>` +
    `</svg>`;
}

function chartBars(values, colors) {
  if (!values.length) return `<div class="chart-empty">${t('charts.empty')}</div>`;
  const w = 260, h = 60, pad = 4;
  const max = Math.max(...values, 1);
  const bw = (w - 2 * pad) / values.length;
  const bars = values.map((v, i) => {
    const bh = Math.max(1, (v / max) * (h - 2 * pad));
    const x = pad + i * bw;
    const y = h - pad - bh;
    return `<rect x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${Math.max(1, bw * 0.7).toFixed(1)}" height="${bh.toFixed(1)}" fill="${colors[i]}"/>`;
  }).join('');
  const label = t('aria.slope', { n: values.length, min: Math.min(...values).toFixed(1), max: Math.max(...values).toFixed(1) });
  return `<svg class="site-chart-svg" viewBox="0 0 ${w} ${h}"${imgRole(label)}>${bars}</svg>`;
}

function chartCompass(avgAz, targetAz) {
  const size = 76, cx = 38, cy = 38, r = 28;
  const toXY = (deg) => {
    const rad = deg * Math.PI / 180;
    return [cx + r * Math.sin(rad), cy - r * Math.cos(rad)];
  };
  const labels = [['N', 0], ['E', 90], ['S', 180], ['W', 270]].map(([lab, deg]) => {
    const [x, y] = toXY(deg);
    return `<text x="${x.toFixed(1)}" y="${(y + 3).toFixed(1)}" font-size="8" fill="#838c90" text-anchor="middle">${lab}</text>`;
  }).join('');
  let avgLine = '';
  if (avgAz != null) {
    const [x, y] = toXY(avgAz);
    avgLine = `<line x1="${cx}" y1="${cy}" x2="${x.toFixed(1)}" y2="${y.toFixed(1)}" stroke="#f0c040" stroke-width="2"/>`;
  }
  const [tx, ty] = toXY(targetAz);
  const targetLine = `<line x1="${cx}" y1="${cy}" x2="${tx.toFixed(1)}" y2="${ty.toFixed(1)}" stroke="#3ddc84" stroke-width="1.5" stroke-dasharray="3 3"/>`;
  const label = t('aria.compass', { avg: avgAz != null ? `${Math.round(avgAz) % 360}°` : '—', target: targetAz });
  return `<svg class="site-chart-svg" viewBox="0 0 ${size} ${size}"${imgRole(label)}>` +
    `<circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="#1e2529" stroke-width="1"/>` +
    labels + targetLine + avgLine +
    `<circle cx="${cx}" cy="${cy}" r="2" fill="#e8eaeb"/></svg>` +
    `<div class="bar-chart-legend">` +
    `<span><i style="background:#f0c040"></i>${t('charts.compassAvg')}</span>` +
    `<span><i style="background:#3ddc84"></i>${t('charts.compassOptimal')}</span>` +
    `</div>`;
}

function chartSeasonalBars(values) {
  if (!values || !values.length) return `<div class="chart-empty">${t('charts.empty')}</div>`;
  const months = ['J', 'F', 'M', 'A', 'M', 'J', 'J', 'A', 'S', 'O', 'N', 'D'];
  const w = 260, h = 64, pad = 6;
  const max = Math.max(...values, 1);
  const bw = (w - 2 * pad) / values.length;
  const bars = values.map((v, i) => {
    const bh = Math.max(1, (v / max) * (h - 2 * pad - 10));
    const x = pad + i * bw;
    const y = h - pad - 10 - bh;
    return `<rect x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${Math.max(1, bw * 0.65).toFixed(1)}" height="${bh.toFixed(1)}" fill="#f0c040"/>` +
      `<text x="${(x + bw * 0.35).toFixed(1)}" y="${h - 2}" font-size="7" fill="#838c90" text-anchor="middle">${months[i]}</text>`;
  }).join('');
  const names = t('print.months').split(',');
  const label = t('aria.seasonal', { values: values.map((v, i) => `${names[i]} ${Math.round(v)}`).join(', ') });
  return `<svg class="site-chart-svg" viewBox="0 0 ${w} ${h}"${imgRole(label)}>${bars}</svg>`;
}

// Annual yield vs tilt for equator-facing panels, marking the optimum and the
// surveyed tilt. Needs satellite data; the rough fallback has no tilt model.
function chartTiltCurve(curve, optTilt, surveyedTilt) {
  if (!curve) return `<div class="chart-empty">${t('charts.tiltNeedsSatellite')}</div>`;
  const w = 260, h = 84, padL = 6, padR = 6, padT = 14, padB = 16;
  const max = Math.max(...curve), min = Math.min(...curve);
  const range = (max - min) || 1;
  const x = (tilt) => padL + (tilt / (curve.length - 1)) * (w - padL - padR);
  const y = (v) => padT + (1 - (v - min) / range) * (h - padT - padB);
  const pts = curve.map((v, i) => `${x(i).toFixed(1)},${y(v).toFixed(1)}`).join(' ');
  const ticks = [0, 15, 30, 45, 60].map(tl =>
    `<text x="${x(tl).toFixed(1)}" y="${h - 3}" font-size="7" fill="#838c90" text-anchor="middle">${tl}°</text>`).join('');
  const clamp = (tl) => Math.max(0, Math.min(curve.length - 1, Math.round(tl)));
  const optX = x(clamp(optTilt)), optY = y(curve[clamp(optTilt)]);
  let surveyed = '';
  let label = t('aria.tilt', { opt: clamp(optTilt), max: Math.round(max) });
  if (surveyedTilt != null) {
    const st = clamp(surveyedTilt);
    const pct = Math.round(curve[st] / max * 100);
    label += t('aria.tiltSurveyed', { st, pct });
    const anchor = x(st) > w - 60 ? 'end' : 'start';
    surveyed = `<line x1="${x(st).toFixed(1)}" y1="${padT}" x2="${x(st).toFixed(1)}" y2="${h - padB}" stroke="#f0c040" stroke-width="1" stroke-dasharray="2 2"/>` +
      `<text x="${(x(st) + (anchor === 'end' ? -3 : 3)).toFixed(1)}" y="${h - padB - 3}" font-size="7" fill="#f0c040" text-anchor="${anchor}">${t('charts.tiltSurveyed')} ${st}° · ${pct}%</text>`;
  }
  return `<svg class="site-chart-svg" viewBox="0 0 ${w} ${h}"${imgRole(label)}>` +
    `<polyline points="${pts}" fill="none" stroke="#e8eaeb" stroke-width="1.5"/>` +
    surveyed +
    `<circle cx="${optX.toFixed(1)}" cy="${optY.toFixed(1)}" r="2.5" fill="#3ddc84"/>` +
    `<text x="${optX.toFixed(1)}" y="${(optY - 5).toFixed(1)}" font-size="7" fill="#3ddc84" text-anchor="middle">${t('charts.tiltOptimum')} ${clamp(optTilt)}° · ${Math.round(max).toLocaleString()} kWh/kWp</text>` +
    ticks + `</svg>`;
}

// Annual yield of each year since 2001 with the P50 and P90 lines; years below
// P90 are drawn red. Needs the year-by-year series from NASA POWER.
function chartYearlyYield(v) {
  if (!v) return `<div class="chart-empty">${t('charts.yearlyNeedsData')}</div>`;
  const w = 260, h = 84, padL = 6, padR = 30, padT = 6, padB = 14;
  const values = v.years.map(y => y.annual);
  const lo = Math.min(...values, v.p90) * 0.97, hi = Math.max(...values) * 1.01;
  const y = (val) => padT + (1 - (val - lo) / (hi - lo)) * (h - padT - padB);
  const bw = (w - padL - padR) / values.length;
  const bars = v.years.map((yr, i) => {
    const top = y(yr.annual);
    const fill = yr.annual < v.p90 ? '#ff5252' : '#f0c040';
    return `<rect x="${(padL + i * bw).toFixed(1)}" y="${top.toFixed(1)}" width="${Math.max(1, bw * 0.7).toFixed(1)}" ` +
      `height="${(h - padB - top).toFixed(1)}" fill="${fill}"/>`;
  }).join('');
  const line = (val, color, name) =>
    `<line x1="${padL}" x2="${w - padR}" y1="${y(val).toFixed(1)}" y2="${y(val).toFixed(1)}" stroke="${color}" stroke-width="1" stroke-dasharray="3 2"/>` +
    `<text x="${w - padR + 3}" y="${(y(val) + 2.5).toFixed(1)}" font-size="7" fill="${color}">${name} ${val}</text>`;
  const ticks = [0, Math.floor((values.length - 1) / 2), values.length - 1].map(i =>
    `<text x="${(padL + i * bw + bw * 0.35).toFixed(1)}" y="${h - 3}" font-size="7" fill="#838c90" text-anchor="middle">${v.years[i].year}</text>`).join('');
  const label = t('aria.yearly', { values: v.years.map(yr => `${yr.year} ${yr.annual}`).join(', '), p50: v.p50, p90: v.p90 });
  return `<svg class="site-chart-svg" viewBox="0 0 ${w} ${h}"${imgRole(label)}>${bars}` +
    line(v.p50, '#e8eaeb', 'P50') + line(v.p90, '#ff5252', 'P90') + ticks + `</svg>` +
    `<div class="bar-chart-legend"><span><i style="background:#ff5252"></i>${t('charts.yearlyBelowP90')}</span></div>`;
}

// Skyline (grey) and the sun's path on 21 June and 21 December, compass on the
// x axis centred on the equator-facing direction. Without a computed horizon only
// the sun paths are drawn, over an open horizon.
function chartHorizon(horizon, lat) {
  const w = 260, h = 90, padL = 6, padR = 6, padT = 6, padB = 14;
  const centre = lat >= 0 ? 180 : 0;
  const x = (az) => padL + (((az - centre + 540) % 360) / 360) * (w - padL - padR);
  const paths = [[172, '#f0c040', '21 Jun'], [355, '#5ab0ff', '21 Dec']].map(([n, color, name]) => ({ path: SolarModel.sunPath(lat, n), color, name }));
  const top = Math.min(90, Math.max(30, ...paths.flatMap(p => p.path.map(s => s.elevation)), ...(horizon || [0])) + 5);
  const y = (el) => padT + (1 - el / top) * (h - padT - padB);
  let skyline = '';
  if (horizon) {
    // Walk the compass from the left edge (opposite the centre) so the polygon does not wrap.
    const step = 360 / horizon.length, pts = [];
    for (let k = 0; k <= horizon.length; k++) {
      const az = (centre + 180 + k * step) % 360;
      pts.push(`${(k === horizon.length ? w - padR : x(az)).toFixed(1)},${y(SolarModel.horizonAt(horizon, az)).toFixed(1)}`);
    }
    skyline = `<polygon points="${padL},${y(0)} ${pts.join(' ')} ${w - padR},${y(0)}" fill="#838c90" fill-opacity="0.55"/>`;
  }
  const sun = paths.map(({ path, color }) => {
    // Break the line where it crosses the chart's edge (only near the poles).
    const segs = [[]];
    path.forEach((s, i) => {
      if (i && Math.abs(x(s.compassAz) - x(path[i - 1].compassAz)) > (w - padL - padR) / 2) segs.push([]);
      segs.at(-1).push(`${x(s.compassAz).toFixed(1)},${y(s.elevation).toFixed(1)}`);
    });
    return segs.filter(sg => sg.length > 1).map(sg => `<polyline points="${sg.join(' ')}" fill="none" stroke="${color}" stroke-width="1.2"/>`).join('');
  }).join('');
  const ticks = [['N', 0], ['E', 90], ['S', 180], ['W', 270]].map(([name, az]) =>
    `<text x="${x(az).toFixed(1)}" y="${h - 3}" font-size="7" fill="#838c90" text-anchor="middle">${name}</text>`).join(''); // same letters as the compass chart
  const maxH = horizon ? Math.max(...horizon) : 0;
  const label = horizon ? t('aria.horizon', { max: maxH.toFixed(1) }) : t('aria.horizonOpen');
  return `<svg class="site-chart-svg" viewBox="0 0 ${w} ${h}"${imgRole(label)}>` +
    `<line x1="${padL}" x2="${w - padR}" y1="${y(0)}" y2="${y(0)}" stroke="#2c3438"/>${skyline}${sun}${ticks}</svg>` +
    `<div class="bar-chart-legend">${paths.map(p => `<span><i style="background:${p.color}"></i>${p.name}</span>`).join('')}` +
    (horizon ? `<span><i style="background:#838c90"></i>${t('charts.horizonSkyline')}</span>` : '') + `</div>`;
}

function renderHorizonStatus(stats) {
  const el = document.getElementById('horizon-status');
  if (!stats.horizon) { el.textContent = t('horizon.open'); return; }
  el.textContent = stats.horizonLossPct == null
    ? t('horizon.computed')
    : t('horizon.loss', { pct: stats.horizonLossPct.toFixed(1), max: Math.max(...stats.horizon).toFixed(1) });
}

function renderRowShadeStatus(stats) {
  const r = stats.rowShading;
  document.getElementById('row-shade-status').textContent = r
    ? t('rows.loss', { pct: r.lossPct.toLocaleString(), gcr: r.gcr.toFixed(2), light: r.lightLossPct.toLocaleString() }) +
      (r.gradePct == null ? '' : t('rows.grade', {
        grade: (r.gradePct >= 0 ? '+' : '−') + Math.abs(r.gradePct).toFixed(1), flat: r.flatLossPct.toLocaleString(),
      }))
    : t('rows.none');
}

// The soiling setting's summary (issue #89): the class, and with the setting on the loss at
// the array's tilt, below 15° and 5°, and for a tracker, in %; null before the precipitation.
function soilingSummary(mode, koppen, tilt) {
  if (!koppen) return null;
  const pct = (deg) => {
    const L = SolarModel.soilingLoss(koppen, deg);
    return L == null ? null : Math.round(L * 1000) / 10;
  };
  return {
    mode, koppen, tilt: tilt == null ? null : Math.round(tilt),
    pct: tilt == null ? null : pct(tilt), low: pct(10), lowest: pct(0), tracker: pct(SolarModel.TRACKER_SOILING_TILT),
  };
}

function renderGridStatus(stats) {
  const el = document.getElementById('grid-status');
  const entry = stats.gridMw != null ? hourlyFor(stats.centerLat, stats.centerLon) : null;
  const c = stats.clipping;
  el.textContent = stats.gridMw == null ? t('grid.off')
    : entry === 'error' ? t('grid.error')
    : !entry || entry === 'loading' ? t('grid.loading')
    : !c ? t('grid.waiting')
    : t('grid.loss', {
      ratio: c.ratio.toFixed(2), mwp: (stats.capacity.kWp / 1000).toFixed(2), mw: c.mw.toLocaleString(),
      pct: c.pct.toLocaleString(), year: c.year,
    }) + (stats.bifacial?.clipping ? t('grid.bifacial', { pct: stats.bifacial.clipping.pct.toLocaleString() }) : '') +
    (stats.tracker?.clipping
      ? t(stats.tracker.bifacial?.clipping ? 'grid.trackerBifacial' : 'grid.tracker', {
        ratio: stats.tracker.clipping.ratio.toFixed(2), mwp: (stats.tracker.capacity.kWp / 1000).toFixed(2),
        pct: stats.tracker.clipping.pct.toLocaleString(), bpct: stats.tracker.bifacial?.clipping?.pct.toLocaleString(),
      })
      : '');
}

function renderSoilingStatus(stats) {
  const s = stats.soiling, fmt = (v) => v.toLocaleString();
  document.getElementById('soiling-status').textContent = !s ? t('soiling.waiting')
    : s.mode === 'fixed' ? t('soiling.fixed', { koppen: s.koppen })
    : s.low == null ? t('soiling.polar', { koppen: s.koppen })
    : s.pct == null ? t('soiling.waiting')
    : t('soiling.loss', { koppen: s.koppen, pct: fmt(s.pct), tilt: s.tilt, low: fmt(s.low), lowest: fmt(s.lowest), tracker: fmt(s.tracker) });
}

function renderSnowStatus(stats) {
  const el = document.getElementById('snow-status');
  const entry = stats.snowEdge != null ? snowSeries.get(stats.centerLat, stats.centerLon) : null;
  const s = stats.snow;
  el.textContent = stats.snowEdge == null ? t('snow.off')
    : entry === 'error' ? t('snow.error')
    : !entry || entry === 'loading' ? t('snow.loading')
    : !s ? t('snow.waiting')
    : s.events === 0 ? t('snow.none', { first: s.first, last: s.last })
    : t('snow.loss', {
      pct: s.lossPct.toLocaleString(), first: s.first, last: s.last,
      worstYear: s.worst ? s.worst.year : '—', worst: s.worst ? s.worst.pct.toLocaleString() : '—',
      tracker: s.trackerLossPct.toLocaleString(),
    });
}

function renderCharts(stats) {
  document.getElementById('chart-rating').innerHTML = chartRatingBar(stats.counts);
  document.getElementById('chart-elevation').innerHTML = chartLineProfile(currentData.map(p => p.elevation).filter(v => v != null));
  document.getElementById('chart-slope').innerHTML = chartBars(
    currentData.map(p => p.slope ?? 0),
    stats.ratings.map(r => r === 'good' ? '#3ddc84' : r === 'mid' ? '#f0c040' : '#ff5252'),
  );
  document.getElementById('chart-compass').innerHTML = chartCompass(stats.avgAz, stats.facingAz);
  document.getElementById('chart-seasonal').innerHTML = chartSeasonalBars(stats.seasonal);
  document.getElementById('chart-tilt').innerHTML = chartTiltCurve(stats.tiltCurve, stats.optTilt, stats.avgSlope);
  document.getElementById('chart-yearly').innerHTML = chartYearlyYield(stats.variability);
  document.getElementById('chart-horizon').innerHTML = chartHorizon(stats.horizon, stats.centerLat);
  renderHorizonStatus(stats);
  renderSnowStatus(stats);
  renderSoilingStatus(stats);
  renderGridStatus(stats);
  renderRowShadeStatus(stats);
}

// CSV parsing lives in csv.js (window.SurveyCSV), with its own tests.

// ─── Downloads ────────────────────────────────────────────

function downloadBlob(blob, filename) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

// ─── Render data to map + sidebar ────────────────────────

function renderData(data, opts = {}) {
  const isNewDataset = opts.resetAI !== false;
  currentData = data;
  saveLastSession(data);

  if (isNewDataset) {
    conversation = [];
    lastAiText = '';
    document.getElementById('copy-report-btn').style.display = 'none';
    document.getElementById('ai-followup').style.display = 'none';
  }
  if (conversation.length === 0) {
    resetAiPanel(t('ai.pointsLoaded', { n: data.length }));
  }

  document.getElementById('map-empty').classList.add('hidden');
  document.getElementById('map-overlay').style.display = 'flex';
  document.getElementById('map-view-toggle').style.display = 'flex';
  document.getElementById('stats-section').style.display = 'block';
  document.getElementById('charts-section').style.display = 'block';
  document.getElementById('table-section').style.display = 'block';
  document.getElementById('analyze-btn').disabled = false;
  document.getElementById('save-history-btn').disabled = false;
  document.getElementById('export-csv-btn').style.display = '';
  document.getElementById('export-geojson-btn').style.display = '';
  document.getElementById('export-pdf-btn').style.display = '';
  document.getElementById('share-link-btn').style.display = '';
  document.getElementById('clear-btn').style.display = '';

  if (markerLayer)   { map.removeLayer(markerLayer);   markerLayer = null; }
  if (heatLayer)     { map.removeLayer(heatLayer);     heatLayer = null; }
  if (boundaryLayer) { map.removeLayer(boundaryLayer); boundaryLayer = null; }

  const stats = computeSiteStats(data);

  const useCluster = data.length > CLUSTER_THRESHOLD;
  markerLayer = useCluster
    ? L.markerClusterGroup({
        maxClusterRadius: 60,
        iconCreateFunction: (cluster) => L.divIcon({
          html: `<div class="marker-cluster-custom" style="width:${Math.min(34 + cluster.getChildCount(), 64)}px;height:${Math.min(34 + cluster.getChildCount(), 64)}px">${cluster.getChildCount()}</div>`,
          className: '',
          iconSize: null,
        }),
      })
    : L.layerGroup();

  const bounds = [];
  data.forEach((pt, i) => {
    const rating = stats.ratings[i];
    const color  = rating === 'good' ? '#3ddc84' : rating === 'mid' ? '#f0c040' : '#ff5252';

    const icon = L.divIcon({
      className: '',
      html: `<div style="width:12px;height:12px;background:${color};transform:rotate(45deg);border:1px solid rgba(0,0,0,0.5);box-shadow:0 0 8px ${color}44"></div>`,
      iconSize: [12, 12],
      iconAnchor: [6, 6],
    });

    // Popup built with DOM to avoid innerHTML with user data
    const popup = document.createElement('div');
    popup.style.cssText = 'font-family:monospace;font-size:11px;line-height:1.8;color:#e8eaeb;background:#111518;padding:4px';
    const title = document.createElement('b');
    title.style.color = '#f0c040';
    title.textContent = `Point #${i + 1}`;
    popup.appendChild(title);
    [
      `LAT: ${pt.lat.toFixed(5)}`,
      `LON: ${pt.lon.toFixed(5)}`,
      `ELEVATION: ${pt.elevation ?? '—'} m`,
      `SLOPE: ${pt.slope ?? '—'}°`,
      `AZIMUTH: ${pt.azimuth ?? '—'}°`,
    ].forEach(line => {
      popup.appendChild(document.createElement('br'));
      popup.appendChild(document.createTextNode(line));
    });
    popup.appendChild(document.createElement('br'));
    const ratingNode = document.createElement('span');
    ratingNode.style.color = color;
    ratingNode.textContent = `RATING: ${rating.toUpperCase()}`;
    popup.appendChild(ratingNode);
    if (stats.shadingFlags[i]) {
      popup.appendChild(document.createElement('br'));
      const s = document.createElement('span');
      s.style.color = '#e07b20';
      s.textContent = '◐ Possible shading risk';
      popup.appendChild(s);
    }
    if (stats.outlierFlags[i]) {
      popup.appendChild(document.createElement('br'));
      const o = document.createElement('span');
      o.style.color = '#ff5252';
      o.textContent = '⚠ Elevation outlier';
      popup.appendChild(o);
    }

    // title gives the keyboard-focusable marker (role="button") an accessible name.
    const marker = L.marker([pt.lat, pt.lon], { icon, title: t('aria.marker', { n: i + 1, rating: t('rating.' + rating) }) })
      .bindPopup(popup);
    markerLayer.addLayer(marker);
    bounds.push([pt.lat, pt.lon]);
  });

  if (currentMapView === 'heatmap') {
    heatLayer = L.heatLayer(data.map(p => [p.lat, p.lon, 1]), { radius: 25, blur: 20, maxZoom: 17 }).addTo(map);
  } else {
    markerLayer.addTo(map);
  }

  if (bounds.length > 1) map.fitBounds(bounds, { padding: [40, 40] });
  else if (bounds.length === 1) map.setView(bounds[0], 17);

  if (stats.hull.length >= 3) {
    boundaryLayer = L.polygon(stats.hull.map(([lon, lat]) => [lat, lon]), {
      color: '#f0c040',
      weight: 1.5,
      dashArray: '4 4',
      fillColor: '#f0c040',
      fillOpacity: 0.06,
    }).addTo(map);
  }

  // Table — textContent only, no innerHTML; capped for very large datasets.
  const tbody = document.getElementById('table-body');
  tbody.innerHTML = '';
  const shownCount = Math.min(data.length, TABLE_ROW_CAP);
  for (let i = 0; i < shownCount; i++) {
    const pt = data[i];
    const rating = stats.ratings[i];
    const tr = tbody.insertRow();
    [i + 1, pt.lat.toFixed(4), pt.lon.toFixed(4), pt.elevation ?? '—', pt.slope ?? '—', pt.azimuth ?? '—']
      .forEach(val => { tr.insertCell().textContent = val; });
    const ratingCell = tr.insertCell();
    const tag = document.createElement('span');
    tag.className = `tag tag-${rating}`;
    tag.textContent = rating;
    ratingCell.appendChild(tag);

    const flagsCell = tr.insertCell();
    if (stats.shadingFlags[i]) {
      const s = document.createElement('span');
      s.className = 'flag-icon flag-shading';
      s.title = 'Possible shading risk (heuristic)';
      s.textContent = '◐';
      flagsCell.appendChild(s);
    }
    if (stats.outlierFlags[i]) {
      const o = document.createElement('span');
      o.className = 'flag-icon flag-outlier';
      o.title = 'Statistical elevation outlier';
      o.textContent = '⚠';
      flagsCell.appendChild(o);
    }
  }
  const truncNote = document.getElementById('table-truncated-note');
  if (data.length > TABLE_ROW_CAP) {
    truncNote.style.display = 'block';
    truncNote.textContent = t('table.truncated', { shown: TABLE_ROW_CAP, total: data.length });
  } else {
    truncNote.style.display = 'none';
  }

  renderStats(data, stats);

  // Fetch satellite irradiance for this site; re-render the numbers when it arrives.
  // Re-render whatever is shown by then: the same site may have been reloaded as
  // a new array while the request was in flight, and its later ensure() call
  // returned early, so this is the only update it gets.
  const rerender = () => {
    if (currentData.length) renderStats(currentData, computeSiteStats(currentData));
  };
  climatology.ensure(stats.centerLat, stats.centerLon, rerender);
  yearlySeries.ensure(stats.centerLat, stats.centerLon, rerender);
  if (currentSnowEdge() != null) snowSeries.ensure(stats.centerLat, stats.centerLon, rerender);
  if (currentGridMw() != null || currentConnectionCost() != null) ensureHourly(stats.centerLat, stats.centerLon, rerender);
  ensureMarket(stats.centerLat, stats.centerLon, rerender);
}

// Everything that depends on the yield model, so it can refresh on its own.
function renderStats(data, stats) {
  document.getElementById('stat-points').textContent    = data.length;
  document.getElementById('stat-avg-slope').textContent = stats.avgSlope != null ? stats.avgSlope.toFixed(1) : '—';
  document.getElementById('stat-avg-az').textContent    = stats.avgAz    != null ? Math.round(stats.avgAz) % 360 : '—';
  document.getElementById('stat-avg-elev').textContent  = stats.avgElev  != null ? stats.avgElev.toFixed(0)  : '—';
  document.getElementById('stat-area').textContent      = stats.area > 0 ? stats.area.toLocaleString() : '—';
  document.getElementById('stat-rows').textContent      = stats.rows ?? '—';
  const ter = stats.terrain, signed = (x) => `${x >= 0 ? '+' : '−'}${Math.abs(x).toFixed(1)}%`;
  document.getElementById('stat-terrain').textContent = ter
    ? `${ter.slopeDeg.toFixed(1)}° · ${ter.aspectDeg == null ? '—' : Math.round(ter.aspectDeg) % 360 + '°'} · ` +
      `${signed(ter.gradeNorthPct)} / ${signed(ter.gradeEastPct)}`
    : '—';
  document.getElementById('stat-terrain-card').title = ter
    ? t('stat.terrainTitle', {
      n: ter.n, slope: ter.slopeDeg.toFixed(1), aspect: ter.aspectDeg == null ? '—' : Math.round(ter.aspectDeg) % 360,
      north: ter.gradeNorthPct.toFixed(1), east: ter.gradeEastPct.toFixed(1), rms: ter.rmsM.toFixed(2),
    })
    : t('stat.terrainNone');

  const v = stats.variability;
  document.getElementById('stat-p90').textContent = v ? `${v.p50.toLocaleString()} / ${v.p90Year.toLocaleString()}` : '—';
  document.getElementById('stat-p90-label').textContent = v ? t('stat.p90Years', { first: v.first, last: v.last }) : t('stat.p90');
  document.getElementById('stat-p90-card').title = v
    ? t('stat.p90Title', {
      first: v.first, last: v.last, cov: v.covPct, est: v.estimatePct, emp: v.p90Empirical.toLocaleString(),
      weather: v.p90.toLocaleString(), longTerm: v.p90LongTerm.toLocaleString(),
    }) + t('stat.p90Losses', {
      soil: v.budget.soilingPct, avail: v.budget.availabilityPct, rate: v.budget.degradationRatePct,
      deg: v.budget.degradationLongTermPct, year: v.budget.yearPct, long: v.budget.longTermPct,
      noLossYear: v.p90YearNoLoss.toLocaleString(), noLossLong: v.p90LongTermNoLoss.toLocaleString(),
    })
    : '';

  const bf = stats.bifacial;
  document.getElementById('stat-bifacial').textContent = bf
    ? `${bf.yield.toLocaleString()} · ${bf.gainPct >= 0 ? '+' : ''}${bf.gainPct.toLocaleString()}%`
    : '—';
  document.getElementById('stat-bifacial-card').title = bf
    ? t('stat.bifacialTitle', {
      rear: bf.rear.toLocaleString(), ratio: bf.ratioPct.toLocaleString(), albedo: bf.albedo, bf: bf.bifaciality,
      loss: bf.rearLossPct, gcr: bf.gcr.toFixed(2), tilt: bf.tilt.toFixed(0),
    }) + t('stat.bifacialAlbedo', {
      rear: bf.albedoStep.rear.toLocaleString(), gain: (bf.albedoStep.gainPts >= 0 ? '+' : '') + bf.albedoStep.gainPts.toLocaleString(),
    }) + (bf.variability && v ? t('stat.bifacialP90', {
      p50: bf.variability.p50.toLocaleString(), p90: bf.variability.p90Year.toLocaleString(), first: v.first, last: v.last,
    }) : '')
    : t('stat.bifacialOff');

  const tr = stats.tracker;
  const trCap = tr && tr.capacity;
  document.getElementById('stat-tracker').textContent = tr
    ? `${tr.yield.toLocaleString()} · ${tr.gainPct >= 0 ? '+' : ''}${tr.gainPct.toLocaleString()}%` +
      (trCap ? ` · ${mwpLabel(trCap.kWp)} MWp · ${Math.round(trCap.mwh).toLocaleString()}` +
        (trCap.mwhP90 != null ? ` / ${Math.round(trCap.mwhP90).toLocaleString()}` : '') + ' MWh' : '')
    : '—';
  document.getElementById('stat-tracker-card').title = tr
    ? t('stat.trackerTitle', {
      gcr: tr.gcr.toFixed(2), limit: tr.limit == null ? t('stat.trackerNoLimit') : t('stat.trackerLimit', { limit: tr.limit }),
      loss: tr.backtrackingLossPct.toLocaleString(), ideal: tr.idealYield.toLocaleString(),
      tilt: stats.optTilt.toFixed(0), fixed: stats.optimalYield.toLocaleString(), unc: tr.uncertaintyPct,
      area: trCap ? (stats.area / 10000).toLocaleString(undefined, { maximumFractionDigits: 1 }) : '—',
      share: trCap ? Math.round(trCap.usableShare * 100) : '—',
      eff: trCap ? (trCap.moduleEfficiency * 100).toLocaleString(undefined, { maximumFractionDigits: 1 }) : '—',
      kwp: trCap ? Math.round(trCap.kWp).toLocaleString() : '—', haPerMWp: trCap && trCap.haPerMWp ? trCap.haPerMWp.toFixed(2) : '—',
    }) + (tr.variability && v ? t('stat.trackerP90', {
      first: v.first, last: v.last, p50: tr.variability.p50.toLocaleString(), p90: tr.variability.p90Year.toLocaleString(),
      cov: tr.variability.covPct, est: tr.uncertaintyPct,
    }) : '') + (tr.bifacial ? t('stat.trackerBifacial', {
      bf: tr.bifacial.bifaciality, yield: tr.bifacial.yield.toLocaleString(), gain: tr.bifacial.gainPct.toLocaleString(),
      rear: tr.bifacial.rear.toLocaleString(), ratio: tr.bifacial.ratioPct.toLocaleString(),
    }) + (tr.bifacial.vsFixedPct != null ? t('stat.trackerBifacialVsFixed', {
      pct: (tr.bifacial.vsFixedPct >= 0 ? '+' : '') + tr.bifacial.vsFixedPct.toLocaleString(),
    }) : '') + (tr.bifacial.variability ? t('stat.trackerBifacialP90', {
      p50: tr.bifacial.variability.p50.toLocaleString(), p90: tr.bifacial.variability.p90Year.toLocaleString(),
    }) : '') : '')
    : '';

  const rowsCard = document.getElementById('stat-rows-card');
  rowsCard.title = stats.spacing
    ? `Row spacing ~${stats.spacing.toFixed(1)} m (avoids self-shading near winter-solstice noon${stats.terrain ? ', on the surveyed north–south grade' : ', on flat ground'}; assumes ${PANEL_ROW_HEIGHT_M} m panel height) — rough estimate`
    : '';

  const cap = stats.capacity;
  const fmt1 = (v) => v.toLocaleString(undefined, { maximumFractionDigits: 1 });
  document.getElementById('stat-capacity').textContent = cap
    ? `${mwpLabel(cap.kWp)} MWp · ${Math.round(cap.mwhP50).toLocaleString()}` +
      (cap.mwhP90 != null ? ` / ${Math.round(cap.mwhP90).toLocaleString()}` : '') + ' MWh'
    : '—';
  document.getElementById('stat-capacity-card').title = cap
    ? t('stat.capacityTitle', {
      area: fmt1(stats.area / 10000), share: Math.round(cap.usableShare * 100), gcr: cap.gcr.toFixed(2),
      tilt: cap.tilt.toFixed(0), eff: fmt1(cap.moduleEfficiency * 100), kwp: Math.round(cap.kWp).toLocaleString(),
      haPerMWp: cap.haPerMWp.toFixed(2), p50: cap.p50PerKwp.toLocaleString(), p90: cap.p90PerKwp != null ? cap.p90PerKwp.toLocaleString() : '—',
    }) + ' ' + (cap.gradePct == null ? t('stat.capacityFlat') : t('stat.capacityGrade', {
      grade: (cap.gradePct >= 0 ? '+' : '−') + Math.abs(cap.gradePct).toFixed(1),
      flatGcr: cap.flatGcr.toFixed(2), flatKwp: Math.round(cap.flatKWp).toLocaleString(),
    })) + (bf?.mwhP50 != null ? t('stat.capacityBifacial', {
      p50: Math.round(bf.mwhP50).toLocaleString(), p90: bf.mwhP90 != null ? Math.round(bf.mwhP90).toLocaleString() : '—',
    }) : '')
    : (stats.area > 0 ? t(stats.noRowsFromSlope ? 'stat.capacitySlope' : 'stat.capacityPolar') : '');

  const benchEl = document.getElementById('stat-benchmark');
  benchEl.textContent = (stats.benchmarkPct > 0 ? '+' : '') + stats.benchmarkPct + '%';
  // 0% means the surveyed orientation is already optimal for this climate.
  benchEl.style.color = stats.benchmarkPct >= -5 ? 'var(--green)' : stats.benchmarkPct >= -15 ? 'var(--accent)' : 'var(--red)';

  document.getElementById('badge-site').textContent = (data === DEMO_DATA)
    ? t('demo.siteLabel')
    : formatLatLon(stats.centerLat, stats.centerLon);
  document.getElementById('badge-tilt').textContent   = stats.optTilt.toFixed(0) + '°';
  document.getElementById('badge-facing').textContent = stats.facing === 'S' ? t('facing.south') : t('facing.north');
  document.getElementById('badge-yield').textContent  = stats.yieldEst.toLocaleString() + ' kWh/kWp/yr';
  const retrieved = stats.climFetchedAt && formatRetrievedDate(stats.climFetchedAt);
  document.getElementById('badge-source').textContent = yieldSourceLabel(stats) +
    (retrieved ? ' · ' + t('source.retrieved', { date: retrieved }) : '');
  document.getElementById('point-count').textContent  = t('header.pointsLoaded', { n: data.length });

  renderEconomics(stats.economics, stats.capacity, stats.tracker?.capacity ?? null);
  renderCharts(stats);
}

// Per-kWp economics as a small table, P50 next to P90, and the whole site's totals
// (per kWp × the site's kWp, issue #45). Only numbers and the sanitised 3-letter
// currency code are interpolated.
function renderEconomics(econ, capacity = null, trackerCapacity = null) {
  const el = document.getElementById('econ-results');
  if (!econ) {
    el.innerHTML = `<div class="key-note">${t('econ.missing')}</div>`;
    return;
  }
  const cur = econ.inputs.currency.replace(/[^A-Z]/g, '');
  const locale = currentLang === 'pl' ? 'pl-PL' : 'en-GB';
  const money = (v, digits = 0) => v.toLocaleString(locale, { maximumFractionDigits: digits, minimumFractionDigits: digits }) + (cur ? ' ' + cur : '');
  const lcoeDigits = econ.p50.lcoe < 1 ? 3 : 2;
  // Columns: fixed array at P50 (and 10-year P90), then the tracker at its P50 (issue #55),
  // each with the capacity of its own layout for the whole-site rows.
  const tr = econ.tracker, bf = econ.bifacial;
  // Bifacial modules (issue #69) sit on the fixed rows, so they share the fixed capacity.
  const bfCapex = bf?.p50.priced ? econ.inputs.capex + econ.inputs.bifacialExtraCapex : null;
  const cols = [
    { ...econ.p50, head: 'P50', capex: econ.inputs.capex, kWp: capacity?.kWp },
    ...(econ.p90 ? [{ ...econ.p90, head: 'P90', capex: econ.inputs.capex, kWp: capacity?.kWp }] : []),
    ...(bf ? [{ ...bf.p50, head: t('econ.bifacialCol', { p: 'P50' }), capex: bfCapex, kWp: capacity?.kWp }] : []),
    ...(bf?.p90 ? [{ ...bf.p90, head: t('econ.bifacialCol', { p: 'P90' }), capex: bfCapex, kWp: capacity?.kWp }] : []),
    ...(tr ? [{ ...tr, head: t(tr.bifacial ? 'econ.trackerBifacialCol' : 'econ.trackerCol', { p: 'P50' }), capex: tr.priced ? econ.inputs.capex + tr.extraCapex : null, kWp: trackerCapacity?.kWp }] : []),
    ...(tr?.p90 ? [{ ...tr.p90, head: t(tr.bifacial ? 'econ.trackerBifacialCol' : 'econ.trackerCol', { p: 'P90' }), capex: tr.priced ? econ.inputs.capex + tr.extraCapex : null, kWp: trackerCapacity?.kWp }] : []),
  ];
  const priced = (c) => c.npv != null; // the tracker without an extra investment has no NPV
  const cell = (c, fn) => (priced(c) ? fn(c) : '—');
  const row = (label, fn) => `<tr><td>${label}</td>${cols.map(c => `<td>${fn(c)}</td>`).join('')}</tr>`;
  const npvLabel = t('econ.npv', { rate: +(econ.inputs.rate * 100).toFixed(2) });
  const site = (c, fn) => (c.kWp ? fn(c) : '—');
  const siteMwp = [capacity, trackerCapacity].filter(Boolean).map(x => (x.kWp / 1000).toFixed(2));
  el.innerHTML =
    `<table class="data-table"><thead><tr><th>${t('econ.perKwp')}</th>${cols.map(c => `<th>${c.head}</th>`).join('')}</tr></thead><tbody>` +
    row(t('econ.yield'), c => Math.round(c.yieldKwh).toLocaleString(locale) + ' kWh') +
    row(t('econ.revenue'), c => money(c.firstYearRevenue)) +
    row(t('econ.lcoe'), c => cell(c, c => money(c.lcoe, lcoeDigits) + '/kWh')) +
    row(t('econ.payback'), c => cell(c, c => (c.payback == null ? t('econ.never') : t('econ.years', { n: c.payback.toFixed(1) })))) +
    row(npvLabel, c => cell(c, c => money(c.npv))) +
    row(t('econ.irr'), c => cell(c, c => (c.irr == null ? '—' : (c.irr * 100).toFixed(1) + '%'))) +
    (tr
      ? `<tr><td>${t(tr.bifacial ? 'econ.breakEvenBifacial' : 'econ.breakEven')}</td><td colspan="${cols.length}">` +
        [tr, tr.p90].filter(Boolean).map((x, i) =>
          `${tr.p90 ? (i ? 'P90: ' : 'P50: ') : ''}${t(x.breakEven >= 0 ? 'econ.breakEvenUpTo' : 'econ.breakEvenNever', { v: money(Math.abs(x.breakEven)) })}`).join('; ') +
        `</td></tr>`
      : '') +
    (bf
      ? `<tr><td>${t('econ.bifacialBreakEven')}</td><td colspan="${cols.length}">` +
        [bf.p50, bf.p90].filter(Boolean).map((x, i) =>
          `${i ? 'P90' : 'P50'}: ${t(x.breakEven >= 0 ? 'econ.breakEvenUpTo' : 'econ.breakEvenNever', { v: money(Math.abs(x.breakEven)) })}`).join('; ') +
        `</td></tr>`
      : '') +
    (capacity || trackerCapacity
      ? `<tr><th colspan="${cols.length + 1}">${t('econ.site', { mwp: siteMwp.join(' / ') })}</th></tr>` +
        row(t('econ.investment'), c => site(c, c => (c.capex == null ? '—' : money(c.capex * c.kWp)))) +
        row(t('econ.yield'), c => site(c, c => Math.round(c.yieldKwh * c.kWp / 1000).toLocaleString(locale) + ' MWh')) +
        row(t('econ.revenue'), c => site(c, c => money(c.firstYearRevenue * c.kWp))) +
        row(npvLabel, c => site(c, c => cell(c, c => money(c.npv * c.kWp))))
      : '') +
    `</tbody></table>` +
    `<div class="key-note">${t('econ.resultNote', { years: econ.inputs.lifetime, deg: +(econ.inputs.degradation * 100).toFixed(2) })}` +
    (tr ? ' ' + t('econ.trackerNote') : '') + (tr?.bifacial ? ' ' + t('econ.trackerBifacialNote') : '') +
    (bf ? ' ' + t('econ.bifacialNote') : '') + `</div>` +
    (econ.connection ? connectionBlock(econ.connection, econ.inputs, money, locale) : '') +
    (econ.market ? marketBlock(econ.market, npvLabel, money, locale) : '') +
    (econ.density ? densityBlock(econ.density, econ.inputs, money, lcoeDigits, locale) : '');
}

// Market value (issue #107): the value factor and what it does to the economics, at a flat price,
// at the market's value and switched off below zero.
function marketBlock(m, npvLabel, money, locale) {
  const head = `<h4 class="econ-subhead">${t('econ.marketHead', { year: m.year })}</h4>`;
  if (m.status) return head + `<div class="key-note">${t('econ.market_' + m.status, { year: m.year })}</div>`;
  const pct = (s) => (Math.round(s * 1000) / 10).toLocaleString(locale) + '%';
  const eur = (v) => v.toLocaleString(locale, { maximumFractionDigits: 1, minimumFractionDigits: 1 });
  const f2 = (v) => v.toLocaleString(locale, { maximumFractionDigits: 2, minimumFractionDigits: 2 });
  const cols = [
    { head: t('econ.marketFlat'), factor: 1, ...m.flat },
    { head: t('econ.marketValue'), factor: m.valueFactor, ...m.atMarket },
    { head: t('econ.marketStopped'), factor: m.stopped.stopFactor, ...m.stopped },
  ];
  const row = (label, fn) => `<tr><td>${label}</td>${cols.map(c => `<td>${fn(c)}</td>`).join('')}</tr>`;
  return head +
    `<div class="key-note">${t('econ.marketSummary', {
      vf: f2(m.valueFactor), captured: eur(m.captured), mean: eur(m.mean), hours: m.negativeHours.toLocaleString(locale),
      neg: pct(m.negativeShare), gain: pct(m.stopped.revenue / m.revenue - 1), lost: pct(1 - m.stopped.kwh / m.kwh),
    })}</div>` +
    `<table class="data-table"><thead><tr><th>${t('econ.perKwp')}</th>${cols.map(c => `<th>${c.head}</th>`).join('')}</tr></thead><tbody>` +
    row(t('econ.marketFactor'), c => f2(c.factor)) +
    row(t('econ.revenue'), c => money(c.firstYearRevenue)) +
    row(t('econ.payback'), c => (c.payback == null ? t('econ.never') : t('econ.years', { n: c.payback.toFixed(1) }))) +
    row(npvLabel, c => money(c.npv)) +
    row(t('econ.irr'), c => (c.irr == null ? '—' : (c.irr * 100).toFixed(1) + '%')) +
    `</tbody></table>` +
    // The tracker and bifacial comparisons at market value (issue #109).
    (m.comparisons.length
      ? `<table class="data-table"><thead><tr>${t('econ.marketCompareCols').split('|').map(h => `<th>${h}</th>`).join('')}</tr></thead><tbody>` +
        m.comparisons.map(c => {
          const be = (v) => t(v >= 0 ? 'econ.breakEvenUpTo' : 'econ.breakEvenNever', { v: money(Math.abs(v)) });
          return `<tr><td>${t('econ.marketCompare_' + c.key)}</td><td>${f2(c.altFactor)} / ${f2(c.baseFactor)}</td><td>${be(c.flat)}</td><td>${be(c.market)}</td></tr>`;
        }).join('') + `</tbody></table>` +
        `<div class="key-note">${t('econ.marketCompareNote', { year: m.year })}${m.stop ? t('econ.marketStopOn') : ''}</div>`
      : '') +
    // The battery (issue #119).
    (m.battery
      ? (() => {
        const b = m.battery, n = (v, d = 0) => v.toLocaleString(locale, { maximumFractionDigits: d, minimumFractionDigits: d });
        const rows = [
          [t('econ.batteryExtra'), `${money(b.extraYear)}${b.siteKWp ? ` (${t('econ.batterySite')} ${money(b.extraYear * b.siteKWp)})` : ''}`],
          [t('econ.batteryCycles'), n(b.cycles)],
          [t('econ.batteryVf'), `${f2(b.valueFactorWithout)} → ${f2(b.valueFactorWith)}`],
          [t('econ.batteryBreakEven'), money(b.breakEvenPerKwh)],
          ...(b.npv != null ? [[t('econ.batteryNpv'), `${money(b.npv)}${b.siteKWp ? ` (${t('econ.batterySite')} ${money(b.npv * b.siteKWp)})` : ''}`]] : []),
        ];
        return `<h4 class="econ-subhead">${t('econ.batteryHead', { power: n(b.power, 2), hours: n(b.hours, 1), energy: n(b.energy, 2) })}</h4>` +
          `<table class="data-table"><tbody>${rows.map(([k, v]) => `<tr><td>${k}</td><td>${v}</td></tr>`).join('')}</tbody></table>` +
          `<div class="key-note">${t('econ.batteryNote', { year: m.year })}${m.stop ? t('econ.marketStopOn') : ''}${m.clipped ? ' ' + t('econ.batteryClipped') : ''}</div>`;
      })()
      : '') +
    `<div class="key-note">${t('econ.marketNote', { year: m.year })}${m.clipped ? ' ' + t('econ.marketClipped') : ''}</div>`;
}

// Grid connection size (issue #103): the best connection, the one set, and a few DC/AC steps.
function connectionBlock(c, inputs, money, locale) {
  const head = `<h4 class="econ-subhead">${t('econ.connHead')}</h4>`;
  if (c.status) return head + `<div class="key-note">${t(c.status === 'error' ? 'econ.connError' : 'econ.connWaiting')}</div>`;
  const pct = (s) => (Math.round(s * 1000) / 10).toLocaleString(locale) + '%';
  const r2 = (r) => r.toLocaleString(locale, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const mw = (v) => v.toLocaleString(locale, { maximumFractionDigits: 3 });
  const best = c.best, one = c.rows.find(r => r.ratio === 1);
  const shown = c.rows.filter(r => [1, 1.1, 1.2, 1.3, 1.4, 1.5, 1.75, 2].includes(r.ratio) || r === best);
  const row = (r) => {
    const cells = [r2(r.ratio), mw(r.mw), pct(r.share), money(r.siteNpv)];
    return `<tr>${cells.map(v => `<td>${r === best ? `<strong>${v}</strong>` : v}</td>`).join('')}</tr>`;
  };
  return head +
    `<div class="key-note">${t('econ.connSummary', {
      cost: money(inputs.connectionPerMw), mw: mw(best.mw), ratio: r2(best.ratio), pct: pct(best.share), npv: money(best.siteNpv),
      gain: money(best.siteNpv - one.siteNpv), npv1: money(one.siteNpv),
    })}${c.limit ? t('econ.connLimit', { mw: mw(c.limit.mw), ratio: r2(c.limit.ratio), npv: money(c.limit.siteNpv) }) : ''}` +
    // At market value (issue #113).
    `${c.marketBest ? t('econ.connMarket', {
      year: c.marketYear, mw: mw(c.marketBest.mw), ratio: r2(c.marketBest.ratio), pct: pct(c.marketBest.share),
      vf: c.marketBest.priceFactor.toLocaleString(locale, { minimumFractionDigits: 2, maximumFractionDigits: 2 }), flat: r2(best.ratio),
    }) + (c.marketStop ? t('econ.marketStopOn') : '') : ''}</div>` +
    `<table class="data-table"><thead><tr>${t('econ.connCols').split('|').map(h => `<th>${h}</th>`).join('')}</tr></thead><tbody>` +
    shown.map(row).join('') + `</tbody></table>` +
    // Each layout's own best connection (issue #111), the fixed array's first; at market value too (#113).
    (c.layouts.length
      ? `<table class="data-table"><thead><tr>${[...t('econ.connLayoutCols').split('|'), ...(c.marketBest ? [t('econ.connLayoutMarketCol')] : [])].map(h => `<th>${h}</th>`).join('')}</tr></thead><tbody>` +
        [{ key: 'fixed', kWp: c.kWp, best, marketBest: c.marketBest, priced: true }, ...c.layouts].map(l =>
          `<tr><td>${t('econ.connLayout_' + l.key)}</td><td>${(l.kWp / 1000).toFixed(2)}</td><td>${mw(l.best.mw)}</td>` +
          `<td>${r2(l.best.ratio)}</td><td>${pct(l.best.share)}</td><td>${l.priced ? money(l.best.siteNpv) : '—'}</td>` +
          (c.marketBest ? `<td>${l.marketBest ? r2(l.marketBest.ratio) : '—'}</td>` : '') + `</tr>`).join('') +
        `</tbody></table><div class="key-note">${t('econ.connLayoutNote')}</div>`
      : '') +
    `<div class="key-note">${t('econ.connNote', { year: c.year })}</div>`;
}

// Row density (issue #81): a summary, the rule and the two optima as a table, and LCOE and
// site NPV against GCR as two small charts (two measures, two scales: never one dual axis).
function densityBlock(d, inputs, money, lcoeDigits, locale) {
  const rule = d.rows.find(r => r.gcr === d.ruleGcr), lo = d.lowestLcoe, hi = d.highestNpv;
  const f = d.free, flo = f.lowestLcoe, fhi = f.highestNpv;
  const g = (x) => x.toFixed(2);
  const cols = [...t('econ.densityCols').split('|'), ...(d.gridMw ? [t('econ.densityRatio')] : [])];
  const line = (label, r, tilt) => `<tr><td>${label}</td><td>${g(r.gcr)}</td><td>${Math.round(tilt)}°</td><td>${Math.round(r.yieldKwh).toLocaleString(locale)}</td>` +
    `<td>${(r.kWp / 1000).toFixed(2)}</td><td>${Math.round(r.mwh).toLocaleString(locale)}</td>` +
    `<td>${money(r.lcoe, lcoeDigits)}</td><td>${money(r.siteNpv)}</td>` +
    (d.gridMw ? `<td>${(r.kWp / 1000 / d.gridMw).toFixed(2)}</td>` : '') + `</tr>`;
  const densest = d.rows.at(-1).gcr;
  const edge = [hi, fhi].some(r => r.gcr === densest) ? t('econ.densityEdge', { gcr: g(densest) }) : '';
  // Two series on each chart: the array's tilt and the best tilt for each spacing (issue #85).
  const arrayName = t('charts.densityArrayTilt', { tilt: Math.round(d.tilt) }), bestName = t('charts.densityBestTilt');
  const series = [{ rows: d.rows, name: arrayName, color: '#e8eaeb' }, { rows: f.rows, name: bestName, color: '#4fc3f7', dash: '4 2' }];
  const legend = `<div class="density-legend">` + series.map(s =>
    `<span><svg width="18" height="6" aria-hidden="true"><line x1="0" y1="3" x2="18" y2="3" stroke="${s.color}" stroke-width="2"${s.dash ? ` stroke-dasharray="${s.dash}"` : ''}/></svg>${s.name}</span>`).join('') + `</div>`;
  return `<h4 class="econ-subhead">${t('econ.densityHead')}</h4>` +
    `<div class="key-note">${t('econ.densitySummary', {
      lcoeGcr: g(lo.gcr), lcoe: money(lo.lcoe, lcoeDigits), npvGcr: g(hi.gcr), npv: money(hi.siteNpv),
      rule: g(rule.gcr), ruleLcoe: money(rule.lcoe, lcoeDigits), ruleNpv: money(rule.siteNpv),
    })}${t('econ.densityFree', {
      lcoeGcr: g(flo.gcr), lcoeTilt: flo.tilt, lcoe: money(flo.lcoe, lcoeDigits), npvGcr: g(fhi.gcr), npvTilt: fhi.tilt, npv: money(fhi.siteNpv),
    })}${edge}${inputs.landPerHa > 0 || inputs.sitePerHa > 0 ? '' : t('econ.densityNoLand')}</div>` +
    legend +
    `<div class="density-charts">` +
    chartDensity(series, 'lcoe', d.ruleGcr, (r) => r.lowestLcoe, f, d, (v) => money(v, lcoeDigits) + '/kWh', t('charts.densityLcoe')) +
    chartDensity(series, 'siteNpv', d.ruleGcr, (r) => r.highestNpv, f, d, (v) => money(v), t('charts.densityNpv')) +
    chartDensityTilt(f.rows, d.tilt, t('charts.densityTilt')) + `</div>` +
    `<table class="data-table"><thead><tr><th></th>${cols.map(c => `<th>${c}</th>`).join('')}</tr></thead><tbody>` +
    line(t('econ.densityRule'), rule, d.tilt) + line(t('econ.densityLowestLcoe'), lo, d.tilt) + line(t('econ.densityHighestNpv'), hi, d.tilt) +
    line(t('econ.densityFreeLcoe'), flo, flo.tilt) + line(t('econ.densityFreeNpv'), fhi, fhi.tilt) +
    `</tbody></table><div class="key-note">${t('econ.densityNote')}` +
    (d.gridMw ? t('econ.densityGrid', { mw: d.gridMw.toLocaleString(locale) }) : t('econ.densityNoGrid')) +
    ` ${d.soilingClass ? t('econ.densityFreeSoiling', { koppen: d.soilingClass }) : t('econ.densityFreeNote')}</div>`;
}

const densityAxis = (rows, w, h, padL, padR, padT, padB) => {
  const g0 = rows[0].gcr, g1 = rows.at(-1).gcr;
  const x = (gcr) => padL + (gcr - g0) / (g1 - g0) * (w - padL - padR);
  const ticks = [0.2, 0.4, 0.6, 0.8].filter(v => v >= g0 && v <= g1).map(v =>
    `<text x="${x(v).toFixed(1)}" y="${h - 3}" font-size="7" fill="#838c90" text-anchor="middle">${v.toFixed(1)}</text>`).join('');
  return { g0, g1, x, ticks };
};

// One measure against GCR, in the tilt chart's style: a curve per series (the array's tilt,
// the best tilt for each GCR), the rule's spacing dashed, each series' optimum as a dot and
// the overall optimum (the tilt-free one) labelled; each point carries a native tooltip.
function chartDensity(series, key, ruleGcr, pick, free, fixed, fmt, title) {
  const w = 260, h = 84, padL = 6, padR = 6, padT = 14, padB = 16;
  const vals = series.flatMap(s => s.rows.map(r => r[key]));
  const max = Math.max(...vals), min = Math.min(...vals), range = (max - min) || 1;
  const { g0, g1, x, ticks } = densityAxis(series[0].rows, w, h, padL, padR, padT, padB);
  const y = (v) => padT + (1 - (v - min) / range) * (h - padT - padB);
  const curves = series.map(s => `<polyline points="${s.rows.map(r => `${x(r.gcr).toFixed(1)},${y(r[key]).toFixed(1)}`).join(' ')}" ` +
    `fill="none" stroke="${s.color}" stroke-width="1.5"${s.dash ? ` stroke-dasharray="${s.dash}"` : ''}/>`).join('');
  const best = pick(free), bestFixed = pick(fixed);
  const rx = x(ruleGcr).toFixed(1), bx = x(best.gcr), by = y(best[key]);
  const anchor = bx > w - 70 ? 'end' : bx < 70 ? 'start' : 'middle';
  const hits = series.flatMap(s => s.rows.map(r => `<circle cx="${x(r.gcr).toFixed(1)}" cy="${y(r[key]).toFixed(1)}" r="5" fill="transparent">` +
    `<title>${s.name}: GCR ${r.gcr.toFixed(2)}${r.tilt != null ? `, ${r.tilt}°` : ''}: ${fmt(r[key])}</title></circle>`)).join('');
  const label = t('aria.density', { title, from: g0.toFixed(2), to: g1.toFixed(2), best: best.gcr.toFixed(2), rule: ruleGcr.toFixed(2) });
  return `<div class="density-chart"><div class="stat-label">${title}</div>` +
    `<svg class="site-chart-svg" viewBox="0 0 ${w} ${h}"${imgRole(label)}>` +
    `<line x1="${rx}" y1="${padT}" x2="${rx}" y2="${h - padB}" stroke="#f0c040" stroke-width="1" stroke-dasharray="2 2"/>` +
    curves +
    `<circle cx="${x(bestFixed.gcr).toFixed(1)}" cy="${y(bestFixed[key]).toFixed(1)}" r="2.5" fill="#3ddc84"/>` +
    `<circle cx="${bx.toFixed(1)}" cy="${by.toFixed(1)}" r="2.5" fill="#3ddc84"/>` +
    `<text x="${bx.toFixed(1)}" y="${Math.max(8, by - 5).toFixed(1)}" font-size="7" fill="#3ddc84" text-anchor="${anchor}">GCR ${best.gcr.toFixed(2)} · ${best.tilt}° · ${fmt(best[key])}</text>` +
    hits + ticks + `</svg></div>`;
}

// The best tilt against GCR (issue #85), with the array's tilt as a dashed level.
function chartDensityTilt(rows, arrayTilt, title) {
  const w = 260, h = 84, padL = 6, padR = 18, padT = 10, padB = 16;
  const tilts = rows.map(r => r.tilt), max = Math.max(...tilts, arrayTilt), min = Math.min(...tilts, arrayTilt), range = (max - min) || 1;
  const { g0, g1, x, ticks } = densityAxis(rows, w, h, padL, padR, padT, padB);
  const y = (v) => padT + (1 - (v - min) / range) * (h - padT - padB);
  const pts = rows.map(r => `${x(r.gcr).toFixed(1)},${y(r.tilt).toFixed(1)}`).join(' ');
  const ay = y(arrayTilt).toFixed(1);
  const hits = rows.map(r => `<circle cx="${x(r.gcr).toFixed(1)}" cy="${y(r.tilt).toFixed(1)}" r="5" fill="transparent">` +
    `<title>GCR ${r.gcr.toFixed(2)}: ${r.tilt}°</title></circle>`).join('');
  const label = t('aria.densityTilt', { title, first: rows[0].tilt, from: g0.toFixed(2), last: rows.at(-1).tilt, to: g1.toFixed(2), tilt: Math.round(arrayTilt) });
  return `<div class="density-chart"><div class="stat-label">${title}</div>` +
    `<svg class="site-chart-svg" viewBox="0 0 ${w} ${h}"${imgRole(label)}>` +
    `<line x1="${padL}" y1="${ay}" x2="${w - padR}" y2="${ay}" stroke="#e8eaeb" stroke-width="1" stroke-dasharray="2 2"/>` +
    `<text x="${w - 2}" y="${(+ay + 2).toFixed(1)}" font-size="7" fill="#838c90" text-anchor="end">${Math.round(arrayTilt)}°</text>` +
    `<polyline points="${pts}" fill="none" stroke="#4fc3f7" stroke-width="1.5" stroke-dasharray="4 2"/>` +
    `<text x="${x(g0).toFixed(1)}" y="${Math.max(8, y(rows[0].tilt) - 4).toFixed(1)}" font-size="7" fill="#838c90">${rows[0].tilt}°</text>` +
    `<text x="${x(g1).toFixed(1)}" y="${Math.min(h - padB - 2, y(rows.at(-1).tilt) + 9).toFixed(1)}" font-size="7" fill="#838c90" text-anchor="end">${rows.at(-1).tilt}°</text>` +
    hits + ticks + `</svg></div>`;
}

// ─── Map view toggle (markers / heatmap) ──────────────────

document.getElementById('map-view-toggle').addEventListener('click', (e) => {
  const btn = e.target.closest('button[data-view]');
  if (!btn || btn.dataset.view === currentMapView) return;
  currentMapView = btn.dataset.view;
  document.querySelectorAll('#map-view-toggle button').forEach(b => {
    const on = b.dataset.view === currentMapView;
    b.classList.toggle('active', on);
    b.setAttribute('aria-pressed', String(on));
  });
  if (!currentData.length) return;

  if (currentMapView === 'heatmap') {
    if (markerLayer) map.removeLayer(markerLayer);
    if (!heatLayer) heatLayer = L.heatLayer(currentData.map(p => [p.lat, p.lon, 1]), { radius: 25, blur: 20, maxZoom: 17 });
    heatLayer.addTo(map);
  } else {
    if (heatLayer) map.removeLayer(heatLayer);
    if (markerLayer) markerLayer.addTo(map);
  }
});

// ─── AI panel helpers ─────────────────────────────────────

function resetAiPanel(placeholderText) {
  const aiBody = document.getElementById('ai-body');
  aiBody.innerHTML = '';
  const ph = document.createElement('div');
  ph.className = 'ai-placeholder';
  const span = document.createElement('span');
  span.textContent = placeholderText;
  ph.appendChild(span);
  aiBody.appendChild(ph);
}

// Escape first, then apply the two markdown rules we render: the model's text
// must never be parsed as HTML on a page that holds the user's API key.
function escapeHtml(s) {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}

function formatAIResponse(text) {
  return escapeHtml(text)
    .replace(/^### (.+)$/gm, '<h3>$1</h3>')
    .replace(/\*\*(.+?)\*\*/g, '<strong style="color:var(--accent)">$1</strong>');
}

function systemPrompt() {
  const base = 'You are a solar energy site assessment expert with geodetic expertise. ' +
    'Analyze photovoltaic installation sites and provide structured technical reports ' +
    'with specific numerical recommendations. Be precise, use measurements, and keep ' +
    'each section to 2–4 sentences.';
  return currentLang === 'pl' ? base + ' Respond in Polish.' : base;
}

// Where the yield came from, with the years of satellite data behind it.
function yieldSourceLabel(stats) {
  return t('source.' + stats.yieldSource, { period: stats.climPeriod ? periodLabel(stats.climPeriod) : '' }).trim();
}

function buildInitialPrompt(stats) {
  const slopes     = currentData.filter(p => p.slope     != null).map(p => p.slope);
  const elevations = currentData.filter(p => p.elevation != null).map(p => p.elevation);
  const avg = arr => arr.length ? (arr.reduce((a, b) => a + b, 0) / arr.length).toFixed(1) : 'N/A';
  const facingLabel = stats.facingAz === 180 ? 'south (180°)' : 'north (0°)';
  const headers = SECTION_HEADERS[currentLang] || SECTION_HEADERS.en;

  return `Analyze this photovoltaic installation site based on geodetic measurements:\n\n` +
    `LOCATION: ${formatLatLon(stats.centerLat, stats.centerLon)}\n` +
    `HEMISPHERE-OPTIMAL PANEL FACING: ${facingLabel}\n` +
    `MEASUREMENT POINTS: ${currentData.length}\n` +
    `AVERAGE SLOPE: ${avg(slopes)}°\n` +
    `SLOPE RANGE: ${slopes.length ? Math.min(...slopes).toFixed(1) + '° – ' + Math.max(...slopes).toFixed(1) + '°' : 'N/A'}\n` +
    `AVERAGE AZIMUTH (circular mean): ${stats.avgAz != null ? stats.avgAz.toFixed(1) : 'N/A'}°\n` +
    `ELEVATION RANGE: ${elevations.length ? Math.min(...elevations).toFixed(0) + ' – ' + Math.max(...elevations).toFixed(0) + ' m' : 'N/A'}\n` +
    (stats.terrain
      ? `TERRAIN (least-squares plane through ${stats.terrain.n} surveyed heights): slope ${stats.terrain.slopeDeg.toFixed(1)}°, ` +
        `falling towards ${stats.terrain.aspectDeg == null ? 'no direction (level)' : Math.round(stats.terrain.aspectDeg) % 360 + '° (compass)'}; ` +
        `grade ${stats.terrain.gradeNorthPct.toFixed(1)}% going north, ${stats.terrain.gradeEastPct.toFixed(1)}% going east; ` +
        `heights depart from the plane by ${stats.terrain.rmsM.toFixed(2)} m RMS\n`
      : `TERRAIN: no plane (fewer than three heights, or the points lie along one line)\n`) +
    `ESTIMATED ANNUAL YIELD AT MEASURED ORIENTATION: ${stats.yieldEst} kWh/kWp/yr\n` +
    `ESTIMATED ANNUAL YIELD AT OPTIMAL ORIENTATION (${stats.optTilt.toFixed(0)}° tilt): ${stats.optimalYield} kWh/kWp/yr\n` +
    (stats.ghiAnnual != null
      ? `ANNUAL GLOBAL HORIZONTAL IRRADIATION: ${stats.ghiAnnual} kWh/m² (${stats.climPeriod?.fromSeries
        ? `mean of NASA POWER monthly data ${periodLabel(stats.climPeriod)}, the same years as the P50/P90`
        : `NASA POWER climatology, ${periodLabel(stats.climPeriod ?? NASA_CLIMATOLOGY_PERIOD)} means`}; yield via Hay–Davies anisotropic-sky transposition with the beam spread over the day by the Collares-Pereira & Rabl distribution, ${stats.systemLossPct}% system losses, temperature derating)\n`
      : `YIELD SOURCE: rough latitude-based estimate (satellite data unavailable)\n`) +
    `SYSTEM LOSSES (user setting: wiring, inverter, soiling, mismatch): ${stats.systemLossPct}%\n` +
    (stats.clipping
      ? `GRID CONNECTION (user setting): ${stats.clipping.mw} MW AC for ${(stats.capacity.kWp / 1000).toFixed(2)} MWp DC, DC/AC ${stats.clipping.ratio.toFixed(2)}; ` +
        `${stats.clipping.pct}% of the energy clipped (NASA POWER hourly ${stats.clipping.year} at the array's orientation, a lower bound as hourly means smooth short peaks). ` +
        `The site energy, the fixed array's economics and the density sweep include it.` +
        (stats.bifacial?.clipping ? ` Bifacial fixed rows: ${stats.bifacial.clipping.pct}% clipped (the hourly model with the rear side); their energy and comparison include it.` : '') +
        (stats.tracker?.clipping
          ? ` Tracker layout: ${(stats.tracker.capacity.kWp / 1000).toFixed(2)} MWp, DC/AC ${stats.tracker.clipping.ratio.toFixed(2)}, ${stats.tracker.clipping.pct}% clipped ` +
            `(its own hourly profile with backtracking)` +
            (stats.tracker.bifacial?.clipping ? `, ${stats.tracker.bifacial.clipping.pct}% with bifacial modules` : '') +
            `; its energy and its comparison with the fixed array include it.`
          : '') + `\n`
      : stats.gridMw != null ? `GRID CONNECTION: ${stats.gridMw} MW AC set, clipping not computed yet (hourly data not loaded).\n` : '') +
    (stats.soiling
      ? `CLIMATE: Köppen–Geiger ${stats.soiling.koppen} (Peel et al. 2007 criteria on NASA POWER monthly temperature and precipitation). ` +
        (stats.soiling.mode === 'climate' && stats.soiling.low != null
          ? `SOILING by climate and tilt (IEA PVPS T13-12 Table 8, Fraunhofer ISE, assumes regular cleaning), in place of 2% inside the system losses: ` +
            `${stats.soiling.pct ?? '—'}% at the array's tilt, ${stats.soiling.low}% at 5–15°, ${stats.soiling.lowest}% below 5°, ${stats.soiling.tracker}% for a tracker. All yields include it.\n`
          : `Soiling stays inside the system losses${stats.soiling.mode === 'climate' ? ' (the IEA table has no polar value)' : ' (user setting)'}.\n`)
      : '') +
    `GROUND ALBEDO (user setting): ${stats.ground.albedo} (${stats.ground.surface === 'custom' ? 'own value' : `typical value for ${stats.ground.surface} from pvlib's table, not measured`})\n` +
    (stats.rowShading
      ? `ROW SHADING (infinite fixed rows as in pvlib, at the capacity card's GCR ${stats.rowShading.gcr.toFixed(2)}): ` +
        `${stats.rowShading.lossPct}% of the array's yield against one array in an open field (${stats.rowShading.openYield} kWh/kWp); ` +
        `the shaded light alone ${stats.rowShading.lightLossPct}%` +
        (stats.rowShading.blocks ? `, the rest from ${stats.rowShading.blocks} bypass-diode blocks up the row (Martínez-Moreno 2010; user setting)` : ' (linear, no diode effect)') +
        (stats.rowShading.gradePct != null
          ? `; on the surveyed grade of ${stats.rowShading.gradePct.toFixed(1)}% (positive = facing the equator), against ${stats.rowShading.flatLossPct}% for the same rows on flat ground`
          : '') +
        `. Included in the array's yield, P50/P90 and energy; the optimal tilt and the tracker comparison are for an open field.\n`
      : '') +
    (stats.snow
      ? `SNOW (Townsend monthly model as in pvlib, NASA POWER daily snowfall ${stats.snow.first}–${stats.snow.last} at an assumed 10:1 snow-to-water ratio, ` +
        `rows' lower edge ${stats.snow.lowerEdgeHeight} m above ground, user setting): about ${stats.snow.snowCm} cm of snow and ${stats.snow.events} snow days (>1 inch) a year; ` +
        `${stats.snow.lossPct}% of the yield at the surveyed orientation` +
        (stats.snow.worst ? ` (snowiest year ${stats.snow.worst.year}: ${stats.snow.worst.pct}%)` : '') +
        `, tracker ${stats.snow.trackerLossPct}% at its rotation limit (model not validated on trackers). All yields and P50/P90 include it; ` +
        `the snow-covered ground counts at albedo 0.65. Checked against pvlib only, not against measured losses.\n`
      : `SNOW: not included${stats.snowEdge == null ? ' (switched off by the user)' : ' (data not loaded)'}.\n`) +
    (stats.variability
      ? `YEAR-TO-YEAR YIELD AT MEASURED ORIENTATION (same model on each year ${stats.variability.first}–${stats.variability.last}): ` +
        `P50 ${stats.variability.p50} kWh/kWp/yr, year-to-year variation ${stats.variability.covPct}%. ` +
        `P90 from the weather alone ${stats.variability.p90} (normal approximation; empirical 10th percentile ${stats.variability.p90Empirical}). ` +
        `With the ${stats.variability.estimatePct}% uncertainty of the estimate itself (model and satellite data, the RMS error against PVGIS ` +
        `at seven sites) and of the losses (soiling σ ${stats.variability.budget.soilingPct}% from IEA PVPS T13-12, availability ` +
        `${stats.variability.budget.availabilityPct}% from NREL fleet data, degradation rate ±${stats.variability.budget.degradationRatePct}%/yr: ` +
        `${stats.variability.budget.degradationLongTermPct}% over ten years), all independent and in quadrature: ` +
        `1-year P90 ${stats.variability.p90Year}, 10-year P90 ${stats.variability.p90LongTerm} ` +
        `(without the losses' uncertainty ${stats.variability.p90YearNoLoss} and ${stats.variability.p90LongTermNoLoss}). Curtailment is not included.\n`
      : '') +
    (stats.economics ? economicsPromptLine(stats.economics) : '') +
    (stats.tracker
      ? `SINGLE-AXIS TRACKER ALTERNATIVE (horizontal north-south axis rows at ground coverage ratio ${stats.tracker.gcr.toFixed(2)}, ` +
        `${stats.tracker.limit == null ? 'no rotation limit' : `rotation limit ±${stats.tracker.limit}°`}, backtracking so rows do not shade each other, ` +
        `flat ground; same data, losses and horizon): ${stats.tracker.yield} kWh/kWp/yr, ` +
        `${stats.tracker.gainPct >= 0 ? '+' : ''}${stats.tracker.gainPct}% over the fixed array at optimal tilt; ` +
        `backtracking costs ${stats.tracker.backtrackingLossPct}% against an ideal tracker (${stats.tracker.idealYield}). ` +
        (stats.tracker.capacity
          ? `Tracker layout capacity ${(stats.tracker.capacity.kWp / 1000).toFixed(2)} MWp DC, ${Math.round(stats.tracker.capacity.mwh)} MWh/yr. `
          : '') +
        `Uncertainty: the ideal tracker is ${stats.tracker.uncertaintyPct}% RMS off PVGIS at seven sites with the gain overrated by about 3 points, ` +
        `and the model's excess beam at low sun also overstates the backtracking loss; no validated reference with backtracking was available. ` +
        (stats.tracker.bifacial
          ? `With bifacial modules (bifaciality ${stats.tracker.bifacial.bifaciality}): ${stats.tracker.bifacial.yield} kWh/kWp/yr, ` +
            `+${stats.tracker.bifacial.gainPct}% over monofacial tracker rows (rear ${stats.tracker.bifacial.rear} kWh/m²/yr, ` +
            `${stats.tracker.bifacial.ratioPct}% of the front; the same 2-D view-factor model as the fixed rows at each moment's rotation)` +
            (stats.tracker.bifacial.vsFixedPct != null ? `, ${stats.tracker.bifacial.vsFixedPct}% against the bifacial fixed rows` : '') + `. `
          : '') +
        (stats.tracker.variability
          ? `Tracker P50 / 1-year P90: ${stats.tracker.variability.p50} / ${stats.tracker.variability.p90Year} kWh/kWp/yr ` +
            `(same years as the fixed array, the tracker's ${stats.tracker.uncertaintyPct}% estimate uncertainty, measured on the ideal tracker)` +
            (stats.tracker.bifacial?.variability ? `; bifacial ${stats.tracker.bifacial.variability.p50} / ${stats.tracker.bifacial.variability.p90Year}` : '') + `. `
          : '') +
        `Its economics are under ECONOMICS below when prices are given.\n`
      : '') +
    (stats.horizon && stats.horizonLossPct != null
      ? `TERRAIN HORIZON (Copernicus DEM, 48 directions to 25 km; beam blocked below the skyline, all yields above include it): ` +
        `highest ${Math.max(...stats.horizon).toFixed(1)}°, mean ${(stats.horizon.reduce((s, v) => s + v, 0) / stats.horizon.length).toFixed(1)}°, ` +
        `yield ${stats.horizonLossPct.toFixed(1)}% vs an open horizon.\n`
      : `HORIZON: open horizon assumed (terrain shading not computed).\n`) +
    `SUGGESTED ROW COUNT (site tool estimate): ${stats.rows ?? 'N/A'}\n` +
    (stats.capacity
      ? `SITE CAPACITY (DC, gross estimate): ${(stats.capacity.kWp / 1000).toFixed(2)} MWp from ${(stats.area / 10000).toFixed(2)} ha × ` +
        `${Math.round(stats.capacity.usableShare * 100)}% usable × ground coverage ratio ${stats.capacity.gcr.toFixed(2)} (rows spaced for no ` +
        `shading at winter-solstice noon) × ${(stats.capacity.moduleEfficiency * 100).toFixed(1)}% module efficiency; ` +
        `${stats.capacity.haPerMWp.toFixed(2)} ha/MWp; ${Math.round(stats.capacity.mwhP50)} MWh/yr at P50` +
        (stats.capacity.mwhP90 != null ? `, ${Math.round(stats.capacity.mwhP90)} at the 1-year P90` : '') +
        (stats.capacity.gradePct != null
          ? `. Rows follow the surveyed ground (grade ${stats.capacity.gradePct.toFixed(1)}%, positive = facing the equator); on flat ground ` +
            `${(stats.capacity.flatKWp / 1000).toFixed(2)} MWp at ground coverage ratio ${stats.capacity.flatGcr.toFixed(2)}`
          : `. Flat ground assumed`) +
        `. The site area is the convex hull of the survey points, not the parcel boundary.\n\n`
      : `SITE CAPACITY: not estimated${stats.noRowsFromSlope ? ' (the ground falls away from the winter sun too steeply for rows)' : ''}.\n\n`) +
    (stats.bifacial
      ? `BIFACIAL MODULES (fixed rows, bifaciality ${stats.bifacial.bifaciality}): ${stats.bifacial.yield} kWh/kWp/yr, ` +
        `${stats.bifacial.gainPct}% over monofacial at the same orientation; the rear receives ${stats.bifacial.rear} kWh/m²/yr ` +
        `(${stats.bifacial.ratioPct}% of the front) at ground coverage ratio ${stats.bifacial.gcr.toFixed(2)} on flat ground, ` +
        `ground albedo ${stats.bifacial.albedo} (${stats.bifacial.surface === 'custom' ? 'entered by the user' : `typical value for ${stats.bifacial.surface}, not measured`}; ` +
        `+0.1 albedo would add ${stats.bifacial.albedoStep.gainPts} points to the gain); 2-D view-factor model with the ground averaged between rows, row height not modelled` +
        (stats.bifacial.variability
          ? `. Bifacial P50 / 1-year P90: ${stats.bifacial.variability.p50} / ${stats.bifacial.variability.p90Year} kWh/kWp/yr ` +
            `(same years and estimate uncertainty as the monofacial P50/P90; the uncertainty of the rear model itself, mainly the albedo, is not included)`
          : '') +
        (stats.bifacial.mwhP50 != null
          ? `. Whole site with bifacial modules: ${Math.round(stats.bifacial.mwhP50)}` +
            `${stats.bifacial.mwhP90 != null ? ` / ${Math.round(stats.bifacial.mwhP90)}` : ''} MWh/yr (P50${stats.bifacial.mwhP90 != null ? ' / P90' : ''}) at the same capacity`
          : '') +
        `. The capacity, energy and P90 lines above are monofacial.\n\n`
      : '') +
    `Provide a structured analysis with these sections:\n\n` +
    headers.map(h => `### ${h}`).join('\n');
}

// The user's own prices and the per-kWp results, for the AI prompt.
function economicsPromptLine(econ) {
  const i = econ.inputs, cur = i.currency.replace(/[^A-Z]/g, '') || '(currency not given)';
  const fmt = (c) => `LCOE ${c.lcoe.toFixed(4)} ${cur}/kWh, payback ${c.payback == null ? 'not within lifetime' : c.payback.toFixed(1) + ' years'}, ` +
    `NPV ${Math.round(c.npv)} ${cur}, IRR ${c.irr == null ? 'n/a' : (c.irr * 100).toFixed(1) + '%'}`;
  return `ECONOMICS PER kWp (user's prices, real terms; no taxes, subsidies or financing): investment ${i.capex} ${cur}, ` +
    `energy value ${i.price} ${cur}/kWh, O&M ${i.om} ${cur}/yr, discount rate ${+(i.rate * 100).toFixed(2)}%, ` +
    `degradation ${+(i.degradation * 100).toFixed(2)}%/yr, ${i.lifetime} years. P50: ${fmt(econ.p50)}` +
    (econ.p90 ? `. 10-year P90 yield every year: ${fmt(econ.p90)}` : '') + `.\n` +
    (econ.bifacial
      ? `BIFACIAL MODULES ECONOMICS PER kWp (same rows, capacity and O&M as monofacial): ` +
        [['P50', econ.bifacial.p50], ['10-year P90', econ.bifacial.p90]].filter(([, x]) => x).map(([label, x]) =>
          `${label} ${Math.round(x.yieldKwh)} kWh/kWp, ` + (x.breakEven >= 0
            ? `same NPV as monofacial modules if they cost up to ${Math.round(x.breakEven)} ${cur}/kWp more`
            : `worse than monofacial modules by ${Math.round(-x.breakEven)} ${cur}/kWp even at no extra cost`) +
            (x.priced ? ` (with the user's extra investment of ${i.bifacialExtraCapex} ${cur}/kWp: ${fmt(x)})` : '')).join('; ') +
        (econ.bifacial.p50.priced ? '' : '; no bifacial extra investment entered') +
        `. The rear model's own uncertainty, mainly the albedo, is not in the P90.\n`
      : '') +
    (econ.tracker
      ? `TRACKER ECONOMICS PER kWp (${econ.tracker.bifacial ? 'bifacial tracker against bifacial fixed rows, the modules\' extra cost cancels out; ' : ''}` +
        `extra O&M ${i.trackerExtraOm} ${cur}/yr): ` +
        [['P50', econ.tracker], ['10-year P90 against the fixed 10-year P90', econ.tracker.p90]].filter(([, x]) => x).map(([label, x]) =>
          `${label}: tracker ${Math.round(x.yieldKwh)} kWh/kWp, ` + (x.breakEven >= 0
            ? `same NPV as the fixed array if the tracker costs up to ${Math.round(x.breakEven)} ${cur}/kWp more`
            : `worse than the fixed array by ${Math.round(-x.breakEven)} ${cur}/kWp in NPV even at no extra investment`) +
            (x.priced ? ` (with the user's extra investment of ${econ.tracker.extraCapex} ${cur}/kWp: ${fmt(x)})` : '')).join('; ') +
        (econ.tracker.priced ? '' : '; no tracker extra investment entered') +
        (econ.tracker.p90 ? '. The P90 comparison treats the two estimate errors as independent, which is cautious for the tracker' : '') +
        `. The tracker yield is uncertain by several percent either way, which moves this break-even.\n`
      : '') +
    (econ.density
      ? (() => {
        const d = econ.density, rule = d.rows.find(r => r.gcr === d.ruleGcr);
        const p = (r) => `GCR ${r.gcr.toFixed(2)} (${Math.round(r.yieldKwh)} kWh/kWp, ${(r.kWp / 1000).toFixed(2)} MWp, LCOE ${r.lcoe.toFixed(4)} ${cur}/kWh, site NPV ${Math.round(r.siteNpv)} ${cur})`;
        const pf = (r) => p(r).replace(/^GCR (\S+) /, `GCR $1 at ${r.tilt}° `);
        return `ROW DENSITY (the capacity card's fixed rows at GCR ${d.rows[0].gcr}–${d.rows.at(-1).gcr}, same tilt (${Math.round(d.tilt)}°) and parcel, shading between rows included; ` +
          `land lease ${i.landPerHa} ${cur}/ha/yr and one-time site works ${i.sitePerHa} ${cur}/ha, user settings): winter-noon rule ${p(rule)}; lowest LCOE ${p(d.lowestLcoe)}; highest site NPV ${p(d.highestNpv)}. ` +
          `With the tilt free (the tilt with the highest yield at each GCR): lowest LCOE ${pf(d.free.lowestLcoe)}; highest site NPV ${pf(d.free.highestNpv)}; ` +
          (d.soilingClass ? `soiling follows the climate (${d.soilingClass}) and the tilt by the IEA table. ` : `low tilts' extra soiling is not modelled. `) +
          (d.gridMw ? `Each spacing is clipped at its own DC/AC ratio on the ${d.gridMw} MW AC grid connection; the free tilt is the one with the highest yield after that clipping. ` : `No grid connection limit is set. `) +
          `Racking and cable along the rows scale with kWp (in the investment); fence, roads, site preparation and cable across the rows scale with hectares (the site works).\n`;
      })()
      : '') +
    (econ.connection?.best
      ? (() => {
        const c = econ.connection, one = c.rows.find(r => r.ratio === 1);
        const f = (r) => `${r.mw.toFixed(3)} MW AC (DC/AC ${r.ratio.toFixed(2)}, ${(r.share * 100).toFixed(1)}% clipped, NPV ${Math.round(r.siteNpv)} ${cur})`;
        return `GRID CONNECTION SIZE (user's connection cost ${i.connectionPerMw} ${cur} per MW AC, one-time; the capacity card's fixed array at its P50, clipped on NASA POWER hourly ${c.year}, a lower bound; NPV of the array and the connection only): ` +
          `best ${f(c.best)}; a connection as large as the array ${f(one)}` + (c.limit ? `; the connection set in Configuration ${f(c.limit)}` : '') + `.` +
          (c.marketBest ? ` At market value (Polish day-ahead prices ${c.marketYear}, the user's price as the year's mean, each step's kept energy at its own value factor${c.marketStop ? ', the array switched off below zero' : ''}): best ${f(c.marketBest)}, value factor ${c.marketBest.priceFactor.toFixed(3)}.` : '') +
          c.layouts.map(l => ` ${{ tracker: 'Tracker', bifacial: 'Bifacial fixed rows', trackerBifacial: 'Bifacial tracker' }[l.key]} (${(l.kWp / 1000).toFixed(2)} MWp, its own hourly profile): best ` +
            (l.priced ? f(l.best) : `${l.best.mw.toFixed(3)} MW AC (DC/AC ${l.best.ratio.toFixed(2)}, ${(l.best.share * 100).toFixed(1)}% clipped; NPV not computed, no extra investment given)`) +
            (l.marketBest ? `; at market value DC/AC ${l.marketBest.ratio.toFixed(2)}` : '') + `.`).join('') + `\n`;
      })()
      : '') +
    (econ.market?.valueFactor != null
      ? (() => {
        const m = econ.market, n = (x) => `NPV ${Math.round(x.npv)} ${cur}, IRR ${x.irr == null ? 'n/a' : (x.irr * 100).toFixed(1) + '%'}`;
        return `MARKET VALUE (Polish day-ahead prices ${m.year}, Energy-Charts / SMARD.de CC BY 4.0, against the capacity card's fixed array on NASA POWER hourly ${m.year}` +
          `${m.clipped ? ', clipped at the grid limit' : ''}; the user's price read as the year's mean market price): ` +
          `earned ${m.captured.toFixed(1)} EUR/MWh against a mean of ${m.mean.toFixed(1)}, value factor ${m.valueFactor.toFixed(3)}; ` +
          `${m.negativeHours} hours below zero holding ${(m.negativeShare * 100).toFixed(1)}% of the energy; switched off then, revenue ${((m.stopped.revenue / m.revenue - 1) * 100).toFixed(1)}% higher. ` +
          `P50 at the flat price ${n(m.flat)}; at market value ${n(m.atMarket)}; switched off below zero ${n(m.stopped)}. One year of prices, one site against a national price.` +
          m.comparisons.map(c => ` ${{ tracker: 'Tracker vs fixed', trackerBifacial: 'Bifacial tracker vs bifacial fixed', bifacial: 'Bifacial vs monofacial' }[c.key]}: ` +
            `value factor ${c.altFactor.toFixed(3)} vs ${c.baseFactor.toFixed(3)}, break-even extra investment ${Math.round(c.flat)} ${cur}/kWp at the flat price, ${Math.round(c.market)} at market value${m.stop ? ' (both switched off below zero)' : ''}.`).join('') +
          (m.battery ? ` BATTERY (user's size ${m.battery.power} kW and ${m.battery.hours} h per kWp, charged from the array only, daily dispatch on the day-ahead prices, 85% round trip, 15 years, NREL ATB 2020${m.clipped ? ', sales capped at the grid limit' : ''}${m.stop ? ', array off below zero' : ''}): ` +
            `extra revenue ${Math.round(m.battery.extraYear)} ${cur}/kWp a year, ${Math.round(m.battery.cycles)} full cycles, value factor ${m.battery.valueFactorWithout.toFixed(3)} without and ${m.battery.valueFactorWith.toFixed(3)} with it, break-even battery cost ${Math.round(m.battery.breakEvenPerKwh)} ${cur} per kWh of capacity` +
            (m.battery.npv != null ? `, battery NPV ${Math.round(m.battery.npv)} ${cur}/kWp at the user's cost of ${i.batteryCostPerKwh} ${cur}/kWh` : '') + `.` : '') + `\n`;
      })()
      : '');
}

// ─── Analyze (streaming + prompt caching + follow-up chat) ─

// With the visitor's own key: straight from the browser to the Claude API
// (models and request body in claude-request.js, issue #47).
function directRequest(apiKey, model) {
  return ClaudeRequest.directRequest(apiKey, model, systemPrompt(), conversation);
}

// Without a key: the demo proxy picks the model and writes the system prompt itself,
// and streams back the same events, so the reader below handles both.
function demoRequest() {
  return {
    url: `${DEMO_API_URL}/report`,
    headers: { 'Content-Type': 'application/json' },
    body: { lang: currentLang, messages: conversation },
  };
}

async function streamMessage(userText, { append }) {
  const apiKey = document.getElementById('api-key').value.trim();
  const model = document.getElementById('model-select').value;

  conversation.push({ role: 'user', content: userText });

  const aiBody = document.getElementById('ai-body');
  if (append) {
    const turnEl = document.createElement('div');
    turnEl.className = 'ai-turn-user';
    const label = document.createElement('strong');
    label.textContent = t('ai.you') + ': ';
    const q = document.createElement('span');
    q.textContent = userText;
    turnEl.appendChild(label);
    turnEl.appendChild(q);
    aiBody.appendChild(turnEl);
  } else {
    aiBody.innerHTML = '';
    const loadingEl = document.createElement('div');
    loadingEl.className = 'loading-dots';
    loadingEl.textContent = t('ai.loading');
    aiBody.appendChild(loadingEl);
  }

  const responseEl = document.createElement('div');
  responseEl.className = 'ai-response';
  if (!append) aiBody.innerHTML = '';
  aiBody.appendChild(responseEl);
  aiBody.scrollTop = aiBody.scrollHeight;

  const request = apiKey ? directRequest(apiKey, model) : demoRequest();

  try {
    const response = await fetch(request.url, {
      method: 'POST',
      headers: request.headers,
      body: JSON.stringify(request.body),
    });

    if (!response.ok) {
      const err = await response.json().catch(() => ({}));
      throw new Error(err.error?.message || `API error ${response.status}`);
    }

    const reader  = response.body.getReader();
    const decoder = new TextDecoder();
    let buffer   = '';
    let fullText = '';
    let stopReason = null;

    while (true) {
      const { done, value } = await reader.read();
      if (done) break;

      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split('\n');
      buffer = lines.pop(); // hold incomplete line for next chunk

      for (const line of lines) {
        if (!line.startsWith('data: ')) continue;
        let event;
        try { event = JSON.parse(line.slice(6)); } catch { continue; }

        if (event.type === 'content_block_delta' && event.delta?.type === 'text_delta') {
          fullText += event.delta.text;
          responseEl.innerHTML = formatAIResponse(fullText);
          aiBody.scrollTop = aiBody.scrollHeight;
        } else if (event.type === 'message_delta' && event.delta?.stop_reason) {
          stopReason = event.delta.stop_reason;
        } else if (event.type === 'error') {
          // e.g. overloaded_error mid-stream — the HTTP status was already 200
          throw new Error(event.error?.message || event.error?.type || 'stream error');
        }
      }
    }

    if (stopReason === 'refusal') throw new Error('the model declined this request');
    if (!fullText) throw new Error('empty response');
    if (stopReason === 'max_tokens') {
      const note = document.createElement('div');
      note.className = 'ai-truncated';
      note.textContent = '… (response cut off at the length limit)';
      responseEl.appendChild(note);
    }

    conversation.push({ role: 'assistant', content: fullText });
    lastAiText = append ? (lastAiText + '\n\n---\n\n' + fullText) : fullText;
    document.getElementById('copy-report-btn').style.display = '';
    document.getElementById('ai-followup').style.display = 'flex';
    showToast(t('toast.analysisComplete'), 'success');
    return true;
  } catch (err) {
    conversation.pop(); // the optimistic user turn didn't get a reply — drop it
    responseEl.remove(); // discard any partial text from a failed or declined stream
    if (!append) aiBody.innerHTML = '';
    const errEl = document.createElement('div');
    errEl.style.cssText = 'color:var(--red);font-size:12px;margin-top:8px';
    errEl.textContent = 'Error: ' + err.message;
    aiBody.appendChild(errEl);
    showToast(t('toast.analysisFailed') + err.message, 'error');
    return false;
  }
}

document.getElementById('analyze-btn').addEventListener('click', async () => {
  if (!currentData.length) { showToast(t('toast.noData'), 'error'); return; }
  const btn = document.getElementById('analyze-btn');
  btn.disabled = true;
  btn.textContent = t('ai.analyzing');
  document.getElementById('copy-report-btn').style.display = 'none';

  const stats = computeSiteStats(currentData);
  await streamMessage(buildInitialPrompt(stats), { append: false });

  btn.disabled = false;
  btn.textContent = t('ai.analyze');
});

document.getElementById('followup-btn').addEventListener('click', async () => {
  const input = document.getElementById('followup-input');
  const text = input.value.trim();
  if (!text) return;
  const btn = document.getElementById('followup-btn');
  btn.disabled = true;
  input.disabled = true;
  input.value = '';

  await streamMessage(text, { append: true });

  btn.disabled = false;
  input.disabled = false;
  input.focus();
});

document.getElementById('followup-input').addEventListener('keydown', (e) => {
  if (e.key === 'Enter') document.getElementById('followup-btn').click();
});

// ─── CSV upload ───────────────────────────────────────────

function handleFile(file) {
  const reader = new FileReader();
  reader.onload = (ev) => {
    try {
      const { points: data, rowErrors } = SurveyCSV.parseCSV(ev.target.result, { crs: currentCRS() });
      if (rowErrors.length) {
        showToast(rowErrors.length === 1
          ? `Skipped 1 invalid row: ${rowErrors[0]}`
          : `Skipped ${rowErrors.length} invalid rows (see console for details)`, 'error');
        console.warn('[Solar Site] CSV validation errors:\n' + rowErrors.join('\n'));
      }
      renderData(data);
      showToast(t('toast.csvLoaded', { n: data.length }), 'success');
    } catch (err) {
      showToast(t('toast.csvError') + err.message, 'error');
    }
  };
  reader.readAsText(file);
}

document.getElementById('csv-input').addEventListener('change', (e) => {
  if (e.target.files[0]) handleFile(e.target.files[0]);
  e.target.value = ''; // allow re-uploading the same file
});

const uploadZone = document.getElementById('upload-zone');
uploadZone.addEventListener('dragover',  (e) => { e.preventDefault(); uploadZone.classList.add('drag-over'); });
uploadZone.addEventListener('dragleave', ()  => uploadZone.classList.remove('drag-over'));
uploadZone.addEventListener('drop', (e) => {
  e.preventDefault();
  uploadZone.classList.remove('drag-over');
  if (e.dataTransfer.files[0]) handleFile(e.dataTransfer.files[0]);
});

document.getElementById('demo-btn').addEventListener('click', () => {
  renderData(DEMO_DATA);
  showToast(t('toast.demoLoaded'), 'success');
});

// Undo what renderData shows: empty map, no statistics or report, and forget the
// auto-restored dataset so a reload stays empty. Settings and saved analyses stay.
function clearData() {
  currentData = [];
  conversation = [];
  lastAiText = '';
  SiteSession.forgetSession(localStorage, location, history);

  if (markerLayer)   { map.removeLayer(markerLayer);   markerLayer = null; }
  if (heatLayer)     { map.removeLayer(heatLayer);     heatLayer = null; }
  if (boundaryLayer) { map.removeLayer(boundaryLayer); boundaryLayer = null; }
  map.setView([38.7223, -9.1393], 2);

  document.getElementById('map-empty').classList.remove('hidden');
  for (const id of ['map-overlay', 'map-view-toggle', 'stats-section', 'charts-section', 'table-section']) {
    document.getElementById(id).style.display = 'none';
  }
  for (const id of ['export-csv-btn', 'export-geojson-btn', 'export-pdf-btn', 'share-link-btn',
                    'copy-report-btn', 'ai-followup', 'clear-btn']) {
    document.getElementById(id).style.display = 'none';
  }
  document.getElementById('analyze-btn').disabled = true;
  document.getElementById('save-history-btn').disabled = true;
  document.getElementById('csv-input').value = '';
  document.getElementById('point-count').textContent = t('header.pointsLoaded', { n: 0 });
  document.getElementById('ai-body').innerHTML = INITIAL_AI_BODY;
  applyLanguage(currentLang);  // translates the restored placeholder text
  showToast(t('toast.cleared'), 'success');
}

document.getElementById('clear-btn').addEventListener('click', clearData);

// ─── Export: CSV / GeoJSON / PDF / Share link ─────────────

document.getElementById('export-csv-btn').addEventListener('click', () => {
  if (!currentData.length) return;
  const stats = computeSiteStats(currentData);
  const header = 'lat,lon,elevation,slope,azimuth,rating,shading_risk,elevation_outlier';
  const rows = currentData.map((pt, i) =>
    [pt.lat, pt.lon, pt.elevation ?? '', pt.slope ?? '', pt.azimuth ?? '', stats.ratings[i], stats.shadingFlags[i], stats.outlierFlags[i]].join(',')
  );
  downloadBlob(new Blob([[header, ...rows].join('\n')], { type: 'text/csv' }), 'solar-site-analysis.csv');
  showToast(t('toast.csvExported'), 'success');
});

document.getElementById('export-geojson-btn').addEventListener('click', () => {
  if (!currentData.length) return;
  const geojson = SiteExport.buildGeoJSON(currentData, computeSiteStats(currentData));
  downloadBlob(new Blob([JSON.stringify(geojson, null, 2)], { type: 'application/geo+json' }), 'solar-site-analysis.geojson');
  showToast(t('toast.geojsonExported'), 'success');
});

document.getElementById('export-pdf-btn').addEventListener('click', () => {
  if (!currentData.length) return;
  const stats = computeSiteStats(currentData);
  document.getElementById('print-meta').textContent =
    `${new Date().toLocaleString()} · ${currentData.length} pts · ${stats.optTilt.toFixed(0)}° tilt, facing ${stats.facing === 'S' ? 'South' : 'North'} · ${stats.yieldEst.toLocaleString()} kWh/kWp/yr · ${stats.systemLossPct}% system losses` +
    (stats.capacity ? ` · ${(stats.capacity.kWp / 1000).toFixed(2)} MWp DC, ${Math.round(stats.capacity.mwhP50).toLocaleString()} MWh/yr (P50)` : '');
  document.getElementById('print-monthly').innerHTML = SiteExport.monthlyYieldTableHTML(
    stats.seasonal,
    t('print.months').split(','),
    t('print.monthly', { annual: stats.yieldEst.toLocaleString(), source: yieldSourceLabel(stats) }),
  );
  window.print();
});

function b64encodeUnicode(str) {
  return btoa(encodeURIComponent(str).replace(/%([0-9A-F]{2})/g, (_, hex) => String.fromCharCode(parseInt(hex, 16))));
}

function b64decodeUnicode(str) {
  return decodeURIComponent(atob(str).split('').map(c => '%' + ('00' + c.charCodeAt(0).toString(16)).slice(-2)).join(''));
}

function encodeShareData(data) {
  const compact = data.map(p => [p.lat, p.lon, p.elevation, p.slope, p.azimuth]);
  return b64encodeUnicode(JSON.stringify(compact)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function decodeShareData(urlSafeB64) {
  let b64 = urlSafeB64.replace(/-/g, '+').replace(/_/g, '/');
  while (b64.length % 4) b64 += '=';
  const compact = JSON.parse(b64decodeUnicode(b64));
  return compact
    .map(([lat, lon, elevation, slope, azimuth]) => ({ lat, lon, elevation, slope, azimuth }))
    .filter(p =>
      typeof p.lat === 'number' && p.lat >= -90 && p.lat <= 90 &&
      typeof p.lon === 'number' && p.lon >= -180 && p.lon <= 180 &&
      (p.elevation == null || (p.elevation >= -500 && p.elevation <= 9000)) &&
      (p.slope     == null || (p.slope     >= 0    && p.slope     <= 90)) &&
      (p.azimuth   == null || (p.azimuth   >= 0    && p.azimuth   <= 360))
    );
}

document.getElementById('share-link-btn').addEventListener('click', async () => {
  if (!currentData.length) return;
  const url = `${location.origin}${location.pathname}#s=${encodeShareData(currentData)}`;
  if (currentData.length > 300) showToast(t('toast.shareLong'), '');
  try {
    await navigator.clipboard.writeText(url);
    showToast(t('toast.shareCopied'), 'success');
  } catch {
    window.prompt(t('toast.shareCopyFallback'), url);
  }
});

// ─── History (named local saves) ──────────────────────────

function loadHistory() {
  try { return JSON.parse(localStorage.getItem(HISTORY_STORAGE) || '[]'); } catch { return []; }
}

function saveHistoryList(list) {
  try { localStorage.setItem(HISTORY_STORAGE, JSON.stringify(list.slice(0, HISTORY_LIMIT))); } catch { /* ignore */ }
}

function renderHistoryList() {
  const list = loadHistory();
  const container = document.getElementById('history-list');
  container.innerHTML = '';

  if (!list.length) {
    const empty = document.createElement('div');
    empty.className = 'history-empty';
    empty.textContent = t('history.empty');
    container.appendChild(empty);
    return;
  }

  list.forEach(entry => {
    const row = document.createElement('div');
    row.className = 'history-item';

    const main = document.createElement('button'); // a button, so it is reachable with Tab and Enter
    main.type = 'button';
    main.className = 'history-item-main';
    main.setAttribute('aria-label', t('aria.historyLoad', { name: entry.name }));
    const name = document.createElement('div');
    name.className = 'history-item-name';
    name.textContent = entry.name;
    const meta = document.createElement('div');
    meta.className = 'history-item-meta';
    meta.textContent = `${entry.data.length} pts · ${new Date(entry.savedAt).toLocaleDateString()}`;
    main.appendChild(name);
    main.appendChild(meta);
    main.addEventListener('click', () => {
      renderData(entry.data);
      showToast(t('toast.historyLoaded', { name: entry.name }), 'success');
    });

    const del = document.createElement('button');
    del.className = 'history-item-delete';
    del.type = 'button';
    del.textContent = '×';
    del.title = t('aria.historyDelete', { name: entry.name });
    del.setAttribute('aria-label', del.title);
    del.addEventListener('click', (e) => {
      e.stopPropagation();
      saveHistoryList(loadHistory().filter(x => x.id !== entry.id));
      renderHistoryList();
    });

    row.appendChild(main);
    row.appendChild(del);
    container.appendChild(row);
  });
}

document.getElementById('save-history-btn').addEventListener('click', () => {
  if (!currentData.length) return;
  const name = window.prompt(t('history.promptName'), `Site ${new Date().toLocaleDateString()}`);
  if (!name) return;
  const list = loadHistory();
  list.unshift({ id: Date.now().toString(36), name: name.slice(0, 60), savedAt: Date.now(), data: currentData });
  saveHistoryList(list);
  renderHistoryList();
  showToast(t('toast.historySaved'), 'success');
});

// ─── Last-session auto-restore ────────────────────────────

function saveLastSession(data) {
  try { localStorage.setItem(LAST_SESSION_STORAGE, JSON.stringify(data)); } catch { /* ignore */ }
}

function loadLastSession() {
  try {
    const raw = localStorage.getItem(LAST_SESSION_STORAGE);
    return raw ? JSON.parse(raw) : null;
  } catch { return null; }
}

// ─── Language switch ───────────────────────────────────────

document.getElementById('lang-switch').addEventListener('click', (e) => {
  const btn = e.target.closest('button[data-lang]');
  if (btn) applyLanguage(btn.dataset.lang);
});

// ─── Copy AI report ───────────────────────────────────────

document.getElementById('copy-report-btn').addEventListener('click', async () => {
  if (!lastAiText) return;
  try {
    await navigator.clipboard.writeText(lastAiText);
    showToast(t('toast.copySuccess'), 'success');
  } catch {
    showToast(t('toast.copyFail'), 'error');
  }
});

// ─── Init ───────────────────────────────────────────────────

const initialLang = (() => {
  try {
    const saved = localStorage.getItem(LANG_STORAGE);
    return (saved === 'pl' || saved === 'en') ? saved : 'en';
  } catch { return 'en'; }
})();
applyLanguage(initialLang);

(function bootstrapData() {
  if (location.hash.startsWith('#s=')) {
    try {
      const data = decodeShareData(location.hash.slice(3));
      if (data.length) {
        renderData(data);
        showToast(t('toast.shareLoaded'), 'success');
        return;
      }
    } catch (e) { console.warn('[Solar Site] Failed to load share link:', e); }
  }
  const last = loadLastSession();
  if (last && last.length) {
    renderData(last);
    showToast(t('toast.lastSessionRestored'), 'success');
  }
})();
