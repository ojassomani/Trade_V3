from django.shortcuts import render
from django.http import JsonResponse, HttpResponse
from django.views.decorators.csrf import csrf_exempt
from django.views.decorators.http import require_http_methods
from django.core.files.storage import default_storage
from django.core.files.base import ContentFile
from django.conf import settings
import json
import os
import sys
import platform
import pandas as pd
import numpy as np
import glob
import io
import zipfile
import tempfile
from datetime import datetime

# Import config paths for v2 folder
try:
    sys.path.append(os.path.dirname(os.path.dirname(__file__)))
    from config_paths import V2_BASE_DIR, ENVIRONMENT_PATHS, find_existing_file, find_latest_dashboard_file
except ImportError:
    V2_BASE_DIR = os.path.join(os.path.dirname(os.path.dirname(os.path.dirname(__file__))), 'v2')
    ENVIRONMENT_PATHS = None
    find_existing_file = None
    find_latest_dashboard_file = None

# Export all triggered files for the latest day as a zip
@csrf_exempt
@require_http_methods(["GET"])
def export_triggered_zip(request):
    """Export a zip file containing all triggered files for the latest day folder."""
    try:
        dashboard_folder = os.path.join(V2_BASE_DIR, 'dashboard_data')
        if not os.path.exists(dashboard_folder):
            return JsonResponse({'error': 'Dashboard data folder not found'}, status=404)
        date_folders = [d for d in os.listdir(dashboard_folder) if os.path.isdir(os.path.join(dashboard_folder, d))]
        if not date_folders:
            return JsonResponse({'error': 'No date folders found'}, status=404)
        latest_date = max(date_folders)
        latest_folder = os.path.join(dashboard_folder, latest_date)
        # Only include the four trigger files
        trigger_files = [f'Trigger_10Days.csv', f'Trigger_25Days.csv', f'Trigger_50Days.csv', f'Trigger_100Days.csv']
        files_to_zip = [f for f in trigger_files if os.path.exists(os.path.join(latest_folder, f))]
        if not files_to_zip:
            return JsonResponse({'error': 'No trigger files found for latest date'}, status=404)
        zip_filename = f'triggered_{latest_date}.zip'
        temp_zip = tempfile.NamedTemporaryFile(delete=False)
        with zipfile.ZipFile(temp_zip.name, 'w') as zipf:
            for filename in files_to_zip:
                file_path = os.path.join(latest_folder, filename)
                zipf.write(file_path, arcname=f'triggered_{latest_date}/{filename}')
        temp_zip.seek(0)
        with open(temp_zip.name, 'rb') as f:
            zip_data = f.read()
        response = HttpResponse(zip_data, content_type='application/zip')
        response['Content-Disposition'] = f'attachment; filename="{zip_filename}"'
        response['Access-Control-Allow-Origin'] = '*'
        return response
    except Exception as e:
        return JsonResponse({'error': f'Export zip failed: {str(e)}'}, status=500)

