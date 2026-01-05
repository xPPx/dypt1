@echo off
setlocal

set "ROOT=%~dp0"
if exist "%~dp0..\package.json" (
  set "ROOT=%~dp0..\"
)

set "HTTP_PROXY="
set "HTTPS_PROXY="
set "PIP_NO_INDEX=0"

if not exist "%ROOT%.venv\Scripts\python.exe" (
  echo Creating venv at %ROOT%.venv
  python -m venv "%ROOT%.venv"
  if errorlevel 1 exit /b 1
)

"%ROOT%.venv\Scripts\python.exe" -m pip install --upgrade pip
if errorlevel 1 exit /b 1

"%ROOT%.venv\Scripts\python.exe" -m pip install torch==2.8.0 torchaudio==2.8.0 torchvision==0.23.0 --index-url https://download.pytorch.org/whl/cu128
if errorlevel 1 exit /b 1

"%ROOT%.venv\Scripts\python.exe" -m pip install -r "%ROOT%requirements.txt"
if errorlevel 1 exit /b 1

echo.
echo Mira-TTS dependencies installed.
echo Set MIRA_TTS_PYTHON=%ROOT%.venv\Scripts\python.exe in .env.local and restart the dev server.
