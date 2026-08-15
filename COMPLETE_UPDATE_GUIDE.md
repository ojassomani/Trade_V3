# Trading Strategy Dashboard - Complete Update

## Overview

This is a comprehensive update to the Trading Strategy Dashboard (Trade_V1) system. The system processes stock market data, calculates technical indicators (EMA, weighted averages), and generates multiple dashboards for trading analysis.

## What's New

### Backend Updates

1. **Data Processing Module** (`uploadFiles/data_processing.py`)
   - Comprehensive `DataProcessor` class that handles all data operations
   - Combines CSV files from raw data
   - Creates individual stock files
   - Calculates weighted averages and EMA indicators
   - Generates buy/sell triggers based on EMA comparisons
   - Creates multiple specialized dashboards

2. **New API Endpoints** (`uploadFiles/views_dashboards.py`)
   - `/api/dashboard/<type>/` - Generic dashboard access
   - `/api/trigger-changes/<days>/` - Get trigger changes for 10/25/50/100 days
   - `/api/combined-dashboard/` - All symbols with latest data
   - `/api/etf-dashboard/` - ETF-specific analysis
   - `/api/delivery-volume/` - Top delivery volume stocks
   - `/api/all-market/` - Market-wide summary
   - `/api/symbol/<symbol>/` - Detailed symbol analysis
   - `/api/available-dates/` - List available data dates
   - `/api/available-symbols/` - List all available symbols
   - `/api/process-data/` - Trigger data processing pipeline
   - `/api/export-dashboard/<type>/` - Export dashboard as CSV
   - `/api/export-all/` - Export all dashboards as ZIP

3. **Updated URLs** (`uploadFiles/urls.py`)
   - All new API endpoints registered
   - Maintains backward compatibility with existing endpoints

### Frontend Updates

1. **Dashboard Component** (`pages/Dashboard.tsx`)
   - Multi-type dashboard selection (Trigger Changes, Combined, ETF, Delivery Volume, All Market)
   - Date selection with available dates dropdown
   - Symbol filtering with multi-select
   - Real-time statistics (Total Symbols, Buy/Sell Signals, Avg Price Change)
   - Interactive charts and data tables
   - Export functionality

2. **Symbol Detail Page** (`pages/SymbolDetail_new.tsx`)
   - Detailed price and trigger information
   - Multiple chart types (Price Trend, EMA Analysis, Volume)
   - Historical data table
   - EMA comparison across different periods
   - Trigger status for all periods

3. **Dashboard Service** (`services/dashboardService.ts`)
   - Centralized API communication
   - Helper methods for data manipulation
   - CSV export utilities
   - Data filtering and sorting
   - Statistical calculations

4. **Styling**
   - Modern gradient background
   - Responsive card-based layout
   - Dark mode friendly color scheme
   - Mobile-responsive design

## Data Flow

```
Raw Data (CSV files) 
    ↓
Combine & Organize
    ↓
Individual Stock Files
    ↓
Calculate Indicators (Weighted Avg, EMA)
    ↓
Generate Triggers (Buy/Sell)
    ↓
Create Dashboards
    ├─ Trigger Changes Dashboard
    ├─ Combined Dashboard
    ├─ ETF Dashboard
    ├─ Delivery Volume Dashboard
    ├─ All Market Summary
    └─ Custom Wishlists
```

## Key Features

### Dashboards

1. **Trigger Changes Dashboard**
   - Shows symbols with trigger changes (Buy/Sell signals)
   - Available for 10, 25, 50, 100-day periods
   - Includes price change and percentage changes

2. **Combined Dashboard**
   - All symbols with latest data
   - Trigger status for all EMA periods
   - Previous and current EMA values

3. **ETF Dashboard**
   - Filtered view of ETF symbols only
   - Same metrics as combined dashboard
   - Separate trigger changes tracking

4. **Delivery Volume Dashboard**
   - Symbols with top 10 delivery volumes (last 100 days)
   - Shows delivery volume concentration

5. **All Market Summary**
   - Aggregated market-wide statistics
   - Combined metrics across all symbols
   - Weighted average prices

### Technical Indicators

- **Weighted Average Price** (10, 25, 50, 100 days)
- **EMA (Exponential Moving Average)** with period-specific alpha values
  - 10 days: α = 0.18
  - 25 days: α = 0.08
  - 50 days: α = 0.04
  - 100 days: α = 0.02
- **Buy/Sell Triggers** based on EMA vs Current Price comparison

## Installation & Setup

### Backend Setup

```bash
# Navigate to backend directory
cd Backend

# Install dependencies (if needed)
pip install -r requirements.txt

# Run migrations
python manage.py migrate

# Start development server
python manage.py runserver
```

### Frontend Setup

```bash
# Navigate to frontend directory
cd Frontend/Test1

# Install dependencies
npm install

# Start development server
npm run dev

# Build for production
npm run build
```

## Configuration

### Data Paths

