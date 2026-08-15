# TradeV1 Dashboard - Cross-Platform Setup Guide

This project works on both **macOS** and **Windows**.

## Prerequisites

### Both Platforms
- Python 3.10+ 
- Node.js 18+
- npm (comes with Node.js)

### Windows Installation
1. Download Python from https://www.python.org/downloads/
   - **Important**: Check "Add Python to PATH" during installation
2. Download Node.js from https://nodejs.org/
   - Use the LTS version

### macOS Installation
```bash
# Using Homebrew
brew install python@3.11
brew install node
```

---

## Quick Start

### Windows (E:\Trade_V1 copy\)

1. **First time setup:**
   ```
   Double-click: setup_windows.bat
   ```

2. **Start servers:**
   ```
   Double-click: start_servers.bat
   ```

3. **Process new data:**
   - Place CSV files in `v2\File\`
   - Open terminal, navigate to `v2\` folder
   - Run: `python "New v2.py"`

### macOS (/Users/[username]/Desktop/Stratergy/Trade_V1 copy/)

1. **First time setup:**
   ```bash
   cd "/Users/[username]/Desktop/Stratergy/Trade_V1 copy"
   chmod +x quickstart.sh start_dev.sh
   ./quickstart.sh
   ```

2. **Start servers:**
   ```bash
   # Terminal 1 - Backend
   cd Backend
   source venv/bin/activate
   python manage.py runserver
   
   # Terminal 2 - Frontend
   cd Frontend/Test1
   npm run dev
   ```

3. **Process new data:**
   ```bash
   cd v2
   python "New v2.py"
   ```

---

## Folder Structure

```
Trade_V1 copy/
├── Backend/                 # Django backend server
│   ├── manage.py
│   ├── config_paths.py      # Cross-platform path configuration
│   └── uploadFiles/         # API views and data processing
├── Frontend/
│   └── Test1/               # React frontend (Vite + TypeScript)
├── v2/                      # Data processing (v2 pipeline)
│   ├── New v2.py            # Main data processing script
│   ├── File/                # Put raw CSV files here
│   ├── ProcessedData/       # Individual stock processed data
│   ├── Combined_Dashboard/  # Dashboard data by date
│   └── ...
├── setup_windows.bat        # Windows first-time setup
├── start_servers.bat        # Windows server launcher
├── quickstart.sh            # macOS/Linux setup
└── start_dev.sh             # macOS/Linux server launcher
```

---

## Accessing the Dashboard

After starting both servers:

- **Frontend**: http://localhost:8080 (or next available port)
- **Backend API**: http://localhost:8000/api/files/

---

## Troubleshooting

### Windows

**Python not found:**
- Reinstall Python and ensure "Add Python to PATH" is checked
- Or manually add Python to PATH: `C:\Users\[username]\AppData\Local\Programs\Python\Python311`

**npm not found:**
- Reinstall Node.js from https://nodejs.org/
- Restart your terminal/command prompt

**Port already in use:**
- Close other applications using port 8000 or 8080
- Or modify the port in the start commands

### macOS

**Permission denied on scripts:**
```bash
chmod +x *.sh
```

**Port already in use:**
```bash
# Find process using port
lsof -i :8000
# Kill it
kill -9 [PID]
```

---

## Data Processing

1. Download bhav copy CSV files from NSE
2. Place them in `v2/File/` folder
3. Run the processing script:
   - **Windows**: `cd v2 && python "New v2.py"`
   - **macOS**: `cd v2 && python "New v2.py"`
4. Refresh the dashboard in browser

---

## Development Notes

- The backend uses Django 5.x with SQLite
- The frontend uses React 18 with Vite, TypeScript, and shadcn/ui
- All data paths are relative to the project folder, making it portable
- The `config_paths.py` file handles cross-platform path resolution