# Export trigger file from new Trigger_XDays folder structure
@csrf_exempt
@require_http_methods(["GET"])
def export_trigger_strategy(request, trigger_days):
    """Export CSV file for specific trigger period from Trigger_XDays folder"""
    try:
        # Validate trigger_days parameter
        if trigger_days not in ['10', '25', '50', '100']:
            return JsonResponse({
                'error': 'Invalid trigger period. Must be one of: 10, 25, 50, 100',
                'success': False
            }, status=400)
        
        # Path to Trigger_XDays folder (using v2 folder)
        trigger_xdays_folder = os.path.join(V2_BASE_DIR, 'dashboard_data')
        
        if not os.path.exists(trigger_xdays_folder):
            return JsonResponse({
                'error': 'Trigger_XDays folder not found',
                'success': False
            }, status=404)
        
        # Find the latest date folder
        date_folders = [d for d in os.listdir(trigger_xdays_folder) 
                       if os.path.isdir(os.path.join(trigger_xdays_folder, d))]
        
        if not date_folders:
            return JsonResponse({
                'error': 'No date folders found',
                'success': False
            }, status=404)
        
        latest_date = max(date_folders)
        latest_folder = os.path.join(trigger_xdays_folder, latest_date)
        
        # Look for the specific trigger CSV file
        trigger_file = os.path.join(latest_folder, f'Trigger_{trigger_days}Days.csv')
        
        if not os.path.exists(trigger_file):
            return JsonResponse({
                'error': f'No trigger data found for {trigger_days} days period in latest date',
                'success': False
            }, status=404)
        
        # Read and return the CSV data
        try:
            trigger_df = pd.read_csv(trigger_file)
            trigger_df = clean_dataframe_for_json(trigger_df)
            
            # Extract the actual filename from the trigger_file path
            actual_filename = f'Trigger_{trigger_days}Days_{latest_date}.csv'
            
            return JsonResponse({
                'success': True,
                'data': trigger_df.to_dict('records'),
                'filename': actual_filename,
                'count': len(trigger_df)
            })
        except Exception as e:
            return JsonResponse({
                'error': f'Error reading trigger CSV file: {str(e)}',
                'success': False
            }, status=500)
        
    except Exception as e:
        return JsonResponse({
            'error': f'Error exporting trigger CSV: {str(e)}',
            'success': False
        }, status=500)

    if ENVIRONMENT_PATHS and find_latest_dashboard_file:
        data_paths = ENVIRONMENT_PATHS.get('data_file_paths', [])
        found_path = find_latest_dashboard_file(data_paths)
        if found_path:
            return found_path
    
    # Fallback to manual detection using v2 folder
    system = platform.system().lower()
    
    # Define possible paths for different systems - using v2 folder as primary
    base_paths = []
    
    if system == 'windows':
        # Windows paths - v2 folder first, then legacy paths
        base_paths = [
            os.path.join(V2_BASE_DIR, 'Combined_Dashboard'),
            r'E:\Trade_V1 copy\v2\Combined_Dashboard',
            r'E:\TradeV1\v2\Combined_Dashboard',
        ]
    else:
        # macOS/Linux paths - v2 folder first (using relative path)
        base_paths = [
            os.path.join(V2_BASE_DIR, 'Combined_Dashboard'),
            os.path.expanduser('~/Desktop/Stratergy/Trade_V1 copy/v2/Combined_Dashboard'),
        ]
    
    # Find the latest date folder and get the dashboard file
    for base_path in base_paths:
        if os.path.exists(base_path):
            # Get all date folders and find the latest one (support 2025 and 2026)
            date_folders = [d for d in os.listdir(base_path) if os.path.isdir(os.path.join(base_path, d)) and (d.startswith('2025-') or d.startswith('2026-'))]
            if date_folders:
                latest_date = max(date_folders)
                dashboard_file = os.path.join(base_path, latest_date, 'trigger_combined_dashboard.csv')
                if os.path.exists(dashboard_file):
                    print(f"Found dashboard data file at: {dashboard_file}")
                    return dashboard_file
    
    # If no file found, return the old default and let the error handling deal with it
    default_path = os.path.join(settings.MEDIA_ROOT, 'graph.xlsx')
    print(f"No dashboard data file found in any of the checked paths: {base_paths}")
    print(f"Returning fallback path: {default_path}")
    return default_path

def clean_dataframe_for_json(df):
    """Convert DataFrame to JSON-safe format by replacing NaN with None"""
    # Make a copy to avoid modifying the original
    df_copy = df.copy()
    # Replace NaN values with None using fillna with explicit value
    df_copy = df_copy.fillna(value=None)
    return df_copy

def get_csv_files(folder_path):
    """Get all CSV files from folder - from your Combined Code notebook"""
    csv_files = []
    for root, dirs, files in os.walk(folder_path):
        for file in files:
            if file.endswith('.csv'):
                csv_files.append(os.path.join(root, file))
    return csv_files

def add_lstm_prediction(df):
    """
    Add LSTM prediction columns to the dataframe
    Simplified version for integration - predicts next day price movement
    """
    try:
        # Only proceed if we have enough data
        if len(df) < 60:
            df['LSTM_Prediction'] = None
            df['LSTM_Signal'] = 'HOLD'
            return df
        
        from sklearn.preprocessing import MinMaxScaler
        import numpy as np
        
        # Calculate technical indicators needed for LSTM
        # EMA Short (12) and Long (26)
        df['EMA_12'] = df['AVG_PRICE'].ewm(span=12, adjust=False).mean()
        df['EMA_26'] = df['AVG_PRICE'].ewm(span=26, adjust=False).mean()
        
        # MACD
        df['MACD'] = df['EMA_12'] - df['EMA_26']
        df['Signal_Line'] = df['MACD'].ewm(span=9, adjust=False).mean()
        
        # RSI
        delta = df['AVG_PRICE'].diff()
        gain = (delta.where(delta > 0, 0)).rolling(window=14).mean()
        loss = (-delta.where(delta < 0, 0)).rolling(window=14).mean()
        rs = gain / loss
        df['RSI'] = 100 - (100 / (1 + rs))
        
        # Simple prediction based on technical indicators (without actual LSTM for now)
        # This is a placeholder - you can replace with actual LSTM model later
        df['LSTM_Signal'] = 'HOLD'
        
        # Create buy/sell signals based on MACD and RSI
        buy_signal = (df['MACD'] > df['Signal_Line']) & (df['RSI'] < 70)
        sell_signal = (df['MACD'] < df['Signal_Line']) & (df['RSI'] > 30)
        
        df.loc[buy_signal, 'LSTM_Signal'] = 'BUY'
        df.loc[sell_signal, 'LSTM_Signal'] = 'SELL'
        
        # Predict next day price change percentage
        df['LSTM_Prediction'] = ((df['MACD'] / df['AVG_PRICE']) * 100).round(2)
        
        print("Added LSTM prediction columns")
        return df
        
    except Exception as e:
        print(f"Error in LSTM prediction: {str(e)}")
        df['LSTM_Prediction'] = None
        df['LSTM_Signal'] = 'HOLD'
        return df

