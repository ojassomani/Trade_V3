"""
Configuration file for different file paths based on operating system
This makes it easier to manage paths for different environments

Updated for v2 folder structure - data is now in Trade_V1 copy/v2/
Works on both macOS and Windows.

macOS path: /Users/ojassomani/Desktop/Stratergy/Trade_V1 copy/
Windows path: E:/Trade_V1 copy/
"""
import os
import platform
from pathlib import Path

# Get the base directory (relative to this config file)
CONFIG_DIR = Path(__file__).parent.resolve()
V2_DIR = CONFIG_DIR.parent / 'v2'

def get_environment_paths():
    """Get file paths based on the current environment"""
    system = platform.system().lower()
    
    # Use v2 folder as primary data source (relative path - works on any system)
    v2_path = str(V2_DIR)
    
    config = {
        'windows': {
            'data_file_paths': [
                os.path.join(v2_path, 'Combined_Dashboard'),
                r'E:\Trade_V1 copy\v2\Combined_Dashboard',
                r'E:\TradeV1\v2\Combined_Dashboard',
            ],
            'csv_folder_paths': [
                os.path.join(v2_path, 'File'),
                r'E:\Trade_V1 copy\v2\File',
                r'E:\TradeV1\v2\File',
            ],
            'processed_data_paths': [
                os.path.join(v2_path, 'ProcessedData'),
                r'E:\Trade_V1 copy\v2\ProcessedData',
                r'E:\TradeV1\v2\ProcessedData',
            ],
            'dashboard_data_paths': [
                os.path.join(v2_path, 'dashboard_data'),
                r'E:\Trade_V1 copy\v2\dashboard_data',
                r'E:\TradeV1\v2\dashboard_data',
            ],
        },
        'darwin': {  # macOS
            'data_file_paths': [
                os.path.join(v2_path, 'Combined_Dashboard'),
                os.path.expanduser('~/Desktop/Stratergy/Trade_V1 copy/v2/Combined_Dashboard'),
            ],
            'csv_folder_paths': [
                os.path.join(v2_path, 'File'),
                os.path.expanduser('~/Desktop/Stratergy/Trade_V1 copy/v2/File'),
            ],
            'processed_data_paths': [
                os.path.join(v2_path, 'ProcessedData'),
                os.path.expanduser('~/Desktop/Stratergy/Trade_V1 copy/v2/ProcessedData'),
            ],
            'dashboard_data_paths': [
                os.path.join(v2_path, 'dashboard_data'),
                os.path.expanduser('~/Desktop/Stratergy/Trade_V1 copy/v2/dashboard_data'),
            ],
        },
        'linux': {
            'data_file_paths': [
                os.path.join(v2_path, 'Combined_Dashboard'),
                os.path.expanduser('~/Desktop/Stratergy/Trade_V1 copy/v2/Combined_Dashboard'),
            ],
            'csv_folder_paths': [
                os.path.join(v2_path, 'File'),
                os.path.expanduser('~/Desktop/Stratergy/Trade_V1 copy/v2/File'),
            ],
            'processed_data_paths': [
                os.path.join(v2_path, 'ProcessedData'),
            ],
            'dashboard_data_paths': [
                os.path.join(v2_path, 'dashboard_data'),
            ],
        }
    }
    
    return config.get(system, config['darwin'])  # Default to macOS if unknown

def find_existing_file(file_paths):
    """Find the first existing file from a list of paths"""
    for path in file_paths:
        if os.path.exists(path):
            return path
    return None

def find_latest_dashboard_file(base_paths):
    """Find the latest dashboard file from base paths"""
    for base_path in base_paths:
        if os.path.exists(base_path):
            # Get all date folders and find the latest one (support both 2025 and 2026)
            date_folders = [d for d in os.listdir(base_path) 
                          if os.path.isdir(os.path.join(base_path, d)) and (d.startswith('2025-') or d.startswith('2026-'))]
            if date_folders:
                latest_date = max(date_folders)
                dashboard_file = os.path.join(base_path, latest_date, 'trigger_combined_dashboard.csv')
                if os.path.exists(dashboard_file):
                    return dashboard_file
    return None


# V2 specific paths
V2_BASE_DIR = str(V2_DIR)

# For easy import
ENVIRONMENT_PATHS = get_environment_paths()

