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
from datetime import datetime

def process_trading_data(df):
    """
    Process trading data with weighted averages, EMAs, and trigger calculations
    This is the same logic from your Combined Code notebook
    """
    try:
        # Data preprocessing
        df['DATE1'] = pd.to_datetime(df['DATE1'], errors='coerce')
        df['DELIV_QTY'] = pd.to_numeric(df['DELIV_QTY'], errors='coerce')
        df['AVG_PRICE'] = pd.to_numeric(df['AVG_PRICE'], errors='coerce')
        df['TTL_TRD_QNTY'] = pd.to_numeric(df.get('TTL_TRD_QNTY'), errors='coerce')
        
        # Fill missing DELIV_QTY with TTL_TRD_QNTY
        df['DELIV_QTY'] = df['DELIV_QTY'].fillna(df['TTL_TRD_QNTY'])
        
        # Calculate delivery volume
        df['Delivery_Volume'] = df['DELIV_QTY'] * df['AVG_PRICE']
        
        def weighted_avg_price_days(df):
            days_list = [10, 25, 50, 100]
            for days in days_list:
                df[f'Weighted_Avg_{days}Days'] = (
                    df['Delivery_Volume'].rolling(days).sum() / df['DELIV_QTY'].rolling(days).sum()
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

        return df
        
    except Exception as e:
        raise Exception(f"Error processing trading data: {str(e)}")

# Create your views here.
@csrf_exempt
@require_http_methods(["POST"])
def upload_file(request):
    """
    Handle file upload from React frontend
    Accepts CSV, JSON, Excel files and stores them for processing
    """
    try:
        if 'files' not in request.FILES:
            return JsonResponse({
                'error': 'No files provided',
                'success': False
            }, status=400)
        
        uploaded_files = request.FILES.getlist('files')
        processed_files = []
        
        for file in uploaded_files:
            # Validate file type
            if not file.name.lower().endswith(('.csv', '.json', '.xlsx', '.xls')):
                return JsonResponse({
                    'error': f'Unsupported file type: {file.name}',
                    'success': False
                }, status=400)
            
            # Create unique filename with timestamp
            timestamp = datetime.now().strftime("%Y%m%d_%H%M%S")
            filename = f"{timestamp}_{file.name}"
            
            # Save file
            file_path = default_storage.save(f'uploads/{filename}', ContentFile(file.read()))
            
            # Get file info
            file_info = {
                'original_name': file.name,
                'saved_name': filename,
                'size': file.size,
                'path': file_path,
                'type': file.content_type
            }
            
            processed_files.append(file_info)
        
        return JsonResponse({
            'success': True,
            'message': f'{len(processed_files)} file(s) uploaded successfully',
            'files': processed_files
        })
        
    except Exception as e:
        return JsonResponse({
            'error': str(e),
            'success': False
        }, status=500)


@csrf_exempt
@require_http_methods(["POST"])
def process_file(request):
    """
    Process uploaded files - analyze and return basic info
    """
    try:
        data = json.loads(request.body)
        file_path = data.get('file_path')
        
        if not file_path:
            return JsonResponse({
                'error': 'File path is required',
                'success': False
            }, status=400)
        
        # Get full file path
        full_path = default_storage.path(file_path)
        
        if not os.path.exists(full_path):
            return JsonResponse({
                'error': 'File not found',
                'success': False
            }, status=404)
        
        # Process based on file type
        file_extension = os.path.splitext(full_path)[1].lower()
        
        if file_extension == '.csv':
            df = pd.read_csv(full_path)
        elif file_extension in ['.xlsx', '.xls']:
            df = pd.read_excel(full_path)
        elif file_extension == '.json':
            df = pd.read_json(full_path)
        else:
            return JsonResponse({
                'error': 'Unsupported file format',
                'success': False
            }, status=400)
        
        # Generate file analysis
        analysis = {
            'rows': len(df),
            'columns': len(df.columns),
            'column_names': df.columns.tolist(),
            'data_types': df.dtypes.astype(str).to_dict(),
            'missing_values': df.isnull().sum().to_dict(),
            'sample_data': df.head().to_dict('records') if len(df) > 0 else []
        }
        
        return JsonResponse({
            'success': True,
            'analysis': analysis
        })
        
    except Exception as e:
        return JsonResponse({
            'error': str(e),
            'success': False
        }, status=500)


@csrf_exempt
@require_http_methods(["POST"])
def process_trading_strategy(request):
    """
    Apply trading strategy processing to uploaded file
    Calculates weighted averages, EMAs, and trading triggers
    """
    try:
        data = json.loads(request.body)
        file_path = data.get('file_path')
        
        if not file_path:
            return JsonResponse({
                'error': 'File path is required',
                'success': False
            }, status=400)
        
        # Get full file path
        full_path = default_storage.path(file_path)
        
        if not os.path.exists(full_path):
            return JsonResponse({
                'error': 'File not found',
                'success': False
            }, status=404)
        
        # Read the CSV file
        file_extension = os.path.splitext(full_path)[1].lower()
        
        if file_extension == '.csv':
            df = pd.read_csv(full_path)
        elif file_extension in ['.xlsx', '.xls']:
            df = pd.read_excel(full_path)
        else:
            return JsonResponse({
                'error': 'Only CSV and Excel files are supported for trading strategy processing',
                'success': False
            }, status=400)
        
        # Check if required columns exist
        required_columns = ['SYMBOL', 'DATE1', 'AVG_PRICE', 'DELIV_QTY']
        missing_columns = [col for col in required_columns if col not in df.columns]
        
        if missing_columns:
            return JsonResponse({
                'error': f'Missing required columns: {missing_columns}',
                'success': False
            }, status=400)
        
        # Sort by symbol and date
        df['DATE1'] = pd.to_datetime(df['DATE1'], errors='coerce')
        df = df.sort_values(by=['SYMBOL', 'DATE1'], ascending=[True, True])
        df.reset_index(drop=True, inplace=True)
        
        # Apply trading strategy processing
        processed_df = process_trading_data(df)
        
        # Save the processed file
        original_filename = os.path.basename(file_path)
        processed_filename = f"processed_{original_filename}"
        processed_path = f'processed/{processed_filename}'
        
        # Create processed directory if it doesn't exist
        processed_dir = os.path.join(default_storage.location, 'processed')
        os.makedirs(processed_dir, exist_ok=True)
        
        # Save processed data
        full_processed_path = default_storage.path(processed_path)
        processed_df.to_csv(full_processed_path, index=False)
        
        # Generate summary statistics
        summary = {
            'original_rows': len(df),
            'processed_rows': len(processed_df),
            'symbols_count': processed_df['SYMBOL'].nunique(),
            'symbols': processed_df['SYMBOL'].unique().tolist(),
            'date_range': {
                'start': processed_df['DATE1'].min().strftime('%Y-%m-%d') if processed_df['DATE1'].min() else None,
                'end': processed_df['DATE1'].max().strftime('%Y-%m-%d') if processed_df['DATE1'].max() else None
            },
            'new_columns': [
                'Delivery_Volume',
                'Weighted_Avg_10Days', 'Weighted_Avg_25Days', 'Weighted_Avg_50Days', 'Weighted_Avg_100Days',
                'EMA_10Days', 'EMA_25Days', 'EMA_50Days', 'EMA_100Days',
                'Trigger_10Days', 'Trigger_25Days', 'Trigger_50Days', 'Trigger_100Days'
            ],
            'processed_file_path': processed_path
        }
        
        # Sample of processed data (last 5 rows)
        sample_data = processed_df.tail().to_dict('records')
        
        return JsonResponse({
            'success': True,
            'message': 'Trading strategy processing completed successfully',
            'summary': summary,
            'sample_data': sample_data
        })
        
    except Exception as e:
        return JsonResponse({
            'error': str(e),
            'success': False
        }, status=500)


@require_http_methods(["GET"])
def get_dashboard_data(request):
    """
    Get the latest dashboard data from Combined_Dashboard folder
    """
    try:
        dashboard_base_path = '/Users/ojassomani/Desktop/Stratergy/Trade_V1/Stratergy/Combined_Dashboard'
        
        # Get the latest date folder
        if not os.path.exists(dashboard_base_path):
            return JsonResponse({
                'error': 'Dashboard data folder not found',
                'success': False
            }, status=404)
        
        # Get all date folders and sort to get the latest
        date_folders = [f for f in os.listdir(dashboard_base_path) 
                       if os.path.isdir(os.path.join(dashboard_base_path, f)) and f.startswith('2025-')]
        
        if not date_folders:
            return JsonResponse({
                'error': 'No dashboard data found',
                'success': False
            }, status=404)
        
        latest_date = max(date_folders)
        latest_folder = os.path.join(dashboard_base_path, latest_date)
        
        # Read both files
        trigger_file = os.path.join(latest_folder, 'trigger_combined_dashboard.csv')
        no_trigger_file = os.path.join(latest_folder, 'no_trigger_combined_dashboard.csv')
        
        data = {
            'latest_date': latest_date,
            'triggered_data': [],
            'all_data': []
        }
        
        # Read triggered data
        if os.path.exists(trigger_file):
            df_triggered = pd.read_csv(trigger_file)
            data['triggered_data'] = df_triggered.to_dict('records')
        
        # Read no trigger data
        if os.path.exists(no_trigger_file):
            df_no_trigger = pd.read_csv(no_trigger_file)
            data['all_data'] = df_no_trigger.to_dict('records')
        
        # Combine all data for the complete dataset
        all_combined = []
        if data['triggered_data']:
            all_combined.extend(data['triggered_data'])
        if data['all_data']:
            all_combined.extend(data['all_data'])
        
        data['all_data'] = all_combined
        
        return JsonResponse({
            'success': True,
            'data': data
        })
        
    except Exception as e:
        return JsonResponse({
            'error': str(e),
            'success': False
        }, status=500)


@require_http_methods(["GET"])
def list_uploaded_files(request):
    """
    List all uploaded files
    """
    try:
        upload_dir = os.path.join(default_storage.location, 'uploads')
        
        if not os.path.exists(upload_dir):
            return JsonResponse({
                'success': True,
                'files': []
            })
        
        files = []
        for filename in os.listdir(upload_dir):
            file_path = os.path.join(upload_dir, filename)
            if os.path.isfile(file_path):
                stat = os.stat(file_path)
                files.append({
                    'name': filename,
                    'path': f'uploads/{filename}',
                    'size': stat.st_size,
                    'modified': datetime.fromtimestamp(stat.st_mtime).isoformat()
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
    """
    Delete an uploaded file
    """
    try:
        data = json.loads(request.body)
        file_path = data.get('file_path')
        
        if not file_path:
            return JsonResponse({
                'error': 'File path is required',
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
