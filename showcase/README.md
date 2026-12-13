# Eurydice · CERBERUS AC-01

An educational simulation inspired by Emily Echterhoff’s CERBERUS runtime assurance research. DSRV-01 Eurydice is fictional. The spacecraft dynamics, control laws, proxy and thresholds are original illustrative choices. No operational validation or flight software.

## Run in PowerShell

From the repository root, enter `cd showcase`. Use Node.js 22. No npm dependencies are required.

```powershell
node --test
node cli.js
node server.js
```

Open http://127.0.0.1:8080/ and use Ctrl+C in the server terminal to stop. The CLI emits 80 JSON lines pairing healthy and experimental telemetry including evaluation truth. To save a run use `node cli.js | Set-Content -Encoding utf8 run.jsonl`.

## Try the experiment

Click **Replay AC-01** to run the CLI schedule automatically. Pause and step through the decisions. Changing bias or geometry switches to manual control. Replay stops at sample 79.

The upper diagram shows the last 12 seconds from top to bottom. Horizontal distance is signed position relative to the target. The ship marks simulated truth and the amber diamond marks the estimate shared by Pilot and Watchdog. The two one-second forecasts start from the same true position and velocity and apply different accelerations. Only the executed action advances the simulation. At 30 s, compare the predicted −0.24 m under Pilot with −0.04 m under Anchor. The lower chart shows noisy measurements and the healthy baseline.

Run until the vessel settles near zero. Inject bias. Watch the shared estimate rise while independent geometry stays near the healthy trace. Watchdog can approve the Pilot correction while the authority gate withholds it. Clear bias and watch recovery. Disable geometry to see uncertainty even with a healthy estimator. Controls affect the next sample. Restart resets seed 42, pauses and displays sample zero. The console retains 80 samples.

For the exact CLI scenario inject after sample 19 and clear after 44. Expected transitions are A2 at 20 s, A1 at 24 s, A0 at 27 s, then A1 at 53 s, A2 at 59 s and A3 at 65 s.

## Compare the two trajectories

Start **Replay AC-01** and watch **Same fault, two trajectories**. Both vessels use the same starting position, seed, noise draws, bias schedule, Pilot and Watchdog. The second vessel executes every approved correction and coasts on veto. It has no authority manager or Anchor. Each integrates its own action, so the measured positions diverge even though the sensor errors match. The healthy baseline remains a third, separate run.

The first different command occurs at 20 s. At 32 s the second vessel first exceeds the illustrative ±8 m corridor. Pause at 44 s to compare the Watchdog approvals and the 19.96 m separation. Its peak absolute error reaches 21.90 m before it returns. The protected vessel stays inside throughout this run. These results apply to the seeded navigation scenario. Other system faults and simulated latency affect only the protected vessel.

The solid line is actual position and the dotted line is the shared estimate. A vertical marker identifies the first sampled exit. Charts retain 80 samples. Peak error, exit time and counts cover the entire run since restart. The counts use actual positions at one-second sample times, without interpolation. The CLI keeps the original baseline and experiment fields and adds `watchdogOnly` and `comparison` to each JSON line.

## Inspect the CERBERUS decision path

Start **Replay AC-01**. In **CERBERUS · Decision path**, select a component to inspect its readings and highlight its connections. Teal follows the selected command through the authority gate. A dashed amber line marks a blocked Pilot proposal. A zero acceleration can be an active braking decision or an inhibited command. Check **Executed** for the source.

Pause at or after T+30 s and drag the diagram history slider. Compare Pilot at 19 s, the geometry veto at 20 s, Watchdog braking at 24 s and Anchor at 30 s. At 30 s, select Watchdog to see the prediction that led to approval, then Authority to see why Pilot did not control the vessel.

History uses the last 80 recorded samples. Scrubbing pauses playback and changes only the diagram. **Latest sample** returns to the current decision. **Run** and **Step** continue from the live state. The diagram reads telemetry without running the controllers again.

## Budget and authority experiment

Start **Replay AC-01** and pause at T+44 s. Under **Independence budget**, select **Watchdog** for rising latency. Step ten seconds. At T+54 s the navigation proxy reads 99.3% but the vessel remains at A0 because Watchdog latency is worsening. Select **None**. Six stable ticks earn A1, six more earn A2 and another six earn A3. Turn off geometry to see an unknown budget and immediate A0-COMMS. Restart clears the latency experiment.

