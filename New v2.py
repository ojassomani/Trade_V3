import numpy as np
import pandas as pd
import os
from datetime import datetime
import glob


folder_path = 'File'
# concating all the csv files in folder
all_files = os.listdir(folder_path)
csv_files = [f for f in all_files if f.endswith('.csv')]
# Read CSVs, strip column names, and filter out files without 'DATE1'
df_list = []
for f in csv_files:
	df = pd.read_csv(os.path.join(folder_path, f))
	df.columns = df.columns.str.strip()  # Remove leading/trailing spaces
	if 'DATE1' in df.columns and 'SYMBOL' in df.columns:
		df_list.append(df)
combined_df = pd.concat(df_list, ignore_index=True)
# sort according to symbol then date
combined_df['DATE1'] = pd.to_datetime(combined_df['DATE1'])
combined_df = combined_df.sort_values(by=['SYMBOL', 'DATE1'], ascending=[True, True])
# reset index
combined_df.reset_index(drop=True, inplace=True)
# Fill missing values in 'DELIV_QTY' with 'TTL_TRD_QNTY' if 'DELIV_QTY' is '-' or NaN
combined_df['DELIV_QTY'] = combined_df.apply(
    lambda row: row['TTL_TRD_QNTY'] if (str(row['DELIV_QTY']).strip() == '-' or pd.isna(row['DELIV_QTY'])) else row['DELIV_QTY'],
    axis=1
)
# Strip any leading or trailing whitespace from column names
combined_df.columns = combined_df.columns.str.strip()

# Process the 'SERIES' column
combined_df['SERIES'] = combined_df['SERIES'].astype(str).str.strip().str.upper()
combined_df = combined_df[combined_df['SERIES'].isin(['EQ', 'BE'])]
# add a new column 'DELIV_VOL' rounded to two decimal places
combined_df['DELIV_VOL'] = (pd.to_numeric(combined_df['DELIV_QTY'], errors='coerce') * combined_df['AVG_PRICE']).round(0)
#removing duplicate rows
combined_df = combined_df.drop_duplicates(subset=['SYMBOL', 'DATE1'], keep='last')
# remove rows with NaN in 'SYMBOL' or 'DATE1'
combined_df = combined_df.dropna(subset=['SYMBOL', 'DATE1'])

import os

output_folder = 'Combined Data'
os.makedirs(output_folder, exist_ok=True)