def process_csvs(folder_path):
    """
    Process CSV files with weighted averages, EMAs, and trigger calculations
    Exact copy from your Combined Code notebook
    """
    all_csv = get_csv_files(folder_path)
    processed_dataframes = {}

    for csv in all_csv:
        try:
            print(f"Processing CSV: {csv}")
            df = pd.read_csv(csv)
            print(f"Read CSV with shape: {df.shape}")

            df['DATE1'] = pd.to_datetime(df['DATE1'], errors='coerce')
            df['DELIV_QTY'] = pd.to_numeric(df['DELIV_QTY'], errors='coerce')
            df['AVG_PRICE'] = pd.to_numeric(df['AVG_PRICE'], errors='coerce')
            df['TTL_TRD_QNTY'] = pd.to_numeric(df.get('TTL_TRD_QNTY'), errors='coerce')
            print("Converted data types")
            
            df['DELIV_QTY'] = df['DELIV_QTY'].fillna(value=df['TTL_TRD_QNTY'])
            print("Filled missing DELIV_QTY values")
            
            # Add DELIV_VOL calculation (from Combined Code notebook)
            df['DELIV_VOL'] = (pd.to_numeric(df['DELIV_QTY'], errors='coerce') * df['AVG_PRICE']).round(2)
            print("Calculated DELIV_VOL")

        except Exception as e:
            print(f"Error processing CSV {csv}: {str(e)}")
            import traceback
            traceback.print_exc()
            continue

        def weighted_avg_price_days(df):
            days_list = [10, 25, 50, 100]
            for days in days_list:
                try:
                    rolling_vol = df['DELIV_VOL'].rolling(days, min_periods=1).sum()
                    rolling_qty = df['DELIV_QTY'].rolling(days, min_periods=1).sum()
                    df[f'Weighted_Avg_{days}Days'] = rolling_vol / rolling_qty
                    # Replace inf and -inf with NaN, then fill with explicit value
                    df[f'Weighted_Avg_{days}Days'] = df[f'Weighted_Avg_{days}Days'].replace([np.inf, -np.inf], np.nan).fillna(value=0)
                except Exception as e:
                    print(f"Error in weighted_avg_price_days for {days} days: {e}")
                    df[f'Weighted_Avg_{days}Days'] = 0
            return df

        df = weighted_avg_price_days(df)

        def ema_days_correct(df, day, weighted_col, ema_col):
            alpha = 2 / (day + 1)
            ema_values = [np.nan] * len(df)

            if day - 1 < len(df):
                ema_values[day - 1] = df[weighted_col].iloc[day - 1]

                for i in range(day, len(df)):
                    current_weighted_avg = df[weighted_col].iloc[i]
                    previous_ema = ema_values[i - 1]
                    if pd.notna(current_weighted_avg) and pd.notna(previous_ema):
                        ema_values[i] = previous_ema * (1 - alpha) + current_weighted_avg * alpha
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
            df[f'Trigger_{N}Days'] = trig_values
            return df

        compare_val = "AVG_PRICE"
        df = trig_days(10, df, 'EMA_10Days', compare_val)
        df = trig_days(25, df, 'EMA_25Days', compare_val)
        df = trig_days(50, df, 'EMA_50Days', compare_val)
        df = trig_days(100, df, 'EMA_100Days', compare_val)

        # Add LSTM prediction analysis
        df = add_lstm_prediction(df)

        filename = os.path.basename(csv)
        processed_dataframes[filename] = df

    return processed_dataframes

def export_processed_data(dataframes_dict, export_base='ProcessedData'):
    """Export processed data - from your Combined Code notebook"""
    os.makedirs(export_base, exist_ok=True)

    for filename, df in dataframes_dict.items():
        output_path = os.path.join(export_base, filename)
        df.to_csv(output_path, index=False)

    print(f"✅ Export completed to '{export_base}'.")

