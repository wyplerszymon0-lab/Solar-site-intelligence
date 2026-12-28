// ─── PV yield model from satellite irradiance ────────────────
// Monthly energy yield of a fixed PV array from NASA POWER climatology
// (20-year monthly means of global and diffuse horizontal irradiance and
// air temperature). Irradiance is transposed to the tilted plane with the
// Hay–Davies anisotropic sky by default, or the isotropic sky (Liu & Jordan;
// Duffie & Beckman, "Solar Engineering of Thermal Processes", §2.16, §2.19). The beam tilt factor R_b is integrated over the
// day of each month's recommended average date, which handles any tilt,
// azimuth and hemisphere with one formula, with the beam spread over the day by the
// Collares-Pereira & Rabl distribution (see beamTiltFactor). Reflection losses at the module
// glass use the ASHRAE incidence-angle modifier. A single-axis tracker (horizontal
// north–south axis) is the other mounting (see trackerDayFactors). Validated against PVGIS in
// the README. Works in the browser (window.SolarModel) and in Node (require).

(function (root) {
  const DEG = Math.PI / 180;

  // Klein's recommended average day of each month (Duffie & Beckman, Table 1.6.1).
  const MEAN_DAY = [17, 47, 75, 105, 135, 162, 198, 228, 258, 288, 318, 344];
  const DAYS_IN_MONTH = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
  const MONTH_KEYS = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];

  const DEFAULTS = {
    systemLoss: 0.14,        // wiring, inverter, soiling, mismatch — same as PVGIS's default input
    tempCoeff: -0.004,       // power change per °C of cell temperature, typical crystalline silicon
    cellTempRise: 20,        // cell above ambient while producing, °C (≈ NOCT behaviour)
    groundAlbedo: 0.2,       // standard ground reflectance; NASA's 1° cell albedo is skewed by nearby sea
    iamB0: 0.05,             // ASHRAE incidence-angle modifier for glass-covered modules; 0 disables it
    horizon: null,           // skyline profile (see horizonAt); null = open horizon
    skyModel: 'hay-davies',  // diffuse light: 'isotropic' or 'hay-davies' (see monthlyYield)
    beamProfile: 'collares-pereira-rabl', // beam over the day: or 'constant-clearness' (see beamTiltFactor)
    mounting: 'fixed',       // or 'single-axis': horizontal north–south tracker; tilt and azimuth are then ignored
    trackerLimit: null,      // largest tracker rotation from flat, degrees; null = none, as in PVGIS
    trackerGcr: null,        // tracker ground coverage ratio for backtracking; null = ideal tracker, no neighbours
    // Bifacial modules (fixed rows #67, trackers #73): null = monofacial. The rear adds bifaciality
    // × (1 − rearLoss) × its irradiance; rearLoss is pvlib's default allowance for the racking.
    bifaciality: null,
    bifacialGcr: null,       // the fixed rows' ground coverage ratio (a tracker uses trackerGcr)
    rearLoss: 0.02,
    // Snow (issue #77): a snow climatology { snow, events, rh, cover } per month from
    // snowClimatology or one year of parsePowerSnow; null = no snow. With it, each month
    // loses Townsend's fraction to snow on the modules, and the ground's albedo is the
    // snow-covered share at SNOW_ALBEDO, the rest at groundAlbedo. snowRows: the rows'
    // { slantHeight, lowerEdgeHeight, stringFactor } in metres.
    snow: null,
    snowRows: null,
    // Fixed rows among neighbours (issue #79): their GCR, null = an open field (no rows in front);
    // rowBlocks = bypass-diode blocks up the slant for Martínez's electrical loss, null = linear.
    rowGcr: null,
    rowBlocks: null,
    // The ground under the fixed rows (issue #83): the rise per metre across the rows going
    // away from the equator, as the layout's grade (#65); 0 = flat. Used with rowGcr and by
    // the rear of bifacial fixed rows.
    rowGrade: 0,
    // Soiling by climate and tilt (issue #89): the site's Köppen–Geiger class (koppenClass),
    // null = soiling stays inside systemLoss. See soilingFactor.
    soilingClass: null,
  };
  const SKY_MODELS = ['isotropic', 'hay-davies'];
  const BEAM_PROFILES = ['constant-clearness', 'collares-pereira-rabl'];
  const MOUNTINGS = ['fixed', 'single-axis'];
  const SOLAR_CONSTANT = 1.367; // kW/m² (Duffie & Beckman §1.2)

  function declination(n) {
    return 23.45 * Math.sin(2 * Math.PI * (284 + n) / 365);
  }

  // Daily extraterrestrial irradiation on a horizontal surface, kWh/m²/day
  // (Duffie & Beckman eq. 1.10.3). 0 during polar night.
  function extraterrestrialDaily(lat, n) {
    const phi = lat * DEG, d = declination(n) * DEG;
    const cosWs = Math.max(-1, Math.min(1, -Math.tan(phi) * Math.tan(d)));
    const ws = Math.acos(cosWs);
    const h0 = (24 / Math.PI) * SOLAR_CONSTANT * (1 + 0.033 * Math.cos(2 * Math.PI * n / 365)) *
      (Math.cos(phi) * Math.cos(d) * Math.sin(ws) + ws * Math.sin(phi) * Math.sin(d));
    return Math.max(0, h0);
  }

  // Share of light that passes the module glass at incidence angle θ (ASHRAE model):
  // 1 − b0·(1/cos θ − 1). Steep angles reflect more, which matters most for
  // east/west, north-facing and flat arrays.
  function incidenceModifier(cosTheta, b0) {
    if (cosTheta <= 0) return 0;
    return Math.max(0, 1 - b0 * (1 / cosTheta - 1));
  }

  // Effective incidence angles of isotropic sky and ground radiation on a surface
  // tilted by `tilt` degrees (Brandemuehl & Beckman; Duffie & Beckman eq. 5.4.1–5.4.2).
  const skyIncidenceDeg = (tilt) => 59.7 - 0.1388 * tilt + 0.001497 * tilt * tilt;
  const groundIncidenceDeg = (tilt) => 90 - 0.5788 * tilt + 0.002693 * tilt * tilt;

  // ─── Horizon ───
  // A horizon profile is the elevation angle of the skyline, in degrees, at equally
  // spaced compass azimuths starting at north (index 0 = 0°, then clockwise).
  // horizonAt() interpolates it linearly, wrapping round at north.
  function horizonAt(horizon, compassAz) {
    const n = horizon.length, step = 360 / n;
    const x = ((compassAz % 360) + 360) % 360 / step;
    const i = Math.floor(x) % n, f = x - Math.floor(x);
    return horizon[i] * (1 - f) + horizon[(i + 1) % n] * f;
  }

  // Sun elevation and compass azimuth (°) on day n at hour angle w (°, 0 = solar noon),
  // every stepDeg of hour angle while the sun is up: for drawing the sun's path.
  function sunPath(lat, n, stepDeg = 2.5) {
    const phi = lat * DEG, d = declination(n) * DEG, path = [];
    for (let w = -180; w <= 180; w += stepDeg) {
      const omega = w * DEG;
      const sinAlt = Math.cos(phi) * Math.cos(d) * Math.cos(omega) + Math.sin(phi) * Math.sin(d);
      if (sinAlt <= 0) continue;
      const azS = Math.atan2(Math.sin(omega) * Math.cos(d), Math.sin(phi) * Math.cos(d) * Math.cos(omega) - Math.cos(phi) * Math.sin(d));
      path.push({ elevation: Math.asin(sinAlt) / DEG, compassAz: ((azS / DEG + 180) % 360 + 360) % 360 });
    }
    return path;
  }

  // Ratio of daily beam irradiation on the tilted surface to that on the horizontal,
  // optionally after glass reflection losses (b0 > 0). With a horizon profile, hours
  // when the sun is below the skyline add nothing to the plane; the horizontal sum
  // stays unshaded, because the satellite irradiance it scales is for open terrain.
  // Only the beam is shaded: also removing the sky behind the skyline from the
  // isotropic diffuse doubled the gap to PVGIS at five mountain sites (README).
  // tilt in degrees; compassAz in degrees (0 = N, 90 = E, 180 = S).
  //
  // How the day's beam is spread over the hours (issue #41). With no `day`, or with
  // `day.profile` 'constant-clearness', each moment is weighted by cos Z, as if the sky
  // were as clear at sunrise as at noon. It is not: through more air mass, the beam
  // fades towards the horizon (NASA's hourly clearness index at Lisbon: 0.66 within an
  // hour of noon, 0.45 at 5–6 h), and constant clearness gives the low-sun hours, which
  // east- and west-facing arrays depend on, too much beam. 'collares-pereira-rabl'
  // weights them by the hourly beam of the mean day instead: the Collares-Pereira & Rabl
  // (1979) distribution of the global irradiation H minus the Liu & Jordan (1960) one
  // of the diffuse Hd (Duffie & Beckman eqs. 2.13.1–2.13.2), floored at zero.
  // day = { H, Hd, profile } in any one unit; only their ratio matters.
  // The moments of a day (every 0.5° of hour angle while the sun is up) with the share of
  // the day's global and diffuse irradiation that falls in each, and the horizontal beam,
  // up to a constant factor. Constant clearness weights every share by cos Z; the
  // Collares-Pereira & Rabl and Liu & Jordan distributions are described at beamTiltFactor.
  // Shared by the fixed and the tracking mounting.
  function dayMoments(phi, d, day) {
    const cosZAt = (omega) => Math.cos(phi) * Math.cos(d) * Math.cos(omega) + Math.sin(phi) * Math.sin(d);
    const shaped = day && day.profile === 'collares-pereira-rabl' && day.H > day.Hd;
    const ws = Math.acos(Math.max(-1, Math.min(1, -Math.tan(phi) * Math.tan(d)))); // sunset hour angle
    const a = 0.409 + 0.5016 * Math.sin(ws - Math.PI / 3);
    const b = 0.6609 - 0.4767 * Math.sin(ws - Math.PI / 3);
    const moments = [];
    let globalNorm = 0, diffuseNorm = 0;
    for (let w = -180; w < 180; w += 0.5) {
      const omega = w * DEG, cosZ = cosZAt(omega);
      if (cosZ <= 0) continue; // sun below the horizon
      const g = shaped ? (a + b * Math.cos(omega)) * cosZ : cosZ;
      moments.push({ omega, cosZ, g });
      globalNorm += g; diffuseNorm += cosZ;
    }
    for (const m of moments) {
      m.global = m.g / globalNorm;     // share of the day's global irradiation H
      m.diffuse = m.cosZ / diffuseNorm; // share of the day's diffuse irradiation Hd
      m.beam = shaped ? Math.max(0, m.global * day.H - m.diffuse * day.Hd) : m.cosZ;
    }
    return moments;
  }

  // Sun azimuth from south, west positive, at hour angle omega (radians).
  const sunAzimuthFromSouth = (phi, d, omega) =>
    Math.atan2(Math.sin(omega) * Math.cos(d), Math.sin(phi) * Math.cos(d) * Math.cos(omega) - Math.cos(phi) * Math.sin(d));

  function beamTiltFactor(lat, tilt, compassAz, n, b0 = 0, horizon = null, day = null) {
    const phi = lat * DEG, beta = tilt * DEG;
    const gamma = (compassAz - 180) * DEG; // surface azimuth from south, west positive
    const d = declination(n) * DEG;
    let onPlane = 0, onHorizontal = 0;
    for (const { omega, cosZ, beam } of dayMoments(phi, d, day)) {
      const cosT =
        Math.sin(d) * Math.sin(phi) * Math.cos(beta) -
        Math.sin(d) * Math.cos(phi) * Math.sin(beta) * Math.cos(gamma) +
        Math.cos(d) * Math.cos(phi) * Math.cos(beta) * Math.cos(omega) +
        Math.cos(d) * Math.sin(phi) * Math.sin(beta) * Math.cos(gamma) * Math.cos(omega) +
        Math.cos(d) * Math.sin(beta) * Math.sin(gamma) * Math.sin(omega);
      onHorizontal += beam;
      if (horizon && behindSkyline(horizon, phi, d, omega, cosZ)) continue;
      onPlane += (beam / cosZ) * Math.max(0, cosT) * (b0 > 0 ? incidenceModifier(cosT, b0) : 1);
    }
    return onHorizontal > 0 ? onPlane / onHorizontal : 0;
  }

  const behindSkyline = (horizon, phi, d, omega, cosZ) =>
    Math.asin(Math.min(1, cosZ)) / DEG < horizonAt(horizon, sunAzimuthFromSouth(phi, d, omega) / DEG + 180);

  // ─── Single-axis tracker (issue #49) ───
  // Rows on a horizontal north–south axis turn the modules from east (morning) to west
  // (evening). The rotation that brings the module normal closest to the sun is
  // R = atan(sun's east component / its up component), the true-tracking angle of
  // Lorenzo et al. and of pvlib's singleaxis(), and PVGIS's assumption ("always minimizes
  // the angle between the normal of the module plane and the direction to the sun").
  // `limit` caps |R| (real trackers stop at ±50–60°); null tracks freely, as PVGIS does.
  // With `gcr` null there are no neighbouring rows, as in PVGIS: no backtracking and no
  // row shading.
  //
  // Backtracking (issue #53): rows of width w at pitch w / GCR on flat ground shade each
  // other once |cos R| < GCR, so they turn back towards flat, to the angle at which a
  // row's shadow just reaches the next row: R − sign(R)·acos(|cos R| / GCR) (Anderson &
  // Mikofski 2020; pvlib's singleaxis(), which this matches to 5·10⁻⁵°, see the tests).
  // That removes beam shading between rows, at the cost of a larger incidence angle.
  // The diffuse light the neighbouring rows block is not modelled.
  //
  // Since the module's tilt changes during the day, sky and ground light are weighted
  // moment by moment as well: the isotropic sky by (1 + cos R)/2 over the day's diffuse
  // distribution, the ground by (1 − cos R)/2 over the global one, each after glass
  // reflection at the effective incidence angles for that tilt. Returns
  //   beam:   like beamTiltFactor, plane / horizontal beam (also used for circumsolar light)
  //   sky:    the mean sky view factor, after reflection
  //   ground: the mean ground view factor, after reflection
  // Rotation from flat (radians, east positive) and cos of the incidence angle for a sun
  // vector with east component `east` and up component `up`.
  function trackerRotation(east, up, maxR, gcr) {
    let R = Math.atan2(east, up);
    if (gcr) {
      const c = Math.abs(Math.cos(R)) / gcr;
      if (c < 1) R -= Math.sign(R) * Math.acos(c); // backtracking
    }
    R = Math.max(-maxR, Math.min(maxR, R));
    return { R, cosT: east * Math.sin(R) + up * Math.cos(R) };
  }
  const maxRotation = (limit) => (limit == null ? Math.PI / 2 : Math.min(Math.max(limit, 0), 90) * DEG);

  // The tracker's rotation (degrees from flat, east positive) and incidence angle at hour
  // angle `hourAngle` (degrees) of day n, or null with the sun down. For tests and charts.
  function trackerAngles(lat, n, hourAngle, { limit = null, gcr = null } = {}) {
    const phi = lat * DEG, d = declination(n) * DEG, omega = hourAngle * DEG;
    const up = Math.cos(phi) * Math.cos(d) * Math.cos(omega) + Math.sin(phi) * Math.sin(d);
    if (up <= 0) return null;
    const { R, cosT } = trackerRotation(-Math.cos(d) * Math.sin(omega), up, maxRotation(limit), validGcr(gcr));
    return { rotation: R / DEG, incidence: Math.acos(Math.min(1, cosT)) / DEG };
  }
  function validGcr(gcr) {
    if (gcr == null) return null;
    if (!(gcr > 0 && gcr <= 1)) throw new Error('tracker GCR must be in (0, 1]');
    return gcr;
  }

  function trackerDayFactors(lat, n, b0 = 0, horizon = null, day = null, limit = null, gcr = null) {
    const phi = lat * DEG, d = declination(n) * DEG;
    const maxR = maxRotation(limit), g = validGcr(gcr);
    let onPlane = 0, onHorizontal = 0, sky = 0, ground = 0, diffuseSum = 0, globalSum = 0;
    for (const { omega, cosZ, beam, global, diffuse } of dayMoments(phi, d, day)) {
      const east = -Math.cos(d) * Math.sin(omega); // sun vector, east component; cos Z is the up one
      const { R, cosT } = trackerRotation(east, cosZ, maxR, g);
      const tilt = Math.abs(R) / DEG;
      const kSky = b0 > 0 ? incidenceModifier(Math.cos(skyIncidenceDeg(tilt) * DEG), b0) : 1;
      const kGround = b0 > 0 ? incidenceModifier(Math.cos(groundIncidenceDeg(tilt) * DEG), b0) : 1;
      sky += diffuse * (1 + Math.cos(R)) / 2 * kSky; diffuseSum += diffuse;
      ground += global * (1 - Math.cos(R)) / 2 * kGround; globalSum += global;
      onHorizontal += beam;
      if (horizon && behindSkyline(horizon, phi, d, omega, cosZ)) continue;
      onPlane += (beam / cosZ) * Math.max(0, cosT) * (b0 > 0 ? incidenceModifier(cosT, b0) : 1);
    }
    return {
      beam: onHorizontal > 0 ? onPlane / onHorizontal : 0,
      sky: diffuseSum > 0 ? sky / diffuseSum : 1,
      ground: globalSum > 0 ? ground / globalSum : 0,
    };
  }

  // climatology: { ghi[12], diffuse[12] } in kWh/m²/day and { temp[12] } in °C.
  // Returns monthly and annual yield in kWh per kWp, plus plane-of-array irradiation.
  //
  // Sky models for diffuse light:
  //  - 'isotropic' (Liu & Jordan): spread evenly over the sky dome.
  //  - 'hay-davies' (Hay & Davies 1980; Duffie & Beckman §2.16): a share A of it, the
  //    anisotropy index A = beam / extraterrestrial, comes from around the sun and is
  //    treated like beam (same beam factor, so also glass reflection and horizon);
  //    the rest is isotropic. Clear skies give a large A, overcast skies A ≈ 0.
  //
  // options.mounting 'single-axis' models a horizontal north–south tracker instead
  // (trackerDayFactors); tilt and compassAz are then ignored.
  // ─── Bifacial rows: the rear side (issue #67) ───
  // Fixed rows, infinitely long, on flat ground, in the 2-D cross-section across them
  // ("infinite sheds", Mikofski et al. 2019; the model of pvlib.bifacial.infinite_sheds,
  // which the tests compare with). Lengths are in units of the row's slant width L: the
  // pitch is a = 1/GCR, the row's centre is h above the ground.
  //
  // The rear of a row sees three things: the sky through the gap above, up to the top
  // edge of the row behind; the ground through the gap below, down to that row's lower
  // edge; and that row's front in between. Each gap and the row form a triangle with one
  // shared edge, so Hottel's crossed strings give the view factors in closed form:
  // (1 + a − third side) / 2, the third side √(a² ± 2a cos β + 1).
  function rearViewFactors(tilt, gcr) {
    const a = 1 / gcr, c = Math.cos(tilt * DEG);
    return {
      sky: (1 + a - Math.sqrt(a * a + 2 * a * c + 1)) / 2,
      ground: (1 + a - Math.sqrt(a * a - 2 * a * c + 1)) / 2,
    };
  }

  // The sky seen from the ground between two rows, averaged over the pitch. By reciprocity
  // the isotropic sky light that reaches the ground in one pitch (a, in slant widths) is all
  // of it minus what the row's two faces intercept, L·(F_front→sky + F_rear→sky); per unit
  // of ground that is 1 − GCR·(F_front→sky + F_rear→sky) (issue #73). The front sees the sky
  // as the rear sees the ground, by symmetry. The rows' height does not enter, which is why
  // it dropped out of #67's numeric average. pvlib's integral (vf_ground_sky_2d_integ) agrees
  // to 10⁻¹⁵ on tilted rows; for flat rows it counts a finite number of rows and falls short.
  function groundSkyView(tilt, gcr) {
    const v = rearViewFactors(tilt, gcr);
    return 1 - gcr * (v.ground + v.sky);
  }

  // ─── Rows on sloping ground (issue #83) ───
  // The same infinite rows, standing on a plane of grade g across them: the rise per metre
  // going away from the equator (positive on an equator-facing slope, as in #65), so each
  // row's lower edge is g·pitch below the one behind. gcr is the slant width over the
  // horizontal pitch, as the layout gives it. In the cross-section, x forward (the way the
  // modules face) and z up, in slant widths: row k's lower edge A_k = (k a, −g k a), its top
  // B_k = A_k + (−cos β, sin β), a = 1/GCR.
  //
  // A face sees, in order from its lower edge round to its top: the ground through the gap
  // between the lower edges, the neighbouring row, and the opening between the tops. On
  // flat ground the opening is all sky. On a slope, a face looking downhill also sees through
  // it below the horizontal: the distant ground (`far`), lit as an open field's. Its view
  // factors follow from Hottel's crossed strings, with the horizontal as a string to a point
  // at infinity. Along the face P(t), t ∈ [0, 1] from the lower edge, the view of the
  // directions between two boundaries is ½∫(σ_upper − σ_lower) dt, σ = the direction's
  // component along the face: σ to a point X integrates to |X − P(t₀)| − |X − P(t₁)|, and a
  // fixed direction has a constant σ. The opening's lower boundary is the neighbour's top
  // where that top stands above P, and the horizontal where it stands below.
  //
  // The ground between the rows sees the sky by reciprocity, as on flat ground (groundSkyView):
  // what the plane of the tops lets through, (1 + cos s)/2 above the horizon for a slope s,
  // less what the two faces intercept, GCR·cos s·(F_front→sky + F_rear→sky) per unit of
  // ground. At g = 0 every view is rearViewFactors' (tested).
  function rowViews(tilt, gcr, grade = 0) {
    if (!Number.isFinite(grade)) throw new Error('the grade must be a number');
    const b = tilt * DEG, c = Math.cos(b), s = Math.sin(b), a = 1 / gcr;
    if (s < grade * c - 1e-12) throw new Error('the rows must be steeper than the ground');
    const dist = (X, t) => Math.hypot(X[0] + t * c, X[1] - t * s);
    const S = (t0, t1, X) => dist(X, t0) - dist(X, t1);
    const cut = (h) => (s > 0 ? Math.min(1, Math.max(0, h / s)) : (h > 0 ? 1 : 0));
    const lower = (k) => [k * a, -grade * k * a], top = (k) => [k * a - c, -grade * k * a + s];
    // One face: neighbour k = +1 (front) or −1 (rear); h = σ of the horizontal looking that
    // way; t* where P stands level with the neighbour's top.
    const face = (k, h) => {
      const T = top(k), t = cut(T[1]);
      const ground = (1 + S(0, 1, lower(k))) / 2;
      const sky = (t - S(0, t, T) + (1 - t) * (1 - h)) / 2;
      const far = ((1 - t) * h - S(t, 1, T)) / 2;
      return { ground, sky, far, row: 1 - ground - sky - far };
    };
    const front = face(1, -c), rear = face(-1, c);
    const cosS = 1 / Math.hypot(1, grade);
    return { front, rear, groundSky: (1 + cosS) / 2 - gcr * cosS * (front.sky + rear.sky), cosS };
  }

  // The ground between the rows at one moment (issue #83; flat ground at g = 0, #67): its
  // irradiance per unit of its own area, the beam on its sunlit share by its own incidence
  // (the ground plane tilts by s towards the modules' azimuth, or away from it where g < 0)
  // and the isotropic sky by its sky view. The rows' shadow covers GCR·cos s·|cos θ| / cos θ_g
  // of it, θ and θ_g the sun's incidence on the modules and on the ground: on flat ground
  // GCR·|cos β + sin β tan φ|, φ the sun's zenith angle across the rows.
  const groundSunlitShare = (cosT, cosG, gcr, grade = 0) =>
    (cosG > 0 ? Math.max(0, 1 - gcr / Math.hypot(1, grade) * Math.abs(cosT) / cosG) : 0);
  function groundLight(phi, d, m, beta, gamma, gcr, grade, B, iso, views) {
    const cosT = cosIncidence(phi, d, beta, gamma, m.omega);
    const cosG = grade === 0 ? m.cosZ : cosIncidence(phi, d, Math.atan(grade), gamma, m.omega);
    const sunlit = groundSunlitShare(cosT, cosG, gcr, grade);
    return { cosT, cosG, E: sunlit * B * Math.max(0, cosG) / m.cosZ + views.groundSky * iso };
  }

  // Cosine of the beam's incidence angle on a plane of tilt beta, azimuth gamma (from
  // south, west positive), at hour angle omega (Duffie & Beckman eq. 1.6.2).
  const cosIncidence = (phi, d, beta, gamma, omega) =>
    Math.sin(d) * Math.sin(phi) * Math.cos(beta) -
    Math.sin(d) * Math.cos(phi) * Math.sin(beta) * Math.cos(gamma) +
    Math.cos(d) * Math.cos(phi) * Math.cos(beta) * Math.cos(omega) +
    Math.cos(d) * Math.sin(phi) * Math.sin(beta) * Math.cos(gamma) * Math.cos(omega) +
    Math.cos(d) * Math.sin(beta) * Math.sin(gamma) * Math.sin(omega);

  // Irradiation on the rear over the mean day of month day n, kWh/m², from the day's H and
  // Hd spread over the day as for the front side (dayMoments). With the Hay–Davies sky, the
  // circumsolar share A of the diffuse light comes from the sun's direction, so it counts as
  // beam (as pvlib does); the rest is isotropic. Moment by moment (rearAtMoment):
  //  - sky: the isotropic diffuse light times the rear's sky view;
  //  - ground: the light on the ground between the rows (groundLight) times the albedo and
  //    the rear's ground view. The ground gets beam on its sunlit share and diffuse light by
  //    its own sky view. Like pvlib, its brightness is averaged over the pitch, and light
  //    reflected by other rows is left out. On a slope (#83) the rear may also look down
  //    past the row behind, below the horizon, at distant ground lit as an open field's;
  //  - beam: when the sun is behind the rows (early and late in summer), on the part of
  //    the rear the row behind does not shade: 1 − cos θ_g / (GCR·cos s·cos θ) is shaded,
  //    as for the front.
  // No glass reflection loss on the rear (pvlib's default too).
  // views: rowViews(β, gcr, grade), passed in when it is the same for every moment.
  function rearAtMoment(phi, d, m, beta, gamma, gcr, B, iso, albedo, grade = 0, views = null) {
    const v = views ?? rowViews(beta / DEG, gcr, grade), lit = groundLight(phi, d, m, beta, gamma, gcr, grade, B, iso, v);
    const cosRear = -lit.cosT;
    const beam = cosRear > 0 && B > 0 ? B / m.cosZ * cosRear * (1 - rowShadedFraction(lit.cosG, cosRear, gcr * v.cosS)) : 0;
    return { sky: iso * v.rear.sky, ground: albedo * (lit.E * v.rear.ground + (B + iso) * v.rear.far), beam };
  }

  // The day's light split into moments: beam-like (beam + circumsolar, none behind the
  // skyline) and isotropic diffuse on the horizontal, kWh/m².
  function* lightMoments(phi, d, day, skyA, horizon) {
    const moments = dayMoments(phi, d, day);
    const beamWeight = moments.reduce((s, m) => s + m.beam, 0);
    const beamDay = Math.max(0, day.H - day.Hd);
    for (const m of moments) {
      const Dh = day.Hd * m.diffuse;
      const Bh = beamWeight > 0 ? beamDay * m.beam / beamWeight : 0;
      const circumsolar = skyA * Dh;
      const blocked = horizon && behindSkyline(horizon, phi, d, m.omega, m.cosZ);
      yield { m, B: blocked ? 0 : Bh + circumsolar, iso: Dh - circumsolar };
    }
  }

  // Fixed rows (issue #67). geometry: {gcr, grade} (grade: #83, 0 = flat ground).
  function rearDayIrradiation(lat, tilt, compassAz, n, day, { gcr, grade = 0 }, albedo, skyA = 0, horizon = null) {
    const phi = lat * DEG, beta = tilt * DEG, gamma = (compassAz - 180) * DEG, d = declination(n) * DEG;
    let sky = 0, ground = 0, beam = 0;
    const views = rowViews(tilt, gcr, grade);
    for (const { m, B, iso } of lightMoments(phi, d, day, skyA, horizon)) {
      const r = rearAtMoment(phi, d, m, beta, gamma, gcr, B, iso, albedo, grade, views);
      sky += r.sky; ground += r.ground; beam += r.beam;
    }
    return { total: sky + ground + beam, sky, ground, beam };
  }

  // ─── Fixed rows: the front side among its neighbours (issue #79) ───
  // The same infinite rows as the rear (Mikofski et al. 2019, pvlib.bifacial.infinite_sheds),
  // seen from the front. By point symmetry the front sees the sky as the rear sees the ground
  // and the ground as the rear sees the sky, so rearViewFactors serves both. At each moment:
  //  - beam (and circumsolar) on the part of the row the row in front does not shade. The
  //    shadow covers 1 − cos Z / (GCR · cos θ) of the slant from the lower edge (θ the
  //    incidence angle), the shaded fraction of Anderson & Jensen 2024 that
  //    pvlib.shading.shaded_fraction1d gives for equal rows on flat ground;
  //  - the isotropic sky by the front's sky view, which the row in front cuts near the horizon;
  //  - the ground between the rows as for the rear (sunlit share and its own sky view).
  // As GCR → 0 every term becomes the open-field front of monthlyYield.
  // On sloping ground (#83, rowViews) the shadow covers 1 − cos θ_g / (GCR·cos s·cos θ),
  // θ_g the sun's incidence on the ground (pvlib's shaded_fraction1d with cross_axis_slope),
  // and the front may see distant ground below the horizon, lit as an open field's.
  //
  // Electrical effect (Martínez-Moreno et al. 2010, pvlib.shading.direct_martinez): a shaded
  // cell takes its whole bypass-diode block down, so the beam left on a row with `blocks`
  // blocks up its slant is (1 − f)(1 − ⌈blocks · f⌉ / (blocks + 1)) instead of (1 − f).
  // cosZ is the cosine of the sun's incidence on the ground (cos θ_g on a slope), and gcr the
  // coverage along the ground (GCR·cos s).
  const rowShadedFraction = (cosZ, cosT, gcr) => (cosT > 0 ? Math.min(1, Math.max(0, 1 - cosZ / (gcr * cosT))) : 0);
  function frontAtMoment(phi, d, m, beta, gamma, gcr, B, iso, albedo, b0 = 0, blocks = null, grade = 0, views = null) {
    const v = views ?? rowViews(beta / DEG, gcr, grade), lit = groundLight(phi, d, m, beta, gamma, gcr, grade, B, iso, v);
    const cosT = lit.cosT;
    const f = rowShadedFraction(lit.cosG, cosT, gcr * v.cosS);
    const open = cosT > 0 && B > 0 ? B / m.cosZ * cosT * (b0 > 0 ? incidenceModifier(cosT, b0) : 1) : 0;
    const electrical = blocks ? (1 - f) * (1 - Math.ceil(blocks * f) / (blocks + 1)) : 1 - f;
    const c = Math.cos(beta);
    return {
      sky: iso * v.front.sky, ground: albedo * (lit.E * v.front.ground + (B + iso) * v.front.far),
      beam: open * (1 - f), beamElectrical: open * electrical, shaded: open > 0 ? f : 0,
      // The same moment in an open field.
      beamOpen: open, skyOpen: iso * (1 + c) / 2, groundOpen: albedo * (B + iso) * (1 - c) / 2,
    };
  }

  // Irradiation on the front of fixed rows over the mean day, kWh/m² (beam after glass
  // reflection when b0 > 0; sky and ground before it). beamElectrical is the beam after
  // Martínez's block loss, equal to beam when blocks is null; the *Open terms are the same
  // moments with no rows in front.
  function frontDayIrradiation(lat, tilt, compassAz, n, day, { gcr, blocks = null, grade = 0 }, albedo, skyA = 0, horizon = null, b0 = 0) {
    const phi = lat * DEG, beta = tilt * DEG, gamma = (compassAz - 180) * DEG, d = declination(n) * DEG;
    // shaded: the shaded fractions of the lit moments, summed (for the tests).
    const t = { sky: 0, ground: 0, beam: 0, beamElectrical: 0, beamOpen: 0, skyOpen: 0, groundOpen: 0, shaded: 0 };
    const g = validGcr(gcr), views = rowViews(tilt, g, grade);
    for (const { m, B, iso } of lightMoments(phi, d, day, skyA, horizon)) {
      const r = frontAtMoment(phi, d, m, beta, gamma, g, B, iso, albedo, b0, blocks, grade, views);
      for (const k of Object.keys(t)) t[k] += r[k];
    }
    return t;
  }

  // Single-axis tracker rows (issue #73): at each moment the row is a fixed row at that
  // moment's rotation (with backtracking and the limit, as for the front side), facing east
  // or west, at the tracker's GCR. Rows on a north–south axis, so "across the rows" is east–west.
  function trackerRearDayIrradiation(lat, n, day, { gcr, limit = null }, albedo, skyA = 0, horizon = null) {
    const phi = lat * DEG, d = declination(n) * DEG, maxR = maxRotation(limit), g = validGcr(gcr);
    let sky = 0, ground = 0, beam = 0;
    for (const { m, B, iso } of lightMoments(phi, d, day, skyA, horizon)) {
      const { R } = trackerRotation(-Math.cos(d) * Math.sin(m.omega), m.cosZ, maxR, g);
      // R > 0 turns the modules to the east: azimuth −90° from south (west positive).
      const r = rearAtMoment(phi, d, m, Math.abs(R), R >= 0 ? -Math.PI / 2 : Math.PI / 2, g, B, iso, albedo);
      sky += r.sky; ground += r.ground; beam += r.beam;
    }
    return { total: sky + ground + beam, sky, ground, beam };
  }

  function monthlyYield(climatology, lat, tilt, compassAz, options = {}) {
    const o = { ...DEFAULTS, ...options };
    if (!SKY_MODELS.includes(o.skyModel)) throw new Error(`unknown sky model: ${o.skyModel}`);
    if (!BEAM_PROFILES.includes(o.beamProfile)) throw new Error(`unknown beam profile: ${o.beamProfile}`);
    if (!MOUNTINGS.includes(o.mounting)) throw new Error(`unknown mounting: ${o.mounting}`);
    const tracking = o.mounting === 'single-axis';
    if (!(o.groundAlbedo >= 0 && o.groundAlbedo <= 1)) throw new Error('ground albedo must be in [0, 1]');
    const bifacial = o.bifaciality != null;
    if (bifacial) {
      if (!(o.bifaciality > 0 && o.bifaciality <= 1)) throw new Error('bifaciality must be in (0, 1]');
      if (tracking && o.trackerGcr == null) throw new Error('a bifacial tracker needs its rows: set trackerGcr');
      if (!tracking) validGcr(o.bifacialGcr);
      if (!(o.rearLoss >= 0 && o.rearLoss < 1)) throw new Error('rear loss must be in [0, 1)');
    }
    if (o.rowGcr != null && !tracking) validGcr(o.rowGcr);
    if (o.rowBlocks != null && !(Number.isInteger(o.rowBlocks) && o.rowBlocks >= 1)) throw new Error('row blocks must be a whole number ≥ 1');
    if (!Number.isFinite(o.rowGrade)) throw new Error('the row grade must be a number');
    if (o.soilingClass != null && !KOPPEN_CLASSES.includes(o.soilingClass)) throw new Error(`unknown Köppen–Geiger class: ${o.soilingClass}`);
    const soiling = o.soilingClass != null ? soilingFactor(o.soilingClass, tracking ? TRACKER_SOILING_TILT : tilt) : 1;
    if (o.snow) {
      const r = o.snowRows;
      if (!(r?.slantHeight > 0 && r?.lowerEdgeHeight >= 0)) throw new Error('snow needs the rows: set snowRows');
    }
    const cosB = Math.cos(tilt * DEG);
    const kSky = (o.iamB0 > 0 ? incidenceModifier(Math.cos(skyIncidenceDeg(tilt) * DEG), o.iamB0) : 1);
    const kGround = o.iamB0 > 0 ? incidenceModifier(Math.cos(groundIncidenceDeg(tilt) * DEG), o.iamB0) : 1;
    const months = MEAN_DAY.map((n, m) => {
      const H = climatology.ghi[m];
      const Hd = Math.min(climatology.diffuse[m], H);
      const day = { H, Hd, profile: o.beamProfile };
      const albedo = o.snow ? o.snow.cover[m] * SNOW_ALBEDO + (1 - o.snow.cover[m]) * o.groundAlbedo : o.groundAlbedo;
      // Beam factor and the sky and ground view factors after glass reflection.
      const f = tracking
        ? trackerDayFactors(lat, n, o.iamB0, o.horizon, day, o.trackerLimit, o.trackerGcr)
        : { beam: beamTiltFactor(lat, tilt, compassAz, n, o.iamB0, o.horizon, day),
            sky: (1 + cosB) / 2 * kSky, ground: (1 - cosB) / 2 * kGround };
      const Rb = f.beam;
      const H0 = extraterrestrialDaily(lat, n);
      const A = o.skyModel === 'hay-davies' && H0 > 0 ? Math.min(1, (H - Hd) / H0) : 0;
      const rowFront = o.rowGcr != null && !tracking
        ? frontDayIrradiation(lat, tilt, compassAz, n, day, { gcr: o.rowGcr, blocks: o.rowBlocks, grade: o.rowGrade }, albedo, A, o.horizon, o.iamB0)
        : null;
      const openDaily = (H - Hd) * Rb + Hd * (A * Rb + (1 - A) * f.sky) + H * albedo * f.ground;
      // Among rows: the open-field front times the share the rows leave, both from the same
      // moments, so that the loss is the infinite-rows geometry alone (the moments spread the
      // circumsolar light a little differently from Rb, by 0.1–0.3% of the front).
      const frontDaily = rowFront
        ? openDaily * (rowFront.beamElectrical + rowFront.sky * kSky + rowFront.ground * kGround) /
          (rowFront.beamOpen + rowFront.skyOpen * kSky + rowFront.groundOpen * kGround)
        : openDaily;
      const rearDaily = bifacial
        ? (tracking
          ? trackerRearDayIrradiation(lat, n, day, { gcr: o.trackerGcr, limit: o.trackerLimit }, albedo, A, o.horizon)
          : rearDayIrradiation(lat, tilt, compassAz, n, day, { gcr: o.bifacialGcr, grade: o.rowGrade }, albedo, A, o.horizon)).total
        : 0;
      const poaDaily = frontDaily + (bifacial ? o.bifaciality * (1 - o.rearLoss) * rearDaily : 0);
      const cellTemp = climatology.temp[m] + o.cellTempRise;
      const tempFactor = 1 + o.tempCoeff * (cellTemp - 25);
      const poa = poaDaily * DAYS_IN_MONTH[m];
      const open = (openDaily - frontDaily + poaDaily) * DAYS_IN_MONTH[m];
      return { poa, open, front: frontDaily * DAYS_IN_MONTH[m], rear: rearDaily * DAYS_IN_MONTH[m],
        temp: climatology.temp[m], yield: poa * (1 - o.systemLoss) * soiling * tempFactor };
    });
    // Snow on the modules. A tracker is taken at its rotation limit, as pvlib's notes on
    // Townsend suggest (the model was not validated on trackers); with no limit it can stand
    // vertical and the model gives no loss.
    const snowInputs = o.snow ? {
      tilt: tracking ? (o.trackerLimit ?? 90) : tilt,
      poa: months.map(x => x.poa),
      frontFraction: bifacial ? months.map(x => (x.poa > 0 ? x.front / x.poa : 1)) : null,
    } : null;
    const snowLoss = o.snow
      ? townsendSnowLoss({ ...o.snow, temp: months.map(x => x.temp), poa: snowInputs.poa }, snowInputs.tilt,
        { ...o.snowRows, frontFraction: snowInputs.frontFraction })
      : null;
    if (snowLoss) months.forEach((x, m) => { x.snowFree = x.yield; x.yield *= 1 - snowLoss[m]; });
    const sum = (k) => months.reduce((s, x) => s + x[k], 0);
    return {
      monthly: months.map(x => x.yield),
      annual: sum('yield'),
      poaAnnual: sum('poa'),
      rearAnnual: sum('rear'), // irradiation on the rear (kWh/m²), before bifaciality; 0 if monofacial
      // With rowGcr: the plane-of-array irradiation the rows would get in an open field.
      poaOpenAnnual: sum('open'),
      // With snow: the monthly loss fractions and the annual yield before them.
      // snowInputs: the tilt, monthly poa and front fractions the loss was computed from.
      snowLoss, snowFreeAnnual: snowLoss ? sum('snowFree') : null, snowInputs,
      // With soilingClass: the factor applied for the climate's soiling against systemLoss's 2%.
      soilingFactor: soiling,
    };
  }

  // ─── Climate class and soiling (issue #89) ───
  // Köppen–Geiger class from monthly mean temperature T (°C) and precipitation P (mm a month),
  // as in Peel, Finlayson & McMahon (2007), HESS 11, 1633–1644, Table 1 and §2. B is tested
  // first (every B site also meets one of A, C, D or E); A, C, D and E then follow from
  // temperature alone. Summer is the warmer of ONDJFM and AMJJAS. Where a site meets both the
  // s and the w criteria, w is taken when the summer half has more rain than the winter half.
  const KOPPEN_CLASSES = ['Af', 'Am', 'Aw', 'BWh', 'BWk', 'BSh', 'BSk',
    'Csa', 'Csb', 'Csc', 'Cwa', 'Cwb', 'Cwc', 'Cfa', 'Cfb', 'Cfc',
    'Dsa', 'Dsb', 'Dsc', 'Dsd', 'Dwa', 'Dwb', 'Dwc', 'Dwd', 'Dfa', 'Dfb', 'Dfc', 'Dfd', 'ET', 'EF'];
  function koppenClass(T, P) {
    if (!(T?.length === 12 && P?.length === 12) || ![...T, ...P].every(Number.isFinite)) throw new Error('need 12 monthly temperatures and precipitations');
    if (P.some(v => v < 0)) throw new Error('precipitation must not be negative');
    const sum = (a) => a.reduce((s, v) => s + v, 0);
    const MAT = sum(T) / 12, MAP = sum(P);
    const Thot = Math.max(...T), Tcold = Math.min(...T), Tmon10 = T.filter(t => t > 10).length;
    const AMJJAS = [3, 4, 5, 6, 7, 8], ONDJFM = [9, 10, 11, 0, 1, 2];
    const warmth = (ix) => sum(ix.map(i => T[i]));
    const [summer, winter] = warmth(AMJJAS) >= warmth(ONDJFM) ? [AMJJAS, ONDJFM] : [ONDJFM, AMJJAS];
    const Ps = summer.map(i => P[i]), Pw = winter.map(i => P[i]);
    // Pthreshold: 2 MAT if 70% of the rain falls in winter, 2 MAT + 28 if in summer, else 2 MAT + 14.
    const Pth = sum(Pw) >= 0.7 * MAP ? 2 * MAT : sum(Ps) >= 0.7 * MAP ? 2 * MAT + 28 : 2 * MAT + 14;
    if (MAP < 10 * Pth) return 'B' + (MAP < 5 * Pth ? 'W' : 'S') + (MAT >= 18 ? 'h' : 'k');
    if (Tcold >= 18) {
      const Pdry = Math.min(...P);
      return 'A' + (Pdry >= 60 ? 'f' : Pdry >= 100 - MAP / 25 ? 'm' : 'w');
    }
    if (Thot < 10) return Thot > 0 ? 'ET' : 'EF';
    const Psdry = Math.min(...Ps), Pswet = Math.max(...Ps), Pwdry = Math.min(...Pw), Pwwet = Math.max(...Pw);
    const s = Psdry < 40 && Psdry < Pwwet / 3, w = Pwdry < Pswet / 10;
    const second = s && w ? (sum(Ps) > sum(Pw) ? 'w' : 's') : s ? 's' : w ? 'w' : 'f';
    const C = Tcold > 0; // otherwise D (Tcold ≤ 0); Thot > 10 for both here
    const third = Thot >= 22 ? 'a' : Tmon10 >= 4 ? 'b' : !C && Tcold < -38 ? 'd' : 'c';
    return (C ? 'C' : 'D') + second + third;
  }

  // The class of a climatology with precip (mm a day, as NASA POWER gives it), or null without.
  function climatologyKoppen(clim) {
    if (!Array.isArray(clim?.precip)) return null;
    return koppenClass(clim.temp, clim.precip.map((v, m) => v * DAYS_IN_MONTH[m]));
  }

  // Annually averaged soiling loss (%) by climate and module tilt: IEA PVPS T13-12:2018,
  // Table 8, Fraunhofer ISE's de-rate factors for lifetime yield predictions (2016), which
  // assume appropriate cleaning. Columns: below 5°, 5° to 15°, above 15°. The table has no
  // value for polar climates (E). systemLoss is read as holding PVWatts' 2% for soiling
  // (NREL TP-5K00-78720, Table 1: 2% of its 14.1%), which the table's value replaces.
  const SOILING_BY_CLIMATE = {
    A: [1.0, 0.5, 0.5], B: [4.0, 4.0, 4.0],
    Cf: [2.0, 1.0, 0.5], Cs: [2.5, 1.5, 1.0], Cw: [2.5, 1.5, 1.0],
    Df: [2.0, 1.0, 0.5], Ds: [3.0, 2.0, 1.5], Dw: [3.0, 2.0, 1.5],
  };
  const SOILING_IN_SYSTEM_LOSS = 0.02;
  // A tracker's tilt changes over the day and the table has no row for it: the middle column.
  const TRACKER_SOILING_TILT = 10;
  // The loss as a fraction, or null where the table has none.
  function soilingLoss(koppen, tilt) {
    const row = SOILING_BY_CLIMATE[koppen[0]] ?? SOILING_BY_CLIMATE[koppen.slice(0, 2)];
    if (!row) return null;
    return row[tilt < 5 ? 0 : tilt <= 15 ? 1 : 2] / 100;
  }
  // The factor on the yield: the climate's soiling in place of systemLoss's 2%; 1 without a value.
  function soilingFactor(koppen, tilt) {
    const L = soilingLoss(koppen, tilt);
    return L == null ? 1 : (1 - L) / (1 - SOILING_IN_SYSTEM_LOSS);
  }

  // ─── Hourly data (issue #57) ───
  const MODULE_TEMPS = ['fixed-rise', 'faiman'];
  const POWER_MODELS = ['linear', 'huld'];
  // Huld et al. (2011) c-Si coefficients k1–k6 as on PVGIS 5's methods page (pvlib 'pvgis5').
  const HULD_CSI = [-0.017237, -0.040465, -0.004702, 0.000149, 0.000170, 0.000005];

  // Relative module efficiency at in-plane irradiance G (W/m²) and module temperature Tm (°C).
  function huldEfficiency(G, Tm) {
    if (!(G > 0)) return 0;
    const [k1, k2, k3, k4, k5, k6] = HULD_CSI;
    const l = Math.log(G / 1000), t = Tm - 25;
    return 1 + k1 * l + k2 * l * l + k3 * t + k4 * t * l + k5 * t * l * l + k6 * t * t;
  }

  // Sun position for latitude/longitude at a UTC time (ms): the NOAA general solar position
  // (Spencer's series for declination and the equation of time). Returns the sun vector's
  // east, north and up components and the day of the year.
  function sunPosition(lat, lon, utcMs) {
    const t = new Date(utcMs);
    const year = t.getUTCFullYear();
    const leap = (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
    const doy = Math.floor((utcMs - Date.UTC(year, 0, 1)) / 86400000) + 1;
    const hour = t.getUTCHours() + t.getUTCMinutes() / 60 + t.getUTCSeconds() / 3600;
    const g = 2 * Math.PI / (leap ? 366 : 365) * (doy - 1 + (hour - 12) / 24);
    const eotMin = 229.18 * (0.000075 + 0.001868 * Math.cos(g) - 0.032077 * Math.sin(g) -
      0.014615 * Math.cos(2 * g) - 0.040849 * Math.sin(2 * g));
    const d = 0.006918 - 0.399912 * Math.cos(g) + 0.070257 * Math.sin(g) - 0.006758 * Math.cos(2 * g) +
      0.000907 * Math.sin(2 * g) - 0.002697 * Math.cos(3 * g) + 0.00148 * Math.sin(3 * g);
    const omega = ((hour * 60 + eotMin + 4 * lon) / 4 - 180) * DEG; // hour angle
    const phi = lat * DEG;
    return {
      up: Math.sin(phi) * Math.sin(d) + Math.cos(phi) * Math.cos(d) * Math.cos(omega),
      east: -Math.cos(d) * Math.sin(omega),
      north: Math.cos(phi) * Math.sin(d) - Math.sin(phi) * Math.cos(d) * Math.cos(omega),
      dayOfYear: doy,
      declination: d, omega,
    };
  }

  // NASA POWER's hourly data for one calendar year, in UTC, as parsePowerHourly reads it.
  function powerHourlyUrl(lat, lon, year) {
    return 'https://power.larc.nasa.gov/api/temporal/hourly/point' +
      '?parameters=ALLSKY_SFC_SW_DWN,ALLSKY_SFC_SW_DIFF,ALLSKY_SFC_SW_DNI,T2M&community=RE' +
      `&latitude=${lat.toFixed(4)}&longitude=${lon.toFixed(4)}&start=${year}0101&end=${year}1231&format=JSON&time-standard=UTC`;
  }

  // Hours of one calendar year that the hourly model cannot use (issue #128): without
  // irradiance or temperature, or not in the series at all. NASA POWER publishes hourly
  // irradiance about three months late and fills the rest of the year with -999, which
  // parsePowerHourly reads as null and hourlyYield skips as if the array produced nothing.
  function missingHours(hours, year) {
    const start = Date.UTC(year, 0, 1), n = (Date.UTC(year + 1, 0, 1) - start) / 3600000;
    if (!hours || hours.startMs !== start) return n;
    let missing = Math.max(0, n - hours.ghi.length);
    for (let i = 0; i < Math.min(n, hours.ghi.length); i++) {
      if (hours.ghi[i] == null || hours.diffuse[i] == null || hours.dni[i] == null || hours.temp[i] == null) missing++;
    }
    return missing;
  }

  // The first of the years given whose hourly data are complete, as { hours, year }.
  // getJson(url) fetches and parses one NASA POWER answer.
  async function completeHourlyYear(getJson, lat, lon, years) {
    const gaps = [];
    for (const year of years) {
      const hours = parsePowerHourly(await getJson(powerHourlyUrl(lat, lon, year)));
      const missing = missingHours(hours, year);
      if (missing === 0) return { hours, year };
      gaps.push(`${year}: ${missing} hours missing`);
    }
    throw new Error(`no complete year of hourly data (${gaps.join(', ')})`);
  }

  // Grid connection limit (issue #91): the share of the energy clipped when an array of DC/AC
  // ratio r (kWp DC per kW AC) feeds a limit of 1/r kW per kWp. power: each hour's yield in
  // kWh/kWp, which is the hour's mean power in kW/kWp (hourlyYield with keepHours). A ratio
  // of 0 or less, or none, clips nothing. On hourly means it is a lower bound: max(0, p − L)
  // is convex, so the mean over an hour of the clipped power is at least the clip of its mean.
  function clippedShare(power, ratio) {
    if (!(ratio > 0)) return 0;
    const limit = 1 / ratio;
    let total = 0, clipped = 0;
    for (const p of power) {
      total += p;
      if (p > limit) clipped += p - limit;
    }
    return total > 0 ? clipped / total : 0;
  }

  // NASA POWER hourly JSON (time-standard=UTC) as arrays from the first hour:
  // { startMs, ghi[], diffuse[], dni[] (Wh/m² in the hour), temp[] (°C) }, null where missing.
  // A value belongs to the hour starting at its stamp: NASA's documentation does not say,
  // but its clear-sky GHI is centred 28 min after the stamp's solar time (issue #57).
  function parsePowerHourly(json) {
    const p = json?.properties?.parameter;
    const keys = Object.keys(p?.ALLSKY_SFC_SW_DWN ?? {}).sort();
    if (!keys.length) throw new Error('NASA POWER returned no hourly data for this location');
    const k0 = keys[0];
    const col = (name) => keys.map(k => { const v = p?.[name]?.[k]; return typeof v === 'number' && v > -900 ? v : null; });
    return {
      startMs: Date.UTC(+k0.slice(0, 4), +k0.slice(4, 6) - 1, +k0.slice(6, 8), +k0.slice(8, 10)),
      ghi: col('ALLSKY_SFC_SW_DWN'), diffuse: col('ALLSKY_SFC_SW_DIFF'), dni: col('ALLSKY_SFC_SW_DNI'), temp: col('T2M'),
    };
  }

  // Yield from hourly data: the same physics as monthlyYield (Hay–Davies or isotropic sky,
  // ASHRAE reflection, the same temperature rule and losses, horizon, fixed or tracking
  // mounting with backtracking), applied hour by hour with the sun at the middle of each
  // hour, so the beam at low sun and any morning/afternoon asymmetry come from the data
  // instead of a distribution over the mean day. The circumsolar beam factor
  // cos θ / cos Z is capped at cos Z ≥ 0.087 (5°), the usual guard of hourly Hay–Davies.
  // hours: parsePowerHourly()'s shape; values in the hour (Wh/m²), temp in °C.
  // Returns kWh per kWp by calendar month and for the whole series.
  // Options for the module (issue #61), study only:
  //  - moduleTemp 'faiman': module temperature T + G/(U0 + U1·wind) from the hour's in-plane
  //    irradiance (W/m²) and wind (hours.wind, m/s), with PVGIS's free-standing c-Si
  //    coefficients by default, instead of the fixed T + cellTempRise;
  //  - power 'huld': the Huld et al. (2011) relative efficiency with PVGIS 5's c-Si
  //    coefficients, which also covers the loss at low irradiance, instead of tempCoeff.
  function hourlyYield(hours, lat, lon, tilt, compassAz, options = {}) {
    const o = { ...DEFAULTS, moduleTemp: 'fixed-rise', faimanU0: 26.9, faimanU1: 6.2, power: 'linear', ...options };
    if (!SKY_MODELS.includes(o.skyModel)) throw new Error(`unknown sky model: ${o.skyModel}`);
    if (!MOUNTINGS.includes(o.mounting)) throw new Error(`unknown mounting: ${o.mounting}`);
    if (!MODULE_TEMPS.includes(o.moduleTemp)) throw new Error(`unknown module temperature model: ${o.moduleTemp}`);
    if (!POWER_MODELS.includes(o.power)) throw new Error(`unknown power model: ${o.power}`);
    const faiman = o.moduleTemp === 'faiman';
    if (faiman && !Array.isArray(hours.wind)) throw new Error('the Faiman module temperature needs hours.wind');
    const tracking = o.mounting === 'single-axis';
    if (o.soilingClass != null && !KOPPEN_CLASSES.includes(o.soilingClass)) throw new Error(`unknown Köppen–Geiger class: ${o.soilingClass}`);
    const soiling = o.soilingClass != null ? soilingFactor(o.soilingClass, tracking ? TRACKER_SOILING_TILT : tilt) : 1;
    // Bifacial modules (issue #95): the rear of each hour from the same infinite-sheds model as
    // the mean day (rearAtMoment), the hour's sun in place of the mean day's moments.
    const bifacial = o.bifaciality != null;
    if (bifacial) {
      if (!(o.bifaciality > 0 && o.bifaciality <= 1)) throw new Error('bifaciality must be in (0, 1]');
      if (tracking && o.trackerGcr == null) throw new Error('a bifacial tracker needs its rows: set trackerGcr');
      if (!tracking && validGcr(o.bifacialGcr) == null) throw new Error('bifacial fixed rows need their rows: set bifacialGcr');
      if (!(o.rearLoss >= 0 && o.rearLoss < 1)) throw new Error('rear loss must be in [0, 1)');
    }
    const rearViews = bifacial && !tracking ? rowViews(tilt, o.bifacialGcr, o.rowGrade) : null;
    const phiRad = lat * DEG, gammaFixed = (compassAz - 180) * DEG;
    // keepHours (issue #91): also return each hour's yield (kWh/kWp, i.e. mean kW/kWp), 0 where no data.
    const perHour = o.keepHours ? new Float64Array(hours.ghi.length) : null;
    // With bifacial modules also each hour's rear irradiance, W/m² before bifaciality (issue #95).
    const rearPerHour = o.keepHours && o.bifaciality != null ? new Float64Array(hours.ghi.length) : null;
    const maxR = maxRotation(o.trackerLimit), gcr = validGcr(o.trackerGcr);
    const k = (deg) => (o.iamB0 > 0 ? incidenceModifier(Math.cos(deg * DEG), o.iamB0) : 1);
    const fixedN = {
      east: Math.sin(tilt * DEG) * Math.sin(compassAz * DEG),
      north: Math.sin(tilt * DEG) * Math.cos(compassAz * DEG),
      up: Math.cos(tilt * DEG),
    };
    const fixedK = { sky: k(skyIncidenceDeg(tilt)), ground: k(groundIncidenceDeg(tilt)) };
    const monthly = new Array(12).fill(0);
    let poaTotal = 0, used = 0, rearTotal = 0;
    for (let i = 0; i < hours.ghi.length; i++) {
      const G = hours.ghi[i], Dh = hours.diffuse[i], B = hours.dni[i], T = hours.temp[i];
      const W = faiman ? hours.wind[i] : 0;
      if (G == null || Dh == null || B == null || T == null || W == null || G <= 0) continue;
      used++;
      const startMs = hours.startMs + i * 3600000;
      const s = sunPosition(lat, lon, startMs + 1800000);
      let n = fixedN, kk = fixedK, beta = tilt, R = 0;
      if (tracking) {
        R = trackerRotation(s.east, Math.max(s.up, 1e-9), maxR, gcr).R;
        n = { east: Math.sin(R), north: 0, up: Math.cos(R) };
        beta = Math.abs(R) / DEG;
        kk = { sky: k(skyIncidenceDeg(beta)), ground: k(groundIncidenceDeg(beta)) };
      }
      const cosT = s.east * n.east + s.north * n.north + s.up * n.up;
      const sunUp = s.up > 0;
      let shaded = false;
      if (sunUp && o.horizon) {
        const az = Math.atan2(s.east, s.north) / DEG; // compass bearing
        shaded = Math.asin(Math.min(1, s.up)) / DEG < horizonAt(o.horizon, (az + 360) % 360);
      }
      const reflect = cosT > 0 ? (o.iamB0 > 0 ? incidenceModifier(cosT, o.iamB0) : 1) : 0;
      const E0n = SOLAR_CONSTANT * 1000 * (1 + 0.033 * Math.cos(2 * Math.PI * s.dayOfYear / 365));
      const A = o.skyModel === 'hay-davies' && sunUp ? Math.min(1, B / E0n) : 0;
      const beamOn = sunUp && !shaded ? B * Math.max(0, cosT) * reflect : 0;
      const circumsolar = sunUp && !shaded ? Dh * A * Math.max(0, cosT) / Math.max(s.up, 0.087) * reflect : 0;
      const front = beamOn + circumsolar +
        Dh * (1 - A) * (1 + n.up) / 2 * kk.sky +
        G * o.groundAlbedo * (1 - n.up) / 2 * kk.ground;
      // The rear: beam-like light (beam + circumsolar, none behind the skyline) and isotropic
      // diffuse on the horizontal, as lightMoments gives them, with the circumsolar spread as
      // on the front (sun height floored at 5°).
      let rear = 0;
      if (bifacial) {
        const cosZ = Math.max(s.up, 1e-9);
        const Bh = sunUp && !shaded ? (B + Dh * A / Math.max(s.up, 0.087)) * cosZ : 0;
        const m = { omega: s.omega, cosZ };
        const r = tracking
          ? rearAtMoment(phiRad, s.declination, m, Math.abs(R), R >= 0 ? -Math.PI / 2 : Math.PI / 2, gcr, Bh, Dh * (1 - A), o.groundAlbedo)
          : rearAtMoment(phiRad, s.declination, m, tilt * DEG, gammaFixed, o.bifacialGcr, Bh, Dh * (1 - A), o.groundAlbedo, o.rowGrade, rearViews);
        rear = r.sky + r.ground + r.beam;
      }
      const poa = front + (bifacial ? o.bifaciality * (1 - o.rearLoss) * rear : 0);
      const Tm = faiman ? T + poa / (o.faimanU0 + o.faimanU1 * W) : T + o.cellTempRise;
      const efficiency = o.power === 'huld' ? huldEfficiency(poa, Tm) : 1 + o.tempCoeff * (Tm - 25);
      const e = poa / 1000 * (1 - o.systemLoss) * soiling * efficiency;
      monthly[new Date(startMs).getUTCMonth()] += e;
      if (perHour) perHour[i] = e;
      if (rearPerHour) rearPerHour[i] = rear;
      poaTotal += poa / 1000;
      rearTotal += rear / 1000;
    }
    // poaAnnual includes the rear after bifaciality, as monthlyYield's; rearAnnual (issue #95): the rear's
    // before bifaciality, 0 if monofacial.
    return { monthly, annual: monthly.reduce((a, b) => a + b, 0), poaAnnual: poaTotal, rearAnnual: rearTotal, hoursUsed: used, hourly: perHour, hourlyRear: rearPerHour };
  }

  // Annual yield for every whole-degree tilt from 0 to maxTilt at a fixed azimuth.
  // Index i is the yield at i degrees.
  function tiltCurve(climatology, lat, compassAz, maxTilt = 75, options = {}) {
    const curve = [];
    for (let tilt = 0; tilt <= maxTilt; tilt++) {
      curve.push(monthlyYield(climatology, lat, tilt, compassAz, options).annual);
    }
    return curve;
  }

  // The whole-degree tilt in [lo, hi] with the highest annual yield (issue #85), for rows
  // among neighbours where a full tiltCurve would cost too many runs. A hill climb from
  // `start` in steps of 4°, then 1°, then a look `window` degrees either side; each yield is
  // computed once. With bypass-diode blocks the curve has ripples of a few hundredths of a
  // percent (the block count steps with the shaded fraction), which can stop a climb a
  // degree or two short; the look past them recovers the scan's maximum (tested against
  // tiltCurve). `keep` (issue #99), when given, is the share of the yield kept at a tilt, e.g.
  // after the grid limit's clipping: the search then maximises yield × keep(tilt), and never
  // ends below its start. Returns { tilt, yield, runs }.
  function bestTilt(climatology, lat, compassAz, options = {}, { lo = 0, hi = 75, start, window = 3, keep = null } = {}) {
    if (!(Number.isInteger(lo) && Number.isInteger(hi) && lo <= hi)) throw new Error('the tilt bounds must be whole degrees, lo ≤ hi');
    const memo = new Map();
    const y = (t) => {
      if (!memo.has(t)) memo.set(t, monthlyYield(climatology, lat, t, compassAz, options).annual * (keep ? keep(t) : 1));
      return memo.get(t);
    };
    let t = Math.min(hi, Math.max(lo, Math.round(start ?? (lo + hi) / 2)));
    for (const step of [4, 1]) {
      for (;;) {
        const up = t + step <= hi ? y(t + step) : -Infinity, down = t - step >= lo ? y(t - step) : -Infinity;
        if (up > y(t) && up >= down) t += step;
        else if (down > y(t)) t -= step;
        else break;
      }
    }
    for (let moved = true; moved;) {
      moved = false;
      for (let u = Math.max(lo, t - window); u <= Math.min(hi, t + window); u++) {
        if (y(u) > y(t)) { t = u; moved = true; }
      }
    }
    return { tilt: t, yield: y(t), runs: memo.size };
  }

  // Parse the NASA POWER climatology JSON into the monthly arrays above. precip (PRECTOTCORR,
  // mm a day, issue #89) is optional: null when the response has none or a month is missing.
  const validMonths = (arr) => arr.every(v => typeof v === 'number' && v > -900);
  function parsePowerClimatology(json) {
    const p = json?.properties?.parameter;
    const series = (name) => MONTH_KEYS.map(k => p?.[name]?.[k]);
    const clim = { ghi: series('ALLSKY_SFC_SW_DWN'), diffuse: series('ALLSKY_SFC_SW_DIFF'), temp: series('T2M') };
    const valid = Object.values(clim).every(validMonths);
    if (!valid) throw new Error('NASA POWER returned incomplete climatology for this location');
    const precip = series('PRECTOTCORR');
    return { ...clim, precip: validMonths(precip) ? precip : null };
  }

  function powerClimatologyUrl(lat, lon) {
    return 'https://power.larc.nasa.gov/api/temporal/climatology/point' +
      '?parameters=ALLSKY_SFC_SW_DWN,ALLSKY_SFC_SW_DIFF,T2M,PRECTOTCORR&community=RE' +
      `&latitude=${lat.toFixed(4)}&longitude=${lon.toFixed(4)}&format=JSON`;
  }

  // ─── Year-to-year variability ───
  // The same parameters month by month for each year. 2001 is where NASA POWER's
  // CERES-based irradiance starts (the source of the climatology above); earlier
  // years come from another satellite product and would mix two records.
  const FIRST_SERIES_YEAR = 2001;
  const MIN_SERIES_YEARS = 10;
  function powerMonthlyUrl(lat, lon, lastYear, firstYear = FIRST_SERIES_YEAR) {
    return 'https://power.larc.nasa.gov/api/temporal/monthly/point' +
      '?parameters=ALLSKY_SFC_SW_DWN,ALLSKY_SFC_SW_DIFF,T2M,PRECTOTCORR&community=RE' +
      `&latitude=${lat.toFixed(4)}&longitude=${lon.toFixed(4)}&start=${firstYear}&end=${lastYear}&format=JSON`;
  }

  // One climatology-shaped entry per complete year: [{ year, ghi[12], diffuse[12], temp[12] }].
  // Years with a month missing (fill value −999, or not published yet) are left out. Each
  // entry also has precip[12] (mm a day), or null when the response has none for that year.
  function parsePowerMonthly(json) {
    const p = json?.properties?.parameter;
    const names = { ghi: 'ALLSKY_SFC_SW_DWN', diffuse: 'ALLSKY_SFC_SW_DIFF', temp: 'T2M' };
    const years = [...new Set(Object.keys(p?.ALLSKY_SFC_SW_DWN ?? {}).map(k => k.slice(0, 4)))].sort();
    const series = [];
    years.forEach(y => {
      const entry = { year: Number(y) };
      Object.entries(names).forEach(([field, name]) => {
        entry[field] = MONTH_KEYS.map((_, m) => p?.[name]?.[y + String(m + 1).padStart(2, '0')]);
      });
      const complete = ['ghi', 'diffuse', 'temp'].every(f => validMonths(entry[f]));
      const precip = MONTH_KEYS.map((_, m) => p?.PRECTOTCORR?.[y + String(m + 1).padStart(2, '0')]);
      entry.precip = validMonths(precip) ? precip : null;
      if (complete) series.push(entry);
    });
    if (series.length < MIN_SERIES_YEARS) {
      throw new Error(`NASA POWER returned ${series.length} complete years for this location; at least ${MIN_SERIES_YEARS} are needed`);
    }
    return series;
  }

  // The monthly climatology of a series: the mean of each month over its complete years,
  // in the shape monthlyYield takes, with the years it covers. NASA's own climatology
  // carries a period label that need not match its values (issue #37); this one covers
  // exactly the years given, the same ones P50/P90 use. `years` can be below
  // last − first + 1 when a year in between was incomplete and left out.
  function climatologyFromSeries(series) {
    if (!Array.isArray(series) || series.length < MIN_SERIES_YEARS) {
      throw new Error(`need at least ${MIN_SERIES_YEARS} complete years`);
    }
    const monthMean = (field) => MONTH_KEYS.map((_, m) => series.reduce((s, y) => s + y[field][m], 0) / series.length);
    const years = series.map(y => y.year);
    return {
      ghi: monthMean('ghi'), diffuse: monthMean('diffuse'), temp: monthMean('temp'),
      precip: series.every(y => Array.isArray(y.precip)) ? monthMean('precip') : null,
      period: { first: Math.min(...years), last: Math.max(...years), years: series.length },
    };
  }

  // Annual yield of every year in the series, at one tilt and azimuth. With options.snow set to a
  // snow series (parsePowerSnow), each year takes its own snow; a year without it is left out.
  function yearlyYields(series, lat, tilt, compassAz, options = {}) {
    if (Array.isArray(options.snow)) {
      const byYear = new Map(options.snow.map(s => [s.year, s]));
      return series.filter(y => byYear.has(y.year)).map(y => ({
        year: y.year, annual: monthlyYield(y, lat, tilt, compassAz, { ...options, snow: byYear.get(y.year) }).annual,
      }));
    }
    return series.map(y => ({ year: y.year, annual: monthlyYield(y, lat, tilt, compassAz, options).annual }));
  }

  // ─── Snow (issue #77) ───
  // Daily snowfall (PRECSNO, mm of water a day), relative humidity (RH2M, %) and the share of
  // land under snow (FRSNO) from NASA POWER (MERRA-2) for the series years. Townsend's model
  // takes the snowfall depth in cm a month and the number of snow events, days with more than
  // 1 inch (2.54 cm) of snow. Depth is taken as SNOW_TO_WATER × the water equivalent, the
  // common 10:1 assumption, so with it a month's depth in cm equals its water in mm and a day
  // is an event above 2.54 mm of water.
  const SNOW_TO_WATER = 10;
  const SNOW_EVENT_CM = 2.54;
  // Aged snow on the ground, pvlib's SURFACE_ALBEDOS 'snow' (fresh snow is 0.75).
  const SNOW_ALBEDO = 0.65;
  function powerSnowUrl(lat, lon, lastYear, firstYear = FIRST_SERIES_YEAR) {
    return 'https://power.larc.nasa.gov/api/temporal/daily/point' +
      '?parameters=PRECSNO,RH2M,FRSNO&community=RE' +
      `&latitude=${lat.toFixed(4)}&longitude=${lon.toFixed(4)}&start=${firstYear}0101&end=${lastYear}1231&format=JSON`;
  }

  // One entry per complete year: [{ year, snow[12] (cm), events[12], rh[12] (%), cover[12] (0–1) }].
  // A year with a day missing (fill value −999, or not published yet) is left out.
  function parsePowerSnow(json, snowToWater = SNOW_TO_WATER) {
    const p = json?.properties?.parameter;
    const days = Object.keys(p?.PRECSNO ?? {}).sort();
    const byYear = new Map();
    days.forEach(k => {
      const y = Number(k.slice(0, 4)), m = Number(k.slice(4, 6)) - 1;
      if (!byYear.has(y)) byYear.set(y, { year: y, n: 0, bad: false, snow: Array(12).fill(0), events: Array(12).fill(0),
        rh: Array(12).fill(0), cover: Array(12).fill(0), count: Array(12).fill(0) });
      const e = byYear.get(y);
      const vals = [p.PRECSNO[k], p.RH2M?.[k], p.FRSNO?.[k]];
      if (!vals.every(v => typeof v === 'number' && v > -900)) { e.bad = true; return; }
      const cm = vals[0] * snowToWater / 10;
      e.snow[m] += cm;
      if (cm > SNOW_EVENT_CM) e.events[m]++;
      e.rh[m] += vals[1]; e.cover[m] += vals[2]; e.count[m]++; e.n++;
    });
    const series = [];
    byYear.forEach(e => {
      const leap = (e.year % 4 === 0 && e.year % 100 !== 0) || e.year % 400 === 0;
      if (e.bad || e.n !== (leap ? 366 : 365)) return;
      series.push({
        year: e.year, snow: e.snow, events: e.events,
        rh: e.rh.map((v, m) => v / e.count[m]), cover: e.cover.map((v, m) => v / e.count[m]),
      });
    });
    if (series.length < MIN_SERIES_YEARS) {
      throw new Error(`NASA POWER returned ${series.length} complete years of snow data; at least ${MIN_SERIES_YEARS} are needed`);
    }
    return series;
  }

  // The mean month over the years, in the same shape: the snow climatology monthlyYield takes.
  function snowClimatology(series) {
    const mean = (f) => MONTH_KEYS.map((_, m) => series.reduce((s, y) => s + y[f][m], 0) / series.length);
    return { snow: mean('snow'), events: mean('events'), rh: mean('rh'), cover: mean('cover') };
  }

  // Townsend & Powers (2011) monthly snow loss, as pvlib.snow.loss_townsend (pvlib 0.16): the
  // fraction of a month's energy lost to snow on the modules. snow in cm, rh in %, temp in °C,
  // poa in kWh/m² a month; slantHeight and lowerEdgeHeight in metres. Each month's effective
  // snow weighs in a third of the month before; January's month before is December of the
  // same array, as in pvlib. stringFactor 0.75 when more than one string runs up the slant
  // (Ryberg's addition). frontFraction scales the loss for bifacial modules, whose poa then
  // includes the rear.
  function townsendSnowLoss({ snow, events, rh, temp, poa }, tilt, {
    slantHeight, lowerEdgeHeight, stringFactor = 1, angleOfRepose = 40, frontFraction = null,
  }) {
    const IN = 39.37; // inches per metre, as pvlib
    const effective = (S, N) => (N > 0 ? 0.5 * S * (1 + 1 / Math.max(N, 1)) : 0);
    const slant = slantHeight * IN, edge = lowerEdgeHeight * IN, cosT = Math.cos(tilt * DEG);
    return MONTH_KEYS.map((_, m) => {
      const p = (m + 11) % 12;
      const se = effective(snow[m] / 2.54, events[m]) * 2 / 3 + effective(snow[p] / 2.54, events[p]) / 3;
      const dist = Math.max(edge * edge - se * se, 0.1);
      const gamma = slant * se * cosT / dist * 2 * Math.tan(angleOfRepose * DEG);
      const loss = 5.7e4 * se * cosT * cosT * (1 - 0.51 * Math.exp(-gamma)) * (rh[m] / 100) /
        (temp[m] + 273.15) ** 2 / poa[m] ** 0.67 * stringFactor * (frontFraction ? frontFraction[m] : 1);
      return Math.min(Math.max(loss, 0), 1);
    });
  }

  // Spread of annual yields across years. P50 and P90 follow the usual convention in
  // PV energy assessments, a normal distribution: P50 = mean, P90 = mean − 1.2816 σ
  // (σ = sample standard deviation). The empirical 10th percentile is given too, as a
  // check on that assumption. This is weather variability only: it leaves out the
  // uncertainty of the model and of the satellite data, which a bank's P90 adds.
  const Z_P90 = 1.2816;
  function exceedance(values) {
    const n = values.length;
    if (n < 2) throw new Error('need at least two years');
    const mean = values.reduce((s, v) => s + v, 0) / n;
    const sd = Math.sqrt(values.reduce((s, v) => s + (v - mean) ** 2, 0) / (n - 1));
    const sorted = [...values].sort((a, b) => a - b);
    const h = (n - 1) * 0.1; // linear interpolation between order statistics
    const lo = Math.floor(h);
    const p90Empirical = sorted[lo] + (h - lo) * (sorted[Math.min(lo + 1, n - 1)] - sorted[lo]);
    return { n, mean, sd, cov: sd / mean, p50: mean, p90: mean - Z_P90 * sd, p90Empirical, min: sorted[0], max: sorted[n - 1] };
  }

  // Uncertainty of the yield estimate itself, model and satellite irradiance together, as a
  // fraction of the yield (issue #43). It is the RMS error of this model against PVGIS 5.3
  // at the seven independent equator-facing validation sites: 3.8% when measured (2.3%
  // without Oslo, where NASA's irradiance is 2.5% above PVGIS's). A test recomputes it.
  // PVGIS is a reference, not the truth, so its own error is part of this number; seven
  // sites are a small sample; and using it elsewhere is an extrapolation from Europe,
  // North Africa, South Africa and Australia.
  const ESTIMATE_UNCERTAINTY = 0.038;
  // The same for the single-axis tracker (issue #49): its RMS error against PVGIS 5.3's
  // inclined-axis tracker at 0° slope at the same seven sites, 5.6% when measured (3.9%
  // without Oslo). Larger than for fixed arrays, because a tracker depends most on the
  // low-sun hours, where the model's beam is least certain. A test recomputes it.
  const TRACKER_ESTIMATE_UNCERTAINTY = 0.056;

  // Uncertainty of the losses that the fixed system loss stands for (issue #87). The 3.8%
  // above cannot hold it: it was measured against PVGIS with the same 14% loss on both sides.
  // - soiling: σ of the annual soiling loss, as a fraction of the yield. IEA PVPS
  //   T13-12:2018, Table 9 (Fraunhofer ISE practice, 2016): 2.0% outside Germany at any tilt.
  // - availability: NREL's PV Fleet data (Deline, DNV webinar 2024, preliminary): across 1128
  //   US systems the mean availability is 97.9% and the P90 system's is 0.95. The normal σ
  //   that puts the P90 there: (1 − 0.95 / 0.979) / 1.2816 ≈ 2.3%. The true spread is skewed,
  //   with a long tail of poor systems. A loss like PVWatts' 14.1% already holds about the
  //   mean (3% availability, NREL TP-5K00-78720, Table 1).
  // - degradationRate: σ of the yearly degradation rate, 0.5 %/yr, the input of IEA
  //   T13-12's worked example (Table 15). An error δ in the rate costs about δ (t − 1) in
  //   year t, so δ (N − 1) / 2 on average over N years: nothing in year 1, 2.25% over ten.
  // Soiling and availability belong to the site and its operation, so unlike the weather
  // they do not average out over the years.
  const LOSS_UNCERTAINTY = Object.freeze({ soiling: 0.02, availability: (1 - 0.95 / 0.979) / Z_P90, degradationRate: 0.005 });
  const NO_LOSS_UNCERTAINTY = Object.freeze({ soiling: 0, availability: 0, degradationRate: 0 });

  // P90 over an N-year horizon, with the uncertainty of the estimate and of the losses:
  // the weather's year-to-year σ shrinks as σ/√N when years are averaged, the others do
  // not (degradation grows), and all are taken as independent, so they add in quadrature
  // (as IEA T13-12 §4.2.4 says is usual). years = 1 is one bad year; years = 10 is the
  // long-term P90 of energy assessments, the average of ten. e is exceedance()'s result.
  // p90WithoutLosses is the P90 with the weather and the estimate only (issue #43).
  function exceedanceWithEstimate(e, years = 1, estimate = ESTIMATE_UNCERTAINTY, losses = LOSS_UNCERTAINTY) {
    if (!(years >= 1)) throw new Error('years must be at least 1');
    if (!(estimate >= 0)) throw new Error('estimate uncertainty must not be negative');
    for (const k of Object.keys(NO_LOSS_UNCERTAINTY)) {
      if (!(losses[k] >= 0)) throw new Error(`${k} uncertainty must not be negative`);
    }
    const sigmaWeather = e.sd / Math.sqrt(years);
    const sigmaEstimate = estimate * e.mean;
    const sigmaSoiling = losses.soiling * e.mean;
    const sigmaAvailability = losses.availability * e.mean;
    const sigmaDegradation = losses.degradationRate * (years - 1) / 2 * e.mean;
    const sigma = Math.hypot(sigmaWeather, sigmaEstimate, sigmaSoiling, sigmaAvailability, sigmaDegradation);
    return {
      years, sigma, sigmaWeather, sigmaEstimate, sigmaSoiling, sigmaAvailability, sigmaDegradation,
      p50: e.mean, p90: e.mean - Z_P90 * sigma,
      p90WithoutLosses: e.mean - Z_P90 * Math.hypot(sigmaWeather, sigmaEstimate),
    };
  }

  // User-entered system losses in percent (input field or localStorage) as a
  // fraction for monthlyYield. Anything unusable falls back to the default;
  // values are clamped to 0–40%, beyond which the setting is surely a typo.
  const SYSTEM_LOSS_MAX_PCT = 40;
  function systemLossFraction(input) {
    const pct = typeof input === 'number' ? input : parseFloat(String(input ?? '').replace(',', '.'));
    if (!Number.isFinite(pct)) return DEFAULTS.systemLoss;
    return Math.min(Math.max(pct, 0), SYSTEM_LOSS_MAX_PCT) / 100;
  }

  // A cached climatology is reused for CLIMATOLOGY_MAX_AGE_DAYS after it was
  // fetched (the 20-year means barely move, but NASA revises its datasets).
  // Entries without a valid fetchedAt — cached before timestamps existed, or
  // from a clock that was ahead — count as stale and are refetched.
  const CLIMATOLOGY_MAX_AGE_DAYS = 180;
  function climatologyIsFresh(entry, nowMs = Date.now()) {
    if (!entry || typeof entry !== 'object' || typeof entry.fetchedAt !== 'string') return false;
    const ageMs = nowMs - Date.parse(entry.fetchedAt);
    return ageMs >= 0 && ageMs < CLIMATOLOGY_MAX_AGE_DAYS * 86400000;
  }

  const api = {
    beamTiltFactor, monthlyYield, tiltCurve, bestTilt, parsePowerClimatology, powerClimatologyUrl,
    powerMonthlyUrl, parsePowerMonthly, climatologyFromSeries, yearlyYields, exceedance,
    koppenClass, climatologyKoppen, soilingLoss, soilingFactor, KOPPEN_CLASSES, SOILING_BY_CLIMATE, SOILING_IN_SYSTEM_LOSS, TRACKER_SOILING_TILT,
    exceedanceWithEstimate, ESTIMATE_UNCERTAINTY, TRACKER_ESTIMATE_UNCERTAINTY, LOSS_UNCERTAINTY, NO_LOSS_UNCERTAINTY, FIRST_SERIES_YEAR, horizonAt, sunPath,
    systemLossFraction, SYSTEM_LOSS_MAX_PCT, climatologyIsFresh, CLIMATOLOGY_MAX_AGE_DAYS, DEFAULTS,
    extraterrestrialDaily, SKY_MODELS, BEAM_PROFILES, MOUNTINGS, trackerDayFactors, trackerAngles, dayMoments,
    sunPosition, parsePowerHourly, missingHours, completeHourlyYear, hourlyYield, huldEfficiency, powerHourlyUrl, clippedShare, trackerRotation,
    rearViewFactors, groundSkyView, rowViews, groundSunlitShare, rearDayIrradiation, trackerRearDayIrradiation, MEAN_DAY,
    frontDayIrradiation, rowShadedFraction,
    powerSnowUrl, parsePowerSnow, snowClimatology, townsendSnowLoss, SNOW_TO_WATER, SNOW_EVENT_CM, SNOW_ALBEDO,
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.SolarModel = api;
})(typeof window !== 'undefined' ? window : globalThis);
