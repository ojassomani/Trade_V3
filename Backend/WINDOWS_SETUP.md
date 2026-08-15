# Windows Setup Guide for TradeV1

## File Structure for Windows

When running this application on Windows, please organize your files in the following structure on your E: drive:

### Primary Recommended Structure:
```
E:\TradeV1\
├── Stratergy\
│   ├── Combined_Dashboard\
│   │   ├── 2025-08-08\
│   │   │   ├── trigger_combined_dashboard.csv
│   │   │   ├── no_trigger_combined_dashboard.csv
│   │   │   └── (other trigger files)
│   │   └── (other date folders)
│   └── File\
│       └── (your CSV data files)
├── Backend\
│   └── media\
│       └── (any additional data files)
└── (other project folders)
```

### Alternative Structures (also supported):
- `E:\TradeV1\Combined_Dashboard\` (direct dashboard folder)
- `E:\Stratergy\Trade_V1\Stratergy\Combined_Dashboard\` (current structure)
- `E:\Trade_V1\Stratergy\Combined_Dashboard\` (shorter path)

## Testing Your Setup

### Method 1: Run the batch file
Double-click `test_windows_paths.bat` to check if your files are in the correct locations.

### Method 2: Run the PowerShell script
1. Open PowerShell as Administrator
2. Navigate to the Backend folder
3. Run: `.\test_windows_paths.ps1`

### Method 3: Run the Python test
```cmd
python test_paths.py
```

## How the Application Works

1. The application automatically detects your operating system
2. For Windows, it checks the paths in this order:
   - `E:\TradeV1\Stratergy\Combined_Dashboard`
   - `E:\TradeV1\Combined_Dashboard`
   - `E:\TradeV1\Backend\media`
   - (and other fallback paths)
3. It finds the latest date folder (e.g., 2025-08-08)
4. It uses the `trigger_combined_dashboard.csv` file from that folder

## Export Functionality

When you click the "Export Latest" button in the web interface:
- The system automatically finds the latest market data
- Exports only the most recent day's data
- Downloads it as a CSV file named `market_data_YYYY-MM-DD.csv`

## Troubleshooting

### If the export fails:
1. Check that your files are in `E:\TradeV1\Stratergy\Combined_Dashboard\`
2. Ensure you have the latest date folder (e.g., `2025-08-08`)
3. Verify the `trigger_combined_dashboard.csv` file exists in that folder
4. Run one of the test scripts to verify your setup

### Common Issues:
- **File not found**: Check the file paths using the test scripts
- **Permission denied**: Make sure the application has read access to the E: drive
- **No data**: Ensure the CSV files contain actual market data with DATE columns

## Support

If you continue to have issues, the test scripts will show you exactly which paths are being checked and which files are found. This information can help debug any path-related problems.
