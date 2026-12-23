# Milestone 2 · Fault calculations on the 24 kV feeder

Chu Tuan Thanh · 20210794 · EE4116E

## 1. Model and inputs

Open **Source & substation** and choose **Base feeder**. All example and conductor values are classroom assumptions. The assignment sets the voltage levels and required inputs but supplies no numerical feeder study. Replace the defaults with the assigned network when available.

| Quantity | Base case | Meaning |
| --- | --- | --- |
| Grid | 110 kV, 2,500 MVA, X/R = 10 | The alternative input is the reactance alone, in ohms at 110 kV. |
| Transformer | 110/24 kV, 40 MVA, 10.5%, 180 kW, YNd11 | Three-phase load loss at rated current |
| Earth return | Z₀,bank = 0.2 + j1.2 Ω, Rₙ = 20 Ω | A separate earthing transformer supplies the 24 kV earth path. |
| Main line | L1 through L4, 10 km total | Series segments from the bus to N4 |
| Recloser | N2, 6 km from the bus | Immediately before the N2 fault point and its taps |
| Branches | T1 at N1, T2 at N3, T3 at N4 | Primary fault points after the fuse and before the 24/0.4 kV windings |
| Fault | Rf = 0 Ω | Bolted fault |

N0 is the bus on the supply side of CB-F01. A branch connected at the head is on the feeder side of CB-F01. When AR is at N0 it also precedes those head branches. CB-F01 and AR columns indicate whether a device carries the source contribution. Trip logic and selectivity are separate later tasks.

### Sequence impedances per kilometre

| Preset | R₁ (Ω/km) | X₁ (Ω/km) | R₀ (Ω/km) | X₀ (Ω/km) |
| --- | ---: | ---: | ---: | ---: |
| ACSR-70 | 0.44 | 0.38 | 0.62 | 1.23 |
| ACSR-95 | 0.32 | 0.36 | 0.50 | 1.14 |
| XLPE-150 underground cable | 0.21 | 0.11 | 0.62 | 0.33 |

These presets are editable. Here subscripts 1 and 0 distinguish positive and zero sequence. If the given data use r₀ and x₀ simply to denote per-kilometre positive-sequence parameters, enter them in **R₁** and **X₁**. Confirm the separate zero-sequence values for earth faults. They depend on the return path, soil, grounding and cable screen connections.

## 2. Worked example at N2

All impedances below are per phase. Voltage is line-to-line. The calculation uses nominal voltage, a 1 pu prefault bus, a single source, balanced passive paths, Z₂ = Z₁ and symmetrical RMS currents at 50 Hz. Only the displayed values are rounded.

### Step 1 · Grid equivalent

With kV and MVA, the impedance is in ohms. Put $q=X/R$.

$$
|Z_S|=\frac{U_H^2}{S''_k}=\frac{110^2}{2500}=4.84\ \Omega
$$

$$
R_S=\frac{|Z_S|}{\sqrt{1+q^2}}=\frac{4.84}{\sqrt{101}}=0.481598\ \Omega
$$

$$
X_S=qR_S=10\times 0.481598=4.815980\ \Omega
$$

For the alternate input mode, start with $R_S=X_S/q$. Refer both components to the 24 kV side.

$$
Z'_S=(R_S+jX_S)\left(\frac{U_M}{U_H}\right)^2
=(0.481598+j4.815980)\left(\frac{24}{110}\right)^2
=0.022926+j0.229257\ \Omega
$$

### Step 2 · Transformer leakage impedance

$$
|Z_T|=\frac{u_k}{100}\frac{U_M^2}{S_n}
=\frac{10.5}{100}\frac{24^2}{40}=1.512\ \Omega
$$

$$
R_T=\frac{\Delta P_k}{1000}\frac{U_M^2}{S_n^2}
=\frac{180}{1000}\frac{24^2}{40^2}=0.0648\ \Omega
$$

$$
X_T=\sqrt{|Z_T|^2-R_T^2}
=\sqrt{1.512^2-0.0648^2}=1.510611\ \Omega
$$

The factor 1,000 converts kW to MW. An input giving $R_T>|Z_T|$ is rejected.

### Step 3 · Route to N2

The path comprises 2.4 km and 3.6 km of ACSR-95. For a branch, add only its lateral after summing up to the tap. Other taps draw no prefault current in the model.

$$
Z_1=Z_2=Z'_S+Z_T+\sum_i L_i z_{1i}
$$

$$
Z_1=(0.022926+j0.229257)+(0.0648+j1.510611)+6(0.32+j0.36)
\approx 2.007726+j3.899867\ \Omega
$$

A YNd11 secondary has no accessible neutral. In the base case the bank provides the zero-sequence path. The specified bank impedance excludes the neutral. Neutral current equals three times the zero-sequence current.

$$
Z_0=Z_{0,\mathrm{bank}}+3Z_n+\sum_i L_i z_{0i}
$$

$$
Z_0=(0.2+j1.2)+3(20)+6(0.50+j1.14)=63.20+j8.04\ \Omega
$$

### Step 4 · Faulted-phase currents

With $U=24\,000$ V and $R_f=0$ Ω, the currents are in amperes.

$$
I_{3P}=\frac{U}{\sqrt{3}\,|Z_1+R_f|}
=\frac{24\,000}{\sqrt{3}\times4.386334}
\approx 3\,158.99\ \mathrm{A}
$$

