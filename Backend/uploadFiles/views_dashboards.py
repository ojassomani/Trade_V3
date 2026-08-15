from django.shortcuts import render
from django.http import JsonResponse, HttpResponse
from django.views.decorators.csrf import csrf_exempt
from django.views.decorators.http import require_http_methods
import json
import os
import numpy as np
import pandas as pd
from datetime import datetime
from .data_processing import DataProcessor, get_dashboard_data
import zipfile
import tempfile

# Import V2 base directory
try:
    import sys
    sys.path.append(os.path.dirname(os.path.dirname(__file__)))
    from config_paths import V2_BASE_DIR
except ImportError:
    V2_BASE_DIR = os.path.join(os.path.dirname(os.path.dirname(os.path.dirname(__file__))), 'v2')


def df_to_json_safe(df):
    """Convert DataFrame to JSON-safe list of dicts, handling NaN/Inf values."""
    json_str = df.to_json(orient='records', default_handler=str)
    # Replace NaN in JSON string with null
    json_str = json_str.replace('NaN', 'null')
    return json.loads(json_str)


@csrf_exempt
@require_http_methods(["GET"])
def get_dashboard(request, dashboard_type):
    """Get dashboard data based on type."""
    try:
        date = request.GET.get('date', datetime.now().strftime('%Y-%m-%d'))
        
        data = get_dashboard_data(dashboard_type, date)
        
        if data is None:
            return JsonResponse({
                'success': False,
                'error': f'No data found for {dashboard_type} on {date}'
            }, status=404)
        
        return JsonResponse({
            'success': True,
            'data': data,
            'count': len(data),
            'date': date,
            'type': dashboard_type
        })
    
    except Exception as e:
        return JsonResponse({
            'success': False,
            'error': str(e)
        }, status=500)


@csrf_exempt
@require_http_methods(["POST"])
def trigger_data_processing(request):
    """Trigger full data processing pipeline using v2/New v2.py script."""
    try:
        import subprocess
        import sys
        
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
            
            if result.returncode != 0:
                print(f"V2 Script Error: {result.stderr}")
                # Fall back to DataProcessor if v2 script fails
                processor = DataProcessor()
                processor.run_full_pipeline()
            else:
                print(f"V2 Script Output: {result.stdout}")
        else:
            # Fall back to DataProcessor
            print(f"V2 script not found at {v2_script}, using DataProcessor")
            processor = DataProcessor()
            processor.run_full_pipeline()
        
        return JsonResponse({
            'success': True,
            'message': 'Data processing completed successfully',
            'timestamp': datetime.now().isoformat()
        })
    
    except subprocess.TimeoutExpired:
        return JsonResponse({
            'success': False,
            'error': 'Processing timeout - please try again'
        }, status=500)
    except Exception as e:
        return JsonResponse({
            'success': False,
            'error': str(e)
        }, status=500)


@csrf_exempt
@require_http_methods(["GET"])
def get_trigger_changes(request, days):
    """Get trigger changes for specific days."""
    try:
        if days not in ['10', '25', '50', '100']:
            return JsonResponse({
                'success': False,
                'error': 'Days must be one of: 10, 25, 50, 100'
            }, status=400)
        
        processor = DataProcessor()
        
        # Get requested date or fall back to latest available
        requested_date = request.GET.get('date')
        if requested_date:
            date = requested_date
        else:
            date = get_latest_available_date(processor.dashboard_folder)
            if not date:
                return JsonResponse({
                    'success': False,
                    'error': 'No trigger data available'
                }, status=404)
        
        trigger_file = os.path.join(processor.dashboard_folder, date, f'Trigger_{days}Days.csv')
        
        if not os.path.exists(trigger_file):
            return JsonResponse({
                'success': False,
                'error': f'No trigger data found for {days} days on {date}'
            }, status=404)
        
        df = pd.read_csv(trigger_file)
        data = df_to_json_safe(df)
        
        return JsonResponse({
            'success': True,
            'data': data,
            'count': len(data),
            'days': days,
            'date': date
        })
    
    except Exception as e:
        return JsonResponse({
            'success': False,
            'error': str(e)
        }, status=500)


def get_latest_available_date(folder_path):
    """Get the latest available date folder."""
    if not os.path.exists(folder_path):
        return None
    date_folders = [d for d in os.listdir(folder_path) 
                   if os.path.isdir(os.path.join(folder_path, d)) and 
                   (d.startswith('2025-') or d.startswith('2026-'))]
    if date_folders:
        return max(date_folders)
    return None


@csrf_exempt
@require_http_methods(["GET"])
def get_combined_dashboard(request):
    """Get combined dashboard with all symbols."""
    try:
        processor = DataProcessor()
        
        # Get requested date or fall back to latest available
        requested_date = request.GET.get('date')
        if requested_date:
            date = requested_date
        else:
            # Use latest available date from dashboard_data/
            date = get_latest_available_date(processor.dashboard_folder)
            if not date:
                return JsonResponse({
                    'success': False,
                    'error': 'No combined dashboard data available'
                }, status=404)
        
        # All dashboards now in dashboard_data/{date}/
        date_folder = os.path.join(processor.dashboard_folder, date)
        
        # Try different file naming conventions
        dashboard_file = os.path.join(date_folder, 'combined_dashboard.csv')
        if not os.path.exists(dashboard_file):
            dashboard_file = os.path.join(date_folder, 'no_trigger_combined_dashboard.csv')
        if not os.path.exists(dashboard_file):
            dashboard_file = os.path.join(date_folder, 'trigger_combined_dashboard.csv')
        
        if not os.path.exists(dashboard_file):
            # Find available dates
            available_dates = []
            if os.path.exists(processor.dashboard_folder):
                for d in os.listdir(processor.dashboard_folder):
                    if os.path.isdir(os.path.join(processor.dashboard_folder, d)):
                        available_dates.append(d)
            
            return JsonResponse({
                'success': False,
                'error': f'No combined dashboard found for {date}',
                'available_dates': sorted(available_dates, reverse=True)
            }, status=404)
        
        df = pd.read_csv(dashboard_file)

        # Ensure no duplicate symbols; keep the last occurrence
        if 'SYMBOL' in df.columns:
            df = df.drop_duplicates(subset=['SYMBOL'], keep='last')

        # Normalize column names to avoid accidental trailing spaces
        df.columns = df.columns.str.strip()

        data = df_to_json_safe(df)
        
        # Build available dates list
        available_dates = []
        if os.path.exists(processor.dashboard_folder):
            for d in os.listdir(processor.dashboard_folder):
                if os.path.isdir(os.path.join(processor.dashboard_folder, d)):
                    available_dates.append(d)
        
        return JsonResponse({
            'success': True,
            'data': data,
            'count': len(data),
            'date': date,
            'available_dates': sorted(available_dates, reverse=True)
        })
    
    except Exception as e:
        return JsonResponse({
            'success': False,
            'error': str(e)
        }, status=500)


