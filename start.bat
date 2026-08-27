@echo off
setlocal EnableDelayedExpansion

REM ============================================================
REM  ByteFlow - Easy Startup Script (Windows)
REM ============================================================
REM  Starts the ByteFlow Farm Operations ^& Activity Management
REM  Platform. The NestJS backend serves both the API (/api)
REM  and the static frontend from a single port.
REM
REM  Usage:
REM    start.bat          Start the platform
REM    start.bat stop     Stop the running instance
REM    start.bat --help   Show this help
REM
REM  Environment overrides:
REM    set PORT=3100 ^&^& start.bat   Force a specific port
REM ============================================================

set "ROOT_DIR=%~dp0"
if "%ROOT_DIR:~-1%"=="\" set "ROOT_DIR=%ROOT_DIR:~0,-1%"
set "BACKEND_DIR=%ROOT_DIR%\backend"

if not defined PORT set "PORT=8000"
set "MAX_PORT_ATTEMPTS=20"
set "PREFERRED_PORT=%PORT%"

set "RUN_DIR=%ROOT_DIR%\.run"
set "PID_FILE=%RUN_DIR%\app.pid"
set "LOG_FILE=%RUN_DIR%\app.log"

where node >nul 2>&1
if errorlevel 1 (
    echo [ERROR] 'node' is required but was not found on PATH.
    exit /b 1
)
where npm >nul 2>&1
if errorlevel 1 (
    echo [ERROR] 'npm' is required but was not found on PATH.
    exit /b 1
)

REM --- helpers ---------------------------------------------------------

:log
    echo [byteflow] %~1
    goto :eof

:warn
    echo [byteflow] %~1
    goto :eof

:need_cmd
    where %~1 >nul 2>&1
    if errorlevel 1 (
        echo Error: '%~1' is required but was not found on PATH. 1>&2
        exit /b 1
    )
    goto :eof

:port_in_use
    REM Returns 0 (true) if port is busy, 1 (false) if free.
    powershell -NoProfile -Command ^
        "$ErrorActionPreference='SilentlyContinue'; $l = [System.Net.Sockets.TcpListener]::new([System.Net.IPAddress]::Loopback, %~1); try { $l.Start(); $l.Stop(); exit 1 } catch { exit 0 }"
    if errorlevel 1 (
        REM PowerShell exited 1 = port free
        exit /b 1
    ) else (
        exit /b 0
    )

:pick_free_port
    set "port=%PREFERRED_PORT%"
    set /a i=0
    :pick_loop
    if !i! geq %MAX_PORT_ATTEMPTS% (
        echo Error: no free port found between %PREFERRED_PORT% and !port! 1>&2
        exit /b 1
    )
    call :port_in_use !port!
    if errorlevel 1 (
        echo !port!
        exit /b 0
    )
    echo [byteflow] Port !port! is busy, trying !port! ... 1>&2
    set /a port=!port!+1
    set /a i=!i!+1
    goto :pick_loop

:stop_app
    if exist "%PID_FILE%" (
        for /f "usebackq tokens=*" %%P in ("%PID_FILE%") do set "RUNNING_PID=%%P"
        REM taskkill /F /T terminates the process tree by PID
        taskkill /F /T /PID !RUNNING_PID! >nul 2>&1
        del /f /q "%PID_FILE%" >nul 2>&1
    ) else (
        REM Fallback: kill anything listening on PREFERRED_PORT
        for /f "tokens=5" %%P in ('netstat -aon ^| findstr ":%PREFERRED_PORT% " ^| findstr "LISTENING"') do (
            taskkill /F /PID %%P >nul 2>&1
        )
    )
    echo [byteflow] ByteFlow stopped.
    exit /b 0

:wait_ready
    set "port=%~1"
    set "attempts=0"
    :wait_loop
    set /a attempts=!attempts!+1
    if !attempts! geq 90 (
        echo Error: ByteFlow did not start in time. Check %LOG_FILE% 1>&2
        exit /b 1
    )
    powershell -NoProfile -Command ^
        "try { (Invoke-WebRequest -UseBasicParsing -TimeoutSec 2 -Uri 'http://localhost:%port%/global/index.html').StatusCode } catch { $null }" >nul 2>&1
    if not errorlevel 1 goto :eof
    REM Check if process is still alive
    if not exist "%PID_FILE%" (
        echo Error: ByteFlow process died. Check %LOG_FILE% 1>&2
        exit /b 1
    )
    timeout /t 1 /nobreak >nul
    goto :wait_loop

