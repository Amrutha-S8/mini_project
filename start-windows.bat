@echo off
rem Smart Home Security - start the backend on Windows (double-click this file).
rem It uses Python 3.11, the existing backend\.venv (created once if missing), installs packages (including the
rem face recognition packages) and downloads the face models when they are missing or damaged, creates backend\.env from .env.example once, starts the backend and opens the app.
rem Keep this window open while you use the app: closing it stops the backend.
setlocal EnableExtensions
title Smart Home Security - backend
cd /d "%~dp0backend" || goto :noenvexample
echo  ERROR: backend\.env.example is missing, so backend\.env could not be created. Extract the project again.
goto :end

:nofolder

echo.
echo  Smart Home Security - starting the backend
echo  ==========================================
echo  Folder: %CD%
echo.

rem ---------------------------------------------------------------- 1. Python 3.11
set "PY="
py -3.11 -c "import sys" >nul 2>&1 && set "PY=py -3.11"
if not defined PY python -c "import sys; sys.exit(0 if sys.version_info[:2] == (3, 11) else 1)" >nul 2>&1 && set "PY=python"
rem installed but not on PATH (the installer's "Add python.exe to PATH" box was not ticked)
if not defined PY call :findpython
if defined PY goto :pyfound
rem not installed: install Python 3.11 for this user with winget (built into Windows 10/11), then look again
where winget >nul 2>&1
if errorlevel 1 goto :nopython
echo  Python 3.11 is not installed. Installing it now with winget (needs internet, takes a few minutes) ...
winget install -e --id Python.Python.3.11 --scope user --accept-package-agreements --accept-source-agreements
call :findpython
if not defined PY goto :nopython
:pyfound
echo  [1/5] Python 3.11 found: %PY%

rem ---------------------------------------------------------------- 2. virtual environment (reuse it)
if exist ".venv\Scripts\python.exe" goto :venvok
echo  [2/5] Creating the Python environment backend\.venv (first start only) ...
%PY% -m venv .venv
if errorlevel 1 goto :novenv
:venvok
set "VPY=%CD%\.venv\Scripts\python.exe"
echo  [2/5] Python environment: backend\.venv

rem already running? (checked first, so a second double-click opens the app at once instead of re-checking everything)
for /f "delims=" %%u in ('"%VPY%" scripts\local_app.py url 2^>nul') do set "URL=%%u"
if not defined URL set "URL=http://127.0.0.1:8000"
"%VPY%" scripts\local_app.py status >nul 2>&1
if not errorlevel 1 goto :running
if errorlevel 2 goto :portother

rem ---------------------------------------------------------------- 3. packages (only when missing)
"%VPY%" -c "import fastapi, starlette, pydantic, uvicorn, websockets, multipart, httpx" >nul 2>&1
if not errorlevel 1 goto :corepkgs
echo  [3/5] Installing the packages from requirements.txt (first start only, needs internet) ...
"%VPY%" -m pip install --disable-pip-version-check -r requirements.txt
if not errorlevel 1 goto :corepkgs
echo.
echo  The full install failed (often the face-recognition packages). Installing only what the app needs to open ...
findstr /V /I "numpy opencv onnxruntime" requirements.txt > "%TEMP%\shs-core-requirements.txt"
"%VPY%" -m pip install --disable-pip-version-check -r "%TEMP%\shs-core-requirements.txt"
if errorlevel 1 goto :nopackages
echo  The app will open, but face recognition stays unavailable until this works:
echo      backend\.venv\Scripts\python.exe -m pip install -r backend\requirements.txt
:corepkgs
echo  [3/5] App packages: OK

rem face recognition packages (numpy, OpenCV, ONNX Runtime): checked on every start, installed when missing or broken
"%VPY%" -c "import numpy, cv2, onnxruntime" >nul 2>&1
if not errorlevel 1 goto :visionok
echo  [3/5] Installing the face recognition packages (numpy, OpenCV, ONNX Runtime; needs internet) ...
"%VPY%" -m pip install --disable-pip-version-check -r requirements.txt
"%VPY%" -c "import numpy, cv2, onnxruntime" >nul 2>&1
if not errorlevel 1 goto :visionok
rem installed but ONNX Runtime cannot load: usually the Microsoft Visual C++ Redistributable (x64) is missing
"%VPY%" -c "import onnxruntime" 2>&1 | findstr /I /C:"DLL load failed" >nul
if errorlevel 1 goto :visionfail
where winget >nul 2>&1
if errorlevel 1 goto :visionfail
echo  ONNX Runtime needs the Microsoft Visual C++ Redistributable. Installing it with winget ...
winget install -e --id Microsoft.VCRedist.2015+.x64 --accept-package-agreements --accept-source-agreements
"%VPY%" -c "import numpy, cv2, onnxruntime" >nul 2>&1
if not errorlevel 1 goto :visionok
:visionfail
echo  WARNING: the face recognition packages do not work yet. This is the error:
"%VPY%" -c "import numpy, cv2, onnxruntime"
echo  The app opens, but recognition stays unavailable. Fix: backend\.venv\Scripts\python.exe -m pip install --force-reinstall -r backend\requirements.txt
goto :visiondone
:visionok
echo  [3/5] Face recognition packages: OK
:visiondone

rem ---------------------------------------------------------------- 4. settings file
if exist ".env" goto :envok
if not exist ".env.example" goto :noenvexample
copy ".env.example" ".env" >nul
if errorlevel 1 goto :noenvexample
echo  [4/5] Created backend\.env from .env.example
goto :envdone
:envok
echo  [4/5] Settings file: backend\.env
:envdone

rem first start: a few questions instead of editing backend\.env (all optional)
"%VPY%" scripts\setup_wizard.py --check >nul 2>&1
if errorlevel 1 "%VPY%" scripts\setup_wizard.py

rem face models (about 280 MB, once): checked in the folder the app uses (SHS_MODELS_DIR, default models\buffalo_l)
rem against the official sizes and SHA-256. Missing, incomplete or damaged files are downloaded again.
"%VPY%" scripts\download_models.py --check >nul 2>&1
if not errorlevel 1 goto :modelsok
echo.
echo  Face models are missing or damaged. Downloading the official InsightFace buffalo_l models (about 280 MB) ...
"%VPY%" scripts\download_models.py
if not errorlevel 1 goto :modelsok
echo  The model download did not work. Recognition stays unavailable until it does; the rest of the app works.
echo  Download buffalo_l.zip in a browser and run:  backend\.venv\Scripts\python.exe scripts\download_models.py --zip ^<path^>
goto :modelsdone
:modelsok
rem loads both models and runs them once: recognition shows as available only when this passes
"%VPY%" scripts\verify_models.py
if errorlevel 1 echo  Face recognition will show as unavailable until the problem above is fixed. The rest of the app works.
:modelsdone

rem WhatsApp alerts: the bridge (whatsapp_bridge, Node.js) is installed once. Without Node.js only WhatsApp is missing.
if exist "whatsapp_bridge\node_modules\whatsapp-web.js" goto :waok
where node >nul 2>&1
if errorlevel 1 (
  echo.
  echo  WhatsApp alerts need Node.js 18 or newer. Install it with:  winget install OpenJS.NodeJS.LTS
  echo  then close this window and run start-windows.bat again. SMS and everything else work without it.
  goto :wadone
)
echo.
echo  Installing the WhatsApp bridge (whatsapp-web.js, first start only, needs internet, a few minutes) ...
pushd whatsapp_bridge
call npm install --no-audit --no-fund
popd
if not exist "whatsapp_bridge\node_modules\whatsapp-web.js" echo  The WhatsApp bridge did not install. Run "npm install" in backend\whatsapp_bridge to see why.
goto :wadone
:waok
echo  WhatsApp bridge: installed
:wadone
rem approval links from anywhere (SHS_TUNNEL=quick in backend\.env) need cloudflared
findstr /r /i /c:"^ *SHS_TUNNEL *= *quick" .env >nul 2>&1
if errorlevel 1 goto :tunneldone
where cloudflared >nul 2>&1
if errorlevel 1 echo  SHS_TUNNEL=quick needs cloudflared:  winget install --id Cloudflare.cloudflared   (then run this again)
:tunneldone

rem address from backend\.env (SHS_PORT, SHS_BIND_HOST, HTTPS when SHS_SSL_CERTFILE is set), default http://127.0.0.1:8000
for /f "delims=" %%u in ('"%VPY%" scripts\local_app.py url 2^>nul') do set "URL=%%u"

rem ---------------------------------------------------------------- 5. checks, then start
echo.
echo  Configuration check (an ERROR about face models only means recognition is not set up yet):
"%VPY%" scripts\check_config.py
echo.

"%VPY%" scripts\local_app.py status >nul 2>&1
if not errorlevel 1 goto :running
if errorlevel 2 goto :portother

echo  [5/5] Starting the backend at %URL%
echo        The app opens in your browser in a few seconds. Keep this window open.
echo        To stop the backend: press Ctrl+C here, close this window, or run stop-windows.bat.
echo.
rem open the browser only when the backend really answers (up to 90 s, e.g. while face models load)
start "" /min "%VPY%" scripts\open_when_ready.py %URL% 90
"%VPY%" scripts\serve.py
echo.
echo  The backend has stopped. If you did not stop it yourself, the lines above say why.
goto :end

rem ---------------------------------------------------------------- helpers
:findpython
for %%f in ("%LOCALAPPDATA%\Programs\Python\Python311\python.exe" "%ProgramFiles%\Python311\python.exe" "%LOCALAPPDATA%\Programs\Python\Launcher\py.exe") do (
  if not defined PY if exist %%f (
    if /I "%%~nxf"=="py.exe" (%%f -3.11 -c "import sys" >nul 2>&1 && set "PY="%%~f" -3.11") else (set "PY="%%~f"")
  )
)
exit /b 0

rem ---------------------------------------------------------------- messages
:running
echo  Smart Home Security is already running (another window). Opening %URL% - no second copy is started.
start "" %URL%
goto :end
:portother
echo  ERROR: the address %URL% is used by another program, not by Smart Home Security.
echo  Close that program, or put SHS_PORT=8001 in backend\.env, then start this file again.
goto :end

:nopython
echo  ERROR: Python 3.11 was not found.
echo  Install "Python 3.11 (64-bit)" from https://www.python.org/downloads/windows/
echo  and tick "Add python.exe to PATH" in the installer. Then start this file again.
goto :end

:novenv
echo  ERROR: could not create backend\.venv. Delete the backend\.venv folder if it exists and try again.
goto :end

:nopackages
echo  ERROR: the packages could not be installed. Check the internet connection and the messages above,
echo  then start this file again.
goto :end

:noenvexample
echo  ERROR: backend\.env.example is missing, so backend\.env could not be created. Extract the project again.
goto :end

:nofolder
echo  ERROR: the backend folder was not found next to this file. Keep start-windows.bat in the project folder
echo  (the folder that contains "backend" and "frontend").
goto :end

:end
echo.
pause
endlocal