def import_csv_files(folder_path):
    """Import CSV files from folder - from your Combined Code notebook"""
    csv_files = glob.glob(os.path.join(folder_path, '**', '*.csv'), recursive=True)
    dataframes = []
    for file in csv_files:
        df = pd.read_csv(file)
        dataframes.append(df)
    combined_df = pd.concat(dataframes, ignore_index=True)
    return combined_df

def create_symbol_dashboard(combined_df):
    """Create symbol dashboard - from your Combined Code notebook"""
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
    """Create dashboard with only triggered symbols - from your Combined Code notebook"""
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

# Django views
@csrf_exempt
@require_http_methods(["POST"])
def upload_file(request):
    """Handle file upload from React frontend - saves to v2/File folder and runs full pipeline"""
    try:
        if 'files' not in request.FILES:
            return JsonResponse({
                'error': 'No files provided',
                'success': False
            }, status=400)
        
        files = request.FILES.getlist('files')
        uploaded_files = []
        
        # Define the v2 File folder path (correct location)
        v2_file_folder = os.path.join(V2_BASE_DIR, 'File')
        os.makedirs(v2_file_folder, exist_ok=True)
        
        for file in files:
            if not file.name.endswith(('.csv', '.xlsx', '.json')):
                continue
            
            # Save file to v2/File folder
            file_path = os.path.join(v2_file_folder, file.name)
            with open(file_path, 'wb+') as destination:
                for chunk in file.chunks():
                    destination.write(chunk)
                    
            uploaded_files.append({
                'name': file.name,
                'path': file_path,
                'size': file.size
            })
        
        # Automatically process files after upload by running the v2 pipeline script
        processing_success = False
        processing_message = ""
        
        try:
            print("Starting automatic processing after file upload...")
            print(f"V2 Base folder: {V2_BASE_DIR}")
            
            import subprocess
            
            # Path to v2/New v2.py script
            v2_script = os.path.join(V2_BASE_DIR, 'New v2.py')
            
            if os.path.exists(v2_script):
                # Run the v2 pipeline script
                print(f"Running v2 pipeline script: {v2_script}")
                result = subprocess.run(
                    [sys.executable, v2_script],
                    cwd=V2_BASE_DIR,
                    capture_output=True,
                    text=True,
                    timeout=600  # 10 minute timeout
                )
                
                if result.returncode == 0:
                    processing_success = True
                    processing_message = "Full v2 pipeline completed successfully"
                    print(f"V2 Pipeline Output: {result.stdout[-500:] if len(result.stdout) > 500 else result.stdout}")
                else:
                    processing_message = f"V2 pipeline error: {result.stderr[-200:] if result.stderr else 'Unknown error'}"
                    print(f"V2 Script Error: {result.stderr}")
            else:
                processing_message = f"V2 script not found at {v2_script}"
                print(processing_message)
            
        except subprocess.TimeoutExpired:
            processing_message = "Processing timeout - pipeline took too long"
            print(processing_message)
        except Exception as process_error:
            processing_message = f"Error in automatic processing: {str(process_error)}"
            print(processing_message)
            import traceback
            traceback.print_exc()
        
        return JsonResponse({
            'success': True,
            'message': f'Successfully uploaded {len(uploaded_files)} files',
            'files': uploaded_files,
            'auto_processed': processing_success,
            'processing_message': processing_message
        })
        
    except Exception as e:
        return JsonResponse({
            'error': str(e),
            'success': False
        }, status=500)

@csrf_exempt
@require_http_methods(["POST"])
def process_file(request):
    """Process uploaded files using notebook functions - uses v2 folder paths"""
    try:
        data = json.loads(request.body)
        file_path = data.get('file_path')
        
        if not file_path:
            return JsonResponse({
                'error': 'No file path provided',
                'success': False
            }, status=400)
        
        # Use v2 folder paths
        individual_stock_folder = os.path.join(V2_BASE_DIR, 'Individual Stock Data')
        processed_data_folder = os.path.join(V2_BASE_DIR, 'ProcessedData')
        
        result = process_csvs(individual_stock_folder)
        export_processed_data(result, processed_data_folder)
        
        return JsonResponse({
            'success': True,
            'message': 'File processed successfully using notebook functions'
        })
        
    except Exception as e:
        return JsonResponse({
            'error': str(e),
            'success': False
        }, status=500)

