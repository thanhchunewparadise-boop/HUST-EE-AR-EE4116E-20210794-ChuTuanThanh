# Milestone 1 verification

Use the following results to compare manual arithmetic, Python output and the interface. The numbers are classroom assumptions. A successful check at one current does not establish selectivity over a real feeder.

## 1. Reclosing sequence

With four trips to lockout, at most three automatic closes are permitted. The fast clearing time is 0.045 + 0.035 = 0.080 s. The slow element uses the IEC very inverse expression with a 100 A pickup and 0.35 time multiplier.

`t_slow,op = 13.5 × TMS / (I / I_pickup − 1) = 13.5 × 0.35 / (800 / 100 − 1) = 0.675 s`

The slow clearing time is 0.675 + 0.040 = 0.715 s. The open intervals include the assumed closing travel.

| Permanent fault | Elapsed time in seconds | Counter |
| --- | ---: | ---: |
| Fault detected | 0.000 | 0 |
| First fast trip | 0.080 | 1 |
| First reclose | 0.580 | 1 |
| Second fast trip | 0.660 | 2 |
| Second reclose | 5.660 | 2 |
| First slow trip | 6.375 | 3 |
| Third reclose | 21.375 | 3 |
| Final slow trip and lockout | 22.090 | 4 |

With a temporary fault and at least two shots, the first close succeeds at 0.580 s. After 30 healthy seconds, the counter resets at 30.580 s. If the fault returns at 10.580 s and four shots are allowed, the second fast trip occurs at 10.660 s. The second close succeeds at 15.660 s and the sequence resets at 45.660 s.

For one shot the first opening ends the sequence. The software never attempts a reclose, even with the temporary case selected. Playback advances by event, with true elapsed seconds printed on the chart. It does not model instantaneous waveforms.

## 2. Decision logic

| Test | Expected outcome |
| --- | --- |
| 51P with all flags clear | Permit an automatic close after dead time |
| SEF set to Trip to lockout | End the sequence |
| SEF set to Initiate AR | Permit an automatic close if other conditions allow |
| Hot Line Tag applied | All closing blocked, protective trip remains possible |
| HCL qualified | Lock out at the qualifying trip |
| Manual or SCADA open | Respect operator opening |
| Close interlock active | Withhold the close command |
| Last shot reached | Lockout |

The exercise reports the first applicable condition. It is a teaching sequence with a prequalified HCL flag. A full controller model needs independent event flags and device-specific action priorities.

## 3. Coordination checks

Default source current is 800 A. The slow recloser operating time is 0.675 s. The upstream relay uses a 125 A pickup and TMS of 0.56.

`t_relay,op = 13.5 × 0.56 / (800 / 125 − 1) = 1.400 s`

The illustrative fuse has minimum melting time of 0.250 s and total clearing time of 1.45 × 0.250 + 0.010 = 0.3725 s.

| Comparison | Arithmetic | Result | Example criterion |
| --- | --- | ---: | --- |
| Fast reserve | 0.250 − 1.35 × 0.080 | 0.1420 s | ≥ 0 |
| Branch gap | 0.675 − 0.3725 | 0.3025 s | ≥ 0.200 s |
| Backup gap | 1.400 − (0.675 + 0.040) | 0.6850 s | ≥ 0.200 s |

Enable the 600 A local source. Only the fuse current increases, to 1,400 A. The model assumes parallel in-phase contributions. Minimum melting time falls to approximately 0.09656 s, placing the fast reserve at about −0.01144 s. The fast curve still lies below the melting curve at their respective currents, yet the required heating allowance is lost. This example shows why comparing two nominal times alone is insufficient.

Switch to fuse-blowing. The example now omits the fast shots, so only the branch and backup gaps apply. Move the source contribution to 3,200 A. The backup interval falls below 0.20 s.

## 4. Reproduce the checks

1. Run `python -m unittest discover -s tests -v` from the project root.
2. Start `python run.py` and check the Python connection indicator. Open each of the seven tabs and return to Theory.
3. Select each equipment marker and compare both external views. In Cutaway, follow the moving contact through current zero.
4. Run the fault cases above. Compare the text table with the sequence steps.
5. Compare the two SEF mappings and the block cases. Reset the controls.
6. Try the coordination cases and expand the operating-time table. Check that the graph, current labels and single-line diagram agree.
7. Complete the knowledge check. Log your own results, any corrections and the corresponding commit.

Automated checks during development used Python 3.12, FastAPI, Uvicorn and WebKitGTK on Linux. The offline preview was opened with a local file URL. Windows batch execution remains to be verified on Windows.
