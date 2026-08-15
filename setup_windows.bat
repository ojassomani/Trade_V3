@echo off
REM Windows Setup Script for Trading Dashboard
REM Run this FIRST when setting up on a new Windows machine
REM Expected folder location: E:\Trade_V1 copy\

echo.
echo ================================================
echo    TradeV1 Dashboard - Windows Setup
echo ================================================
echo.

REM Get the script directory
for %%A in ("%~dp0.") do set "SCRIPT_DIR=%%~fA"

echo Script directory: %SCRIPT_DIR%
echo.

REM Check if Python is installed
where python >nul 2>&1
if %ERRORLEVEL% neq 0 (
    echo ERROR: Python is not installed or not in PATH
    echo Please install Python 3.10+ from https://www.python.org/downloads/
    echo Make sure to check "Add Python to PATH" during installation
    pause
    exit /b 1
)

echo Python found:
python --version
echo.

REM Check if Node.js is installed
where node >nul 2>&1
if %ERRORLEVEL% neq 0 (
    echo ERROR: Node.js is not installed or not in PATH
    echo Please install Node.js 18+ from https://nodejs.org/
    pause
    exit /b 1
)

echo Node.js found:
node --version
echo.

echo ================================================
echo    Step 1: Backend Setup
echo ================================================
echo.

cd /d "%SCRIPT_DIR%\Backend"

REM Create virtual environment if it doesn't exist
if not exist "venv" (
    echo Creating Python virtual environment...
    python -m venv venv
    if %ERRORLEVEL% neq 0 (
        echo ERROR: Failed to create virtual environment
        pause
        exit /b 1
    )
) else (
    echo Virtual environment already exists.
)

echo Activating virtual environment...
call venv\Scripts\activate.bat

echo Installing Python dependencies...
pip install -r requirements.txt
if %ERRORLEVEL% neq 0 (
    echo WARNING: Some dependencies may have failed to install
)

echo Running database migrations...
python manage.py migrate --noinput
if %ERRORLEVEL% neq 0 (
    echo WARNING: Migrations may have issues
)

echo.
echo ================================================
echo    Step 2: Frontend Setup
echo ================================================
echo.

cd /d "%SCRIPT_DIR%\Frontend\Test1"

REM Install node modules if they don't exist
if not exist "node_modules" (
    echo Installing Node.js dependencies (this may take a few minutes)...
    call npm install
    if %ERRORLEVEL% neq 0 (
        echo ERROR: npm install failed
        pause
        exit /b 1
    )
) else (
    echo Node modules already installed.
)

echo.
echo ================================================
echo    Step 3: Verify v2 Data Folders
echo ================================================
echo.

cd /d "%SCRIPT_DIR%\v2"

REM Create necessary folders if they don't exist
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
    "Custom_Lists"
) do (
    if not exist "%%~F" (
        mkdir "%%~F"
        echo Created folder: %%~F
    )
)

echo.
echo ================================================
echo    Setup Complete!
echo ================================================
echo.
echo To start the servers, run: start_servers.bat
echo.
echo Or manually:
echo.
echo   Backend (Terminal 1):
echo     cd Backend
echo     venv\Scripts\activate
echo     python manage.py runserver
echo.
echo   Frontend (Terminal 2):
echo     cd Frontend\Test1
echo     npm run dev
echo.
echo Then open http://localhost:8080 in your browser
echo.
echo To process new stock data, place CSV files in v2\File\ folder
echo and run: cd v2 ^& python "New v2.py"
echo.
pause
