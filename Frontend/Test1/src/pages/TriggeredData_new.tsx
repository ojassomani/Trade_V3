import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Loader2, RefreshCw, Zap } from "lucide-react";
import { Button } from "@/components/ui/button";
import { SearchBar } from "@/components/SearchBar";
import { DataTable } from "@/components/DataTable";
import { useDashboardData } from "@/hooks/useDashboardData";

export default function TriggeredDataPage() {
  const [searchTerm, setSearchTerm] = useState("");
  const navigate = useNavigate();
  const { dashboardData, loading, error, refetch } = useDashboardData();

  const handleSymbolClick = (symbol: string) => {
    navigate(`/symbol/${symbol}`);
  };

  // Filter for symbols that have trigger changes
  const triggeredData = dashboardData?.all_data?.filter(row => {
    // Check if symbol matches search term
    const matchesSearch = !searchTerm || 
      row.SYMBOL?.toLowerCase().includes(searchTerm.toLowerCase());
    
    // Check if there are any trigger changes (you can customize this logic)
    const hasTriggerChange = row.Trigger_14Days_prev !== row.Trigger_14Days_today ||
                            row.Trigger_30Days_prev !== row.Trigger_30Days_today ||
                            row.Trigger_50Days_prev !== row.Trigger_50Days_today;
    
    return matchesSearch && hasTriggerChange;
  }) || [];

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
          <Button onClick={refetch} variant="outline" size="sm">
            <RefreshCw className="h-4 w-4 mr-2" />
            Refresh
          </Button>
        </div>
      </div>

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