@csrf_exempt
@require_http_methods(["GET"])
def get_etf_dashboard(request):
    """Get ETF-specific dashboard."""
    try:
        processor = DataProcessor()
        
        # Get requested date or fall back to latest available
        requested_date = request.GET.get('date')
        if requested_date:
            date = requested_date
        else:
            date = get_latest_available_date(processor.dashboard_folder)
            if not date:
                return JsonResponse({
                    'success': False,
                    'error': 'No ETF dashboard data available'
                }, status=404)
        
        # All dashboards now in dashboard_data/{date}/
        dashboard_file = os.path.join(processor.dashboard_folder, date, 'etf_dashboard.csv')
        
        if not os.path.exists(dashboard_file):
            # Find available dates that have ETF data
            available_dates = []
            if os.path.exists(processor.dashboard_folder):
                for d in os.listdir(processor.dashboard_folder):
                    etf_path = os.path.join(processor.dashboard_folder, d, 'etf_dashboard.csv')
                    if os.path.isdir(os.path.join(processor.dashboard_folder, d)) and os.path.exists(etf_path):
                        available_dates.append(d)
            
            return JsonResponse({
                'success': False,
                'error': f'No ETF dashboard found for {date}',
                'available_dates': sorted(available_dates, reverse=True)
            }, status=404)
        
        df = pd.read_csv(dashboard_file)
        data = df_to_json_safe(df)
        
        # Build available dates
        available_dates = []
        if os.path.exists(processor.dashboard_folder):
            for d in os.listdir(processor.dashboard_folder):
                etf_path = os.path.join(processor.dashboard_folder, d, 'etf_dashboard.csv')
                if os.path.isdir(os.path.join(processor.dashboard_folder, d)) and os.path.exists(etf_path):
                    available_dates.append(d)
        
        return JsonResponse({
            'success': True,
            'data': data,
            'count': len(data),
            'date': date,
            'available_dates': sorted(available_dates, reverse=True)
        })
    
    except Exception as e:
        return JsonResponse({
            'success': False,
            'error': str(e)
        }, status=500)


@csrf_exempt
@require_http_methods(["GET"])
def get_delivery_volume_dashboard(request):
    """Get stocks where a given date's delivery quantity is in top 5 of past 100 days."""
    try:
        processor = DataProcessor()
        
        # Get requested date or default to latest available
        requested_date = request.GET.get('date')
        
        # Build list of available dates that have delivery quantity data
        available_dates = []
        if os.path.exists(processor.dashboard_folder):
            for d in sorted(os.listdir(processor.dashboard_folder)):
                dq_file = os.path.join(processor.dashboard_folder, d, 'delivery_quantity_top5.csv')
                if os.path.isdir(os.path.join(processor.dashboard_folder, d)) and os.path.exists(dq_file):
                    available_dates.append(d)
        
        dashboard_file = None
        date = None
        
        if requested_date:
            # Try exact match for requested date
            candidate = os.path.join(processor.dashboard_folder, requested_date, 'delivery_quantity_top5.csv')
            if os.path.exists(candidate):
                dashboard_file = candidate
                date = requested_date
        else:
            # Use latest available
            if available_dates:
                date = available_dates[-1]
                dashboard_file = os.path.join(processor.dashboard_folder, date, 'delivery_quantity_top5.csv')
        
        if dashboard_file and os.path.exists(dashboard_file):
            df = pd.read_csv(dashboard_file)
            data = df_to_json_safe(df)
            
            return JsonResponse({
                'success': True,
                'data': data,
                'count': len(data),
                'date': date,
                'available_dates': available_dates,
                'description': f'Stocks with delivery quantity in top 5 of past 100 days on {date}'
            })
        
        return JsonResponse({
            'success': False,
            'error': f'No delivery quantity data found{" for " + requested_date if requested_date else ""}. Please run data processing first.',
            'available_dates': available_dates
        }, status=404)
    
    except Exception as e:
        import traceback
        traceback.print_exc()
        return JsonResponse({
            'success': False,
            'error': str(e)
        }, status=500)


@csrf_exempt
@require_http_methods(["GET"])
def get_all_market_dashboard(request):
    """Get all market summary dashboard."""
    try:
        processor = DataProcessor()
        
        # Get requested date or find latest file
        requested_date = request.GET.get('date')
        if requested_date:
            date = requested_date
            dashboard_file = os.path.join(processor.all_market_folder, f'All_Market_Summary_{date}.csv')
        else:
            # Find the latest file
            import glob
            pattern = os.path.join(processor.all_market_folder, 'All_Market_Summary_*.csv')
            files = glob.glob(pattern)
            if files:
                dashboard_file = max(files)
                date = os.path.basename(dashboard_file).replace('All_Market_Summary_', '').replace('.csv', '')
            else:
                return JsonResponse({
                    'success': False,
                    'error': 'No all market data available'
                }, status=404)
        
        if not os.path.exists(dashboard_file):
            return JsonResponse({
                'success': False,
                'error': f'No all market data found for {date}'
            }, status=404)
        
        df = pd.read_csv(dashboard_file)
        data = df_to_json_safe(df)
        
        return JsonResponse({
            'success': True,
            'data': data,
            'count': len(data),
            'date': date
        })
    
    except Exception as e:
        return JsonResponse({
            'success': False,
            'error': str(e)
        }, status=500)


