from django.shortcuts import render
from django.http import JsonResponse
from django.views.decorators.csrf import csrf_exempt
from django.views.decorators.http import require_http_methods
from django.core.files.storage import default_storage
from django.core.files.base import ContentFile
import json
import os
import pandas as pd
import numpy as np
import glob
from datetime import datetime

def get_csv_files(folder_path):
    """Get all CSV files from folder - from your Combined Code notebook"""
    csv_files = []
    for root, dirs, files in os.walk(folder_path):
        for file in files:
            if file.endswith('.csv'):
                csv_files.append(os.path.join(root, file))
    return csv_files

def process_csvs(folder_path):
    """
    Process CSV files with weighted averages, EMAs, and trigger calculations
    Exact copy from your Combined Code notebook
    """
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
    """Handle file upload from React frontend"""
    try:
        if 'files' not in request.FILES:
            return JsonResponse({
                'error': 'No files provided',
                'success': False
            }, status=400)
        
        files = request.FILES.getlist('files')
        uploaded_files = []
        
        for file in files:
            if not file.name.endswith(('.csv', '.xlsx', '.json')):
                continue
                
            file_path = default_storage.save(file.name, ContentFile(file.read()))
            uploaded_files.append({
                'name': file.name,
                'path': file_path,
                'size': file.size
            })
        
        return JsonResponse({
            'success': True,
            'message': f'Successfully uploaded {len(uploaded_files)} files',
            'files': uploaded_files
        })
        
    except Exception as e:
        return JsonResponse({
            'error': str(e),
            'success': False
        }, status=500)

@csrf_exempt
@require_http_methods(["POST"])
def process_file(request):
    """Process uploaded files using notebook functions"""
    try:
        data = json.loads(request.body)
        file_path = data.get('file_path')
        
        if not file_path:
            return JsonResponse({
                'error': 'No file path provided',
                'success': False
            }, status=400)
        
        # Use your notebook processing functions
        result = process_csvs('Individual Stock Data')
        export_processed_data(result)
        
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
    """Process trading strategy using notebook functions"""
    try:
        # Run the processing pipeline from your notebook
        folder_path = 'Individual Stock Data'
        result = process_csvs(folder_path)
        export_processed_data(result)
        
        # Create dashboard
        processed_folder = 'ProcessedData'
        combined_df = import_csv_files(processed_folder)
        
        # Create both dashboards
        all_dashboard = create_symbol_dashboard(combined_df)
        triggered_dashboard = create_triggered_dashboard(combined_df)
        
        # Save to Combined_Dashboard folder
        dashboard_folder = 'Combined_Dashboard'
        os.makedirs(dashboard_folder, exist_ok=True)
        
        current_date = datetime.now().strftime('%Y-%m-%d')
        date_folder = os.path.join(dashboard_folder, current_date)
        os.makedirs(date_folder, exist_ok=True)
        
        # Save both files
        all_output = os.path.join(date_folder, 'no_trigger_combined_dashboard.csv')
        triggered_output = os.path.join(date_folder, 'trigger_combined_dashboard.csv')
        
        all_dashboard.to_csv(all_output, index=False)
        triggered_dashboard.to_csv(triggered_output, index=False)
        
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
        dashboard_folder = 'Combined_Dashboard'
        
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
            all_df = pd.read_csv(all_data_file)
            response_data['all_data'] = all_df.to_dict('records')
        
        if os.path.exists(triggered_data_file):
            triggered_df = pd.read_csv(triggered_data_file)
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