:start_app
    if exist "%PID_FILE%" (
        for /f "usebackq tokens=*" %%P in ("%PID_FILE%") do (
            tasklist /FI "PID eq %%P" 2>nul | findstr "%%P" >nul
            if not errorlevel 1 (
                echo [byteflow] ByteFlow is already running (pid %%P).
                exit /b 0
            )
        )
    )

    if not exist "%BACKEND_DIR%\node_modules" (
        echo [byteflow] Installing backend dependencies (first run, may take a minute)...
        pushd "%BACKEND_DIR%"
        call npm install
        popd
    )

    if not exist "%RUN_DIR%" mkdir "%RUN_DIR%"

    call :pick_free_port
    set "port=!errorlevel!"
    REM pick_free_port echoes the port and returns 0; re-derive by re-calling cleanly
    set "port="

    for /f "delims=" %%P in ('call :pick_free_port') do set "port=%%P"
    if "%port%"=="" (
        echo Error: could not pick a free port. 1>&2
        exit /b 1
    )

    echo [byteflow] Starting ByteFlow on port %port% ...
    pushd "%BACKEND_DIR%"
    set "PORT=%port%"
    start /b "" cmd /c "set PORT=%port% && npm run start:dev > "%LOG_FILE%" 2>&1"
    for /f "tokens=2" %%P in ('tasklist /FI "IMAGENAME eq node.exe" /FO LIST ^| findstr /C:"PID:"') do set "NEW_PID=%%P"
    popd

    if "%NEW_PID%"=="" (
        REM Fallback: try to read first node PID via wmic
        for /f "tokens=2 delims=," %%P in ('wmic process where "name='node.exe'" get processid^,commandline /format:csv 2^>nul ^| findstr /N "^" ^| findstr /B "1:"') do set "NEW_PID=%%P"
    )
    echo %NEW_PID%> "%PID_FILE%"

    call :wait_ready %port%

    echo [byteflow] ByteFlow is running!
    echo.
    echo   ============================================================
    echo    Frontend port: %port%
    echo    Open the app : http://localhost:%port%/global/index.html
    echo    API          : http://localhost:%port%/api
    echo    Swagger docs : http://localhost:%port%/api/docs
    echo.
    echo    Demo accounts (seeded by the backend)
    echo    -------------------------------------
    echo    Superuser : admin@farmops.com       / admin123
    echo    Supervisor: supervisor@farmops.com  / super123
    echo    Farmer    : farmer@farmops.com      / farmer123
    echo    Worker    : phone 9876543213        / worker123
    echo.
    echo    Close this window or press Ctrl+C to stop.
    echo   ============================================================
    exit /b 0

REM --- argument parsing ------------------------------------------------

if /i "%~1"=="stop"  goto :stop_app
if /i "%~1"=="-h"     goto :show_help
if /i "%~1"=="--help" goto :show_help

if not "%~1"=="" (
    if not /i "%~1"=="stop" (
        echo Unknown option: %~1 (use --help for usage) 1>&2
        exit /b 1
    )
)

:show_help
    echo ByteFlow - Easy Startup Script
    echo.
    echo Usage:
    echo   start.bat          Start the platform
    echo   start.bat stop     Stop the running instance
    echo   start.bat --help   Show this help
    echo.
    echo Environment overrides:
    echo   set PORT=3100 ^&^& start.bat   Force a specific port
    exit /b 0

:do_start
    call :start_app
    if errorlevel 1 exit /b 1
    echo Press Ctrl+C to stop. Logs: %LOG_FILE%
    echo.
    REM Tail the log in the foreground so the window stays open
    powershell -NoProfile -Command "Get-Content -Path '%LOG_FILE%' -Wait"
    exit /b 0

call :do_start
endlocal
