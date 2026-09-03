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
    netstat -ano | findstr /r /c:":%~1 .*LISTENING" >nul 2>&1
    if errorlevel 1 (
        exit /b 1
    ) else (
        exit /b 0
    )

:find_free_port
    set "FREE_PORT=%PREFERRED_PORT%"
    set /a i=0
    :pick_loop
    if !i! geq %MAX_PORT_ATTEMPTS% (
        echo Error: no free port found between %PREFERRED_PORT% and !FREE_PORT! 1>&2
        exit /b 1
    )
    call :port_in_use !FREE_PORT!
    if errorlevel 1 (
        exit /b 0
    )
    echo [byteflow] Port !FREE_PORT! is busy, trying !FREE_PORT! ... 1>&2
    set /a FREE_PORT=!FREE_PORT!+1
    set /a i=!i!+1
    goto :pick_loop

:stop_app
    if exist "%PID_FILE%" (
        for /f "usebackq tokens=*" %%P in ("%PID_FILE%") do set "RUNNING_PID=%%P"
        if defined RUNNING_PID taskkill /F /T /PID !RUNNING_PID! >nul 2>&1
        del /f /q "%PID_FILE%" >nul 2>&1
    )
    REM Also clean up any lingering processes on PREFERRED_PORT
    for /f "tokens=5" %%P in ('netstat -aon ^| findstr /r /c:":%PREFERRED_PORT% .*LISTENING"') do (
        taskkill /F /PID %%P >nul 2>&1
    )
    echo [byteflow] ByteFlow stopped.
    exit /b 0

:wait_ready
    set "port=%~1"
    set "attempts=0"
    :wait_loop
    set /a attempts=!attempts!+1
    if !attempts! geq 60 (
        echo Error: ByteFlow did not start in time. Check %LOG_FILE% 1>&2
        exit /b 1
    )
    curl.exe -sf -o NUL "http://localhost:%port%/global/index.html" >nul 2>&1
    if not errorlevel 1 goto :eof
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

    call :find_free_port
    if errorlevel 1 exit /b 1
    set "port=%FREE_PORT%"

    echo [byteflow] Starting ByteFlow on port %port% ...
    pushd "%BACKEND_DIR%"
    set "PORT=%port%"
    start /b "" cmd /c "set PORT=%port% && npm run start:dev > "%LOG_FILE%" 2>&1"
    popd

    call :wait_ready %port%

    REM Record actual listening PID
    for /f "tokens=5" %%P in ('netstat -aon ^| findstr /r /c:":%port% .*LISTENING"') do set "NEW_PID=%%P"
    if defined NEW_PID echo %NEW_PID%> "%PID_FILE%"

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
