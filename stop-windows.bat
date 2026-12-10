@echo off
rem Smart Home Security - stop the backend (double-click this file). Stops only this app's server: the process that
rem listens on the app's port AND answers /api/health as Smart Home Security. Nothing else is touched. Data is kept.
setlocal EnableExtensions
title Smart Home Security - stop
cd /d "%~dp0backend" || goto :nofolder
set "VPY=%CD%\.venv\Scripts\python.exe"
if not exist "%VPY%" goto :notrunning

for /f "delims=" %%u in ('"%VPY%" scripts\local_app.py url 2^>nul') do set "URL=%%u"
set "PID="
for /f "delims=" %%p in ('"%VPY%" scripts\local_app.py pid 2^>nul') do set "PID=%%p"
if not defined PID goto :notrunning

echo  Stopping Smart Home Security at %URL% (process %PID%) ...
rem a normal stop first (the database is closed cleanly); forced only if it is still running after 10 s
taskkill /PID %PID% >nul 2>&1
rem a console program usually refuses a normal close request: then stop it at once (SQLite keeps the data safe)
if errorlevel 1 goto :force
for /l %%i in (1,1,10) do (
  "%VPY%" scripts\local_app.py status >nul 2>&1
  if errorlevel 1 goto :stopped
  timeout /t 1 /nobreak >nul
)
:force
taskkill /PID %PID% /T /F >nul 2>&1
timeout /t 1 /nobreak >nul
:stopped
"%VPY%" scripts\local_app.py status >nul 2>&1
if not errorlevel 1 (
  echo  ERROR: the backend is still running. Close its window "Smart Home Security - backend" instead.
  goto :end
)
echo  Stopped. The backend window can be closed; start it again with start-windows.bat.
goto :end

:notrunning
echo  Smart Home Security is not running. Nothing to stop.
goto :end

:nofolder
echo  ERROR: the backend folder was not found next to this file.
goto :end

:end
echo.
pause
endlocal