$$
I_{2P}=\frac{U}{|Z_1+Z_2+R_f|}
=\frac{24\,000}{2\times4.386334}
\approx 2\,735.77\ \mathrm{A}
$$

$$
I_{1P-G}=\frac{\sqrt{3}\,U}{|Z_1+Z_2+Z_0+3R_f|}
=\frac{\sqrt{3}\times24\,000}{69.056601}
\approx 601.96\ \mathrm{A}
$$

For a resistive fault, Rf means the resistance per phase in 3P, the resistance between the faulted phases in 2P and the phase-to-earth resistance in 1P-G. The bolted-fault ratio $I_{2P}/I_{3P}=\sqrt{3}/2$ follows from $Z_2=Z_1$.

## 3. Expected results for the base feeder

In Tab 3, select **Fault results**. Click a point to inspect the sequence sum and the substitutions. The SVG displays kA. The table and CSV use A.

| Point | Route (km) | 3P (A) | 2P (A) | 1P-G (A) | CB-F01 | AR |
| --- | ---: | ---: | ---: | ---: | --- | --- |
| N0 | 0.00 | 7,953.95 | 6,888.33 | 686.45 | No | No |
| N1 | 2.40 | 5,055.47 | 4,378.17 | 651.86 | Yes | No |
| N2 | 6.00 | 3,158.99 | 2,735.77 | 601.96 | Yes | Yes |
| N3 | 8.20 | 2,477.39 | 2,145.48 | 566.67 | Yes | Yes |
| N4 | 10.00 | 2,322.65 | 2,011.47 | 551.10 | Yes | Yes |
| T1 | 2.75 | 4,749.92 | 4,113.55 | 645.56 | Yes | No |
| T2 | 8.80 | 2,337.63 | 2,024.45 | 557.56 | Yes | Yes |
| T3 | 10.25 | 2,302.45 | 1,993.98 | 549.00 | Yes | Yes |

For T1, $I_n=S_n/(\sqrt{3}U)=400/(\sqrt{3}\times24)=9.62$ A. Its 15K link is a teaching choice. A nominal rating comparison alone cannot establish coordination. The study excludes secondary faults, transformer inrush, motor and distributed generation contributions, operating load currents, DC offset and peak making current. It omits IEC 60909 voltage and equipment correction factors.

## 4. Checks to repeat

| Change | Expected result |
| --- | --- |
| Switch from S″k to Xₛ | The 110 kV reactance is 4.81598 Ω. All eight fault results remain unchanged. |
| Select Solid neutral | The bank impedance remains. N0 earth current increases to 8,854.36 A. The 3P and 2P results stay unchanged. |
| Select Isolated · 1.5 µF | N0 earth current is about 19.62 A using a single lumped per-phase capacitance at the bus. Enter zero capacitance to make 1P-G unavailable. |
| Select Long feeder · 2 Ω fault | The new N5 is at 16 km. Its 3P result is about 1,286.87 A. |
| Set the T1 lateral length to zero on the base feeder | T1 matches N1 for all three faults. Other node currents stay unchanged. |
| Move AR from N2 to N3 | N2 leaves the AR path. T2 stays downstream because it taps N3 after AR. Prospective currents stay unchanged. |
| Enter 5,000 kW on the base transformer | The resistance exceeds the impedance magnitude. Results disappear and export is disabled until corrected. |

For the isolated model, $Z_{0,\mathrm{bus}}=1/(j2\pi f C_\phi)$ with capacitance in farads per phase. The app converts µF to F. An isolated network with distributed charging requires more detailed modelling. For Dyn11, enter the 24 kV winding zero-sequence impedance instead of bank data. Verify the grounding and impedance whenever the vector group changes.

## 5. Fuse data and study files

The original Milestone 2 preview joined three pairs of melting-current limits. Milestone 3 retains these in a reference table and uses separate S&C melting and clearing curves in the plot. Both boundaries concern melting. A missing time means the current is outside the tabulated domain or the earth path is undefined. See [technical sources](Sources.md) for the tables and manufacturer references.

Use **Transformers → t–I** to import a CSV for the selected link. Use the header below and supply 2–500 rows with strictly increasing primary current. Both times must be positive and non-increasing. Total clearing must be at least the minimum melting time at every data point.

```csv
current_a,min_melt_s,total_clear_s
```

[The example CSV](../examples/curve_format_only.csv) contains invented numbers for testing file import. Replace it with the exact product data for any coordination study. Changing the fuse asks for confirmation before removing an imported curve.

**Save JSON** includes both tabs and any imported curves. **Load JSON** validates a proposed study before replacing the current inputs. [The sample network](../examples/network_20210794.json) uses the schema `EE4116E-M2`. It contains the electrical network only. For relay and controller settings use the [Milestone 3 file and workflow](Milestone_3.md). Unsaved edits last until the page is closed or refreshed.

## 6. Independent numerical check

Run `python -m unittest discover -s tests -v` from the project folder. The phase-domain test in [test_short_circuit.py](../tests/test_short_circuit.py) reconstructs the eight routes independently. It derives winding resistance from $P_k=3I_n^2R_T$ and creates a phase matrix with self impedance $(2Z_1+Z_0)/3$ and mutual impedance $(Z_0-Z_1)/3$.

The test solves the balanced three-phase equations, the B–C loop and the A–earth circuit. It compares the results against the sequence solver for Rf values of 0, 2 and 12.5 Ω. All 72 comparisons must agree within $10^{-8}$ A. This checks the calculations within the stated model. Actual feeder parameters and device curves still require independent confirmation.
