/**
 * API Service for Dashboard and Trading Data
 * Handles all communication with the backend
 */

const API_BASE_URL = '/api/files/dashboards';

interface DashboardResponse {
  success: boolean;
  data?: any[];
  error?: string;
  count?: number;
  date?: string;
  type?: string;
  available_dates?: string[];
}

interface SymbolResponse {
  success: boolean;
  symbol?: string;
  total_records?: number;
  latest?: any;
  previous?: any;
  all_data?: any[];
  error?: string;
}

interface ProcessingResponse {
  success: boolean;
  message?: string;
  timestamp?: string;
  error?: string;
}

class DashboardService {
  /**
   * Fetch trigger changes for a specific number of days
   */
  static async getTriggerChanges(days: string, date?: string): Promise<DashboardResponse> {
    try {
      const queryString = date ? `?date=${date}` : '';
      const response = await fetch(`${API_BASE_URL}/trigger-changes/${days}/${queryString}`);
      return await response.json();
    } catch (error) {
      return {
        success: false,
        error: `Failed to fetch trigger changes: ${error.message}`
      };
    }
  }

  /**
   * Fetch combined dashboard with all symbols
   */
  static async getCombinedDashboard(date?: string): Promise<DashboardResponse> {
    try {
      const queryString = date ? `?date=${date}` : '';
      const response = await fetch(`${API_BASE_URL}/combined/${queryString}`);
      return await response.json();
    } catch (error) {
      return {
        success: false,
        error: `Failed to fetch combined dashboard: ${error.message}`
      };
    }
  }

  /**
   * Fetch ETF dashboard
   */
  static async getEtfDashboard(date?: string): Promise<DashboardResponse> {
    try {
      const queryString = date ? `?date=${date}` : '';
      const response = await fetch(`${API_BASE_URL}/etf/${queryString}`);
      return await response.json();
    } catch (error) {
      return {
        success: false,
        error: `Failed to fetch ETF dashboard: ${error.message}`
      };
    }
  }

  /**
   * Fetch delivery volume dashboard
   */
  static async getDeliveryVolume(date?: string): Promise<DashboardResponse> {
    try {
      const queryString = date ? `?date=${date}` : '';
      const response = await fetch(`${API_BASE_URL}/delivery-volume/${queryString}`);
      return await response.json();
    } catch (error) {
      return {
        success: false,
        error: `Failed to fetch delivery volume: ${error.message}`
      };
    }
  }

  /**
   * Fetch all market summary
   */
  static async getAllMarket(date?: string): Promise<DashboardResponse> {
    try {
      const queryString = date ? `?date=${date}` : '';
      const response = await fetch(`${API_BASE_URL}/all-market/${queryString}`);
      return await response.json();
    } catch (error) {
      return {
        success: false,
        error: `Failed to fetch all market data: ${error.message}`
      };
    }
  }

  /**
   * Fetch detailed data for a specific symbol
   */
  static async getSymbolDetail(symbol: string): Promise<SymbolResponse> {
    try {
      const response = await fetch(`${API_BASE_URL}/symbol/${symbol}/`);
      return await response.json();
    } catch (error) {
      return {
        success: false,
        error: `Failed to fetch symbol data: ${error.message}`
      };
    }
  }

  /**
   * Get list of available dates for dashboards
   */
  static async getAvailableDates(): Promise<{ success: boolean; dates: string[]; error?: string }> {
    try {
      const response = await fetch(`${API_BASE_URL}/available-dates/`);
      return await response.json();
    } catch (error) {
      return {
        success: false,
        dates: [],
        error: `Failed to fetch available dates: ${error.message}`
      };
    }
  }

  /**
   * Get list of available symbols
   */
  static async getAvailableSymbols(): Promise<{ success: boolean; symbols: string[]; count?: number; error?: string }> {
    try {
      const response = await fetch(`${API_BASE_URL}/available-symbols/`);
      return await response.json();
    } catch (error) {
      return {
        success: false,
        symbols: [],
        error: `Failed to fetch available symbols: ${error.message}`
      };
    }
  }

