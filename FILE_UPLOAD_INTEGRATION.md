# Trading Strategy Application - File Upload Integration

This document explains how the Django backend and React frontend work together for file upload functionality with integrated trading strategy processing.

## 🚀 Quick Start

### Backend (Django)
```bash
cd Backend
source ../.venv/bin/activate  # Activate virtual environment
python manage.py runserver    # Start Django server on http://localhost:8000
```

### Frontend (React)
```bash
cd Frontend/Test1
npm run dev  # Start Vite dev server on http://localhost:5173
```

## 📁 Architecture Overview

### Backend Structure
```
Backend/
├── manage.py
├── backendFunctions/          # Main Django project
│   ├── settings.py           # CORS and media settings
│   └── urls.py              # Includes uploadFiles URLs
└── uploadFiles/              # Django app for file handling
    ├── models.py            # UploadedFile model
    ├── views.py             # API endpoints + Trading Strategy Processing
    └── urls.py              # App URL patterns
```

### Frontend Structure
```
Frontend/Test1/src/
├── pages/Upload.tsx          # Main upload component with strategy processing
└── services/fileUploadService.ts  # API service layer
```

## 🔗 API Endpoints

### Upload Files
- **POST** `/api/files/upload/`
- **Body**: FormData with files
- **Response**: List of uploaded file info

### Basic File Analysis
- **POST** `/api/files/process/`
- **Body**: `{ "file_path": "uploads/filename.csv" }`
- **Response**: File analysis (rows, columns, data types, etc.)

### 🎯 **NEW: Trading Strategy Processing**
- **POST** `/api/files/process-trading/`
- **Body**: `{ "file_path": "uploads/filename.csv" }`
- **Response**: Processed file with EMAs, weighted averages, and trading triggers

### List Files
- **GET** `/api/files/list/`
- **Response**: List of all uploaded files

### Delete File
- **DELETE** `/api/files/delete/`
- **Body**: `{ "file_path": "uploads/filename.csv" }`
- **Response**: Success/error message

## 🎯 Trading Strategy Features

### Data Processing Pipeline
Your uploaded CSV files are processed with the same logic from your Combined Code notebook:

1. **Data Cleaning & Validation**
   - Convert DATE1 to datetime
   - Handle missing DELIV_QTY values
   - Sort by SYMBOL and DATE1

2. **Calculate Delivery Volume**
   ```python
   Delivery_Volume = DELIV_QTY * AVG_PRICE
   ```

3. **Weighted Average Calculations** (10, 25, 50, 100 days)
   ```python
   Weighted_Avg_XDays = Delivery_Volume.rolling(X).sum() / DELIV_QTY.rolling(X).sum()
   ```

4. **EMA Calculations** (10, 25, 50, 100 days)
   ```python
   alpha = 2 / (days + 1)
   EMA = previous_EMA * (1 - alpha) + current_weighted_avg * alpha
   ```

5. **Trading Triggers** (10, 25, 50, 100 days)
   ```python
   Trigger = "buy" if EMA < AVG_PRICE else "sell"
   ```

### New Columns Added
After processing, your file will include these new columns:
- `Delivery_Volume`
- `Weighted_Avg_10Days`, `Weighted_Avg_25Days`, `Weighted_Avg_50Days`, `Weighted_Avg_100Days`
- `EMA_10Days`, `EMA_25Days`, `EMA_50Days`, `EMA_100Days`
- `Trigger_10Days`, `Trigger_25Days`, `Trigger_50Days`, `Trigger_100Days`

## 🔧 Features

### File Upload
- ✅ Drag and drop support
- ✅ Multiple file selection
- ✅ File type validation (CSV, JSON, Excel)
- ✅ Progress indicators
- ✅ Error handling

### File Processing
- ✅ **Basic Analysis**: Row/column counting, data types, missing values
- ✅ **Trading Strategy**: EMAs, weighted averages, buy/sell triggers
- ✅ **Processed File Storage**: Saves results to `/processed/` folder
- ✅ **Summary Statistics**: Symbols count, date range, processing stats

### Integration
- ✅ CORS configured for React frontend
- ✅ Media file handling
- ✅ Database tracking of uploads
- ✅ TypeScript service layer

## 📊 Supported File Types

| Format | Extension | Trading Strategy Support |
|--------|-----------|-------------------------|
| CSV    | .csv      | ✅ Full support |
| Excel  | .xlsx, .xls | ✅ Full support |
| JSON   | .json     | ❌ Basic analysis only |

## 🛠 Required CSV Columns

For trading strategy processing, your CSV must include:
- `SYMBOL` - Stock symbol
- `DATE1` - Trading date
- `AVG_PRICE` - Average price
- `DELIV_QTY` - Delivery quantity
- `TTL_TRD_QNTY` - Total traded quantity (optional fallback)

## 📝 Usage Example

1. **Start both servers** (Django and React)
2. **Open React app** in browser (http://localhost:5173)
3. **Navigate to Upload page**
4. **Upload your trading CSV file**
5. **Click "Analyze"** to get basic file info
6. **Click "Apply Strategy"** to process with trading calculations
7. **Download processed file** with EMAs and triggers

## 🔍 Trading Strategy Response Example

When you process a trading file, you get:

```json
{
  "success": true,
  "message": "Trading strategy processing completed successfully",
  "summary": {
    "original_rows": 1000,
    "processed_rows": 1000,
    "symbols_count": 5,
    "symbols": ["BIOCON", "AAPL", "TSLA", "GOOGL", "MSFT"],
    "date_range": {
      "start": "2024-01-01",
      "end": "2024-12-31"
    },
    "new_columns": [
      "Delivery_Volume",
      "Weighted_Avg_10Days", "Weighted_Avg_25Days", ...,
      "EMA_10Days", "EMA_25Days", ...,
      "Trigger_10Days", "Trigger_25Days", ...
    ],
    "processed_file_path": "processed/processed_your_file.csv"
  },
  "sample_data": [...]
}
```

## 🚨 Error Handling

Both frontend and backend include comprehensive error handling:

- **Required column validation**
- **File type validation**
- **Data processing errors**
- **User-friendly error messages**
- **Loading states and indicators**

## 🔐 Security Features

- ✅ CSRF protection
- ✅ File type validation
- ✅ CORS configuration
- ✅ Safe file storage
- ✅ Unique filename generation

## 📈 What's New in This Version

✨ **Trading Strategy Integration**: Your notebook's processing logic is now fully integrated into the web application!

- Upload raw trading data CSV files
- Apply your custom EMA and trigger calculations
- Download processed files ready for analysis
- Real-time processing status and progress indicators
- Support for multiple symbols in a single file

This integration provides a complete end-to-end solution for your trading strategy file management and processing system!