@csrf_exempt
@require_http_methods(["POST"])
def process_trading_strategy(request):
    """Process trading strategy using notebook functions - uses v2 folder paths"""
    try:
        # Use v2 folder paths
        individual_stock_folder = os.path.join(V2_BASE_DIR, 'Individual Stock Data')
        processed_data_folder = os.path.join(V2_BASE_DIR, 'ProcessedData')
        
        # Run the processing pipeline
        result = process_csvs(individual_stock_folder)
        export_processed_data(result, processed_data_folder)
        
        # Create dashboard
        combined_df = import_csv_files(processed_data_folder)
        
        # Create both dashboards
        all_dashboard = create_symbol_dashboard(combined_df)
        triggered_dashboard = create_triggered_dashboard(combined_df)

        # Save to Combined_Dashboard folder (using V2_BASE_DIR)
        dashboard_folder = os.path.join(V2_BASE_DIR, 'Combined_Dashboard')
        os.makedirs(dashboard_folder, exist_ok=True)

        current_date = datetime.now().strftime('%Y-%m-%d')
        date_folder = os.path.join(dashboard_folder, current_date)
        os.makedirs(date_folder, exist_ok=True)

        # Save both files
        all_output = os.path.join(date_folder, 'no_trigger_combined_dashboard.csv')
        triggered_output = os.path.join(date_folder, 'trigger_combined_dashboard.csv')

        all_dashboard.to_csv(all_output, index=False)
        triggered_dashboard.to_csv(triggered_output, index=False)

        # Save individual trigger files in dashboard_data (using V2_BASE_DIR)
        dashboard_data_folder = os.path.join(V2_BASE_DIR, 'dashboard_data')
        os.makedirs(dashboard_data_folder, exist_ok=True)
        date_data_folder = os.path.join(dashboard_data_folder, current_date)
        os.makedirs(date_data_folder, exist_ok=True)
        
        # Save individual trigger files in NEW Trigger_XDays folder structure
        trigger_xdays_base = os.path.join(V2_BASE_DIR, 'Trigger_XDays')
        os.makedirs(trigger_xdays_base, exist_ok=True)
        
        trigger_periods = [10, 25, 50, 100]
        for days in trigger_periods:
            col_prev = f'Trigger_{days}Days_prev'
            col_today = f'Trigger_{days}Days_today'
            if col_prev in triggered_dashboard.columns and col_today in triggered_dashboard.columns:
                active_trigger_df = triggered_dashboard[
                    (triggered_dashboard[col_prev] != triggered_dashboard[col_today]) &
                    triggered_dashboard[col_today].notna() &
                    triggered_dashboard[col_prev].notna()
                ]
                # Only save if there are active triggers
                if not active_trigger_df.empty:
                    # Save to old location (dashboard_data)
                    output_file_old = os.path.join(date_data_folder, f'Trigger_{days}Days.csv')
                    active_trigger_df.to_csv(output_file_old, index=False)
                    
                    # Save to NEW location (Trigger_XDays/{date})
                    trigger_date_folder = os.path.join(trigger_xdays_base, current_date)
                    os.makedirs(trigger_date_folder, exist_ok=True)
                    output_file_new = os.path.join(trigger_date_folder, f'Trigger_{days}Days.csv')
                    active_trigger_df.to_csv(output_file_new, index=False)

        return JsonResponse({
            'success': True,
            'message': 'Trading strategy processed successfully',
            'all_symbols': len(all_dashboard),
            'triggered_symbols': len(triggered_dashboard)
        })
        
    except Exception as e:
        return JsonResponse({
            'error': str(e),
            'success': False
        }, status=500)

