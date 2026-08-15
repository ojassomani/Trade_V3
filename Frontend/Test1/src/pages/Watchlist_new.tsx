import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Loader2, RefreshCw, Heart } from "lucide-react";
import { Button } from "@/components/ui/button";
import { SearchBar } from "@/components/SearchBar";
import { DataTable } from "@/components/DataTable";
import { useDashboardData } from "@/hooks/useDashboardData";

export default function WatchlistPage() {
  const [searchTerm, setSearchTerm] = useState("");
  const navigate = useNavigate();
  const { dashboardData, loading, error, refetch } = useDashboardData();

  const handleSymbolClick = (symbol: string) => {
    navigate(`/symbol/${symbol}`);
  };

  // For now, showing all data as watchlist - you can modify this logic
  // to filter specific symbols based on your watchlist criteria
  const watchlistData = dashboardData?.all_data?.filter(row =>
    row.SYMBOL?.toLowerCase().includes(searchTerm.toLowerCase())
  ) || [];

  if (loading) {
    return (
      <div className="p-6 flex items-center justify-center min-h-96">
        <div className="flex items-center gap-2">
          <Loader2 className="h-6 w-6 animate-spin" />
          <span>Loading watchlist data...</span>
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
          <h1 className="text-3xl font-bold">My Watchlist</h1>
          <p className="text-muted-foreground">
            Your selected symbols - {dashboardData?.latest_date}
          </p>
        </div>
        <div className="flex items-center gap-4">
          <SearchBar
            placeholder="Search watchlist symbols..."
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
        title="Watchlist Symbols"
        data={watchlistData}
        showTriggerChange={false}
        onSymbolClick={handleSymbolClick}
        icon={<Heart className="h-5 w-5 text-red-500" />}
      />
    </div>
  );
}
