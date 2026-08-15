@echo off
REM Quick Start Script for Trading Dashboard (Windows)

echo.
echo 🚀 Trading Dashboard - Quick Start (Windows)
echo ============================================
echo.

REM Get the script directory
for %%A in ("%~dp0.") do set "SCRIPT_DIR=%%~fA"

echo Step 1: Backend Setup
cd /d "%SCRIPT_DIR%\Backend"

if not exist "venv" (
    echo Creating virtual environment...
    python -m venv venv
)

echo Activating virtual environment...
call venv\Scripts\activate.bat

echo Installing dependencies...
pip install -q -r requirements.txt 2>nul || (
    echo Warning: requirements.txt not found
)

echo Running migrations...
python manage.py migrate --noinput 2>nul || (
    echo Warning: Migration skipped
)

echo.
echo Step 2: Frontend Setup
cd /d "%SCRIPT_DIR%\Frontend\Test1"

if not exist "node_modules" (
    echo Installing Node dependencies...
    call npm install -q
)

echo.
echo Step 3: Data Folder Verification
set STRATERGY_DIR=%SCRIPT_DIR%\Stratergy

setlocal enabledelayedexpansion
for %%F in (
    "File"
    "Combined Data"
    "Individual Stock Data"
    "ProcessedData"
    "dashboard_data"
    "Combined_Dashboard"
    "ETF_Dashboard"
    "Delivery Volume Dashboard"
    "All Market"
    "All Market Processed"
    "Wishlist_Dashboard"
    "NIFTY"
) do (
    if not exist "!STRATERGY_DIR!\%%F" (
        mkdir "!STRATERGY_DIR!\%%F"
    )
)

echo.
echo ✅ Setup Complete!
echo.
echo To start development:
echo.
echo Backend (Command Prompt 1):
echo   cd Backend
echo   venv\Scripts\activate.bat
echo   python manage.py runserver
echo.
echo Frontend (Command Prompt 2):
echo   cd Frontend\Test1
echo   npm run dev
echo.
echo Then open http://localhost:5173 in your browser
echo.
echo To process data:
echo   curl -X POST http://localhost:8000/api/process-data/
echo.
pause
