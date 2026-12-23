"""Local FastAPI entry point for the seven-tab application."""
from pathlib import Path
from fastapi import FastAPI
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles
from .theory import lesson_data
from .examples import catalog
from .network import Network
from .short_circuit import calculate

STATIC = Path(__file__).resolve().parent / "static"
app = FastAPI(title="Recloser Lab • EE4116E", version="2.0.0")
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
    return catalog()


@app.post("/api/network/calculate")
def solve(network: Network) -> dict:
    """Validate both editor tabs together before calculating any point."""
    return calculate(network)