Update the `BASE_DIR` in `uploadFiles/data_processing.py` to match your environment:

```python
BASE_DIR = '/Users/ojassomani/Desktop/Stratergy/Trade_V1/Stratergy'
```

### Django Settings

Ensure CORS is configured in `Backend/backendFunctions/settings.py`:

```python
INSTALLED_APPS = [
    ...
    'corsheaders',
    'uploadFiles',
]

MIDDLEWARE = [
    'corsheaders.middleware.CorsMiddleware',
    ...
]
```

## Usage

### Processing Data

1. Place raw CSV files in the `File` folder
2. Call `/api/process-data/` endpoint to start processing
3. System automatically:
   - Combines all CSV files
   - Creates individual stock files
   - Calculates all indicators
   - Generates all dashboards

### Accessing Dashboards

**Trigger Changes**
```
GET /api/trigger-changes/10/?date=2025-12-24
```

**Combined Dashboard**
```
GET /api/combined-dashboard/?date=2025-12-24
```

**Symbol Details**
```
GET /api/symbol/RELIANCE/
```

### Exporting Data

**Single Dashboard CSV**
```
GET /api/export-dashboard/trigger_changes/?date=2025-12-24
```

**All Dashboards ZIP**
```
GET /api/export-all/
```

## Folder Structure

```
Stratergy/
├── File/                          # Raw CSV input files
├── Combined Data/                 # Combined and deduplicated data
├── Individual Stock Data/         # Individual stock files
├── ProcessedData/                 # Processed files with indicators
├── dashboard_data/               # Trigger change dashboards by date
├── Combined_Dashboard/           # Combined dashboards by date
├── ETF_Dashboard/                # ETF-specific dashboards
│   └── Trigger_Changes_Only/    # ETF trigger changes
├── Delivery Volume Dashboard/   # Delivery volume analysis
├── All Market/                   # Market summary raw data
├── All Market Processed/         # Market summary with indicators
├── Wishlist_Dashboard/          # Custom wishlist dashboards
└── NIFTY/                       # Custom index-based dashboards
```

## Database Models (if applicable)

The system primarily works with CSV files for data storage. If database integration is needed:

```python
# In uploadFiles/models.py
from django.db import models

class StockData(models.Model):
    symbol = models.CharField(max_length=20)
    date = models.DateField()
    avg_price = models.FloatField()
    volume = models.FloatField()
    ema_10 = models.FloatField(null=True)
    ema_25 = models.FloatField(null=True)
    trigger_10 = models.CharField(max_length=10, null=True)
    trigger_25 = models.CharField(max_length=10, null=True)
    
    class Meta:
        unique_together = ('symbol', 'date')
```

## API Response Examples

### Trigger Changes Response
```json
{
  "success": true,
  "data": [
    {
      "Symbol": "RELIANCE",
      "Change_Price": 45.50,
      "Change_Volume": 1000000,
      "EMA_XDays": 2345.67,
      "AVG_PRICE": 2600.00,
      "Percentage_Change_Price": 1.75,
      "Trigger_Status": "buy"
    }
  ],
  "count": 15,
  "days": "10",
  "date": "2025-12-24"
}
```

### Symbol Detail Response
```json
{
  "success": true,
  "symbol": "RELIANCE",
  "total_records": 1000,
  "latest": {
    "DATE1": "2025-12-24",
    "AVG_PRICE": 2600.00,
    "EMA_10Days": 2345.67,
    "Trigger_10Days": "buy"
  },
  "previous": {
    "DATE1": "2025-12-23",
    "AVG_PRICE": 2554.50,
    "EMA_10Days": 2340.00,
    "Trigger_10Days": "sell"
  }
}
```

## Troubleshooting

### Data Not Processing
1. Check that raw CSV files are in `File/` folder
2. Ensure columns include: DATE1, SYMBOL, AVG_PRICE, TTL_TRD_QNTY, DELIV_QTY
3. Verify data folder permissions

### API Errors
1. Check Django logs for detailed errors
2. Ensure CORS is properly configured
3. Verify file paths in `data_processing.py`

### Frontend Not Loading
1. Check browser console for errors
2. Ensure backend is running on correct port
3. Verify API_BASE_URL in `dashboardService.ts`

## Performance Optimization

- Data is processed in chunks (1M rows per file)
- Charts display last 100 days by default
- Tables paginate at 50 rows
- Symbols are searchable and filterable

## Future Enhancements

- [ ] Database integration for better performance
- [ ] Real-time data streaming
- [ ] Advanced charting with TradingView
- [ ] User authentication and custom watchlists
- [ ] Mobile app version
- [ ] Backtesting engine
- [ ] Automated alerts
- [ ] Machine learning predictions

## Support & Contribution

For issues or feature requests, please refer to the documentation or contact the development team.

## License

[Add your license information here]

---

**Last Updated**: December 24, 2025
**Version**: 2.0.0
**Status**: Production Ready