@csrf_exempt
@require_http_methods(["GET"])
def get_dashboard_data(request):
    """Get dashboard data from Combined_Dashboard folder"""
    try:
        # Use V2_BASE_DIR for cross-platform compatibility
        dashboard_folder = os.path.join(V2_BASE_DIR, 'Combined_Dashboard')
        
        if not os.path.exists(dashboard_folder):
            return JsonResponse({
                'error': 'Dashboard folder not found',
                'success': False
            }, status=404)
        
        # Find the latest date folder
        date_folders = [d for d in os.listdir(dashboard_folder) 
                       if os.path.isdir(os.path.join(dashboard_folder, d))]
        
        if not date_folders:
            return JsonResponse({
                'error': 'No date folders found',
                'success': False
            }, status=404)
        
        latest_date = max(date_folders)
        latest_folder = os.path.join(dashboard_folder, latest_date)
        
        # Read the dashboard files
        all_data_file = os.path.join(latest_folder, 'no_trigger_combined_dashboard.csv')
        triggered_data_file = os.path.join(latest_folder, 'trigger_combined_dashboard.csv')
        
        response_data = {
            'latest_date': latest_date,
            'all_data': [],
            'triggered_data': []
        }
        
        if os.path.exists(all_data_file):
            try:
                all_df = pd.read_csv(all_data_file)
                
                # Find the latest date in the data
                if 'DATE1_today' in all_df.columns:
                    latest_data_date = all_df['DATE1_today'].max()
                    # Filter for latest date only
                    all_df = all_df[all_df['DATE1_today'] == latest_data_date]
                    response_data['latest_date'] = latest_data_date
                
                # Add a formatted date column for display
                if 'DATE1_today' in all_df.columns:
                    all_df['Date'] = all_df['DATE1_today']
                
                # Replace NaN values with None (null in JSON)
                all_df = clean_dataframe_for_json(all_df)
                response_data['all_data'] = all_df.to_dict('records')
            except Exception as e:
                return JsonResponse({
                    'error': f'Error processing all_data: {str(e)}',
                    'success': False
                }, status=500)
        
        if os.path.exists(triggered_data_file):
            triggered_df = pd.read_csv(triggered_data_file)
            
            # Find the latest date in the triggered data
            if 'DATE1_today' in triggered_df.columns:
                latest_data_date = triggered_df['DATE1_today'].max()
                # Filter for latest date only
                triggered_df = triggered_df[triggered_df['DATE1_today'] == latest_data_date]
            
            # Add a formatted date column for display
            if 'DATE1_today' in triggered_df.columns:
                triggered_df['Date'] = triggered_df['DATE1_today']
            
            # Replace NaN values with None (null in JSON)
            triggered_df = clean_dataframe_for_json(triggered_df)
            response_data['triggered_data'] = triggered_df.to_dict('records')
        
        return JsonResponse({
            'success': True,
            'data': response_data
        })
        
    except Exception as e:
        return JsonResponse({
            'error': str(e),
            'success': False
        }, status=500)

@csrf_exempt
@require_http_methods(["GET"])
def list_uploaded_files(request):
    """List all uploaded files"""
    try:
        files = []
        for root, dirs, filenames in os.walk(default_storage.location):
            for filename in filenames:
                filepath = os.path.join(root, filename)
                relative_path = os.path.relpath(filepath, default_storage.location)
                files.append({
                    'name': filename,
                    'path': relative_path,
                    'size': os.path.getsize(filepath)
                })
        
        return JsonResponse({
            'success': True,
            'files': files
        })
        
    except Exception as e:
        return JsonResponse({
            'error': str(e),
            'success': False
        }, status=500)

@csrf_exempt
@require_http_methods(["DELETE"])
def delete_file(request):
    """Delete uploaded file"""
    try:
        data = json.loads(request.body)
        file_path = data.get('file_path')
        
        if not file_path:
            return JsonResponse({
                'error': 'No file path provided',
                'success': False
            }, status=400)
        
        if default_storage.exists(file_path):
            default_storage.delete(file_path)
            return JsonResponse({
                'success': True,
                'message': 'File deleted successfully'
            })
        else:
            return JsonResponse({
                'error': 'File not found',
                'success': False
            }, status=404)
        
    except Exception as e:
        return JsonResponse({
            'error': str(e),
            'success': False
        }, status=500)


@csrf_exempt
def clean_dataframe_for_json(df):
    """Clean dataframe for JSON serialization by converting numpy types to Python types"""
    try:
        print(f"Cleaning dataframe with shape: {df.shape}, columns: {df.columns.tolist()}")
        df_copy = df.copy()
        
        for col in df_copy.columns:
            try:
                if df_copy[col].dtype == 'object':
                    continue
                elif df_copy[col].dtype in ['int64', 'Int64']:
                    df_copy[col] = df_copy[col].astype('Int64')  # Nullable integer
                elif df_copy[col].dtype in ['float64', 'Float64']:
                    df_copy[col] = df_copy[col].astype('float64')
                elif 'datetime64' in str(df_copy[col].dtype):
                    continue  # Keep datetime objects
            except Exception as e:
                print(f"Error converting column {col}: {e}")
                continue
        
        # Replace all NaN/inf values with None for JSON serialization
        df_copy = df_copy.replace([np.inf, -np.inf], np.nan)
        # Use replace instead of fillna for pandas 2.3.1 compatibility
        df_copy = df_copy.replace({np.nan: None})
        print("Successfully cleaned dataframe")
        return df_copy
    except Exception as e:
        print(f"Error in clean_dataframe_for_json: {e}")
        import traceback
        traceback.print_exc()
        # Fallback: just handle NaN values
        return df.replace({np.nan: None})

