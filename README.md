# Recloser Lab

**EE4116E · Power System Automation · 2026.1**  
Hanoi University of Science and Technology · School of Electrical and Electronic Engineering

| Project detail | Value |
| --- | --- |
| Student | Chu Tuan Thanh |
| MSSV | 20210794 |
| Project | Auto recloser settings and protection coordination on a 24 kV distribution feeder |
| Reference controller | Schneider Electric PowerLogic ADVC, WSOS5 settings interface |
| Reference switchgear | PMSet U-Series three-phase vacuum recloser, 27 kV class |
| Current milestone | 3 · feeder relay, auto recloser, settings upload and coordination |
| Private repository name | `HUST-EE-AR-EE4116E-20210794-ChuTuanThanh` |

## Run on Windows

1. Extract the complete ZIP to a writable folder. Keep the files together.
2. For editable inputs, install Python 3.10 or newer with pip and double-click `Start_Windows.bat`. If an earlier instance is running, stop it before using the new folder. The launcher creates a local environment and installs FastAPI, Uvicorn, Pydantic and NumPy. Allow internet access during initial setup.
3. The browser opens at **Feeder relay**. If necessary, use the address printed in the console, normally `http://127.0.0.1:8000/`. Keep the console open while working. Press Ctrl+C to stop the server.
4. For a quick offline demonstration, open `Recloser_Lab_M3.html`. The preview includes the lessons, five solved networks, read-only protection settings and interactive coordination charts. Use the **Study** selector in Tab 2 to switch networks. You can apply a bundled example to Tab 7 in preview mode. Use the local Python application to edit, import and recalculate settings.

The application binds only to the loopback interface. If another program is already using port 8000, the launcher selects an available local port. Fonts, illustrations, icons and charts are local. Only the optional reference links need a network connection after installation.

### Manual setup

Run these commands from the project root in Windows PowerShell.

```powershell
py -3 -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
.\.venv\Scripts\python.exe run.py
```

On macOS or Linux, use a terminal.

```bash
python3 -m venv .venv
.venv/bin/python -m pip install -r requirements.txt
.venv/bin/python run.py
```

For a console-only launch use `python run.py --no-browser` in the active virtual environment. Opening `app/static/index.html` directly bypasses the server and cannot load its JSON data.

## Milestone 3 walkthrough

1. **Tab 4 · Feeder relay** — Set 50P/51P and 50N/51N pickups in primary amperes. Change SI, VI, EI or DT, then choose a fault point and type to see which element issues the first command.
2. **Tab 5 · Auto recloser** — Set fast and slow groups including SEF. Assign one to four shots and their dead times. Configure the logic matrix, phase and neutral HCL, Hot Line Tag, manual and SCADA lockout and hardware interlocks. The logic test panel is independent of the study file.
3. **Upload settings** — Apply the current network and device parameters to Tab 7 and download the same JSON. Tab 7 retains its own copy until the next upload. Save the file before closing the page. To resume, choose **Load settings** in Tabs 4–6 and upload again.
4. **Tab 6 · Coordination** — Select T3 and 3P. The example fails the fast fuse-saving requirement by 87.7 ms. Check the remaining three gaps, compare 1P-G, and select the upstream T1 branch. The chart is updated from the working settings. Select **Save SVG** for an editable vector chart.
5. **Tab 7 · Simulation inputs** — Compare the applied study ID and shot plan with the draft. Switching playback, the two control panels and the millisecond event log are Milestone 4 work.

See [worked calculations and the demonstration checklist](docs/Milestone_3.md), [the complete settings file](examples/settings_20210794.json) and [the sample overlay](examples/TCC_T3_3P_20210794.svg). The example is intentionally useful for diagnosing a coordination failure. It is an educational study with illustrative settings. It has no field equipment connection.

## Milestone 2 walkthrough

1. In **Source & substation**, choose **Base feeder**. Switch between short-circuit power and source reactance. The equivalent 110 kV reactance is 4.81598 Ω and the 24 kV bus current for a three-phase fault is 7.954 kA.
2. Change the transformer, grounding or fault resistance. Edits on both tabs automatically calculate through Python. Check **Model & assumptions** for the scope. The YNd11 example uses a separate earthing bank and 20 Ω neutral resistor.
3. In **Feeder & loads**, change segment lengths and impedances in **Segments**. Select the recloser location below the table. Move devices off a node before removing its incoming segment. The app supports 1–40 segments and up to 40 branches.
4. Select **Transformers** to move a tap, change kVA, edit a lateral or select a K/T fuse. Open **t–I** to inspect the built-in S&C minimum melting and total clearing curves or import a product curve. The provided [CSV](examples/curve_format_only.csv) demonstrates file structure with fictitious data.
5. On the diagram, select **3P**, **2P** or **1P-G**. Select N2 for the equations. The base N2 three-phase current is 3.159 kA. **Fault results** lists all points and exports a CSV in primary amperes.
6. Use **Save JSON** before leaving the page. Use **Load JSON** to reopen the network, including any imported curves. The [sample study](examples/network_20210794.json) restores the base inputs. The study contains the network for Tabs 2 and 3. Use the separate settings loader in Tabs 4–6 for a complete Milestone 3 file.

The assignment specifies the voltage levels and required controls. All numerical grid, grounding, conductor and load presets are illustrative. See [the worked N2 calculation and verification table](docs/Milestone_2.md) before replacing them.

## Milestone 1 walkthrough

