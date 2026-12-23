# Milestone 3 · Relay and recloser coordination

Chu Tuan Thanh · 20210794 · EE4116E · 2026.1

## 1. Demonstration

1. Start the Python application. Tab 4 opens with the 24 kV CB-F01 settings. At T3, leave the fault type at **3P**. The example 51P trips in 0.7263 s. Changing its TMS changes the command time. Disable 51P to see the absence of pickup below the 50P threshold.
2. Restore **Reset devices**. In Tab 5, inspect both **Fast** and **Slow** groups. Set **Shots to lockout** to 1. Only one operation remains. Restore 4 and inspect all three dead times and the reclaim timer.
3. In **Logic & blocks**, set the trip origin to SEF. Change its mapping to **Initiate AR** and verify a 0.5 s wait for shot 1. Select **Auto detect** and enter 3,600 A phase current. Phase HCL inhibits the next close. Return to 800 A to test Hot Line Tag and each hardware block separately. These are simulated inputs.
4. Reset the devices again. Select **UPLOAD SETTINGS** to download [settings_20210794.json](../examples/settings_20210794.json) and apply an independent copy to Tab 7. Check the same 12-character ID on both tabs. If the browser blocks a download, use **Save JSON** on Tab 7.
5. In Tab 6 choose T3 and 3P. Inspect the [exported overlay](../examples/TCC_T3_3P_20210794.svg). Switch to 1P-G and compare the margins. Select T1 to see how an upstream branch bypasses AR. Click a legend item to hide a curve or use **Save SVG** to export the visible series.
6. To examine a different strategy, set every scheduled profile to Slow on Tab 5. The fast-reserve check drops out. At T3 for 3P, the two remaining gaps pass with the example settings. This changes the strategy to fuse-blowing for that study. It does not establish selectivity at all points or clear the 1P-G failure. Compare Tab 7 with the changed draft before uploading again.

The assignment provides no numeric protection group. The saved example deliberately includes insufficient margins so they can be diagnosed. It is a classroom exercise and has no field control interface.

## 2. Tab 4 and Tab 5 settings

The ADVC / WSOS5 reference informs the separation of protection settings, the reclose sequence and logic. The app uses its own educational JSON format. It cannot write a proprietary controller file.

| Element | Measured quantity | Timing |
| --- | --- | --- |
| 50P and 50N | Maximum phase and residual primary current, respectively | High-set threshold and explicit response delay |
| 51P and 51N | Maximum phase and residual primary current | IEC SI, VI, EI, or definite time |
| SEF | Residual primary current | Separate sensitive-earth element on each AR profile |

For the single-source feeder, the 3P and 2P cases have zero residual current. The 1P-G case applies the faulted phase current to the phase stages and the same magnitude to the residual stages. A stage picks up only above its threshold. The earliest enabled trip wins. A simultaneous trip mapped to lockout takes priority. Each contact opening time is added once.

$$
M=\frac{I}{I_{\mathrm{pickup}}},\qquad
t_{\mathrm{op}}=\mathrm{TMS}\frac{k}{M^\alpha-1},\quad M>1
$$

| Curve | k | α |
| --- | ---: | ---: |
| SI · Standard inverse | 0.14 | 0.02 |
| VI · Very inverse | 13.5 | 1 |
| EI · Extremely inverse | 80 | 2 |

DT uses the entered delay above pickup. TMS is dimensionless. Pickup, delay and opening values must be positive. The model uses finite high-set times and excludes relay reset dynamics, measurement errors, CT saturation and fuse preloading. See [technical references](Sources.md).

### Shot logic

- One to four trips can be scheduled independently as Fast or Slow. Only the first N−1 dead times apply. A successful reclose must remain healthy for the selected reclaim time to reset the shot counter. The live timer belongs to Milestone 4.
- Each trip origin has exactly one matrix action. The automatic check uses actual pickup and timing. An explicit origin in the test panel injects an already issued command for logic testing.
- HCL is evaluated at the trip. The classroom convention requires current at or above the threshold and a shot at or beyond the configured starting shot. The phase and neutral HCL channels are independent. HCL alone cannot initiate a trip.
- A manual or SCADA open never starts AR. Its setting chooses latched lockout or held open. Hot Line Tag blocks closing. Low SF₆ pressure and an uncharged spring are generic teaching interlocks requested by the brief.
- The Tab 5 preview follows AR alone under persistent current until a block, lockout or absence of pickup. It does not predict a fuse operation, breaker interruption or actual switching order. The Tab 6 checks compare scheduled profiles even when a later trip could be blocked.

## 3. Worked example · T3 three-phase fault

Use the [Milestone 2 network](Milestone_2.md) and the base device settings. The recloser is at N2. T3 is a 1,000 kVA transformer tapped at N4 through 0.25 km of XLPE-150 and a 40T fuse. The fault is on its 24 kV primary side.