def get_symbol_data(request, symbol):
    """
    Get individual symbol data from ProcessedData folder
    """
    if request.method != 'GET':
        return JsonResponse({'success': False, 'error': 'Only GET method allowed'}, status=405)
    
    try:
        # Construct the file path for individual symbol data using v2 folder
        base_path = os.path.join(V2_BASE_DIR, 'ProcessedData')
        symbol_file = os.path.join(base_path, f'{symbol.upper()}.csv')
        
        if not os.path.exists(symbol_file):
            return JsonResponse({
                'success': False, 
                'error': f'Data not found for symbol {symbol}'
            }, status=404)
        
        # Read the CSV file
        df = pd.read_csv(symbol_file)
        
        if df.empty:
            return JsonResponse({
                'success': False, 
                'error': f'No data available for symbol {symbol}'
            }, status=404)
        
        # Convert DATE1 to datetime for proper sorting
        df['DATE1'] = pd.to_datetime(df['DATE1'])
        df = df.sort_values('DATE1')
        
        # Get latest data for summary boxes
        latest_data = df.iloc[-1] if not df.empty else None
        
        # Prepare time series data for charts
        df['Date'] = df['DATE1'].dt.strftime('%Y-%m-%d')
        
        # Convert to records for JSON response with explicit type conversion
        historical_data = []
        for _, row in df.iterrows():
            record = {}
            for col, value in row.items():
                if pd.isna(value):
                    record[col] = None
                elif isinstance(value, (np.integer, np.int64)):
                    record[col] = int(value)
                elif isinstance(value, (np.floating, np.float64)):
                    record[col] = float(value)
                elif isinstance(value, pd.Timestamp):
                    record[col] = value.strftime('%Y-%m-%d')
                else:
                    record[col] = value
            historical_data.append(record)
        
        # Prepare latest data summary with proper type conversion
        latest_summary = None
        if latest_data is not None:
            def safe_convert(value):
                if pd.isna(value):
                    return None
                elif isinstance(value, (np.integer, np.int64)):
                    return int(value)
                elif isinstance(value, (np.floating, np.float64)):
                    return float(value)
                elif isinstance(value, pd.Timestamp):
                    return value.strftime('%Y-%m-%d')
                else:
                    return value
            
            latest_summary = {
                'symbol': symbol.upper(),
                'date': safe_convert(latest_data['DATE1']),
                'close_price': safe_convert(latest_data['CLOSE_PRICE']),
                'avg_price': safe_convert(latest_data['AVG_PRICE']),
                'volume': safe_convert(latest_data.get('TTL_TRD_QNTY')),
                'turnover': safe_convert(latest_data.get('TURNOVER_LACS')),
                'ema_10days': safe_convert(latest_data['EMA_10Days']),
                'ema_25days': safe_convert(latest_data['EMA_25Days']),
                'ema_50days': safe_convert(latest_data['EMA_50Days']),
                'ema_100days': safe_convert(latest_data['EMA_100Days']),
                'trigger_10days': safe_convert(latest_data.get('Trigger_10Days')),
                'trigger_25days': safe_convert(latest_data.get('Trigger_25Days')),
                'trigger_50days': safe_convert(latest_data.get('Trigger_50Days')),
                'trigger_100days': safe_convert(latest_data.get('Trigger_100Days')),
            }
        
        return JsonResponse({
            'success': True,
            'data': {
                'symbol': symbol.upper(),
                'historical_data': historical_data,
                'latest_summary': latest_summary,
                'total_records': len(historical_data)
            }
        })
        
    except Exception as e:
        return JsonResponse({
            'success': False,
            'error': f'Error retrieving data for symbol {symbol}: {str(e)}'
        }, status=500)

