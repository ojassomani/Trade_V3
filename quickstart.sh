#!/bin/bash

# Quick Start Script for Trading Dashboard

set -e

echo "🚀 Trading Dashboard - Quick Start"
echo "=================================="
echo ""

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Color

# Get the script directory
SCRIPT_DIR="$( cd "$( dirname "${BASH_SOURCE[0]}" )" && pwd )"

echo -e "${YELLOW}Step 1: Backend Setup${NC}"
cd "$SCRIPT_DIR/Backend"

if [ ! -d "venv" ]; then
    echo "Creating virtual environment..."
    python3 -m venv venv
fi

echo "Activating virtual environment..."
source venv/bin/activate || . venv/Scripts/activate

echo "Installing dependencies..."
pip install -q -r requirements.txt 2>/dev/null || echo "⚠️  No requirements.txt found"

echo "Running migrations..."
python manage.py migrate --noinput 2>/dev/null || echo "⚠️  Migration skipped"

echo -e "${GREEN}✅ Backend ready!${NC}"
echo ""

echo -e "${YELLOW}Step 2: Frontend Setup${NC}"
cd "$SCRIPT_DIR/Frontend/Test1"

if [ ! -d "node_modules" ]; then
    echo "Installing Node dependencies..."
    npm install -q
fi

echo -e "${GREEN}✅ Frontend ready!${NC}"
echo ""

echo -e "${YELLOW}Step 3: Data Folder Verification${NC}"
STRATERGY_DIR="$SCRIPT_DIR/Stratergy"

folders=(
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
)

for folder in "${folders[@]}"; do
    mkdir -p "$STRATERGY_DIR/$folder"
done

echo -e "${GREEN}✅ All folders verified!${NC}"
echo ""

echo -e "${YELLOW}Setup Complete!${NC}"
echo ""
echo "To start development:"
echo ""
echo -e "${GREEN}Backend (Terminal 1):${NC}"
echo "  cd Backend"
echo "  source venv/bin/activate  # on Windows: venv\\Scripts\\activate"
echo "  python manage.py runserver"
echo ""
echo -e "${GREEN}Frontend (Terminal 2):${NC}"
echo "  cd Frontend/Test1"
echo "  npm run dev"
echo ""
echo "Then open http://localhost:5173 in your browser"
echo ""
echo -e "${YELLOW}To process data:${NC}"
echo "  curl -X POST http://localhost:8000/api/process-data/"
echo ""
