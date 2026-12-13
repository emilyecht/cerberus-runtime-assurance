# Vigil · What can residual correlation tell us?

An alarm means two measured signals still move together after accounting for the measured environment. It cannot identify why. An unmeasured benign influence can produce a stronger alarm than a weak fault.

![Four representative runs with the same seed, showing a missed weak fault and an alarm on a benign stimulus](vigil.png)

The orange threshold applies only to the blue curve. The dot marks the tenth consecutive exceedance. The plots use seed 20260711. The table summarizes the separate evaluation ensembles in the [saved results](../models/vigil.report.json).

| Scenario | Alarm runs | Interpretation |
|---|---:|---|
| Measured environment only | 0/200 | Mean absolute correlation fell from 0.352 to 0.073 after conditioning |
| Matched shared pathway | 200/200 | Median confirmation 370.5 samples after onset, all before sample 1300 |
| Quarter-strength pathway | 13/200 | 187 misses. Median delay 891 samples among detections. None before 1300 |
| Unmeasured benign stimulus | 200/200 | Real residual dependence, false alarms if interpreted as harmful faults |

## Reproduction and changes

[Emily Echterhoff’s generator](../../experiment/run_experiment.py) identifies itself as v3.3. We compare its saved summary and the [manuscript experiment](../../paper/arxiv/sections/04_experiment.tex) with an independent [monitor](../analysis/vigil.py). The [evaluation harness](../analysis/evaluate_vigil.py) imports the original generator. Only measured environmental input and two channel vectors reach the monitor. Simulation truth is used to construct cases and score outcomes.

1. Fit separate linear responses with intercepts to the first 500 samples of each 1800-sample run. Hold those coefficients fixed. Compute Pearson correlation over trailing windows of 120 samples. The first monitored window includes commissioning history, following the reference. Invalid commissioning, missing data and negligible window variance give unknown residual evidence.
2. Use the illustrative one-sided Fisher transform tanh(atanh(min(|r|, 0.999999)) + 1.644854 / √117). This is an uncertainty proxy for correlation. Serial dependence, fitted coefficients and overlapping windows limit its interpretation. It supplies no calibrated probabilistic FCOI or guaranteed coverage.
3. Set the threshold once at the 95th percentile of post-commissioning maxima from nominal seeds 1000–1099. The result 0.4583263915 matches the reference. Require ten consecutive values strictly above threshold. Missing evidence resets the streak.
4. Score nominal seeds 3000–3199 and coupled seeds 5000–5199. Monitor from sample 500 without knowing onset. Count an early first alarm separately and give it no detection credit. No early alarms occurred. The reference searches from onset for coupled runs and reports streak start (median 1061.5). Confirmation occurs nine samples later (median 1070.5). The representative crossing starts at 984 and confirms at 993.
5. Our two additional experiments reuse paired seeds without recalibration. Reduce the latent gain to 25% of the original in coupled runs. Separately add sin(t/19) to one nominal channel and subtract it from the other from sample 700 onward, without adding it to the measured environment. These are synthetic stress tests, not estimated spacecraft fault rates.

The 1300 marker is a predefined comparison point. No observed nominal alarms in 200 runs leaves uncertainty about future runs. These synthetic channels differ from AC-01’s shared and independent positions. The browser retains the geometric check and existing authority law. No new evidence is used to promote or demote Eurydice.