@csrf_exempt
@require_http_methods(["GET"])
def get_symbol_detail(request, symbol):
    """Get detailed data for a specific symbol."""
    try:
        processor = DataProcessor()
        
        symbol_file = os.path.join(processor.processed_data_folder, f'{symbol}.csv')
        
        if not os.path.exists(symbol_file):
            return JsonResponse({
                'success': False,
                'error': f'No data found for symbol {symbol}'
            }, status=404)
        
        df = pd.read_csv(symbol_file)
        df = df.fillna('N/A')
        
        # Get latest and previous data
        latest = df.iloc[-1].to_dict() if len(df) > 0 else {}
        previous = df.iloc[-2].to_dict() if len(df) > 1 else {}
        
        return JsonResponse({
            'success': True,
            'symbol': symbol,
            'total_records': len(df),
            'latest': latest,
            'previous': previous,
            'all_data': df.to_dict('records')
        })
    
    except Exception as e:
        return JsonResponse({
            'success': False,
            'error': str(e)
        }, status=500)


@csrf_exempt
@require_http_methods(["GET"])
def get_available_dates(request):
    """Get list of available dashboard dates."""
    try:
        processor = DataProcessor()
        
        if not os.path.exists(processor.dashboard_folder):
            return JsonResponse({
                'success': True,
                'dates': []
            })
        
        dates = [d for d in os.listdir(processor.dashboard_folder)
                if os.path.isdir(os.path.join(processor.dashboard_folder, d))]
        dates.sort(reverse=True)
        
        return JsonResponse({
            'success': True,
            'dates': dates
        })
    
    except Exception as e:
        return JsonResponse({
            'success': False,
            'error': str(e)
        }, status=500)


@csrf_exempt
@require_http_methods(["GET"])
def get_available_symbols(request):
    """Get list of all available symbols."""
    try:
        processor = DataProcessor()
        
        if not os.path.exists(processor.processed_data_folder):
            return JsonResponse({
                'success': True,
                'symbols': []
            })
        
        symbols = [f.replace('.csv', '') for f in os.listdir(processor.processed_data_folder)
                  if f.endswith('.csv')]
        symbols.sort()
        
        return JsonResponse({
            'success': True,
            'symbols': symbols,
            'count': len(symbols)
        })
    
    except Exception as e:
        return JsonResponse({
            'success': False,
            'error': str(e)
        }, status=500)


@csrf_exempt
@require_http_methods(["GET"])
def export_dashboard_csv(request, dashboard_type):
    """Export dashboard as CSV file download."""
    try:
        processor = DataProcessor()
        import io
        
        # Get latest date from dashboard_data/
        latest_date = get_latest_available_date(processor.dashboard_folder)
        if not latest_date:
            return JsonResponse({'success': False, 'error': 'No dashboard data available'}, status=404)
        
        date_folder = os.path.join(processor.dashboard_folder, latest_date)
        
        # Map dashboard types to their files in dashboard_data/{date}/
        if dashboard_type == 'all-data' or dashboard_type == 'all_data':
            file_path = os.path.join(date_folder, 'combined_dashboard.csv')
            filename = f'all_data_{latest_date}.csv'
            
        elif dashboard_type == 'delivery-volume' or dashboard_type == 'delivery_volume':
            file_path = os.path.join(date_folder, 'delivery_quantity_top5.csv')
            filename = f'delivery_quantity_{latest_date}.csv'
            
        elif dashboard_type == 'etf':
            file_path = os.path.join(date_folder, 'etf_dashboard.csv')
            filename = f'etf_dashboard_{latest_date}.csv'
            
        elif dashboard_type == 'triggered':
            file_path = os.path.join(date_folder, 'trigger_combined_dashboard.csv')
            filename = f'triggered_data_{latest_date}.csv'
            
        elif dashboard_type == 'wishlist':
            file_path = os.path.join(date_folder, 'wishlist_dashboard.csv')
            filename = f'wishlist_dashboard_{latest_date}.csv'
            
        else:
            return JsonResponse({'success': False, 'error': f'Unknown dashboard type: {dashboard_type}'}, status=400)
        
        if not os.path.exists(file_path):
            return JsonResponse({'success': False, 'error': f'No {dashboard_type} data found for {latest_date}'}, status=404)
        
        # Read and send the CSV file
        df = pd.read_csv(file_path)
        
        csv_buffer = io.StringIO()
        df.to_csv(csv_buffer, index=False)
        
        response = HttpResponse(csv_buffer.getvalue(), content_type='text/csv')
        response['Content-Disposition'] = f'attachment; filename="{filename}"'
        response['Access-Control-Allow-Origin'] = '*'
        
        return response
    
    except Exception as e:
        import traceback
        traceback.print_exc()
        return JsonResponse({
            'success': False,
            'error': str(e)
        }, status=500)


