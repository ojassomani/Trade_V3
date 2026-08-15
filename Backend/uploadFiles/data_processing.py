"""
Comprehensive data processing module for stock market analysis.
Handles all dashboard creation and data aggregation.

Updated for v2 folder structure.
Works on both macOS and Windows.
"""

import numpy as np
import pandas as pd
import os
import glob
from datetime import datetime
import shutil
from pathlib import Path

# Import config paths
try:
    import sys
    sys.path.append(os.path.dirname(os.path.dirname(__file__)))
    from config_paths import V2_BASE_DIR, ENVIRONMENT_PATHS
except ImportError:
    V2_BASE_DIR = os.path.join(os.path.dirname(os.path.dirname(os.path.dirname(__file__))), 'v2')
    ENVIRONMENT_PATHS = None


class DataProcessor:
    """Main class for processing stock market data."""
    
    # Use v2 folder as the base directory (relative path - works on any system)
    BASE_DIR = V2_BASE_DIR if V2_BASE_DIR else os.path.join(os.path.dirname(os.path.dirname(os.path.dirname(__file__))), 'v2')
    
    def __init__(self):
        self.file_folder = os.path.join(self.BASE_DIR, 'File')
        self.combined_data_folder = os.path.join(self.BASE_DIR, 'Combined Data')
        self.individual_stock_folder = os.path.join(self.BASE_DIR, 'Individual Stock Data')
        self.processed_data_folder = os.path.join(self.BASE_DIR, 'ProcessedData')
        self.dashboard_folder = os.path.join(self.BASE_DIR, 'dashboard_data')
        self.all_market_folder = os.path.join(self.BASE_DIR, 'All Market')
        self.all_market_processed_folder = os.path.join(self.BASE_DIR, 'All Market Processed')
        self.nifty_folder = os.path.join(self.BASE_DIR, 'NIFTY')
        
        self.ensure_directories()
    
    def ensure_directories(self):
        """Create all necessary directories."""
        for folder in [
            self.combined_data_folder, self.individual_stock_folder,
            self.processed_data_folder, self.dashboard_folder,
            self.all_market_folder, self.all_market_processed_folder,
            self.nifty_folder
        ]:
            os.makedirs(folder, exist_ok=True)
    
    def combine_csv_files(self):
        """Combine all CSV files from File folder."""
        print("📊 Combining CSV files...")
        
        if not os.path.exists(self.file_folder):
            print(f"❌ File folder '{self.file_folder}' not found")
            return None
        
        csv_files = [f for f in os.listdir(self.file_folder) if f.endswith('.csv')]
        if not csv_files:
            print("❌ No CSV files found")
            return None
        
        df_list = []
        for f in csv_files:
            df = pd.read_csv(os.path.join(self.file_folder, f))
            df.columns = df.columns.str.strip()
            if 'DATE1' in df.columns and 'SYMBOL' in df.columns:
                df_list.append(df)
        
        combined_df = pd.concat(df_list, ignore_index=True)
        combined_df['DATE1'] = pd.to_datetime(combined_df['DATE1'])
        combined_df = combined_df.sort_values(by=['SYMBOL', 'DATE1'], ascending=[True, True])
        combined_df.reset_index(drop=True, inplace=True)
        
        # Fill missing DELIV_QTY values
        combined_df['DELIV_QTY'] = combined_df.apply(
            lambda row: row['TTL_TRD_QNTY'] if (str(row['DELIV_QTY']).strip() == '-' or pd.isna(row['DELIV_QTY'])) else row['DELIV_QTY'],
            axis=1
        )
        
        combined_df.columns = combined_df.columns.str.strip()
        combined_df['SERIES'] = combined_df['SERIES'].astype(str).str.strip().str.upper()
        combined_df = combined_df[combined_df['SERIES'].isin(['EQ', 'BE'])]
        
        # Add DELIV_VOL column
        combined_df['DELIV_VOL'] = (pd.to_numeric(combined_df['DELIV_QTY'], errors='coerce') * combined_df['AVG_PRICE']).round(0)
        
        # Remove duplicates and NaN values
        combined_df = combined_df.drop_duplicates(subset=['SYMBOL', 'DATE1'], keep='last')
        combined_df = combined_df.dropna(subset=['SYMBOL', 'DATE1'])
        
        print(f"✅ Combined {len(csv_files)} CSV files with {len(combined_df)} rows")
        return combined_df
    
    def save_combined_data(self, combined_df):
        """Save combined data in chunks."""
        if combined_df is None or combined_df.empty:
            return
        
        max_rows_per_file = 1000000
        num_rows = len(combined_df)
        num_files = (num_rows // max_rows_per_file) + (1 if num_rows % max_rows_per_file else 0)
        
        for i in range(num_files):
            start_row = i * max_rows_per_file
            end_row = start_row + max_rows_per_file
            chunk = combined_df.iloc[start_row:end_row]
            output_path = os.path.join(self.combined_data_folder, f'df_sorted_part{i+1}.csv')
            chunk.to_csv(output_path, index=False)
        
        print(f"✅ Saved combined data to {self.combined_data_folder}")
    
    def create_individual_stock_files(self, combined_df):
        """Create individual stock CSV files."""
        if combined_df is None or combined_df.empty:
            return
        
        for symbol, group in combined_df.groupby('SYMBOL'):
            csv_path = os.path.join(self.individual_stock_folder, f"{symbol}.csv")
            group.to_csv(csv_path, index=False)
        
        print(f"✅ Created {len(combined_df['SYMBOL'].unique())} individual stock files")
    
    def process_csvs(self, folder_path):
        """Process CSV files with weighted averages and EMA calculations."""
        print(f"📈 Processing CSV files from {folder_path}...")
        
        csv_files = glob.glob(os.path.join(folder_path, '**', '*.csv'), recursive=True)
        processed_dataframes = {}
        
        for csv in csv_files:
            try:
                df = pd.read_csv(csv)
                
                df['DATE1'] = pd.to_datetime(df['DATE1'], errors='coerce')
                df['DELIV_QTY'] = pd.to_numeric(df['DELIV_QTY'], errors='coerce')
                df['AVG_PRICE'] = pd.to_numeric(df['AVG_PRICE'], errors='coerce')
                df['TTL_TRD_QNTY'] = pd.to_numeric(df.get('TTL_TRD_QNTY', 0), errors='coerce')
                df['DELIV_QTY'] = df['DELIV_QTY'].fillna(df['TTL_TRD_QNTY'])
                
                # Calculate weighted averages
                for days in [10, 25, 50, 100]:
                    df[f'Weighted_Avg_{days}Days'] = (
                        df['DELIV_VOL'].rolling(days).sum() / df['DELIV_QTY'].rolling(days).sum()
                    )
                
                # Calculate EMA
                df = self._calculate_ema(df, 10, 'Weighted_Avg_10Days', 'EMA_10Days')
                df = self._calculate_ema(df, 25, 'Weighted_Avg_25Days', 'EMA_25Days')
                df = self._calculate_ema(df, 50, 'Weighted_Avg_50Days', 'EMA_50Days')
                df = self._calculate_ema(df, 100, 'Weighted_Avg_100Days', 'EMA_100Days')
                
                # Calculate triggers
                df = self._calculate_triggers(df, 10, 'EMA_10Days', 'AVG_PRICE')
                df = self._calculate_triggers(df, 25, 'EMA_25Days', 'AVG_PRICE')
                df = self._calculate_triggers(df, 50, 'EMA_50Days', 'AVG_PRICE')
                df = self._calculate_triggers(df, 100, 'EMA_100Days', 'AVG_PRICE')
                
                filename = os.path.basename(csv)
                processed_dataframes[filename] = df
            
            except Exception as e:
                print(f"❌ Error processing {csv}: {str(e)}")
        
        print(f"✅ Processed {len(processed_dataframes)} files")
        return processed_dataframes
    
    def _calculate_ema(self, df, days, weighted_col, ema_col):
        """Calculate EMA with proper alpha values."""
        alpha_map = {10: 0.18, 25: 0.08, 50: 0.04, 100: 0.02}
        alpha = alpha_map.get(days, 0.02)
        
        ema_values = [np.nan] * len(df)
        
        if days - 1 < len(df):
            ema_values[days - 1] = df[weighted_col].iloc[days - 1]
            
            for i in range(days, len(df)):
                current_weighted_avg = df[weighted_col].iloc[i]
                previous_ema = ema_values[i - 1]
                if pd.notna(current_weighted_avg) and pd.notna(previous_ema):
                    ema_values[i] = previous_ema * (1 - alpha) + current_weighted_avg * alpha
        
        df[ema_col] = ema_values
        return df
    
    def _calculate_triggers(self, df, days, ema_col, compare_col):
        """Calculate buy/sell triggers."""
        trigger_col = f'Trigger_{days}Days'
        trig_values = [np.nan] * len(df)
        
        for i in range(days, len(df)):
            if pd.notna(df[ema_col].iloc[i]) and pd.notna(df[compare_col].iloc[i]):
                if df[ema_col].iloc[i] > df[compare_col].iloc[i]:
                    trig_values[i] = "sell"
                else:
                    trig_values[i] = "buy"
        
        df[trigger_col] = trig_values
        return df
    
    def export_processed_data(self, dataframes_dict, export_folder):
        """Export processed dataframes to folder."""
        os.makedirs(export_folder, exist_ok=True)
        
        for filename, df in dataframes_dict.items():
            output_path = os.path.join(export_folder, filename)
            df.to_csv(output_path, index=False)
        
        print(f"✅ Exported {len(dataframes_dict)} processed files to {export_folder}")
    
    def create_trigger_dashboards(self):
        """Create trigger change dashboards for each day."""
        print("📊 Creating trigger dashboards...")
        
        current_date = datetime.now().strftime('%Y-%m-%d')
        date_folder = os.path.join(self.dashboard_folder, current_date)
        os.makedirs(date_folder, exist_ok=True)
        
        triggers = [
            ('Trigger_10Days', 'EMA_10Days'),
            ('Trigger_25Days', 'EMA_25Days'),
            ('Trigger_50Days', 'EMA_50Days'),
            ('Trigger_100Days', 'EMA_100Days')
        ]
        
        results = {trigger: [] for trigger, _ in triggers}
        
        for filename in os.listdir(self.processed_data_folder):
            if filename.endswith('.csv'):
                try:
                    df = pd.read_csv(os.path.join(self.processed_data_folder, filename))
                    df.columns = [col.upper() for col in df.columns]
                    
                    if len(df) < 2:
                        continue
                    
                    last_day = df.iloc[-1]
                    second_last_day = df.iloc[-2]
                    
                    for trigger, ema_col in triggers:
                        trigger_col = trigger.upper()
                        ema_col_upper = ema_col.upper()
                        
                        if trigger_col not in df.columns or ema_col_upper not in df.columns:
                            continue
                        
                        try:
                            second_last_val = str(second_last_day[trigger_col]).strip().lower()
                            last_val = str(last_day[trigger_col]).strip().lower()
                            
                            if (second_last_val == 'sell' and last_val == 'buy') or (second_last_val == 'buy' and last_val == 'sell'):
                                change_price = last_day['AVG_PRICE'] - second_last_day['AVG_PRICE']
                                change_volume = last_day.get('DELIV_VOL', 0) - second_last_day.get('DELIV_VOL', 0)
                                percentage_change = (change_price / second_last_day['AVG_PRICE']) * 100 if second_last_day['AVG_PRICE'] != 0 else 0
                                
                                results[trigger].append({
                                    'Symbol': last_day['SYMBOL'],
                                    'Change_Price': change_price,
                                    'Change_Volume': change_volume,
                                    'EMA_XDays': last_day[ema_col_upper],
                                    'AVG_PRICE': last_day['AVG_PRICE'],
                                    'Percentage_Change_Price': percentage_change,
                                    'Trigger_Status': last_day[trigger_col],
                                    'Last_Trigger_Change': 'N/A'
                                })
                        except Exception as e:
                            print(f"❌ Error processing {filename} for {trigger}: {str(e)}")
                
                except Exception as e:
                    print(f"❌ Error reading {filename}: {str(e)}")
        
        for trigger, data in results.items():
            if data:
                output_df = pd.DataFrame(data)
                output_file = os.path.join(date_folder, f'{trigger}.csv')
                output_df.to_csv(output_file, index=False)
        
        print(f"✅ Created trigger dashboards for {current_date}")
    
    def create_combined_dashboards(self):
        """Create combined symbol dashboards."""
        print("📊 Creating combined dashboards...")
        
        # Combine all processed data
        csv_files = glob.glob(os.path.join(self.processed_data_folder, '**', '*.csv'), recursive=True)
        dataframes = []
        for file in csv_files:
            dataframes.append(pd.read_csv(file))
        
        if not dataframes:
            print("❌ No processed data found")
            return
        
        combined_df = pd.concat(dataframes, ignore_index=True)
        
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
            
            row = {
                'SYMBOL': symbol,
                'SERIES': curr_row.get('SERIES', 'N/A'),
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
        
        if dashboard_rows:
            dashboard_df = pd.DataFrame(dashboard_rows)
            current_date = datetime.now().strftime('%Y-%m-%d')
            date_folder = os.path.join(self.dashboard_folder, current_date)
            os.makedirs(date_folder, exist_ok=True)
            
            output_file = os.path.join(date_folder, 'combined_dashboard.csv')
            dashboard_df.to_csv(output_file, index=False)
            print(f"✅ Created combined dashboard with {len(dashboard_rows)} symbols")
    
    def create_etf_dashboard(self):
        """Create ETF-specific dashboard."""
        print("📊 Creating ETF dashboard...")
        
        current_date = datetime.now().strftime('%Y-%m-%d')
        date_folder = os.path.join(self.dashboard_folder, current_date)
        os.makedirs(date_folder, exist_ok=True)
        
        etf_data = []
        trigger_changes = []
        
        for filename in os.listdir(self.processed_data_folder):
            if filename.endswith('.csv') and 'ETF' in filename.upper():
                try:
                    symbol = filename.replace('.csv', '')
                    symbol_df = pd.read_csv(os.path.join(self.processed_data_folder, filename))
                    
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
                    
                    # Check for trigger changes
                    trigger_changed = False
                    for days in [10, 25, 50, 100]:
                        trig_prev = prev_row.get(f'Trigger_{days}Days', None)
                        trig_curr = curr_row.get(f'Trigger_{days}Days', None)
                        row[f'EMA_{days}Days_prev'] = prev_row.get(f'EMA_{days}Days', None)
                        row[f'EMA_{days}Days_today'] = curr_row.get(f'EMA_{days}Days', None)
                        row[f'Trigger_{days}Days_prev'] = trig_prev
                        row[f'Trigger_{days}Days_today'] = trig_curr
                        
                        if trig_prev != trig_curr:
                            trigger_changed = True
                    
                    etf_data.append(row)
                    if trigger_changed:
                        trigger_changes.append(row)
                
                except Exception as e:
                    print(f"❌ Error processing ETF {filename}: {str(e)}")
        
        if etf_data:
            etf_df = pd.DataFrame(etf_data)
            etf_df.to_csv(os.path.join(date_folder, 'etf_dashboard.csv'), index=False)
        
        if trigger_changes:
            trigger_df = pd.DataFrame(trigger_changes)
            trigger_df.to_csv(
                os.path.join(date_folder, 'etf_trigger_changes.csv'),
                index=False
            )
        
        print(f"✅ Created ETF dashboard with {len(etf_data)} ETFs")
    
    def create_delivery_volume_dashboard(self):
        """Create delivery quantity dashboard (top 5 by delivery volume in last 100 days)."""
        print("📊 Creating delivery quantity dashboard...")
        
        current_date = datetime.now().strftime('%Y-%m-%d')
        date_folder = os.path.join(self.dashboard_folder, current_date)
        os.makedirs(date_folder, exist_ok=True)
        
        delivery_data = []
        
        for filename in os.listdir(self.processed_data_folder):
            if filename.endswith('.csv'):
                try:
                    symbol = filename.replace('.csv', '')
                    symbol_df = pd.read_csv(os.path.join(self.processed_data_folder, filename))
                    
                    if len(symbol_df) < 100:
                        continue
                    
                    last_100_days = symbol_df.tail(100)
                    today_row = last_100_days.iloc[-1]
                    today_deliv_qty = pd.to_numeric(today_row.get('DELIV_QTY', None), errors='coerce')
                    
                    if pd.notna(today_deliv_qty):
                        top_5_qty = last_100_days['DELIV_QTY'].astype(float).nlargest(5).values
                        if today_deliv_qty >= top_5_qty[-1]:
                            delivery_data.append({
                                'SYMBOL': symbol,
                                'DATE': today_row['DATE1'],
                                'DELIV_QTY': today_deliv_qty,
                                'DELIV_VOL': today_row.get('DELIV_VOL', None),
                                'AVG_PRICE': today_row.get('AVG_PRICE', None),
                            })
                
                except Exception as e:
                    print(f"❌ Error processing {filename}: {str(e)}")
        
        if delivery_data:
            delivery_df = pd.DataFrame(delivery_data)
            delivery_df.to_csv(
                os.path.join(date_folder, 'delivery_quantity_top5.csv'),
                index=False
            )
            print(f"✅ Created delivery quantity dashboard with {len(delivery_data)} entries")
        else:
            print("⚠️ No delivery quantity data found")
    
    def create_all_market_summary(self):
        """Create all market summary."""
        print("📊 Creating all market summary...")
        
        all_files = glob.glob(os.path.join(self.combined_data_folder, '**', '*.csv'), recursive=True)
        combined_df = pd.DataFrame()
        
        for file in all_files:
            df = pd.read_csv(file)
            combined_df = pd.concat([combined_df, df], ignore_index=True)
        
        if combined_df.empty:
            print("❌ No data found")
            return
        
        combined_df = combined_df.sort_values(by=['DATE1', 'SYMBOL'])
        
        if 'DELIV_PER' in combined_df.columns:
            combined_df = combined_df.drop(columns=['DELIV_PER'])
        
        combined_df['PRICE_VOLUME'] = (
            pd.to_numeric(combined_df['AVG_PRICE'], errors='coerce') *
            pd.to_numeric(combined_df['TTL_TRD_QNTY'], errors='coerce')
        )
        
        agg_dict = {
            col: 'sum' for col in combined_df.columns
            if col not in ['SYMBOL', 'DATE1', 'SERIES', 'AVG_PRICE', 'PRICE_VOLUME']
        }
        
        summary_df = combined_df.groupby('DATE1').agg(agg_dict).reset_index()
        
        price_volume_sum = combined_df.groupby('DATE1')['PRICE_VOLUME'].sum()
        ttl_trd_qnty_sum = combined_df.groupby('DATE1')['TTL_TRD_QNTY'].sum()
        summary_df['AVG_PRICE'] = (price_volume_sum / ttl_trd_qnty_sum).values
        
        summary_df['SYMBOL'] = 'ALL_MARKET'
        summary_df['SERIES'] = 'BE/EQ'
        
        cols = ['SYMBOL', 'SERIES', 'DATE1'] + [col for col in summary_df.columns if col not in ['SYMBOL', 'SERIES', 'DATE1']]
        summary_df = summary_df[cols]
        
        current_date = datetime.now().strftime('%Y-%m-%d')
        summary_file = os.path.join(self.all_market_folder, f'All_Market_Summary_{current_date}.csv')
        summary_df.to_csv(summary_file, index=False)
        print(f"✅ Created all market summary")
    
    def create_custom_wishlist(self, wishlist_file):
        """Create custom wishlist summary."""
        print(f"📊 Creating custom wishlist from {wishlist_file}...")
        
        if not os.path.exists(wishlist_file):
            print(f"❌ Wishlist file '{wishlist_file}' not found")
            return
        
        with open(wishlist_file, 'r') as f:
            symbols = [line.strip().upper() for line in f.readlines() if line.strip()]
        
        if not symbols:
            print("❌ No symbols in wishlist")
            return
        
        wishlist_name = os.path.splitext(os.path.basename(wishlist_file))[0]
        custom_folder = os.path.join(self.nifty_folder, wishlist_name)
        os.makedirs(custom_folder, exist_ok=True)
        
        # Copy individual processed files
        combined_raw_df = pd.DataFrame()
        
        for symbol in symbols:
            raw_file = os.path.join(self.individual_stock_folder, f'{symbol}.csv')
            if os.path.exists(raw_file):
                df_raw = pd.read_csv(raw_file)
                combined_raw_df = pd.concat([combined_raw_df, df_raw], ignore_index=True)
        
        if combined_raw_df.empty:
            print(f"❌ No data found for wishlist")
            return
        
        combined_raw_df = combined_raw_df.sort_values(by=['DATE1', 'SYMBOL'])
        
        if 'DELIV_PER' in combined_raw_df.columns:
            combined_raw_df = combined_raw_df.drop(columns=['DELIV_PER'])
        
        combined_raw_df['PRICE_VOLUME'] = (
            pd.to_numeric(combined_raw_df['AVG_PRICE'], errors='coerce') *
            pd.to_numeric(combined_raw_df['TTL_TRD_QNTY'], errors='coerce')
        )
        
        agg_dict = {
            col: 'sum' for col in combined_raw_df.columns
            if col not in ['SYMBOL', 'DATE1', 'SERIES', 'AVG_PRICE', 'PRICE_VOLUME']
        }
        
        summary_df = combined_raw_df.groupby('DATE1').agg(agg_dict).reset_index()
        
        price_volume_sum = combined_raw_df.groupby('DATE1')['PRICE_VOLUME'].sum()
        ttl_trd_qnty_sum = combined_raw_df.groupby('DATE1')['TTL_TRD_QNTY'].sum()
        summary_df['AVG_PRICE'] = (price_volume_sum / ttl_trd_qnty_sum).values
        
        summary_df['SYMBOL'] = wishlist_name
        summary_df['SERIES'] = 'BE/EQ'
        
        cols = ['SYMBOL', 'SERIES', 'DATE1'] + [col for col in summary_df.columns if col not in ['SYMBOL', 'SERIES', 'DATE1']]
        summary_df = summary_df[cols]
        
        current_date = datetime.now().strftime('%Y-%m-%d')
        summary_file = os.path.join(custom_folder, f'{wishlist_name}_Summary_{current_date}.csv')
        summary_df.to_csv(summary_file, index=False)
        print(f"✅ Created custom wishlist summary for {wishlist_name}")
    
    def run_full_pipeline(self):
        """Run complete data processing pipeline."""
        print("\n" + "="*60)
        print("🚀 STARTING FULL DATA PROCESSING PIPELINE")
        print("="*60 + "\n")
        
        # Step 1: Combine and organize data
        combined_df = self.combine_csv_files()
        if combined_df is None:
            return
        
        self.save_combined_data(combined_df)
        self.create_individual_stock_files(combined_df)
        
        # Step 2: Process individual stocks
        processed_dict = self.process_csvs(self.individual_stock_folder)
        self.export_processed_data(processed_dict, self.processed_data_folder)
        
        # Step 3: Create dashboards
        self.create_trigger_dashboards()
        self.create_combined_dashboards()
        self.create_etf_dashboard()
        self.create_delivery_volume_dashboard()
        
        # Step 4: Create market summaries
        self.create_all_market_summary()
        
        # Process all market data
        all_market_processed = self.process_csvs(self.all_market_folder)
        self.export_processed_data(all_market_processed, self.all_market_processed_folder)
        
        print("\n" + "="*60)
        print("✅ PIPELINE COMPLETED SUCCESSFULLY")
        print("="*60 + "\n")


def get_dashboard_data(dashboard_type, date=None):
    """Get dashboard data for frontend."""
    processor = DataProcessor()
    
    if date is None:
        date = datetime.now().strftime('%Y-%m-%d')
    
    # All dashboards now in dashboard_data/{date}/
    date_folder = os.path.join(processor.dashboard_folder, date)
    
    file_paths = []
    
    if dashboard_type == 'trigger_changes':
        file_paths = [
            os.path.join(date_folder, 'Trigger_10Days.csv'),
        ]
    elif dashboard_type == 'combined':
        file_paths = [
            os.path.join(date_folder, 'trigger_combined_dashboard.csv'),
            os.path.join(date_folder, 'combined_dashboard.csv'),
        ]
    elif dashboard_type == 'etf':
        file_paths = [
            os.path.join(date_folder, 'etf_dashboard.csv'),
        ]
    elif dashboard_type == 'delivery_volume':
        file_paths = [
            os.path.join(date_folder, 'delivery_quantity_top5.csv'),
        ]
    elif dashboard_type == 'wishlist':
        file_paths = [
            os.path.join(date_folder, 'wishlist_dashboard.csv'),
        ]
    elif dashboard_type == 'all_market':
        file_paths = [
            os.path.join(processor.all_market_folder, f'All_Market_Summary_{date}.csv'),
        ]
    else:
        return None
    
    # Try each possible file path
    for file_path in file_paths:
        if os.path.exists(file_path):
            df = pd.read_csv(file_path)
            return df.to_dict('records')
    
    return None
