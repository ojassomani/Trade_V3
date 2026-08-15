#!/bin/bash

# Start Development Servers - Frontend and Backend Together
# Double-click this file to run in Terminal

# Get the script's directory
SCRIPT_DIR="$( cd "$( dirname "${BASH_SOURCE[0]}" )" && pwd )"

echo "🚀 Starting Development Servers..."
echo "================================"
echo "Working directory: $SCRIPT_DIR"
echo ""

# Kill any existing processes on ports 8000 and 8081
echo "📋 Cleaning up existing processes..."
lsof -ti:8000 | xargs kill -9 2>/dev/null || true
lsof -ti:8080 | xargs kill -9 2>/dev/null || true

echo "✅ Ports cleared"
echo ""

# Verify Python is available
if ! command -v python3 &> /dev/null; then
    echo "❌ Error: python3 not found"
    echo "Press any key to close..."
    read -n 1
    exit 1
fi

# Verify npm is available
if ! command -v npm &> /dev/null; then
    echo "❌ Error: npm not found"
    echo "Press any key to close..."
    read -n 1
    exit 1
fi

# Check if Backend directory exists
if [ ! -d "$SCRIPT_DIR/Backend" ]; then
    echo "❌ Error: Backend directory not found at $SCRIPT_DIR/Backend"
    echo "Press any key to close..."
    read -n 1
    exit 1
fi

# Check if Frontend directory exists
if [ ! -d "$SCRIPT_DIR/Frontend/Test1" ]; then
    echo "❌ Error: Frontend directory not found at $SCRIPT_DIR/Frontend/Test1"
    echo "Press any key to close..."
    read -n 1
    exit 1
fi

# Start backend in the background with output redirection
echo "🔧 Starting Django Backend..."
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
    echo "Press any key to close..."
    read -n 1
    exit 1
fi

echo "✅ Backend started (PID: $BACKEND_PID)"
echo ""

# Start frontend in the background
echo "⚛️  Starting React Frontend..."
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
    echo "Press any key to close..."
    read -n 1
    exit 1
fi

echo "✅ Frontend started (PID: $FRONTEND_PID)"
echo ""

# Wait a bit more for servers to fully initialize
sleep 2

# Clear screen and show final status
clear
echo "🎉 DEVELOPMENT SERVERS RUNNING!"
echo "================================"
echo ""
echo "📱 Frontend: http://localhost:8080"
echo "    React + Vite Development Server"
echo ""
echo "🔧 Backend:  http://localhost:8000"
echo "    API Endpoints: http://localhost:8000/api/"
echo ""
echo "================================"
echo "📋 Process Information:"
echo "   Backend PID: $BACKEND_PID"
echo "   Frontend PID: $FRONTEND_PID"
echo ""
echo "📝 Log Files:"
echo "   Backend:  $BACKEND_LOG"
echo "   Frontend: $FRONTEND_LOG"
echo ""
echo "================================"
echo "💡 Tips:"
echo "   • Frontend auto-reloads on file changes"
echo "   • Backend auto-reloads on Python file changes"
echo "   • Check browser console for any errors"
echo "   • View logs with: tail -f backend.log or tail -f frontend.log"
echo ""
echo "🛑 To stop servers: Press Ctrl+C"
echo "================================"
echo ""

# Function to cleanup when script is terminated
cleanup() {
    echo ""
    echo "🛑 Stopping servers..."
    
    # Kill process groups to ensure all child processes are terminated
    if ps -p $BACKEND_PID > /dev/null 2>&1; then
        kill -TERM -$BACKEND_PID 2>/dev/null || kill $BACKEND_PID 2>/dev/null
    fi
    
    if ps -p $FRONTEND_PID > /dev/null 2>&1; then
        kill -TERM -$FRONTEND_PID 2>/dev/null || kill $FRONTEND_PID 2>/dev/null
    fi
    
    # Kill any remaining processes on these ports
    lsof -ti:8000 | xargs kill -9 2>/dev/null || true
    lsof -ti:8080 | xargs kill -9 2>/dev/null || true
    
    sleep 1
    
    echo "✅ All servers stopped"
    echo "Press any key to close..."
    read -n 1
    exit 0
}

# Trap Ctrl+C and cleanup
trap cleanup SIGINT SIGTERM

# Keep the terminal open and wait for user input
echo "Servers are running... Press Ctrl+C to stop"

# Monitor both processes
while true; do
    if ! ps -p $BACKEND_PID > /dev/null 2>&1; then
        echo "⚠️  Backend process died unexpectedly!"
        echo "Last 20 lines of backend log:"
        tail -20 "$BACKEND_LOG"
        cleanup
    fi
    
    if ! ps -p $FRONTEND_PID > /dev/null 2>&1; then
        echo "⚠️  Frontend process died unexpectedly!"
        echo "Last 20 lines of frontend log:"
        tail -20 "$FRONTEND_LOG"
        cleanup
    fi
    
    sleep 2
done
