#!/usr/bin/env python3
import os
import sys
import pandas as pd
import numpy as np
from datetime import datetime
import glob

# Add the Django project to the path
sys.path.append('/Users/ojassomani/Desktop/Stratergy/Trade_V1/Backend')
os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'backendFunctions.settings')

import django
django.setup()

def import_csv_files(folder_path):
    """Import CSV files from folder"""
    csv_files = glob.glob(os.path.join(folder_path, '**', '*.csv'), recursive=True)
    dataframes = []
    for file in csv_files:
        try:
            df = pd.read_csv(file)
            dataframes.append(df)
        except Exception as e:
            print(f"Error reading {file}: {e}")
            continue
    if dataframes:
        combined_df = pd.concat(dataframes, ignore_index=True)
        return combined_df
    else:
        return pd.DataFrame()

def create_symbol_dashboard(combined_df):
    """Create symbol dashboard"""
    dashboard_rows = []
    trigger_ema_days = [10, 25, 50, 100]

    for symbol in combined_df['SYMBOL'].unique():
        symbol_df = combined_df[combined_df['SYMBOL'] == symbol].sort_values(by='DATE1')
        if len(symbol_df) < 2:
            continue

        prev_row = symbol_df.iloc[-2]
        curr_row = symbol_df.iloc[-1]

        avg_price_col = next(
            (col for col in symbol_df.columns if col.replace(" ", "").upper() == "AVG_PRICE"),
            None
        )
        if not avg_price_col:
            continue

        # Construct row regardless of trigger change
        row = {
            'SYMBOL': symbol,
            'SERIES': curr_row['SERIES'],
            'DATE1_prev': prev_row['DATE1'],
            'DATE1_today': curr_row['DATE1'],
            'AVG_PRICE_prev': prev_row[avg_price_col],
            'AVG_PRICE_today': curr_row[avg_price_col],
        }

        for days in trigger_ema_days:
            row[f'EMA_{days}Days_prev'] = prev_row.get(f'EMA_{days}Days', None)
            row[f'EMA_{days}Days_today'] = curr_row.get(f'EMA_{days}Days', None)
            row[f'Trigger_{days}Days_prev'] = prev_row.get(f'Trigger_{days}Days', None)
            row[f'Trigger_{days}Days_today'] = curr_row.get(f'Trigger_{days}Days', None)

        dashboard_rows.append(row)

    dashboard_df = pd.DataFrame(dashboard_rows)
    return dashboard_df

def create_triggered_dashboard(combined_df):
    """Create dashboard with only triggered symbols"""
    dashboard_rows = []
    trigger_ema_days = [10, 25, 50, 100]
    
    for symbol in combined_df['SYMBOL'].unique():
        symbol_df = combined_df[combined_df['SYMBOL'] == symbol].sort_values(by='DATE1')
        if len(symbol_df) < 2:
            continue
        prev_row = symbol_df.iloc[-2]
        curr_row = symbol_df.iloc[-1]
        avg_price_col = next(
            (col for col in symbol_df.columns if col.replace(" ", "").upper() == "AVG_PRICE"),
            None
        )
        if not avg_price_col:
            continue

        # Only check for changes in trigger values
        trigger_changed = False
        for days in trigger_ema_days:
            trig_prev = prev_row.get(f'Trigger_{days}Days', None)
            trig_curr = curr_row.get(f'Trigger_{days}Days', None)
            if trig_prev != trig_curr:
                trigger_changed = True
                break

        if not trigger_changed:
            continue  # Skip symbols with no trigger change

        row = {
            'SYMBOL': symbol,
            'SERIES': curr_row['SERIES'],
            'DATE1_prev': prev_row['DATE1'],
            'DATE1_today': curr_row['DATE1'],
            'AVG_PRICE_prev': prev_row[avg_price_col],
            'AVG_PRICE_today': curr_row[avg_price_col],
        }
        for days in trigger_ema_days:
            row[f'EMA_{days}Days_prev'] = prev_row.get(f'EMA_{days}Days', None)
            row[f'EMA_{days}Days_today'] = curr_row.get(f'EMA_{days}Days', None)
            row[f'Trigger_{days}Days_prev'] = prev_row.get(f'Trigger_{days}Days', None)
            row[f'Trigger_{days}Days_today'] = curr_row.get(f'Trigger_{days}Days', None)
        dashboard_rows.append(row)
    dashboard_df = pd.DataFrame(dashboard_rows)
    return dashboard_df

