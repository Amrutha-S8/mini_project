@echo off
setlocal
set "PID_FILE=%TEMP%\shs_remote_demo.pids"

echo Stopping Smart Home Security remote demo processes...
if not exist "%PID_FILE%" (
    echo No active remote demo PID file found (%PID_FILE%). Nothing to stop.
    exit /b 0
)

for /f "usebackq delims=" %%P in ("%PID_FILE%") do (
    taskkill /F /T /PID %%P >nul 2>&1
)
del /q "%PID_FILE%" >nul 2>&1
echo Stopped remote demo frontend, backend, WhatsApp bridge, and tunnel cleanly (existing sessions preserved).
