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
| Current milestone | 1 · application framework and theory |
| Private repository name | `HUST-EE-AR-EE4116E-20210794-ChuTuanThanh` |

## Run on Windows

1. Extract the complete ZIP to a writable folder. Keep the files together.
2. For a quick look, double-click `Recloser_Lab_M1.html` in the extracted folder. This offline copy contains the lesson data calculated by Python at export time.
3. For the Python application, install Python 3.10 or newer with pip and double-click `Start_Windows.bat`. It creates a project-specific virtual environment and installs FastAPI and Uvicorn on the first run. The initial dependency installation needs internet access.
4. The browser should open automatically. If necessary, use the address printed in the console, normally `http://127.0.0.1:8000/`. Keep the console open while working. Press Ctrl+C to stop the server.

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

## What to demonstrate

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
| 2 | 110 kV source and 110/24 kV substation | 2 | Navigable outline |
| 3 | 24 kV feeder and loads | 2 | Navigable outline |
| 4 | Feeder relay | 3 | Navigable outline |
| 5 | Auto recloser settings | 3 | Navigable outline |
| 6 | Coordination plot for configured equipment | 3 | Navigable outline |
| 7 | Network simulation and event log | 4 | Navigable outline |

The Tab 1 examples are independent, finite teaching cases. Field settings, a parameterized short-circuit solver, configuration upload and feeder simulation belong to later milestones. The diagram is an original illustration. Its dimensions and the synthetic fuse curves cannot be used to select or operate real equipment.

## How it works

- `run.py` starts Uvicorn and opens the application.
- `app/main.py` serves the web interface, static resources and `GET /api/theory`.
- `app/theory.py` implements IEC timing, trip sequences, logic decisions and illustrative grading checks. The server calculates the small example set in a single JSON response so switching cases needs no extra requests.
- `app/static/index.html` and `style.css` define the lessons and layout. `app.js` controls navigation and the quiz. `content.js` holds the reference links, questions, labels and icons.
- `app/static/hardware.js` links the numbered parts to the equipment and vacuum chamber. `exercises.js` draws the timelines, logic path, curve coordinates and branch diagram.
- `tools/draw_assembly.py` is optional Blender 4.3 source for the original front and rear renders. The illustration files are already included. Blender is unnecessary for normal use.
- `tools/export_preview.py` packages the same JSON, HTML, scripts, images and fonts into one offline file. Run `python tools/export_preview.py` to generate `dist/Recloser_Lab_M1.html` after edits. The root copy supplied in the ZIP is a convenience snapshot.
- `tests/test_theory.py` contains the mathematical and state-transition tests. Run `python -m unittest discover -s tests -v`.
- [Verification notes](docs/Verification.md) give worked checks, assumptions and a demonstration checklist. [Source notes](docs/Sources.md) identify the reference material and local artwork.

## GitHub and individual work

The ZIP contains a source snapshot. No GitHub repository, collaborator invitation or student commit history is included. The personal repository must be private and use the name above. Keep real progress across the four milestones. The assignment asks for a week-one invitation to `nguyenxuantung-htd` through GitHub Settings → Collaborators.

If the private repository already exists, copy these files into its working tree and review the changes before committing. If starting from an empty folder, the following local commands initialize the history. Review the files, run the checks and make your own changes before committing your work.

```bash
git init -b main
git add .gitignore README.md PROMPT_LOG.md requirements.txt run.py Start_Windows.bat app docs tests tools
git status
git diff --cached --stat
```

Keep [PROMPT_LOG.md](PROMPT_LOG.md) chronological and document your own technical checks and corrections. Use genuine dates and actual test results. A final submission will also require a settings JSON exported from the completed app, a narrated 3–5 minute recording and a PDF report.