def create_trigger_specific_csvs(combined_df, date_folder):
    """Create separate CSV files for each trigger period (10, 25, 50, 100 days)"""
    trigger_ema_days = [10, 25, 50, 100]
    current_date = datetime.now().strftime('%Y-%m-%d')
    
    for days in trigger_ema_days:
        trigger_rows = []
        
        for symbol in combined_df['SYMBOL'].unique():
            symbol_df = combined_df[combined_df['SYMBOL'] == symbol].sort_values(by='DATE1')
            if len(symbol_df) < 2:
                continue
                
            prev_row = symbol_df.iloc[-2]
            curr_row = symbol_df.iloc[-1]
            
            avg_price_col = next(
                (col for col in symbol_df.columns if col.replace(" ", "").upper() == "AVG_PRICE"),
                None
            )
            if not avg_price_col:
                continue
            
            # Check if this specific trigger period has a change
            trig_prev = prev_row.get(f'Trigger_{days}Days', None)
            trig_curr = curr_row.get(f'Trigger_{days}Days', None)
            
            # Only include if both values are not null/nan and they are different
            if (trig_prev is not None and trig_curr is not None and 
                pd.notna(trig_prev) and pd.notna(trig_curr) and 
                str(trig_prev).lower() != 'nan' and str(trig_curr).lower() != 'nan' and
                trig_prev != trig_curr):
                row = {
                    'SYMBOL': symbol,
                    'SERIES': curr_row['SERIES'],
                    'DATE1_prev': prev_row['DATE1'],
                    'DATE1_today': curr_row['DATE1'],
                    'AVG_PRICE_prev': prev_row[avg_price_col],
                    'AVG_PRICE_today': curr_row[avg_price_col],
                    f'EMA_{days}Days_prev': prev_row.get(f'EMA_{days}Days', None),
                    f'EMA_{days}Days_today': curr_row.get(f'EMA_{days}Days', None),
                    f'Trigger_{days}Days_prev': trig_prev,
                    f'Trigger_{days}Days_today': trig_curr,
                    'Trigger_Change': f"{trig_prev} → {trig_curr}"
                }
                trigger_rows.append(row)
        
        if trigger_rows:
            trigger_df = pd.DataFrame(trigger_rows)
            output_file = os.path.join(date_folder, f'Trigger_{days}Days_{current_date}.csv')
            trigger_df.to_csv(output_file, index=False)
            print(f"✅ Saved {days}-day trigger changes to: {output_file}")
        else:
            print(f"⚠️ No {days}-day trigger changes found")
def main():
    print("Regenerating dashboard files...")
    
    # Paths
    processed_data_folder = '/Users/ojassomani/Desktop/Stratergy/Trade_V1/Stratergy/ProcessedData'
    dashboard_folder = '/Users/ojassomani/Desktop/Stratergy/Trade_V1/Stratergy/Combined_Dashboard'
    
    # Import data
    print(f"Importing data from: {processed_data_folder}")
    combined_df = import_csv_files(processed_data_folder)
    
    if combined_df.empty:
        print("No data found in ProcessedData folder!")
        return
    
    print(f"Found {len(combined_df)} total records")
    print(f"Symbols: {combined_df['SYMBOL'].nunique()}")
    
    # Create all symbols dashboard
    all_dashboard_df = create_symbol_dashboard(combined_df)
    print(f"Created all dashboard with {len(all_dashboard_df)} rows")
    
    # Create triggered symbols dashboard
    triggered_dashboard_df = create_triggered_dashboard(combined_df)
    print(f"Created triggered dashboard with {len(triggered_dashboard_df)} rows")
    
    # Save to latest date folder
    current_date = datetime.now().strftime('%Y-%m-%d')
    date_folder = os.path.join(dashboard_folder, current_date)
    os.makedirs(date_folder, exist_ok=True)
    
    all_output_file = os.path.join(date_folder, 'no_trigger_combined_dashboard.csv')
    triggered_output_file = os.path.join(date_folder, 'trigger_combined_dashboard.csv')
    
    all_dashboard_df.to_csv(all_output_file, index=False)
    triggered_dashboard_df.to_csv(triggered_output_file, index=False)
    
    print(f"✅ Saved all dashboard to: {all_output_file}")
    print(f"✅ Saved triggered dashboard to: {triggered_output_file}")
    
    # Create individual trigger CSV files
    print("\nCreating individual trigger CSV files...")
    create_trigger_specific_csvs(combined_df, date_folder)
    
    print("Dashboard regeneration complete!")

if __name__ == "__main__":
    main()
