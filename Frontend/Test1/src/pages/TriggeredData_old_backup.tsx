import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Loader2, RefreshCw, Zap } from "lucide-react";
import { Button } from "@/components/ui/button";
import { SearchBar } from "@/components/SearchBar";
import { DataTable } from "@/components/DataTable";
import { TriggerFilter } from "@/components/TriggerFilter";
import { useDashboardData } from "@/hooks/useDashboardData";

export default function TriggeredDataPage() {
  const [searchTerm, setSearchTerm] = useState("");
  const [selectedDays, setSelectedDays] = useState<string[]>([]);
  const navigate = useNavigate();
  const { dashboardData, loading, error, refetch } = useDashboardData();

  const handleSymbolClick = (symbol: string) => {
    navigate(`/symbol/${symbol}`);
  };

  const handleExportTrigger = async (days: string) => {
    try {
      const response = await fetch(`http://localhost:8000/api/files/export-trigger/${days}/`);
      
      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }
      
      const result = await response.json();
      
      if (result.success && result.data) {
        // Convert JSON data to CSV
        const csvContent = convertToCSV(result.data);
        
        // Create and download the CSV file
        const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
        const link = document.createElement('a');
        
        if (link.download !== undefined) {
          const url = URL.createObjectURL(blob);
          link.setAttribute('href', url);
          link.setAttribute('download', result.filename);
          link.style.visibility = 'hidden';
          document.body.appendChild(link);
          link.click();
          document.body.removeChild(link);
          
          // Show success message
          alert(`Successfully exported ${result.count} records to ${result.filename}`);
        }
      } else {
        console.error('Export failed:', result.error);
        alert(`Export failed: ${result.error}`);
      }
    } catch (error) {
      console.error('Error exporting trigger data:', error);
      alert('Error exporting trigger data. Please try again.');
    }
  };

  const convertToCSV = (data: any[]) => {
    if (!data || data.length === 0) return '';
    
    const headers = Object.keys(data[0]);
    const csvHeaders = headers.join(',');
    
    const csvRows = data.map(row => 
      headers.map(header => {
        const value = row[header];
        // Handle values with commas or quotes
        if (value === null || value === undefined) return '';
        if (typeof value === 'string' && (value.includes(',') || value.includes('"'))) {
          return `"${value.replace(/"/g, '""')}"`;
        }
        return value;
      }).join(',')
    );
    
    return [csvHeaders, ...csvRows].join('\n');
  };

  // Filter for symbols that have trigger changes
  const triggeredData = dashboardData?.triggered_data?.filter(row => {
    // Check if symbol matches search term
    const matchesSearch = !searchTerm || 
      row.SYMBOL?.toLowerCase().includes(searchTerm.toLowerCase());
    
    // Check if any of the selected days have trigger changes
    const matchesDayFilter = selectedDays.length === 0 || selectedDays.some(day => {
      const prevTrigger = row[`Trigger_${day}Days_prev`];
      const todayTrigger = row[`Trigger_${day}Days_today`];
      return prevTrigger && todayTrigger && prevTrigger !== todayTrigger;
    });
    
    return matchesSearch && matchesDayFilter;
  }) || [];

  // Calculate trigger counts for each day period
  const triggerCounts = {
    '10': 0,
    '25': 0,
    '50': 0,
    '100': 0
  };

  dashboardData?.triggered_data?.forEach(row => {
    ['10', '25', '50', '100'].forEach(day => {
      const prevTrigger = row[`Trigger_${day}Days_prev`];
      const todayTrigger = row[`Trigger_${day}Days_today`];
      if (prevTrigger && todayTrigger && prevTrigger !== todayTrigger) {
        triggerCounts[day as keyof typeof triggerCounts]++;
      }
    });
  });

  if (loading) {
    return (
      <div className="p-6 flex items-center justify-center min-h-96">
        <div className="flex items-center gap-2">
          <Loader2 className="h-6 w-6 animate-spin" />
          <span>Loading triggered data...</span>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="p-6">
        <div className="text-center py-12">
          <p className="text-red-600 mb-4">Error: {error}</p>
          <Button onClick={refetch} variant="outline">
            <RefreshCw className="h-4 w-4 mr-2" />
            Retry
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="p-6 space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold">Triggered Data</h1>
          <p className="text-muted-foreground">
            Symbols with trigger changes - {dashboardData?.latest_date}
          </p>
        </div>
        <div className="flex items-center gap-4">
          <SearchBar
            placeholder="Search triggered symbols..."
            value={searchTerm}
            onChange={setSearchTerm}
          />
          <Button
            onClick={async () => {
              try {
                const response = await fetch('http://localhost:8000/api/files/export-triggered-zip/', {
                  method: 'GET',
                });
                if (!response.ok) throw new Error('Failed to export zip');
                const blob = await response.blob();
                const link = document.createElement('a');
                link.href = window.URL.createObjectURL(blob);
                link.download = 'triggered_data.zip';
                document.body.appendChild(link);
                link.click();
                document.body.removeChild(link);
              } catch (err) {
                alert('Error exporting triggered data zip.');
              }
            }}
            variant="outline"
            size="sm"
          >
            Export Triggered Data (ZIP)
          </Button>
          <Button onClick={refetch} variant="outline" size="sm">
            <RefreshCw className="h-4 w-4 mr-2" />
            Refresh
          </Button>
        </div>
      </div>

      <TriggerFilter
        selectedDays={selectedDays}
        onDaysChange={setSelectedDays}
        triggerCounts={triggerCounts}
        onExportTrigger={handleExportTrigger}
      />

      <DataTable
        title="Symbols with Trigger Changes"
        data={triggeredData}
        showTriggerChange={true}
        onSymbolClick={handleSymbolClick}
        icon={<Zap className="h-5 w-5 text-yellow-500" />}
      />

      {triggeredData.length === 0 && !loading && (
        <div className="text-center py-12">
          <Zap className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
          <h3 className="text-lg font-medium mb-2">No Trigger Changes</h3>
          <p className="text-muted-foreground">
            No symbols have trigger changes for the selected period.
          </p>
        </div>
      )}
    </div>
  );
}
import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Loader2, RefreshCw, Zap } from "lucide-react";
import { Button } from "@/components/ui/button";
import { SearchBar } from "@/components/SearchBar";
import { DataTable } from "@/components/DataTable";
import { TriggerFilter } from "@/components/TriggerFilter";
import { useDashboardData } from "@/hooks/useDashboardData";

