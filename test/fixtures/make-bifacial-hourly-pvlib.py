# Reference rear irradiance for solar-model.js hourlyYield with bifacial modules (issue #95), with pvlib.
# Regenerate (pvlib, from the repo root):
#   node tools/bifacial-hourly-moments.mjs > bifacial-hourly-moments.json
#   python test/fixtures/make-bifacial-hourly-pvlib.py bifacial-hourly-moments.json > test/fixtures/bifacial-hourly-pvlib.json
# As make-bifacial-pvlib.py and make-bifacial-tracker-pvlib.py, on every daylight hour of 2020
# instead of the mean day's moments. The rear is the front turned round (tilt 180 - tilt,
# azimuth + 180), with the isotropic sky on beam = horizontal beam + circumsolar, diffuse = the
# rest. Kept per case: the annual rear (kWh/m²), its monthly sums, and the five hours of the
# brightest rear as [hour index, W/m²], hour by hour.
import json, sys
import numpy as np
import pvlib
from pvlib.bifacial import infinite_sheds

data = json.load(open(sys.argv[1], encoding='utf-8'))
out = []
for c in data['cases']:
    idx, zen, az, beam, iso, tilt, azim = (np.array(v, dtype=float) for v in zip(*c['hours']))
    cosz = np.cos(np.radians(zen))
    r = infinite_sheds.get_irradiance_poa(
        surface_tilt=180 - tilt, surface_azimuth=(azim + 180) % 360,
        solar_zenith=zen, solar_azimuth=az, gcr=c['gcr'], height=1.5, pitch=1 / c['gcr'],
        ghi=beam + iso, dhi=iso, dni=np.where(cosz > 1e-6, beam / np.maximum(cosz, 1e-9), 0), albedo=c['albedo'])
    rear = np.nan_to_num(np.asarray(r['poa_global'], dtype=float))
    months = [0.0] * 12
    start = np.datetime64('2020-01-01T00:00')
    for i, v in zip(idx.astype(int), rear):
        months[int(str(start + np.timedelta64(i, 'h'))[5:7]) - 1] += v / 1000
    out.append({k: c[k] for k in ('name', 'mount', 'gcr', 'albedo') if k in c} | {
        'limit': c.get('limit'),
        'rearAnnual': round(float(rear.sum() / 1000), 6),
        'rearMonthly': [round(v, 6) for v in months],
        'peakHours': [[int(idx[j]), round(float(rear[j]), 4)] for j in np.argsort(-rear)[:5]],
    })
print(json.dumps({'source': f'pvlib {pvlib.__version__} bifacial.infinite_sheds.get_irradiance_poa, rear side, isotropic, '
                            'on the app\'s hourly sun and light split (NASA POWER hourly 2020 fixture)', 'cases': out}, indent=0))
