# Changelog

All notable changes to this project are documented here. The format follows
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and the project uses
[Semantic Versioning](https://semver.org/).

## [Unreleased]

### Added
- AI report without your own API key: a Node backend on Google Cloud Run (`server/`)
  owns the prompt, streams Claude Haiku 5.5's answer and enforces 50 reports a day
  (Firestore), 10 per visitor, request size limits and an origin check; the key is in
  Secret Manager. One report costs about $0.0011 (#21).
- **Clear data** button: back to the start screen, and the auto-restored last session is
  forgotten so a reload stays empty; saved analyses and settings stay (#23).
- **Projected survey coordinates:** CSV files with `easting`/`northing` (or `x`/`y`) in
  UTM (any zone, north or south), PL-1992, PL-2000 zones 5–8 or PT-TM06 are converted
  to lat/lon on load (`crs.js`, Krüger series, checked against PROJ to 0.1 mm). A wrong
  zone or swapped columns is reported instead of plotted (#27).
- **Year-to-year yield, P50 / P90:** the yield model runs on NASA POWER's monthly data
  for every year since 2001; P50, P90 (normal approximation, empirical 10th percentile as
  a check) and a chart of each year. Warsaw at 35° S: P50 990, P90 936 kWh/kWp, 4.2%
  year-to-year variation. Weather variability only (#29).
- **Economics per kWp, in any currency:** with your investment, energy value and real
  discount rate, the app shows first-year revenue, LCOE, payback, NPV and IRR for the P50
  and the P90 yield; defaults only for degradation (0.5 %/yr) and lifetime (25 years)
  (`economics.js`, #31).
- **Horizon shading from terrain, worldwide:** on request, 577 Copernicus DEM heights
  (Open-Meteo) around the site give the skyline in 48 directions; the sun below it gives
  no beam, in every yield the app shows. Skyline within 1.1–2.0° of PVGIS, shading loss
  within 1.7 points of PVGIS on average at five mountain sites (`horizon.js`, #33).
- **Terrain from the survey.** A least-squares plane through the surveyed heights gives the
  site's slope, the direction it falls towards, its north–south and east–west grade and the
  RMS of the heights about it (a "Terrain" card, the AI prompt and five GeoJSON fields).
  Local metres from the WGS84 radii agree with pyproj's tangent plane to 2 mm on a 3 km site,
  and the plane matches numpy; points along one line give no plane (#63).
- **Rows on sloping ground.** Row spacing, row count, capacity and site economics follow the
  terrain plane's north–south grade: the GCR scales by 1 + grade / tan(winter noon sun),
  about ±20% for ±5% in Warsaw. Checked against pvlib's shaded fraction at 24 cases. The GCR
  is capped at 1, which also fixes an error for steep panels near the equator (#65).
- **Bifacial modules.** A bifaciality setting adds the rear side of the fixed rows: a 2-D
  infinite-sheds view-factor model (sky through the gap, the partly shaded ground, low sun
  from behind) over the mean day, within 0.03% of pvlib's rear irradiance at 7 sites, 12
  months and 4 row geometries. Shown on a Bifacial card, in the AI prompt and the GeoJSON;
  capacity energy, economics and P90 stay monofacial (#67).
- **Bifacial P50 / P90 and economics.**
  - The rear side is computed for every year since 2001, which gives a bifacial P50 / P90 and the site's bifacial energy.
  - The economics table shows how much more per kWp bifacial modules may cost and still match the monofacial NPV, at P50 and the 10-year P90. Warsaw at 39°: +107 / +102 kWh/kWp a year to pay for it.
  - An optional extra investment adds bifacial P50 and P90 columns.
  - The rear model's own uncertainty is not in the P90 (#69).
- **Ground albedo setting.** Choose the ground under the rows from pvlib's surface table (grass 0.20, the default;
  fresh grass, bare soil, sand, concrete, urban) or enter a measured value. It applies to every yield, the tracker and
  the P50/P90. The Bifacial card shows what +0.1 of albedo adds. Warsaw at 39°: the bifacial gain goes from +10.3%
  on grass to +17.4% on sand (#71).
- **Bifacial trackers.**
  - With a bifaciality set, the tracker rows get a rear side: the infinite-sheds model at each moment's rotation, with
    backtracking and the limit, within 0.03% of pvlib at 7 sites and 4 settings.
  - The economics compare a bifacial tracker with bifacial fixed rows.
  - The AI prompt now also carries the bifacial modules' economics.
  - The ground's average sky view is now in closed form, 1 − GCR·(F_front→sky + F_rear→sky). It equals pvlib's
    integral to 1e-15 and removes the unused row height (#73).
- **Tracker P50 / P90.**
  - The tracker rows run on every year since 2001, monofacial and bifacial, with the tracker's own 5.6% estimate
    uncertainty.
  - The economics table gets a tracker P90 column and the break-even at P50 and at the 10-year P90.
  - At P90 the tracker's lead over the fixed array is 2.5–3 points smaller at all seven sites. At Warsaw it goes
    from +8.8% to +6.3% (#75).
- **Snow.**
  - Townsend's monthly snow loss, the same as pvlib's `loss_townsend` to 5e-10, on NASA POWER daily snowfall and
    humidity at a 10:1 snow-to-water ratio.
  - The snow-covered ground counts at albedo 0.65.
  - It reaches every yield and each year of the P50 / P90, for fixed rows, trackers and bifacial rows.
  - The setting is the rows' lower edge (1 m, blank = off).
  - The fixed rows lose 2.7% a year at Warsaw and 5.7% at Oslo (#77).
- **Shading between fixed rows.**
  - The front of the capacity card's rows now sees its neighbours (infinite rows): the beam shaded by the row in
    front, the sky it hides, and Martínez's bypass-diode loss (2 blocks by default, blank = linear).
  - It matches pvlib's `infinite_sheds`, `shaded_fraction1d` and `direct_martinez`.
  - At the winter-noon spacing the rows lose 2–3% of their light and 2.6–6.6% of their yield (#79).
- **Row density economics.**
  - The economics card sweeps the fixed rows' GCR from 0.15 to 0.8, with the shading between rows.
  - It shows the GCR with the lowest LCOE (with a new land lease per ha) and the GCR with the highest NPV on the
    parcel, against the winter-noon rule, in two charts and a table.
  - In an illustration at Warsaw, filling the parcel pays best at GCR 0.45 against the rule's 0.31 (#81).
- **Shading between the rows on sloping ground.**
  - The fixed rows and the bifacial rear now stand on the surveyed north–south grade, in closed form.
  - The beam is shaded as pvlib's `shaded_fraction1d` with `cross_axis_slope`.
  - A face looking downhill can see the distant ground below the horizon.
  - The view factors are checked against ray casting to 10⁻⁷.
  - Shaded as if flat, rows on a +5% slope lost up to twice as much as they do. Rows spaced for their slope
    lose about as much as on flat ground (#83).
- **Row density with the tilt free.**
  - At each GCR the density sweep also finds the tilt with the highest yield, by a warm-started hill climb.
  - It gives the lowest LCOE and the highest site NPV at that tilt, next to the array's tilt: a second curve
    on both charts, a chart of the best tilt and two more rows in the table.
  - In the Warsaw illustration, filling the parcel pays best at GCR 0.675 and 13°, 27% more than at 39° (#85).
- **The losses' uncertainty in the P90.**
  - σ now adds soiling (2.0%, IEA PVPS T13-12 Table 9) and availability (2.3%, fitted to NREL's fleet
    mean 97.9% and P90 0.95). The 10-year P90 also adds the degradation rate (±0.5 %/yr, IEA Table 15).
  - The P90 tooltip lists the terms and the P90 without them. The tracker, bifacial and economics P90 carry them too.
  - At the seven validation sites the 10-year P90 falls by 1.5–2.5 points of the P50 (Warsaw 989 → 969) (#87).
- **Soiling by climate and tilt.**
  - The site's Köppen–Geiger class comes from NASA POWER's monthly temperature and precipitation (Peel et al. 2007),
    and soiling follows IEA PVPS T13-12 Table 8 by class and tilt (below 5°, 5–15°, above 15°) in place of the 2% the
    system losses hold. A setting switches it off.
  - Ordinary tilts gain 1–1.5% at most validation sites, Cairo (BWh) loses 2%. In the Warsaw density illustration the
    NPV optimum moves from GCR 0.675 at 13° to 0.625 at 16°, above the 15° step (#89).
- **Grid connection limit.**
  - An optional AC limit in MW. One year of NASA POWER hourly data at the array's orientation gives the share
    clipped at the site's DC/AC ratio (a lower bound: hourly means smooth short peaks).
  - It comes off the capacity card's energy, the fixed array's economics and each spacing of the density sweep, which
    gets a DC/AC column. At 0.6 MW on 1 ha, Warsaw's tilt-free NPV optimum moves from GCR 0.625 at 16° to 0.525 at 24° (#91).
- **Grid connection limit for the tracker.**
  - The single-axis tracker is clipped on the same connection at its own DC/AC, from its own hourly profile with
    backtracking. This applies to the tracker card's energy and to its comparison with the fixed array; bifacial
    comparisons stay unclipped.
  - At the same DC/AC the tracker clips less at high latitudes (Warsaw 0.82 vs 2.28% at 1.5), which corrects the #91
    note. On 1 ha in Lisbon at 0.5 MW the fixed layout's 898 kWp clip 12%, and the tracker break-even rises from 330 to 508/kWp (#93).
- **Bifacial rear in the hourly model.**
  - The hourly model has the rear side, from the same infinite-sheds model hour by hour. It is within 0.07% of
    pvlib's infinite_sheds on every daylight hour of 2020 at seven sites, fixed and tracker.
  - With a grid connection the bifacial layouts are clipped on their own profiles, so every economics comparison
    is clipped on both sides. In Lisbon on 1 ha at 0.5 MW, bifacial modules pay off up to 55/kWp instead of 101 (#95).
- **Site works per hectare.**
  - A one-time economics field for the density sweep: fence, roads, site preparation and the cable across the rows.
    It counts as capex on each kWp's land in the LCOE and on the whole parcel in the site NPV.
  - It moves the lowest-LCOE spacing denser (Warsaw 0.15 → 0.30 at 30,000/ha) and never moves the site-NPV optimum.
  - It corrects the #81 note, which said that leaving these costs out favours dense rows (#97).
- **Best tilt with the grid limit:** with the tilt free, the density sweep picks the tilt that
  leaves the most energy after clipping. It drops by 1–3° at the NPV optimum, for at most
  0.5% more NPV (#99).
- **Study: east–west layouts under a grid limit** (`tools/east-west-study.mjs`): east–west
  yields less per kWp than south at any DC/AC, and a tight connection widens the gap. To match
  south it must cost 15/kWp less in Warsaw without a limit, and 78 on 0.5 MW for 1 ha (#101).
- **Grid connection size:** a new economics input, the connection's one-time cost per MW AC.
  With it the economics card shows the connection size and DC/AC that maximise the array's NPV.
  Warsaw 1.21 and Lisbon 1.18 at 50,000/MW, rising with the cost (#103).
- **Study: what solar energy is worth on the Polish day-ahead market** (`tools/price-study.mjs`,
  prices CC BY 4.0 from SMARD.de via Energy-Charts). In Warsaw the value factor fell from 1.04
  (2020) to 0.58 (2025). The best orientation by revenue turned to 46° at 150°, for 2.7% more
  revenue, and stopping at negative prices adds 4.5% (#105).
- **Market value in the economics card:** an *Energy price* setting, flat or the Polish day-ahead
  market 2025. For a site in Poland the fixed array is priced hour by hour on 2025 weather and
  prices; the card shows the value factor and the NPV at market value and switched off below zero.
  Your price is read as the year's mean market price, so any currency works (#107).
- **Tracker and bifacial at market value:** with the market setting on, each layout gets its own
  value factor, and the break-even extra investment is shown at the flat price and at market
  value. In Warsaw 2025 the tracker's rises from 76 to 121 per kWp, bifacial's falls from 95 to 61 (#109).
- **Connection size for every layout:** with a connection cost, the tracker, bifacial rows and
  bifacial tracker are each sized on their own hourly profile. The best DC/AC does not depend on
  the investment per kWp, so it is shown even without the extra investment. Warsaw at 50,000/MW:
  fixed 1.21, tracker 1.34, bifacial 1.15 (#111).
- **Connection size at market value:** with the market setting on, each step's kept energy is
  priced at its own value factor. The clipped midday hours were the cheapest of 2025, so the best
  DC/AC rises: Warsaw fixed array 1.20 → 1.48 at 50,000 per MW AC (#113).
- **Switch off below zero:** a market setting. Switched off, the layout comparisons use each
  side's stop factor and the connection steps keep only the hours at or above zero. Warsaw at
  50,000 per MW AC: the fixed array's best DC/AC at market value falls from 1.48 to 1.40 (#115).
- **Study: a battery behind the array** (`tools/battery-study.mjs`): daily dispatch on the Polish
  day-ahead prices by dynamic programming, 85% round trip and 15 years (NREL ATB 2020). In Warsaw
  a battery added under 1 EUR per kWp a year in 2020 and 10–49 EUR in 2025; break-even 240–378
  EUR per kWh of capacity in 2025 (#117).
- **Battery in the economics card:** with the market setting on, a battery's power, duration and
  optional cost per kWh. The card shows its extra revenue, cycles, value factor, break-even cost per
  kWh and NPV, under the grid limit and the rule below zero. The dispatch is shared with the study
  (`battery.js`) (#119).
- **Study: solar's market value in every year 2020–2025** (`tools/price-years.mjs`): the value
  factor fell from 1.04 to 0.95, 0.87, 0.89, 0.71 and 0.58. Split into a seasonal and an hourly
  part, the sunny hours' value fell from 1.07 to 0.62. A 2-hour battery's break-even ranged from
  105 to 319 EUR per kWh of capacity over 2022–2025 (#124).
- **Choose the price year, 2020–2025:** the market value, the layouts' comparisons, the
  connection size and the battery use the chosen year's Polish day-ahead prices on the same
  year's weather. Only that year's prices are fetched; 2025 stays first and unchanged (#126).
- **Study: is one year of hourly data enough for the connection?** (`tools/clipping-years.mjs`)
  Warsaw 2020–2025: the clipped share at DC/AC 1.3 ranges from 0.37% to 0.67% by year, but
  the best connection of any year is within 0.04 DC/AC of the six years' and loses at most
  0.40 per kWp of NPV. One year is enough for the choice (#130).
- **Study: which price year to size the connection on?** (`tools/connection-price-years.mjs`)
  Warsaw, fixed 38°, 50,000 per MW: at market value the best DC/AC goes from 1.20 (2020
  prices) to 1.48 (2025). Sized on 2025, the connection loses 17.6 per kWp of NPV if prices
  are shaped like 2020's; sized on all six years, at most 3.4. Switching off below zero
  halves the stakes, and the tracker stays within 1.33–1.39 (#132).

### Changed
- The AI backend authenticates to the Claude API with workload identity federation:
  the Cloud Run service account's Google ID token is exchanged for a 10-minute Anthropic
  token, so no API key is stored in Secret Manager or anywhere else (#25).
- **Hay–Davies sky model by default** instead of the isotropic sky. Splitting the gap to
  PVGIS showed that most of the low bias for equator-facing arrays came from the
  transposition, not from NASA's data. Mean error of the 7 equator-facing cases −3.8% →
  −0.2%, mean absolute error over 11 cases 3.6% → 2.8%, Warsaw's optimal tilt 36° → 39°
  (PVGIS 39°). Yields rise by 2–7% for well-oriented arrays (Warsaw P50 990 → 1030
  kWh/kWp). East/west arrays and the terrain-shading comparison get slightly worse. The
  isotropic sky stays available as `skyModel: 'isotropic'` (#35).
- **The yield and P50/P90 now cover the same years.** The climatology behind every
  yield is the month-by-month mean of NASA POWER's monthly data for each complete year
  since 2001 (now 2001–2025), the series the P50/P90 already used, so its period is exact
  and the badge, PDF, GeoJSON (`yield_data_years`) and AI prompt name it. Before, the
  yield came from NASA's 2001–2020 climatology and sat 0.35% below the P50 at Warsaw;
  now 0.04%. Yields move by −0.6 … +0.6% at the validation sites; the mean absolute
  error against PVGIS stays 2.75%. NASA's climatology remains the fallback while the
  series loads or if it fails (#39).
- **Beam spread over the day by the Collares-Pereira & Rabl distribution** instead of
  as if the sky were as clear at sunrise as at noon. NASA's hourly data show the
  clearness index falling from 0.66 near noon to 0.45 at 5–6 h from it, so low-sun
  hours, which east and west arrays depend on, got too much beam. Against PVGIS: Lisbon
  east +5.9% → +1.9%, west +2.6% → −1.4%, mean absolute error over 11 cases 2.75% →
  2.20%. Equator-facing yields rise by 0.4–1.6% (Warsaw P50 1030 → 1043 kWh/kWp, Oslo
  now +8.4%), and the terrain-shading gap at Zermatt grows to 5.0 points. The old
  weighting stays available as `beamProfile: 'constant-clearness'`. PVGIS's remaining
  west-over-east advantage is real (clearer afternoons, in NASA's data too), not a
  time-stamp artefact, and is not modelled (#41).
- **P90 with the uncertainty of the estimate, for 1 and 10 years.** The weather's
  year-to-year σ (divided by √10 over ten years) and a 3.8% uncertainty of the estimate
  itself (the model's RMS error against PVGIS at seven sites; 2.3% without Oslo) add in
  quadrature. The P90 card shows the 1-year P90 (Warsaw 35° S: 965 kWh/kWp, was 984
  weather-only), the tooltip the weather-only and 10-year P90 (989), and the economics
  use the 10-year P90 instead of a bad year every year. AI prompt and README explain
  which is which and what is still left out (#43).
- **Capacity of the whole site:** kWp = area × usable share × ground coverage ratio ×
  module efficiency, with the GCR from the existing no-shading-at-winter-noon row
  spacing, 1 / (cos β + sin β / tan α), so the row height cancels out (`capacity.js`).
  A card shows MWp (DC) and MWh a year at P50 / 1-year P90, the economics table the
  site's investment, energy, revenue and NPV, and GeoJSON, PDF and AI prompt include
  it. Module efficiency (default 21%) and usable share (default 100%, gross) are
  settings. Rows and capacity now use the same tilt as the yield (#45).
- **AI models with your own key: Claude Opus 5.5, Sonnet 5.5 (default) and Haiku 5.5**
  instead of Opus 5, Sonnet 5 and Haiku 4.5: Opus 5.5 is cheaper ($4 / $20 vs $5 / $25
  per million tokens) and Haiku 5.5 ten times cheaper than Haiku 4.5 ($0.10 / $0.50).
  The request sends no thinking, sampling or prefill fields (the new models reject
  them) and replays only text, so follow-up questions pass the history-editing check;
  the refusal fallback now covers Opus 5.5 and Sonnet 5.5. Model list and request body
  moved to `claude-request.js`, with tests (#47).
- **Single-axis tracker alternative:** the yield of an ideal tracker on a horizontal
  north–south axis (no rotation limit, backtracking or row shading, as in PVGIS) and its
  gain over the best fixed array, on a card, in GeoJSON and in the AI prompt (Warsaw
  +17.8%, Lisbon +26.8%). `monthlyYield` takes `mounting: 'single-axis'` and an optional
  `trackerLimit`; sky and ground view factors follow the rotation over the day. Against
  PVGIS at the seven validation sites: 5.6% RMS error, gain overrated by 3.3 points on
  average (14 with constant clearness), so the card is labelled an upper estimate (#49).
- **Where the tracker overshoot comes from**, with PVGIS's hourly data at Lisbon, Warsaw
  and Johannesburg: the model puts 4.1–4.6% of the year's DNI below 5° of sun elevation,
  PVGIS 0.9–1.2%, while above 20° they agree. Hottel's clear-sky beam shape fixed the
  tracker (+0.5% mean) but made fixed arrays worse, so the model is unchanged; README
  records both alternatives, a test the evidence (#51).
- **Tracker rows with backtracking, and the tracker layout's capacity.** Rows at a
  ground coverage ratio (setting, default 0.33, the middle of Bolinger & Bolinger's
  0.25–0.40 for tracking plants) turn back towards flat at low sun so they do not shade
  each other. The rotation matches pvlib's `singleaxis` to 5·10⁻⁵° at 1700 sun
  positions. An optional rotation limit is a setting too. The tracker card adds MWp and
  MWh for the site; GeoJSON and AI prompt include GCR, limit, capacity and energy.
  Warsaw at GCR 0.33: 1138 kWh/kWp, +8.9% over the fixed array, −7.6% for
  backtracking, a loss the model overstates because of its low-sun beam (#51) (#53).
- **Tracker economics without a guessed premium.** The economics table shows the
  break-even extra investment: how much more per kWp a tracker may cost before its NPV
  falls to the fixed array's (NPV is linear in the investment, so it is the difference of
  the two NPVs). Optional inputs for the tracker's actual extra investment and O&M add a
  tracker column (LCOE, payback, NPV, IRR) and the tracker layout's whole-site rows at
  its own MWp. Berkeley Lab sources disagree on the premium's sign over the years, so
  there is no default (#55).
- **Hourly data against the mean day, same year as PVGIS (study, model unchanged).**
  `hourlyYield`, `sunPosition` and `parsePowerHourly` in `solar-model.js` run the same
  physics hour by hour on NASA POWER hourly data. NASA's hourly values belong to the hour
  starting at their stamp, measured from the GHI centroid at seven sites (26–32 min before
  solar noon at HH:00). Against PVGIS seriescalc 2020 at seven sites and four mountings,
  hourly data fix the tracker (mean error +4.9% → −2.8%) and the low-sun DNI (0.9–1.1%
  below 5°, PVGIS 0.9–1.2%), but fixed arrays get slightly worse, so over 28 cases the
  mean day stays closer (MAE 3.66% vs 3.98%) and the app keeps it (#57).
- **Hourly study: NASA's beam/diffuse split ruled out (study, model unchanged).**
  NASA's hourly DNI·cos Z + DHI closes on GHI within 3% at seven sites, and an Erbs (1982)
  re-split, checked against pvlib, does worse (fixed arrays MAE 3.74% vs 3.61%; mean day
  2.94%). The gap on fixed arrays is mostly the T + 20 °C rule applied to warm daylight
  hours (1.5–5.7 °C above the monthly mean): without the temperature term, hourly data and
  the mean day agree within 0.2% on equator-facing arrays (#59).
- **Hourly study: module temperature and power as PVGIS (study, app unchanged).**
  `hourlyYield` options `moduleTemp: 'faiman'` (PVGIS's c-Si U0 26.9, U1 6.2, NASA hourly
  WS10M) and `power: 'huld'` (Huld 2011, PVGIS 5 c-Si), checked against pvlib. Both bring
  hourly data closer to PVGIS 2020 than T + 20 °C (Faiman: MAE 3.37% over 28 cases, against
  3.98%) and beat the mean day over all 28 (3.66%), but not on fixed arrays (3.33% and 3.40%
  against 2.94%), so the app keeps the mean day (#61).

### Fixed
- **README said two fixtures were 2001–2025 climatology.** NASA POWER's header has said
  "January 2001 - December 2025" since late 2026, but the values are still the 2001–2020
  means: they equal NASA's own monthly data averaged over 2001–2020 to 0.0002 kWh/m²/day
  at four sites, while 2001–2025 would differ by up to 0.11. The app's "2001–2020" label
  was right and stays; a test and `tools/check-power-period.mjs` check it (#37).
- **Hourly data from the last complete year:** NASA publishes hourly irradiance about three
  months late, so from 1 January the grid limit and the connection size would have run on a
  year with its last quarter missing, counted as zero output. The app now takes the year
  before when any hour is missing, and names the year used (#128).

### Security
- **Server dependencies:** Firestore client 9.4.1, which drops `cross-spawn`, `glob` and
  `minimatch` and clears 7 alerts (1 critical). The server never called them. The daily cap is
  now tested on the real client against the Firestore emulator, in CI (#122).

## [1.0.0] - 2026-10-01

First tagged release.

### Added
- **Energy yield from satellite irradiance**: monthly and annual kWh/kWp from
  20 years of NASA POWER climatology, isotropic-sky transposition, temperature
  derating and glass reflection losses (`solar-model.js`). Validated against
  PVGIS on 11 cases: mean absolute error 3.6% (the previous latitude-only
  formula: 15.5%). (#10)
- Climate-specific optimal tilt, found numerically.
- **Annual yield vs tilt chart** marking the optimum and the surveyed tilt with
  its share of the optimum. (#13)
- Orientation card comparing the surveyed orientation with the site's optimum.
- European Excel CSVs: semicolon separators, decimal commas, UTF-8 BOM and
  common header aliases. (#2)
- `node --test` suite (27 tests) and a GitHub Actions workflow.

### Changed
- CSV parsing moved to `csv.js` and survey geometry to `geometry.js`, both
  testable in Node. (#2, #12)
- Zoom control moved so it no longer covers the site badges.

### Fixed
- **The map showed "API KEY REQUIRED"** for every visitor after CARTO started
  requiring a key; switched to OpenStreetMap tiles.
- **Average azimuth** was an arithmetic mean, so 350° and 10° averaged to 180°;
  north-facing southern-hemisphere sites got a wrong compass and a ~19% lower
  yield. Now a circular mean.
- **Semicolon CSVs were silently misread** (`38,7223;-9,1393;145` became
  lat = lon = elevation = 38). (#2)
- **Outlier detection could never fire on 4–5 points** (mean ± 2σ is bounded by
  (n−1)/√n σ); now a median/MAD modified z-score. (#12)
- AI reports: `max_tokens` too low for models that think first, unescaped model
  output rendered as HTML, and silent failures on refusals or stream errors.

## Earlier development (2026-03 to 2026-09)

Interactive Leaflet map with clustering and heatmap, site statistics, rating,
shading and outlier heuristics, charts, saved analyses, CSV/GeoJSON/PDF exports,
share links, EN/PL interface and an AI site report with follow-up chat.

[1.0.0]: https://github.com/wyplerszymon0-lab/Solar-site-intelligence/releases/tag/v1.0.0