@csrf_exempt
@require_http_methods(["GET"])
def export_all_dashboards(request):
    """Export all dashboards as a zip file."""
    try:
        processor = DataProcessor()
        
        # Get latest date from dashboard_data/
        date = get_latest_available_date(processor.dashboard_folder)
        if not date:
            date = datetime.now().strftime('%Y-%m-%d')
        
        date_folder = os.path.join(processor.dashboard_folder, date)
        
        # Create a temporary zip file
        temp_zip = tempfile.NamedTemporaryFile(delete=False, suffix='.zip')
        
        with zipfile.ZipFile(temp_zip.name, 'w') as zipf:
            # Add all dashboard files from the date folder
            if os.path.exists(date_folder):
                for file in os.listdir(date_folder):
                    if file.endswith('.csv'):
                        file_path = os.path.join(date_folder, file)
                        zipf.write(file_path, arcname=file)
            
            # Add all market dashboard
            all_market_file = os.path.join(processor.all_market_folder, f'All_Market_Summary_{date}.csv')
            if os.path.exists(all_market_file):
                zipf.write(all_market_file, arcname=f'all_market_dashboard.csv')
        
        with open(temp_zip.name, 'rb') as f:
            zip_data = f.read()
        
        response = HttpResponse(zip_data, content_type='application/zip')
        response['Content-Disposition'] = f'attachment; filename="all_dashboards_{date}.zip"'
        
        os.unlink(temp_zip.name)  # Clean up temp file
        
        return response
    
    except Exception as e:
        return JsonResponse({
            'success': False,
            'error': str(e)
        }, status=500)


# ============== WISHLIST MANAGEMENT ENDPOINTS ==============

@csrf_exempt
@require_http_methods(["GET"])
def get_wishlist(request):
    """Get current wishlist symbols."""
    try:
        processor = DataProcessor()
        wishlist_file = os.path.join(processor.BASE_DIR, 'wishlist_symbols.txt')
        
        symbols = []
        if os.path.exists(wishlist_file):
            with open(wishlist_file, 'r') as f:
                symbols = [line.strip().upper() for line in f.readlines() if line.strip()]
        
        return JsonResponse({
            'success': True,
            'symbols': symbols,
            'count': len(symbols)
        })
    
    except Exception as e:
        return JsonResponse({
            'success': False,
            'error': str(e)
        }, status=500)


@csrf_exempt
@require_http_methods(["POST"])
def update_wishlist(request):
    """Update wishlist symbols (add, remove, replace)."""
    try:
        data = json.loads(request.body)
        action = data.get('action', 'replace')  # 'add', 'remove', 'replace', 'clear'
        symbols = data.get('symbols', [])
        
        processor = DataProcessor()
        wishlist_file = os.path.join(processor.BASE_DIR, 'wishlist_symbols.txt')
        
        # Load current wishlist
        current_symbols = []
        if os.path.exists(wishlist_file):
            with open(wishlist_file, 'r') as f:
                current_symbols = [line.strip().upper() for line in f.readlines() if line.strip()]
        
        # Process action
        if action == 'add':
            current_symbols = list(set(current_symbols + [s.upper() for s in symbols]))
        elif action == 'remove':
            remove_set = set(s.upper() for s in symbols)
            current_symbols = [s for s in current_symbols if s not in remove_set]
        elif action == 'replace':
            current_symbols = [s.upper() for s in symbols]
        elif action == 'clear':
            current_symbols = []
        
        # Save updated wishlist
        with open(wishlist_file, 'w') as f:
            for symbol in current_symbols:
                f.write(f"{symbol}\n")
        
        return JsonResponse({
            'success': True,
            'message': f'Wishlist updated successfully',
            'action': action,
            'symbols': current_symbols,
            'count': len(current_symbols)
        })
    
    except Exception as e:
        return JsonResponse({
            'success': False,
            'error': str(e)
        }, status=500)


@csrf_exempt
@require_http_methods(["GET"])
def get_wishlist_dashboard(request):
    """Get wishlist dashboard data."""
    try:
        processor = DataProcessor()
        date = request.GET.get('date')
        
        # Use latest available date if not specified
        if not date:
            date = get_latest_available_date(processor.dashboard_folder)
        if not date:
            date = datetime.now().strftime('%Y-%m-%d')
        
        # All dashboards now in dashboard_data/{date}/
        dashboard_file = os.path.join(processor.dashboard_folder, date, 'wishlist_dashboard.csv')
        
        if not os.path.exists(dashboard_file):
            return JsonResponse({
                'success': False,
                'error': 'No wishlist dashboard found. Add symbols to your wishlist first.'
            }, status=404)
        
        df = pd.read_csv(dashboard_file)
        data = df_to_json_safe(df)
        
        # Build available dates
        available_dates = []
        if os.path.exists(processor.dashboard_folder):
            for d in os.listdir(processor.dashboard_folder):
                wl_path = os.path.join(processor.dashboard_folder, d, 'wishlist_dashboard.csv')
                if os.path.isdir(os.path.join(processor.dashboard_folder, d)) and os.path.exists(wl_path):
                    available_dates.append(d)
        
        return JsonResponse({
            'success': True,
            'data': data,
            'count': len(data),
            'date': date,
            'available_dates': sorted(available_dates, reverse=True)
        })
    
    except Exception as e:
        return JsonResponse({
            'success': False,
            'error': str(e)
        }, status=500)


@csrf_exempt
@require_http_methods(["GET"])
def get_wishlist_trigger_changes(request):
    """Get wishlist symbols with trigger changes only."""
    try:
        processor = DataProcessor()
        date = request.GET.get('date')
        
        # Use latest available date if not specified
        if not date:
            date = get_latest_available_date(processor.dashboard_folder)
        if not date:
            date = datetime.now().strftime('%Y-%m-%d')
        
        # All dashboards now in dashboard_data/{date}/
        trigger_file = os.path.join(processor.dashboard_folder, date, 'wishlist_trigger_changes.csv')
        
        if not os.path.exists(trigger_file):
            return JsonResponse({
                'success': False,
                'error': 'No wishlist trigger changes found'
            }, status=404)
        
        df = pd.read_csv(trigger_file)
        data = df_to_json_safe(df)
        
        return JsonResponse({
            'success': True,
            'data': data,
            'count': len(data),
            'date': date
        })
    
    except Exception as e:
        return JsonResponse({
            'success': False,
            'error': str(e)
        }, status=500)


