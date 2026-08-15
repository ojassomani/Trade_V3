import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Loader2, RefreshCw, Download, Database, TrendingUp, TrendingDown, BarChart3 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { SearchBar } from "@/components/SearchBar";
import { DataTable } from "@/components/DataTable";
import { useDashboardData } from "@/hooks/useDashboardData";

export default function AllDataPage() {
  const [searchTerm, setSearchTerm] = useState("");
  const [exporting, setExporting] = useState(false);
  const navigate = useNavigate();
  const { dashboardData, loading, error, refetch } = useDashboardData();

  const handleSymbolClick = (symbol: string) => {
    navigate(`/symbol/${symbol}`);
  };

  const handleExport = async () => {
    try {
      setExporting(true);
      console.log('Starting export...');
      
      const response = await fetch('http://localhost:8000/api/files/export-latest/');
      console.log('Response status:', response.status);
      console.log('Response headers:', response.headers);
      
      if (!response.ok) {
        const errorData = await response.json().catch(() => ({ error: 'Unknown error' }));
        console.error('Export error:', errorData);
        throw new Error(errorData.error || `Server error: ${response.status}`);
      }
      
      const contentType = response.headers.get('content-type');
      if (!contentType?.includes('text/csv') && !contentType?.includes('application/octet-stream')) {
        throw new Error('Invalid response format - expected CSV file');
      }
      
      const blob = await response.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `market_data_${dashboardData?.latest_date || 'latest'}.csv`;
      document.body.appendChild(a);
      a.click();
      window.URL.revokeObjectURL(url);
      a.remove();
      
      console.log('Export completed successfully');
    } catch (error) {
      console.error('Export error:', error);
      const errorMessage = error instanceof Error ? error.message : 'Unknown error occurred';
      alert(`Failed to export data: ${errorMessage}\n\nPlease check:\n1. Backend server is running\n2. Data file exists in correct location\n3. Browser console for more details`);
    } finally {
      setExporting(false);
    }
  };

  const filteredData = dashboardData?.all_data?.filter(row =>
    row.SYMBOL?.toLowerCase().includes(searchTerm.toLowerCase())
  ) || [];

  // Calculate stats
  const buyCount = dashboardData?.all_data?.filter(r => r.Trigger_10Days_today === 'buy').length || 0;
  const sellCount = dashboardData?.all_data?.filter(r => r.Trigger_10Days_today === 'sell').length || 0;
  const totalCount = dashboardData?.all_data?.length || 0;

  if (loading) {
    return (
      <div className="p-6 flex items-center justify-center min-h-96">
        <div className="flex flex-col items-center gap-4">
          <div className="relative">
            <div className="w-16 h-16 border-4 border-primary/20 rounded-full"></div>
            <div className="w-16 h-16 border-4 border-primary border-t-transparent rounded-full animate-spin absolute top-0 left-0"></div>
          </div>
          <span className="text-muted-foreground">Loading market data...</span>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="p-6">
        <div className="text-center py-12">
          <div className="w-16 h-16 mx-auto mb-4 rounded-full bg-destructive/10 flex items-center justify-center">
            <Database className="w-8 h-8 text-destructive" />
          </div>
          <p className="text-destructive mb-4 font-medium">Error: {error}</p>
          <Button onClick={refetch} variant="outline" className="gap-2">
            <RefreshCw className="h-4 w-4" />
            Retry
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="p-6 space-y-6">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight gradient-text">All Market Data</h1>
          <p className="text-muted-foreground mt-1">
            Complete combined dashboard • {dashboardData?.latest_date}
          </p>
        </div>
        <div className="flex items-center gap-3">
          <SearchBar
            placeholder="Search symbols..."
            value={searchTerm}
            onChange={setSearchTerm}
            className="w-64"
          />
          <Button
            onClick={handleExport}
            variant="outline"
            size="sm"
            disabled={exporting || loading}
            className="gap-2 border-border/50 hover:bg-primary/10 hover:text-primary hover:border-primary/50"
          >
            <Download className="h-4 w-4" />
            {exporting ? 'Exporting...' : 'Export'}
          </Button>
          <Button onClick={refetch} variant="outline" size="sm" className="gap-2 border-border/50">
            <RefreshCw className="h-4 w-4" />
            Refresh
          </Button>
        </div>
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Card className="card-hover border-border/50 bg-card/50 backdrop-blur-sm">
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs uppercase tracking-wider text-muted-foreground font-medium">Total Symbols</p>
                <p className="text-2xl font-bold mt-1">{totalCount.toLocaleString()}</p>
              </div>
              <div className="p-3 rounded-xl bg-primary/10">
                <Database className="w-6 h-6 text-primary" />
              </div>
            </div>
          </CardContent>
        </Card>
        
        <Card className="card-hover border-border/50 bg-card/50 backdrop-blur-sm">
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs uppercase tracking-wider text-muted-foreground font-medium">Buy Signals (10D)</p>
                <p className="text-2xl font-bold mt-1 text-emerald-400">{buyCount.toLocaleString()}</p>
              </div>
              <div className="p-3 rounded-xl bg-emerald-500/10">
                <TrendingUp className="w-6 h-6 text-emerald-400" />
              </div>
            </div>
          </CardContent>
        </Card>
        
        <Card className="card-hover border-border/50 bg-card/50 backdrop-blur-sm">
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs uppercase tracking-wider text-muted-foreground font-medium">Sell Signals (10D)</p>
                <p className="text-2xl font-bold mt-1 text-rose-400">{sellCount.toLocaleString()}</p>
              </div>
              <div className="p-3 rounded-xl bg-rose-500/10">
                <TrendingDown className="w-6 h-6 text-rose-400" />
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Data Table */}
      <DataTable
        title="All Symbols"
        data={filteredData}
        showTriggerChange={false}
        onSymbolClick={handleSymbolClick}
        icon={<BarChart3 className="h-5 w-5" />}
      />
    </div>
  );
}