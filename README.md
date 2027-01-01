# Solar Site Intelligence Dashboard

> AI-powered geodetic data analysis tool for photovoltaic site assessment

**[Live Demo →](https://wyplerszymon0-lab.github.io/Solar-site-intelligence/)**

## In 60 seconds

Upload a geodetic survey of a site, or click **Load Demo Data**. The app maps the points and works out the site's yield and best tilt from NASA POWER satellite data. It then sizes the rows, capacity, grid connection and economics, and writes an AI site report. Everything runs in the browser: no build, no sign-up, no API key.

![The demo survey near Lisbon: points on the map, site statistics, charts and the economics inputs](docs/demo.gif)

- **Validated, not fitted.** The yield is within 2.2% of PVGIS 5.3, the EU reference tool, on average over 11 sites and orientations. No parameter was fitted to it ([validation](#validation-against-pvgis)). The tracker, bifacial and row-shading models are checked against pvlib ([tracker](#single-axis-tracker-issue-49), [bifacial](#bifacial-modules-issue-67)).
- **Energy at market value.** Six years of Polish day-ahead prices show Warsaw's solar energy falling from 1.04 to 0.58 of the average price between 2020 and 2025 ([every year](#every-year-from-2020-to-2025-issue-124)). The app prices each hour and sizes a battery behind the array.
- **Decisions, not just numbers.** The grid connection is sized for the best NPV. Sizing it on the wrong price year can cost up to 2.9% of the investment, and the best hedge is worked out too ([which price year](#which-price-year-to-size-on-issue-132)).
- **Built like production code.** There are 308 automated tests, CI with CodeQL and Dependabot, and changes go through issues and pull requests (65 merged so far). The AI backend runs on Google Cloud Run with no stored secrets ([backend](#ai-backend-google-cloud-run)).
- **Negative results are kept.** Some hypotheses failed, and the README records them:
  - the time-stamp explanation for the east–west gap ([#41](#why-east-and-west-arrays-were-the-largest-errors-issue-41)),
  - hourly data beating the mean day ([#57](#hourly-data-instead-of-the-mean-day-issue-57)),
  - east–west rows winning on a tight connection ([#101](#eastwest-layouts-issue-101)).

---

## Overview

This project was born from hands-on experience conducting geodetic surveys for photovoltaic installations during an Erasmus+ internship in Portugal. The goal was to automate the analysis process that surveyors typically do manually — turning raw measurement data into actionable installation recommendations.

Upload your geodetic CSV, visualize measurement points on an interactive map, and get an AI-generated site assessment in seconds.

## Features

**Map & site geometry**
- **Interactive map visualization** — measurement points on a dark-themed Leaflet map, color-coded by solar potential (good / mid / poor)
- **Marker clustering & heatmap view** — large surveys (150+ points) auto-cluster; a Markers/Heatmap toggle switches the map view
- **Site boundary overlay** — convex hull drawn around the survey points, used for an accurate area estimate instead of an inflated bounding-box guess

**Site statistics & analysis**
- **Hemisphere-aware facing** — south- or north-facing recommendation, correct on both sides of the equator (azimuths are averaged as angles, so 350° and 10° average to 0°, not 180°)
- **Energy yield from satellite irradiance** — annual and monthly kWh/kWp computed from NASA POWER satellite data for every complete year since 2001 (now 2001–2025) at the exact site, at the surveyed tilt and azimuth (see [Yield model](#yield-model))
- **Climate-specific optimal tilt** — the equator-facing tilt that maximises annual yield for this site's climate, found numerically instead of a latitude rule of thumb
- **Orientation check** — how much yield the surveyed orientation loses versus the optimum at the same site
- **Grid connection limit** — with the site's AC limit in MW, the energy clipped at its DC/AC ratio from one year of NASA POWER hourly data, in the site's energy, its economics, each spacing of the row-density sweep and the single-axis tracker at its own DC/AC (see [Grid connection limit](#grid-connection-limit-issue-91))
- **Climate class and soiling** — the site's Köppen–Geiger class from NASA POWER's temperature and precipitation, and soiling by climate and tilt from IEA PVPS Task 13's table in place of a fixed share of the losses (see [Soiling by climate and tilt](#soiling-by-climate-and-tilt-issue-89))
- **Row-spacing / panel-count estimate** — suggested row spacing and how many rows fit the site, sized to avoid self-shading near the winter solstice
- **Capacity of the whole site** — MWp (DC), MWh a year at P50 and P90, land per MWp and the whole site's investment, revenue and NPV, from the area, the row layout's ground coverage ratio and your module efficiency (see [Site capacity](#site-capacity-issue-45))
- **Single-axis tracker alternative** — the yield of tracker rows on a horizontal north–south axis with backtracking at your ground coverage ratio, the gain over the best fixed array, and the tracker layout's MWp and MWh, from the same data; the ideal tracker is validated against PVGIS and the rotation against pvlib (see [Single-axis tracker](#single-axis-tracker-issue-49))
- **Bifacial modules** — what the rear side of fixed rows adds, from a 2-D view-factor model of the rows (infinite sheds) that matches pvlib's rear irradiance within 0.03% (see [Bifacial modules](#bifacial-modules-issue-67))
- **Terrain as a whole** — the site's slope, the direction it falls towards, its north–south and east–west grade and how uneven the ground is, from a least-squares plane through the surveyed heights, checked against pyproj and numpy (see [Terrain from the survey](#terrain-from-the-survey-issue-63))
- **Shading-risk & outlier flags** — heuristic per-point flags for a taller nearby neighbor on the sun side, or a statistically anomalous elevation reading
- **Site charts** — rating distribution, elevation profile, per-point slope, azimuth compass rose, and monthly yield, all inline SVG

**AI analysis**
- **AI site report** — Claude analyzes your data and returns a structured report (panel configuration, risk factors, recommendations). **No API key needed:** without one, the report comes from a small backend on Google Cloud Run (Claude Haiku 5.5, limited per day); see [AI backend](#ai-backend-google-cloud-run)
- **Follow-up chat** — ask follow-up questions about the report in the same conversation
- **Model picker** — with your own key, choose Claude Opus 5.5, Sonnet 5.5 or Haiku 5.5 depending on quality/speed/cost needs ($4 / $2 / $0.10 per million input tokens, $20 / $10 / $0.50 per million output tokens)

**Data in & out**
- **Saved analyses** — name and save analyses locally (`localStorage`) and reload them later from this browser
- **Auto-restored last session** — reopening the page restores your most recent analysis; **Clear data** returns to the empty start screen and forgets it (saved analyses stay)
- **Exports** — CSV (with ratings/flags), GeoJSON (points + a site boundary polygon carrying the annual and 12 monthly yield values and their source, `nasa_power` or `heuristic`), a printable PDF report with the monthly yield table, and a shareable link that encodes the dataset in the URL (no server involved)
- **Optional local key storage** — the API key can be remembered in this browser only (opt-in, off by default)

**Other**
- **Bilingual UI** — English / Polish toggle; the AI is also asked to respond in the selected language

## Demo

Click **"Load Demo Data (Portugal)"** to instantly load 10 sample measurement points from the Lisbon region — no CSV required.

## CSV Format

The tool accepts CSV files with the following columns:

```csv
lat,lon,elevation,slope,azimuth
38.7223,-9.1393,145,12,175
38.7225,-9.1390,147,11,178
```

| Column | Required | Description |
|--------|----------|-------------|
| `lat` | ✅ | Latitude (decimal degrees) |
| `lon` | ✅ | Longitude (decimal degrees) |
| `elevation` | optional | Elevation above sea level (meters) |
| `slope` | optional | Terrain slope / panel tilt angle (degrees) |
| `azimuth` | optional | Panel orientation (degrees, 180° = south, 0°/360° = north) |

Semicolon-separated files with decimal commas (what Excel saves in Polish, German, Portuguese and most other European locales) work too, as do common header variants such as `Latitude`, `lng`, `Altitude`, `Tilt` or `Bearing`. Rows with invalid values are skipped and listed; values with units attached (`145m`) are rejected rather than guessed.

> Ratings and yield estimates are hemisphere-aware: sites north of the equator are scored against a south-facing (180°) optimum, sites south of the equator against a north-facing (0°) optimum.

### Projected coordinates (UTM, national grids)

Survey instruments usually export plane coordinates, not lat/lon. Pick the file's system under **Coordinates in the file** and use `easting`/`northing` (or `x`/`y`, `E`/`N`) columns instead of `lat`/`lon`:

| System | Where | EPSG |
|--------|-------|------|
| UTM zones 1–60, north or south (WGS84) | anywhere from 80° S to 84° N | 32601–32660, 32701–32760 |
| PL-1992 | Poland | 2180 |
| PL-2000 zones 5–8 | Poland | 2176–2179 |
| PT-TM06 / ETRS89 | Portugal | 3763 |

```csv
x;y;elevation;slope;azimuth
5788456,49;7500833,51;100;10;180
```

In the Polish grids `x` is the northing and `y` the easting (the geodetic convention); in the other systems `x` is the easting. An easting implausibly far from the zone's central meridian (300 km for PL-2000, 1000 km otherwise) is rejected with a hint that the zone is wrong or the columns are swapped, instead of plotting the site somewhere else.

The conversion ([`crs.js`](crs.js)) is the transverse Mercator inverse with the Krüger series to sixth order (Karney 2011), written without a projection library. Tests compare it with PROJ (pyproj) at 21 points on both hemispheres: forward and inverse agree to within 0.1 mm, the rounding of the reference values. Systems that need a datum shift (e.g. the British National Grid on OSGB36) are not supported; ETRS89 and WGS84 are treated as equal, which is within about a metre.

## Usage

1. Open the [live demo](https://wyplerszymon0-lab.github.io/Solar-site-intelligence/)
2. Upload a CSV file or click **Load Demo Data**
3. Click **Analyze Site →** to generate the AI report — free, through the demo backend
4. Optionally enter your own Anthropic API key to pick the model and skip the daily limit

Everything except the keyless AI report runs in the browser.

### A note on the API key

With your own key there is no server in between: the key is used only to call `api.anthropic.com` directly from your own browser tab. That also means you're pasting a real API key into a static webpage — only do this with a key you control, on a device you trust. Check "Remember on this device" only if you want it kept in `localStorage` between visits; leave it unchecked to keep the key session-only.

## Yield model

The browser fetches the site's global and diffuse horizontal irradiance and air temperature from the [NASA POWER](https://power.larc.nasa.gov/) API, month by month for every complete year since 2001. It averages each month over those years (`climatologyFromSeries` in [`solar-model.js`](solar-model.js)) and computes the yield from that mean year. The P50/P90 below run the same model on each year, so the yield and the P50 cover the same years, and the source badge names them: "NASA POWER satellite data 2001–2025". While the series is loading, or if it fails, the app uses NASA's precomputed climatology instead, labelled 2001–2020 (see below why). Both are cached in the browser with their retrieval date, which the badge shows; after 180 days they are fetched again (if that fails, the cached data stays in use):

1. **Transposition to the panel plane**: Hay–Davies anisotropic sky (Hay & Davies 1980; Duffie & Beckman, *Solar Engineering of Thermal Processes*, §2.16): the circumsolar share of the diffuse light, beam / extraterrestrial irradiation each month, is treated like beam light and the rest as an isotropic sky (Liu & Jordan, §2.19). Why it replaced the isotropic sky is explained [below](#where-the-gap-to-pvgis-came-from-issue-35). The beam factor R_b is integrated over the day of each month's representative date, so any tilt, azimuth and hemisphere use one formula. Over that day the beam is spread by the Collares-Pereira & Rabl distribution, which puts less of it near sunrise and sunset than near noon ([issue #41](#why-east-and-west-arrays-were-the-largest-errors-issue-41)).
2. **Reflection at the glass**: ASHRAE incidence-angle modifier (b₀ = 0.05) on the beam, integrated over the day, and on sky and ground radiation at their effective incidence angles (Duffie & Beckman eq. 5.4.1–2).
3. **Losses**: system losses set in the Configuration panel (default 14%, PVGIS's default input; remembered in this browser), −0.4%/°C above 25 °C cell temperature, with cells assumed 20 °C above the monthly mean air temperature. Within the system losses, soiling follows the climate and the tilt ([issue #89](#soiling-by-climate-and-tilt-issue-89)); the validation below keeps it inside the 14%, as PVGIS does.

If NASA POWER can't be reached, the app falls back to the old latitude-based estimate and labels it as such.

**Which years the climatology covers (issue #37).** Since late 2026 the API's header says the climatology covers January 2001 – December 2025. The numbers did not change, though: at Warsaw, Lisbon, Madrid and Johannesburg they equal the mean of NASA's own month-by-month data for **2001–2020**, to within 0.0002 kWh/m²/day. The 2001–2025 mean would differ by 0.04–0.11 kWh/m²/day in some months, and its temperatures by up to 0.6 °C. So the app labels that climatology 2001–2020. `node tools/check-power-period.mjs [lat lon …]` repeats the comparison against the live API, and a test does the same on recorded responses. Since issue #39 the app no longer depends on that label: the climatology it uses is computed from the yearly data, so its period is known exactly. Averaged over 2001–2020, that series reproduces NASA's climatology at all seven validation sites, to within 0.02 kWh/kWp of yield.

### Validation against PVGIS

[PVGIS 5.3](https://re.jrc.ec.europa.eu/pvg_tools/en/) (European Commission JRC) is the reference tool for PV yield in Europe and Africa. No parameter was fitted to it. The PVGIS API cannot be called from a browser (no CORS), which is why the app uses NASA POWER.

| Site | Tilt / facing | PVGIS kWh/kWp | The app: Hay–Davies, beam over the day | Constant clearness (before #41) | Isotropic sky | Isotropic, no reflection losses | Previous formula |
|---|---|---:|---:|---:|---:|---:|---:|
| Lisbon | 35° S | 1579 | 1593 (+0.9%) | 1583 (+0.3%) | 1528 (−3.2%) | 1580 (+0.1%) | 1589 (+0.7%) |
| Madrid | 36° S | 1620 | 1598 (−1.3%) | 1587 (−2.0%) | 1532 (−5.4%) | 1583 (−2.2%) | 1564 (−3.4%) |
| Warsaw | 47° S | 1045 | 1037 (−0.7%) | 1025 (−1.9%) | 974 (−6.8%) | 1008 (−3.6%) | 1387 (+32.7%) |
| Oslo | 54° S | 948 | 1028 (+8.4%) | 1012 (+6.7%) | 943 (−0.5%) | 975 (+2.8%) | 1271 (+34.0%) |
| Cairo | 27° S | 1819 | 1764 (−3.0%) | 1754 (−3.5%) | 1709 (−6.1%) | 1768 (−2.8%) | 1481 (−18.6%) |
| Sydney | 30° N | 1557 | 1510 (−3.0%) | 1502 (−3.5%) | 1463 (−6.0%) | 1514 (−2.7%) | 1538 (−1.2%) |
| Johannesburg | 24° N | 1728 | 1781 (+3.0%) | 1773 (+2.6%) | 1752 (+1.4%) | 1812 (+4.8%) | 1423 (−17.7%) |
| Lisbon | 35° W | 1293 | 1275 (−1.4%) | 1326 (+2.6%) | 1317 (+1.9%) | 1365 (+5.6%) | — |
| Lisbon | 35° E | 1252 | 1275 (+1.9%) | 1326 (+5.9%) | 1317 (+5.2%) | 1365 (+9.0%) | — |
| Lisbon | 15° N | 1154 | 1148 (−0.5%) | 1148 (−0.5%) | 1184 (+2.6%) | 1256 (+8.9%) | — |
| Lisbon | flat | 1372 | 1372 (+0.1%) | 1363 (−0.6%) | 1363 (−0.6%) | 1432 (+4.4%) | — |
| **Mean absolute error** | | | **2.2%** | 2.8% | 3.6% | 4.3% | 15.5% (7 sites) |
| **Mean error, the 7 equator-facing arrays** | | | **+0.6%** | −0.2% | −3.8% | | |

<sub>PVGIS 5.3 PVcalc, 14% losses. The first two model columns average NASA's monthly data over 2001–2025 (issue #39); the isotropic columns use NASA's climatology, 2001–2020 at every site, with constant clearness. Moving from that climatology to the 2001–2025 series shifted the yields by −0.6 … +0.6% and left the mean absolute error at 2.75%. Madrid's and Johannesburg's fixtures were recorded later, under the API's 2001–2025 label, but hold the same 2001–2020 means (issue #37, see [Yield model](#yield-model)).</sub>

The previous formula only knew latitude and happened to be calibrated around Lisbon; it missed cloudy northern climates and sunny low latitudes by 18–34%.

Adding glass reflection losses was a trade-off, kept because it is physically correct and PVGIS models it too. It cut the error for east, west, north-facing and flat arrays from 4.4–9.0% to 0.6–5.2%. With the isotropic sky it also moved well-oriented arrays from a mixed ±3% to a consistently low −0.5…−6.8%.

#### Where the gap to PVGIS came from (issue #35)

The low bias used to be put down to NASA POWER's irradiance data. Splitting the gap in two showed that this was only part of it.

**1. The data.** Horizontal irradiation (GHI), NASA POWER climatology against PVGIS 5.3 MRcalc (2005–2023):

| Site | Isotropic yield vs PVGIS | GHI, NASA vs PVGIS | Left for the model |
|---|---:|---:|---:|
| Lisbon | −3.2% | −0.3% | −2.9 points |
| Warsaw | −6.8% | −2.4% | −4.4 points |
| Oslo | −0.5% | +2.5% | −3.0 points |
| Cairo | −6.1% | −4.3% | −1.8 points |
| Sydney | −6.0% | −1.0% | −5.0 points |

**2. The step to the panel plane.** The ratio of plane-of-array to horizontal irradiation on the same plane (reflection off in the model) is 3.5–5.3% lower than PVGIS's at all five sites (Lisbon 1.101 vs 1.142, Warsaw 1.107 vs 1.169, Oslo 1.180 vs 1.241, Cairo 1.061 vs 1.101, Sydney 1.098 vs 1.149). That is the remainder.

The isotropic sky spreads diffuse light evenly, but on clear days much of it comes from around the sun, which an equator-facing panel faces. **Hay–Davies** (Hay & Davies 1980; Duffie & Beckman §2.16) treats a share A of the diffuse light like beam light. A is the anisotropy index: beam irradiation divided by extraterrestrial irradiation, each month. The rest stays isotropic. It is now the default and removes the low bias: the mean error of the equator-facing arrays goes from −3.8% to −0.2%.

What it does not fix:

- **The data part stays.** With the transposition corrected, the error mostly follows the GHI difference. Oslo, where NASA has 2.5% more than PVGIS, overshoots by 6.1%, and Cairo, with 4.3% less, is 3.6% low. Sydney is the exception: 1.0% less GHI but 3.3% low.
- **East and west get slightly worse**, from +1.9% and +5.2% to +2.6% and +6.0% (fixed in issue #41, [below](#why-east-and-west-arrays-were-the-largest-errors-issue-41)).
- **The terrain-shading comparison gets slightly worse** (below).

The isotropic model stays available as `skyModel: 'isotropic'` in `solar-model.js`.

#### Why east and west arrays were the largest errors (issue #41)

Until issue #41 the model gave Lisbon's east and west arrays the same 1326 kWh/kWp, against PVGIS's 1252 and 1293. That is 4.2% above PVGIS's mean of the two, plus a ±1.6% split the model could not see. Both have a cause, and only the first one is fixed.

**1. Too much beam at low sun (fixed).** The beam factor weighted each moment of the day by extraterrestrial irradiance, as if the sky were as clear at sunrise as at noon. NASA POWER's hourly data for Lisbon (2023) show otherwise: the clearness index (GHI / extraterrestrial) is 0.66 within an hour of solar noon and 0.45 at 5–6 hours from it. It falls even under clear skies (0.74 → 0.53), because the light crosses more air. East and west arrays get most of their beam in those low-sun hours, so they were overrated. The model now spreads each month's beam over the day with the **Collares-Pereira & Rabl** (1979) distribution of global irradiation minus the **Liu & Jordan** (1960) one of diffuse (Duffie & Beckman eqs. 2.13.1–2.13.2). Both are textbook fits, and nothing was fitted to PVGIS.

| Lisbon, 35° | PVGIS | Constant clearness | Collares-Pereira & Rabl |
|---|---:|---:|---:|
| East | 1252 | 1326 (+5.9%) | 1275 (+1.9%) |
| West | 1293 | 1326 (+2.6%) | 1275 (−1.4%) |
| Mean absolute error, 11 cases | | 2.75% | **2.20%** |

It works for both sky models (isotropic 3.6% → 3.0%), and it leaves the optimal tilt at Warsaw where it was (39°). What gets worse:

- **Every equator-facing array rises by 0.4–1.6%**, so their mean error goes from −0.2% to +0.6%, and **Oslo goes from +6.7% to +8.4%**. Oslo was already the largest error, because NASA's GHI there is 2.5% above PVGIS's. The tests give Oslo a limit of 9% and every other case 7%.
- **Terrain shading moves at some sites** (see below). The mean gap to PVGIS improves slightly (2.0 → 1.9 points), but Zermatt goes from 1.9 to 5.0 points.

The old weighting stays available as `beamProfile: 'constant-clearness'` in `solar-model.js`.

**2. Clearer afternoons (not modelled).** PVGIS's west array beats its east array by 3.3%, and the reason is the weather, not a time-stamp artefact. At first a fixed 48-minute offset between PVGIS's all-sky and clear-sky days looked like one. But PVGIS's SARAH values are instantaneous at about HH:10 ([PVGIS manual](https://joint-research-centre.ec.europa.eu/photovoltaic-geographical-information-system-pvgis/getting-started-pvgis/pvgis-user-manual_en)), and PVGIS computes the sun for that same minute (RMS 0.09° in `seriescalc`, 2020). More than 2 h from noon, the afternoon is clearer than the morning in both data sets: by 2.8% in NASA's hourly data for 2023 and by 5.8% in PVGIS's 2005–2023 mean day. In PVGIS 2020, the west array gets 4.8% more beam than the east array, though the afternoons are 1.2 °C warmer. Monthly means cannot show this. Modelling it would need hourly data, about 0.5 MB per site and year, for a ±1.6% effect.

**Known limits.** No near-object shading (buildings, trees); terrain shading is optional (below). The optimal tilt now matches PVGIS's at Warsaw (39°; the isotropic sky gave 36°). NASA POWER's resolution is ~0.5–1°, so coastal and mountain sites mix neighbouring climates.

### Horizon shading from terrain

Mountains and hills block the low sun. **Compute horizon from terrain** samples the ground around the site centre in 48 directions (every 7.5°, PVGIS's step) at 12 distances from 100 m to 25 km, spaced geometrically, and takes the steepest elevation angle in each direction after Earth curvature and refraction (*d*²(1 − 0.13) / 2*R*: a peak 25 km away sits ~43 m lower than on a flat Earth). Heights come from the **Open-Meteo elevation API** (Copernicus DEM GLO-90, global, callable from the browser) ([`horizon.js`](horizon.js)). The free service allows about 600 heights a minute and a few thousand an hour per visitor, so the 577 heights for one site are fetched only on request and kept in this browser.

In the yield model, hours when the sun is below the skyline add no beam irradiance to the plane, and with the Hay–Davies sky no circumsolar light either. Every yield in the app then includes the horizon: the measured orientation, the optimal tilt, P50/P90 and the economics. The chart shows the skyline with the sun's path on 21 June and 21 December.

**Validation against PVGIS**, in two separate parts so the terrain data and the physics can each be judged:

| Site | Skyline vs PVGIS `printhorizon` (RMSE) | Mean skyline, ours / PVGIS |
|------|------|------|
| Zermatt (Alps) | 2.0° | 19.6° / 20.2° |
| Innsbruck (Inn valley) | 2.0° | 8.0° / 9.6° |
| Lisbon (demo) | 1.3° | 2.2° / 2.3° |
| Warsaw (flat) | 1.1° | 1.4° / 1.1° |

The skyline comes out slightly low in valleys: with 12 distances, some ridge crests fall between samples. A denser 1–10 km scheme with 36 directions (same 577 heights), tried only at Zermatt, gave 1.8° instead of 2.0°: too little to give up PVGIS's 7.5° step.

The fixtures behind the tests are recorded with `node tools/make-horizon-fixtures.mjs terrain|physics`.

Yield loss with **PVGIS's own horizon** as input (35° south, 14% losses), compared with PVGIS run with and without its horizon:

| Site | Mean skyline | PVGIS | The app: Hay–Davies, beam over the day | Hay–Davies, constant clearness | Isotropic: beam shaded | Isotropic: beam and sky diffuse shaded |
|------|------|------|------|------|------|------|
| Zermatt | 20.2° | −14.0% | −9.0% | −12.1% | −10.3% | −15.1% |
| Innsbruck | 9.5° | −1.5% | −1.4% | −2.5% | −2.2% | −3.5% |
| Chamonix | 18.9° | −8.9% | −11.3% | −13.5% | −11.6% | −15.7% |
| Hallstatt | 22.5° | −15.8% | −14.3% | −17.2% | −14.6% | −21.4% |
| Bergen | 7.7° | −4.3% | −4.0% | −5.2% | −4.5% | −5.5% |
| Lisbon, Warsaw | 2.2°, 1.1° | 0.0%, 0.0% | — | — | −0.4%, −0.2% | −0.4%, −0.3% |

With the isotropic sky, shading only the beam was within 1.6 percentage points of PVGIS on average at the five mountain sites. Also removing the isotropic diffuse sky behind the skyline doubled the gap (3.3 points), so only the beam was shaded. That choice was made on this comparison, so these five sites are not an independent test of it.

Hay–Davies also hides the circumsolar light whenever the sun is behind the skyline, because that light comes from the sun's direction. That is physically right, but it moves the losses away from PVGIS's: the mean gap is 2.0 points, against 1.6 for the isotropic beam-only case. It is closer at Zermatt and further at the other four, and furthest at Chamonix (4.6 points). PVGIS appears to shade the beam only. The isotropic share of the diffuse light from the hidden sky is still counted, which is physically optimistic in deep valleys.

Spreading the beam over the day (issue #41) puts less of it at low sun, so a skyline that hides the morning and evening sun costs less. The mean gap is now 1.9 points: closer at Innsbruck, Chamonix, Hallstatt and Bergen, further at Zermatt (5.0 points). Zermatt's valley runs north–south, so its mountains hide mostly the low sun, and PVGIS loses more there, probably because the clear alpine air keeps more beam at low sun than a textbook distribution fitted to lowland stations allows.

### Single-axis tracker (issue #49)

Most large solar farms are now built on single-axis trackers: rows on a horizontal north–south axis that turn the modules from east in the morning to west in the evening. A card shows what such a tracker would yield at the site and its gain over the fixed array at the optimal tilt. It assumes rows at the ground coverage ratio from Configuration, with backtracking ([below](#tracker-rows-and-backtracking-issue-53)). The ideal tracker on its own, with no neighbouring rows, gives Warsaw 1231 against 1045 kWh/kWp (+17.8%) and Lisbon 2021 against 1594 (+26.8%).

**The model** ([`solar-model.js`](solar-model.js), `trackerDayFactors`). At each moment of the month's representative day, the modules turn by R = atan(east component / up component of the sun's direction), the angle that brings them closest to the sun. It is the same day, beam spread and Hay–Davies sky as for fixed arrays. Because the module's tilt changes over the day, the sky view factor (1 + cos R)/2 and the ground view factor (1 − cos R)/2 are averaged moment by moment as well, weighted by the day's diffuse and global distributions, and glass reflection is taken at the actual angles. A rotation limit is an option of the model (real trackers stop at ±50–60°; ±60° costs 0.8–1.3% at the seven sites). The app uses none, like PVGIS, whose manual says its tracker "always minimizes the angle between the normal of the module plane and the direction to the sun". It does not mention rotation limits, backtracking or row shading. The app's tracker has none of them either, and it assumes flat ground.

**Validation** against PVGIS 5.3 `PVcalc` with `inclined_axis=1` at 0° slope (a horizontal north–south axis), 14% losses, at the seven sites of the fixed-array validation (fixture recorded by [`tools/make-tracker-fixtures.mjs`](tools/make-tracker-fixtures.mjs)). Nothing was fitted.

| Site | PVGIS tracker, kWh/kWp | The app | Error | Gain over the fixed array, PVGIS / app | Plane-of-array gain, PVGIS / app |
| :--- | ---: | ---: | ---: | ---: | ---: |
| Lisbon | 1960 | 2021 | +3.1% | +24.1% / +26.9% | 1.225 / 1.254 |
| Warsaw | 1222 | 1231 | +0.8% | +16.9% / +18.7% | 1.160 / 1.184 |
| Oslo | 1095 | 1219 | +11.2% | +15.5% / +18.6% | 1.146 / 1.187 |
| Cairo | 2260 | 2292 | +1.4% | +24.3% / +29.9% | 1.233 / 1.283 |
| Sydney | 1891 | 1892 | +0.1% | +21.5% / +25.4% | 1.198 / 1.238 |
| Madrid | 1966 | 2007 | +2.1% | +21.4% / +25.6% | 1.204 / 1.247 |
| Johannesburg | 2116 | 2301 | +8.7% | +22.3% / +29.2% | 1.211 / 1.274 |

<sub>Fixed array: the validation tilt of each site ([table above](#validation-against-pvgis)), equator-facing. Plane-of-array gain: in-plane irradiation of the tracker over that of the fixed array, before temperature and module losses (PVGIS `H(i)_y`; the app without glass reflection, which PVGIS reports separately).</sub>

The RMS error is **5.6%** (3.9% without Oslo), against 3.8% for fixed arrays. The tooltip gives it as the tracker's uncertainty, and a test recomputes it.

**The gain is overrated, by 3.3 points on average.** The overshoot is already in the plane-of-array irradiation, at every site, so it is not temperature or module efficiency. Terrain is not the cause either: PVGIS without its horizon changes by under 0.5%, except Sydney (+3.9%). A tracker gets most of its extra light in the low-sun hours, which is where the model's beam is least certain ([issue #41](#why-east-and-west-arrays-were-the-largest-errors-issue-41)). With constant clearness, the overshoot was 14 points. The Collares-Pereira & Rabl spread brings it down to 3.3, but a textbook distribution of monthly means cannot get it all. Johannesburg (+8.7%), a clear highveld site where most of the beam comes at low sun, shows it most. So the ideal tracker is an upper estimate. Economics and P90 stay for the fixed array, because a tracker has its own costs.

#### Beam at low sun (issue #51)

PVGIS's hourly data locate the overshoot. The table gives the share of the year's direct normal irradiation (DNI, the beam on a surface facing the sun) at each sun elevation. It compares PVGIS 5.3 `seriescalc` for 2020 (horizontal, with components, DNI = Gb / sin h, fixture recorded by [`tools/make-dni-fixture.mjs`](tools/make-dni-fixture.mjs)) with the model's mean days for 2001–2025:

| Sun elevation | 0–5° | 5–10° | 10–15° | 15–20° | 20–30° | 30–45° | 45–90° |
| :--- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Lisbon, PVGIS / model | 0.9 / **4.4%** | 4.4 / 5.1% | 5.2 / 5.9% | 8.5 / 6.7% | 18.2 / 19.1% | 27.8 / 25.0% | 35.1 / 33.8% |
| Warsaw | 1.0 / **4.6%** | 4.8 / 6.3% | 9.4 / 9.0% | 9.2 / 10.0% | 18.3 / 19.5% | 31.9 / 26.5% | 25.4 / 24.0% |
| Johannesburg | 1.2 / **4.1%** | 3.0 / 4.5% | 5.4 / 5.2% | 5.6 / 5.7% | 14.2 / 13.4% | 32.2 / 30.4% | 38.5 / 36.6% |

Below 5° the model has about 4 times PVGIS's share. Above 20° the two agree to within 6 points, and a test checks both. The cause is in the distributions:
- Collares-Pereira & Rabl's global distribution minus Liu & Jordan's diffuse one leaves the DNI roughly constant down to sunrise.
- The real DNI fades as the light crosses more air.

A fixed array facing the equator gets little of that light at a steep angle. An ideal tracker faces it squarely, and that is about the 3 points.

Two textbook alternatives were tried in a prototype, and nothing was fitted:

| Beam over the day | Tracker vs PVGIS: mean / RMS | Fixed arrays: RMS | All 11 fixed cases: MAE | DNI at 0–5°, Lisbon |
| :--- | ---: | ---: | ---: | ---: |
| Collares-Pereira & Rabl (the app) | +3.9% / 5.6% | 3.79% | 2.20% | 4.4% |
| Hottel's clear-sky beam (Duffie & Beckman §2.8; mid-latitude summer, site altitude) | +0.5% / 4.5% | 4.09% | 2.30% | 2.1% |
| Collares-Pereira & Rabl × Hottel's attenuation | −5.7% / 6.9% | 4.40% | 2.72% | 1.1% |

Neither improves everything:
- **Hottel's clear-sky shape** fixes the tracker on average. But it gives fixed arrays slightly larger errors (Lisbon west −3.4%) and too little DNI at 5–20°.
- **The product of the two** overcorrects.

Trying further variants until one matched PVGIS would amount to fitting to it, so the model stays as it is and the tracker card says it is an upper estimate. A real fix needs the hourly data itself, not a better shape for the mean day. That is the same conclusion as for the clearer afternoons ([issue #41](#why-east-and-west-arrays-were-the-largest-errors-issue-41)). Hourly data were then tried ([below](#hourly-data-instead-of-the-mean-day-issue-57)).

#### Hourly data instead of the mean day? (issue #57)

NASA POWER also serves hourly GHI, diffuse irradiance, DNI and temperature. That is about 650 kB per site and year, and the API answers browsers (CORS `*`). The model has an hourly version, `hourlyYield` in [`solar-model.js`](solar-model.js). It uses the same physics as the mean day: Hay–Davies sky, ASHRAE reflection, the same temperature rule, the horizon, and fixed or tracking mounting with backtracking. Only the data differ: the sun is placed at the middle of each hour, so the beam at low sun and any morning/afternoon asymmetry come from the data and not from a distribution.

**The timestamp convention had to be measured.** NASA's documentation does not say whether an hourly value belongs to the hour starting or ending at its stamp, and ±30 minutes moves east and west arrays by 6–12%. The data answer it themselves: with values placed at HH:00 UTC, the day's GHI centroid falls 26–32 minutes before solar noon at all seven sites (median of 2020). So a value covers the hour starting at its stamp. A test checks this, using NASA's data alone and not PVGIS.

**The low-sun beam is right:** hourly NASA DNI puts 0.9–1.1% of the year's DNI below 5° of sun elevation, against PVGIS's 0.9–1.2%. The mean day puts 4.1–4.6% there.

**Validation:** seven sites, the year 2020 on both sides. PVGIS 5.3 `seriescalc` sums for 2020 (1 kWp, 14% losses, no horizon) are compared with the hourly model on NASA's hourly 2020 data and the mean day on NASA's monthly 2020 data. The fixture, recorded by [`tools/make-hourly-fixture.mjs`](tools/make-hourly-fixture.mjs), holds the NASA hours as compact integers, gzipped to 230 kB, and PVGIS's annual sums only.

| Against PVGIS 2020, 7 sites | Hourly: mean / MAE | Mean day: mean / MAE |
| :--- | ---: | ---: |
| Equator-facing, validation tilt | +0.2% / 3.36% | +1.9% / **3.20%** |
| East 35° | −1.2% / 3.85% | +1.2% / **2.48%** |
| West 35° | −2.4% / 3.61% | +2.1% / **3.15%** |
| Tracker (N–S) | −2.8% / **5.10%** | +4.9% / 5.81% |
| **All 28** | −1.5% / 3.98% | +2.5% / **3.66%** |

<sub>The PVGIS tracker is `trackingtype=5` (inclined axis) at 0° slope, the mounting of the [tracker validation](#single-axis-tracker-issue-49). `trackingtype=1` (horizontal N–S axis) gave Sydney, the one PVGIS-ERA5 site, 1360 kWh/kWp, below its fixed array, against 1849 for type 5.</sub>

Hourly data fix what they were meant to fix: the tracker is no longer overrated, and its mean error goes from +4.9% to −2.8%. But they make fixed arrays slightly worse, with errors mostly negative (Cairo −4 to −5%, Sydney −5%), so across all 28 cases the mean day stays a little closer to PVGIS. RMS favours hourly data (4.79 against 5.13%), because the mean day's largest errors are trackers. The issue's rule was to adopt hourly data only if they beat the mean day across the sites, and they do not, so **the app keeps the mean day**. The study and `hourlyYield` stay in the code with their tests, for the day a second year or a better hourly diffuse split tips the balance. The likely suspect was NASA's own hourly split of GHI into beam and diffuse. It was tested next ([below](#is-it-nasas-hourly-split-issue-59)) and ruled out: the gap on fixed arrays is mostly the temperature rule.

##### Is it NASA's hourly split? (issue #59)

No. NASA's three hourly columns agree with each other: over the year's daylight hours, DNI·cos Z + DHI is within −2.6% to +1.8% of GHI at the seven sites. Splitting NASA's GHI again with the Erbs et al. (1982) decomposition, checked against pvlib's `erbs`, makes things worse. It puts more of the light in the diffuse part at six sites of seven, and the MAE against PVGIS 2020 rises:

| Against PVGIS 2020 | NASA split | Erbs split | Mean day |
| :--- | ---: | ---: | ---: |
| Fixed arrays (21) | 3.61% | 3.74% | **2.94%** |
| All 28 | 3.98% | 4.89% | **3.66%** |

The rule set in the issue, Erbs bringing fixed arrays below the mean day, fails, so the split is ruled out.

**What the gap is instead: temperature.** NASA's hourly GHI and DHI sum to the monthly values to within 0.1%, so both models see the same light. The difference is in the temperature rule, cell = air + 20 °C. It was set for the mean day, whose temperature is the 24-hour mean. Hourly data apply it to the actual hour, and the hours that make energy are the warm ones: weighted by irradiance, they are 1.5 °C (Lisbon) to 5.7 °C (Johannesburg) above the monthly mean. On equator-facing arrays, hourly data give 1.7% less than the mean day with the temperature term and 0.2% less without it. East, west and trackers keep a gap without it (−1.4%, −2.6% and −6.2%). That part is the mean day's morning/afternoon symmetry and low-sun beam ([#41](#why-east-and-west-arrays-were-the-largest-errors-issue-41), [#51](#beam-at-low-sun-issue-51)), where the hourly data are the more physical of the two.

So a fair hourly model needs a cell temperature that depends on the hour's irradiance (and wind), as PVGIS uses, and not a fixed +20 °C. That was not tried here, so the rule could not be fitted after seeing the results. It was tried next, with its own rule ([below](#a-module-temperature-as-pvgis-issue-61)). Tests: [`test/hourly-split.test.js`](test/hourly-split.test.js).

##### A module temperature as PVGIS? (issue #61)

PVGIS's [methods page](https://joint-research-centre.ec.europa.eu/photovoltaic-geographical-information-system-pvgis/getting-started-pvgis/pvgis-data-sources-calculation-methods_en) gives its module model:
- **Module temperature:** Faiman (2008), T + G / (U0 + U1·wind), with U0 = 26.9 W/(°C·m²) and U1 = 6.2 W·s/(°C·m³) for free-standing c-Si.
- **Power:** the Huld et al. (2011) efficiency, which also covers the loss at low irradiance.

`hourlyYield` has both as options (`moduleTemp: 'faiman'`, `power: 'huld'`, with PVGIS 5's c-Si coefficients), checked against pvlib 0.16.1. The wind is NASA POWER's hourly WS10M for 2020, recorded by [`tools/make-wind-fixture.mjs`](tools/make-wind-fixture.mjs). The page does not say which wind height PVGIS uses, so 10 m is an assumption. Only published coefficients are used, and nothing is fitted to PVGIS.

| MAE against PVGIS 2020 | Fixed (21) | All 28 | Trackers (7) |
| :--- | ---: | ---: | ---: |
| Hourly, T + 20 °C | 3.61% | 3.98% | 5.10% |
| Hourly, A: Faiman | 3.33% | **3.37%** | **3.52%** |
| Hourly, B: Faiman + Huld | 3.40% | 3.64% | 4.35% |
| Mean day | **2.94%** | 3.66% | 5.81% |

Both variants bring hourly data closer to PVGIS than the fixed +20 °C. Faiman modules run cooler, so A raises yields (mean +1.6% over all 28, against −1.5%), and Huld's low-light loss takes most of that back (B −1.6%). Both beat the mean day over all 28 cases, mostly through the trackers. On fixed arrays neither does. The issue's rule asked for both, so **the app keeps the mean day**. Tests: [`test/hourly-temperature.test.js`](test/hourly-temperature.test.js).

#### Tracker rows and backtracking (issue #53)

An ideal tracker has no neighbours. Real rows stand at a pitch of module width / GCR, and when they turn towards a low sun they shade the next row. **Backtracking** prevents this. Once |cos R| < GCR, the rows turn back towards flat, to R − sign(R)·acos(|cos R| / GCR), the angle at which one row's shadow just ends at the next (Anderson & Mikofski 2020, flat ground). This removes beam shading between rows, at the cost of a larger incidence angle.

**The rotation is checked against pvlib.** `pvlib.tracking.singleaxis` 0.16.1 (horizontal axis pointing south, flat ground; fixture by [`test/fixtures/make-tracker-pvlib.py`](test/fixtures/make-tracker-pvlib.py)) was run at 1700 sun positions: four latitudes, five days, every 10° of hour angle and five GCR / limit / backtracking combinations. Rotation and incidence angle agree with the app's to 5·10⁻⁵°, the rounding of the fixture. A test also checks the geometry itself: after backtracking, a row's shadow is exactly one pitch long.

**Settings** (remembered in this browser):
- **Tracker GCR, default 0.33.** That is the middle of the 0.25–0.40 that [Bolinger & Bolinger (2022)](https://www.energy.gov/sites/default/files/2022-01/lbnl_ieee-land-requirements-for-utility-scale-pv.pdf) give as typical for US tracking plants. They give 0.40–0.50 for fixed-tilt plants.
- **Rotation limit, default none.** PVGIS and pvlib's default have none, and I found no source for a "typical" value. Enter the mechanical stop from the tracker's datasheet. ±60° costs the ideal tracker 0.8–1.3% at the seven validation sites.

**Capacity** follows the fixed-array formula ([Site capacity](#site-capacity-issue-45)) with the tracker GCR. At 0.33 and 21% modules that is 0.69 MWp per hectare, or 1.44 ha per MWp. Bolinger & Bolinger's median for US tracking plants built in 2019 is 0.59 MWdc/ha. That figure is for the modules of that year and for whole fenced areas, so it is a plausibility check, not a validation.

**What backtracking costs, and why it is overstated:**

| GCR | Warsaw | Lisbon | Oslo | Cairo | Johannesburg |
| ---: | ---: | ---: | ---: | ---: | ---: |
| 0.10 | | −2.2% | | | |
| 0.25 | −5.4% | −5.9% | −7.7% | −5.3% | −5.6% |
| 0.33 | −7.6% | −8.1% | −10.6% | −7.2% | −7.6% |
| 0.40 | −9.6% | −10.1% | −13.3% | −9.0% | −9.5% |

<sub>Against the ideal tracker at the same site, no rotation limit, 2001–2025 NASA series.</sub>

Backtracking only acts at low sun. At GCR 0.1 it starts with the sun below about 6°, yet it still costs 2.2% at Lisbon. That is the light the model puts at low sun: about 4 times PVGIS's share of the year's DNI below 5° (see [above](#beam-at-low-sun-issue-51)). The losses in the table are therefore too large, by an amount no available reference can pin down, because PVGIS has no backtracking. The ideal tracker overrates the gain and backtracking overrates the loss, so the card's yield with backtracking (Warsaw 1138 kWh/kWp, +8.9% over the fixed array; Lisbon 1858, +16.6%) is uncertain by several percent in either direction. The card's tooltip and the AI prompt say so.

**Not modelled:** diffuse light blocked by the neighbouring rows, sloping ground (slope-aware backtracking), and a tracker's cost. The economics stay for the fixed array.

### Year-to-year variability (P50 / P90)

The average year is not the whole story: lenders size a solar farm's debt on **P90**, the annual yield exceeded in 9 years out of 10. The app fetches NASA POWER's month-by-month values for every year since 2001 (the CERES-based record the climatology also comes from; earlier years use another satellite product and would mix two records), runs the same yield model on each year at the surveyed orientation, and reports:

- **P50** = the mean;
- **P90** = mean − 1.2816 σ (normal approximation, the usual convention), where σ combines the weather's year-to-year spread with the uncertainty of the estimate itself ([below](#adding-the-uncertainty-of-the-estimate-issue-43)) and of the losses ([soiling, availability, degradation](#adding-the-uncertainty-of-the-losses-issue-87)). The card shows the 1-year P90; the tooltip adds the weather-only P90, its empirical 10th percentile as a check, and the 10-year P90; the economics use the 10-year P90;
- a chart of each year's yield with the P50 and the weather-only P90 lines, years below that P90 in red.

| Site | Years | P50 | Year-to-year σ | P90, weather only | Empirical 10th pct. | **P90, 1 year** | P90, 10 years |
|------|-------|-----|----------------|-------------------|---------------------|-----------------|---------------|
| Warsaw, 35° S | 2001–2025 | 1043 | 4.4% | 984 (−5.6%) | 979 | **955 (−8.4%)** | 969 (−7.1%) |
| Lisbon demo, surveyed 11.9° / 175° | 2001–2025 | 1500 | 2.5% | 1451 (−3.3%) | 1450 | **1394 (−7.1%)** | 1396 (−7.0%) |

<sub>1- and 10-year P90 with the weather and the estimate only, before issue #87: Warsaw 965 / 989, Lisbon demo 1412 / 1425.</sub>

<sub>Weather-only P50 / P90 with constant clearness, before issue #41: Warsaw 1030 / 972, Lisbon demo 1489 / 1440. With the isotropic sky, before issue #35: Warsaw 990 / 936, Lisbon demo 1464 / 1417.</sub>

The yield and the P50 now cover the same years. At Warsaw, 35° S, the yield of the 2001–2025 mean year is 1043.1 kWh/kWp and the P50 is 1042.7. The 0.04% between them is the model's non-linearity (temperature derating, the diffuse share): the yield of the average year is not quite the average of the yearly yields. Before issue #39 the yield came from NASA's 2001–2020 climatology, 1026.2, which put it 0.35% below the P50 for no reason but the five extra years.

#### Adding the uncertainty of the estimate (issue #43)

The spread between years is not the only uncertainty: the yield estimate itself, model and satellite irradiance together, can be off. Lenders' energy assessments add it to the weather and quote two numbers:

- **1-year P90**: σ = √(σ_weather² + σ_estimate²). One bad year, for debt service in any single year.
- **10-year P90**: σ = √((σ_weather/√10)² + σ_estimate²). Over ten years the weather averages out, but an error in the estimate does not.

**σ_estimate = 3.8%** of the yield is measured, not assumed. It is the RMS error of the app's model against PVGIS 5.3 at the seven independent equator-facing sites of the [validation](#validation-against-pvgis) (mean error +0.6%), and a test recomputes it. Its limits:

- **PVGIS is a reference, not the truth.** Its own error is inside this number, in one direction or the other.
- **Seven sites are a small sample, and Oslo dominates.** Without Oslo, where NASA's irradiance is 2.5% above PVGIS's, the RMS is 2.3%.
- **It is an extrapolation elsewhere.** Using it at any site on Earth extrapolates from Europe, North Africa, South Africa and Australia, and from a 1 kWp array at the stated orientations.

The two sites in the table show why both numbers matter (with the figures before #87, in the note under it). In Warsaw the weather varies a lot (σ 4.4%), so the 10-year P90 (989) is above the weather-only P90 (984): averaging ten years removes more uncertainty than the estimate adds. Lisbon's weather is steady (σ 2.5%), so the estimate dominates, and even the 10-year P90 (1425) is well below the weather-only one (1451).

Years NASA has not completed yet are left out of the series.

#### Adding the uncertainty of the losses (issue #87)

The 3.8% cannot cover how far a real plant's losses stray from the system-loss setting. It was measured against PVGIS with the same 14% loss on both sides. Three such terms now go into σ, each from a published source, each as a share of the yield:

| Term | σ | Source | 1-year P90 | 10-year P90 |
|---|---|---|---|---|
| Soiling | 2.0% | IEA PVPS T13-12:2018, Table 9: the uncertainty of the annual soiling loss in Fraunhofer ISE's yield predictions, normal, 2.0% outside Germany at any tilt (0.5–1.0% in Germany) | ✓ | ✓ |
| Availability | 2.3% | NREL PV Fleet data (C. Deline, DNV availability webinar, 2024, preliminary): across 1128 US systems after a start-up of about 6 months, mean availability 97.9% and P90 system availability 0.95. σ = (1 − 0.95 / 0.979) / 1.2816 | ✓ | ✓ |
| Degradation rate | 0.5 %/yr → 2.25% | IEA PVPS T13-12:2018, Table 15: σ of the "system behavior" change rate in its worked example. An error δ in the rate costs about δ (t − 1) in year t, so δ (N − 1) / 2 on average over N years | – | ✓ |

- **How they combine.** All terms are taken as independent and normal and add in quadrature with the weather and the estimate. IEA T13-12 (§4.2.4) calls this the usual simplification.
- **No averaging out.** Unlike the weather, soiling and availability belong to the site and its operation, so they do not shrink over ten years, and the degradation term grows.
- **Why availability fits a 14% loss.** The PVWatts default losses of 14.1% hold 3% for availability (NREL TP-5K00-78720, Table 1), about NREL's measured mean. The P50 stays where it was; only the spread is added.

At the seven validation sites (rows at ¾ latitude, 2001–2025), the 10-year P90 falls by 1.5 to 2.5 points of the P50, which a test checks:

| Site | P50 | 1-year P90, before → now | 10-year P90, before → now | 10-year σ |
|---|---:|---:|---:|---:|
| Warsaw, 35° | 1043 | 965 → 955 | 989 → 969 | 5.5% |
| Lisbon, 29° | 1589 | 1490 → 1472 | 1510 → 1478 | 5.5% |
| Cairo, 23° | 1760 | 1671 → 1647 | 1674 → 1639 | 5.4% |
| Oslo, 45° | 1034 | 965 → 954 | 981 → 961 | 5.5% |
| Madrid, 30° | 1590 | 1487 → 1470 | 1510 → 1479 | 5.5% |
| Sydney, 25° N | 1501 | 1403 → 1387 | 1425 → 1395 | 5.5% |
| Johannesburg, 20° N | 1767 | 1658 → 1638 | 1679 → 1644 | 5.5% |

(kWh/kWp a year; Warsaw at 35° as in the table above.) The steadier the weather, the more the losses dominate: Cairo's year-to-year σ is 1.2%, so its 10-year P90 falls by 2 points. Over ten years the σ is about 5.5% everywhere.

The P90 tooltip lists the terms in % and gives the P90 without them. The fixed, tracker and bifacial P90, the economics (which use the 10-year P90), the GeoJSON and the AI prompt all carry them. The tracker keeps its own estimate uncertainty (5.6%) and gets the same loss terms. The P90 figures in the sections on the tracker (#75), bifacial modules (#69) and snow (#77) were written before this change.

**Limits.**
- **The sources are not this site.** The 2.0% soiling term is one institute's practice. NREL's availability figure comes from US commercial and utility plants and is preliminary. The degradation σ is the input of IEA's worked example, not a fleet statistic.
- **Shapes are simplified.** Availability's long tail of poor plants is cut to a normal, so a really bad plant is less likely here than in the data. Soiling is the same 2.0% at a dusty desert site as in a rainy one.
- **Curtailment is still out.** It depends on the grid and the contract, and there is no general figure to use. Any correlation between years is still out too.

## Economics (per kWp, your prices)

Prices differ by country and change every year, so the app does not guess them: enter the investment per kWp, what a kWh is worth to you (a tariff, a PPA price or the retail price you avoid) and a real discount rate, in any currency. Everything is per kWp, so no plant size is assumed ([`economics.js`](economics.js)).

With yield *Y* (kWh/kWp in year 1), degradation *d*, O&M cost *M* per year, price *p*, investment *C*, real discount rate *r* and lifetime *L*:

- energy in year *t*: *E<sub>t</sub>* = *Y* (1 − *d*)<sup>*t*−1</sup>; cash in year *t*: *E<sub>t</sub> p* − *M*
- **LCOE** = (*C* + Σ *M* / (1+*r*)<sup>*t*</sup>) / Σ *E<sub>t</sub>* / (1+*r*)<sup>*t*</sup>: selling at the LCOE gives NPV = 0, which the tests check
- **NPV** at *r*, **IRR** (the rate where NPV = 0, by bisection; negative for a project that never earns its investment back), **payback** (years until the cumulative cash turns positive, interpolated within the year)

Each is shown for the **P50** and the **10-year P90** yield (see above): the average yield exceeded with 90% confidence, with the uncertainty of the weather, the estimate and the losses, applied to every year. It is a cautious case rather than a forecast.

Defaults only where a typical value is defensible: degradation **0.5 % a year** (the median of field measurements in Jordan & Kurtz, "Photovoltaic Degradation Rates — an Analytical Review", NREL 2013) and a **25-year** lifetime (the usual module performance warranty). O&M defaults to 0. Investment, energy value and discount rate have no default.

Left out: taxes and depreciation, subsidies, loans and their terms, inflation beyond the real rate, inverter replacement, decommissioning, and any change in the value of energy over time.

### Tracker against fixed (issue #55)

How much more a tracker costs than a fixed structure is not settled. The Berkeley Lab "Utility-Scale Solar" editions and the articles about them put the US premium above zero, at about zero or even below it, depending on the year and the source, and the 2024 executive summary gives no figure. So the app does not assume one. It answers the question that needs no premium:

**Break-even extra investment.** NPV is linear in the investment, so a tracker has the same NPV as the fixed array when it costs

Δ*C*\* = NPV<sub>tracker</sub>(*C*, *M* + Δ*M*) − NPV<sub>fixed</sub>(*C*, *M*)

more per kWp. The two NPVs use the same price, rate, degradation and lifetime, each its own P50 yield, and the tracker's extra O&M Δ*M* (optional, 0 if blank). A negative value means the tracker loses even at no extra cost. A test checks that at Δ*C*\* the two NPVs are equal. Without degradation, Δ*C*\* reduces to (*p* ΔY − Δ*M*) × the annuity factor, and a second test checks that.

For example, at Warsaw (fixed P50 1043, tracker 1138 kWh/kWp at GCR 0.33) the break-even is 99 per kWp with these prices, which are only an illustration: 650 per kWp, 0.08 per kWh, O&M 12 a year, 6% real, 30 years, 0.5%/yr degradation. With 3 a year of extra O&M for the tracker it is 58.

**With the actual extra investment** entered, the tracker gets its own column: LCOE, payback, NPV and IRR. The whole-site rows compare each layout at its own MWp on the same land, because a tracker layout fits a different capacity (GCR 0.33 against the fixed rows' GCR). So a tracker can win per kWp and lose per site, or the reverse.

**How far to trust it.** The tracker yield is uncertain by several percent in either direction (the ideal tracker overrates the gain, and backtracking overrates the loss; see [Single-axis tracker](#single-axis-tracker-issue-49)). In the example, 1% more tracker yield raises the break-even by 12 per kWp, so ±5% moves it by about ±60, against 99. Read the break-even as an order of magnitude to compare with real quotes. The tracker's P90 came later, in [#75](#tracker-p50--p90-issue-75).

#### Tracker P50 / P90 (issue #75)

The tracker rows run on every year since 2001 as the fixed array does: monofacial, and bifacial when a bifaciality is set. Their P90 takes the tracker's own estimate uncertainty, 5.6 % RMS against PVGIS ([#49](#single-axis-tracker-issue-49)), instead of the fixed array's 3.8 %. The tracker card shows the P50 / P90 and the site's energy at both, and the economics table gets a tracker P90 column. The break-even is given at P50 and at the 10-year P90, each against the fixed array's P50 or P90 (bifacial against bifacial, #73).

| Tracker GCR 0.33, fixed rows at ¾ latitude | Tracker P50 / 10-year P90 | Fixed P50 / 10-year P90 | Tracker lead at P50 | Tracker lead at P90 |
|---|---:|---:|---:|---:|
| Warsaw | 1137 / 1052 | 1045 / 991 | +8.8% | +6.3% |
| Lisbon | 1857 / 1722 | 1589 / 1510 | +16.8% | +14.0% |
| Cairo | 2126 / 1973 | 1760 / 1674 | +20.8% | +17.8% |
| Oslo | 1089 / 1008 | 1034 / 981 | +5.3% | +2.7% |
| Madrid | 1835 / 1701 | 1590 / 1510 | +15.4% | +12.6% |
| Sydney | 1748 / 1620 | 1501 / 1425 | +16.5% | +13.7% |
| Johannesburg | 2124 / 1968 | 1767 / 1679 | +20.2% | +17.3% |

(kWh/kWp a year, monthly NASA POWER 2001–2025 fixtures.) At P90 the tracker's lead is 2.5–3 points smaller everywhere, mostly because its estimate is less certain. In the illustration above (Warsaw, the same prices) the break-even falls from 96 per kWp at P50 to 64 at P90, and with 3 a year of extra O&M from 55 to 23.

**Limits.**
- **Measured on the ideal tracker.** The 5.6 % was measured against PVGIS's ideal tracker; no reference with backtracking was available ([#53](#tracker-rows-and-backtracking-issue-53)).
- **Errors treated as independent.** Both estimates come from the same NASA data and sky model, so their errors are partly correlated. Setting one P90 against the other treats them as independent, which is cautious for the tracker. There is no data here to measure the correlation.

### Row density (issue #81)

The capacity card spaces its fixed rows by a convention: no shade at winter noon. [#79](#shading-between-the-rows-issue-79) showed that physics alone sets no density. Denser rows yield less per kWp, but the parcel carries more kWp. The economics card now prices that trade.

**The sweep.** It runs from GCR 0.15 to 0.8 in steps of 0.025, plus the rule's own GCR. It keeps the array's tilt and the parcel's area and usable share. At each GCR it takes the yield per kWp with the shading between rows and the diode setting, scaled to the P50 by its ratio to the climatology at the rule's spacing (they agree to 0.2%), so the rule's point is the card's. It gives two answers, because they ask different questions:

- **Lowest LCOE: the cost of energy.** A new field, **land lease per ha per year** (blank = 0), counts as O&M on the kWp each hectare carries. Sparse rows waste land, and dense rows waste modules. With no land cost the sparsest rows always win, and the card says so.
- **Highest NPV on this parcel: filling a given site.** The whole parcel's lease does not depend on the spacing, so it shifts the NPV without moving the optimum. Rows are worth adding while the last kWp still earns its cost.

Two small charts show LCOE and site NPV against GCR, with the rule's spacing dashed and the optimum marked. They are two measures on two scales, so they are not drawn on one double axis. A table lists the rule's spacing and the two optima.

**An illustration.** The numbers below use illustrative prices, not a market survey:
- investment 600 per kWp, O&M 10 a year, energy 0.08 per kWh, 6% real discount rate, 25 years, 0.5% degradation;
- a 1 ha parcel, 80% usable, 21% modules;
- rows at ¾ latitude with 2 diode blocks.

| | Winter-noon rule | Lowest LCOE, no land cost | Lowest LCOE, lease 1500/ha | Lowest LCOE, lease 5000/ha | Highest site NPV |
|---|---:|---:|---:|---:|---:|
| Warsaw (39°) GCR | 0.31 | 0.15 | 0.275 | 0.375 | 0.45 |
| Warsaw kWh/kWp · kWp | 1008 · 518 | 1032 · 252 | 1016 · 462 | 985 · 630 | 962 · 756 |
| Lisbon (29°) GCR | 0.56 | 0.15 | 0.40 | 0.50 | 0.75 |
| Lisbon kWh/kWp · kWp | 1509 · 937 | 1581 · 252 | 1560 · 672 | 1540 · 840 | 1348 · 1260 |

**What the illustration shows:**
- **Warsaw.** At a lease of 1500/ha the rule (0.31) is close to the cost optimum (0.275): its LCOE is 0.0621 against 0.0619. Filling the parcel is another matter. The highest NPV comes at GCR 0.45, with 46% more kWp than the rule and 161,000 against 134,000 without land cost. Each extra row still earns more than it costs, even though every kWp yields 5% less.
- **Lisbon.** The rule is already dense (0.56), and the NPV optimum, at 0.75, is denser still.
- **Energy per hectare** peaks at about GCR 0.78 in Warsaw at 39°. Beyond that, the rows shade each other more than the extra modules add.

**Limits:**
- **Costs that scale with the layout.** These are now split into what scales with kWp and what scales with hectares; the hectare part is a setting ([#97](#site-works-per-hectare-issue-97)). (Before #97 this said that leaving them out favours dense rows. It favours sparse rows in the LCOE.)
- **Grid connection.** Without a limit the capacity is DC and every spacing feeds all its power. With **Grid connection** set in Configuration, each spacing is clipped at its own DC/AC ratio ([#91](#grid-connection-limit-issue-91)), which favours sparser rows.
- **What is held fixed.** The P90 and bifacial rows are not swept. The tilt is swept below ([#85](#with-the-tilt-free-issue-85)).
- **Fixed rows only.** Tracker rows have their own GCR setting.

#### With the tilt free (issue #85)

Denser rows shade each other more, so they favour a lower tilt. The sweep now also takes, at each GCR, the tilt with the highest yield. At a given GCR the modules per hectare do not depend on the tilt, so this tilt is also the best for both the LCOE and the NPV there.

**The search** (`bestTilt` in [`solar-model.js`](solar-model.js)) climbs over whole degrees:
- It starts from the previous GCR's tilt, moves in steps of 4°, then 1°, then looks 3° either side.
- It costs about 8–9 yield runs per GCR, about 235 for the sweep and roughly a second in the browser.
- With diode blocks, the yield curve near its peak ripples by a few hundredths of a percent, because the block count steps with the shaded share. The curve is also flat there, so the best tilt is fixed only to within a few degrees, and the plotted tilt can step up by a few degrees. Against a full 1° scan at seven sites and 27 spacings, the search finds the scan's maximum in 188 of 189 cases. In the other one it falls 0.03% short.
- On a slope ([#83](#shading-between-the-rows-on-sloping-ground-issue-83)) the tilt stays steeper than the ground.

The LCOE and NPV charts get a second curve, the best tilt, with a legend, and a third chart gives that tilt against GCR. The table adds the two tilt-free optima with their tilt.

**The same illustration** (prices as above; rows with 2 blocks):

| | Warsaw, array at 39° | Warsaw, tilt free | Lisbon, array at 29° | Lisbon, tilt free |
|---|---:|---:|---:|---:|
| Best tilt at GCR 0.15 / 0.425 / 0.725 | | 37° / 25° / 10° | | 32° / 28° / 11° |
| Lowest LCOE, no land cost | 0.15 | 0.15 at 37° | 0.15 | 0.15 at 32° |
| Lowest LCOE, lease 1500/ha | 0.275 (0.0622) | 0.31 at 32° (0.0619) | 0.40 (0.0396) | 0.425 at 28° (0.0396) |
| Lowest LCOE, lease 5000/ha | 0.375 (0.0692) | 0.425 at 25° (0.0679) | 0.50 (0.0427) | 0.525 at 24° (0.0425) |
| Highest site NPV, no land cost | 0.45 (157,700) | 0.675 at 13° (199,900) | 0.75 (744,900) | 0.80 at 7° (909,500)* |

<sub>* At the edge of the sweep, which the card says.</sub>

**What it shows:**
- **The cost of energy hardly moves.** The lowest LCOE comes at sparse rows, where the best tilt is close to the array's. Freeing the tilt saves at most 2% (Warsaw at 5000/ha).
- **Filling the parcel changes a lot.** In Warsaw, low and dense rows carry 50% more kWp than the fixed-tilt optimum, at a lower yield per kWp, and the parcel's NPV rises by 27%. In Lisbon the optimum reaches the densest spacing swept, at 7°: close to modules lying flat in rows.

**Limits:**
- **Low tilts collect dirt.** They gather more dirt, rain cleans them less and water pools on the frames. Since [#89](#soiling-by-climate-and-tilt-issue-89), soiling follows the climate and the tilt, in IEA's three tilt classes. The table above was computed before that change, with soiling held fixed inside the 14%. With soiling by climate, Warsaw's (Dfb) highest site NPV moves from GCR 0.675 at 13° to 0.625 at 16°, above the 15° step. Lisbon's (Csb) optimum stays at 0.80 and 7°.
- **Snow, when on, is included:** Townsend's loss rises as the tilt falls.
- **Costs per hectare and the grid limit can now be set:** site works since [#97](#site-works-per-hectare-issue-97), and a grid limit since [#91](#grid-connection-limit-issue-91). With a limit, the best tilt counts the clipping since [#99](#the-best-tilt-with-the-limit-issue-99).

#### Site works per hectare (issue #97)

**What scales with what.** Take rows of a given length at a given GCR:
- **With the kWp: racking, posts, and the cable along the rows.** The row metres on a parcel are its usable area × GCR / the slant width of a row, so a cost per row metre, or per row, is a cost per kWp. It belongs in the investment per kWp.
- **With the hectares: the fence, roads, site preparation and grading.** So does the cable and trench that runs across the rows to the combiners: its length is set by the parcel's depth, not by the number of rows. Per kWp it falls as the rows get denser (∝ pitch ∝ 1/GCR).

So the costs the sweep used to leave out reduce to one term per hectare. A new economics field holds it: **site works per ha, one-time**. It is blank = 0 and has no default. NREL's Q1 2023 cost benchmark (NREL/TP-7A40-87303) gives its utility-scale costs per Wdc, and its text has no per-area items to take one from.

**How it counts:**
- **LCOE:** capex + C × ha/kWp, so sparse rows, with more land per kWp, pay more.
- **Site NPV:** − C × the parcel's hectares, the same at every spacing. It shifts the NPV but never moves its optimum, as with the lease.
- **Equivalence:** a one-time C per hectare is exactly a lease of C / annuity a year, which is C / 12.78 at 6% over 25 years. A test checks this, point by point.

**The #81 illustration** (Warsaw at 39°, Lisbon at 29°, no lease; amounts are illustrative, not a market survey):

| Site works / ha | Warsaw, lowest LCOE GCR | Lisbon, lowest LCOE GCR |
|---|---|---|
| 0 | 0.15 | 0.15 |
| 10,000 | 0.25 | 0.35 |
| 30,000 | 0.30 | 0.45 |
| 60,000 | 0.375 | 0.50 |

The site NPV optimum stays at 0.45 in Warsaw and 0.75 in Lisbon whatever the site works.

**Limits:**
- **Density sweep only.** The tracker and bifacial comparisons of the economics table still leave land costs out. The tracker's rows take a different amount of land per kWp: on 1 ha, 588 kWp against 890 for Lisbon's fixed rows but 512 for Warsaw's, so land costs would move its break-even down in one case and up in the other.
- **One number per hectare.** The fence really scales with the parcel's perimeter, not its area. On a given parcel that changes nothing in the sweep.

### Market prices: what solar energy is worth (issue #105)

A study, with no setting in the app. The economics take one price for every kWh. On a market with a lot of solar, midday energy sells for less. How much does that matter in Poland?

**Data** (`tools/make-price-fixture.mjs` → `test/fixtures/prices-pl.json.gz`, 74 kB):
- **Prices.** Polish day-ahead prices in EUR/MWh for 2020 and 2025, from the [Energy-Charts API](https://api.energy-charts.info/) (Fraunhofer ISE), source Bundesnetzagentur | SMARD.de, licensed [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). The 15-minute prices since October 2025 are averaged to the hour.
- **Weather.** NASA POWER hourly for Warsaw in the same years. Weather and prices come from the same hours.
- **Portugal is left out.** Its prices on the same API are licensed for private use only.

**How** (`tools/price-study.mjs`, pinned by `test/price-study.test.js`): the hourly model (open field, 14% losses, soiling by climate) gives each hour's energy, and each hour earns that hour's price. The **value factor** is the price the array earns over the year's mean price: above 1, its energy is worth more than the average hour.

**Warsaw, per kWp:**

| | 2020 | 2025 |
|---|---:|---:|
| Mean price, EUR/MWh | 46.7 | 104.3 |
| Hours below zero | 0 | 310 |
| South, best tilt (38° / 40°) | 1,074 kWh, 51.9 EUR, **1.04** | 1,076 kWh, 65.5 EUR, **0.58** |
| … stopped below zero | the same | 908 kWh, 68.5 EUR (+4.5%), 0.72 |
| East–west 10° | 878 kWh, 42.2 EUR, 1.03 | 868 kWh, 52.9 EUR, 0.59 |
| East 35° / west 35° | 1.03 / 1.03 | **0.66** / 0.59 |
| Tracker (GCR 0.35) | 1,148 kWh, 54.8 EUR, 1.02 | 1,138 kWh, 75.8 EUR, 0.64 |
| Best orientation by revenue | 40° at 170°, +0.2% | **46° at 150°**, +2.7% |

The monthly value factor of the south array in 2025 runs from 1.06 in January to 0.36 in June. In 2020 it stayed between 1.00 and 1.15.

**What it shows:**
- **Solar lost its premium in five years.** In 2020 a kWh of solar was worth 4% more than the average hour. In 2025 it was worth 42% less, and the mean price had doubled.
- **South-east, not west.** In 2025 prices stay low from late morning to about 15:00 UTC, and the evening peak comes after the sun is low. The hours that still pay are the morning before the dip. So the best orientation by revenue turns 30° to the east and a little steeper. It earns 2.7% more with 2.5% less energy.
- **Stopping at negative prices** (310 hours in 2025) keeps 4.5% more revenue. The array then loses 16% of its energy, all of it in hours that paid less than nothing.
- **East–west does not win here either.** Its value factor matches south's, and it still makes less energy ([#101](#east-west-layouts-issue-101)).
- **The tracker earns most:** a higher value factor than fixed south, because it catches the morning and evening shoulders.

**Cross-check and limits:**
- **One site against the fleet.** Pexapark reports a Polish solar capture factor of 0.54 for April 2025, a record low ([blog, 10 June 2025](https://pexapark.com/blog/prmc-polish-solar-capture-factors-hit-new-low-as-negative-prices-and-curtailment-surge/)). This study gives 0.41 for April. The direction agrees, but the level is lower. A single Warsaw site against the national fleet, its orientations and its weather may explain part of it, but this study does not check that, and Pexapark's method is not stated.
- **Prices are taken as given.** One more array does not move them, but many arrays facing south-east would shift the dip.
- **Day-ahead only.** No support schemes, contracts or balancing costs.
- **One year each.** 2025 had record solar and curtailment in Poland; the years between are [below](#every-year-from-2020-to-2025-issue-124).

### Market value in the app (issue #107)

The economics card has an **Energy price** setting: *Flat* (the default) or the *Polish day-ahead market* of one year from 2020 to 2025 (issue #126). With the market on, for a site in Poland, the app:
1. fetches that year's prices, `data/prices-pl-<year>.json` (about 56 kB of hourly prices from the studies, made by `tools/make-price-data.mjs`; CC BY 4.0 from Bundesnetzagentur | SMARD.de) and one year of NASA POWER hourly weather **for the same year** (the grid limit uses the last full year);
2. runs the capacity card's fixed array through the hourly model at its tilt and azimuth, with the same losses, skyline and soiling, and clips each hour at the grid limit when one is set;
3. prices each hour's energy at that hour's price (`SolarEconomics.marketValue`).

The card then shows the value factor, the price earned against the mean, the hours below zero and the energy produced in them, and the P50 economics in three columns: at the flat price, at market value, and switched off below zero.

**How the currency is handled.** The prices are in EUR, but the user's economics can be in any currency. So the user's own energy price is read as the **year's mean market price**, and the array earns it times the value factor. Switched off below zero, it earns it times the stop factor: the stopped revenue over the whole year's energy at the mean price. Only the ratio is taken from the market, which also keeps the user's price level in their hands.

Outside Poland (a box around the country) the setting says the prices do not apply, rather than borrowing them. Limits: one year of prices; one site's weather against a national price; hourly means. Tests check that this code path gives the study's value factor (off below zero) and battery break-even for Warsaw in each of the six years. The numbers below are for 2025.

**The tracker and bifacial comparisons (issue #109).** With the market on, the tracker, the bifacial fixed rows and the bifacial tracker each run on their own hourly profile of 2025, clipped at their own DC/AC. The break-even extra investment is then shown twice: at the flat price, and with each side earning your price times its own value factor (`breakEvenExtraInvestment` takes an `altPrice`). Warsaw 2025, at 0.10 per kWh, 600 per kWp, 6%, 25 years:

| Per kWp | Energy | Value factor | Break-even, flat | Break-even, market |
|---|---:|---:|---:|---:|
| Fixed south 38° | 1,076 kWh | 0.583 | | |
| Tracker (GCR 0.35) against fixed | 1,138 kWh | 0.638 | 76 | **121** |
| Bifacial rows (0.7, GCR 0.4) against monofacial | 1,153 kWh | 0.587 | 95 | **61** |

The market changes the order. At a flat price bifacial modules may cost more extra than a tracker; at market value the tracker may cost twice as much, because it adds energy in the morning and evening, while the rear side adds it at the same hours as the front, when prices are lowest. Both break-evens scale with the user's price, which here stands for the year's mean market price.


### A battery behind the array (issue #117)

A study (`tools/battery-study.mjs`, `node tools/battery-study.mjs`): what a battery at the farm adds on the Polish day-ahead market. Warsaw, the fixed south array of the price study, on NASA POWER hourly weather and prices of the same year.

**Model.**
- The battery charges from the array only and sells to the grid. Each day is dispatched on its known day-ahead prices by dynamic programming over the state of charge (steps of 0.01 kWh per kWp), starting and ending empty at 00:00 UTC.
- Round-trip efficiency 85% (split evenly between charging and discharging) and a 15-year life, the 4-hour utility-scale lithium-ion system of [NREL's Annual Technology Baseline 2020](https://atb-archive.nlr.gov/electricity/2020/index.php?t=st).
- The array is switched off below zero with and without the battery, so the battery is credited only with what it adds. Below zero, it can still store the array's energy for free.
- No battery price is assumed. The study gives the **break-even cost per kWh of capacity**: the extra revenue's present value over 15 years at 6%, per kWh.

Per kWp of PV; value factor = revenue per kWh the array produced, over the year's mean price:

| Battery per kWp | 2020: extra EUR/yr | 2025: extra EUR/yr | 2025: cycles/yr | 2025: value factor | 2025: break-even EUR/kWh |
|---|---:|---:|---:|---:|---:|
| none (off below zero) | | | | 0.61 | |
| 0.25 kW × 1 h | 0.32 | 9.74 | 370 | 0.70 | 378 |
| 0.25 kW × 2 h | 0.44 | 17.03 | 339 | 0.76 | 331 |
| 0.25 kW × 4 h | 0.50 | 26.33 | 300 | 0.85 | 256 |
| 0.5 kW × 1 h | 0.53 | 19.09 | 349 | 0.78 | 371 |
| 0.5 kW × 2 h | 0.70 | 32.89 | 311 | 0.90 | 319 |
| 0.5 kW × 4 h | 0.78 | 49.34 | 269 | **1.05** | 240 |

**What it shows:**
- **In 2020 a battery was worth almost nothing:** under 1 EUR per kWp a year, a break-even of 4–13 EUR/kWh. Solar earned more than the mean price, so there was little to shift.
- **In 2025 the same battery earns 30 to 63 times more.** The largest one (half a kW and 2 kWh per kWp) brings the array's value factor back from 0.61 to 1.05, the level of 2020.
- **Small and short batteries earn the most per kWh** (378 EUR/kWh for 0.25 kW × 1 h): they cycle more than once on some days and take only the widest spread. Each extra hour of storage moves energy into ever less valuable hours.
- To compare, take a real quote for the battery's full cost per kWh of capacity. The break-even leaves out the battery's O&M, its fade and the grid fees, so a battery must cost clearly less to pay.

**Limits:** perfect day-ahead foresight (the prices are known the day before, but the array's output is not); no degradation, O&M or grid fees; no grid limit; one site; prices taken as given. Many batteries would narrow the very spread they earn on.

### The battery in the app (issue #119)

The dispatch of the study above now lives in `battery.js`, shared by the app and the study; the study's numbers are unchanged. With the market setting on, three economics inputs price a battery for the loaded site: its power (kW per kWp of PV), its duration (hours at full power) and, optionally, its cost per kWh of capacity.

- **The same array and settings:** the capacity card's array on its hourly profile of the chosen price year. The grid limit caps what is sold each hour, and energy above it can go into the battery instead of being clipped. The *Below zero* setting decides whether the array feeds or switches off in negative hours, with and without the battery. Feeding, the battery can soak up energy that would cost money to sell.
- **In the user's money,** like the market value: the battery's extra revenue over the year's energy at the mean price is a price factor. Times the user's price and the P50, it gives the extra revenue a year per kWp. The break-even cost per kWh of capacity is that over 15 years at the user's rate. With a cost given, the card also shows the battery's NPV.
- **Shown:** extra revenue per kWp and for the site, full cycles a year, the value factor without and with the battery, the break-even, and the NPV.
- One year's dispatch takes about a tenth of a second, so the result is kept per profile and setting rather than recomputed on every redraw.

### Every year from 2020 to 2025 (issue #124)

The two studies above compare 2020 with 2025. `node tools/price-years.mjs` runs both on every year in between: Polish day-ahead prices (same source and licence, one fixture per year from `tools/make-price-year.mjs`) on NASA POWER hourly weather of the same year. Warsaw, the south array at its best tilt.

The value factor is split into two parts that multiply to it:
- **seasonal:** every kWh at its month's mean price, so whether the sunny months are dear or cheap;
- **hourly:** the price earned over that, so whether the sunny hours are dear or cheap within their month.

| Year | Mean price, EUR/MWh | Daily spread, EUR/MWh | Hours below zero | Value factor | Seasonal | Hourly | Tracker's value factor | Battery 0.5 kW × 2 h: break-even, EUR/kWh |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| 2020 | 46.7 | 23 | 0 | **1.04** | 0.97 | 1.07 | 1.02 | 7 |
| 2021 | 87.0 | 52 | 0 | **0.95** | 0.93 | 1.02 | 0.92 | 35 |
| 2022 | 166.7 | 145 | 0 | **0.87** | 1.03 | 0.85 | 0.92 | 284 |
| 2023 | 111.7 | 72 | 43 | **0.89** | 1.01 | 0.88 | 0.92 | 105 |
| 2024 | 96.3 | 121 | 197 | **0.71** | 0.99 | 0.72 | 0.76 | 260 |
| 2025 | 104.3 | 144 | 310 | **0.58** | 0.95 | 0.62 | 0.64 | 319 |

Daily spread: the dearest hour of the day less the cheapest, averaged over the year. Battery: the break-even cost per kWh of capacity if every one of its 15 years were like this one.

**What it shows:**
- **The fall is a trend, not two unusual years, but not a straight line.** 2023 recovered a little from 2022, and most of the fall came in 2024 and 2025.
- **The seasonal part hides some of it.** In 2022 the sunny months were the dear ones (1.03), which covered part of the fall in the sunny hours (0.85). In 2021 prices rose towards winter, and that explains part of that year's drop.
- **A battery does not need negative prices.** In 2022 no hour was below zero, and the break-even was already 284 EUR/kWh, because the daily spread was as wide as in 2025. In 2023 it fell back to 105.
- **So one year's break-even is a poor forecast.** Over the last four years it ranged from 105 to 319 EUR/kWh, mean 242. 2025 is the best of the six years for a battery, so the app lets you [choose the price year](#market-value-in-the-app-issue-107) and compare.
- **The tracker overtook fixed south in value per kWh in 2022** and has stayed ahead since. In 2020 and 2021 it was slightly behind.

**Limits:** 2022 was the year of the energy crisis. The table describes these years and does not explain them or forecast the next. Weather and prices both change from year to year; running every year's prices on one weather year would break the link between sun and price, so it was not done. One site, and the limits of the two studies above.

## Terrain from the survey (issue #63)

The `slope` and `azimuth` columns describe each point, and the CSV format leaves open whether they mean the ground or the panels. The survey's heights also describe the ground as a whole, and that matters for a solar site: an equator-facing slope lets rows stand closer, and tracker rows follow the north–south grade. So [`geometry.js`](geometry.js) fits a plane, z = a + b·east + c·north, through every point with an elevation, by least squares. The **Terrain** card shows:
- **Slope:** the plane's steepest slope.
- **Falls towards:** the compass direction downhill.
- **Grade:** the rise per 100 m going north and going east.
- **Fit:** the RMS of the heights about the plane. A large value means uneven ground or an elevation outlier; the plane does not down-weight the outliers that the per-point flags show.

The heights come from the survey, not the DEM. The horizon's Copernicus GLO-90 cells are 90 m across, about the size of a whole site. The surveyed heights describe the ground far better and need no request.

**Local metres:** east and north about the points' centroid, from the WGS84 radii of curvature, with the parallel's curvature to second order and longitudes wrapped at ±180°. Against pyproj's exact local tangent plane (geodetic → ECEF → east-north-up), a 3 × 3 km site at 60° N is off by at most 2 mm. The plane matches numpy's least squares at three test sites, one of them across the antimeridian. Both references are recorded by [`test/fixtures/make-terrain-plane.py`](test/fixtures/make-terrain-plane.py).

**No plane:** fewer than three heights, or points along one line. A transect gives the slope along it only, so the spread across the line must be at least 5% of the spread along it, as a ratio of the principal standard deviations. The demo survey is such a transect, so its Terrain card stays empty.

No pass/fail threshold is set (no "too steep" flag) without a source for the limit. The plane does not change the orientation the yield uses. Its north–south grade sets the row layout ([below](#rows-on-sloping-ground-issue-65)) and the shading between those rows ([#83](#shading-between-the-rows-on-sloping-ground-issue-83)). The GeoJSON site boundary carries `terrain_slope_deg`, `terrain_aspect_deg`, `terrain_grade_north_pct`, `terrain_grade_east_pct` and `terrain_rms_m`.

## Site capacity (issue #45)

Everything above is per kWp. The capacity card turns it into the whole site:

**kWp = area × usable share × GCR × module efficiency × 1 kW/m²**

- **Area**: the convex hull of the survey points, the same as the "Site Area" card.
- **Usable share** (Configuration, default 100%): what is left for rows after roads, setbacks and inverter stations. At 100% the result is gross.
- **GCR**, the ground coverage ratio (module area over ground area), follows from the row spacing the app already suggests. Rows are spaced so that one does not shade the next at winter-solstice noon: a row of slant height *h* at tilt β needs a pitch of *h* (cos β + sin β / tan α), with α the sun's elevation then, 90° − (|latitude| + 23.45°). So GCR = 1 / (cos β + sin β / tan α), and the row height cancels out ([`capacity.js`](capacity.js)).
- **Module efficiency** (Configuration, default 21%): the watts per m² of module at standard test conditions. Current crystalline-silicon modules are at about 20–23%.

The tilt β is the same one the yield and the P50/P90 use: the surveyed slope, or the optimal tilt where the file has none. The row count uses it too; before this change it used the optimal tilt. Energy is kWp × the per-kWp P50 and 1-year P90. The economics table adds the site's investment, energy, first-year revenue and NPV: the per-kWp results × kWp.

| Example | Tilt | α at winter noon | GCR | Land per MWp (21%, gross) |
|---|---:|---:|---:|---:|
| Warsaw, optimal tilt | 39° | 14.3° | 0.31 | 1.54 ha |
| Lisbon, 35° | 35° | 27.8° | 0.52 | 0.91 ha |
| Lisbon demo, surveyed 11.9° | 11.9° | 27.8° | 0.73 | 0.65 ha |

The demo's 0.12 ha hold 177 kWp, 266 MWh a year at P50 (as computed before snow, #77, and row shading, #79, which lower it).

**Limits.** The survey points' hull stands in for the parcel, which is usually larger. Shading between rows is avoided only at winter noon; what the rows still lose to each other, on the same slope, is [below](#shading-between-the-rows-issue-79). The `slope` column is read as the panel tilt, so a sloping field is treated as panels at that slope. The capacity is DC: no inverter sizing, AC limit or grid connection. This card is for fixed-tilt rows. The [tracker card](#tracker-rows-and-backtracking-issue-53) gives the capacity of a tracker layout at its own GCR.

### Rows on sloping ground (issue #65)

Where the survey gives a [terrain plane](#terrain-from-the-survey-issue-63), the rows follow its north–south grade *g*, the rise per metre going away from the equator (positive on an equator-facing slope). One row does not shade the next at winter-solstice noon if the horizontal pitch is

**h (sin β + cos β tan α) / (tan α + g)**

with the tilt β from horizontal. At *g* = 0 this is the flat rule above. So the GCR scales by exactly 1 + *g* / tan α, which is a lot where the winter sun is low:

| Example | g = −5% | flat | g = +5% |
|---|---:|---:|---:|
| Warsaw, 39° | 0.25 | 0.31 | 0.37 |
| Lisbon, 35° | 0.48 | 0.52 | 0.57 |

Tests compare the pitch with pvlib's `shaded_fraction1d` at 24 combinations of latitude, tilt and grade on both hemispheres. The reference ([`make-row-pitch-pvlib.py`](test/fixtures/make-row-pitch-pvlib.py)) does not use the formula: it searches for the smallest pitch that pvlib reports as unshaded. They agree to 10⁻⁶ of the row height.

The row count, the capacity, the energy and the site's economics all use it. The capacity tooltip, the AI prompt and the GeoJSON (`row_grade_pct`, `capacity_flat_kwp`) give the flat-ground value next to it. Without a plane the ground counts as flat, as before.

- **No layout** where the sun at that noon is not more than 3° up, or where tan α + *g* ≤ tan 3°: the slope hides the winter sun.
- **GCR ≤ 1.** It is capped where the ground is about as steep as the panels. The cap also fixes steep panels near the equator, which gave a GCR above 1 on flat ground and an error instead of a capacity.
- **The plane is an average.** On uneven ground (a large RMS on the Terrain card) single rows differ.
- **The east–west grade does not enter:** rows run east–west and follow the ground along their length.
- **The tracker card stays on flat ground.**
- **A `slope` column that means the ground:** it is still read as the panel tilt, so such a file describes panels flush with the ground. On an equator-facing site the GCR then reaches its cap and the capacity is the most the ground could carry.

### Shading between the rows (issue #79)

The winter-noon rule above keeps one row from shading the next only at that moment. On winter mornings and evenings the row in front still shades the lower part of the modules, and all day it hides part of the sky near the horizon. The yield of the array now includes both effects, together with its P50 / P90, the capacity card's energy and the front of bifacial rows. The optimal tilt, the tilt curve and the tracker comparison stay those of a single array in an open field, so they set orientation against orientation.

**The model** ([`solar-model.js`](solar-model.js), `frontDayIrradiation`) uses the same infinite rows as the bifacial rear ([#67](#bifacial-modules-issue-67)), seen from the front. At each moment of the mean day:
- **Beam.** The beam and the circumsolar light reach only the unshaded part of the row. The row in front shades the share 1 − cos Z / (GCR · cos θ) of the slant, counted from the lower edge. This is the shaded fraction of Anderson & Jensen (2024).
- **Sky.** The isotropic sky reaches the front through its sky view. By symmetry that equals the rear's ground view, so `rearViewFactors` serves both.
- **Ground.** The ground between the rows is lit as it is for the rear, and the front sees it through its own ground view.

The yield of the array is the open-field front times the share the rows leave, both summed over the same moments. When the rows stand far apart, this gives back the open-field front exactly.

**Bypass diodes.** A shaded cell takes its whole bypass-diode block down. On those moments the beam left on the row is (1 − f)(1 − ⌈N·f⌉/(N + 1)) rather than (1 − f), where f is the shaded share and N the number of blocks up the row (Martínez-Moreno et al. 2010, eq. 6). N is a setting in Configuration. The default is 2, for a half-cut module in portrait (pvlib's notes). A full-cell module in portrait has 1, a module in landscape 3, and two modules up the row double it. A blank field counts only the shaded light.

**Check.** On 252 mean days, covering seven sites, twelve months and GCR 0.3, 0.5 and 0.7:
- **Beam, shaded fraction and Martinez:** the same as pvlib 0.16.1 to the fixture's rounding (10⁻⁶ kWh/m²), using `infinite_sheds.get_irradiance_poa` (front), `shading.shaded_fraction1d` and `shading.direct_martinez` at 1, 2 and 3 blocks.
- **Sky:** the same to 10⁻⁵.
- **Ground view factor:** pvlib's `vf_row_ground_2d_integ` counts 20 rows and comes out 0.2–1.2% lower. The app's closed form is the exact integral of pvlib's own pointwise `vf_row_ground_2d`, to 10⁻⁹. #73 found the same for the ground's sky view.
- **Ground light:** set on pvlib's view factor, it agrees to 0.03%.

| Rows at ¾ latitude, winter-noon GCR | Tilt | GCR | Beam shaded | Sky and ground hidden | Light lost | With 1 / 2 / 3 / 6 diode blocks |
|---|---:|---:|---:|---:|---:|---:|
| Warsaw | 39° | 0.31 | −0.6% | −2.3% | −2.8% | −3.9 / −3.5 / −3.4 / −3.3% |
| Lisbon | 29° | 0.56 | −1.1% | −2.0% | −3.0% | −6.1 / −5.1 / −4.6 / −4.1% |
| Cairo | 23° | 0.69 | −0.9% | −1.9% | −2.7% | −6.6 / −5.3 / −4.7 / −4.0% |
| Oslo | 45° | 0.15 | −0.8% | −1.3% | −2.0% | −2.8 / −2.6 / −2.5 / −2.4% |
| Madrid | 30° | 0.53 | −1.2% | −2.0% | −3.1% | −6.3 / −5.3 / −4.9 / −4.3% |
| Sydney | 25° | 0.64 | −1.1% | −2.0% | −3.0% | −7.0 / −5.7 / −5.1 / −4.4% |
| Johannesburg | 20° | 0.75 | −1.2% | −1.6% | −2.7% | −8.5 / −6.6 / −5.7 / −4.6% |

(Monthly NASA POWER fixtures 2001–2025. The first two loss columns are shares of the open-field front irradiation; the yield losses include temperature and system losses.)

**What the table shows:**
- **The hidden sky costs more than the shadow.** The row in front hides part of the sky every hour of the year, while its shadow falls only at low sun.
- **The diodes matter most where the rows are dense.** The winter-noon rule packs low-latitude rows tightly, so short shadows fall often, and each one costs a whole block. A full-cell module at Johannesburg loses 8.5%.

**Denser or sparser rows** (Warsaw, 39°, 2 blocks; yield per kWp, and energy per hectare relative to GCR 0.25):

| GCR | 0.25 | 0.31 (rule) | 0.4 | 0.5 | 0.6 | 0.7 |
|---|---:|---:|---:|---:|---:|---:|
| kWh/kWp | 1021 | 1008 | 977 | 939 | 887 | 822 |
| Energy per hectare | 1.00 | 1.22 | 1.53 | 1.84 | 2.09 | 2.25 |

Each kWp yields less as the rows close in, but the extra modules more than make up for it, so the energy per hectare keeps rising up to GCR 0.7. Physics alone gives no optimal density. The choice is economic: modules and racking against land and grid capacity. The winter-noon rule is a convention, and the table shows what it trades. [#81](#row-density-issue-81) prices it.

**Limits:**
- **Infinite rows.** Row ends are left out. Sloping ground came later, in [#83](#shading-between-the-rows-on-sloping-ground-issue-83).
- **Blocks.** The block model is Martínez's experimental fit. The number of blocks depends on the module and its wiring.
- **Neighbours' reflections.** Light reflected by the neighbouring rows is left out, as for the rear.

### Shading between the rows on sloping ground (issue #83)

[#65](#rows-on-sloping-ground-issue-65) spaces the rows for the surveyed north–south grade. #79 then shaded them as if they stood on flat ground. Now they stand on the plane, in the same 2-D model, with grade g (positive on an equator-facing slope) and slope s = atan g ([`solar-model.js`](solar-model.js), `rowViews`):
- **Beam.** The row in front shades 1 − cos θ_g / (GCR · cos s · cos θ) of the slant. Here θ_g is the sun's incidence on the ground and θ its incidence on the modules. This is pvlib's `shaded_fraction1d` with `cross_axis_slope`. The bifacial rear is shaded the same way by the row behind it.
- **What each face sees.** Hottel's crossed strings give the view factors in closed form, in four parts:
  - the ground between the rows;
  - the neighbouring row;
  - the sky;
  - **distant ground below the horizon**, which is new. A face that looks downhill sees between the row tops down below the horizontal. That ground is lit like an open field's, and on flat ground the term is zero.
- **The ground between the rows** gets the beam by its own incidence on the slope, on its sunlit share, 1 − GCR · cos s · |cos θ| / cos θ_g. It gets diffuse light by its sky view, which reciprocity gives as on flat ground. On a slope it sees the sky only above the horizon: (1 + cos s)/2 in an open field.

On flat ground every term is the one before, to 10⁻¹². The grade is the capacity card's, so it applies wherever those rows do:
- the yield and its P50/P90;
- the energy;
- the bifacial rear;
- the row-density sweep ([#81](#row-density-issue-81)).

The status line under the diode setting gives the loss the same rows would have on flat ground.

**Check:**
- **Beam:** on 240 mean days (five sites, twelve months, grades ±5% and ±10%, GCR 0.4), the shaded share, the beam and the beam after the diodes (`direct_martinez`) agree with pvlib 0.16.1 to the fixture's rounding (10⁻⁶).
- **View factors:** pvlib's infinite sheds have no slope, so [`make-slope-rows-pvlib.py`](test/fixtures/make-slope-rows-pvlib.py) casts rays instead. Rays leave points along the face, against 121 rows and the ground line, and are classed by what they hit first, with the class boundaries found by bisection. Across 30 geometries, the faces' four views agree to 10⁻⁷ and the ground's sky view to 10⁻⁶.
- **The ground's sunlit share:** agrees with ray casting to 2·10⁻⁵.

| Rows at ¾ latitude, 2 blocks | Grade −5%: GCR · shaded as flat → on the slope | Flat: GCR · loss | Grade +5%: GCR · shaded as flat → on the slope |
|---|---:|---:|---:|
| Warsaw (39°) | 0.25 · −2.4% → −3.8% | 0.31 · −3.6% | 0.37 · −5.6% → −3.4% |
| Lisbon (29°) | 0.50 · −3.3% → −5.4% | 0.56 · −5.1% | 0.61 · −8.6% → −4.8% |
| Cairo (23°) | 0.64 · −3.2% → −5.6% | 0.69 · −5.3% | 0.74 · −9.2% → −5.0% |
| Oslo (45°) | 0.08 · −1.2% → −2.7% | 0.15 · −2.5% | 0.21 · −4.8% → −2.4% |
| Madrid (30°) | 0.48 · −3.4% → −5.6% | 0.53 · −5.3% | 0.58 · −8.8% → −5.0% |
| Sydney (25°) | 0.59 · −3.5% → −6.0% | 0.64 · −5.7% | 0.69 · −9.8% → −5.3% |
| Johannesburg (20°) | 0.70 · −3.6% → −6.9% | 0.75 · −6.5% | 0.79 · −11.6% → −6.2% |

(Yield loss against one array in an open field on flat ground, monthly NASA POWER fixtures 2001–2025.)

**What the table shows:**
- **Flat shading was biased both ways.** On an equator-facing slope, each row stands lower than the one behind. Shaded as if flat, those denser rows lost up to twice as much as they do (Johannesburg −11.6% against −6.2%). On a pole-facing slope the error went the other way.
- **The slope-aware rule keeps the loss steady.** Spaced for their slope, the rows lose about as much as on flat ground, within 0.7 points. The winter-noon rule of #65 does what it is meant to.
- **Pole-facing slopes still lose slightly more**, although their rows are sparser. On such a slope the sun is lower relative to the ground for more of the day.
- **The bifacial rear changes little:** under 3% of its light, and at most 0.3 points of the bifacial gain (Warsaw and Lisbon at ±5%).

**Limits:**
- **The plane is an average.** Only the north–south grade enters, as in #65, and on uneven ground single rows differ.
- **No multiple reflections.** The distant ground's reflection onto the ground between the rows is left out (albedo squared), as is light reflected by the rows.
- **Steep ground.** Where the ground is steeper than the panels, they are taken as lying on it.
- **Trackers stay on flat ground.**

## Bifacial modules (issue #67)

Enter the modules' **bifaciality**, the rear's efficiency relative to the front from the datasheet, in Configuration. The **Bifacial** card then shows the fixed rows' yield with the rear side and the gain over monofacial modules. The rows are those of the capacity card: same tilt, azimuth and ground coverage ratio.

The rear's irradiation comes from a 2-D model of long, evenly spaced rows on flat ground, the "infinite sheds" of Mikofski et al. (2019) that pvlib implements ([`solar-model.js`](solar-model.js), `rearDayIrradiation`). It is spread over the mean day like the front side. Moment by moment, the rear receives three parts:
- **Sky:** the isotropic sky through the gap between its row and the row behind. In 2-D the view factor is closed-form, from Hottel's crossed strings.
- **Ground:** light reflected from the ground between the rows. The ground has a sunlit share, the pitch minus the rows' shadows, and its own view of the sky past the rows, averaged over the pitch. That view was integrated numerically at first; since #73 it is in closed form (see [Bifacial trackers](#bifacial-trackers-issue-73)).
- **Beam from behind:** when the sun is behind the rows, early and late in summer, minus the part of the rear that the row behind shades.

With the Hay–Davies sky, the circumsolar share counts as beam. Yield = front + bifaciality × (1 − 2% for the racking behind the modules, pvlib's default) × rear, with the same losses and temperature as the front.

**Checked against pvlib 0.16.1** `bifacial.infinite_sheds.get_irradiance_poa`, given the app's own mean-day moments as input ([`tools/bifacial-moments.mjs`](tools/bifacial-moments.mjs), [`make-bifacial-pvlib.py`](test/fixtures/make-bifacial-pvlib.py)). Over 7 sites × 12 months × 4 row geometries (GCR 0.25–0.6, albedo 0.2–0.5), each geometry's yearly rear irradiation agrees within 0.03%, and so do the sky, ground and beam parts separately. pvlib computes its view factors with its own exact integrals, so the check covers the geometry, not just the arithmetic.

| Gain at bifaciality 0.8, albedo 0.2 | Tilt | GCR | Gain |
|---|---:|---:|---:|
| Warsaw | 39° | 0.31 | +10.3% |
| Lisbon | 35° | 0.52 | +6.2% |
| Cairo | 27° | 0.66 | +4.5% |

**Limits.**
- **The ground is averaged.** Like pvlib's, the model takes the ground's brightness as uniform across the pitch. In an infinite array, the average sky view of the ground then does not depend on the rows' height: pvlib gives the same value to 10⁻¹² for heights from 0.4 to 4 row widths, and the closed form of #73 shows why. So the height does not enter the model, although real rows mounted higher get a more evenly lit ground under them. There is therefore no height setting.
- **Not modelled:** light reflected by other rows, the rear's glass reflection loss and row ends. Sloping ground came in [#83](#shading-between-the-rows-on-sloping-ground-issue-83).
- **Albedo:** a typical value for the chosen ground, not a measurement (see [Ground albedo](#ground-albedo-issue-71)).
- **No field data.** The check is against pvlib only, so it shows that the geometry is computed right, not that the gain is what a real plant measures.
- **Trackers:** see [Bifacial trackers](#bifacial-trackers-issue-73).

### Bifacial trackers (issue #73)

With a bifaciality set, the [tracker card](#tracker-rows-and-backtracking-issue-53) gets a rear side too. At each moment of the mean day, the tracker row is a fixed row at that moment's rotation, with backtracking and the rotation limit, facing east or west. Its rear is computed with the same three parts as above (`trackerRearDayIrradiation`).

**Checked against pvlib 0.16.1** `infinite_sheds.get_irradiance_poa`, given the app's moments and tracker rotations ([`tools/bifacial-tracker-moments.mjs`](tools/bifacial-tracker-moments.mjs), [`make-bifacial-tracker-pvlib.py`](test/fixtures/make-bifacial-tracker-pvlib.py)). The comparison covers 7 sites × 12 months × 4 settings: GCR 0.3 and 0.45, albedo 0.2 and 0.4, no limit and ±60°. The yearly rear agrees within 0.03 %, and the worst month within 0.04 %. In none of these cases does beam reach the rear: a tracker keeps the sun in front, even at its rotation limit.

**The ground's sky view in closed form.** At every moment the tilt changes, so #67's numeric average over the pitch would have been far too slow. The closed form follows from reciprocity: the isotropic sky light reaching the ground in one pitch is all of it minus what the row's two faces intercept. So the ground's average sky view is **1 − GCR · (F_front→sky + F_rear→sky)**, both from Hottel's crossed strings. It matches pvlib's integral (`vf_ground_sky_2d_integ`) to 10⁻¹⁵ on tilted rows. It also shows why the height did not enter in #67: nothing in it depends on the height. On flat rows pvlib counts a finite number of rows and comes out 0.03–1 % lower, depending on the height.

| Bifaciality 0.8, albedo 0.2 | Tracker, GCR 0.33: mono → bifacial | Gain | Fixed rows at ¾ latitude: mono → bifacial | Gain | Tracker over fixed: mono | Tracker over fixed: bifacial |
|---|---:|---:|---:|---:|---:|---:|
| Warsaw | 1132 → 1227 | +8.4% | 1041 → 1149 | +10.3% | +8.7% | +6.8% |
| Lisbon | 1860 → 1992 | +7.1% | 1592 → 1681 | +5.6% | +16.8% | +18.5% |
| Cairo | 2125 → 2278 | +7.2% | 1760 → 1831 | +4.0% | +20.7% | +24.5% |
| Oslo | 1083 → 1166 | +7.7% | 1028 → 1164 | +13.2% | +5.3% | +0.1% |

(kWh/kWp a year, from the climatology fixtures.) Bifacial modules change the case for a tracker:
- **Far north:** the fixed rows stand far apart, because they are spaced for the low winter sun, so their rear sees much more ground than the tracker's. Most of the tracker's lead disappears: at Oslo it falls from +5.3 % to +0.1 %.
- **South:** the dense fixed rows leave their rear little light, and the tracker's lead grows.

In the economics table, a bifacial tracker is then compared with the bifacial fixed rows. The modules' extra cost is common to both and cancels out of the break-even.

**Limits.** The torque tube and other structure behind the modules have no allowance beyond the 2 % rear loss. The bifacial tracker's P90 uses the same tracker uncertainty as the monofacial one ([#75](#tracker-p50--p90-issue-75)).

### Bifacial P50 / P90 and economics (issue #69)

The rear side is computed for each year since 2001, as the front side is. The year-to-year spread and the estimate uncertainty then give a bifacial P50 / P90, in the same way as the [monofacial P50 / P90](#adding-the-uncertainty-of-the-estimate-issue-43). The bifacial card's tooltip shows them, the capacity card shows the site's bifacial energy, and both go into the AI prompt and the GeoJSON.

The price difference between bifacial and monofacial modules is not guessed. The economics table instead says how much more per kWp the bifacial modules may cost before their NPV falls to the monofacial one, at P50 and at the 10-year P90. It uses the same break-even as for the [tracker](#tracker-against-fixed-issue-55), with the same O&M for both kinds of module. With an extra investment entered, the table gets bifacial P50 and P90 columns with their LCOE, payback and NPV.

Without extra O&M, the break-even is the extra energy × the energy value × the discounted sum of the degraded years. So it scales with the extra kWh per kWp:

| Bifaciality 0.8, rows at ¾ latitude (2001–2025) | Tilt | GCR | P50 mono → bifacial | Extra, P50 | 10-year P90 mono → bifacial | Extra, P90 |
|---|---:|---:|---:|---:|---:|---:|
| Warsaw | 39° | 0.31 | 1045 → 1152 | +107 | 991 → 1093 | +102 |
| Lisbon | 29° | 0.56 | 1589 → 1678 | +89 | 1510 → 1594 | +84 |
| Cairo | 23° | 0.69 | 1760 → 1831 | +71 | 1674 → 1741 | +67 |
| Oslo | 45° | 0.15 | 1034 → 1170 | +136 | 981 → 1111 | +130 |

(kWh/kWp a year; from the monthly NASA POWER fixtures in `test/fixtures`.) The cautious year takes about 5% off the margin.

The bifacial yield also varies a little less from year to year, for example 4.2% against 4.5% at Warsaw. The rear gains more in weaker years: the gain's correlation with the monofacial yield is −0.56 to −0.93 at these four sites.

**Limits.** The P90 carries the front side's estimate uncertainty only. The rear model's own, above all the assumed albedo, is not in it, because there is no field data here to measure it. The bifacial P90 is therefore less cautious than it looks.

### Ground albedo (issue #71)

The ground's albedo is a setting in Configuration, **Ground under the rows**. It applies to the front side's ground-reflected light, the rear side, the tracker and every year of the P50 / P90; the rough no-data estimate ignores it. The choices are the land surfaces of pvlib 0.16.1's `pvlib.albedo.SURFACE_ALBEDOS`, which cites PVsyst's albedo table and Loutzenhiser et al. 2007:

| Surface | Grass (default) | Fresh grass | Bare soil | Sand | Concrete | Urban |
|---|---:|---:|---:|---:|---:|---:|
| Albedo | 0.20 | 0.26 | 0.17 | 0.40 | 0.30 | 0.18 |

These are typical values, not a measurement of the site; a measured albedo goes in as an own value (0.05–0.9). The Bifacial card's tooltip says what +0.1 of albedo would add, computed rather than scaled. The rear irradiation is exactly affine in the albedo (a test checks it); the gain, a ratio, is not.

| Bifacial gain at bifaciality 0.8 | Tilt | GCR | Soil 0.17 | Grass 0.20 | Fresh grass 0.26 | Concrete 0.30 | Sand 0.40 |
|---|---:|---:|---:|---:|---:|---:|---:|
| Warsaw | 39° | 0.31 | +9.2% | +10.3% | +12.5% | +13.9% | +17.4% |
| Lisbon | 35° | 0.52 | +5.5% | +6.2% | +7.6% | +8.6% | +10.9% |
| Cairo | 27° | 0.66 | +3.9% | +4.5% | +5.6% | +6.3% | +8.2% |

From grass to sand the bifacial gain grows by 70–80%. A monofacial array barely notices: grass to sand adds 1.7% at Warsaw and 0.9% at Cairo. Per +0.15 of albedo at Lisbon, the rear gains about four times what the front gains.

**Out of scope:** a satellite albedo. NASA's 1° cell is skewed by nearby sea, which is why 0.2 was chosen in the first place. Snow came later, in [#77](#snow-issue-77).

## Snow (issue #77)

Snow sitting on the modules is a loss, and snow lying on the ground raises the albedo. The setting **Snow: rows' lower edge above ground** in Configuration switches it on, at 1 m by default; a blank field switches it off.

**Data.** NASA POWER (MERRA-2) daily data for the series years (2001–2025), in one request of about 140 KB:
- **Snowfall,** `PRECSNO`, in mm of water a day. Its values match total precipitation on snowy days, so it is a water equivalent. The depth is taken at the common 10:1 snow-to-water ratio.
- **Relative humidity,** `RH2M`.
- **Share of land under snow,** `FRSNO`.

The months' totals are kept in the browser, as the irradiance series is.

**Loss on the modules.** Townsend & Powers (2011), as `pvlib.snow.loss_townsend`. It is a monthly model, so it fits the mean-day model with no hourly data. Its inputs are:
- the month's snowfall and its snow events (days with more than 1 inch of snow), with a third of the month before's;
- the humidity and temperature;
- the month's plane-of-array irradiation;
- the tilt, and the rows' slant height and lower-edge height.

How the app sets them:
- **Fixed rows:** the capacity card's 1.7 m slant height.
- **Tracker:** pvlib's notes on the model give its rotation limit for the tilt and half the table for the slant height. With no limit it can stand vertical and the model gives no loss.
- **Bifacial rows:** the loss scales with the front's share of the energy, and the rear counts in the irradiation.

**Ground albedo.** Each month the snow-covered share of the ground counts at 0.65 (pvlib's `snow`), the rest at the ground setting.

**Where it applies.** Every satellite yield takes the mean months, and each year of the P50 / P90 its own snow.

**Check.** `townsendSnowLoss` matches pvlib 0.16.1 to 5·10⁻¹⁰ on 70 cases. The cases cover:
- the seven sites, each in its mean year and its snowiest year;
- edge heights of 0.5–1.5 m, a two-string row, bifacial rows and a tracker.

| Fixed rows at ¾ latitude, edge 1 m | Snowfall (cm/yr) | Snow days (>1″) | Snow loss | Edge 0.5 / 1.5 m | Ratio 7:1 / 13:1 | Snowiest year | Tracker, limit 60° | Bifacial rear from snow albedo |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| Warsaw | 115 | 12.9 | −2.7% | −3.6 / −2.4% | −2.0 / −3.4% | −5.0% | −0.8% | +3.4% |
| Oslo | 281 | 33.0 | −5.7% | −7.6 / −4.8% | −3.9 / −7.6% | −8.6% | −1.9% | +7.3% |
| Madrid | 23 | 2.3 | −0.6% | −0.7 / −0.5% | −0.4 / −0.8% | −1.1% | −0.1% | +0.3% |
| Johannesburg | 1 | 0.1 | 0.0% | 0.0 / 0.0% | 0.0 / 0.0% | −0.1% | 0.0% | 0.0% |
| Lisbon, Cairo, Sydney | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |

(Monthly NASA POWER fixtures 2001–2025. The loss is set against the same yield without snow on the modules. The rear is bifaciality 0.7 at GCR 0.4.)

**What snow changes:**
- **P50 / P90.** Warsaw's P50 falls from 1045 to 1021 kWh/kWp and its 10-year P90 from 991 to 967. Oslo's falls from 1034 to 980 and from 981 to 929. Snowy years lose the most, so the spread between years widens (Oslo σ 3.5 → 4.6%).
- **Optimal tilt.** Steeper rows shed snow sooner: Warsaw goes from 39° to 43°, Oslo from 47° to 55°.
- **Tracker.** It loses less than fixed rows, so its lead over the best fixed array grows: Warsaw from +8.9% to +10.8%, Oslo from +5.3% to +7.8% (limit 60°, GCR 0.33). This rests on the tracker taking Townsend's model, which has not been validated on trackers.

The tables in the sections above were computed without snow.

**Limits:**
- **Checked against pvlib, not measurements.** No measured snow losses were available here. Townsend fitted the model to two winters at SIERRA (Truckee, California).
- **The ratio and the edge are assumptions.** 10:1 is a common ratio, not a measurement: wet snow is denser, fresh powder lighter. Between 7:1 and 13:1 Oslo's loss ranges from 3.9% to 7.6%. The 1 m lower edge is likewise an assumption, and the field takes the real one.
- **Previous month.** January's month before is December of the same year, as pvlib takes a 12-month array.
- **Coarse grid.** MERRA-2's cell is about 50 km, so a mountain or a coast inside it mixes in other snow. Madrid's 23 cm a year may be part of that.

## Grid connection limit (issue #91)

A site feeds the grid through a connection, or inverters, of a fixed AC rating. Packing more DC onto the same parcel raises the DC/AC ratio, and above the limit the power is clipped. The mean day cannot show this, because it has no peaks.

**How.** The setting **Grid connection (MW AC)** in Configuration is blank by default, meaning no limit. When it is filled:
1. **The data.** The app fetches one year of NASA POWER hourly data at the site. That is the last complete year, about 650 kB, kept in memory only. NASA publishes hourly irradiance about three months late: on 28 December 2026 Warsaw's 2026 series ended on 30 September. So the app checks every hour of last year and, if any is missing, takes the year before; the card names the year used. Without this check the missing hours would count as zero output (issue #128). A price year for the market value must be complete itself, or it is reported as unavailable.
2. **The power.** It runs the hourly model of [#57](#hourly-data-instead-of-the-mean-day-issue-57) (`hourlyYield`) at the array's orientation, with the same system losses, skyline and soiling. Each hour's yield in kWh/kWp is that hour's mean power in kW/kWp.
3. **The clipped share.** For a DC/AC ratio r = kWp / 1000 / MW, the clipped share is Σ max(0, p − 1/r) / Σ p (`clippedShare`).
4. **Where it applies.** The share comes off the mean-day energy:
   - the capacity card's MWh;
   - the fixed array's P50 and P90 in the economics table;
   - each spacing of the [density sweep](#row-density-issue-81), at its own kWp and, with the tilt free, its own tilt's hourly profile.

   The density table adds a DC/AC column. The status line under the setting gives the site's ratio and clipped share.

**Clipped share, NASA hourly 2020, open field, tilt ¾ of the latitude** (as a test checks):

| Site | Peak, kW/kWp | DC/AC 1.1 | 1.2 | 1.3 | 1.4 | 1.5 |
|---|---:|---:|---:|---:|---:|---:|
| Lisbon | 1.08 | 0.04% | 0.17% | 0.97% | 2.48% | 4.52% |
| Warsaw | 1.02 | 0.03% | 0.19% | 0.57% | 1.27% | 2.28% |
| Oslo | 1.18 | 0.05% | 0.25% | 0.90% | 1.96% | 3.30% |
| Cairo | 0.92 | 0.00% | 0.02% | 0.25% | 1.14% | 2.82% |
| Sydney | 1.19 | 0.07% | 0.14% | 0.51% | 1.37% | 2.76% |
| Madrid | 1.15 | 0.06% | 0.23% | 0.84% | 2.16% | 4.04% |
| Johannesburg | 1.06 | 0.02% | 0.07% | 0.49% | 1.76% | 3.76% |

(Before soiling by climate; the shares are those of the hourly energy after the 14% losses.)

**The density illustration.** The setup is that of [#85](#with-the-tilt-free-issue-85): 1 ha, 600/kWp, 0.08/kWh, 6%, no land cost, soiling by climate, hourly 2020. The parcel carries 0.25–1.34 MWp from GCR 0.15 to 0.80.

| Grid connection | Warsaw, highest site NPV, tilt free | Lisbon, the same |
|---|---|---|
| none | GCR 0.625 at 16° (213,700) | 0.80 at 7° (919,100) |
| 1.0 MW | 0.625 at 16°, DC/AC 1.05 (213,700) | 0.80 at 7°, DC/AC 1.34 (902,600) |
| 0.8 MW | 0.625 at 16°, DC/AC 1.31 (212,400) | 0.75 at 9°, DC/AC 1.57 (804,300) |
| 0.6 MW | **0.525 at 23°**, DC/AC 1.47 (189,500) | **0.575 at 19°**, DC/AC 1.61 (654,700) |

The tighter the connection, the sparser and steeper the best layout, at DC/AC ratios around 1.5. At the fixed tilt (Warsaw 39°), 0.6 MW leaves the optimum at 0.45 (DC/AC 1.26) and costs 2% of its NPV.

**Limits:**
- **A lower bound.** Hourly means smooth out short peaks, and since max(0, p − L) is convex, clipping the hour's mean power clips less than clipping the minutes would. A test checks this direction on two-hour means. Real clipping is higher, the more so on broken-cloud days.
- **One year.** A sunnier or cloudier year clips differently.
- **No row shading in the hourly model.** It works in an open field. Row shading cuts mostly low-sun hours, which rarely clip, but it is left out of the share.
- **What is clipped.** Everything with a grid connection:
  - the fixed array;
  - the monofacial tracker, since [#93](#the-tracker-issue-93);
  - the bifacial layouts, since [#95](#bifacial-layouts-issue-95), with the rear side in the hourly model.

  Every comparison in the economics table sets one clipped layout against another.
- **The array's own optimal tilt ignores the limit.** The tilt on the map and in the tilt chart is the best one without clipping. Only the density sweep with the tilt free counts it, since [#99](#the-best-tilt-with-the-limit-issue-99).
- **One number for the limit.** It stands for the inverters' AC rating or the grid connection. The inverter's efficiency curve and reactive power are not modelled; the system losses still hold the inverter's losses.

### The best tilt with the limit (issue #99)

With the tilt free, the sweep used to pick each spacing's tilt by its yield without the limit and clip it afterwards. Now it picks the tilt that leaves the most energy **after** the clipping, at that spacing's DC/AC.

**How.** `bestTilt` takes a share kept at each tilt (`keep`) and maximises the product. The search starts from the unclipped best tilt, so it cannot end lower. A spacing that clips nothing there needs no search: no other tilt can beat it.

**What it is worth.** Same setup as above, highest site NPV, from a full scan of 0–75°:

| Site, connection | Tilt chosen without the limit | With it | Gain |
|---|---|---|---:|
| Warsaw, 0.6 MW | GCR 0.525 at 24° (189,100) | 0.525 at 23° (189,500) | 0.2% |
| Warsaw, 0.5 MW | 0.425 at 25° (170,500) | 0.45 at 22° (171,400) | 0.5% |
| Lisbon, 0.6 MW | 0.575 at 21° (653,600) | 0.575 at 19° (654,700) | 0.2% |
| Lisbon, 0.5 MW | 0.50 at 25° (557,700) | 0.50 at 22° (559,100) | 0.2% |

The best tilt drops by 1–3° and the NPV gains at most 0.5%, because the curve is flat near its top. Heavily clipped dense rows gain more: Warsaw at 0.5 MW and GCR 0.70 (DC/AC 2.35) goes from 18° to 7° for 2.6% more energy. The NPV optimum avoids those spacings anyway.

### Sizing the grid connection (issue #103)

The limit above takes the connection's MW as given, but the connection is often a choice. A bigger one clips less and costs more.

**How.** Enter **Grid connection / MW AC (one-time)** in the economics inputs. It has no default: the cost varies by country and grid operator, and there is no benchmark to cite here.
1. **The steps.** The app clips the capacity card's fixed array, at its P50, on the same hourly profile at each DC/AC from 0.80 to 2.50 (step 0.01).
2. **The price.** At each step, `connectionSizing` (`economics.js`) takes the array's NPV on the clipped energy, less cost × MW.
3. **The result.** The economics card shows:
   - the best size, its DC/AC and clipped share;
   - the gain against a connection as large as the array (DC/AC 1.00);
   - a few steps in a table;
   - the connection set in Configuration, if there is one.

**The best DC/AC by connection cost** (1 ha, the capacity card's rows at the optimal tilt, 600/kWp, 0.08/kWh, 6%, soiling by climate, hourly 2020; a test checks Warsaw and Lisbon):

| Cost / MW AC | Warsaw (518 kWp) | Lisbon (898 kWp) | Madrid (837 kWp) | Cairo (1,117 kWp) |
|---|---|---|---|---|
| 25,000 | 1.15 | 1.14 | 1.15 | 1.24 |
| 50,000 | 1.21 (+2.7%) | 1.18 (+0.7%) | 1.19 (+0.8%) | 1.27 (+1.2%) |
| 100,000 | 1.29 (+9.6%) | 1.20 (+2.0%) | 1.25 (+2.3%) | 1.31 (+2.7%) |
| 200,000 | 1.42 | 1.25 | 1.30 | 1.36 |

In brackets: NPV gained against DC/AC 1.00. The best connection clips 0.1–1.7% of the energy. The best ratio rises with the cost, and fastest in Warsaw, where high peaks are rare and clipping them costs little. Warsaw's gains look large only because its NPV is small.

**Limits:**
- **A lower bound on clipping.** The real clipping is higher, as above, so the best DC/AC is a little lower than shown.
- **One year** of hourly data: enough for the choice, not for the clipped share itself ([below](#is-one-year-enough-issue-130)). The tracker and bifacial layouts are sized below (issue #111).
- **Costs.** The NPV counts the array and the connection. Land and site works do not depend on the connection's size. The inverters stay in the investment per kWp, so smaller inverters' savings are not counted.

#### Is one year enough? (issue #130)

A study (`node tools/clipping-years.mjs`): Warsaw on the six years of NASA POWER hourly weather recorded for the price studies, 2020–2025. Fixed south at 38° and a tracker at GCR 0.35, soiling by climate, 600 per kWp, 0.10 per kWh, 6%, 25 years. Each year's own energy is clipped and sized.

| Fixed 38° | Peak, kW/kWp | Clipped at DC/AC 1.3 | at 1.5 | Best DC/AC at 20,000 / 50,000 / 150,000 per MW |
|---|---:|---:|---:|---|
| 2020 | 1.03 | 0.67% | 2.52% | 1.12 / 1.18 / 1.32 |
| 2021 | 1.04 | 0.42% | 1.87% | 1.18 / 1.23 / 1.37 |
| 2022 | 1.07 | 0.61% | 2.61% | 1.15 / 1.19 / 1.30 |
| 2023 | 1.10 | 0.45% | 2.12% | 1.17 / 1.23 / 1.34 |
| 2024 | 0.93 | 0.37% | 1.95% | 1.18 / 1.23 / 1.36 |
| 2025 | 1.22 | 0.64% | 2.55% | 1.15 / 1.20 / 1.31 |
| Six years | | 0.53% | 2.28% | 1.15 / 1.21 / 1.33 |

The tracker's best DC/AC stays within 1.26–1.30, 1.31–1.35 and 1.41–1.44 at the three costs.

**What it shows:**
- **The clipped share is uncertain.** At DC/AC 1.3 it ranges from 0.37% to 0.67% depending on the year, almost a factor of two. So the share the app shows is one year's, not a forecast: take it as roughly ±30%.
- **The best connection is not.** The best DC/AC of any single year is within 0.04 of the one chosen on all six years together. A connection chosen on the worst year, judged on the six years, loses at most 0.40 per kWp of NPV, under 0.1% of a 600 per kWp investment.
- **Why the two differ:** near the optimum the NPV is flat. A larger clipped share makes a larger connection a little better, but the gain from moving the ratio is small next to what the connection costs.
- So one year is enough to choose the connection, and the app keeps one year (650 kB) rather than six (about 4 MB).

**Limits:** one site, six years, hourly means (a lower bound on clipping), and a flat price. At market value the price year moves the optimum much more ([below](#which-price-year-to-size-on-issue-132)).

#### Each layout's own connection (issue #111)

With a connection cost, the economics card also sizes the tracker, the bifacial fixed rows and the bifacial tracker. Each one is clipped at the same DC/AC steps on its own hourly profile, at its own kWp and P50 before clipping, with the investment and O&M of its own column.

**The best DC/AC does not depend on the investment per kWp.** The kWp is fixed, so the investment shifts every step's NPV by the same amount. The app therefore shows each layout's best connection even when its extra investment is blank. Its NPV is shown only once that investment is given.

NASA POWER hourly 2020, 1 ha, fixed rows at 36°, tracker at GCR 0.35, bifacial 0.7 on the fixed rows' spacing; best DC/AC (clipped share):

| Connection cost per MW AC | Warsaw fixed | Warsaw tracker | Warsaw bifacial | Lisbon fixed | Lisbon tracker | Lisbon bifacial |
|---:|---:|---:|---:|---:|---:|---:|
| 20,000 | 1.14 | 1.28 | 1.09 | 1.12 | 1.19 | 1.09 |
| 50,000 | 1.21 | 1.34 | 1.15 | 1.17 | 1.21 | 1.13 |
| 150,000 | 1.36 (1.0%) | 1.46 (0.6%) | 1.28 (1.0%) | 1.23 (0.4%) | 1.24 (0.2%) | 1.17 (0.3%) |

- **The tracker wants a smaller connection per kWp.** In the hourly model its highest hour is 0.93 kW/kWp in Warsaw against 1.03 for fixed rows at 36°: it lies flat at noon. Its output is spread over the day, so at DC/AC 1.3 in Warsaw it clips 0.08% of its energy against 0.63% for fixed rows. The gap is widest in Warsaw, where the sun stays low.
- **Bifacial rows want a larger one.** The rear side raises every hour, the peaks too (highest hour 1.08 against 1.03 kW/kWp in Warsaw), so they clip more: 1.13% at 1.3. Its share is in fact smaller in the strongest hours (+5.6% above 0.7 kW/kWp, +8.2% over the year), so the extra clipping comes from the higher level, not from a sharper peak.
- So "DC/AC 1.3" is not one number for a site. The same connection is tight for bifacial rows and loose for a tracker.

#### The connection at market value (issue #113)

With the market setting on as well (issue #107), each layout is also sized at market value. Its hourly profile of the chosen price year is clipped at each DC/AC step and priced hour by hour at the Polish day-ahead prices. Each step then carries two numbers: the energy it keeps and that energy's value factor (`connectionSizing` steps take a `priceFactor`). As in #107, the user's price is read as the year's mean market price.

Warsaw, NASA POWER hourly 2025, 0.10 per kWh, 600 per kWp, 6%, 25 years; best DC/AC:

| Connection cost per MW AC | Fixed 38°, flat | Fixed, market | Tracker, flat | Tracker, market |
|---:|---:|---:|---:|---:|
| 20,000 | 1.15 | **1.38** | 1.27 | 1.31 |
| 50,000 | 1.20 | **1.48** | 1.32 | 1.39 |
| 150,000 | 1.31 | **1.72** | 1.41 | 1.56 |

**Why:** the energy a connection clips is the midday peak, and in 2025 those were the cheapest hours of the day. At DC/AC 1.3 the fixed array clips 6.9 kWh per kWp a year. 60% of it falls in hours below zero, and its value factor is −0.01, so it was worth less than nothing. At 1.5 it clips 27 kWh at a value factor of 0.07. A smaller connection loses almost no revenue, so the market favours a much higher DC/AC than a flat price does. The tracker's profile is flatter and clips less, so its optimum moves less.

**Limits:** one year of prices (all six years are compared [below](#which-price-year-to-size-on-issue-132)), and the user's price as the year's mean. Many sites sized this way would clip the same hours and lift midday prices.

#### Switching off below zero (issue #115)

A second market setting, **Below zero**, chooses between *keep feeding* (the default) and *switch the array off*. Switched off, the hours below zero neither earn nor cost anything:
- the tracker and bifacial comparisons use each side's stop factor (its revenue switched off, over the whole year's energy at the mean price) in place of its value factor;
- each connection step keeps only the energy of the hours at or above zero, at that energy's value factor.

Warsaw 2025, the same inputs as above:

| Connection cost per MW AC | Fixed, feeding | Fixed, switched off | Tracker, feeding | Tracker, switched off |
|---:|---:|---:|---:|---:|
| 20,000 | 1.38 | **1.30** | 1.31 | 1.31 |
| 50,000 | 1.48 | **1.40** | 1.39 | 1.38 |
| 150,000 | 1.72 | **1.66** | 1.56 | 1.53 |

Switched off, the clipped hours below zero no longer cost anything, so a smaller connection saves less and the best DC/AC falls back a little. It stays well above the flat-price optimum (1.20 at 50,000), because the clipped hours at or above zero are still cheap. The value factors rise to 0.61 (fixed), 0.66 (tracker) and 0.61 (bifacial rows at GCR 0.32). The tracker's break-even falls from 121 to 117 per kWp, and bifacial's rises from 69 to 72: switching off takes away part of the fixed array's handicap.

#### Which price year to size on? (issue #132)

A study (`node tools/connection-price-years.mjs`, pinned by `test/connection-price-years.test.js`). The setup is that of [#130](#is-one-year-enough-issue-130): Warsaw, fixed south at 38° and a tracker at GCR 0.35, 600 per kWp, 0.10 per kWh, 6%, 25 years.

- **Each year 2020–2025** pairs its NASA POWER hourly weather with that year's Polish day-ahead prices, as the app does. Each step is priced as in #113 and #115.
- **"Six years"** sizes on the mean kept energy and the mean value of all six. Each year's prices are scaled to the same mean, so only their shape over the day counts.
- **The NPV lost:** a connection chosen on one basis is judged on another, against the best connection there. The loss is in NPV per kWp.

Fixed 38°, connection 50,000 per MW AC:

| Sized on | Value factor kept | Best DC/AC | NPV lost on six years | in the worst year | Switched off below zero: best DC/AC | lost on six years | in the worst year |
|---|---:|---:|---:|---:|---:|---:|---:|
| Flat price | | 1.21 | 0.57 | 5.4 (2025) | 1.21 | 0.48 | 3.1 (2025) |
| 2020 prices | 1.04 | 1.20 | 0.75 | 5.8 (2025) | 1.20 | 0.66 | 3.4 (2025) |
| 2021 | 0.95 | 1.25 | 0.07 | 4.1 (2025) | 1.25 | 0.04 | 2.0 (2025) |
| 2022 | 0.88 | 1.23 | 0.27 | 4.8 (2025) | 1.23 | 0.21 | 2.6 (2025) |
| 2023 | 0.89 | 1.27 | 0.00 | 3.4 (2025) | 1.27 | 0.00 | 1.5 (2025) |
| 2024 | 0.71 | 1.37 | 1.48 | 6.0 (2020) | 1.36 | 1.36 | 5.3 (2020) |
| 2025 | 0.60 | **1.48** | **6.87** | **17.6** (2020) | 1.40 | 2.84 | 8.6 (2020) |
| Six years | 0.84 | 1.27 | 0 | 3.4 (2025) | 1.27 | 0 | 1.5 (2025) |

**What it shows:**
- **The price year moves the fixed array's connection about five times as much as the weather year.** The best DC/AC goes from 1.20 (2020) to 1.48 (2025), a span of 0.28. The weather alone spans 1.18–1.23 (#130). At 20,000 per MW it spans 1.13–1.38, and at 150,000 it spans 1.33–1.72.
- **The cost of a wrong guess is lopsided.**
  - A connection sized on 2025 (1.48) assumes the noon hours stay cheap. If prices were shaped like 2020's, it would lose 17.6 per kWp, 2.9% of the 600 per kWp investment. On the six years' mean it loses 6.9.
  - The six-year choice (1.27) loses at most 3.4 in any year (2025), 0.6%.
  - Making the connection too large for a future that turns out flat costs more than making it too small for one with cheap noon hours.
- **A flat price is close to the six-year choice.** It gives 1.21 and loses 0.57 on the mean, but 5.4 if every year were like 2025.
- **Switching off below zero halves the stakes.** Sized on 2025 it chooses 1.40 and loses 2.8 on the six years.
- **The tracker hardly cares.** Its flatter profile clips little, so its best DC/AC stays within 1.33–1.39 at 50,000 per MW. No choice loses more than 0.15 on the six years or 0.51 in its worst year.

So the price year matters more than the weather year, and only for fixed arrays. The app sizes on the price year chosen in the menu, and 2025 is the most extreme of the six: before fixing a large connection on it, compare it with an earlier year.

**Limits:** one site; six past years are not a forecast of the next 25; each basis repeats one year's shape for the whole lifetime; the user's price is each year's mean.

### East–west layouts (issue #101)

A study, with no setting in the app. East–west layouts set rows in pairs, one slope facing east and one west, at a low tilt and with almost no gap. Their midday peak is lower and wider, and they fit more kWp on a parcel. Would that make them the better layout on a tight connection?

**How** (`tools/east-west-study.mjs`, pinned by `test/east-west.test.js`):
- **Setup.** Same as above: 1 ha, 600/kWp, 0.08/kWh, 6%, soiling by climate, hourly 2020 for the clipping.
- **The sweep.** Both layouts are swept from GCR 0.15 to 0.95. South rows take the tilt with the most energy after clipping ([#99](#the-best-tilt-with-the-limit-issue-99)). East–west tents are tried at 5–20°.
- **Tent geometry.** Each slope of a tent sees the next tent's ridge exactly as single rows at half the tent's GCR would: the edge that blocks the sun and the pitch are the same. So each slope is the row model of [#79](#shading-between-the-rows-issue-79) with `rowGcr` = GCR / 2. Only the light reflected from the ground differs, since the neighbour's back stands where the ground would be; at 5–20° that light is a fraction of a percent.
- **East and west.** The mean day is symmetric, so one slope's yield stands for both. The clipping uses the hour-by-hour mean of the two slopes.
- **The break-even.** How much less a kWp of east–west must cost for its best layout to match south's best site NPV.

**Per kWp, open field, after clipping** (kWh/kWp):

| DC/AC | Warsaw, south 39° | south 10° | east–west 10° | Lisbon, south 33° | south 10° | east–west 10° |
|---|---:|---:|---:|---:|---:|---:|
| 1.0 | 1,074 | 966 | 878 | 1,622 | 1,511 | 1,386 |
| 1.6 | 1,032 | 955 | 876 | 1,503 | 1,433 | 1,340 |
| 2.5 | 874 | 840 | 799 | 1,177 | 1,154 | 1,112 |
| 3.5 | 727 | 710 | 685 | 926 | 921 | 903 |

East–west clips less, but it starts so much lower that south still yields more at DC/AC 3.5.

**The parcel, highest site NPV:**

| Connection | Warsaw, south | Warsaw, east–west | E–W must cost less by | Lisbon, south | Lisbon, east–west | E–W must cost less by |
|---|---|---|---:|---|---|---:|
| none | 0.625 at 16° (213,700) | 0.95 at 5° (189,500) | 15/kWp | 0.95 at 1° (986,100) | 0.95 at 5° (986,300) | 0 |
| 0.8 MW | 0.625 at 16° (212,400) | 0.85 at 5°, DC/AC 1.78 (156,100) | 38/kWp | 0.75 at 9° (804,300) | 0.90 at 5°, DC/AC 1.89 (757,000) | 31/kWp |
| 0.5 MW | 0.45 at 22° (171,400) | 0.525 at 5°, DC/AC 1.76 (98,100) | 78/kWp | 0.50 at 22° (559,100) | 0.575 at 5°, DC/AC 1.93 (474,100) | 85/kWp |

**What it shows:**
- **The hypothesis fails.** A tight connection hurts east–west more than south. Its advantage is more kWp on the parcel, and a tight connection has no room for them. The cut in capex it needs grows from 15 to 78/kWp in Warsaw.
- **Without a limit, flat beats facing.** East–west's best is always the lowest tilt tried, 5°. In Lisbon, south's best is 1° at GCR 0.95, and the two tie: nearly flat modules barely care which way they face. A typical tent, 10° at GCR 0.90, earns less: 913,000 in Lisbon.

**Limits:**
- **Equal costs per kWp, and one price for every hour.** East–west racking may cost less per kWp; this study gives the saving it would need, not the saving it gets. Morning and evening hours can sell for more than midday, and that would favour east–west; the model has one price.
- **5° and below.** Very low tilts soil more (the IEA table's step below 5°, [#89](#soiling-by-climate-and-tilt-issue-89)), but water pooling on frames is not modelled.
- **One year, two sites.** Hourly 2020 at Warsaw and Lisbon.

### The tracker (issue #93)

The tracker layout is clipped on the same connection too:
- **The profile.** It has its own hourly profile from the same hourly model, with backtracking, its GCR and rotation limit, and soiling at the tracker tilt of 10°.
- **The ratio.** Its own DC/AC is the tracker layout's kWp over the same MW.
- **Where it applies.** The tracker card's energy and the tracker columns of the economics table (P50, the 10-year P90 and the break-even) set the clipped fixed array against the clipped tracker.
- **With bifacial modules.** Since [#95](#bifacial-layouts-issue-95), each bifacial layout is clipped on its own profile with the rear side.

**At the same DC/AC** (hourly 2020, open field, fixed tilt ¾ of the latitude, tracker GCR 0.35), clipped share fixed / tracker:

| Site | 1.2 | 1.3 | 1.5 |
|---|---|---|---|
| Lisbon | 0.17 / 0.06% | 0.97 / 0.63% | 4.52 / 4.48% |
| Warsaw | 0.19 / 0.01% | 0.57 / 0.07% | 2.28 / 0.82% |
| Oslo | 0.25 / 0.04% | 0.90 / 0.15% | 3.30 / 1.29% |
| Cairo | 0.02 / 0.02% | 0.25 / 0.25% | 2.82 / 3.21% |
| Sydney | 0.14 / 0.17% | 0.51 / 0.58% | 2.76 / 3.02% |
| Madrid | 0.23 / 0.09% | 0.84 / 0.39% | 4.04 / 3.80% |
| Johannesburg | 0.07 / 0.08% | 0.49 / 0.72% | 3.76 / 3.82% |

The tracker spreads its energy over the day, but that does not make it clip more. At high latitudes a horizontal-axis tracker's noon peak is lower than a tilted fixed array's (Warsaw 0.92 vs 1.02 kW/kWp), so it clips less. Near the tropics both clip about the same. (Before #93 this README said the tracker's flatter day clips more; that held barely, and only at the lower latitudes.)

**On the same parcel the DC/AC ratios differ.** In the illustration (Lisbon, 1 ha, 600/kWp, 0.08/kWh, 6%, soiling by climate), the fixed rows at the optimal 33° and the winter-noon spacing (GCR 0.535) carry 898 kWp. Tracker rows at GCR 0.35 carry 588 kWp. The break-even is the extra investment per kWp at which the tracker matches the fixed array's NPV.

| Grid connection | Fixed: DC/AC, clipped | Tracker: DC/AC, clipped | Break-even |
|---|---|---|---|
| none | – | – | 330 |
| 0.6 MW | 1.50, 4.9% | 0.98, 0.0% | 402 |
| 0.5 MW | 1.80, 12.1% | 1.18, 0.05% | 508 |
| 0.4 MW | 2.25, 22.4% | 1.47, 4.0% | 591 |

At Warsaw the winter-noon spacing is sparser than the tracker's (GCR 0.31: 518 vs 588 kWp), and the break-even barely moves: 115 → 114 at 0.4 MW.

**What this compares.** It compares the two layouts the parcel carries, not the two technologies at one ratio. Much of the tracker's gain under a tight limit is the fixed layout's overbuilding. Fixed rows set sparser clip less, and the [density table](#row-density-issue-81) under the same limit shows the spacing where they do best.

### Bifacial layouts (issue #95)

The hourly model now has the rear side. For each hour, the rear irradiance comes from the same infinite-sheds model as the mean day (`rearAtMoment`, [#67](#bifacial-modules-issue-67), [#73](#bifacial-trackers-issue-73)):
- **Fixed rows** at their GCR and grade.
- **Trackers** at each hour's rotation with backtracking.
- **The sun** is the hour's own instead of the mean day's moments.
- **The light** is split the same way: beam and the Hay–Davies circumsolar share as beam, the rest isotropic.

Then the rear is used as in `monthlyYield`:
- **In the plane of array:** bifaciality × (1 − rear loss) × the rear is added.
- **In the temperature:** it counts in the module's temperature too.

**What gets clipped.** With a grid connection set, each bifacial layout is clipped on its own profile:
- the bifacial fixed rows at the capacity card's DC/AC;
- the bifacial tracker at the tracker layout's DC/AC.

It applies to their energy and to every comparison: bifacial against monofacial fixed rows, and bifacial tracker against bifacial fixed rows.

**Against pvlib.** `pvlib.bifacial.infinite_sheds.get_irradiance_poa` (0.16.1) ran on every daylight hour of the 2020 fixture at the seven sites. It used the app's sun and light split, and for trackers the app's rotations. There were 28 cases:
- fixed rows at GCR 0.4 / albedo 0.25 and 0.6 / 0.5;
- trackers at 0.35 / 0.25 with no limit and 0.45 / 0.5 with ±60°.

**Results:**
- **Annual rear:** within 0.03–0.07% of pvlib.
- **Brightest hours:** the five brightest rear hours of each case are within 0.15%.

So the hourly rear is the mean day's rear model, evaluated hour by hour.

**Against the mean day.** The bifacial gain from the hourly model (2020) and from the mean day (climatology) agree within 0.8 points at the seven sites, fixed and tracker. Example values, for bifaciality 0.7 and albedo 0.25:
- Lisbon fixed rows: 8.4% hourly, 8.5% mean day;
- Warsaw fixed rows: 8.6% hourly, 9.0% mean day;
- Cairo tracker: 7.9% hourly, 7.4% mean day.

**The rear raises the peak.** Clipped share at the same DC/AC, monofacial / bifacial. Fixed rows at ¾ of the latitude, GCR 0.4, bifaciality 0.7, albedo 0.25, hourly 2020, open-field front:

| Site | Peak, kW/kWp | DC/AC 1.2 | 1.3 | 1.5 |
|---|---|---|---|---|
| Lisbon | 1.08 / 1.18 | 0.18 / 0.92% | 1.01 / 2.53% | 4.59 / 7.13% |
| Warsaw | 1.02 / 1.07 | 0.20 / 0.40% | 0.59 / 1.04% | 2.34 / 3.35% |
| Oslo | 1.18 / 1.23 | 0.27 / 0.53% | 0.95 / 1.47% | 3.40 / 4.36% |
| Cairo | 0.92 / 1.01 | 0.02 / 0.29% | 0.26 / 1.37% | 2.86 / 5.74% |
| Sydney | 1.19 / 1.26 | 0.14 / 0.51% | 0.52 / 1.44% | 2.80 / 4.82% |
| Madrid | 1.15 / 1.25 | 0.23 / 0.72% | 0.87 / 2.09% | 4.11 / 6.33% |
| Johannesburg | 1.06 / 1.13 | 0.07 / 0.53% | 0.50 / 1.88% | 3.80 / 6.57% |

**Under a tight limit the rear's energy is clipped first.** The setup is that of the tracker example above: Lisbon, 1 ha, 600/kWp, 0.08/kWh, 6%, soiling by climate, bifaciality 0.7, albedo 0.25. The fixed rows sit at the optimal 34° and GCR 0.53, which is 890 kWp; the tracker rows at GCR 0.35, 588 kWp.

| Grid connection | Clipped: fixed mono / bifacial / bifacial tracker | Bifacial modules pay off up to (/kWp) | Bifacial tracker vs bifacial fixed (/kWp) |
|---|---|---|---|
| none | – | 101 | 368 |
| 0.8 MW | 0.07 / 0.13 / 0.00% | 100 | 370 |
| 0.6 MW | 4.7 / 6.4 / 0.02% | 69 | 469 |
| 0.5 MW | 11.8 / 14.0 / 0.5% | 55 | 580 |

At Warsaw the same parcel holds 512 kWp, so nothing clips even at 0.5 MW and both break-evens stay put (111 and 100).

**Limits:**
- **Same rear model.** The rear model's own limits are those of #67/#73: averaged ground, no light reflected by other rows, and no snow in the hourly model.
- **Open-field front.** The hourly front has no row shading. The clipped share is a ratio applied to the mean-day energy, as in #91.

## Soiling by climate and tilt (issue #89)

Soiling used to be a fixed part of the system losses, the same at every site and tilt. It now follows the site's climate and the rows' tilt, from a published table.

**The climate class.** The Köppen–Geiger class is computed from NASA POWER's monthly mean temperature and precipitation (`PRECTOTCORR`, in the same requests as the irradiance), by the criteria of Peel, Finlayson & McMahon (2007), *Updated world map of the Köppen-Geiger climate classification*, HESS 11, 1633–1644, Table 1:
- B (arid) is tested first, against a threshold from the mean annual temperature and the season the rain falls in.
- A, C, D and E then follow from temperature alone.
- The second letter comes from the driest and wettest summer and winter months. Summer is the warmer of October–March and April–September.
- Where a site meets both the s and w criteria, the half-year with more rain decides, as the paper describes for its worked example, Herberton Post Office. That example, from its Table 2, is a test: it comes out Cw (Cwa).

**The soiling.** IEA PVPS T13-12:2018, *Uncertainties in PV System Yield Predictions and Assessments*, Table 8, gives the "annually averaged soiling losses to be used as de-rate factors" in Fraunhofer ISE's lifetime yield predictions (as of 2016). It assumes "appropriate O&M cleaning schedules":

| Köppen–Geiger | below 5° | 5° to 15° | above 15° |
|---|---:|---:|---:|
| Tropics A | 1.0% | 0.5% | 0.5% |
| Arid B | 4.0% | 4.0% | 4.0% |
| Warm moderate Cf | 2.0% | 1.0% | 0.5% |
| Cs, Cw | 2.5% | 1.5% | 1.0% |
| Snow Df | 2.0% | 1.0% | 0.5% |
| Ds, Dw | 3.0% | 2.0% | 1.5% |
| Polar E | – | – | – |

**How it enters the yield.** The system losses are read as holding 2% for soiling, as PVWatts' default losses do: 2% of their 14.1% (NREL TP-5K00-78720, Table 1). The table's value takes that 2%'s place: yield × (1 − L) / (1 − 0.02).
- **Every yield takes it.** That includes the optimal tilt, P50/P90, the tracker, the density sweep and the economics.
- **The tilt search of [#85](#with-the-tilt-free-issue-85).** It sees the steps at 5° and 15°. Against a full 1° scan at the seven sites and 14 spacings, it still finds the scan's maximum in 97 of 98 cases; in the other one it falls 0.03% short.
- **Trackers.** A tracker's tilt changes over the day and the table has no row for it, so a tracker takes the 5–15° column. This is an assumption.
- **Polar climates.** The table has no value for them, so the 2% stays.
- **The setting.** **Soiling** in Configuration switches back to soiling inside the system losses. The status line under it gives the class and the losses.

**At the validation sites** (NASA POWER, recorded by [`tools/make-koppen-fixture.mjs`](tools/make-koppen-fixture.mjs); rows at ¾ latitude):

| Site | Class | Soiling at that tilt | Yield against soiling inside the 14% |
|---|---|---:|---:|
| Warsaw, 39° | Dfb | 0.5% | +1.5% |
| Oslo, 45° | Dfb | 0.5% | +1.5% |
| Sydney, 25° | Cfa | 0.5% | +1.5% |
| Lisbon, 29° | Csb | 1.0% | +1.0% |
| Madrid, 30° | Csa | 1.0% | +1.0% |
| Johannesburg, 20° | Cwb | 1.0% | +1.0% |
| Cairo, 23° | BWh | 4.0% | −2.0% |

The open-field optimal tilt does not move at any of them. It lies above 15°, where the loss does not depend on the tilt. The figures in the sections above were computed with soiling inside the system losses, as the PVGIS validation still is.

**Limits:**
- **One institute's practice.** The table assumes cleaning, and it gives one value per class. A dusty site (a quarry, a gravel road, farmland being worked) needs its own value, which the table calls "exceptional soiling: decision on a by-case basis". The P90 keeps the 2.0% soiling uncertainty of [#87](#adding-the-uncertainty-of-the-losses-issue-87) for every class.
- **A coarse grid.** NASA's MERRA-2 cell is about 50 km across, so a coast or a mountain inside it can tip a site into a neighbouring class. For example, Lisbon's cell has its hottest month at 20.5 °C, under the 22 °C line between Csa and Csb. For soiling both classes take the same row.
- **Steps.** The loss jumps at 5° and 15° because the table's classes do. Real soiling changes gradually with the tilt.
- **Data saved before this change.** Climate data that the browser saved before the precipitation was asked for is fetched again once.

## A note on the heuristic estimates

Row spacing, shading risk and outlier detection are **rough, client-side approximations** built from the uploaded lat/lon/elevation/slope/azimuth alone — there's no true 3D shading model and no soil or grid-connection analysis behind them. Treat them as a quick first read, not a substitute for a proper site assessment.

## AI backend (Google Cloud Run)

So that every visitor can see the AI report, the page sends the conversation to a small backend in [`server/`](server/) when no key is entered:

```
browser (GitHub Pages) ──POST /report──▶ Cloud Run "solar-ai" (Node, europe-central2) ──▶ Claude Haiku 5.5
                     ◀── same SSE stream ──┘    │ no stored key (workload identity), counter in Firestore
```

- **The server owns the prompt.** The page sends only the language and the conversation; the system prompt and the model are fixed on the server, so the public endpoint is not a free general-purpose chatbot.
- **Hard limits:** 50 reports a day in total (a Firestore counter, so it holds across instances), 10 per visitor, at most 11 messages and 20 000 characters per request, and only this site's origin (others get 403). Cloud Run scales to zero and to at most 2 instances.
- **No stored API key at all (workload identity federation):** the service asks Google's metadata server for an ID token of its own service account (audience `api.anthropic.com`), and Anthropic exchanges it for an access token valid 10 minutes. The federation rule in Claude Console accepts only this service account (its numeric ID and email), so there is nothing to leak or rotate. The SDK refreshes the token before it expires; the server refuses to start if an API key is configured next to the rule, because the SDK would prefer the key silently ([`server/lib/anthropic-auth.js`](server/lib/anthropic-auth.js)). Locally, `ANTHROPIC_API_KEY` still works.
- **Measured cost:** one report is about 450 input and 2 100 output tokens (part of it the model's thinking), **$0.0011**. At the daily cap that is at most about $0.06 a day; prepaid credits without auto-reload are a ceiling on top, and a GCP budget alert watches the project.
- **Same stream format:** the server forwards the Messages API's server-sent events unchanged, so the page reads one format whether it talks to Anthropic directly or to the backend.

`AI_PROVIDER=vertex` switches the backend to Claude on Vertex AI (billed through GCP, no key at all), which waits on a Vertex quota for this project. Tests: `cd server && node --test` (validation, limits, CORS, streaming and errors against a fake model). The daily cap is tested on the real Firestore client against its emulator, also under concurrent requests; CI starts the emulator, and without `FIRESTORE_EMULATOR_HOST` those tests are skipped (the command is in `server/test/firestore-counter.test.js`).

## Tech Stack

- **Vanilla HTML/CSS/JS** — zero build step
- **Leaflet.js** + **Leaflet.markercluster** + **Leaflet.heat** — map rendering, clustering, heatmap view
- **NASA POWER API** — satellite irradiance and temperature climatology (no key needed)
- **Claude API** (Opus 5.5 / Sonnet 5.5 / Haiku 5.5 with your key, [`claude-request.js`](claude-request.js); Haiku 5.5 through the backend) — AI site analysis and follow-up chat
- **Google Cloud Run + Firestore + Anthropic workload identity federation** — the keyless AI backend in `server/` (Node, `@anthropic-ai/sdk`)
- **`node --test`** — tests for the yield model (including the PVGIS validation above), the CSV parser, the site geometry and the GeoJSON/print exports; run `node --test` from the repo root
- **GitHub Pages** — hosting

## Background

During my Erasmus+ internship in Portugal, I performed geodetic surveys for solar farm planning — collecting slope, azimuth, and coordinate data across multiple sites. This tool automates the analysis step that previously required manual spreadsheet work and domain expertise.

## License

MIT
