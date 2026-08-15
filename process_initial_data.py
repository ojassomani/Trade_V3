#!/usr/bin/env python3
"""
Quick script to process initial CSV data from Backend/media folder
"""

import os
import sys
import shutil

# Add Backend to path
sys.path.insert(0, os.path.join(os.path.dirname(__file__), 'Backend'))

# Setup Django
os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'backendFunctions.settings')
import django
django.setup()

from uploadFiles.data_processing import DataProcessor

def main():
    print("🚀 Processing Initial Data...")
    print("=" * 50)
    
    # Check if media files exist
    media_path = '/Users/ojassomani/Desktop/Stratergy/Trade_V1/Backend/media'
    file_path = '/Users/ojassomani/Desktop/Stratergy/Trade_V1/Stratergy/File'
    
    # Copy CSV files from media to File folder
    os.makedirs(file_path, exist_ok=True)
    
    csv_files = [f for f in os.listdir(media_path) if f.endswith('.csv')]
    if csv_files:
        print(f"\n📂 Found {len(csv_files)} CSV file(s) in media folder:")
        for f in csv_files:
            src = os.path.join(media_path, f)
            dst = os.path.join(file_path, f)
            shutil.copy2(src, dst)
            print(f"   ✅ Copied: {f}")
    else:
        print("❌ No CSV files found in media folder!")
        print("\n💡 To get started:")
        print("   1. Go to http://localhost:8080/upload")
        print("   2. Upload your stock market CSV files")
        print("   3. Wait for processing to complete")
        return
    
    print("\n🔄 Starting data processing...")
    processor = DataProcessor()
    
    # Run the complete processing pipeline
    try:
        combined_df = processor.combine_csv_files()
        if combined_df is not None:
            processor.save_combined_data(combined_df)
            processor.create_individual_stock_files(combined_df)
            
            # Process the individual stock files
            processed_data = processor.process_csvs(processor.individual_stock_folder)
            processor.export_processed_data(processed_data, processor.processed_data_folder)
            
            # Create all dashboards
            processor.create_trigger_dashboards()
            processor.create_combined_dashboards()
            processor.create_etf_dashboard()
            processor.create_delivery_volume_dashboard()
            processor.create_all_market_summary()
            
            print("\n✅ Processing complete!")
            print("\n🌐 Your dashboard is ready:")
            print("   • Main Dashboard: http://localhost:8080/")
            print("   • New Dashboards: http://localhost:8080/dashboard")
            print("   • Upload More Data: http://localhost:8080/upload")
        else:
            print("❌ Failed to combine CSV files")
    except Exception as e:
        print(f"\n❌ Error during processing: {str(e)}")
        import traceback
        traceback.print_exc()

if __name__ == '__main__':
    main()
