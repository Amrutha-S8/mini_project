@echo off
setlocal enabledelayedexpansion
set "ROOT=%~dp0"
if "%ROOT:~-1%"=="\" set "ROOT=%ROOT:~0,-1%"
set "PID_FILE=%TEMP%\shs_remote_demo.pids"

echo ============================================================
echo   Smart Home Security - Free Remote Access Demo Launcher
echo ============================================================
echo.
echo [1/4] Stopping any previous demo processes (if running)...
if exist "%PID_FILE%" (
    for /f "usebackq delims=" %%P in ("%PID_FILE%") do (
        taskkill /F /T /PID %%P >nul 2>&1
    )
    del /q "%PID_FILE%" >nul 2>&1
)

echo [2/4] Starting React frontend + API/WebSocket proxy on http://127.0.0.1:5173 ...
for /f "delims=" %%P in ('powershell -NoProfile -Command "$p = Start-Process -FilePath 'cmd.exe' -ArgumentList '/c','cd /d \"%ROOT%\\frontend\" && bun run scripts/serve.ts 5173' -PassThru -WindowStyle Minimized; Write-Output $p.Id"') do set "FE_PID=%%P"
echo %FE_PID%>"%PID_FILE%"

echo [3/4] Starting FastAPI backend on loopback http://127.0.0.1:8000 (tunnel target port 5173)...
for /f "delims=" %%P in ('powershell -NoProfile -Command "$env:SHS_TUNNEL='quick'; $env:SHS_TUNNEL_TARGET_PORT='5173'; $p = Start-Process -FilePath 'python' -ArgumentList '-m','uvicorn','app.main:app','--host','127.0.0.1','--port','8000' -WorkingDirectory '%ROOT%\\backend' -PassThru -WindowStyle Minimized; Write-Output $p.Id"') do set "BE_PID=%%P"
echo %BE_PID%>>"%PID_FILE%"

echo [4/4] Waiting for backend, WhatsApp bridge, and free HTTPS tunnel...
powershell -NoProfile -Command "for ($i=0; $i -lt 45; $i++) { try { $nc = Invoke-RestMethod 'http://127.0.0.1:8000/api/notifications/config' -TimeoutSec 2; if ($nc.public.url) { $h = ([Uri]$nc.public.url).Host; try { $null = [System.Net.Dns]::GetHostAddresses($h); Write-Output ('';'--- SERVICE STATUS ---'); Write-Output ('Frontend proxy : http://127.0.0.1:5173'); Write-Output ('Backend (local): http://127.0.0.1:8000 (not exposed externally)'); Write-Output ('WhatsApp bridge: ' + $nc.whatsapp.state + ' (private loopback)'); Write-Output ('Public HTTPS   : ' + $nc.public.url); exit 0 } catch {} } } catch {}; Start-Sleep -Seconds 2 }; Write-Output 'Timed out waiting for resolving public tunnel URL; check backend logs.'; exit 1"

echo.
echo Press Ctrl+C or run stop_remote_demo.bat when finished. Keep this window open during the demo.
:loop
timeout /t 10 /nobreak >nul
goto loop
