import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Loader2, RefreshCw, Zap, TrendingUp, TrendingDown, AlertTriangle, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { SearchBar } from "@/components/SearchBar";
import { DataTable } from "@/components/DataTable";
import { TriggerFilter } from "@/components/TriggerFilter";
import { useDashboardData } from "@/hooks/useDashboardData";

export default function TriggeredDataStrategyPage() {
  const [searchTerm, setSearchTerm] = useState("");
  const [selectedDays, setSelectedDays] = useState<string[]>([]);
  const navigate = useNavigate();
  const { dashboardData, loading, error, refetch } = useDashboardData();

  const handleSymbolClick = (symbol: string) => {
    navigate(`/symbol/${symbol}`);
  };

  // Export Trigger_XDays file for latest date from Trigger_XDays folder
  const handleExportTrigger = async (days: string) => {
    try {
      const response = await fetch(`http://localhost:8000/api/files/export-trigger-strategy/${days}/`);
      if (!response.ok) throw new Error(`HTTP error! status: ${response.status}`);
      const result = await response.json();
      if (result.success && result.data) {
        const csvContent = convertToCSV(result.data);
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
          alert(`Successfully exported ${result.count} records to ${result.filename}`);
        }
      } else {
        alert(`Export failed: ${result.error}`);
      }
    } catch (error) {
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
        if (value === null || value === undefined) return '';
        if (typeof value === 'string' && (value.includes(',') || value.includes('"')))
          return `"${value.replace(/"/g, '""')}"`;
        return value;
      }).join(',')
    );
    return [csvHeaders, ...csvRows].join('\n');
  };

  // Filter for symbols that have trigger changes
  const triggeredData = dashboardData?.triggered_data?.filter(row => {
    const matchesSearch = !searchTerm || row.SYMBOL?.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesDayFilter = selectedDays.length === 0 || selectedDays.some(day => {
      const prevTrigger = row[`Trigger_${day}Days_prev`];
      const todayTrigger = row[`Trigger_${day}Days_today`];
      return prevTrigger && todayTrigger && prevTrigger !== todayTrigger;
    });
    return matchesSearch && matchesDayFilter;
  }) || [];

  const triggerCounts = { '10': 0, '25': 0, '50': 0, '100': 0 };
  dashboardData?.triggered_data?.forEach(row => {
    ['10', '25', '50', '100'].forEach(day => {
      const prevTrigger = row[`Trigger_${day}Days_prev`];
      const todayTrigger = row[`Trigger_${day}Days_today`];
      if (prevTrigger && todayTrigger && prevTrigger !== todayTrigger) {
        triggerCounts[day as keyof typeof triggerCounts]++;
      }
    });
  });

  // Count buy vs sell changes
  const buyChanges = triggeredData.filter(r => 
    r.Trigger_10Days_today === 'buy' || r.Trigger_25Days_today === 'buy'
  ).length;
  const sellChanges = triggeredData.filter(r => 
    r.Trigger_10Days_today === 'sell' || r.Trigger_25Days_today === 'sell'
  ).length;

  if (loading) {
    return (
      <div className="p-6 flex items-center justify-center min-h-96">
        <div className="flex flex-col items-center gap-4">
          <div className="relative">
            <div className="w-16 h-16 border-4 border-amber-500/20 rounded-full"></div>
            <div className="w-16 h-16 border-4 border-amber-500 border-t-transparent rounded-full animate-spin absolute top-0 left-0"></div>
          </div>
          <span className="text-muted-foreground">Scanning for trigger changes...</span>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="p-6">
        <div className="text-center py-12">
          <div className="w-16 h-16 mx-auto mb-4 rounded-full bg-destructive/10 flex items-center justify-center">
            <AlertTriangle className="w-8 h-8 text-destructive" />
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
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-xl bg-amber-500/10">
              <Zap className="h-6 w-6 text-amber-400" />
            </div>
            <div>
              <h1 className="text-3xl font-bold tracking-tight">Triggered Signals</h1>
              <p className="text-muted-foreground mt-0.5">
                Symbols with signal changes • {dashboardData?.latest_date}
              </p>
            </div>
          </div>
        </div>
        <div className="flex items-center gap-3">
          <SearchBar
            placeholder="Search triggered symbols..."
            value={searchTerm}
            onChange={setSearchTerm}
            className="w-64"
          />
          <Button onClick={refetch} variant="outline" size="sm" className="gap-2 border-border/50">
            <RefreshCw className="h-4 w-4" />
            Refresh
          </Button>
        </div>
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <Card className="card-hover border-border/50 bg-gradient-to-br from-amber-500/10 to-amber-500/5 border-amber-500/20">
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs uppercase tracking-wider text-amber-400/80 font-medium">Total Changes</p>
                <p className="text-2xl font-bold mt-1 text-amber-400">{triggeredData.length}</p>
              </div>
              <div className="p-3 rounded-xl bg-amber-500/20">
                <Sparkles className="w-6 h-6 text-amber-400" />
              </div>
            </div>
          </CardContent>
        </Card>
        
        <Card className="card-hover border-border/50 bg-card/50 backdrop-blur-sm">
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs uppercase tracking-wider text-muted-foreground font-medium">New Buy Signals</p>
                <p className="text-2xl font-bold mt-1 text-emerald-400">{buyChanges}</p>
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
                <p className="text-xs uppercase tracking-wider text-muted-foreground font-medium">New Sell Signals</p>
                <p className="text-2xl font-bold mt-1 text-rose-400">{sellChanges}</p>
              </div>
              <div className="p-3 rounded-xl bg-rose-500/10">
                <TrendingDown className="w-6 h-6 text-rose-400" />
              </div>
            </div>
          </CardContent>
        </Card>

        <Card className="card-hover border-border/50 bg-card/50 backdrop-blur-sm">
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs uppercase tracking-wider text-muted-foreground font-medium">10D Changes</p>
                <p className="text-2xl font-bold mt-1">{triggerCounts['10']}</p>
              </div>
              <div className="p-3 rounded-xl bg-primary/10">
                <Zap className="w-6 h-6 text-primary" />
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Filter */}
      <TriggerFilter
        selectedDays={selectedDays}
        onDaysChange={setSelectedDays}
        triggerCounts={triggerCounts}
        onExportTrigger={handleExportTrigger}
      />

      {/* Data Table */}
      <DataTable
        title="Triggered Symbols"
        data={triggeredData}
        showTriggerChange={true}
        onSymbolClick={handleSymbolClick}
        icon={<Zap className="h-5 w-5 text-amber-400" />}
      />

      {/* Empty State */}
      {triggeredData.length === 0 && !loading && (
        <Card className="border-dashed border-2 border-border/50 bg-card/30">
          <CardContent className="py-16">
            <div className="text-center">
              <div className="w-16 h-16 mx-auto mb-4 rounded-full bg-muted/50 flex items-center justify-center">
                <Zap className="w-8 h-8 text-muted-foreground/50" />
              </div>
              <h3 className="text-lg font-semibold mb-2">No Trigger Changes</h3>
              <p className="text-muted-foreground max-w-sm mx-auto">
                No symbols have trigger changes for the selected filters. Try adjusting your filter criteria.
              </p>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