# ============== ETF TRIGGER CHANGES ==============

@csrf_exempt
@require_http_methods(["GET"])
def get_etf_trigger_changes(request):
    """Get ETF symbols with trigger changes only."""
    try:
        processor = DataProcessor()
        date = request.GET.get('date', datetime.now().strftime('%Y-%m-%d'))
        
        trigger_folder = os.path.join(processor.etf_dashboard_folder, 'Trigger_Changes_Only')
        
        if not os.path.exists(trigger_folder):
            return JsonResponse({
                'success': False,
                'error': 'No ETF trigger changes found'
            }, status=404)
        
        # Find the latest trigger changes file
        trigger_file = None
        for f in sorted(os.listdir(trigger_folder), reverse=True):
            if f.startswith('ETF_Trigger_Changes_') and f.endswith('.csv'):
                trigger_file = os.path.join(trigger_folder, f)
                break
        
        if not trigger_file:
            return JsonResponse({
                'success': False,
                'error': 'No ETF trigger changes file found'
            }, status=404)
        
        df = pd.read_csv(trigger_file)
        data = df_to_json_safe(df)
        
        return JsonResponse({
            'success': True,
            'data': data,
            'count': len(data),
            'date': date
        })
    
    except Exception as e:
        return JsonResponse({
            'success': False,
            'error': str(e)
        }, status=500)


# ============== COMBINED DASHBOARD TRIGGER CHANGES ==============

@csrf_exempt
@require_http_methods(["GET"])
def get_combined_trigger_changes(request):
    """Get combined dashboard with trigger changes only."""
    try:
        processor = DataProcessor()
        date = request.GET.get('date', datetime.now().strftime('%Y-%m-%d'))
        
        # Look for trigger_combined_dashboard.csv
        dashboard_file = os.path.join(processor.BASE_DIR, 'Combined_Dashboard', date, 'trigger_combined_dashboard.csv')
        
        if not os.path.exists(dashboard_file):
            return JsonResponse({
                'success': False,
                'error': f'No trigger changes dashboard found for {date}'
            }, status=404)
        
        df = pd.read_csv(dashboard_file)
        data = df_to_json_safe(df)
        
        return JsonResponse({
            'success': True,
            'data': data,
            'count': len(data),
            'date': date
        })
    
    except Exception as e:
        return JsonResponse({
            'success': False,
            'error': str(e)
        }, status=500)


# ============== NIFTY INDICES ENDPOINTS ==============

@csrf_exempt
@require_http_methods(["GET"])
def get_nifty_indices(request):
    """Get list of available NIFTY indices."""
    try:
        processor = DataProcessor()
        nifty_folder = processor.nifty_folder
        
        if not os.path.exists(nifty_folder):
            return JsonResponse({
                'success': True,
                'indices': [],
                'message': 'No NIFTY indices configured yet'
            })
        
        indices = []
        for item in os.listdir(nifty_folder):
            item_path = os.path.join(nifty_folder, item)
            if os.path.isdir(item_path):
                indices.append(item)
        
        return JsonResponse({
            'success': True,
            'indices': sorted(indices),
            'count': len(indices)
        })
    
    except Exception as e:
        return JsonResponse({
            'success': False,
            'error': str(e)
        }, status=500)


@csrf_exempt
@require_http_methods(["GET"])
def get_nifty_index_data(request, index_name):
    """Get data for a specific NIFTY index."""
    try:
        processor = DataProcessor()
        index_folder = os.path.join(processor.nifty_folder, index_name)
        
        if not os.path.exists(index_folder):
            return JsonResponse({
                'success': False,
                'error': f'NIFTY index "{index_name}" not found'
            }, status=404)
        
        # Find the processed summary file
        processed_file = None
        combined_file = None
        
        for f in os.listdir(index_folder):
            if 'Processed_Summary' in f and f.endswith('.csv'):
                processed_file = os.path.join(index_folder, f)
            elif 'Combined_Summary' in f and f.endswith('.csv'):
                combined_file = os.path.join(index_folder, f)
        
        # Use processed file if available, otherwise combined
        dashboard_file = processed_file or combined_file
        
        if not dashboard_file:
            return JsonResponse({
                'success': False,
                'error': f'No data found for NIFTY index "{index_name}"'
            }, status=404)
        
        df = pd.read_csv(dashboard_file)
        data = df_to_json_safe(df)
        
        # Get individual symbols if available
        symbols_folder = os.path.join(index_folder, 'Individual_Symbols')
        individual_symbols = []
        if os.path.exists(symbols_folder):
            individual_symbols = [f.replace('.csv', '') for f in os.listdir(symbols_folder) if f.endswith('.csv')]
        
        return JsonResponse({
            'success': True,
            'index_name': index_name,
            'data': data,
            'individual_symbols': sorted(individual_symbols),
            'symbol_count': len(individual_symbols)
        })
    
    except Exception as e:
        return JsonResponse({
            'success': False,
            'error': str(e)
        }, status=500)


# ============== SEARCH AND FILTER ENDPOINTS ==============

@csrf_exempt
@require_http_methods(["GET"])
def search_symbols(request):
    """Search for symbols by name pattern."""
    try:
        query = request.GET.get('q', '').upper()
        if len(query) < 2:
            return JsonResponse({
                'success': False,
                'error': 'Search query must be at least 2 characters'
            }, status=400)
        
        processor = DataProcessor()
        
        if not os.path.exists(processor.processed_data_folder):
            return JsonResponse({
                'success': True,
                'symbols': [],
                'count': 0
            })
        
        all_symbols = [f.replace('.csv', '') for f in os.listdir(processor.processed_data_folder)
                       if f.endswith('.csv')]
        
        # Filter symbols matching query
        matching_symbols = [s for s in all_symbols if query in s]
        matching_symbols.sort()
        
        return JsonResponse({
            'success': True,
            'query': query,
            'symbols': matching_symbols[:50],  # Limit to 50 results
            'count': len(matching_symbols),
            'total_available': len(all_symbols)
        })
    
    except Exception as e:
        return JsonResponse({
            'success': False,
            'error': str(e)
        }, status=500)


