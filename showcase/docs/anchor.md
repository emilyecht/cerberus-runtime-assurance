# Anchor · Eurydice survival model

This is an illustrative interpretation of Emily Echterhoff’s [Anchor specification](../../docs/CERBERUS_Anchor_Reference_Specification_v1.md) and [transition diagram](../../docs/diagrams/anchor-a0-state-machine.mmd). All quantities and timing choices below are simulator assumptions.

## Mode and authority

[Anchor](../src/anchor.js) checks system observations every simulated second before the authority manager and execution gate. Standby means authority exceeds A0. The internal initial mode is NOMINAL. In A0, Pilot never supplies the applied command. A severe but measured AC-01 disagreement uses NOMINAL unless a separate survival trip occurs. Its original automatic promotion law still applies.

| Mode | Behavior and exit |
|---|---|
| NOMINAL | Minimum loads, bounded braking and beacon. Prioritize containment, then power, then thermal risk, then unknown Vigil evidence. |
| POWER | Shed mission loads and use backup generation. A containment trip takes priority. Otherwise wait for both resources and contact before COMMS. |
| THERMAL | Regulate hardware temperature. Same exit rules as POWER. |
| CONTAIN | Inhibit and latch actuator isolation on actuator, heartbeat, self-check or controller failure. Clearing the condition permits COMMS only. |
| COMMS | Maintain isolation and wait for a fresh diagnostic request, viable resources, link and healthy evidence. |
| RECOVERY | Abort to COMMS on link loss, invalid evidence, a new fault or expiry. Six consecutive successful checks release isolation and return to NOMINAL. |

Resource controls and isolation apply in every mode, even if the diagram has no direct transition for a later fault. For example, loss of generation during RECOVERY aborts to COMMS with load shedding. An isolated actuator cannot brake. The vehicle may drift, and a persistent controller trip can prevent recovery. The model makes no guarantee of returning to the target path.

## Timing and plant

- The simulated battery starts at 36 Wh with capacity 48 Wh. Charge changes by net watts divided by 3600 per second. Generation falls from 160 W to 10 W for four seconds under a generation fault, then a fictional backup supplies 68 W. Mission load is 130 W, reduced to 30 W at A0. Reserve below or equal to 12 Wh also requests POWER.
- A single thermal mass starts at 20 °C with 100 J/K capacity and 4 W/K exchange with a 20 °C sink. External inputs of +100 or −75 W trigger immediate protection. A radiator removes 75 W for 8 W electrical demand. A heat pump supplies 50 W for 10 W. Passive control thresholds are 23 and 17 °C. Survival thresholds are 30 and 10 °C. These simplified loads omit attitude dynamics, bus transients and propulsion energy outside A0.
- Each A0 braking pulse opposes measured velocity, costs 12 W and expires after one second. Magnitude is limited to 0.2 m/s² with at most four pulses in five ticks. A missing or expired brake record inhibits the command. Thermal control, beacon and resource settings are reevaluated each tick and may run continuously. There is no separate hardware watchdog.
- The CLI records the pre-integration state and requested loads for each interval. When contact is available and charge exceeds 1 Wh, A0 emits a simulated 5 W beacon containing mode, evidence status, trip, isolation, degraded status and expiry. Budget margin is explicitly null because the live simulator has no defensible overlap bounds.

## Recovery boundary

The dashboard simulates two approvals and authentication with Boolean fields. The onboard model accepts only a fixed set of request fields, increasing positive integer IDs, the current simulation tick as start, and at most 12 seconds before exclusive expiry. Replay protection is scoped to a single run. No real keys, network, persistent anti-replay store or light-time model are involved.

Diagnostics draw 5 W and require a full fresh evidence window with mean gap below 1 m, no geometry trip, healthy controller inputs, stable or improving layer timing below 80 ms, contact and stable resources. This is a simplified readiness check, not an independent hardware test. The completion tick stays at A0. The normal authority manager must then earn each promotion separately. The statistical panel cannot affect this process. The beacon records the navigation proxy and layer health separately from the unavailable formal budget margin.

The [tests](../tests/anchor.test.js) exercise representative paths, including combined fault loads, expiry and link interruption. They do not establish worst-case safety or formal verification.
