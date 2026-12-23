@echo off
setlocal
cd /d "%~dp0"
if exist ".venv\Scripts\python.exe" goto dependencies
where py >nul 2>nul
if errorlevel 1 goto python
py -3 -m venv .venv
if errorlevel 1 goto python
goto dependencies

:python
python -m venv .venv
if errorlevel 1 goto fail

:dependencies
".venv\Scripts\python.exe" -c "import fastapi,uvicorn,numpy; from pydantic import model_validator" >nul 2>nul
if not errorlevel 1 goto run
echo Installing local Python dependencies...
".venv\Scripts\python.exe" -m pip install -r requirements.txt
if errorlevel 1 goto fail

:run
".venv\Scripts\python.exe" run.py
if errorlevel 1 goto fail
exit /b 0

:fail
echo Check Python 3.10 or newer and your internet connection for the initial setup.
echo You can also open the standalone HTML preview without Python.
pause
exit /b 1
