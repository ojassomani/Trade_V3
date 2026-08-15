@echo off
REM Start both Backend and Frontend servers for Trading Dashboard (Windows)
REM Run this from: E:\Trade_V1 copy\

echo.
echo ================================================
echo    TradeV1 Dashboard - Starting Servers
echo ================================================
echo.

REM Get the script directory
for %%A in ("%~dp0.") do set "SCRIPT_DIR=%%~fA"

echo Script directory: %SCRIPT_DIR%
echo.

REM Start Backend Server in a new window
echo Starting Backend Server...
start "TradeV1 Backend" cmd /k "cd /d "%SCRIPT_DIR%\Backend" && python manage.py runserver 0.0.0.0:8000"

REM Wait a moment for backend to start
timeout /t 3 /nobreak > nul

REM Start Frontend Server in a new window
echo Starting Frontend Server...
start "TradeV1 Frontend" cmd /k "cd /d "%SCRIPT_DIR%\Frontend\Test1" && npm run dev"

echo.
echo ================================================
echo    Servers Starting...
echo ================================================
echo.
echo Backend:  http://localhost:8000
echo Frontend: http://localhost:8080 (or next available port)
echo.
echo Both servers are running in separate windows.
echo Close those windows to stop the servers.
echo.

REM Wait a bit then open the browser
timeout /t 5 /nobreak > nul
start http://localhost:8080

echo Press any key to exit this window...
pause > nul
