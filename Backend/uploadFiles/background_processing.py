import threading
import time
import uuid
from django.core.cache import cache
from django.http import JsonResponse
from django.views.decorators.csrf import csrf_exempt
from django.views.decorators.http import require_http_methods
import json
import os
import sys
import subprocess
import pandas as pd
from datetime import datetime
import glob
import numpy as np

# Import V2 base directory
try:
    sys.path.append(os.path.dirname(os.path.dirname(__file__)))
    from config_paths import V2_BASE_DIR
except ImportError:
    V2_BASE_DIR = os.path.join(os.path.dirname(os.path.dirname(os.path.dirname(__file__))), 'v2')

# Processing status tracker
PROCESSING_STATUS_KEY = "file_processing_status"

def get_processing_status():
    """Get current processing status"""
    return cache.get(PROCESSING_STATUS_KEY, {
        'status': 'idle',
        'progress': 0,
        'message': 'Ready',
        'files_processed': 0,
        'total_files': 0,
        'current_file': '',
        'task_id': None,
        'completed_at': None,
        'error': None
    })

def update_processing_status(status_data):
    """Update processing status"""
    cache.set(PROCESSING_STATUS_KEY, status_data, timeout=3600)  # 1 hour timeout

def background_process_files(uploaded_files, task_id):
    """Background processing function - runs the v2 pipeline"""
    try:
        total_files = len(uploaded_files)
        
        # Update status to processing
        update_processing_status({
            'status': 'processing',
            'progress': 10,
            'message': 'Starting v2 pipeline processing...',
            'files_processed': 0,
            'total_files': total_files,
            'current_file': 'Starting pipeline',
            'task_id': task_id,
            'completed_at': None,
            'error': None
        })
        
        # Path to v2/New v2.py script
        v2_script = os.path.join(V2_BASE_DIR, 'New v2.py')
        
        if os.path.exists(v2_script):
            # Update status
            update_processing_status({
                'status': 'processing',
                'progress': 20,
                'message': 'Running v2 data pipeline...',
                'files_processed': 0,
                'total_files': total_files,
                'current_file': 'New v2.py',
                'task_id': task_id,
                'completed_at': None,
                'error': None
            })
            
            # Run the v2 pipeline script
            result = subprocess.run(
                [sys.executable, v2_script],
                cwd=V2_BASE_DIR,
                capture_output=True,
                text=True,
                timeout=600  # 10 minute timeout
            )
            
            if result.returncode == 0:
                # Processing complete
                update_processing_status({
                    'status': 'completed',
                    'progress': 100,
                    'message': 'V2 Pipeline completed successfully! All dashboards generated.',
                    'files_processed': total_files,
                    'total_files': total_files,
                    'current_file': 'Complete',
                    'task_id': task_id,
                    'completed_at': datetime.now().isoformat(),
                    'error': None
                })
            else:
                # Processing failed
                update_processing_status({
                    'status': 'error',
                    'progress': 0,
                    'message': f'V2 Pipeline failed: {result.stderr[-200:] if result.stderr else "Unknown error"}',
                    'files_processed': 0,
                    'total_files': total_files,
                    'current_file': 'Error',
                    'task_id': task_id,
                    'completed_at': None,
                    'error': result.stderr
                })
        else:
            update_processing_status({
                'status': 'error',
                'progress': 0,
                'message': f'V2 script not found at {v2_script}',
                'files_processed': 0,
                'total_files': total_files,
                'current_file': 'Error',
                'task_id': task_id,
                'completed_at': None,
                'error': 'V2 script not found'
            })
        
    except subprocess.TimeoutExpired:
        update_processing_status({
            'status': 'error',
            'progress': 0,
            'message': 'Processing timeout - pipeline took too long (>10 minutes)',
            'files_processed': 0,
            'total_files': total_files,
            'current_file': 'Timeout',
            'task_id': task_id,
            'completed_at': None,
            'error': 'Timeout'
        })
    except Exception as e:
        # Processing failed
        update_processing_status({
            'status': 'error',
            'progress': 0,
            'message': f'Processing failed: {str(e)}',
            'files_processed': 0,
            'total_files': total_files,
            'current_file': 'Error',
            'task_id': task_id,
            'completed_at': None,
            'error': str(e)
        })

@csrf_exempt
@require_http_methods(["POST"])
def upload_and_process_background(request):
    """Upload files and start background processing"""
    try:
        if 'files' not in request.FILES:
            return JsonResponse({
                'error': 'No files provided',
                'success': False
            }, status=400)
        
        files = request.FILES.getlist('files')
        uploaded_files = []
        
        # Define the v2 File folder path (use V2_BASE_DIR)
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
        
        # Generate task ID
        task_id = str(uuid.uuid4())
        
        # Start background processing
        processing_thread = threading.Thread(
            target=background_process_files,
            args=(uploaded_files, task_id),
            daemon=True
        )
        processing_thread.start()
        
        return JsonResponse({
            'success': True,
            'message': f'Successfully uploaded {len(uploaded_files)} files. Processing started in background.',
            'files': uploaded_files,
            'task_id': task_id,
            'processing_started': True
        })
        
    except Exception as e:
        return JsonResponse({
            'error': str(e),
            'success': False
        }, status=500)

@csrf_exempt
@require_http_methods(["GET"])
def get_processing_status_api(request):
    """Get current processing status"""
    try:
        status = get_processing_status()
        return JsonResponse({
            'success': True,
            'data': status
        })
    except Exception as e:
        return JsonResponse({
            'error': str(e),
            'success': False
        }, status=500)

@csrf_exempt
@require_http_methods(["POST"])
def reset_processing_status(request):
    """Reset processing status"""
    try:
        update_processing_status({
            'status': 'idle',
            'progress': 0,
            'message': 'Ready',
            'files_processed': 0,
            'total_files': 0,
            'current_file': '',
            'task_id': None,
            'completed_at': None,
            'error': None
        })
        return JsonResponse({
            'success': True,
            'message': 'Processing status reset'
        })
    except Exception as e:
        return JsonResponse({
            'error': str(e),
            'success': False
        }, status=500)
