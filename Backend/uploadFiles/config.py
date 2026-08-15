"""
Data Processing Configuration
Defines paths and settings for the trading dashboard system
Works on both macOS and Windows.
"""

import os
from pathlib import Path

# Base directory - auto-detect from config file location (works on any system)
CONFIG_DIR = Path(__file__).parent.resolve()
BASE_DIR = str(CONFIG_DIR.parent.parent / 'v2')

# Data directories
DATA_DIRS = {
    'file': os.path.join(BASE_DIR, 'File'),
    'combined_data': os.path.join(BASE_DIR, 'Combined Data'),
    'individual_stocks': os.path.join(BASE_DIR, 'Individual Stock Data'),
    'processed': os.path.join(BASE_DIR, 'ProcessedData'),
    'dashboard': os.path.join(BASE_DIR, 'dashboard_data'),
    'all_market': os.path.join(BASE_DIR, 'All Market'),
    'all_market_processed': os.path.join(BASE_DIR, 'All Market Processed'),
    'nifty': os.path.join(BASE_DIR, 'NIFTY'),
}

# EMA Alpha values for different periods
EMA_ALPHAS = {
    10: 0.18,
    25: 0.08,
    50: 0.04,
    100: 0.02,
}

# CSV Configuration
CSV_CONFIG = {
    'max_rows_per_file': 1000000,
    'chunk_size': 10000,
    'encoding': 'utf-8',
}

# Required columns in raw data
REQUIRED_COLUMNS = [
    'DATE1',
    'SYMBOL',
    'AVG_PRICE',
    'TTL_TRD_QNTY',
    'DELIV_QTY',
]

# Allowed series
ALLOWED_SERIES = ['EQ', 'BE']

# Trigger configuration
TRIGGER_DAYS = [10, 25, 50, 100]

# Dashboard types
DASHBOARD_TYPES = [
    'trigger_changes',
    'combined',
    'etf',
    'delivery_volume',
    'all_market',
]

# Data processing settings
PROCESSING_CONFIG = {
    'calculate_weighted_avg': True,
    'calculate_ema': True,
    'calculate_triggers': True,
    'create_dashboards': True,
    'remove_duplicates': True,
}

# Delivery Volume Dashboard configuration
DELIVERY_VOLUME_CONFIG = {
    'lookback_days': 100,
    'top_n': 10,
}

def validate_config():
    """Validate that all required directories can be created"""
    missing = []
    for name, path in DATA_DIRS.items():
        try:
            os.makedirs(path, exist_ok=True)
        except Exception as e:
            missing.append((name, str(e)))
    
    if missing:
        print("⚠️ Configuration Warnings:")
        for name, error in missing:
            print(f"  - {name}: {error}")
    
    return len(missing) == 0


if __name__ == '__main__':
    validate_config()