  /**
   * Trigger full data processing pipeline
   */
  static async processData(): Promise<ProcessingResponse> {
    try {
      const response = await fetch(`${API_BASE_URL}/process-data/`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        }
      });
      return await response.json();
    } catch (error) {
      return {
        success: false,
        error: `Failed to process data: ${error.message}`
      };
    }
  }

  /**
   * Export dashboard as CSV
   */
  static async exportDashboardCsv(dashboardType: string, date?: string): Promise<Blob | null> {
    try {
      const queryString = date ? `?date=${date}` : '';
      const response = await fetch(`${API_BASE_URL}/export-dashboard/${dashboardType}/${queryString}`);
      
      if (response.ok) {
        return await response.blob();
      }
      return null;
    } catch (error) {
      console.error(`Failed to export ${dashboardType}: ${error.message}`);
      return null;
    }
  }

  /**
   * Export all dashboards as ZIP
   */
  static async exportAllDashboards(): Promise<Blob | null> {
    try {
      const response = await fetch(`${API_BASE_URL}/export-all/`);
      
      if (response.ok) {
        return await response.blob();
      }
      return null;
    } catch (error) {
      console.error(`Failed to export all dashboards: ${error.message}`);
      return null;
    }
  }

  /**
   * Get generic dashboard data
   */
  static async getDashboard(dashboardType: string, date?: string): Promise<DashboardResponse> {
    try {
      const queryString = date ? `?date=${date}` : '';
      const response = await fetch(`${API_BASE_URL}/dashboard/${dashboardType}/${queryString}`);
      return await response.json();
    } catch (error) {
      return {
        success: false,
        error: `Failed to fetch dashboard: ${error.message}`
      };
    }
  }

  /**
   * Download file helper
   */
  static downloadFile(blob: Blob, filename: string): void {
    const url = window.URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    window.URL.revokeObjectURL(url);
  }

  /**
   * Convert CSV data to formatted string
   */
  static formatDataAsCSV(data: any[], headers?: string[]): string {
    if (!data || data.length === 0) {
      return '';
    }

    const cols = headers || Object.keys(data[0]);
    const csv = [
      cols.join(','),
      ...data.map(row => cols.map(col => {
        const val = row[col];
        if (val === null || val === undefined) return '';
        if (typeof val === 'string' && val.includes(',')) {
          return `"${val}"`;
        }
        return val;
      }).join(','))
    ];

    return csv.join('\n');
  }

  /**
   * Filter data based on criteria
   */
  static filterData(data: any[], filters: Record<string, any>): any[] {
    return data.filter(item => {
      for (const [key, value] of Object.entries(filters)) {
        if (value === null || value === undefined) continue;
        
        if (typeof value === 'string') {
          if (!String(item[key]).toLowerCase().includes(String(value).toLowerCase())) {
            return false;
          }
        } else if (typeof value === 'number') {
          if (item[key] !== value) {
            return false;
          }
        } else if (Array.isArray(value)) {
          if (!value.includes(item[key])) {
            return false;
          }
        }
      }
      return true;
    });
  }

  /**
   * Sort data
   */
  static sortData(data: any[], sortKey: string, ascending: boolean = true): any[] {
    return [...data].sort((a, b) => {
      const aVal = a[sortKey];
      const bVal = b[sortKey];

      if (aVal < bVal) return ascending ? -1 : 1;
      if (aVal > bVal) return ascending ? 1 : -1;
      return 0;
    });
  }

  /**
   * Calculate statistics from data
   */
  static calculateStats(data: any[], field: string): { min: number; max: number; avg: number; total: number } {
    const values = data.map(item => parseFloat(item[field])).filter(v => !isNaN(v));
    
    if (values.length === 0) {
      return { min: 0, max: 0, avg: 0, total: 0 };
    }

    return {
      min: Math.min(...values),
      max: Math.max(...values),
      avg: values.reduce((a, b) => a + b, 0) / values.length,
      total: values.reduce((a, b) => a + b, 0)
    };
  }

  /**
   * Get dashboard summary with counts for all dashboard types
   */
  static async getDashboardSummary(date?: string): Promise<{
    success: boolean;
    date?: string;
    dashboards?: Record<string, { count: number; available: boolean }>;
    total_symbols?: number;
    error?: string;
  }> {
    try {
      const queryString = date ? `?date=${date}` : '';
      const response = await fetch(`${API_BASE_URL}/summary/${queryString}`);
      return await response.json();
    } catch (error) {
      return {
        success: false,
        error: `Failed to fetch dashboard summary: ${error.message}`
      };
    }
  }

  /**
   * Search for symbols
   */
  static async searchSymbols(query: string): Promise<{
    success: boolean;
    symbols?: string[];
    count?: number;
    query?: string;
    error?: string;
  }> {
    try {
      const response = await fetch(`${API_BASE_URL}/search/?q=${encodeURIComponent(query)}`);
      return await response.json();
    } catch (error) {
      return {
        success: false,
        symbols: [],
        error: `Failed to search symbols: ${error.message}`
      };
    }
  }

  /**
   * Get ETF trigger changes only
   */
  static async getEtfTriggerChanges(date?: string): Promise<DashboardResponse> {
    try {
      const queryString = date ? `?date=${date}` : '';
      const response = await fetch(`${API_BASE_URL}/etf/trigger-only/${queryString}`);
      return await response.json();
    } catch (error) {
      return {
        success: false,
        error: `Failed to fetch ETF trigger changes: ${error.message}`
      };
    }
  }

  /**
   * Get combined dashboard trigger changes only
   */
  static async getCombinedTriggerChanges(date?: string): Promise<DashboardResponse> {
    try {
      const queryString = date ? `?date=${date}` : '';
      const response = await fetch(`${API_BASE_URL}/combined/trigger-only/${queryString}`);
      return await response.json();
    } catch (error) {
      return {
        success: false,
        error: `Failed to fetch combined trigger changes: ${error.message}`
      };
    }
  }
}