max_rows_per_file = 1000000  # Set your desired max rows per CSV
num_rows = len(combined_df)
num_files = (num_rows // max_rows_per_file) + (1 if num_rows % max_rows_per_file else 0)

for i in range(num_files):
    start_row = i * max_rows_per_file
    end_row = start_row + max_rows_per_file
    chunk = combined_df.iloc[start_row:end_row]
    output_path = os.path.join(output_folder, f'df_sorted_part{i+1}.csv')
    print(f"Saving to: {os.path.abspath(output_path)}")
    chunk.to_csv(output_path, index=False)

print("Data saved successfully.")

# Define the base folder for separated data
separated_data_folder = 'Individual Stock Data'

# Create the base folder if it doesn't exist
os.makedirs(separated_data_folder, exist_ok=True)
# Group the data by SYMBOL and save each group as a separate CSV file in the base folder
for symbol, group in combined_df.groupby('SYMBOL'):
    csv_path = os.path.join(separated_data_folder, f"{symbol}.csv")
    group.to_csv(csv_path, index=False)
    print(f"Data for SYMBOL '{symbol}' saved in: {csv_path}")

def get_csv_files(folder_path):
    csv_files = []
    for root, dirs, files in os.walk(folder_path):
        for file in files:
            if file.endswith('.csv'):
                csv_files.append(os.path.join(root, file))
    return csv_files

def process_csvs(folder_path):
    all_csv = get_csv_files(folder_path)
    processed_dataframes = {}

    for csv in all_csv:
        df = pd.read_csv(csv)

        df['DATE1'] = pd.to_datetime(df['DATE1'], errors='coerce')
        df['DELIV_QTY'] = pd.to_numeric(df['DELIV_QTY'], errors='coerce')
        df['AVG_PRICE'] = pd.to_numeric(df['AVG_PRICE'], errors='coerce')
        df['TTL_TRD_QNTY'] = pd.to_numeric(df.get('TTL_TRD_QNTY'), errors='coerce')
        df['DELIV_QTY'] = df['DELIV_QTY'].fillna(df['TTL_TRD_QNTY'])

        def weighted_avg_price_days(df):
            days_list = [10, 25, 50, 100]
            for days in days_list:
                df[f'Weighted_Avg_{days}Days'] = (
                    df['DELIV_VOL'].rolling(days).sum() / df['DELIV_QTY'].rolling(days).sum()
                )
            return df

        df = weighted_avg_price_days(df)

        def ema_days_correct(df, day, weighted_col, ema_col):
            alpha = [0.18, 0.08, 0.04, 0.02]
            # for 10 days ema, we use value of alpha[0], for 25 days we use value of alpha[1] and so on...
            # now use if condition to select alpha based on day
            if day == 10:
                a = alpha[0]
            elif day == 25:
                a = alpha[1]
            elif day == 50:
                a = alpha[2]
            elif day == 100:
                a = alpha[3]
            
            ema_values = [np.nan] * len(df)

            if day - 1 < len(df):
                ema_values[day - 1] = df[weighted_col].iloc[day - 1]

                for i in range(day, len(df)):
                    current_weighted_avg = df[weighted_col].iloc[i]
                    previous_ema = ema_values[i - 1]
                    if pd.notna(current_weighted_avg) and pd.notna(previous_ema):
                        ema_values[i] = previous_ema * (1 - a) + current_weighted_avg * a
                    else:
                        ema_values[i] = np.nan

            df[ema_col] = ema_values
            return df

        df = ema_days_correct(df, 10, 'Weighted_Avg_10Days', 'EMA_10Days')
        df = ema_days_correct(df, 25, 'Weighted_Avg_25Days', 'EMA_25Days')
        df = ema_days_correct(df, 50, 'Weighted_Avg_50Days', 'EMA_50Days')
        df = ema_days_correct(df, 100, 'Weighted_Avg_100Days', 'EMA_100Days')

        def trig_days(N, df, ema_col, compare_col):
            trig_values = [np.nan] * len(df)
            for i in range(N, len(df)):
                if pd.notna(df[ema_col].iloc[i]) and pd.notna(df[compare_col].iloc[i]):
                    if df[ema_col].iloc[i] > df[compare_col].iloc[i]:
                        trig_values[i] = "sell"
                    else:
                        trig_values[i] = "buy"
                if pd.notna(df[ema_col].iloc[i]) and pd.notna(df[compare_col].iloc[i]):
                    if df[ema_col].iloc[i] > df[compare_col].iloc[i]:
                        trig_values[i] = "sell"
                    else:
                        trig_values[i] = "buy"
            df[f'Trigger_{N}Days'] = trig_values
            return df

        compare_val = "AVG_PRICE"
        df = trig_days(10, df, 'EMA_10Days', compare_val)
        df = trig_days(25, df, 'EMA_25Days', compare_val)
        df = trig_days(50, df, 'EMA_50Days', compare_val)
        df = trig_days(100, df, 'EMA_100Days', compare_val)

        filename = os.path.basename(csv)
        processed_dataframes[filename] = df

    return processed_dataframes

# Run the processing
result = process_csvs('Individual Stock Data')
def export_processed_data(dataframes_dict, export_base='ProcessedData'):
    os.makedirs(export_base, exist_ok=True)

    for filename, df in dataframes_dict.items():
        output_path = os.path.join(export_base, filename)
        df.to_csv(output_path, index=False)

    print(f"✅ Export completed to '{export_base}'.")

# Use after processing:
export_processed_data(result)

def process_files():
    folder_path = 'ProcessedData'
    base_output_folder = 'dashboard_data'
    today_str = datetime.today().strftime('%Y-%m-%d')
    output_folder = os.path.join(base_output_folder, today_str)

    if not os.path.exists(folder_path):
        print(f"Input folder '{folder_path}' does not exist.")
        return

    if not os.path.exists(output_folder):
        os.makedirs(output_folder)
        print(f"Created output folder '{output_folder}'.")

    triggers = [
        ('Trigger_10Days', 'EMA_10Days'),
        ('Trigger_25Days', 'EMA_25Days'),
        ('Trigger_50Days', 'EMA_50Days'),
        ('Trigger_100Days', 'EMA_100Days')
    ]
    results = {trigger: [] for trigger, _ in triggers}

    files_found = False
    for root, dirs, files in os.walk(folder_path):
        for filename in files:
            if filename.lower().endswith('.csv'):
                files_found = True
                file_path = os.path.join(root, filename)
                print(f"Processing file: {file_path}")
                try:
                    df = pd.read_csv(file_path)
                except Exception as e:
                    print(f"Could not read {filename}: {e}")
                    continue

                if len(df) < 2:
                    print(f"File {filename} has less than 2 rows, skipping.")
                    continue

                df.columns = [col.upper() for col in df.columns]

                price_cols = ['CLOSE', 'CLOSE_PRICE']
                volume_cols = ['VOLUME', 'DELIV_VOL']

                price_col = next((col for col in price_cols if col in df.columns), None)
                volume_col = next((col for col in volume_cols if col in df.columns), None)

                required_cols = ['SYMBOL', 'AVG_PRICE']
                missing = [col for col in required_cols if col not in df.columns]
                if price_col is None or volume_col is None or missing:
                    print(f"Missing columns in {filename}: price_col={price_col}, volume_col={volume_col}, missing={missing}. Skipping file.")
                    continue

                last_day = df.iloc[-1]
                second_last_day = df.iloc[-2]

                for trigger, ema_col in triggers:
                    trigger_col = trigger.upper()
                    ema_col_upper = ema_col.upper()
                    if trigger_col not in df.columns or ema_col_upper not in df.columns:
                        print(f"Missing {trigger_col} or {ema_col_upper} in {filename}, skipping trigger.")
                        continue
                    try:
                        second_last_val = str(second_last_day[trigger_col]).strip().lower()
                        last_val = str(last_day[trigger_col]).strip().lower()

                        if (second_last_val == 'sell' and last_val == 'buy') or (second_last_val == 'buy' and last_val == 'sell'):
                            change_price = last_day[price_col] - second_last_day[price_col]
                            change_volume = last_day[volume_col] - second_last_day[volume_col]
                            percentage_change_price = (change_price / second_last_day[price_col]) * 100
                            
                            # Find the last trigger change date (excluding the current one)
                            last_trigger_change_date = None
                            if len(df) > 2:
                                # Look back through the dataframe to find the last trigger change
                                for i in range(len(df) - 2, 0, -1):
                                    curr_trigger = str(df[trigger_col].iloc[i]).strip().lower()
                                    prev_trigger = str(df[trigger_col].iloc[i-1]).strip().lower()
                                    
                                    if pd.notna(curr_trigger) and pd.notna(prev_trigger):
                                        if (prev_trigger == 'sell' and curr_trigger == 'buy') or (prev_trigger == 'buy' and curr_trigger == 'sell'):
                                            last_trigger_change_date = df['DATE1'].iloc[i]
                                            break

                            results[trigger].append({
                                'Symbol': last_day['SYMBOL'],
                                'Change_Price': change_price,
                                'Change_Volume': change_volume,
                                'EMA_XDays': last_day[ema_col_upper],
                                'AVG_PRICE': last_day['AVG_PRICE'],
                                'Percentage_Change_Price': percentage_change_price,
                                'Trigger_Status': last_day[trigger_col],
                                'Last_Trigger_Change': last_trigger_change_date if last_trigger_change_date else 'N/A'
                            })
                    except Exception as e:
                        print(f"Error processing {filename} for {trigger}: {e}")

    if not files_found:
        print(f"No CSV files found in '{folder_path}' or its subfolders.")

    for trigger, data in results.items():
        if data:
            output_df = pd.DataFrame(data)
            output_file_path = os.path.join(output_folder, f'{trigger}.csv')
            output_df.to_csv(output_file_path, index=False)
            print(f"Processed {len(data)} entries for {trigger}. Output saved to {output_file_path}.")
        else:
            print(f"No data found for {trigger}.")

process_files()
print("Processing complete. Check the 'dashboard_data/<date>' folder for output files.")

def import_csv_files(folder_path):
    csv_files = glob.glob(os.path.join(folder_path, '**', '*.csv'), recursive=True)
    dataframes = []
    for file in csv_files:
        df = pd.read_csv(file)
        dataframes.append(df)
    combined_df = pd.concat(dataframes, ignore_index=True)
    return combined_df

def create_symbol_dashboard(combined_df):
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
            print(f"Missing 'AVG_PRICE' column for symbol {symbol}. Available columns: {list(symbol_df.columns)}")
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

def main():
    # ...existing code...
    folder_path = 'ProcessedData'
    combined_df = import_csv_files(folder_path)
    dashboard_df = create_symbol_dashboard(combined_df)
    dashboard_folder = 'Combined_Dashboard'
    if not os.path.exists(dashboard_folder):
        os.makedirs(dashboard_folder)
    from datetime import datetime
    current_date = datetime.now().strftime('%Y-%m-%d')
    date_folder = os.path.join(dashboard_folder, current_date)
    if not os.path.exists(date_folder):
        os.makedirs(date_folder)
    output_file = os.path.join(date_folder, 'trigger_combined_dashboard.csv')
    dashboard_df.to_csv(output_file, index=False)
    print(f"Symbol dashboard saved to {output_file}")

main()

def import_csv_files(folder_path):
    csv_files = glob.glob(os.path.join(folder_path, '**', '*.csv'), recursive=True)
    dataframes = []
    for file in csv_files:
        df = pd.read_csv(file)
        dataframes.append(df)
    combined_df = pd.concat(dataframes, ignore_index=True)
    return combined_df

def create_symbol_dashboard(combined_df):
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
            print(f"Missing 'AVG_PRICE' column for symbol {symbol}. Available columns: {list(symbol_df.columns)}")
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

def main():
    folder_path = 'ProcessedData'
    combined_df = import_csv_files(folder_path)
    dashboard_df = create_symbol_dashboard(combined_df)

    dashboard_folder = 'Combined_Dashboard'
    if not os.path.exists(dashboard_folder):
        os.makedirs(dashboard_folder)

    current_date = datetime.now().strftime('%Y-%m-%d')
    date_folder = os.path.join(dashboard_folder, current_date)
    if not os.path.exists(date_folder):
        os.makedirs(date_folder)

    output_file = os.path.join(date_folder, 'no_trigger_combined_dashboard.csv')
    dashboard_df.to_csv(output_file, index=False)
    print(f"Symbol dashboard saved to {output_file}")

main()



#now we create a function to create a wishlist dashboard from the processed data
# we start by user input of symbols they wanna track then get the data for these symbols in a wishlist folder (missing or created should be handled)
# we need to store this user input somewhere persistent like a text file or a simple database so that next time user runs the code it can read from there
# in that folder we need the copy of the processed data for these symbols only in a processed data folder apart from that we need a folder with trigger changes of these symbols only

def load_wishlist():
    """Load wishlist symbols from file. Returns list of symbols."""
    wishlist_file = 'wishlist_symbols.txt'
    if os.path.exists(wishlist_file):
        with open(wishlist_file, 'r') as f:
            symbols = [line.strip().upper() for line in f.readlines() if line.strip()]
        print(f"Loaded {len(symbols)} symbols from wishlist: {', '.join(symbols)}")
        return symbols
    return []

def save_wishlist(symbols):
    """Save wishlist symbols to file."""
    wishlist_file = 'wishlist_symbols.txt'
    with open(wishlist_file, 'w') as f:
        for symbol in symbols:
            f.write(f"{symbol.upper()}\n")
    print(f"Saved {len(symbols)} symbols to wishlist")

def find_similar_symbol(input_symbol, all_symbols, threshold=0.7):
    """Find similar symbol names using fuzzy matching."""
    from difflib import get_close_matches
    
    input_symbol = input_symbol.upper().strip()
    
    # Try exact match first
    if input_symbol in all_symbols:
        return input_symbol
    
    # Try fuzzy matching
    matches = get_close_matches(input_symbol, all_symbols, n=5, cutoff=threshold)
    
    if matches:
        print(f"\n  Symbol '{input_symbol}' not found exactly. Did you mean:")
        for i, match in enumerate(matches, 1):
            print(f"    {i}. {match}")
        print(f"    {len(matches) + 1}. Skip this symbol")
        
        choice = input(f"  Enter choice (1-{len(matches) + 1}): ").strip()
        
        try:
            choice_num = int(choice)
            if 1 <= choice_num <= len(matches):
                return matches[choice_num - 1]
        except ValueError:
            pass
    
    return None

def get_all_available_symbols():
    """Get list of all available symbols from processed data."""
    processed_folder = 'ProcessedData'
    if not os.path.exists(processed_folder):
        return []
    
    symbols = []
    for filename in os.listdir(processed_folder):
        if filename.endswith('.csv'):
            symbol = filename.replace('.csv', '')
            symbols.append(symbol.upper())
    
    return symbols

def get_user_wishlist_input():
    """Get wishlist symbols from user input with multiple edit options."""
    print("\n========================================")
    print("WISHLIST SETUP")
    print("========================================")
    
    # Get all available symbols for fuzzy matching
    all_available_symbols = get_all_available_symbols()
    
    # Load existing wishlist
    current_symbols = load_wishlist()
    
    while True:
        print("\n" + "="*40)
        if current_symbols:
            print(f"Current wishlist ({len(current_symbols)} symbols):")
            print(", ".join(current_symbols))
        else:
            print("Current wishlist: Empty")
        
        print("\n" + "="*40)
        print("Options:")
        print("1. Add more symbols")
        print("2. Remove symbols")
        print("3. Replace entire wishlist")
        print("4. Clear all symbols")
        print("5. View current wishlist")
        print("6. Finish and continue")
        print("="*40)
        
        choice = input("\nEnter your choice (1-6): ").strip()
        
        if choice == '1':
            print("\nEnter symbols to ADD (comma-separated, e.g., RELIANCE,TCS,INFY):")
            new_input = input("Symbols: ").strip()
            if new_input:
                input_symbols = [s.strip().upper() for s in new_input.split(',') if s.strip()]
                validated_symbols = []
                
                for symbol in input_symbols:
                    if symbol in all_available_symbols:
                        validated_symbols.append(symbol)
                        print(f"  ✓ Added: {symbol}")
                    else:
                        similar = find_similar_symbol(symbol, all_available_symbols)
                        if similar:
                            validated_symbols.append(similar)
                            print(f"  ✓ Added: {similar} (corrected from {symbol})")
                        else:
                            print(f"  ✗ Skipped: {symbol} (not found)")
                
                if validated_symbols:
                    current_symbols = list(set(current_symbols + validated_symbols))
                    save_wishlist(current_symbols)
                    print(f"\n✓ Successfully added {len(validated_symbols)} symbol(s)")
        
        elif choice == '2':
            if not current_symbols:
                print("\nWishlist is already empty!")
                continue
            
            print("\nCurrent symbols:")
            for i, symbol in enumerate(current_symbols, 1):
                print(f"  {i}. {symbol}")
            
            print("\nEnter symbol numbers to REMOVE (comma-separated, e.g., 1,3,5):")
            print("Or enter symbol names (comma-separated, e.g., RELIANCE,TCS):")
            remove_input = input("Remove: ").strip()
            
            if remove_input:
                to_remove = set()
                
                # Check if input is numbers or symbol names
                for item in remove_input.split(','):
                    item = item.strip()
                    
                    # Try as number first
                    try:
                        idx = int(item) - 1
                        if 0 <= idx < len(current_symbols):
                            to_remove.add(current_symbols[idx])
                    except ValueError:
                        # Try as symbol name
                        symbol = item.upper()
                        if symbol in current_symbols:
                            to_remove.add(symbol)
                        else:
                            print(f"  ✗ Symbol '{symbol}' not in wishlist")
                
                if to_remove:
                    current_symbols = [s for s in current_symbols if s not in to_remove]
                    save_wishlist(current_symbols)
                    print(f"\n✓ Removed {len(to_remove)} symbol(s): {', '.join(to_remove)}")
        
        elif choice == '3':
            print("\nEnter NEW symbols to REPLACE entire wishlist (comma-separated):")
            new_input = input("Symbols: ").strip()
            if new_input:
                input_symbols = [s.strip().upper() for s in new_input.split(',') if s.strip()]
                validated_symbols = []
                
                for symbol in input_symbols:
                    if symbol in all_available_symbols:
                        validated_symbols.append(symbol)
                        print(f"  ✓ Added: {symbol}")
                    else:
                        similar = find_similar_symbol(symbol, all_available_symbols)
                        if similar:
                            validated_symbols.append(similar)
                            print(f"  ✓ Added: {similar} (corrected from {symbol})")
                        else:
                            print(f"  ✗ Skipped: {symbol} (not found)")
                
                if validated_symbols:
                    current_symbols = validated_symbols
                    save_wishlist(current_symbols)
                    print(f"\n✓ Wishlist replaced with {len(validated_symbols)} symbol(s)")
                else:
                    print("\n✗ No valid symbols provided. Wishlist unchanged.")
        
        elif choice == '4':
            confirm = input("\nAre you sure you want to clear the entire wishlist? (yes/no): ").strip().lower()
            if confirm in ['yes', 'y']:
                current_symbols = []
                save_wishlist(current_symbols)
                print("\n✓ Wishlist cleared")
        
        elif choice == '5':
            if current_symbols:
                print(f"\nCurrent wishlist ({len(current_symbols)} symbols):")
                for i, symbol in enumerate(current_symbols, 1):
                    print(f"  {i}. {symbol}")
            else:
                print("\nWishlist is empty")
        
        elif choice == '6':
            print("\n✓ Wishlist setup completed")
            return current_symbols
        
        else:
            print("\n✗ Invalid choice. Please enter 1-6.")

def create_wishlist_dashboard(wishlist_symbols):
    """Create wishlist dashboard with processed data and trigger changes."""
    if not wishlist_symbols:
        print("\nNo symbols in wishlist. Skipping wishlist dashboard creation.")
        return
    
    print(f"\n========================================")
    print(f"Creating Wishlist Dashboard for {len(wishlist_symbols)} symbols")
    print("========================================")
    
    # Create wishlist folder structure
    wishlist_folder = 'Wishlist_Dashboard'
    wishlist_processed_folder = os.path.join(wishlist_folder, 'Processed_Data')
    wishlist_trigger_folder = os.path.join(wishlist_folder, 'Trigger_Changes')
    
    os.makedirs(wishlist_processed_folder, exist_ok=True)
    os.makedirs(wishlist_trigger_folder, exist_ok=True)
    
    processed_folder = 'ProcessedData'
    
    symbols_found = []
    symbols_not_found = []
    
    # Copy processed data for wishlist symbols
    for symbol in wishlist_symbols:
        processed_file = os.path.join(processed_folder, f'{symbol}.csv')
        
        if os.path.exists(processed_file):
            # Copy processed data
            symbol_df = pd.read_csv(processed_file)
            wishlist_processed_file = os.path.join(wishlist_processed_folder, f'{symbol}.csv')
            symbol_df.to_csv(wishlist_processed_file, index=False)
            
            # Create trigger summary for this symbol
            trigger_data = []
            for days in [10, 25, 50, 100]:
                trigger_col = f'Trigger_{days}Days'
                ema_col = f'EMA_{days}Days'
                
                if trigger_col in symbol_df.columns and len(symbol_df) > 0:
                    latest_trigger = symbol_df[trigger_col].iloc[-1]
                    latest_ema = symbol_df[ema_col].iloc[-1] if ema_col in symbol_df.columns else None
                    latest_date = symbol_df['DATE1'].iloc[-1]
                    latest_price = symbol_df['AVG_PRICE'].iloc[-1] if 'AVG_PRICE' in symbol_df.columns else symbol_df.get(' AVG_PRICE', [None]).iloc[-1]
                    
                    trigger_data.append({
                        'SYMBOL': symbol,
                        'DAYS': days,
                        'TRIGGER': latest_trigger,
                        'EMA': latest_ema,
                        'DATE': latest_date,
                        'PRICE': latest_price
                    })
            
            if trigger_data:
                trigger_df = pd.DataFrame(trigger_data)
                wishlist_trigger_file = os.path.join(wishlist_trigger_folder, f'{symbol}_trigger_summary.csv')
                trigger_df.to_csv(wishlist_trigger_file, index=False)
            
            symbols_found.append(symbol)
        else:
            symbols_not_found.append(symbol)
    
    print(f"\nWishlist Summary:")
    print(f"  Found: {len(symbols_found)} symbols")
    if symbols_found:
        print(f"    {', '.join(symbols_found)}")
    
    if symbols_not_found:
        print(f"  Not Found: {len(symbols_not_found)} symbols")
        print(f"    {', '.join(symbols_not_found)}")
        print(f"  (These symbols may not exist in the processed data)")
    
    # Create consolidated wishlist dashboard
    if symbols_found:
        print(f"\nCreating consolidated wishlist dashboard...")
        
        wishlist_data = []
        for symbol in symbols_found:
            processed_file = os.path.join(wishlist_processed_folder, f'{symbol}.csv')
            symbol_df = pd.read_csv(processed_file)
            
            if len(symbol_df) >= 1:
                # Get current row and previous row if available
                curr_row = symbol_df.iloc[-1]
                prev_row = symbol_df.iloc[-2] if len(symbol_df) >= 2 else None
                
                # Handle both 'AVG_PRICE' and ' AVG_PRICE' column names
                avg_price_col = 'AVG_PRICE' if 'AVG_PRICE' in symbol_df.columns else ' AVG_PRICE'
                
                row = {
                    'SYMBOL': symbol,
                    'DATE_prev': prev_row['DATE1'] if prev_row is not None else 'N/A',
                    'DATE_today': curr_row['DATE1'],
                    'AVG_PRICE_prev': prev_row[avg_price_col] if prev_row is not None else 'N/A',
                    'AVG_PRICE_today': curr_row[avg_price_col],
                }
                
                for days in [10, 25, 50, 100]:
                    ema_col = f'EMA_{days}Days'
                    trigger_col = f'Trigger_{days}Days'
                    
                    row[f'EMA_{days}_prev'] = prev_row.get(ema_col, 'N/A') if prev_row is not None else 'N/A'
                    row[f'EMA_{days}_today'] = curr_row.get(ema_col, 'N/A')
                    row[f'TRIGGER_{days}_prev'] = prev_row.get(trigger_col, 'N/A') if prev_row is not None else 'N/A'
                    row[f'TRIGGER_{days}_today'] = curr_row.get(trigger_col, 'N/A')
                
                wishlist_data.append(row)
        
        if wishlist_data:
            wishlist_dashboard_df = pd.DataFrame(wishlist_data)
            current_date = datetime.now().strftime('%Y-%m-%d')
            
            # Create folder for combined dashboard
            combined_dashboard_folder = os.path.join(wishlist_folder, 'Wishlisted Symbol Combined Dashboard')
            os.makedirs(combined_dashboard_folder, exist_ok=True)
            
            dashboard_file = os.path.join(combined_dashboard_folder, f'wishlist_dashboard_{current_date}.csv')
            wishlist_dashboard_df.to_csv(dashboard_file, index=False)
            print(f"Wishlist dashboard saved to {dashboard_file}")
        
    print(f"\nWishlist dashboard creation completed!")
    print(f"Location: {wishlist_folder}")

# Run wishlist dashboard creation
wishlist_symbols = get_user_wishlist_input()
if wishlist_symbols:
    create_wishlist_dashboard(wishlist_symbols)
 
 # Now we need to create a folder in this wishlist dashboard which will add files only if there is a trigger change for these symbols and this file will be saved in name format as Wishlist_SYMBOL_Trigger_Change_<date>.csv and will have the same format as the combined dashboard but will have only those symbols which had a trigger change on the latest day compared to previous day.
def create_wishlist_trigger_changes(wishlist_symbols):
    """Create wishlist trigger changes dashboard."""
    if not wishlist_symbols:
        print("\nNo symbols in wishlist. Skipping wishlist trigger changes creation.")
        return
    
    print(f"\n========================================")
    print(f"Creating Wishlist Trigger Changes Dashboard for {len(wishlist_symbols)} symbols")
    print("========================================")
    
    wishlist_folder = 'Wishlist_Dashboard'
    trigger_changes_folder = os.path.join(wishlist_folder, 'Trigger_Changes_Only')
    os.makedirs(trigger_changes_folder, exist_ok=True)
    
    trigger_change_data = []
    
    for symbol in wishlist_symbols:
        processed_file = os.path.join('ProcessedData', f'{symbol}.csv')
        
        if os.path.exists(processed_file):
            symbol_df = pd.read_csv(processed_file)
            if len(symbol_df) < 2:
                continue
            
            prev_row = symbol_df.iloc[-2]
            curr_row = symbol_df.iloc[-1]
            
            avg_price_col = 'AVG_PRICE' if 'AVG_PRICE' in symbol_df.columns else ' AVG_PRICE'
            
            trigger_changed = False
            for days in [10, 25, 50, 100]:
                trig_prev = prev_row.get(f'Trigger_{days}Days', None)
                trig_curr = curr_row.get(f'Trigger_{days}Days', None)
                if trig_prev != trig_curr:
                    trigger_changed = True
                    break
            
            if trigger_changed:
                row = {
                    'SYMBOL': symbol,
                    'DATE1_prev': prev_row['DATE1'],
                    'DATE1_today': curr_row['DATE1'],
                    'AVG_PRICE_prev': prev_row[avg_price_col],
                    'AVG_PRICE_today': curr_row[avg_price_col],
                }
                
                for days in [10, 25, 50, 100]:
                    row[f'EMA_{days}Days_prev'] = prev_row.get(f'EMA_{days}Days', None)
                    row[f'EMA_{days}Days_today'] = curr_row.get(f'EMA_{days}Days', None)
                    row[f'Trigger_{days}Days_prev'] = prev_row.get(f'Trigger_{days}Days', None)
                    row[f'Trigger_{days}Days_today'] = curr_row.get(f'Trigger_{days}Days', None)
                
                trigger_change_data.append(row)
    
    if trigger_change_data:
        trigger_changes_df = pd.DataFrame(trigger_change_data)
        current_date = datetime.now().strftime('%Y-%m-%d')
        trigger_changes_file = os.path.join(trigger_changes_folder, f'Wishlist_Trigger_Changes_{current_date}.csv')
        trigger_changes_df.to_csv(trigger_changes_file, index=False)
        print(f"Wishlist trigger changes dashboard saved to {trigger_changes_file}")
    print(f"\nWishlist trigger changes creation completed!")
create_wishlist_trigger_changes(wishlist_symbols)
# now we need to create a new dashboard for symbols which contains letter "ETF" in them from the processed data folder and save it in a new folder called ETF_Dashboard with date folder inside it.
# this dashboard will have the same format as the combined dashboard but will contain only symbols with "ETF" in their name.
def create_etf_dashboard():
    """Create ETF dashboard from processed data."""
    print(f"\n========================================")
    print(f"Creating ETF Dashboard")
    print("========================================")
    
    processed_folder = 'ProcessedData'
    etf_dashboard_folder = 'ETF_Dashboard'
    current_date = datetime.now().strftime('%Y-%m-%d')
    date_folder = os.path.join(etf_dashboard_folder, current_date)
    os.makedirs(date_folder, exist_ok=True)
    
    etf_data = []
    
    for filename in os.listdir(processed_folder):
        if filename.endswith('.csv') and 'ETF' in filename.upper():
            symbol = filename.replace('.csv', '')
            processed_file = os.path.join(processed_folder, filename)
            symbol_df = pd.read_csv(processed_file)
            
            if len(symbol_df) < 2:
                continue
            
            prev_row = symbol_df.iloc[-2]
            curr_row = symbol_df.iloc[-1]
            
            avg_price_col = 'AVG_PRICE' if 'AVG_PRICE' in symbol_df.columns else ' AVG_PRICE'
            
            row = {
                'SYMBOL': symbol,
                'DATE1_prev': prev_row['DATE1'],
                'DATE1_today': curr_row['DATE1'],
                'AVG_PRICE_prev': prev_row[avg_price_col],
                'AVG_PRICE_today': curr_row[avg_price_col],
            }
            
            for days in [10, 25, 50, 100]:
                row[f'EMA_{days}Days_prev'] = prev_row.get(f'EMA_{days}Days', None)
                row[f'EMA_{days}Days_today'] = curr_row.get(f'EMA_{days}Days', None)
                row[f'Trigger_{days}Days_prev'] = prev_row.get(f'Trigger_{days}Days', None)
                row[f'Trigger_{days}Days_today'] = curr_row.get(f'Trigger_{days}Days', None)
            
            etf_data.append(row)
    
    if etf_data:
        etf_dashboard_df = pd.DataFrame(etf_data)
        etf_dashboard_file = os.path.join(date_folder, f'etf_dashboard_{current_date}.csv')
        etf_dashboard_df.to_csv(etf_dashboard_file, index=False)
        print(f"ETF dashboard saved to {etf_dashboard_file}")
    else:
        print("No ETF symbols found in processed data.")
    
    print(f"\nETF dashboard creation completed!")
create_etf_dashboard()
# in this ETF Dashboard we also need to create a separate file which will contain only those ETF symbols which had a trigger change on the latest day compared to previous day similar to wishlist trigger change dashboard.
def create_etf_trigger_changes():
    """Create ETF trigger changes dashboard."""
    print(f"\n========================================")
    print(f"Creating ETF Trigger Changes Dashboard")
    print("========================================")
    
    processed_folder = 'ProcessedData'
    etf_trigger_changes_folder = os.path.join('ETF_Dashboard', 'Trigger_Changes_Only')
    os.makedirs(etf_trigger_changes_folder, exist_ok=True)
    
    trigger_change_data = []
    
    for filename in os.listdir(processed_folder):
        if filename.endswith('.csv') and 'ETF' in filename.upper():
            symbol = filename.replace('.csv', '')
            processed_file = os.path.join(processed_folder, filename)
            symbol_df = pd.read_csv(processed_file)
            
            if len(symbol_df) < 2:
                continue
            
            prev_row = symbol_df.iloc[-2]
            curr_row = symbol_df.iloc[-1]
            
            avg_price_col = 'AVG_PRICE' if 'AVG_PRICE' in symbol_df.columns else ' AVG_PRICE'
            
            trigger_changed = False
            for days in [10, 25, 50, 100]:
                trig_prev = prev_row.get(f'Trigger_{days}Days', None)
                trig_curr = curr_row.get(f'Trigger_{days}Days', None)
                if trig_prev != trig_curr:
                    trigger_changed = True
                    break
            
            if trigger_changed:
                row = {
                    'SYMBOL': symbol,
                    'DATE1_prev': prev_row['DATE1'],
                    'DATE1_today': curr_row['DATE1'],
                    'AVG_PRICE_prev': prev_row[avg_price_col],
                    'AVG_PRICE_today': curr_row[avg_price_col],
                }
                
                for days in [10, 25, 50, 100]:
                    row[f'EMA_{days}Days_prev'] = prev_row.get(f'EMA_{days}Days', None)
                    row[f'EMA_{days}Days_today'] = curr_row.get(f'EMA_{days}Days', None)
                    row[f'Trigger_{days}Days_prev'] = prev_row.get(f'Trigger_{days}Days', None)
                    row[f'Trigger_{days}Days_today'] = curr_row.get(f'Trigger_{days}Days', None)
                
                trigger_change_data.append(row)
    
    if trigger_change_data:
        trigger_changes_df = pd.DataFrame(trigger_change_data)
        current_date = datetime.now().strftime('%Y-%m-%d')
        trigger_changes_file = os.path.join(etf_trigger_changes_folder, f'ETF_Trigger_Changes_{current_date}.csv')
        trigger_changes_df.to_csv(trigger_changes_file, index=False)
        print(f"ETF trigger changes dashboard saved to {trigger_changes_file}")
    else:
        print("No ETF symbols with trigger changes found in processed data.")
    print(f"\nETF trigger changes creation completed!")
create_etf_trigger_changes()

# we'll create a function that sums up all the data for all the rows except SYMBOL, DATE1, SERIES columns for the files we are processing and we'll be saving it in folder "All Market"
# we have split csv files into multiple files, so we need to first arrange them in ascending order according to date and then symbols and then we need to sum up all the data for all the rows except SYMBOL, DATE1, SERIES columns
def all_market_function():
    """Create All Market summary from processed data."""
    print(f"\n========================================")
    print(f"Creating All Market Summary")
    print("========================================")
    
    folder_path = 'Combined Data'
    #file will be saved in All Market folder with nomenclature All_Market_Summary_<date>.csv
    all_market_folder = 'All Market'
    os.makedirs(all_market_folder, exist_ok=True)
    current_date = datetime.now().strftime('%Y-%m-%d')
    all_market_file = os.path.join(all_market_folder, f'All_Market_Summary_{current_date}.csv')
    #now fetch all csv files from Combined Data folder and its subfolders and combine them into a single dataframe
    all_files = glob.glob(os.path.join(folder_path, '**', '*.csv'), recursive=True)
    combined_df = pd.DataFrame()
    for file in all_files:
        df = pd.read_csv(file)
        combined_df = pd.concat([combined_df, df], ignore_index=True)
    if combined_df.empty:
        print("No data found in Combined Data folder.")
        return
    #arrange the dataframe in ascending order according to DATE1 and SYMBOL
    combined_df = combined_df.sort_values(by=['DATE1', 'SYMBOL'])
    # delete column delivery percentage if exists
    if 'DELIV_PER' in combined_df.columns:
        combined_df = combined_df.drop(columns=['DELIV_PER'])
    # sum up all the data for all the rows except SYMBOL, DATE1, SERIES columns for the same value of DATE1, we also need to name this Combined Data SYMBOL as "ALL_MARKET" and SERIES as "BE/EQ"
    # Calculate AVG_PRICE as weighted average: sum(AVG_PRICE * TTL_TRD_QNTY) / sum(TTL_TRD_QNTY)
    combined_df['PRICE_VOLUME'] = pd.to_numeric(combined_df['AVG_PRICE'], errors='coerce') * pd.to_numeric(combined_df['TTL_TRD_QNTY'], errors='coerce')
    
    summary_df = combined_df.groupby('DATE1').agg({
        col: 'sum' for col in combined_df.columns if col not in ['SYMBOL', 'DATE1', 'SERIES', 'AVG_PRICE', 'PRICE_VOLUME']
    }).reset_index()
    
    # Calculate weighted average price
    price_volume_sum = combined_df.groupby('DATE1')['PRICE_VOLUME'].sum()
    ttl_trd_qnty_sum = combined_df.groupby('DATE1')['TTL_TRD_QNTY'].sum()
    summary_df['AVG_PRICE'] = (price_volume_sum / ttl_trd_qnty_sum).values
    
    summary_df['SYMBOL'] = 'ALL_MARKET'
    summary_df['SERIES'] = 'BE/EQ'
    #rearrange columns to have SYMBOL, SERIES, DATE1 at the front
    cols = summary_df.columns.tolist()
    cols = ['SYMBOL', 'SERIES', 'DATE1'] + [col for col in cols if col not in ['SYMBOL', 'SERIES', 'DATE1']]
    summary_df = summary_df[cols]
    #save the summary dataframe to csv
    summary_df.to_csv(all_market_file, index=False)
    print(f"All Market summary saved to {all_market_file}")
all_market_function()


all_market_process = process_csvs('All Market')
#new all market processed file will be saved in All Market Processed folder
def export_processed_data(dataframes_dict, export_base='All Market Processed'):
    os.makedirs(export_base, exist_ok=True)

    for filename, df in dataframes_dict.items():
        output_path = os.path.join(export_base, filename)
        df.to_csv(output_path, index=False)

    print(f"✅ Export completed to '{export_base}'.")

# Use after processing:
export_processed_data(all_market_process, export_base='All Market Processed')



# we need to make something that is a combination of wishlist dashboard and all market dashboard, where we fetch the SYMBOL from a .txt file then we create it like wishlist and we need to make a file that creates this summary for the sum of these symbols only like all market summary and we need to make a seperate folder with a custom name same as .txt which will be created inside our folder and we need to use it multiple times so make function such that it can be called multiple times with different .txt files
def create_custom_wishlist_summary(wishlist_file):
    """Create custom wishlist summary with individual symbols and processed combined data."""
    print(f"\n========================================")
    print(f"Creating Custom Wishlist Summary from {wishlist_file}")
    print("========================================")
    
    if not os.path.exists(wishlist_file):
        print(f"Wishlist file '{wishlist_file}' does not exist.")
        return
    
    with open(wishlist_file, 'r') as f:
        wishlist_symbols = [line.strip().upper() for line in f.readlines() if line.strip()]
    
    if not wishlist_symbols:
        print("No symbols found in wishlist file.")
        return
    
    individual_stock_folder = 'Individual Stock Data'
    processed_folder = 'ProcessedData'
    wishlist_name = os.path.splitext(os.path.basename(wishlist_file))[0]
    
    # Create folder structure: NIFTY/wishlist_name/
    main_folder = 'NIFTY'
    custom_wishlist_folder = os.path.join(main_folder, wishlist_name)
    individual_symbols_folder = os.path.join(custom_wishlist_folder, 'Individual_Symbols')
    os.makedirs(individual_symbols_folder, exist_ok=True)
    
    current_date = datetime.now().strftime('%Y-%m-%d')
    
    # Step 1: Copy individual symbol processed files and collect raw data
    combined_raw_df = pd.DataFrame()
    symbols_found = []
    symbols_not_found = []
    
    for symbol in wishlist_symbols:
        # Check if both files exist
        processed_file = os.path.join(processed_folder, f'{symbol}.csv')
        raw_file = os.path.join(individual_stock_folder, f'{symbol}.csv')
        
        if os.path.exists(raw_file):
            # Get raw data from Individual Stock Data folder for aggregation
            df_raw = pd.read_csv(raw_file)
            combined_raw_df = pd.concat([combined_raw_df, df_raw], ignore_index=True)
            
            # Copy processed file to Individual_Symbols folder if it exists
            if os.path.exists(processed_file):
                df_processed = pd.read_csv(processed_file)
                individual_file = os.path.join(individual_symbols_folder, f'{symbol}.csv')
                df_processed.to_csv(individual_file, index=False)
            
            symbols_found.append(symbol)
        else:
            print(f"Symbol '{symbol}' not found in raw data.")
            symbols_not_found.append(symbol)
    
    if combined_raw_df.empty:
        print("No data found for the provided wishlist symbols.")
        return
    
    print(f"Found {len(symbols_found)} symbols: {', '.join(symbols_found)}")
    if symbols_not_found:
        print(f"Not found: {', '.join(symbols_not_found)}")
    
    # Step 2: Create combined summary (sum of all symbols)
    combined_raw_df = combined_raw_df.sort_values(by=['DATE1', 'SYMBOL'])
    
    if 'DELIV_PER' in combined_raw_df.columns:
        combined_raw_df = combined_raw_df.drop(columns=['DELIV_PER'])
    
    # Calculate weighted average price
    combined_raw_df['PRICE_VOLUME'] = pd.to_numeric(combined_raw_df['AVG_PRICE'], errors='coerce') * pd.to_numeric(combined_raw_df['TTL_TRD_QNTY'], errors='coerce')
    
    # Aggregate by DATE1
    agg_dict = {}
    for col in combined_raw_df.columns:
        if col not in ['SYMBOL', 'DATE1', 'SERIES', 'AVG_PRICE', 'PRICE_VOLUME']:
            agg_dict[col] = 'sum'
    
    summary_df = combined_raw_df.groupby('DATE1').agg(agg_dict).reset_index()
    
    # Calculate weighted average price
    price_volume_sum = combined_raw_df.groupby('DATE1')['PRICE_VOLUME'].sum()
    ttl_trd_qnty_sum = combined_raw_df.groupby('DATE1')['TTL_TRD_QNTY'].sum()
    summary_df['AVG_PRICE'] = (price_volume_sum / ttl_trd_qnty_sum).values
    summary_df['SYMBOL'] = wishlist_name
    summary_df['SERIES'] = 'BE/EQ'
    
    # Rearrange columns to match expected format
    cols = ['SYMBOL', 'SERIES', 'DATE1']
    # Add other columns in order if they exist
    for col in ['AVG_PRICE', 'TTL_TRD_QNTY', 'DELIV_QTY', 'DELIV_VOL']:
        if col in summary_df.columns:
            cols.append(col)
    # Add any remaining columns
    for col in summary_df.columns:
        if col not in cols:
            cols.append(col)
    summary_df = summary_df[cols]
    
    # Save raw combined summary
    raw_summary_file = os.path.join(custom_wishlist_folder, f'{wishlist_name}_Combined_Summary_{current_date}.csv')
    summary_df.to_csv(raw_summary_file, index=False)
    print(f"Raw combined summary saved to {raw_summary_file}")
    
    # Step 3: Process the combined summary (calculate EMA and triggers)
    print(f"Processing combined summary data...")
    
    # Create a temporary folder to save and process
    temp_folder = os.path.join(custom_wishlist_folder, 'temp_for_processing')
    os.makedirs(temp_folder, exist_ok=True)
    temp_file = os.path.join(temp_folder, f'{wishlist_name}.csv')
    summary_df.to_csv(temp_file, index=False)
    
    # Process using existing process_csvs function
    processed_dict = process_csvs(temp_folder)
    
    # Save processed file
    if processed_dict:
        for filename, processed_df in processed_dict.items():
            processed_summary_file = os.path.join(custom_wishlist_folder, f'{wishlist_name}_Processed_Summary_{current_date}.csv')
            processed_df.to_csv(processed_summary_file, index=False)
            print(f"Processed combined summary saved to {processed_summary_file}")
    
    # Clean up temp folder
    import shutil
    shutil.rmtree(temp_folder)
    
    print(f"Custom wishlist summary completed for '{wishlist_name}'!")
    print(f"Location: {custom_wishlist_folder}")

# Example usage:
create_custom_wishlist_summary('Nifty 50.txt')
create_custom_wishlist_summary('Nifty small cap.txt')
create_custom_wishlist_summary('Nifty mid cap.txt')
create_custom_wishlist_summary('Nifty multi cap 50 - 25 - 25.txt')


# now we need to make a dashboard for delivery volume, if today's delivery volume is in top 10 delivery volumes of last 100 days including today then we need to add it to this new dashboard in a new folder called Delivery Volume Dashboard with file created in format Delivery_Volume_Dashboard_<date>.csv
def create_delivery_volume_dashboard():
    """Create Delivery Volume Dashboard."""
    print(f"\n========================================")
    print(f"Creating Delivery Volume Dashboard")
    print("========================================")
    
    processed_folder = 'ProcessedData'
    delivery_volume_folder = 'Delivery Volume Dashboard'
    os.makedirs(delivery_volume_folder, exist_ok=True)
    current_date = datetime.now().strftime('%Y-%m-%d')
    delivery_volume_file = os.path.join(delivery_volume_folder, f'Delivery_Volume_Dashboard_{current_date}.csv')
    
    delivery_volume_data = []
    
    for filename in os.listdir(processed_folder):
        if filename.endswith('.csv'):
            symbol = filename.replace('.csv', '')
            processed_file = os.path.join(processed_folder, filename)
            symbol_df = pd.read_csv(processed_file)
            
            if len(symbol_df) < 100:
                continue
            
            # Get last 100 days including today
            last_100_days = symbol_df.tail(100)
            today_row = last_100_days.iloc[-1]
            today_delivery_volume = today_row['DELIV_VOL'] if 'DELIV_VOL' in today_row else None
            
            if today_delivery_volume is not None:
                top_10_volumes = last_100_days['DELIV_VOL'].nlargest(10).values
                if today_delivery_volume in top_10_volumes:
                    delivery_volume_data.append({
                        'SYMBOL': symbol,
                        'DATE': today_row['DATE1'],
                        'DELIV_VOL': today_delivery_volume
                    })
    
    if delivery_volume_data:
        delivery_volume_df = pd.DataFrame(delivery_volume_data)
        delivery_volume_df.to_csv(delivery_volume_file, index=False)
        print(f"Delivery Volume dashboard saved to {delivery_volume_file}")
    else:
        print("No symbols found with today's delivery volume in top 10 of last 100 days.")
    
    print(f"\nDelivery Volume dashboard creation completed!")
create_delivery_volume_dashboard()