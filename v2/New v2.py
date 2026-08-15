"""
Stock Market Data Processing Pipeline v2.0
Optimized version with modular structure and efficient data processing.
Run this script from the v2 folder.
"""

import numpy as np
import pandas as pd
import os
import glob
from datetime import datetime
from pathlib import Path
import shutil


# ============================================================
# CONFIGURATION
# ============================================================

# Get the directory where this script is located
SCRIPT_DIR = Path(__file__).parent.resolve()

# All paths are relative to the script directory
CONFIG = {
    'file_folder': SCRIPT_DIR / 'File',
    'combined_data_folder': SCRIPT_DIR / 'Combined Data',
    'individual_stock_folder': SCRIPT_DIR / 'Individual Stock Data',
    'processed_data_folder': SCRIPT_DIR / 'ProcessedData',
    'dashboard_folder': SCRIPT_DIR / 'dashboard_data',
    'all_market_folder': SCRIPT_DIR / 'All Market',
    'all_market_processed_folder': SCRIPT_DIR / 'All Market Processed',
    'nifty_folder': SCRIPT_DIR / 'NIFTY',
    'wishlist_file': SCRIPT_DIR / 'wishlist_symbols.txt',
}

# EMA alpha values for different periods
EMA_ALPHAS = {10: 0.18, 25: 0.08, 50: 0.04, 100: 0.02}


# ============================================================
# HELPER FUNCTIONS
# ============================================================

def ensure_directories():
    """Create all necessary directories."""
    for key, path in CONFIG.items():
        if key.endswith('_folder'):
            path.mkdir(parents=True, exist_ok=True)


def get_csv_files(folder_path):
    """Get all CSV files from folder recursively."""
    return list(Path(folder_path).rglob('*.csv'))


def clean_dataframe(df):
    """Clean and standardize DataFrame columns."""
    df.columns = df.columns.str.strip()
    return df


# ============================================================
# STEP 1: COMBINE RAW CSV FILES
# ============================================================

def combine_raw_files():
    """Combine all raw CSV files from the File folder."""
    print("\n" + "="*60)
    print("STEP 1: Combining Raw CSV Files")
    print("="*60)
    
    folder_path = CONFIG['file_folder']
    if not folder_path.exists():
        print(f"❌ File folder '{folder_path}' not found")
        return None
    
    csv_files = list(folder_path.glob('*.csv'))
    if not csv_files:
        print("❌ No CSV files found")
        return None
    
    print(f"Found {len(csv_files)} CSV files to process...")
    
    # Read and combine CSV files
    df_list = []
    for f in csv_files:
        df = pd.read_csv(f)
        df = clean_dataframe(df)
        if 'DATE1' in df.columns and 'SYMBOL' in df.columns:
            df_list.append(df)
    
    if not df_list:
        print("❌ No valid CSV files with DATE1 and SYMBOL columns")
        return None
    
    combined_df = pd.concat(df_list, ignore_index=True)
    
    # Process and clean data
    combined_df['DATE1'] = pd.to_datetime(combined_df['DATE1'])
    combined_df = combined_df.sort_values(by=['SYMBOL', 'DATE1'], ascending=[True, True])
    combined_df.reset_index(drop=True, inplace=True)
    
    # Fill missing DELIV_QTY values
    combined_df['DELIV_QTY'] = combined_df.apply(
        lambda row: row['TTL_TRD_QNTY'] if (str(row['DELIV_QTY']).strip() == '-' or pd.isna(row['DELIV_QTY'])) else row['DELIV_QTY'],
        axis=1
    )
    
    # Filter series and calculate DELIV_VOL
    combined_df['SERIES'] = combined_df['SERIES'].astype(str).str.strip().str.upper()
    combined_df = combined_df[combined_df['SERIES'].isin(['EQ', 'BE'])]
    combined_df['DELIV_VOL'] = (pd.to_numeric(combined_df['DELIV_QTY'], errors='coerce') * combined_df['AVG_PRICE']).round(0)
    
    # Remove duplicates and NaN values
    combined_df = combined_df.drop_duplicates(subset=['SYMBOL', 'DATE1'], keep='last')
    combined_df = combined_df.dropna(subset=['SYMBOL', 'DATE1'])
    
    print(f"✅ Combined {len(csv_files)} files into {len(combined_df)} rows")
    return combined_df