// ============== WISHLIST SERVICE ==============
const WISHLIST_BASE_URL = '/api/files/wishlist';

class WishlistService {
  /**
   * Get current wishlist symbols
   */
  static async getWishlist(): Promise<{
    success: boolean;
    symbols?: string[];
    count?: number;
    error?: string;
  }> {
    try {
      const response = await fetch(`${WISHLIST_BASE_URL}/`);
      return await response.json();
    } catch (error) {
      return {
        success: false,
        symbols: [],
        error: `Failed to fetch wishlist: ${error.message}`
      };
    }
  }

  /**
   * Update wishlist (add, remove, replace, clear)
   */
  static async updateWishlist(
    action: 'add' | 'remove' | 'replace' | 'clear',
    symbols: string[]
  ): Promise<{
    success: boolean;
    message?: string;
    symbols?: string[];
    count?: number;
    error?: string;
  }> {
    try {
      const response = await fetch(`${WISHLIST_BASE_URL}/update/`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({ action, symbols })
      });
      return await response.json();
    } catch (error) {
      return {
        success: false,
        error: `Failed to update wishlist: ${error.message}`
      };
    }
  }

  /**
   * Add symbols to wishlist
   */
  static async addSymbols(symbols: string[]): Promise<ReturnType<typeof this.updateWishlist>> {
    return this.updateWishlist('add', symbols);
  }

  /**
   * Remove symbols from wishlist
   */
  static async removeSymbols(symbols: string[]): Promise<ReturnType<typeof this.updateWishlist>> {
    return this.updateWishlist('remove', symbols);
  }

  /**
   * Clear wishlist
   */
  static async clearWishlist(): Promise<ReturnType<typeof this.updateWishlist>> {
    return this.updateWishlist('clear', []);
  }

  /**
   * Get wishlist dashboard
   */
  static async getWishlistDashboard(date?: string): Promise<DashboardResponse> {
    try {
      const queryString = date ? `?date=${date}` : '';
      const response = await fetch(`${WISHLIST_BASE_URL}/dashboard/${queryString}`);
      return await response.json();
    } catch (error) {
      return {
        success: false,
        error: `Failed to fetch wishlist dashboard: ${error.message}`
      };
    }
  }

  /**
   * Get wishlist trigger changes
   */
  static async getWishlistTriggerChanges(date?: string): Promise<DashboardResponse> {
    try {
      const queryString = date ? `?date=${date}` : '';
      const response = await fetch(`${WISHLIST_BASE_URL}/trigger-changes/${queryString}`);
      return await response.json();
    } catch (error) {
      return {
        success: false,
        error: `Failed to fetch wishlist trigger changes: ${error.message}`
      };
    }
  }
}

// ============== NIFTY INDICES SERVICE ==============
const NIFTY_BASE_URL = '/api/files/nifty';

class NiftyService {
  /**
   * Get list of available NIFTY indices
   */
  static async getIndices(): Promise<{
    success: boolean;
    indices?: string[];
    count?: number;
    message?: string;
    error?: string;
  }> {
    try {
      const response = await fetch(`${NIFTY_BASE_URL}/`);
      return await response.json();
    } catch (error) {
      return {
        success: false,
        indices: [],
        error: `Failed to fetch NIFTY indices: ${error.message}`
      };
    }
  }