@csrf_exempt
@require_http_methods(["GET"])
def get_dashboard_summary(request):
    """Get summary of all available dashboards and their data counts."""
    try:
        processor = DataProcessor()
        
        # Get requested date or fall back to latest available
        requested_date = request.GET.get('date')
        if requested_date:
            date = requested_date
        else:
            # Try to find latest date from Combined_Dashboard
            combined_folder = os.path.join(processor.BASE_DIR, 'Combined_Dashboard')
            date = get_latest_available_date(combined_folder)
            if not date:
                # Fallback to dashboard_data folder
                date = get_latest_available_date(processor.dashboard_folder)
            if not date:
                date = datetime.now().strftime('%Y-%m-%d')
        
        summary = {
            'date': date,
            'dashboards': {}
        }
        
        # Combined Dashboard
        combined_file = os.path.join(processor.BASE_DIR, 'Combined_Dashboard', date, 'combined_dashboard.csv')
        if not os.path.exists(combined_file):
            combined_file = os.path.join(processor.BASE_DIR, 'Combined_Dashboard', date, 'no_trigger_combined_dashboard.csv')
        if os.path.exists(combined_file):
            df = pd.read_csv(combined_file)
            summary['dashboards']['combined'] = {'count': len(df), 'available': True}
        else:
            summary['dashboards']['combined'] = {'count': 0, 'available': False}
        
        # ETF Dashboard
        etf_file = os.path.join(processor.etf_dashboard_folder, date, 'etf_dashboard.csv')
        if os.path.exists(etf_file):
            df = pd.read_csv(etf_file)
            summary['dashboards']['etf'] = {'count': len(df), 'available': True}
        else:
            summary['dashboards']['etf'] = {'count': 0, 'available': False}
        
        # Delivery Volume Dashboard
        delivery_file = os.path.join(processor.delivery_volume_folder, f'Delivery_Volume_Dashboard_{date}.csv')
        if os.path.exists(delivery_file):
            df = pd.read_csv(delivery_file)
            summary['dashboards']['delivery_volume'] = {'count': len(df), 'available': True}
        else:
            summary['dashboards']['delivery_volume'] = {'count': 0, 'available': False}
        
        # All Market Dashboard
        all_market_file = os.path.join(processor.all_market_folder, f'All_Market_Summary_{date}.csv')
        if os.path.exists(all_market_file):
            df = pd.read_csv(all_market_file)
            summary['dashboards']['all_market'] = {'count': len(df), 'available': True}
        else:
            summary['dashboards']['all_market'] = {'count': 0, 'available': False}
        
        # Trigger Changes (for each day type)
        summary['dashboards']['trigger_changes'] = {}
        for days in ['10', '25', '50', '100']:
            trigger_file = os.path.join(processor.dashboard_folder, date, f'Trigger_{days}Days.csv')
            if os.path.exists(trigger_file):
                df = pd.read_csv(trigger_file)
                summary['dashboards']['trigger_changes'][f'{days}_days'] = {'count': len(df), 'available': True}
            else:
                summary['dashboards']['trigger_changes'][f'{days}_days'] = {'count': 0, 'available': False}
        
        # Total symbols
        if os.path.exists(processor.processed_data_folder):
            total_symbols = len([f for f in os.listdir(processor.processed_data_folder) if f.endswith('.csv')])
            summary['total_symbols'] = total_symbols
        else:
            summary['total_symbols'] = 0
        
        return JsonResponse({
            'success': True,
            **summary
        })
    
    except Exception as e:
        return JsonResponse({
            'success': False,
            'error': str(e)
        }, status=500)


# ============== CUSTOM LISTS MANAGEMENT ==============

def get_custom_lists_folder():
    """Get the path to custom lists folder."""
    processor = DataProcessor()
    custom_lists_folder = os.path.join(processor.BASE_DIR, 'Custom_Lists')
    os.makedirs(custom_lists_folder, exist_ok=True)
    return custom_lists_folder


@csrf_exempt
@require_http_methods(["GET"])
def get_all_custom_lists(request):
    """Get all custom lists with their symbols."""
    try:
        custom_lists_folder = get_custom_lists_folder()
        
        lists = []
        for filename in os.listdir(custom_lists_folder):
            if filename.endswith('.txt'):
                list_name = filename.replace('.txt', '')
                list_path = os.path.join(custom_lists_folder, filename)
                
                with open(list_path, 'r') as f:
                    symbols = [line.strip().upper() for line in f.readlines() if line.strip()]
                
                lists.append({
                    'name': list_name,
                    'symbols': symbols,
                    'count': len(symbols)
                })
        
        return JsonResponse({
            'success': True,
            'lists': lists,
            'count': len(lists)
        })
    
    except Exception as e:
        return JsonResponse({
            'success': False,
            'error': str(e)
        }, status=500)


@csrf_exempt
@require_http_methods(["GET"])
def get_custom_list(request, list_name):
    """Get a specific custom list."""
    try:
        custom_lists_folder = get_custom_lists_folder()
        list_path = os.path.join(custom_lists_folder, f'{list_name}.txt')
        
        if not os.path.exists(list_path):
            return JsonResponse({
                'success': False,
                'error': f'Custom list "{list_name}" not found'
            }, status=404)
        
        with open(list_path, 'r') as f:
            symbols = [line.strip().upper() for line in f.readlines() if line.strip()]
        
        return JsonResponse({
            'success': True,
            'name': list_name,
            'symbols': symbols,
            'count': len(symbols)
        })
    
    except Exception as e:
        return JsonResponse({
            'success': False,
            'error': str(e)
        }, status=500)


