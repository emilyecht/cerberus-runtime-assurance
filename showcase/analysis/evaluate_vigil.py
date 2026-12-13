"""Reproduce the reference generator and compare matched and mismatched evidence."""
import json
import os
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
REF = ROOT.parent / 'experiment'
os.environ.setdefault('MPLCONFIGDIR', str(ROOT / '.runtime/mpl'))
os.environ['MPLBACKEND'] = 'Agg'
sys.path[:0] = [str(ROOT / 'analysis'), str(REF)]
import numpy as np
import matplotlib.pyplot as plt
from run_experiment import Config, simulate
from vigil import monitor, confirmation

cfg = Config()
c, onset = cfg.commissioning_end, cfg.coupling_onset


def observe(data, case='matched'):
    env = data['environment'].copy()
    x, y = data['channel_1'].copy(), data['channel_2'].copy()
    if case == 'weak':
        # Keep 25% of the common signal. No change to noise or commissioning.
        term = .75 * data['coupling_gain'] * data['latent_common']
        x -= term
        y -= term
    elif case == 'hidden':
        # Benign second stimulus absent from the measured environment.
        term = np.sin(np.arange(len(x))/19) * (np.arange(len(x)) >= onset)
        x += term
        y -= term
    return monitor(env, x, y, c, cfg.window, cfg.alpha_one_sided)


def evaluate():
    maxima = [np.nanmax(observe(simulate(seed, cfg, False))[2])
              for seed in range(1000, 1000+cfg.calibration_runs)]
    threshold = float(np.percentile(maxima, 95))
    report = {'threshold': round(threshold, 10), 'runs_per_case': cfg.evaluation_runs}
    for case, first, coupled in [('nominal',3000,False), ('matched',5000,True),
                                 ('weak',5000,True), ('hidden',3000,False)]:
        hits, early, raw_means, residual_means = [], 0, [], []
        for seed in range(first, first+cfg.evaluation_runs):
            raw, residual, upper = observe(simulate(seed, cfg, coupled), case)
            raw_means.append(np.mean(abs(raw[c:])))
            residual_means.append(np.mean(abs(residual[c:])))
            # Monitoring starts after commissioning, without access to the onset.
            t = confirmation(upper, threshold, cfg.consecutive_alarm_samples)
            if t is None:
                continue
            if case != 'nominal' and t < onset:
                early += 1
            else:
                hits.append(t)
        row = {'mean_absolute_raw': round(float(np.mean(raw_means)), 5),
               'mean_absolute_residual': round(float(np.mean(residual_means)), 5),
               'early_alarms': early}
        if coupled:
            row.update(detections=len(hits), misses=cfg.evaluation_runs-len(hits),
                       median_confirmation=float(np.median(hits)) if hits else None,
                       median_delay=float(np.median(hits)-onset) if hits else None,
                       before_symptom=sum(t < cfg.behavioral_symptom for t in hits))
        else:
            row['false_alarm_runs'] = len(hits)+early
        report[case] = row
    ref = json.loads((REF/'results/summary.json').read_text())
    assert abs(threshold-ref['calibrated_alarm_threshold_upper_bound']) < 1e-9
    assert report['nominal']['false_alarm_runs'] == ref['nominal_false_alarm_runs']
    assert report['matched']['detections'] == ref['coupling_detection_runs']
    assert report['matched']['median_confirmation']-cfg.consecutive_alarm_samples+1 == ref['median_detection_sample']
    return report


def chart(threshold):
    fig, axes = plt.subplots(4, 1, figsize=(11, 9), sharex=True, constrained_layout=True)
    for ax, (case, title) in zip(axes, [
        ('nominal','Measured environment only'), ('matched','Shared failure pathway'),
        ('weak','Weak coupling · 25% gain'), ('hidden','Unmeasured benign stimulus')]):
        data = simulate(cfg.representative_seed, cfg, case in ('matched','weak'))
        raw, residual, upper = observe(data, case)
        for values, label, color in [(abs(raw),'Raw |r|','#a1abb5'),
                                      (abs(residual),'Residual |r|','#087e80'),
                                      (upper,'Fisher upper proxy','#3055a1')]:
            ax.plot(values, label=label, color=color, lw=1.2)
        ax.axhline(threshold, color='#ac4418', linestyle='--', label='Alarm threshold')
        if case != 'nominal':
            ax.axvline(onset, color='#444', linestyle=':')
        hit = confirmation(upper, threshold)
        if hit is not None:
            ax.scatter(hit, upper[hit], color='#ac4418', zorder=5)
        ax.set(title=title + ('  /  no alarm' if hit is None else f'  /  confirmed at {hit}'),
               xlim=(c,cfg.n), ylim=(0,1))
    axes[0].legend(ncol=4, fontsize=9, loc='upper right')
    axes[-1].set_xlabel('Sample after start of run   ·   dotted line marks intervention at 700')
    fig.savefig(ROOT/'docs/vigil.png', dpi=130)
    plt.close(fig)


if __name__ == '__main__':
    results = evaluate()
    path = ROOT/'models/vigil.report.json'
    if '--check' in sys.argv:
        if json.loads(path.read_text()) != results:
            sys.exit('Vigil report differs')
    else:
        path.write_text(json.dumps(results, indent=2)+'\n')
        chart(results['threshold'])
    print(json.dumps(results, indent=2))
