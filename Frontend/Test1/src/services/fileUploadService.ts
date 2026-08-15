// API service for file upload functionality
const API_BASE_URL = '/api/files';

export interface UploadedFile {
  original_name: string;
  saved_name: string;
  size: number;
  path: string;
  type: string;
}

export interface FileAnalysis {
  rows: number;
  columns: number;
  column_names: string[];
  data_types: Record<string, string>;
  missing_values: Record<string, number>;
  sample_data: Record<string, any>[];
}

export interface TradingProcessingSummary {
  original_rows: number;
  processed_rows: number;
  symbols_count: number;
  symbols: string[];
  date_range: {
    start: string | null;
    end: string | null;
  };
  new_columns: string[];
  processed_file_path: string;
}

export interface ProcessingStatus {
  status: 'idle' | 'processing' | 'completed' | 'error';
  progress: number;
  message: string;
  files_processed: number;
  total_files: number;
  current_file: string;
  task_id: string | null;
  completed_at: string | null;
  error: string | null;
}

export interface BackgroundUploadResponse {
  success: boolean;
  message?: string;
  files?: UploadedFile[];
  task_id?: string;
  processing_started?: boolean;
  error?: string;
}

export interface DashboardData {
  latest_date: string;
  triggered_data: Record<string, any>[];
  all_data: Record<string, any>[];
}

export interface ApiResponse<T> {
  success: boolean;
  message?: string;
  error?: string;
  data?: T;
}

class FileUploadService {
  /**
   * Upload files with background processing
   */
  async uploadFilesBackground(files: File[]): Promise<BackgroundUploadResponse> {
    try {
      const formData = new FormData();
      files.forEach(file => {
        formData.append('files', file);
      });

      const response = await fetch(`${API_BASE_URL}/upload-background/`, {
        method: 'POST',
        body: formData,
      });

      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }

      const data = await response.json();
      return data;
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Upload failed'
      };
    }
  }

  /**
   * Get processing status
   */
  async getProcessingStatus(): Promise<ApiResponse<ProcessingStatus>> {
    try {
      const response = await fetch(`${API_BASE_URL}/processing-status/`, {
        method: 'GET',
      });

      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }

      const data = await response.json();
      return data;
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Failed to get processing status'
      };
    }
  }

  /**
   * Reset processing status
   */
  async resetProcessingStatus(): Promise<ApiResponse<void>> {
    try {
      const response = await fetch(`${API_BASE_URL}/reset-processing/`, {
        method: 'POST',
      });

      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }

      const data = await response.json();
      return data;
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Failed to reset processing status'
      };
    }
  }

  /**
   * Upload files to the Django backend (original method)
   */
  async uploadFiles(files: File[]): Promise<ApiResponse<UploadedFile[]>> {
    try {
      const formData = new FormData();
      files.forEach(file => {
        formData.append('files', file);
      });

      const response = await fetch(`${API_BASE_URL}/upload/`, {
        method: 'POST',
        body: formData,
      });

      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }

      const data = await response.json();
      
      if (data.success) {
        const message = data.auto_processed 
          ? `${data.message} - Files automatically processed and ready for analysis!`
          : data.message;
          
        return {
          success: true,
          message: message,
          data: data.files
        };
      } else {
        return {
          success: false,
          error: data.error
        };
      }
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Upload failed'
      };
    }
  }

  /**
   * Process an uploaded file and get analysis
   */
  async processFile(filePath: string): Promise<ApiResponse<FileAnalysis>> {
    try {
      const response = await fetch(`${API_BASE_URL}/process/`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ file_path: filePath }),
      });

      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }

      const data = await response.json();
      
      if (data.success) {
        return {
          success: true,
          data: data.analysis
        };
      } else {
        return {
          success: false,
          error: data.error
        };
      }
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Processing failed'
      };
    }
  }

  /**
   * Process uploaded file with trading strategy calculations
   */
  async processTradingStrategy(): Promise<ApiResponse<{all_symbols: number, triggered_symbols: number}>> {
    try {
      const response = await fetch(`${API_BASE_URL}/process-trading-strategy/`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
      });

      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }

      const data = await response.json();
      
      if (data.success) {
        return {
          success: true,
          message: data.message,
          data: {
            all_symbols: data.all_symbols,
            triggered_symbols: data.triggered_symbols
          }
        };
      } else {
        return {
          success: false,
          error: data.error
        };
      }
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Trading strategy processing failed'
      };
    }
  }

  /**
   * Get dashboard data from Combined_Dashboard folder
   */
  async getDashboardData(): Promise<ApiResponse<DashboardData>> {
    try {
      // Use the new dashboard API endpoint - limit to first 100 records for faster loading
      const response = await fetch(`${API_BASE_URL}/dashboards/combined/`, {
        method: 'GET',
        headers: {
          'Content-Type': 'application/json',
        },
      });

      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }

      const apiData = await response.json();
      
      if (apiData.success) {
        const all = (apiData.data || []);

        // Compute triggered changes by comparing prev vs today for any of 10/25/50/100 days
        const triggered = all.filter((item: any) => {
          const pairs: Array<[string, string]> = [
            ['Trigger_10Days_prev', 'Trigger_10Days_today'],
            ['Trigger_25Days_prev', 'Trigger_25Days_today'],
            ['Trigger_50Days_prev', 'Trigger_50Days_today'],
            ['Trigger_100Days_prev', 'Trigger_100Days_today'],
          ];
          return pairs.some(([prevKey, todayKey]) => {
            const prevVal = (item[prevKey] ?? '').toString().toLowerCase();
            const todayVal = (item[todayKey] ?? '').toString().toLowerCase();
            if (!prevVal || !todayVal || prevVal === 'nan' || todayVal === 'nan') return false;
            return prevVal !== todayVal;
          });
        });

        // Transform the response to match the expected DashboardData structure
        const transformedData: DashboardData = {
          latest_date: apiData.date || new Date().toISOString().split('T')[0],
          all_data: all,
          triggered_data: triggered,
        };
        
        return {
          success: true,
          data: transformedData
        };
      } else {
        return {
          success: false,
          error: apiData.error
        };
      }
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Failed to fetch dashboard data'
      };
    }
  }

  /**
   * List all uploaded files
   */
  async listFiles(): Promise<ApiResponse<UploadedFile[]>> {
    try {
      const response = await fetch(`${API_BASE_URL}/list/`);

      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }

      const data = await response.json();
      
      if (data.success) {
        return {
          success: true,
          data: data.files
        };
      } else {
        return {
          success: false,
          error: data.error
        };
      }
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Failed to list files'
      };
    }
  }

  /**
   * Delete an uploaded file
   */
  async deleteFile(filePath: string): Promise<ApiResponse<void>> {
    try {
      const response = await fetch(`${API_BASE_URL}/delete/`, {
        method: 'DELETE',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ file_path: filePath }),
      });

      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }

      const data = await response.json();
      
      if (data.success) {
        return {
          success: true,
          message: data.message
        };
      } else {
        return {
          success: false,
          error: data.error
        };
      }
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Failed to delete file'
      };
    }
  }
}

export const fileUploadService = new FileUploadService();
