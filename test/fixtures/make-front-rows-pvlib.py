# Reference front-side irradiation of fixed rows among neighbours for solar-model.js
# frontDayIrradiation (issue #79), with pvlib. Regenerate (pvlib, from the repo root):
#   node tools/front-rows-moments.mjs > front-rows-moments.json
#   python test/fixtures/make-front-rows-pvlib.py front-rows-moments.json > test/fixtures/front-rows-pvlib.json
# On the app's mean-day moments (tools/front-rows-moments.mjs), three pvlib functions:
#  - infinite_sheds.get_irradiance_poa, the front: beam on the unshaded part, the sky the row
#    in front leaves, and the ground between the rows (isotropic, no glass reflection);
#  - shading.shaded_fraction1d, the shaded share of the slant (rows along the axis at the
#    facing azimuth − 90°, turned by the tilt, which faces the given azimuth);
#  - shading.direct_martinez, the beam left after the bypass-diode blocks the shadow takes
#    down, with shaded blocks = ceil(blocks × shaded fraction), as in pvlib's example.
# Each is summed over the day. Pitch in slant widths; the height does not enter (#73).
# The front's ground view is recorded twice: infinite_sheds' vf_row_ground_2d_integ, which
# counts a finite number of rows (max_rows), and the exact integral of pvlib's pointwise
# vf_row_ground_2d over the slant, which the app's closed form gives (#73 found the same).
import json, sys
import numpy as np
import pvlib
from pvlib.bifacial import infinite_sheds
from pvlib import shading, irradiance
from pvlib.bifacial import utils as bu

data = json.load(open(sys.argv[1], encoding='utf-8'))
out = []
for c in data['cases']:
    zen, az, beam, iso = (np.array(v, dtype=float) for v in zip(*c['moments']))
    cosz = np.cos(np.radians(zen))
    dni = np.where(cosz > 0, beam / cosz, 0)
    r = infinite_sheds.get_irradiance_poa(
        surface_tilt=c['tilt'], surface_azimuth=c['azimuth'], solar_zenith=zen, solar_azimuth=az,
        gcr=c['gcr'], height=1.5, pitch=1 / c['gcr'], ghi=beam + iso, dhi=iso, dni=dni, albedo=c['albedo'])
    f = shading.shaded_fraction1d(zen, az, axis_azimuth=(c['azimuth'] - 90) % 360, shaded_row_rotation=c['tilt'],
                                  collector_width=1, pitch=1 / c['gcr'])
    cos_aoi = np.cos(np.radians(irradiance.aoi(c['tilt'], c['azimuth'], zen, az)))
    direct = np.maximum(dni * cos_aoi, 0)   # the beam on the front with no row in front
    f = np.where(direct > 0, f, 0)          # shade only counts while the front is lit
    diffuse = np.asarray(r['poa_diffuse'])
    glob = direct + diffuse
    electrical = {}
    for b in c['blocks']:
        lit = glob > 0
        loss = np.zeros_like(glob)
        loss[lit] = shading.direct_martinez(glob[lit], direct[lit], f[lit], np.ceil(b * f[lit]), b)
        electrical[str(b)] = round(float(np.sum(glob * (1 - loss) - diffuse)), 6)
    out.append({k: c[k] for k in ('name', 'month', 'gcr', 'albedo')} | {
        'front': round(float(np.sum(r['poa_global'])), 6),
        'sky': round(float(np.sum(r['poa_sky_diffuse'])), 6),
        'ground': round(float(np.sum(r['poa_ground_diffuse'])), 6),
        'beam': round(float(np.sum(r['poa_direct'])), 6),
        'beamOpen': round(float(np.sum(direct)), 6),
        'shadedSum': round(float(np.sum(f)), 6),
        'groundViewInteg': float(bu.vf_row_ground_2d_integ(c['tilt'], c['gcr'], 0, 1)),
        'groundViewExact': float(np.trapezoid(bu.vf_row_ground_2d(c['tilt'], c['gcr'], np.linspace(0, 1, 200001)), np.linspace(0, 1, 200001))),
        'beamElectrical': electrical})
print(json.dumps({'source': f'pvlib {pvlib.__version__} bifacial.infinite_sheds.get_irradiance_poa (front), '
                            'shading.shaded_fraction1d and shading.direct_martinez, isotropic, on the app\'s '
                            'mean-day moments', 'cases': out}, indent=0))
