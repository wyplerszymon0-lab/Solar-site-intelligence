# Reference rear irradiation for solar-model.js trackerRearDayIrradiation (issue #73), with pvlib.
# Regenerate (pvlib, from the repo root):
#   node tools/bifacial-tracker-moments.mjs > bifacial-tracker-moments.json
#   python test/fixtures/make-bifacial-tracker-pvlib.py bifacial-tracker-moments.json > test/fixtures/bifacial-tracker-pvlib.json
# As make-bifacial-pvlib.py, with the row's tilt and azimuth changing moment by moment (the
# app's tracker rotations): pvlib's infinite_sheds takes them as arrays, as for its own
# tracker examples. The rear is the front turned round (tilt 180 - |R|, azimuth + 180).
# Height and pitch in slant widths; the height does not enter the averaged-ground model.
import json, sys
import numpy as np
import pvlib
from pvlib.bifacial import infinite_sheds

data = json.load(open(sys.argv[1], encoding='utf-8'))
out = []
for c in data['cases']:
    zen, az, beam, iso, tilt, azim = (np.array(v, dtype=float) for v in zip(*c['moments']))
    cosz = np.cos(np.radians(zen))
    r = infinite_sheds.get_irradiance_poa(
        surface_tilt=180 - tilt, surface_azimuth=(azim + 180) % 360,
        solar_zenith=zen, solar_azimuth=az, gcr=c['gcr'], height=1.5, pitch=1 / c['gcr'],
        ghi=beam + iso, dhi=iso, dni=np.where(cosz > 0, beam / cosz, 0), albedo=c['albedo'])
    out.append({k: c[k] for k in ('name', 'month', 'gcr', 'albedo', 'limit')} | {
        'rear': round(float(np.sum(r['poa_global'])), 6),
        'sky': round(float(np.sum(r['poa_sky_diffuse'])), 6),
        'ground': round(float(np.sum(r['poa_ground_diffuse'])), 6),
        'beam': round(float(np.sum(r['poa_direct'])), 6)})
print(json.dumps({'source': f'pvlib {pvlib.__version__} bifacial.infinite_sheds.get_irradiance_poa, rear side of '
                            'tracker rows, isotropic, on the app\'s mean-day moments and tracker rotations',
                  'cases': out}, indent=0))