def save_combined_data(combined_df):
    """Save combined data in chunks."""
    if combined_df is None or combined_df.empty:
        return
    
    output_folder = CONFIG['combined_data_folder']
    output_folder.mkdir(parents=True, exist_ok=True)
    
    max_rows_per_file = 1_000_000
    num_files = (len(combined_df) // max_rows_per_file) + (1 if len(combined_df) % max_rows_per_file else 0)
    
    for i in range(num_files):
        start_row = i * max_rows_per_file
        end_row = start_row + max_rows_per_file
        chunk = combined_df.iloc[start_row:end_row]
        output_path = output_folder / f'df_sorted_part{i+1}.csv'
        chunk.to_csv(output_path, index=False)
        print(f"  Saved: {output_path}")
    
    print(f"✅ Combined data saved to '{output_folder}'")


# ============================================================
# STEP 2: CREATE INDIVIDUAL STOCK FILES
# ============================================================

def create_individual_stock_files(combined_df):
    """Create individual stock CSV files."""
    print("\n" + "="*60)
    print("STEP 2: Creating Individual Stock Files")
    print("="*60)
    
    if combined_df is None or combined_df.empty:
        print("❌ No data to process")
        return
    
    output_folder = CONFIG['individual_stock_folder']
    output_folder.mkdir(parents=True, exist_ok=True)
    
    symbols = combined_df['SYMBOL'].unique()
    for symbol in symbols:
        csv_path = output_folder / f"{symbol}.csv"
        group = combined_df[combined_df['SYMBOL'] == symbol]
        group.to_csv(csv_path, index=False)
    
    print(f"✅ Created {len(symbols)} individual stock files in '{output_folder}'")


# ============================================================
# STEP 3: PROCESS DATA WITH EMA AND TRIGGERS
# ============================================================

def calculate_weighted_avg(df):
    """Calculate weighted averages for different day periods."""
    for days in [10, 25, 50, 100]:
        df[f'Weighted_Avg_{days}Days'] = (
            df['DELIV_VOL'].rolling(days).sum() / df['DELIV_QTY'].rolling(days).sum()
        )
    return df


def calculate_ema(df, days, weighted_col, ema_col):
    """Calculate EMA for specified days."""
    alpha = EMA_ALPHAS.get(days, 2 / (days + 1))
    ema_values = [np.nan] * len(df)
    
    if days - 1 < len(df):
        ema_values[days - 1] = df[weighted_col].iloc[days - 1]
        
        for i in range(days, len(df)):
            current_val = df[weighted_col].iloc[i]
            previous_ema = ema_values[i - 1]
            if pd.notna(current_val) and pd.notna(previous_ema):
                ema_values[i] = previous_ema * (1 - alpha) + current_val * alpha
    
    df[ema_col] = ema_values
    return df


def calculate_triggers(df, days, ema_col, compare_col):
    """Calculate buy/sell triggers."""
    trig_values = [np.nan] * len(df)
    
    for i in range(days, len(df)):
        ema_val = df[ema_col].iloc[i]
        compare_val = df[compare_col].iloc[i]
        if pd.notna(ema_val) and pd.notna(compare_val):
            trig_values[i] = "sell" if ema_val > compare_val else "buy"
    
    df[f'Trigger_{days}Days'] = trig_values
    return df


def process_single_csv(csv_path):
    """Process a single CSV file with all calculations."""
    df = pd.read_csv(csv_path)
    
    df['DATE1'] = pd.to_datetime(df['DATE1'], errors='coerce')
    df['DELIV_QTY'] = pd.to_numeric(df['DELIV_QTY'], errors='coerce')
    df['AVG_PRICE'] = pd.to_numeric(df['AVG_PRICE'], errors='coerce')
    df['TTL_TRD_QNTY'] = pd.to_numeric(df.get('TTL_TRD_QNTY'), errors='coerce')
    df['DELIV_QTY'] = df['DELIV_QTY'].fillna(df['TTL_TRD_QNTY'])
    
    if 'DELIV_VOL' not in df.columns:
        df['DELIV_VOL'] = (df['DELIV_QTY'] * df['AVG_PRICE']).round(0)
    
    # Calculate weighted averages
    df = calculate_weighted_avg(df)
    
    # Calculate EMA for all periods
    for days in [10, 25, 50, 100]:
        df = calculate_ema(df, days, f'Weighted_Avg_{days}Days', f'EMA_{days}Days')
        df = calculate_triggers(df, days, f'EMA_{days}Days', 'AVG_PRICE')
    
    return df


def process_all_stocks():
    """Process all individual stock files."""
    print("\n" + "="*60)
    print("STEP 3: Processing Stock Data (EMA & Triggers)")
    print("="*60)
    
    input_folder = CONFIG['individual_stock_folder']
    output_folder = CONFIG['processed_data_folder']
    output_folder.mkdir(parents=True, exist_ok=True)
    
    csv_files = list(input_folder.glob('*.csv'))
    processed_count = 0
    
    for csv_path in csv_files:
        try:
            df = process_single_csv(csv_path)
            output_path = output_folder / csv_path.name
            df.to_csv(output_path, index=False)
            processed_count += 1
        except Exception as e:
            print(f"  ⚠️ Error processing {csv_path.name}: {e}")
    
    print(f"✅ Processed {processed_count}/{len(csv_files)} stock files to '{output_folder}'")
    return processed_count



# ============================================================
# WISHLIST HELPER FUNCTIONS
# ============================================================

def load_wishlist():
    """Load wishlist symbols from file."""
    wishlist_file = CONFIG['wishlist_file']
    if wishlist_file.exists():
        with open(wishlist_file, 'r') as f:
            symbols = [line.strip().upper() for line in f.readlines() if line.strip()]
            return symbols
    return []


def save_wishlist(symbols):
    """Save wishlist symbols to file."""
    wishlist_file = CONFIG['wishlist_file']
    with open(wishlist_file, 'w') as f:
        f.write('\n'.join(symbols))
    print(f"  ✅ Saved {len(symbols)} symbols to wishlist")


def get_all_available_symbols():
    """Get all available stock symbols."""
    processed_folder = CONFIG['processed_data_folder']
    if not processed_folder.exists():
        return []
    return [f.stem.upper() for f in processed_folder.glob('*.csv')]


# ============================================================
# STEP 4: DATE-BASED DASHBOARDS (ALL TYPES)
# ============================================================

def create_all_date_dashboards():
    """Create all dashboards organized by date folders under dashboard_data/.

    For each date in the data, creates dashboard_data/{YYYY-MM-DD}/ containing:
    - combined_dashboard.csv (all stocks with prev vs current data)
    - trigger_combined_dashboard.csv (only stocks with trigger changes)
    - Trigger_10Days.csv, Trigger_25Days.csv, Trigger_50Days.csv, Trigger_100Days.csv
    - wishlist_dashboard.csv (wishlist stocks only)
    - wishlist_trigger_changes.csv (wishlist stocks with trigger changes)
    - etf_dashboard.csv (ETF stocks only)
    - etf_trigger_changes.csv (ETF stocks with trigger changes)
    - delivery_quantity_top5.csv (stocks with delivery qty in top 5 of past 100 days)
    """
    print("\n" + "="*60)
    print("STEP 4: Creating Date-Based Dashboards (All Types)")
    print("="*60)

    processed_folder = CONFIG['processed_data_folder']
    output_folder = CONFIG['dashboard_folder']
    output_folder.mkdir(parents=True, exist_ok=True)

    # Load wishlist symbols
    wishlist_symbols = set(s.upper() for s in load_wishlist())

    # Load all processed stock data into memory
    all_stocks = {}
    for csv_path in processed_folder.glob('*.csv'):
        try:
            df = pd.read_csv(csv_path)
            if len(df) < 2:
                continue
            df['DATE1'] = pd.to_datetime(df['DATE1'], errors='coerce')
            df = df.sort_values('DATE1').reset_index(drop=True)
            all_stocks[csv_path.stem] = df
        except Exception:
            continue

    print(f"  Loaded {len(all_stocks)} stocks")

    # Build date -> iloc position mapping for each stock
    stock_date_map = {}
    all_dates = set()
    for symbol, df in all_stocks.items():
        date_list = df['DATE1'].tolist()
        date_pos = {}
        for i, d in enumerate(date_list):
            if pd.notna(d):
                date_pos[d] = i
        stock_date_map[symbol] = date_pos
        # Add dates from position 1 onwards (need previous row for comparison)
        positions = list(date_pos.keys())
        for d in positions[1:]:
            all_dates.add(d)

    all_dates = sorted(all_dates)
    print(f"  Found {len(all_dates)} dates in data")

    # Check which dates already have complete dashboards (skip existing)
    expected_files = ['combined_dashboard.csv', 'trigger_combined_dashboard.csv']
    dates_to_process = []
    for d in all_dates:
        date_str = pd.to_datetime(d).strftime('%Y-%m-%d')
        date_folder = output_folder / date_str
        if date_folder.exists() and all((date_folder / f).exists() for f in expected_files):
            continue
        dates_to_process.append(d)

    if not dates_to_process:
        print(f"  ✅ All {len(all_dates)} dates already have dashboards")
        return

    print(f"  Generating dashboards for {len(dates_to_process)} new dates (skipping {len(all_dates) - len(dates_to_process)} existing)...")

    trigger_ema_days = [10, 25, 50, 100]
    dates_created = 0

    for current_date in dates_to_process:
        date_str = pd.to_datetime(current_date).strftime('%Y-%m-%d')
        date_folder = output_folder / date_str
        date_folder.mkdir(parents=True, exist_ok=True)

        # Per-trigger results
        trigger_results = {days: [] for days in trigger_ema_days}
        all_rows = []
        trigger_rows = []
        wishlist_rows = []
        wishlist_trigger_rows = []
        etf_rows = []
        etf_trigger_rows = []
        delivery_data = []

        for symbol, df in all_stocks.items():
            if current_date not in stock_date_map.get(symbol, {}):
                continue

            pos = stock_date_map[symbol][current_date]
            if pos == 0:
                continue  # first row, no previous data

            curr_row = df.iloc[pos]
            prev_row = df.iloc[pos - 1]

            # Get AVG_PRICE column
            avg_price_col = 'AVG_PRICE' if 'AVG_PRICE' in df.columns else ' AVG_PRICE'
            if avg_price_col not in df.columns:
                continue

            # Build row for combined dashboard
            row = {
                'SYMBOL': symbol,
                'SERIES': curr_row.get('SERIES', ''),
                'DATE1_prev': str(prev_row['DATE1']),
                'DATE1_today': str(curr_row['DATE1']),
                'AVG_PRICE_prev': prev_row.get(avg_price_col),
                'AVG_PRICE_today': curr_row.get(avg_price_col),
            }

            trigger_changed = False
            for days in trigger_ema_days:
                row[f'EMA_{days}Days_prev'] = prev_row.get(f'EMA_{days}Days')
                row[f'EMA_{days}Days_today'] = curr_row.get(f'EMA_{days}Days')
                row[f'Trigger_{days}Days_prev'] = prev_row.get(f'Trigger_{days}Days')
                row[f'Trigger_{days}Days_today'] = curr_row.get(f'Trigger_{days}Days')

                prev_trigger = str(prev_row.get(f'Trigger_{days}Days', '')).strip().lower()
                curr_trigger = str(curr_row.get(f'Trigger_{days}Days', '')).strip().lower()

                if prev_trigger in ('buy', 'sell') and curr_trigger in ('buy', 'sell') and prev_trigger != curr_trigger:
                    trigger_changed = True

                    # Add to trigger-specific results (Trigger_XDays.csv)
                    price_col = next((c for c in ['AVG_PRICE', 'CLOSE', 'CLOSE_PRICE'] if c in df.columns), avg_price_col)
                    volume_col = next((c for c in ['DELIV_VOL', 'VOLUME'] if c in df.columns), None)

                    try:
                        change_price = float(curr_row[price_col]) - float(prev_row[price_col])
                        pct_change = (change_price / float(prev_row[price_col]) * 100) if float(prev_row[price_col]) != 0 else 0
                    except (ValueError, TypeError):
                        change_price = 0
                        pct_change = 0

                    try:
                        change_volume = (float(curr_row[volume_col]) - float(prev_row[volume_col])) if volume_col else 0
                    except (ValueError, TypeError):
                        change_volume = 0

                    trigger_results[days].append({
                        'Symbol': symbol,
                        'Change_Price': change_price,
                        'Change_Volume': change_volume,
                        'EMA_XDays': curr_row.get(f'EMA_{days}Days'),
                        'AVG_PRICE': curr_row.get('AVG_PRICE', curr_row.get(price_col)),
                        'Percentage_Change_Price': pct_change,
                        'Trigger_Status': curr_row.get(f'Trigger_{days}Days'),
                    })

            all_rows.append(row)
            if trigger_changed:
                trigger_rows.append(row)

            # Wishlist
            if symbol.upper() in wishlist_symbols:
                wishlist_rows.append(row)
                if trigger_changed:
                    wishlist_trigger_rows.append(row)

            # ETF
            if 'ETF' in symbol.upper():
                etf_rows.append(row)
                if trigger_changed:
                    etf_trigger_rows.append(row)

            # Delivery Quantity (need 100 days of history)
            if pos >= 99 and 'DELIV_QTY' in df.columns:
                try:
                    current_deliv_qty = pd.to_numeric(curr_row.get('DELIV_QTY'), errors='coerce')
                    if pd.notna(current_deliv_qty) and current_deliv_qty > 0:
                        window = df.iloc[pos - 99:pos + 1]
                        window_deliv_qty = pd.to_numeric(window['DELIV_QTY'], errors='coerce').dropna()
                        if len(window_deliv_qty) >= 5:
                            top_5_values = window_deliv_qty.nlargest(5).values
                            if current_deliv_qty >= min(top_5_values):
                                rank = int(sum(current_deliv_qty <= v for v in top_5_values)) + 1
                                if rank <= 5:
                                    avg_deliv_qty = window_deliv_qty.mean()
                                    ratio_vs_avg = round(current_deliv_qty / avg_deliv_qty, 2) if avg_deliv_qty > 0 else 0
                                    delivery_data.append({
                                        'SYMBOL': symbol,
                                        'DATE': date_str,
                                        'DELIV_QTY': current_deliv_qty,
                                        'AVG_DELIV_QTY_100D': round(avg_deliv_qty, 0),
                                        'RATIO_VS_AVG': ratio_vs_avg,
                                        'AVG_PRICE': curr_row.get('AVG_PRICE', 0),
                                        'RANK': rank,
                                        'Trigger_10Days': curr_row.get('Trigger_10Days', 'N/A'),
                                        'Trigger_25Days': curr_row.get('Trigger_25Days', 'N/A'),
                                        'Trigger_50Days': curr_row.get('Trigger_50Days', 'N/A'),
                                        'Trigger_100Days': curr_row.get('Trigger_100Days', 'N/A'),
                                    })
                except Exception:
                    pass

        # Save all dashboard files for this date
        pd.DataFrame(all_rows).to_csv(date_folder / 'combined_dashboard.csv', index=False)
        pd.DataFrame(trigger_rows).to_csv(date_folder / 'trigger_combined_dashboard.csv', index=False)

        for days, trig_data in trigger_results.items():
            if trig_data:
                pd.DataFrame(trig_data).to_csv(date_folder / f'Trigger_{days}Days.csv', index=False)

        if wishlist_rows:
            pd.DataFrame(wishlist_rows).to_csv(date_folder / 'wishlist_dashboard.csv', index=False)
        if wishlist_trigger_rows:
            pd.DataFrame(wishlist_trigger_rows).to_csv(date_folder / 'wishlist_trigger_changes.csv', index=False)

        if etf_rows:
            pd.DataFrame(etf_rows).to_csv(date_folder / 'etf_dashboard.csv', index=False)
        if etf_trigger_rows:
            pd.DataFrame(etf_trigger_rows).to_csv(date_folder / 'etf_trigger_changes.csv', index=False)

        if delivery_data:
            delivery_df = pd.DataFrame(delivery_data).sort_values('RANK', ascending=True)
            delivery_df.to_csv(date_folder / 'delivery_quantity_top5.csv', index=False)

        dates_created += 1

    print(f"  ✅ Created dashboards for {dates_created} new dates")
    print(f"✅ Date-based dashboards complete (total: {len(all_dates)} dates)")




# ============================================================
# STEP 8: ALL MARKET SUMMARY
# ============================================================

def create_all_market_summary():
    """Create All Market summary from combined data."""
    print(f"\n" + "="*60)
    print("Creating All Market Summary")
    print("="*60)
    
    combined_folder = CONFIG['combined_data_folder']
    all_market_folder = CONFIG['all_market_folder']
    all_market_processed_folder = CONFIG['all_market_processed_folder']
    all_market_folder.mkdir(parents=True, exist_ok=True)
    all_market_processed_folder.mkdir(parents=True, exist_ok=True)
    
    current_date = datetime.now().strftime('%Y-%m-%d')
    
    # Combine all data
    all_files = list(combined_folder.glob('*.csv'))
    if not all_files:
        print("❌ No data in Combined Data folder")
        return
    
    combined_df = pd.concat([pd.read_csv(f) for f in all_files], ignore_index=True)
    combined_df = combined_df.sort_values(by=['DATE1', 'SYMBOL'])
    
    # Remove DELIV_PER if exists
    if 'DELIV_PER' in combined_df.columns:
        combined_df = combined_df.drop(columns=['DELIV_PER'])
    
    # Calculate weighted average price
    combined_df['PRICE_VOLUME'] = pd.to_numeric(combined_df['AVG_PRICE'], errors='coerce') * pd.to_numeric(combined_df['TTL_TRD_QNTY'], errors='coerce')
    
    # Aggregate by DATE1
    agg_dict = {col: 'sum' for col in combined_df.columns if col not in ['SYMBOL', 'DATE1', 'SERIES', 'AVG_PRICE', 'PRICE_VOLUME']}
    summary_df = combined_df.groupby('DATE1').agg(agg_dict).reset_index()
    
    # Calculate weighted average price
    price_volume_sum = combined_df.groupby('DATE1')['PRICE_VOLUME'].sum()
    ttl_trd_qnty_sum = combined_df.groupby('DATE1')['TTL_TRD_QNTY'].sum()
    summary_df['AVG_PRICE'] = (price_volume_sum / ttl_trd_qnty_sum).values
    summary_df['SYMBOL'] = 'ALL_MARKET'
    summary_df['SERIES'] = 'BE/EQ'
    
    # Rearrange columns
    cols = ['SYMBOL', 'SERIES', 'DATE1'] + [col for col in summary_df.columns if col not in ['SYMBOL', 'SERIES', 'DATE1']]
    summary_df = summary_df[cols]
    
    # Save raw summary
    summary_file = all_market_folder / f'All_Market_Summary_{current_date}.csv'
    summary_df.to_csv(summary_file, index=False)
    print(f"  ✅ Raw summary: {summary_file}")
    
    # Process the summary
    processed_df = process_single_csv(summary_file)
    processed_file = all_market_processed_folder / f'All_Market_Summary_{current_date}.csv'
    processed_df.to_csv(processed_file, index=False)
    print(f"  ✅ Processed summary: {processed_file}")
    
    print(f"✅ All Market summary completed")


# ============================================================
# STEP 9: CUSTOM NIFTY INDEX SUMMARIES
# ============================================================

def create_custom_nifty_summary(txt_file):
    """Create custom NIFTY index summary from a text file."""
    txt_path = SCRIPT_DIR / txt_file
    if not txt_path.exists():
        print(f"⚠️ File '{txt_file}' not found")
        return
    
    with open(txt_path, 'r') as f:
        symbols = [line.strip().upper() for line in f.readlines() if line.strip()]
    
    if not symbols:
        print(f"⚠️ No symbols found in '{txt_file}'")
        return
    
    index_name = txt_path.stem
    print(f"\n  Processing {index_name} ({len(symbols)} symbols)...")
    
    individual_folder = CONFIG['individual_stock_folder']
    processed_folder = CONFIG['processed_data_folder']
    nifty_folder = CONFIG['nifty_folder']
    current_date = datetime.now().strftime('%Y-%m-%d')
    
    # Create folder structure
    index_folder = nifty_folder / index_name
    individual_symbols_folder = index_folder / 'Individual_Symbols'
    individual_symbols_folder.mkdir(parents=True, exist_ok=True)
    
    # Collect raw data and copy processed files
    combined_raw_df = pd.DataFrame()
    symbols_found = []
    
    for symbol in symbols:
        raw_file = individual_folder / f'{symbol}.csv'
        processed_file = processed_folder / f'{symbol}.csv'
        
        if raw_file.exists():
            df_raw = pd.read_csv(raw_file)
            combined_raw_df = pd.concat([combined_raw_df, df_raw], ignore_index=True)
            
            if processed_file.exists():
                df_processed = pd.read_csv(processed_file)
                df_processed.to_csv(individual_symbols_folder / f'{symbol}.csv', index=False)
            
            symbols_found.append(symbol)
    
    if combined_raw_df.empty:
        print(f"  ⚠️ No data found for {index_name}")
        return
    
    # Create combined summary
    combined_raw_df = combined_raw_df.sort_values(by=['DATE1', 'SYMBOL'])
    
    if 'DELIV_PER' in combined_raw_df.columns:
        combined_raw_df = combined_raw_df.drop(columns=['DELIV_PER'])
    
    combined_raw_df['PRICE_VOLUME'] = pd.to_numeric(combined_raw_df['AVG_PRICE'], errors='coerce') * pd.to_numeric(combined_raw_df['TTL_TRD_QNTY'], errors='coerce')
    
    agg_dict = {col: 'sum' for col in combined_raw_df.columns if col not in ['SYMBOL', 'DATE1', 'SERIES', 'AVG_PRICE', 'PRICE_VOLUME']}
    summary_df = combined_raw_df.groupby('DATE1').agg(agg_dict).reset_index()
    
    price_volume_sum = combined_raw_df.groupby('DATE1')['PRICE_VOLUME'].sum()
    ttl_trd_qnty_sum = combined_raw_df.groupby('DATE1')['TTL_TRD_QNTY'].sum()
    summary_df['AVG_PRICE'] = (price_volume_sum / ttl_trd_qnty_sum).values
    summary_df['SYMBOL'] = index_name
    summary_df['SERIES'] = 'BE/EQ'
    
    # Rearrange columns
    cols = ['SYMBOL', 'SERIES', 'DATE1', 'AVG_PRICE', 'TTL_TRD_QNTY', 'DELIV_QTY', 'DELIV_VOL']
    cols = [c for c in cols if c in summary_df.columns]
    cols += [c for c in summary_df.columns if c not in cols]
    summary_df = summary_df[cols]
    
    # Save and process
    raw_file = index_folder / f'{index_name}_Combined_Summary_{current_date}.csv'
    summary_df.to_csv(raw_file, index=False)
    
    processed_df = process_single_csv(raw_file)
    processed_file = index_folder / f'{index_name}_Processed_Summary_{current_date}.csv'
    processed_df.to_csv(processed_file, index=False)
    
    print(f"  ✅ {index_name}: {len(symbols_found)} symbols processed")


def create_all_nifty_summaries():
    """Create summaries for all NIFTY index files."""
    print(f"\n" + "="*60)
    print("Creating NIFTY Index Summaries")
    print("="*60)
    
    nifty_files = [
        'Nifty 50.txt',
        'Nifty small cap.txt',
        'Nifty mid cap.txt',
        'Nifty multi cap 50 - 25 - 25.txt'
    ]
    
    for txt_file in nifty_files:
        create_custom_nifty_summary(txt_file)
    
    print(f"\n✅ All NIFTY summaries completed")

# ============================================================
# INTERACTIVE WISHLIST MANAGEMENT
# ============================================================

def manage_wishlist_interactive():
    """Interactive wishlist management."""
    print("\n" + "="*60)
    print("WISHLIST MANAGEMENT")
    print("="*60)
    
    all_symbols = get_all_available_symbols()
    current_symbols = load_wishlist()
    
    while True:
        print(f"\nCurrent wishlist ({len(current_symbols)} symbols):")
        if current_symbols:
            print(", ".join(current_symbols[:20]) + ("..." if len(current_symbols) > 20 else ""))
        else:
            print("(empty)")
        
        print("\nOptions:")
        print("1. Add symbols")
        print("2. Remove symbols")
        print("3. Replace all")
        print("4. Clear all")
        print("5. View all")
        print("6. Done")
        
        choice = input("\nChoice (1-6): ").strip()
        
        if choice == '1':
            new_input = input("Enter symbols to add (comma-separated): ").strip()
            if new_input:
                new_symbols = [s.strip().upper() for s in new_input.split(',') if s.strip()]
                added = []
                for s in new_symbols:
                    if s in all_symbols and s not in current_symbols:
                        current_symbols.append(s)
                        added.append(s)
                    elif s not in all_symbols:
                        print(f"  ⚠️ '{s}' not found")
                if added:
                    save_wishlist(current_symbols)
                    print(f"  ✅ Added: {', '.join(added)}")
        
        elif choice == '2':
            remove_input = input("Enter symbols to remove (comma-separated): ").strip()
            if remove_input:
                to_remove = [s.strip().upper() for s in remove_input.split(',')]
                removed = [s for s in to_remove if s in current_symbols]
                current_symbols = [s for s in current_symbols if s not in to_remove]
                if removed:
                    save_wishlist(current_symbols)
                    print(f"  ✅ Removed: {', '.join(removed)}")
        
        elif choice == '3':
            new_input = input("Enter new wishlist (comma-separated): ").strip()
            if new_input:
                current_symbols = [s.strip().upper() for s in new_input.split(',') if s.strip().upper() in all_symbols]
                save_wishlist(current_symbols)
                print(f"  ✅ Wishlist replaced with {len(current_symbols)} symbols")
        
        elif choice == '4':
            if input("Clear all? (yes/no): ").lower() == 'yes':
                current_symbols = []
                save_wishlist(current_symbols)
                print("  ✅ Wishlist cleared")
        
        elif choice == '5':
            if current_symbols:
                for i, s in enumerate(current_symbols, 1):
                    print(f"  {i}. {s}")
        
        elif choice == '6':
            break
    
    return current_symbols


# ============================================================
# MAIN PIPELINE
# ============================================================

def run_full_pipeline(interactive_wishlist=False):
    """Run the complete data processing pipeline."""
    print("\n" + "="*60)
    print("STOCK MARKET DATA PROCESSING PIPELINE v2.0")
    print("="*60)
    print(f"Working directory: {SCRIPT_DIR}")
    print(f"Date: {datetime.now().strftime('%Y-%m-%d %H:%M:%S')}")
    
    # Ensure all directories exist
    ensure_directories()
    
    # Step 1: Combine raw CSV files
    combined_df = combine_raw_files()
    if combined_df is not None:
        save_combined_data(combined_df)
        
        # Step 2: Create individual stock files
        create_individual_stock_files(combined_df)
    
    # Step 3: Process all stocks with EMA and triggers
    process_all_stocks()
    
    # Step 4: Create all date-based dashboards
    # (combined, trigger, wishlist, ETF, delivery quantity - for every date)
    if interactive_wishlist:
        manage_wishlist_interactive()
    create_all_date_dashboards()
    
    # Step 5: All Market summary
    create_all_market_summary()
    
    # Step 6: NIFTY index summaries
    create_all_nifty_summaries()
    
    print("\n" + "="*60)
    print("✅ PIPELINE COMPLETED SUCCESSFULLY!")
    print("="*60)


# ============================================================
# ENTRY POINT
# ============================================================

if __name__ == '__main__':
    import sys
    
    # Check for command line arguments
    interactive = '--interactive' in sys.argv or '-i' in sys.argv
    
    run_full_pipeline(interactive_wishlist=interactive)
