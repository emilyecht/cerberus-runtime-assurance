# Research traceability · AC-01

Emily Echterhoff’s [implementation inventory](../../evidence/implementation_status.json) distinguishes implemented work from specifications. The model, comparisons and arithmetic tests below are Eurydice additions.

## What fails?

The [AC-01 case](../../docs/CERBERUS_Adversarial_Casebook_v1.md) describes a shared navigation fault escaping without an independent check. Our [Boolean model](../models/ac01.json) stops **before** that check. Pilot can propose inappropriate guidance and Watchdog can approve it. Neither event means the spacecraft executed the maneuver. For this simplified model each listed event is sufficient in a vulnerable state. The two software defects are hypothetical and have no sampled occurrence rates.

| Layer | Shared estimator | Hypothetical separate inputs |
|---|---|---|
| Pilot minimal cuts | {estimate}, {planning} | {estimate}, {planning} |
| Watchdog minimal cuts | {estimate}, {checking} | {alternate}, {checking} |
| Matching cuts / distinct cuts | 1 / 3 | 0 / 4 |

The [engine report](../models/ac01.report.json) compares entire minimal cut sets. A shared root appearing in two different compound cuts would not count as an exact match. An empty union is not estimable. Separate inputs score zero here because we explicitly omitted any shared calibration, power or software causes. No inference about real independence follows. Neither result changes when a fault starts or clears.

## Equation mapping

| Research source | Eurydice implementation | Verification and limits |
|---|---|---|
| [Section 2](../../paper/arxiv/sections/02_architecture_fcoi.tex), structural overlap | [Python adapter](../analysis/structural.py) invokes Emily’s MIT-licensed cerberus_fcoi directly | Reproduce report and compare both families, intersection, union and score with hand calculations |
| Section 2, probabilistic overlap | [probabilisticOverlap](../analysis/framework.js) divides shared-root joint probability by failure-union probability for the same horizon and evidence | 0.02 / 0.08 = 0.25. A zero denominator or inconsistent inputs yield null. No probability estimation or confidence intervals |
| Section 2, conservative aggregation | classBudget takes the largest supplied upper bound across Pilot–Watchdog, Pilot–Anchor, Watchdog–Anchor and the triple | Missing bounds, stale or inconsistent evidence yield null. Freshness and consistency must be supplied by the caller |
| [Section 3](../../paper/arxiv/sections/03_vigil_authority_recovery.tex), independence budget | Signed margin = threshold − worst bound. Divide by threshold − baseline, clamp to [0,1], take the minimum over required classes | [Numerical tests](../tests/framework.test.js) exercise saturation, invalid baselines and unknown classes. All numbers are synthetic |
| Section 3, authority | [Live controller](../src/assurance.js) consumes the navigation proxy, applies vetoes and checks per-layer timing before recovery | [Gate tests](../tests/budget.test.js) cover thresholds, stale evidence and worsening health. Timing cannot establish marginal failure bounds |
| [Anchor specification](../../docs/CERBERUS_Anchor_Reference_Specification_v1.md) | [Six-mode A0 supervisor](../src/anchor.js) with simulated power, thermal, isolation and contact | [Model assumptions](anchor.md) and [transition tests](../tests/anchor.test.js). No hardware survival or cryptographic guarantees |

## Live authority

The [runtime model](../src/budget.js) shares the manuscript’s normalization arithmetic with the offline class calculation. It uses two correlated views of **one** measurement pair. They are neither independent channels nor separate probabilistic failure classes. No structural score, statistical replay, fault toggle or ground directive supplies the budget.

For a mean absolute gap M over up to four samples and current absolute gap G in metres, compute the following margins, each clipped to [0,1].

- Sustained margin = (6 − M) / 6.
- Peak margin = (8 − G) / (8 − 7).
- Navigation proxy = minimum of the two. The 7 m baseline makes the peak term a final precaution near the 8 m trip. Missing or stale observations yield null, while exhausted margins yield zero. Both force A0. Missing geometry additionally requires the COMMS diagnostic path.

The thresholds below are illustrative choices for continuity with AC-01. The decision uses full precision. Display percentages are rounded.

| Proxy | Maximum authority before vetoes | Promotion from this level requires |
|---|---|---|
| 0 | A0 | Above 1/3 |
| Above 0 through 1/2 | A1 | Above 2/3 |
| Above 1/2 through 3/4 | A2 | Above 5/6 |
| Above 3/4 | A3 | Already at maximum |

The instantaneous geometry veto above 0.6 m independently blocks Pilot and limits authority to A2. Anchor holds, a nonfinite proposal or a failed Watchdog check can force A0. Demotions apply before execution. Promotion requires a full observation window, no veto, and six consecutive qualifying samples per level. A diagnostic window cannot skip promotion dwell.

The latency experiment starts each layer at 10 ms. Selecting one increases its simulated processing time 5 ms per tick up to 100 ms. The guard receives only timestamped readings. An increase in any layer resets dwell even below the limit. Missing, stale, invalid or ≥80 ms readings force A0. After invalid data the first new observation establishes a comparison baseline. These are synthetic diagnostics, not measured computer performance or certified upper bounds on marginal failure probability.

## Boundary for future integration

The [browser monitor](../src/residual.js) implements the same commissioning, trailing correlation, Fisher proxy and ten-sample confirmation as the offline study. The [scenario adapter](../web/shadow.js) transforms paired synthetic channels before passing only measured inputs to the monitor. [Parity tests](../tests/shadow.test.js) check seven points per scenario against Python, first alarms, missing samples and unchanged AC-01 telemetry. The scenarios use one representative seed, separate from the spacecraft sensors. No evidence flows back to the authority manager.

The [offline Vigil evaluation](vigil.md) now covers conditioning, a Fisher upper proxy, persistence, false alarms and detection delays. The weak and hidden-stimulus cases demonstrate why the alarm cannot identify a shared failure cause by itself.

The offline calculations cannot supply live authority. The current simulator has neither calibrated shared-root probabilities nor defensible upper bounds for all four combinations. A raw geometric residual in metres cannot fill those fields.