The [budget equations and authority rules](docs/research-mapping.md#live-authority) distinguish the normalized navigation proxy from the unavailable probabilistic budget. Percentages are remaining margins, not probabilities. The CLI records the proxy under `evidence.budget`, layer timing under `timing`, and guard status under `health`.

## Anchor survival experiment

Run to T+20 s and pause. Under **Anchor · Survival systems**, check **Generation loss** and step five times. The battery bridges a four-second drop before backup generation covers survival loads. Check **Actuator trip** and step to isolate the actuator. Select **Clear system faults** and step to reach COMMS. Isolation persists.

Select **Request diagnostics** and step once to open the window. Six healthy steps later Anchor returns to NOMINAL. Another 18 healthy steps restore A3 through A1 and A2. Try cutting contact during diagnostics. Restoring contact requires a new request. Heating or cooling alone enters THERMAL. Missing navigation geometry also latches COMMS, so restore geometry and allow four fresh samples before requesting diagnostics.

The controls simulate faults and two-party approval. They do not implement authenticated communications. See [Anchor model and limits](docs/anchor.md). Restart clears all injected system faults. Changes take effect on the next sample.

## Model and evidence limits

Each tick samples before integrating one second of constant acceleration. The observation path is zero cross-track displacement. Initial position is 6 m with zero velocity. Pilot requests −0.12x − 0.6v clipped to ±0.4 m/s². Watchdog checks that bound, predicted speed ≤2 m/s and predicted shared position within ±40 m. The separate ±8 m evaluation corridor uses truth only for post hoc analysis. Velocity is assumed accurate. Two uniform noise draws per tick (±0.1 m) preserve replay even when geometry is absent. Shared bias rises 1 m per tick to 24 m and clears instantly.

Vigil uses mean absolute position disagreement over the last four valid samples (partial during startup). Mean gaps of 1.5, 3 and 6 m cap authority at A2, A1 and A0. Instantaneous gaps above 0.6 m trigger a geometry veto and at most A2, and gaps ≥8 m force A0. The veto assumes bounded noise and independent geometry. Smaller biases or common corruption of both channels can escape detection. This proxy measures neither structural cut-set overlap nor probabilistic FCOI.

A2 limits Pilot to ±0.1 m/s². A1 directs braking up to 0.1 m/s² and A0 uses bounded Anchor braking up to 0.2 m/s² when available. Missing or stale geometry clears the evidence window and forces A0. Each promotion needs a full window, no instantaneous veto, acceptable non-worsening timing for every layer and six continuous eligible ticks with mean below 4, 2 or 1 m respectively. These checks simplify the manuscript’s marginal-health requirements.

## Reproduce the design-time analysis

See the [research traceability document](docs/research-mapping.md) for the model assumptions and equation mapping. The [saved report](models/ac01.report.json) is available without Python. It gives structural overlap of 1/3 with the shared estimator and 0/4 under hypothetical separate inputs. Neither value is a live failure probability.

For optional analysis use a Python 3.12 virtual environment with `python -m pip install jsonschema==4.23.0`. From the showcase directory, run the following commands.

```powershell
python -B analysis/structural.py
python -B analysis/structural.py --check
node --test
```

The adapter imports the repository source directly. It checks the pinned schema digest after in-memory LF normalization.

## Vigil residual experiment

In the browser, scroll to **Vigil · Residual dependence**. Select **Replay both** and pause at T+30 s (sample 1100). Switch the scenario while paused. Shared coupling first confirms at sample 993, while the hidden benign stimulus confirms earlier at 846. Weak coupling and measured environment alone never confirm in this representative run. The first confirmation stays visible even after a streak ends. The dashed line is the threshold for the orange Fisher proxy only.

This panel replays separate paired synthetic inputs at 20 samples per simulated second after 500 commissioning samples. The mapping is for display only. At sample 1799 the panel freezes until restart. Run, step and pause share the spacecraft clock. Switching scenarios recomputes the selected history to the same instant without changing spacecraft state. Inject bias and Geometry online affect AC-01 only.

The browser calculates each statistic from the input stream. Python supplies the fixed representative inputs and separate test checkpoints. To regenerate both after updating the offline study, run ` python -B analysis/export_channels.py` followed by `node --test`. Serving the checked-in data needs only Node.

Read the [results and comparison chart](docs/vigil.md). This offline study uses Emily’s original synthetic generator and a separate measured-channel monitor. The browser still uses its AC-01 geometry check for protection.

After installing the experiment dependencies below, run the following from the project root. The second command regenerates the chart and JSON. The third repeats evaluation and checks the saved numbers.

```powershell
python -B analysis/test_vigil.py
python -B analysis/evaluate_vigil.py
python -B analysis/evaluate_vigil.py --check
```

For another environment use Python 3.12 and install the upstream dependencies with `python -m pip install -r ../experiment/requirements.txt`. Tested with NumPy 2.5.5 and Matplotlib 3.11.2.

## Research reference

See the [research README](../README.md), [AC-01 casebook](../docs/CERBERUS_Adversarial_Casebook_v1.md) and [implementation status](../evidence/implementation_status.json). This educational fork adds the simulator independently of the upstream Python package.
