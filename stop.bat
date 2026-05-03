@echo off
REM ByteFlow Stop Script for Windows
REM This script stops the backend and frontend servers.

echo.
echo [INFO] Stopping ByteFlow services...

REM Kill Node.js processes (backend)
for /f "tokens=5" %%a in ('netstat -ano ^| findstr ":3000" ^| findstr "LISTENING"') do (
    echo [STOP] Killing backend process on port 3000 (PID: %%a)
    taskkill /f /pid %%a >nul 2>nul
)

REM Kill Python HTTP server processes (frontend)
for /f "tokens=5" %%a in ('netstat -ano ^| findstr ":8080" ^| findstr "LISTENING"') do (
    echo [STOP] Killing frontend process on port 8080 (PID: %%a)
    taskkill /f /pid %%a >nul 2>nul
)

REM Also try killing by process name
taskkill /f /im node.exe >nul 2>nul
taskkill /f /im python.exe >nul 2>nul

echo.
echo [DONE] ByteFlow services stopped.
echo.
pause