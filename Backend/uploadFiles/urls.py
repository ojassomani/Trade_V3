from django.urls import path
from . import views
from . import views_dashboards
from . import background_processing

app_name = 'uploadFiles'

urlpatterns = [
    # Original endpoints
    path('upload/', views.upload_file, name='upload_file'),
    path('upload-background/', background_processing.upload_and_process_background, name='upload_background'),
    path('processing-status/', background_processing.get_processing_status_api, name='processing_status'),
    path('export-latest/', views.export_latest_data, name='export_latest'),
    path('reset-processing/', background_processing.reset_processing_status, name='reset_processing'),
    path('process/', views.process_file, name='process_file'),
    path('process-trading/', views.process_trading_strategy, name='process_trading_strategy'),
    path('dashboard/', views.get_dashboard_data, name='get_dashboard_data'),
    path('symbol/<str:symbol>/', views.get_symbol_data, name='get_symbol_data'),
    path('export-trigger/<str:trigger_days>/', views.export_trigger_csv, name='export_trigger_csv'),
    path('export-trigger-strategy/<str:trigger_days>/', views.export_trigger_strategy, name='export_trigger_strategy'),
    path('list/', views.list_uploaded_files, name='list_files'),
    path('delete/', views.delete_file, name='delete_file'),
    path('export-triggered-zip/', views.export_triggered_zip, name='export_triggered_zip'),
    
    # Dashboard summary and utility endpoints (place BEFORE generic dashboard endpoint)
    path('dashboards/summary/', views_dashboards.get_dashboard_summary, name='dashboard_summary'),
    path('dashboards/search/', views_dashboards.search_symbols, name='search_symbols'),
    path('dashboards/available-dates/', views_dashboards.get_available_dates, name='available_dates'),
    path('dashboards/available-symbols/', views_dashboards.get_available_symbols, name='available_symbols'),
    path('dashboards/process-data/', views_dashboards.trigger_data_processing, name='process_data'),
    path('dashboards/export-all/', views_dashboards.export_all_dashboards, name='export_all'),
    
    # Specific dashboard endpoints
    path('dashboards/combined/', views_dashboards.get_combined_dashboard, name='combined_dashboard'),
    path('dashboards/combined/trigger-only/', views_dashboards.get_combined_trigger_changes, name='combined_trigger_changes'),
    path('dashboards/etf/', views_dashboards.get_etf_dashboard, name='etf_dashboard'),
    path('dashboards/etf/trigger-only/', views_dashboards.get_etf_trigger_changes, name='etf_trigger_changes'),
    path('dashboards/delivery-volume/', views_dashboards.get_delivery_volume_dashboard, name='delivery_volume'),
    path('dashboards/all-market/', views_dashboards.get_all_market_dashboard, name='all_market'),
    path('dashboards/trigger-changes/<str:days>/', views_dashboards.get_trigger_changes, name='trigger_changes'),
    path('dashboards/symbol/<str:symbol>/', views_dashboards.get_symbol_detail, name='symbol_detail'),
    path('dashboards/export/<str:dashboard_type>/', views_dashboards.export_dashboard_csv, name='export_dashboard'),
    
    # Generic dashboard endpoint (must come AFTER specific endpoints)
    path('dashboards/<str:dashboard_type>/', views_dashboards.get_dashboard, name='get_dashboard'),
    
    # Wishlist endpoints
    path('wishlist/', views_dashboards.get_wishlist, name='get_wishlist'),
    path('wishlist/update/', views_dashboards.update_wishlist, name='update_wishlist'),
    path('wishlist/dashboard/', views_dashboards.get_wishlist_dashboard, name='wishlist_dashboard'),
    path('wishlist/trigger-changes/', views_dashboards.get_wishlist_trigger_changes, name='wishlist_trigger_changes'),
    
    # NIFTY indices endpoints
    path('nifty/', views_dashboards.get_nifty_indices, name='nifty_indices'),
    path('nifty/<str:index_name>/', views_dashboards.get_nifty_index_data, name='nifty_index_data'),
    
    # Custom lists endpoints
    path('custom-lists/', views_dashboards.get_all_custom_lists, name='custom_lists'),
    path('custom-lists/create/', views_dashboards.create_custom_list, name='create_custom_list'),
    path('custom-lists/<str:list_name>/', views_dashboards.get_custom_list, name='get_custom_list'),
    path('custom-lists/<str:list_name>/update/', views_dashboards.update_custom_list, name='update_custom_list'),
    path('custom-lists/<str:list_name>/delete/', views_dashboards.delete_custom_list, name='delete_custom_list'),
    path('custom-lists/<str:list_name>/dashboard/', views_dashboards.get_custom_list_dashboard, name='custom_list_dashboard'),
    path('custom-lists/<str:list_name>/trigger-changes/', views_dashboards.get_custom_list_trigger_changes, name='custom_list_trigger_changes'),
]
