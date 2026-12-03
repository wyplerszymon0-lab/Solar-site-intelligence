# Reference for fixed rows on sloping ground (issue #83), for solar-model.js rowViews and
# frontDayIrradiation with a grade. Regenerate (pvlib and numpy, from the repo root):
#   node tools/slope-rows-moments.mjs > slope-rows-moments.json
#   python test/fixtures/make-slope-rows-pvlib.py slope-rows-moments.json > test/fixtures/slope-rows-pvlib.json
#
# Three parts:
#  - "beam": pvlib's shading.shaded_fraction1d with cross_axis_slope = atan(grade) on the
#    app's mean-day moments, rows along the axis at the facing azimuth - 90 degrees turned
#    by the tilt. Summed over the day: the shaded share, the beam on the unshaded part, and
#    the beam after shading.direct_martinez's bypass-diode loss.
#  - "views": pvlib's infinite_sheds has no slope, so the view factors are checked against an
#    independent numeric integration. Rays leave points along a face over its half-space and
#    are cast against 121 rows and the ground line, and each ray is classed by what it hits
#    first: ground, a row, or nothing (sky if it rises, distant ground if it falls). The
#    angles where the class changes are found by bisection, and the view of each class is
#    the integral of d(sin) over its angles, averaged along the face. The same is done from
#    the ground between two rows for its sky view.
#  - "sunlit": the share of the ground between two rows that sees the sun, by casting rays
#    towards the sun from 200 000 points, against the app's closed form.
# All lengths are in slant widths, the pitch horizontal (1 / GCR), as in shaded_fraction1d.
import json, sys
import numpy as np
import pvlib
from pvlib import shading, irradiance

K = 60  # rows on each side

def scene(tilt, gcr, grade):
    b = np.radians(tilt)
    a = 1 / gcr
    k = np.arange(-K, K + 1)
    A = np.stack([k * a, -grade * k * a], 1)
    E = np.array([-np.cos(b), np.sin(b)])
    return A, E

def first_hit(P, D, A, E, grade, skip=None):
    """Class of the first thing hit by rays P + u D (D: n x 2): 0 ground, 1 row, 2 sky, 3 far."""
    if skip is not None:
        A = np.delete(A, list(skip), 0)
    det = (D[:, 0] * (-E[1]) + D[:, 1] * E[0])[:, None]
    rx, rz = (A[:, 0] - P[0])[None, :], (A[:, 1] - P[1])[None, :]
    with np.errstate(divide='ignore', invalid='ignore'):
        u = (rx * (-E[1]) + rz * E[0]) / det
        v = (D[:, 0:1] * rz - D[:, 1:2] * rx) / det
    u = np.where((u > 1e-12) & (v >= 0) & (v <= 1), u, np.inf)
    row = u.min(1)
    den = D[:, 1] + grade * D[:, 0]
    with np.errstate(divide='ignore', invalid='ignore'):
        ug = (-grade * P[0] - P[1]) / den
    ug = np.where(ug > 1e-12, ug, np.inf)
    cls = np.where(D[:, 1] >= 0, 2, 3)
    cls = np.where(row < np.inf, 1, cls)
    cls = np.where((ug < np.inf) & (ug < row), 0, cls)
    return cls

def views_at(P, n, A, E, grade, skip):
    """Views of the 4 classes from point P with unit normal n, over its half-space."""
    t = np.array([-n[1], n[0]])
    dirs = lambda x: np.outer(np.cos(x), n) + np.outer(np.sin(x), t)
    ang = np.linspace(-np.pi / 2, np.pi / 2, 721)[1:-1]
    # The horizontal splits sky from distant ground by definition: sample just either side of
    # it, so a narrow wedge below it is not lost between two samples.
    x = np.arctan2(-n[1], t[1])
    hz = np.array([x, x - np.pi, x + np.pi])
    hz = hz[np.abs(hz) < np.pi / 2]
    ang = np.sort(np.concatenate([ang, hz - 1e-9, hz + 1e-9]))
    cls = first_hit(P, dirs(ang), A, E, grade, skip)
    idx = np.nonzero(cls[1:] != cls[:-1])[0]
    lo, hi, c_lo = ang[idx].copy(), ang[idx + 1].copy(), cls[idx]
    for _ in range(45):  # all class changes bisected together
        mid = (lo + hi) / 2
        same = first_hit(P, dirs(mid), A, E, grade, skip) == c_lo
        lo, hi = np.where(same, mid, lo), np.where(same, hi, mid)
    edges = np.concatenate([[-np.pi / 2], (lo + hi) / 2, [np.pi / 2]])
    classes = np.concatenate([[cls[0]], cls[idx + 1]])
    out = np.zeros(4)
    np.add.at(out, classes, (np.sin(edges[1:]) - np.sin(edges[:-1])) / 2)
    return out