  /**
   * Get data for a specific NIFTY index
   */
  static async getIndexData(indexName: string): Promise<{
    success: boolean;
    index_name?: string;
    data?: any[];
    individual_symbols?: string[];
    symbol_count?: number;
    error?: string;
  }> {
    try {
      const response = await fetch(`${NIFTY_BASE_URL}/${encodeURIComponent(indexName)}/`);
      return await response.json();
    } catch (error) {
      return {
        success: false,
        error: `Failed to fetch NIFTY index data: ${error.message}`
      };
    }
  }
}

// ============== CUSTOM LISTS SERVICE ==============
const CUSTOM_LISTS_BASE_URL = '/api/files/custom-lists';

interface CustomList {
  name: string;
  symbols: string[];
  count: number;
}

interface CustomListResponse {
  success: boolean;
  name?: string;
  symbols?: string[];
  count?: number;
  lists?: CustomList[];
  message?: string;
  error?: string;
}

interface CustomListDashboardResponse {
  success: boolean;
  name?: string;
  data?: any[];
  count?: number;
  symbols_found?: string[];
  symbols_not_found?: string[];
  error?: string;
}

class CustomListService {
  /**
   * Get all custom lists
   */
  static async getAllLists(): Promise<CustomListResponse> {
    try {
      const response = await fetch(`${CUSTOM_LISTS_BASE_URL}/`);
      return await response.json();
    } catch (error) {
      return {
        success: false,
        lists: [],
        error: `Failed to fetch custom lists: ${error.message}`
      };
    }
  }

  /**
   * Get a specific custom list
   */
  static async getList(listName: string): Promise<CustomListResponse> {
    try {
      const response = await fetch(`${CUSTOM_LISTS_BASE_URL}/${encodeURIComponent(listName)}/`);
      return await response.json();
    } catch (error) {
      return {
        success: false,
        error: `Failed to fetch custom list: ${error.message}`
      };
    }
  }

  /**
   * Create a new custom list
   */
  static async createList(name: string, symbols: string[] = []): Promise<CustomListResponse> {
    try {
      const response = await fetch(`${CUSTOM_LISTS_BASE_URL}/create/`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({ name, symbols })
      });
      return await response.json();
    } catch (error) {
      return {
        success: false,
        error: `Failed to create custom list: ${error.message}`
      };
    }
  }

  /**
   * Update a custom list (add, remove, or replace symbols)
   */
  static async updateList(
    listName: string,
    action: 'add' | 'remove' | 'replace',
    symbols: string[],
    newName?: string
  ): Promise<CustomListResponse> {
    try {
      const body: any = { action, symbols };
      if (newName) body.new_name = newName;

      const response = await fetch(`${CUSTOM_LISTS_BASE_URL}/${encodeURIComponent(listName)}/update/`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(body)
      });
      return await response.json();
    } catch (error) {
      return {
        success: false,
        error: `Failed to update custom list: ${error.message}`
      };
    }
  }

  /**
   * Add symbols to a custom list
   */
  static async addSymbols(listName: string, symbols: string[]): Promise<CustomListResponse> {
    return this.updateList(listName, 'add', symbols);
  }

  /**
   * Remove symbols from a custom list
   */
  static async removeSymbols(listName: string, symbols: string[]): Promise<CustomListResponse> {
    return this.updateList(listName, 'remove', symbols);
  }

  /**
   * Delete a custom list
   */
  static async deleteList(listName: string): Promise<{ success: boolean; message?: string; error?: string }> {
    try {
      const response = await fetch(`${CUSTOM_LISTS_BASE_URL}/${encodeURIComponent(listName)}/delete/`, {
        method: 'DELETE'
      });
      return await response.json();
    } catch (error) {
      return {
        success: false,
        error: `Failed to delete custom list: ${error.message}`
      };
    }
  }

  /**
   * Get dashboard data for a custom list
   */
  static async getListDashboard(listName: string): Promise<CustomListDashboardResponse> {
    try {
      const response = await fetch(`${CUSTOM_LISTS_BASE_URL}/${encodeURIComponent(listName)}/dashboard/`);
      return await response.json();
    } catch (error) {
      return {
        success: false,
        error: `Failed to fetch custom list dashboard: ${error.message}`
      };
    }
  }

  /**
   * Get trigger changes for a custom list
   */
  static async getListTriggerChanges(listName: string): Promise<CustomListDashboardResponse> {
    try {
      const response = await fetch(`${CUSTOM_LISTS_BASE_URL}/${encodeURIComponent(listName)}/trigger-changes/`);
      return await response.json();
    } catch (error) {
      return {
        success: false,
        error: `Failed to fetch custom list trigger changes: ${error.message}`
      };
    }
  }
}

export default DashboardService;
export { WishlistService, NiftyService, CustomListService };
