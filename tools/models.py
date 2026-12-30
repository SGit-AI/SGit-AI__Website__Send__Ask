#!/usr/bin/env python3
"""Are the models of site/panel.mjs still offered by the provider that the panel names, on a route that keeps nothing? By hand, before each release that touches the list: python3 tools/models.py
It reads two public lists of OpenRouter, with no key: https://openrouter.ai/api/v1/endpoints/zdr and /api/v1/models/<id>/endpoints. It calls no model."""
import json, re, sys, urllib.request
from pathlib import Path
get = lambda p: json.load(urllib.request.urlopen(f'https://openrouter.ai/api/v1/{p}', timeout=30))['data']
text = (Path(__file__).resolve().parent.parent / 'site/panel.mjs').read_text(encoding='utf-8'); mine = re.findall(r"\{ id: '([^']+)', at: '([^']+)', who: '([^']+)' \}", text); bad = [] if mine else ['no models found in panel.mjs']
zdr = {(e['model_id'], e['tag'].split('/')[0]) for e in get('endpoints/zdr')}
for id, at, who in mine:
    here = {e['tag']: e['pricing'] for e in get(f'models/{id}/endpoints')['endpoints'] if e['tag'].split('/')[0] == at}; ok = (id, at) in zdr
    print('ok ' if ok else 'BAD', id, at, who, {t: (float(p['prompt']) * 1e6, float(p['completion']) * 1e6) for t, p in here.items()}); bad += [] if ok else [id]
sys.exit(bool(bad))