| Chapter in Tab 1 | Try this |
| --- | --- |
| Hardware | Select a numbered marker or a component heading. Switch to the rear view, expand the equipment viewer and examine the four stages in Cutaway. |
| Reclosing cycle | Run a permanent fault with four shots. Change to a returning fault and see why the counter advances to shot 2. |
| AR logic & blocking | Compare the two SEF mappings, apply a work tag and test the last-shot condition. |
| Protection coordination | At 800 A enable local generation. Compare the current markers and fast reserve, change the fuse strategy and inspect the equations. |

Select **Knowledge check** for six questions with feedback. **References** opens the supporting manuals and technical papers. The **CT** button displays project information. The main tabs support the left and right arrow keys. On narrow screens swipe across the tab bar.

## Scope and development plan

| Tab | Function | Milestone | Status |
| --- | --- | --- | --- |
| 1 | Theory and protection coordination | 1 | Four interactive lessons, diagram, formulas, references and quiz |
| 2 | 110 kV source and 110/24 kV substation | 2 | Source and transformer editor, grounding, bus equivalent and fault results |
| 3 | 24 kV feeder and loads | 2 | Interactive feeder diagram, branches, FCO curves and fault study |
| 4 | Feeder relay | 3 | Phase and residual protection settings, first trip and timing |
| 5 | Auto recloser settings | 3 | Fast/slow groups, sequence, logic tests, interlocks and settings upload |
| 6 | Coordination plot for configured equipment | 3 | Log–log curves, fault guides, grading margins and SVG export |
| 7 | Network simulation and event log | 4 | Settings handoff ready. Switching and playback pending |

The Tab 1 examples are independent, finite teaching cases. The Tab 1 diagram is an original illustration. Its synthetic curves are separate from the Tab 3 and Tab 6 product data. The initial feeder has a separate grounding transformer because the 24 kV transformer winding is delta connected.

## How it works

- `run.py` starts Uvicorn and opens the application.
- `app/main.py` serves the web interface, static resources and `GET /api/theory`.
- `app/network.py` validates a complete study. `app/examples.py` supplies the five networks and conductor presets via `GET /api/network/defaults`.
- `app/short_circuit.py` solves the single-source network with complex impedances on a 24 kV base. `app/fuses.py` interpolates the fuse data in log-log space inside the available current range.
- `app/static/network.js` sends JSON to `POST /api/network/calculate`. `network_diagrams.js` draws the source, feeder and fuse plots. `network.css` styles the two editors.
- `app/settings.py` validates the study. `app/protection.py` implements trip times, the element race and logic. `app/coordination.py` calculates the three fault types, curve envelopes, grading checks, study ID and independent settings handoff.
- `app/static/protection.js` manages the editors, working state, uploads and Tab 7 receipt. `app/static/coordination.js` renders and exports the SVG from the Python results. `protection.css` provides the device and chart layouts.
- `app/links.json` stores sampled K/T pairs. The optional `tools/prepare_links.py` can rebuild them with openpyxl and the four published workbooks. See [source notes](docs/Sources.md). Normal use needs no spreadsheet files.
- `app/theory.py` implements IEC timing, trip sequences, logic decisions and illustrative grading checks. The server calculates the small example set in a single JSON response so switching cases needs no extra requests.
- `app/static/index.html` and `style.css` define the lessons and layout. `app.js` controls navigation and the quiz. `content.js` holds the reference links, questions, labels and icons.
- `app/static/hardware.js` links the numbered parts to the equipment and vacuum chamber. `exercises.js` draws the timelines, logic path, curve coordinates and branch diagram.
- `tools/draw_assembly.py` is optional Blender 4.3 source for the original front and rear renders. The illustration files are already included. Blender is unnecessary for normal use.
- `tools/export_preview.py` packages the same JSON, HTML, scripts, images and fonts into one offline file. Run `python tools/export_preview.py` to generate `dist/Recloser_Lab_M3.html` after edits. The root copy supplied in the ZIP is a convenience snapshot.
- `tests/test_theory.py` covers lesson behaviour. `tests/test_short_circuit.py` checks fault currents independently in phase coordinates, input validation, topology, grounding and fuse curves. `tests/test_protection.py` checks device timing, lockouts, fuse margins, file validation and independent snapshots. Run `python -m unittest discover -s tests -v`.
- [Verification notes](docs/Verification.md) give worked checks, assumptions and a demonstration checklist. [Source notes](docs/Sources.md) identify the reference material and local artwork.

## GitHub and individual work

The ZIP contains a source snapshot. No GitHub repository, collaborator invitation or student commit history is included. The personal repository must be private and use the name above. Keep real progress across the four milestones. The assignment asks for a week-one invitation to `nguyenxuantung-htd` through GitHub Settings → Collaborators.

If the private repository already exists, copy these files into its working tree and review the changes before committing. If starting from an empty folder, the following local commands initialize the history. Review the files, run the checks and make your own changes before committing your work.

```bash
git init -b main
git add .gitignore README.md PROMPT_LOG.md requirements.txt run.py Start_Windows.bat app docs examples tests tools
git status
git diff --cached --stat
```

Keep [PROMPT_LOG.md](PROMPT_LOG.md) chronological and document your own technical checks and corrections. Use genuine dates and actual test results. The supplied settings JSON comes from the example. Export your reviewed final settings as the project develops. The final submission also requires a narrated 3–5 minute recording and a PDF report.