@csrf_exempt
@require_http_methods(["POST"])
def create_custom_list(request):
    """Create a new custom list."""
    try:
        data = json.loads(request.body)
        list_name = data.get('name', '').strip()
        symbols = data.get('symbols', [])
        
        if not list_name:
            return JsonResponse({
                'success': False,
                'error': 'List name is required'
            }, status=400)
        
        # Sanitize list name (remove special characters)
        safe_name = ''.join(c for c in list_name if c.isalnum() or c in ' _-').strip()
        if not safe_name:
            return JsonResponse({
                'success': False,
                'error': 'Invalid list name'
            }, status=400)
        
        custom_lists_folder = get_custom_lists_folder()
        list_path = os.path.join(custom_lists_folder, f'{safe_name}.txt')
        
        # Check if list already exists
        if os.path.exists(list_path):
            return JsonResponse({
                'success': False,
                'error': f'List "{safe_name}" already exists. Use update to modify.'
            }, status=400)
        
        # Save the list
        with open(list_path, 'w') as f:
            for symbol in symbols:
                f.write(f"{symbol.upper().strip()}\n")
        
        return JsonResponse({
            'success': True,
            'message': f'Custom list "{safe_name}" created successfully',
            'name': safe_name,
            'symbols': [s.upper().strip() for s in symbols],
            'count': len(symbols)
        })
    
    except Exception as e:
        return JsonResponse({
            'success': False,
            'error': str(e)
        }, status=500)


@csrf_exempt
@require_http_methods(["PUT", "POST"])
def update_custom_list(request, list_name):
    """Update an existing custom list (add/remove symbols or replace)."""
    try:
        data = json.loads(request.body)
        action = data.get('action', 'replace')  # 'add', 'remove', 'replace'
        symbols = data.get('symbols', [])
        new_name = data.get('new_name', '').strip()
        
        custom_lists_folder = get_custom_lists_folder()
        list_path = os.path.join(custom_lists_folder, f'{list_name}.txt')
        
        if not os.path.exists(list_path):
            return JsonResponse({
                'success': False,
                'error': f'Custom list "{list_name}" not found'
            }, status=404)
        
        # Load current symbols
        with open(list_path, 'r') as f:
            current_symbols = [line.strip().upper() for line in f.readlines() if line.strip()]
        
        # Process action
        if action == 'add':
            current_symbols = list(set(current_symbols + [s.upper().strip() for s in symbols]))
        elif action == 'remove':
            remove_set = set(s.upper().strip() for s in symbols)
            current_symbols = [s for s in current_symbols if s not in remove_set]
        elif action == 'replace':
            current_symbols = [s.upper().strip() for s in symbols]
        
        # Handle rename
        if new_name and new_name != list_name:
            safe_new_name = ''.join(c for c in new_name if c.isalnum() or c in ' _-').strip()
            new_list_path = os.path.join(custom_lists_folder, f'{safe_new_name}.txt')
            
            if os.path.exists(new_list_path):
                return JsonResponse({
                    'success': False,
                    'error': f'A list with name "{safe_new_name}" already exists'
                }, status=400)
            
            # Delete old file
            os.remove(list_path)
            list_path = new_list_path
            list_name = safe_new_name
        
        # Save updated list
        with open(list_path, 'w') as f:
            for symbol in current_symbols:
                f.write(f"{symbol}\n")
        
        return JsonResponse({
            'success': True,
            'message': f'Custom list "{list_name}" updated successfully',
            'name': list_name,
            'symbols': current_symbols,
            'count': len(current_symbols)
        })
    
    except Exception as e:
        return JsonResponse({
            'success': False,
            'error': str(e)
        }, status=500)


@csrf_exempt
@require_http_methods(["DELETE"])
def delete_custom_list(request, list_name):
    """Delete a custom list."""
    try:
        custom_lists_folder = get_custom_lists_folder()
        list_path = os.path.join(custom_lists_folder, f'{list_name}.txt')
        
        if not os.path.exists(list_path):
            return JsonResponse({
                'success': False,
                'error': f'Custom list "{list_name}" not found'
            }, status=404)
        
        os.remove(list_path)
        
        # Also remove processed data if exists
        processor = DataProcessor()
        processed_folder = os.path.join(processor.nifty_folder, list_name)
        if os.path.exists(processed_folder):
            import shutil
            shutil.rmtree(processed_folder)
        
        return JsonResponse({
            'success': True,
            'message': f'Custom list "{list_name}" deleted successfully'
        })
    
    except Exception as e:
        return JsonResponse({
            'success': False,
            'error': str(e)
        }, status=500)


