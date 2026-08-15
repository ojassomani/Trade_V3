#!/bin/bash
# Run the v2 data processing pipeline

# Get the directory where this script is located
SCRIPT_DIR="$( cd "$( dirname "${BASH_SOURCE[0]}" )" && pwd )"

# Change to the v2 directory
cd "$SCRIPT_DIR"

echo "Running Stock Market Data Processing Pipeline v2.0..."
echo "Working directory: $PWD"
echo ""

# Check if Python is available
if command -v python3 &> /dev/null; then
    python3 "New v2.py" "$@"
elif command -v python &> /dev/null; then
    python "New v2.py" "$@"
else
    echo "Error: Python is not installed or not in PATH"
    exit 1
fi

echo ""
echo "Done!"