def face_views(tilt, gcr, grade, side, npts=600):
    A, E = scene(tilt, gcr, grade)
    b = np.radians(tilt)
    n = np.array([np.sin(b), np.cos(b)]) * (1 if side == 'front' else -1)
    total = np.zeros(4)
    for t in (np.arange(npts) + 0.5) / npts:
        total += views_at(A[K] + t * E, n, A, E, grade, skip={K})
    v = total / npts
    return {'ground': v[0], 'row': v[1], 'sky': v[2], 'far': v[3]}

def ground_sky(tilt, gcr, grade, npts=400):
    A, E = scene(tilt, gcr, grade)
    n = np.array([grade, 1]) / np.hypot(grade, 1)
    total = 0
    for t in (np.arange(npts) + 0.5) / npts:
        total += views_at(A[K] + t * (A[K + 1] - A[K]), n, A, E, grade, skip=None)[2]
    return total / npts

def sunlit_share(tilt, gcr, grade, profile_deg, npts=200000):
    A, E = scene(tilt, gcr, grade)
    p = np.radians(profile_deg)
    D = np.array([np.sin(p), np.cos(p)])  # towards the sun, x forward
    ts = (np.arange(npts) + 0.5) / npts
    P = A[K] + np.outer(ts, A[K + 1] - A[K])
    lit = np.ones(npts, bool)
    det = D[0] * (-E[1]) + D[1] * E[0]
    for a in A:
        rx, rz = a[0] - P[:, 0], a[1] - P[:, 1]
        u = (rx * (-E[1]) + rz * E[0]) / det
        v = (D[0] * rz - D[1] * rx) / det
        lit &= ~((u > 1e-12) & (v >= 0) & (v <= 1))
    if D[1] + grade * D[0] <= 0:  # the sun is below the ground plane
        lit[:] = False
    return float(lit.mean())

data = json.load(open(sys.argv[1], encoding='utf-8'))
beam = []
for c in data['cases']:
    zen, az, B, iso = (np.array(v, dtype=float) for v in zip(*c['moments']))
    cosz = np.cos(np.radians(zen))
    dni = np.where(cosz > 0, B / cosz, 0)
    f = shading.shaded_fraction1d(zen, az, axis_azimuth=(c['azimuth'] - 90) % 360, shaded_row_rotation=c['tilt'],
                                  collector_width=1, pitch=1 / c['gcr'],
                                  cross_axis_slope=np.degrees(np.arctan(c['grade'])))
    direct = np.maximum(dni * np.cos(np.radians(irradiance.aoi(c['tilt'], c['azimuth'], zen, az))), 0)
    f = np.where(direct > 0, f, 0)
    electrical = {}
    for b in c['blocks']:
        lit = direct > 0
        loss = np.zeros_like(direct)
        loss[lit] = shading.direct_martinez(direct[lit], direct[lit], f[lit], np.ceil(b * f[lit]), b)
        electrical[str(b)] = round(float(np.sum(direct * (1 - loss))), 6)
    beam.append({k: c[k] for k in ('name', 'month', 'gcr', 'grade')} | {
        'beamOpen': round(float(np.sum(direct)), 6),
        'beam': round(float(np.sum(direct * (1 - f))), 6),
        'shadedSum': round(float(np.sum(f)), 6),
        'beamElectrical': electrical})

views = []
for tilt in (20, 39, 55):
    for gcr in (0.3, 0.6):
        for grade in (-0.15, -0.05, 0, 0.05, 0.15):
            views.append({'tilt': tilt, 'gcr': gcr, 'grade': grade,
                          'front': {k: round(float(x), 7) for k, x in face_views(tilt, gcr, grade, 'front').items()},
                          'rear': {k: round(float(x), 7) for k, x in face_views(tilt, gcr, grade, 'rear').items()},
                          'groundSky': round(float(ground_sky(tilt, gcr, grade)), 7)})

sunlit = []
for tilt in (25, 45):
    for gcr in (0.35, 0.6):
        for grade in (-0.1, 0, 0.1):
            for profile in (-70, -40, 0, 30, 60, 75):  # sun's zenith angle across the rows, + in front
                sunlit.append({'tilt': tilt, 'gcr': gcr, 'grade': grade, 'profile': profile,
                               'sunlit': round(sunlit_share(tilt, gcr, grade, profile), 6)})

print(json.dumps({'source': f'pvlib {pvlib.__version__} shading.shaded_fraction1d (cross_axis_slope) and '
                            'shading.direct_martinez on the app\'s mean-day moments; view factors and the '
                            'ground\'s sunlit share by ray casting (numpy)',
                  'beam': beam, 'views': views, 'sunlit': sunlit}, indent=0))
