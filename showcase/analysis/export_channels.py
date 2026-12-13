"""Prepare one paired set of synthetic inputs and independent Python checkpoints."""
from pathlib import Path
import sys
import json

sys.path.insert(0, str(Path(__file__).resolve().parent))
from evaluate_vigil import ROOT, cfg, simulate, observe, confirmation

seed = cfg.representative_seed
base = simulate(seed, cfg, False)
fault = simulate(seed, cfg, True)
threshold = json.loads((ROOT/'models/vigil.report.json').read_text())['threshold']
samples = list(zip(base['environment'], base['channel_1'], base['channel_2'],
                   fault['channel_1'] - base['channel_1']))
payload = dict(seed=seed, threshold=threshold, samples=samples)
(ROOT/'web/channels.json').write_text(json.dumps(payload, separators=(',', ':')))

checks = {}
for case in ('nominal', 'matched', 'weak', 'hidden'):
    series = observe(fault if case in ('matched', 'weak') else base, case)
    checks[case] = dict(first=confirmation(series[2], threshold),
                        points={t: [float(v[t]) for v in series]
                                for t in (500, 699, 845, 846, 993, 1299, 1799)})
(ROOT/'tests/vigil-checkpoints.json').write_text(json.dumps(checks, indent=2)+'\n')
