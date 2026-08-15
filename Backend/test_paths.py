#!/usr/bin/env python3
"""
Test script to check file path detection across different operating systems
Run this script to verify that the correct paths are being detected
"""

import os
import platform
import sys

# Add the Backend directory to Python path
backend_dir = os.path.dirname(os.path.abspath(__file__))
sys.path.append(backend_dir)

try:
    from config_paths import ENVIRONMENT_PATHS, find_existing_file
    print("✓ Successfully imported configuration")
except ImportError as e:
    print(f"✗ Failed to import configuration: {e}")
    ENVIRONMENT_PATHS = None
    find_existing_file = None

def test_path_detection():
    """Test the path detection logic"""
    print(f"Operating System: {platform.system()}")
    print(f"Platform: {platform.platform()}")
    print("-" * 50)
    
    if ENVIRONMENT_PATHS:
        print("Configuration-based paths:")
        data_paths = ENVIRONMENT_PATHS.get('data_file_paths', [])
        for i, path in enumerate(data_paths, 1):
            exists = "✓" if os.path.exists(path) else "✗"
            print(f"  {i}. {exists} {path}")
        
        found_path = find_existing_file(data_paths)
        if found_path:
            print(f"\n✓ Found data file at: {found_path}")
        else:
            print(f"\n✗ No data file found in configured paths")
    else:
        print("No configuration available, using manual detection")
    
    print("\n" + "-" * 50)
    
    # Manual fallback paths
    system = platform.system().lower()
    
    if system == 'windows':
        manual_paths = [
            r'E:\TradeV1\Stratergy\Combined_Dashboard',
            r'E:\TradeV1\Combined_Dashboard',
            r'E:\TradeV1\Backend\media\graph.xlsx',
            r'E:\Stratergy\Trade_V1\Backend\media\graph.xlsx',
            r'E:\Desktop\Stratergy\Trade_V1\Backend\media\graph.xlsx',
            r'E:\Trade_V1\Backend\media\graph.xlsx',
            r'E:\graph.xlsx',
        ]
    else:
        manual_paths = [
            '/Users/ojassomani/Desktop/Stratergy/Trade_V1/Backend/media/graph.xlsx',
            os.path.expanduser('~/Desktop/Stratergy/Trade_V1/Backend/media/graph.xlsx'),
        ]
    
    print("Manual detection paths:")
    for i, path in enumerate(manual_paths, 1):
        exists = "✓" if os.path.exists(path) else "✗"
        print(f"  {i}. {exists} {path}")
    
    # Find first existing manual path
    manual_found = None
    for path in manual_paths:
        if os.path.exists(path):
            manual_found = path
            break
    
    if manual_found:
        print(f"\n✓ Manual detection found: {manual_found}")
    else:
        print(f"\n✗ No file found with manual detection")

if __name__ == "__main__":
    test_path_detection()