export default function TriggeredDataPage() {
  const [searchTerm, setSearchTerm] = useState("");
  const [selectedDays, setSelectedDays] = useState<string[]>([]);
  const navigate = useNavigate();
  const { dashboardData, loading, error, refetch } = useDashboardData();

  const handleSymbolClick = (symbol: string) => {
    navigate(`/symbol/${symbol}`);
  };

  const handleExportTrigger = async (days: string) => {
    try {
      const response = await fetch(`http://localhost:8000/api/files/export-trigger/${days}/`);
      
      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }
      
      const result = await response.json();
      
      if (result.success && result.data) {
        // Convert JSON data to CSV
        const csvContent = convertToCSV(result.data);
        
        // Create and download the CSV file
        const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
        const link = document.createElement('a');
        
        if (link.download !== undefined) {
          const url = URL.createObjectURL(blob);
          link.setAttribute('href', url);
          link.setAttribute('download', result.filename);
          link.style.visibility = 'hidden';
          document.body.appendChild(link);
          link.click();
          document.body.removeChild(link);
          
          // Show success message
          alert(`Successfully exported ${result.count} records to ${result.filename}`);
        }
      } else {
        console.error('Export failed:', result.error);
        alert(`Export failed: ${result.error}`);
      }
    } catch (error) {
      console.error('Error exporting trigger data:', error);
      alert('Error exporting trigger data. Please try again.');
    }
  };

  const convertToCSV = (data: any[]) => {
    if (!data || data.length === 0) return '';
    
    const headers = Object.keys(data[0]);
    const csvHeaders = headers.join(',');
    
    const csvRows = data.map(row => 
      headers.map(header => {
        const value = row[header];
        // Handle values with commas or quotes
        if (value === null || value === undefined) return '';
        if (typeof value === 'string' && (value.includes(',') || value.includes('"'))) {
          return `"${value.replace(/"/g, '""')}"`;
        }
        return value;
      }).join(',')
    );
    
    return [csvHeaders, ...csvRows].join('\n');
  };

  // Filter for symbols that have trigger changes
  const triggeredData = dashboardData?.triggered_data?.filter(row => {
    // Check if symbol matches search term
    const matchesSearch = !searchTerm || 
      row.SYMBOL?.toLowerCase().includes(searchTerm.toLowerCase());
    
    // Check if any of the selected days have trigger changes
    const matchesDayFilter = selectedDays.length === 0 || selectedDays.some(day => {
      const prevTrigger = row[`Trigger_${day}Days_prev`];
      const todayTrigger = row[`Trigger_${day}Days_today`];
      return prevTrigger && todayTrigger && prevTrigger !== todayTrigger;
    });
    
    return matchesSearch && matchesDayFilter;
  }) || [];

  // Calculate trigger counts for each day period
  const triggerCounts = {
    '10': 0,
    '25': 0,
    '50': 0,
    '100': 0
  };

  dashboardData?.triggered_data?.forEach(row => {
    ['10', '25', '50', '100'].forEach(day => {
      const prevTrigger = row[`Trigger_${day}Days_prev`];
      const todayTrigger = row[`Trigger_${day}Days_today`];
      if (prevTrigger && todayTrigger && prevTrigger !== todayTrigger) {
        triggerCounts[day as keyof typeof triggerCounts]++;
      }
    });
  });

  if (loading) {
    return (
      <div className="p-6 flex items-center justify-center min-h-96">
        <div className="flex items-center gap-2">
          <Loader2 className="h-6 w-6 animate-spin" />
          <span>Loading triggered data...</span>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="p-6">
        <div className="text-center py-12">
          <p className="text-red-600 mb-4">Error: {error}</p>
          <Button onClick={refetch} variant="outline">
            <RefreshCw className="h-4 w-4 mr-2" />
            Retry
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="p-6 space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold">Triggered Data</h1>
          <p className="text-muted-foreground">
            Symbols with trigger changes - {dashboardData?.latest_date}
          </p>
        </div>
        <div className="flex items-center gap-4">
          <SearchBar
            placeholder="Search triggered symbols..."
            value={searchTerm}
            onChange={setSearchTerm}
          />
          <Button
            onClick={async () => {
              try {
                const response = await fetch('http://localhost:8000/api/files/export-triggered-zip/', {
                  method: 'GET',
                });
                if (!response.ok) throw new Error('Failed to export zip');
                const blob = await response.blob();
                const link = document.createElement('a');
                link.href = window.URL.createObjectURL(blob);
                link.download = 'triggered_data.zip';
                document.body.appendChild(link);
                link.click();
                document.body.removeChild(link);
              } catch (err) {
                alert('Error exporting triggered data zip.');
              }
            }}
            variant="outline"
            size="sm"
          >
            Export Triggered Data (ZIP)
          </Button>
          <Button onClick={refetch} variant="outline" size="sm">
            <RefreshCw className="h-4 w-4 mr-2" />
            Refresh
          </Button>
        </div>
      </div>

      <TriggerFilter
        selectedDays={selectedDays}
        onDaysChange={setSelectedDays}
        triggerCounts={triggerCounts}
        onExportTrigger={handleExportTrigger}
      />

      <DataTable
        title="Symbols with Trigger Changes"
        data={triggeredData}
        showTriggerChange={true}
        onSymbolClick={handleSymbolClick}
        icon={<Zap className="h-5 w-5 text-yellow-500" />}
      />

      {triggeredData.length === 0 && !loading && (
        <div className="text-center py-12">
          <Zap className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
          <h3 className="text-lg font-medium mb-2">No Trigger Changes</h3>
          <p className="text-muted-foreground">
            No symbols have trigger changes for the selected period.
          </p>
        </div>
      )}
    </div>
  );
}
