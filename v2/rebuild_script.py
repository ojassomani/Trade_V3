"""Temporary script to rebuild New v2.py with date-based dashboards."""
import os

# Read current file
with open('New v2.py', 'r') as f:
    lines = f.readlines()

# Section: Lines 1-263 (Steps 1-3, helpers, config) - KEEP
part1 = lines[0:263]  # lines 1-263 (0-indexed: 0-262)

# Section: Lines 264-611 (Steps 4-7) - REPLACE with wishlist helpers + unified function
# Section: Lines 612-780 (Steps 8-9) - KEEP
part_steps_8_9 = lines[611:780]  # lines 612-780 (0-indexed: 611-779)

# Section: Lines 781-1041 (Steps 10-11) - REMOVE
# Section: Lines 1042-1119 (Interactive Wishlist) - KEEP
part_wishlist_interactive = lines[1041:1119]  # lines 1042-1119

# Section: Lines 1120-1189 (Pipeline + entry point) - MODIFY

new_unified_section = '''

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
        f.write('\\n'.join(symbols))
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
    print("\\n" + "="*60)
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

'''

new_pipeline = '''
# ============================================================
# MAIN PIPELINE
# ============================================================

def run_full_pipeline(interactive_wishlist=False):
    """Run the complete data processing pipeline."""
    print("\\n" + "="*60)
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
    
    print("\\n" + "="*60)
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
'''

# Assemble the new file
new_content = ''.join(part1) + new_unified_section + '\n' + ''.join(part_steps_8_9) + '\n' + ''.join(part_wishlist_interactive) + new_pipeline

with open('New v2.py', 'w') as f:
    f.write(new_content)

print(f"New file written with {len(new_content.splitlines())} lines")
print("Done!")
