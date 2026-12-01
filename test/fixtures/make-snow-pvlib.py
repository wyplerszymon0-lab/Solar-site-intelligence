# Reference monthly snow loss for solar-model.js townsendSnowLoss (issue #77), with pvlib.
# Regenerate (pvlib, from the repo root):
#   node tools/snow-inputs.mjs > snow-inputs.json
#   python test/fixtures/make-snow-pvlib.py snow-inputs.json > test/fixtures/snow-pvlib.json
# pvlib.snow.loss_townsend on the app's own monthly inputs: snowfall and snow events from the
# recorded NASA POWER daily series, relative humidity, temperature, and the plane-of-array
# irradiation monthlyYield computes (front plus rear for bifacial rows, with the front's share).
import json, sys
import numpy as np
import pvlib

data = json.load(open(sys.argv[1], encoding='utf-8'))
out = []
for c in data['cases']:
    ff = c['frontFraction']
    loss = pvlib.snow.loss_townsend(
        snow_total=np.array(c['snow']), snow_events=np.array(c['events']), surface_tilt=c['tilt'],
        relative_humidity=np.array(c['rh']), temp_air=np.array(c['temp']),
        poa_global=np.array(c['poa']) * 1000, slant_height=c['slantHeight'],
        lower_edge_height=c['lowerEdgeHeight'], string_factor=c['stringFactor'],
        front_side_fraction=np.array(ff) if ff is not None else 1.0)
    out.append({k: c[k] for k in c if k not in ('loss',)} | {'loss': [round(float(v), 9) for v in loss]})
print(json.dumps({'source': f'pvlib {pvlib.__version__} snow.loss_townsend on the app\'s monthly inputs '
                            '(NASA POWER daily PRECSNO, RH2M at 10:1 snow to water)',
                  'cases': out}, indent=0))