@csrf_exempt
@require_http_methods(["GET"])
def export_trigger_csv(request, trigger_days):
    """Export CSV file for specific trigger period"""
    try:
        # Validate trigger_days parameter
        if trigger_days not in ['10', '25', '50', '100']:
            return JsonResponse({
                'error': 'Invalid trigger period. Must be one of: 10, 25, 50, 100',
                'success': False
            }, status=400)
        
        # Path to dashboard folder (using V2_BASE_DIR for cross-platform compatibility)
        dashboard_folder = os.path.join(V2_BASE_DIR, 'Combined_Dashboard')
        
        if not os.path.exists(dashboard_folder):
            return JsonResponse({
                'error': 'Dashboard folder not found',
                'success': False
            }, status=404)
        
        # Find the latest date folder
        date_folders = [d for d in os.listdir(dashboard_folder) 
                       if os.path.isdir(os.path.join(dashboard_folder, d))]
        
        if not date_folders:
            return JsonResponse({
                'error': 'No date folders found',
                'success': False
            }, status=404)
        
        latest_date = max(date_folders)
        latest_folder = os.path.join(dashboard_folder, latest_date)
        
        # Look for the specific trigger CSV file
        # Try current date first, then fall back to available dates
        trigger_file = None
        potential_dates = sorted(date_folders, reverse=True)  # Most recent first
        
        for date in potential_dates:
            potential_file = os.path.join(dashboard_folder, date, f'Trigger_{trigger_days}Days_{date}.csv')
            if os.path.exists(potential_file):
                trigger_file = potential_file
                break
        
        # Fallback: use trigger_combined_dashboard.csv from latest date if specific file not found
        if not trigger_file:
            latest_date = potential_dates[0] if potential_dates else None
            if latest_date:
                fallback_file = os.path.join(dashboard_folder, latest_date, 'trigger_combined_dashboard.csv')
                if os.path.exists(fallback_file):
                    trigger_file = fallback_file
            if not trigger_file:
                return JsonResponse({
                    'error': f'No trigger data found for {trigger_days} days period or fallback file',
                    'success': False
                }, status=404)
        
        # Read and return the CSV data
        try:
            trigger_df = pd.read_csv(trigger_file)
            # If the expected columns exist, filter as before
            col_prev = f'Trigger_{trigger_days}Days_prev'
            col_today = f'Trigger_{trigger_days}Days_today'
            if col_prev in trigger_df.columns and col_today in trigger_df.columns:
                if not trigger_df.empty:
                    mask = (
                        trigger_df[col_prev].notna() &
                        trigger_df[col_today].notna() &
                        (trigger_df[col_prev].astype(str).str.lower() != 'nan') &
                        (trigger_df[col_today].astype(str).str.lower() != 'nan') &
                        (trigger_df[col_prev] != trigger_df[col_today])
                    )
                    trigger_df = trigger_df[mask]
            # Otherwise, just return the whole DataFrame
            trigger_df = clean_dataframe_for_json(trigger_df)
            actual_filename = os.path.basename(trigger_file)
            return JsonResponse({
                'success': True,
                'data': trigger_df.to_dict('records'),
                'filename': actual_filename,
                'count': len(trigger_df)
            })
        except Exception as e:
            return JsonResponse({
                'error': f'Error reading trigger CSV file: {str(e)}',
                'success': False
            }, status=500)
        
    except Exception as e:
        return JsonResponse({
            'error': f'Error exporting trigger CSV: {str(e)}',
            'success': False
        }, status=500)

@csrf_exempt
@require_http_methods(["GET"])
def export_latest_data(request):
    """Export the latest day's data for all symbols as CSV"""
    try:
        # Get the appropriate data file path
        data_path = get_data_file_path()
        
        if not os.path.exists(data_path):
            return JsonResponse({
                'error': f'Data file not found at {data_path}. Please check the file location.',
                'system': platform.system(),
                'checked_paths': 'Multiple paths checked based on OS'
            }, status=404)

        print(f"Reading data from: {data_path}")
        
        # Read the file - check if it's CSV or Excel
        if data_path.endswith('.csv'):
            df = pd.read_csv(data_path)
        else:
            df = pd.read_excel(data_path)
            
        print(f"Data shape: {df.shape}")
        print(f"Columns: {list(df.columns)}")
        
        if df.empty:
            return JsonResponse({'error': 'Data file is empty'}, status=400)
        
        # Find the date column (flexible column name detection)
        date_columns = [col for col in df.columns if 'DATE' in col.upper()]
        if not date_columns:
            # If no DATE column, check for other common date column names
            possible_date_cols = ['date', 'Date', 'DATE1', 'DATE_1', 'trading_date', 'TRADING_DATE']
            date_columns = [col for col in df.columns if col in possible_date_cols]
            
        if not date_columns:
            return JsonResponse({
                'error': 'No date column found in the data',
                'available_columns': list(df.columns)
            }, status=400)
        
        date_column = date_columns[0]  # Use the first date column found
        print(f"Using date column: {date_column}")
        
        # Get the latest date from the data
        latest_date = df[date_column].max()
        print(f"Latest date: {latest_date}")
        
        # Filter for latest date only
        latest_df = df[df[date_column] == latest_date]
        print(f"Latest data shape: {latest_df.shape}")
        
        if latest_df.empty:
            return JsonResponse({'error': 'No data found for the latest date'}, status=400)
        
        # Convert DataFrame to CSV
        csv_buffer = io.StringIO()
        latest_df.to_csv(csv_buffer, index=False)
        
        # Create the HTTP response with CSV content
        response = HttpResponse(csv_buffer.getvalue(), content_type='text/csv')
        response['Content-Disposition'] = f'attachment; filename="market_data_{latest_date}.csv"'
        response['Access-Control-Allow-Origin'] = '*'
        
        print(f"Export successful for date: {latest_date}")
        return response

    except Exception as e:
        print(f"Export error: {str(e)}")
        return JsonResponse({'error': f'Export failed: {str(e)}'}, status=500)