@csrf_exempt
@require_http_methods(["GET"])
def get_custom_list_dashboard(request, list_name):
    """Get dashboard data for a custom list (aggregated view like NIFTY indices)."""
    try:
        custom_lists_folder = get_custom_lists_folder()
        list_path = os.path.join(custom_lists_folder, f'{list_name}.txt')
        
        if not os.path.exists(list_path):
            return JsonResponse({
                'success': False,
                'error': f'Custom list "{list_name}" not found'
            }, status=404)
        
        # Load symbols from list
        with open(list_path, 'r') as f:
            symbols = [line.strip().upper() for line in f.readlines() if line.strip()]
        
        if not symbols:
            return JsonResponse({
                'success': True,
                'name': list_name,
                'data': [],
                'symbols_found': [],
                'symbols_not_found': [],
                'message': 'List is empty'
            })
        
        processor = DataProcessor()
        
        # Collect data for each symbol
        dashboard_data = []
        symbols_found = []
        symbols_not_found = []
        
        for symbol in symbols:
            processed_file = os.path.join(processor.processed_data_folder, f'{symbol}.csv')
            
            if os.path.exists(processed_file):
                df = pd.read_csv(processed_file)
                
                if len(df) >= 2:
                    prev_row = df.iloc[-2]
                    curr_row = df.iloc[-1]
                    
                    avg_price_col = 'AVG_PRICE' if 'AVG_PRICE' in df.columns else ' AVG_PRICE'
                    
                    row = {
                        'SYMBOL': symbol,
                        'DATE1_prev': str(prev_row['DATE1']),
                        'DATE1_today': str(curr_row['DATE1']),
                        'AVG_PRICE_prev': prev_row[avg_price_col] if avg_price_col in df.columns else None,
                        'AVG_PRICE_today': curr_row[avg_price_col] if avg_price_col in df.columns else None,
                    }
                    
                    for days in [10, 25, 50, 100]:
                        row[f'EMA_{days}Days_prev'] = prev_row.get(f'EMA_{days}Days', None)
                        row[f'EMA_{days}Days_today'] = curr_row.get(f'EMA_{days}Days', None)
                        row[f'Trigger_{days}Days_prev'] = prev_row.get(f'Trigger_{days}Days', None)
                        row[f'Trigger_{days}Days_today'] = curr_row.get(f'Trigger_{days}Days', None)
                    
                    dashboard_data.append(row)
                    symbols_found.append(symbol)
                elif len(df) == 1:
                    curr_row = df.iloc[-1]
                    avg_price_col = 'AVG_PRICE' if 'AVG_PRICE' in df.columns else ' AVG_PRICE'
                    
                    row = {
                        'SYMBOL': symbol,
                        'DATE1_prev': None,
                        'DATE1_today': str(curr_row['DATE1']),
                        'AVG_PRICE_prev': None,
                        'AVG_PRICE_today': curr_row[avg_price_col] if avg_price_col in df.columns else None,
                    }
                    
                    for days in [10, 25, 50, 100]:
                        row[f'EMA_{days}Days_prev'] = None
                        row[f'EMA_{days}Days_today'] = curr_row.get(f'EMA_{days}Days', None)
                        row[f'Trigger_{days}Days_prev'] = None
                        row[f'Trigger_{days}Days_today'] = curr_row.get(f'Trigger_{days}Days', None)
                    
                    dashboard_data.append(row)
                    symbols_found.append(symbol)
            else:
                symbols_not_found.append(symbol)
        
        # Convert to JSON-safe format
        result_data = df_to_json_safe(pd.DataFrame(dashboard_data)) if dashboard_data else []
        
        return JsonResponse({
            'success': True,
            'name': list_name,
            'data': result_data,
            'count': len(result_data),
            'symbols_found': symbols_found,
            'symbols_not_found': symbols_not_found
        })
    
    except Exception as e:
        return JsonResponse({
            'success': False,
            'error': str(e)
        }, status=500)


@csrf_exempt
@require_http_methods(["GET"])
def get_custom_list_trigger_changes(request, list_name):
    """Get trigger changes for symbols in a custom list."""
    try:
        custom_lists_folder = get_custom_lists_folder()
        list_path = os.path.join(custom_lists_folder, f'{list_name}.txt')
        
        if not os.path.exists(list_path):
            return JsonResponse({
                'success': False,
                'error': f'Custom list "{list_name}" not found'
            }, status=404)
        
        # Load symbols from list
        with open(list_path, 'r') as f:
            symbols = [line.strip().upper() for line in f.readlines() if line.strip()]
        
        processor = DataProcessor()
        trigger_changes = []
        
        for symbol in symbols:
            processed_file = os.path.join(processor.processed_data_folder, f'{symbol}.csv')
            
            if os.path.exists(processed_file):
                df = pd.read_csv(processed_file)
                
                if len(df) >= 2:
                    prev_row = df.iloc[-2]
                    curr_row = df.iloc[-1]
                    
                    # Check if any trigger changed
                    trigger_changed = False
                    for days in [10, 25, 50, 100]:
                        trig_prev = prev_row.get(f'Trigger_{days}Days', None)
                        trig_curr = curr_row.get(f'Trigger_{days}Days', None)
                        if trig_prev != trig_curr and pd.notna(trig_prev) and pd.notna(trig_curr):
                            trigger_changed = True
                            break
                    
                    if trigger_changed:
                        avg_price_col = 'AVG_PRICE' if 'AVG_PRICE' in df.columns else ' AVG_PRICE'
                        
                        row = {
                            'SYMBOL': symbol,
                            'DATE1_prev': str(prev_row['DATE1']),
                            'DATE1_today': str(curr_row['DATE1']),
                            'AVG_PRICE_prev': prev_row[avg_price_col] if avg_price_col in df.columns else None,
                            'AVG_PRICE_today': curr_row[avg_price_col] if avg_price_col in df.columns else None,
                        }
                        
                        for days in [10, 25, 50, 100]:
                            row[f'EMA_{days}Days_prev'] = prev_row.get(f'EMA_{days}Days', None)
                            row[f'EMA_{days}Days_today'] = curr_row.get(f'EMA_{days}Days', None)
                            row[f'Trigger_{days}Days_prev'] = prev_row.get(f'Trigger_{days}Days', None)
                            row[f'Trigger_{days}Days_today'] = curr_row.get(f'Trigger_{days}Days', None)
                        
                        trigger_changes.append(row)
        
        # Convert to JSON-safe format
        result_data = df_to_json_safe(pd.DataFrame(trigger_changes)) if trigger_changes else []
        
        return JsonResponse({
            'success': True,
            'name': list_name,
            'data': result_data,
            'count': len(result_data)
        })
    
    except Exception as e:
        return JsonResponse({
            'success': False,
            'error': str(e)
        }, status=500)