#!/bin/bash

# Start Development Servers - Frontend and Backend Together
# Run with: ./start_dev.sh

# Get the script's directory
SCRIPT_DIR="$( cd "$( dirname "${BASH_SOURCE[0]}" )" && pwd )"

echo "🚀 Starting Development Servers..."
echo "================================"
echo "Working directory: $SCRIPT_DIR"
echo ""

# Kill any existing processes on ports 8000 and 8080
echo "📋 Cleaning up existing processes..."
lsof -ti:8000 | xargs kill -9 2>/dev/null || true
lsof -ti:8080 | xargs kill -9 2>/dev/null || true

echo "✅ Ports cleared"
echo ""

# Verify Python is available
if ! command -v python3 &> /dev/null; then
    echo "❌ Error: python3 not found"
    exit 1
fi

# Verify npm is available
if ! command -v npm &> /dev/null; then
    echo "❌ Error: npm not found"
    exit 1
fi

# Check if Backend directory exists
if [ ! -d "$SCRIPT_DIR/Backend" ]; then
    echo "❌ Error: Backend directory not found at $SCRIPT_DIR/Backend"
    exit 1
fi

# Check if Frontend directory exists
if [ ! -d "$SCRIPT_DIR/Frontend/Test1" ]; then
    echo "❌ Error: Frontend directory not found at $SCRIPT_DIR/Frontend/Test1"
    exit 1
fi

# Start backend in the background with output redirection
echo "🔧 Starting Django Backend on port 8000..."
cd "$SCRIPT_DIR/Backend"

# Create log file for backend
BACKEND_LOG="$SCRIPT_DIR/backend.log"
echo "Backend log: $BACKEND_LOG"

python3 manage.py runserver 8000 > "$BACKEND_LOG" 2>&1 &
BACKEND_PID=$!

# Check if backend started successfully
sleep 2
if ! ps -p $BACKEND_PID > /dev/null; then
    echo "❌ Backend failed to start. Check log:"
    tail -20 "$BACKEND_LOG"
    exit 1
fi

echo "✅ Backend started (PID: $BACKEND_PID)"
echo ""

# Start frontend in the background
echo "⚛️  Starting React Frontend on port 8080..."
cd "$SCRIPT_DIR/Frontend/Test1"

# Create log file for frontend
FRONTEND_LOG="$SCRIPT_DIR/frontend.log"
echo "Frontend log: $FRONTEND_LOG"

npm run dev > "$FRONTEND_LOG" 2>&1 &
FRONTEND_PID=$!

# Check if frontend started successfully
sleep 3
if ! ps -p $FRONTEND_PID > /dev/null; then
    echo "❌ Frontend failed to start. Check log:"
    tail -20 "$FRONTEND_LOG"
    kill $BACKEND_PID 2>/dev/null
    exit 1
fi

echo "✅ Frontend started (PID: $FRONTEND_PID)"
echo ""

# Wait a bit more for servers to fully initialize
sleep 2

echo ""
echo "🎉 DEVELOPMENT SERVERS RUNNING!"
echo "================================"
echo ""
echo "📱 Frontend: http://localhost:8080"
echo "🔧 Backend:  http://localhost:8000"
echo "   API:      http://localhost:8000/api/"
echo ""
echo "📋 Processes:"
echo "   Backend PID:  $BACKEND_PID"
echo "   Frontend PID: $FRONTEND_PID"
echo ""
echo "📝 Logs:"
echo "   tail -f $BACKEND_LOG"
echo "   tail -f $FRONTEND_LOG"
echo ""
echo "🛑 To stop: Press Ctrl+C"
echo "================================"
echo ""

# Function to cleanup when script is terminated
cleanup() {
    echo ""
    echo "🛑 Stopping servers..."
    
    kill $BACKEND_PID 2>/dev/null
    kill $FRONTEND_PID 2>/dev/null
    
    lsof -ti:8000 | xargs kill -9 2>/dev/null || true
    lsof -ti:8080 | xargs kill -9 2>/dev/null || true
    
    echo "✅ All servers stopped"
    exit 0
}

trap cleanup SIGINT SIGTERM

# Monitor both processes
while true; do
    if ! ps -p $BACKEND_PID > /dev/null 2>&1; then
        echo "⚠️  Backend process died!"
        tail -10 "$BACKEND_LOG"
        cleanup
    fi
    
    if ! ps -p $FRONTEND_PID > /dev/null 2>&1; then
        echo "⚠️  Frontend process died!"
        tail -10 "$FRONTEND_LOG"
        cleanup
    fi
    
    sleep 2
done