$$
I_{3P}=\frac{U}{\sqrt{3}|Z_1|}=
\frac{24\,000}{\sqrt{3}|3.406226+j4.961367|}
\approx 2\,302.455\ \mathrm A
$$

The two fast operations use 51P with a fixed 45 ms delay. The slow profile uses 51P VI. The CB-F01 backup uses 51P SI. All three relevant 50P thresholds are above this fault current.

$$
t_{\mathrm{fast,clear}}=t_{\mathrm{op}}+t_{\mathrm{open}}
=0.045+0.035=0.0800\ \mathrm s
$$

$$
t_{\mathrm{slow,op}}=\frac{13.5\,\mathrm{TMS}}{I/I_p-1}
=\frac{13.5\times0.32}{2302.455/140-1}=0.27968\ \mathrm s
$$

$$
t_{\mathrm{relay,op}}=\frac{0.14\,\mathrm{TMS}}{(I/I_p)^{0.02}-1}
=\frac{0.14\times0.24}{(2302.455/240)^{0.02}-1}=0.72633\ \mathrm s
$$

For each fuse curve, evaluate the two bounding coordinates independently. Use the log–log interpolant below. The formula applies only inside that curve's current range.

$$
t(I)=t_a\left(\frac{I}{I_a}\right)^{\frac{\ln(t_b/t_a)}{\ln(I_b/I_a)}}
$$

| Curve | Lower knot (A, s) | Upper knot (A, s) | Interpolated time |
| --- | --- | --- | ---: |
| Minimum melting | 2242.49, 0.0214256 | 3269.334, 0.010000 | 0.02031 s |
| Total clearing | 2267.29, 0.039472 | 2564.04, 0.033838 | 0.03872 s |

The sample uses a fast allowance K = 1.35, a slow opening time of 0.040 s and a grading interval of 0.200 s. The allowance is illustrative for a two-fast example. Reassess it for the actual device, profile and number of fast operations.

| Check | Substitution in seconds | Result | Target | Verdict |
| --- | --- | ---: | ---: | --- |
| Fast reserve | 0.02031 − 1.35 × 0.08000 | −0.08769 | ≥ 0 | Fail |
| Fast AR to relay | 0.72633 − 0.08000 | 0.64633 | ≥ 0.20 | Pass |
| Fuse to slow AR | 0.27968 − 0.03872 | 0.24096 | ≥ 0.20 | Pass |
| Slow AR to relay | 0.72633 − (0.27968 + 0.04000) | 0.40665 | ≥ 0.20 | Pass |

The fuse is expected to begin melting before the fast opening completes. The fast saving condition fails even though the other three checks pass. This is the result the base study should show.

## 4. Reading the diagram

![Base study at the 40T link](../examples/TCC_T3_3P_20210794.svg)

The axes are logarithmic. The two green lines show minimum melting and total clearing. Orange includes AR fast opening time. Blue and purple show slow AR and relay trip commands. All comparisons use the calculated point current at full precision, independently of the plot sample spacing. The AR guide and all transformer guides are drawn at their calculated currents. Labels fan out where points overlap. For crowded diagrams use the point list below the chart.

The outgoing head marker N0+ is immediately after an AR located at the feeder head. N0 itself is a bus fault before CB-F01. An upstream fused branch such as T1 is graded directly against CB-F01. AR curves remain visible as references. At T2 the base 3P current exceeds the published 25K minimum-melt domain. The fast margin therefore reads **No data**. An isolated feeder without capacitance returns **No path** for 1P-G.

## 5. JSON and verification

The complete settings file embeds the original EE4116E-M2 network under `network`. Other keys are `version`, `student_id`, `relay`, `recloser` and `margins`. A device contains enabled flags, pickups, curve identifiers, TMS and delay. Inactive timing fields and unused shot slots are retained to support editing. The plan sent to Tab 7 lists only active trips and delays. A 12-character fingerprint is derived from a SHA-256 digest of the normalized JSON. It identifies study inputs, including imported curves.

| Local endpoint | Purpose |
| --- | --- |
| POST `/api/protection/study` | Validate full settings, recalculate faults, trip envelopes, margins and fault-specific AR checks |
| POST `/api/protection/logic` | Check an isolated operator or trip stimulus against the working AR group |
| POST `/api/settings/apply` | Return the normalized settings, study ID, feeder summary and active plan for this browser |

Changing a draft or importing a file does not change the last applied copy. **Upload Settings** replaces that copy after validation and exports the JSON. Closing or refreshing the page clears the in-memory state. Use **Load settings** in Tabs 4–6 to restore a saved study, then upload again. The network-only importer in Tabs 2–3 expects the earlier network schema.

Run `python -m unittest discover -s tests -v` from the project root. [The protection tests](../tests/test_protection.py) include independent SI/VI/EI timings, 40T interpolation and all four grading checks, along with invalid inputs, lockouts, upstream paths and file round trips.
