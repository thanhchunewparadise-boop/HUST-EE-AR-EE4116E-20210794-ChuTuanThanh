"""Local FastAPI entry point for the seven-tab application."""
from pathlib import Path
from fastapi import FastAPI, HTTPException
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles
from .theory import lesson_data
from .examples import catalog
from .network import Network
from .short_circuit import calculate
from .settings import Study, defaults as default_study
from .protection import LogicTest, check_logic
from .coordination import analyse, handoff

STATIC = Path(__file__).resolve().parent / "static"
app = FastAPI(title="Recloser Lab • EE4116E", version="3.0.0")
app.mount("/static", StaticFiles(directory=STATIC), name="static")


@app.get("/", include_in_schema=False)
def home():
    return FileResponse(STATIC / "index.html")


@app.get("/api/theory")
def theory() -> dict:
    """Precompute the small set of cases needed for instant lesson switching."""
    return lesson_data()


@app.get("/api/network/defaults")
def defaults() -> dict:
    models = catalog()
    models["settings"] = default_study(models["examples"]["Base feeder"]).export()
    return models


@app.post("/api/network/calculate")
def solve(network: Network) -> dict:
    """Validate both editor tabs together before calculating any point."""
    return calculate(network)


@app.post("/api/protection/study")
def coordination(study: Study) -> dict:
    """All electrical and grading results for the current draft."""
    return analyse(study)


@app.post("/api/protection/logic")
def logic(test: LogicTest) -> dict:
    """Independent trip-injection check for the logic matrix."""
    try:
        return check_logic(test)
    except ValueError as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from exc


@app.post("/api/settings/apply")
def apply_settings(study: Study) -> dict:
    """Apply a complete study to this browser's local simulation input."""
    return handoff(study)

