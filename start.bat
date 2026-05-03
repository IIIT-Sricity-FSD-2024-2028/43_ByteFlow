@echo off
REM ByteFlow Startup Script for Windows
REM This script starts both the NestJS backend and the Python frontend server.

echo.
echo ========================================
echo   ByteFlow Farm Management Platform
echo ========================================
echo.

REM Check for Node.js
where node >nul 2>nul
if %errorlevel% neq 0 (
    echo [ERROR] Node.js is not installed or not in PATH.
    echo Please install Node.js from https://nodejs.org/
    pause
    exit /b 1
)

REM Check for Python
where python >nul 2>nul
if %errorlevel% neq 0 (
    where python3 >nul 2>nul
    if %errorlevel% neq 0 (
        echo [ERROR] Python is not installed or not in PATH.
        echo Please install Python from https://www.python.org/
        pause
        exit /b 1
    )
    set PYTHON=python3
) else (
    set PYTHON=python
)

echo [INFO] Starting services...

REM Start Backend
echo.
echo [1/2] Starting Backend API (NestJS on port 3000)...
cd backend
if not exist "node_modules" (
    echo        Installing backend dependencies...
    call npm install --silent
)
start "ByteFlow Backend" cmd /k "npm start"
cd ..

REM Wait a moment for backend to start
timeout /t 2 /nobreak >nul

REM Start Frontend
echo [2/2] Starting Frontend Server on port 8080...
cd frontend
start "ByteFlow Frontend" cmd /k "%PYTHON% -m http.server 8080"
cd ..

echo.
echo ========================================
echo   System is up and running!
echo ========================================
echo.
echo   - Frontend:     http://localhost:8080/getting-started/index.html
echo   - Backend API:  http://localhost:3000/api
echo   - Swagger:     http://localhost:3000/api/docs
echo.
echo   Logs: backend.log and frontend.log
echo.
echo   Press any key to exit (services will keep running)...
echo ========================================

pause >nul