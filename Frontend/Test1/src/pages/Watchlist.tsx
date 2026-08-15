import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { Loader2, RefreshCw, Heart, Trash2, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { SearchBar } from "@/components/SearchBar";
import { DataTable } from "@/components/DataTable";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { useDashboardData } from "@/hooks/useDashboardData";
import { watchlistService } from "@/lib/api";
import { useToast } from "@/hooks/use-toast";

export default function WatchlistPage() {
  const [searchTerm, setSearchTerm] = useState("");
  const [watchlistSymbols, setWatchlistSymbols] = useState<string[]>([]);
  const navigate = useNavigate();
  const { dashboardData, loading, error, refetch } = useDashboardData();
  const { toast } = useToast();

  // Load watchlist on component mount and listen for changes
  useEffect(() => {
    setWatchlistSymbols(watchlistService.getWatchlist());
    
    // Listen for storage changes (when symbols are added/removed from other pages)
    const handleStorageChange = () => {
      setWatchlistSymbols(watchlistService.getWatchlist());
    };
    
    window.addEventListener('storage', handleStorageChange);
    return () => window.removeEventListener('storage', handleStorageChange);
  }, []);

  const handleSymbolClick = (symbol: string) => {
    navigate(`/symbol/${symbol}`);
  };

  const handleClearWatchlist = () => {
    watchlistService.clearWatchlist();
    setWatchlistSymbols([]);
    toast({
      title: "Watchlist Cleared",
      description: "All symbols have been removed from your watchlist.",
    });
  };

  // Filter dashboard data to only show symbols that are in the watchlist
  const watchlistData = dashboardData?.all_data?.filter(row => {
    const symbolInWatchlist = watchlistSymbols.includes(row.SYMBOL);
    const matchesSearch = row.SYMBOL?.toLowerCase().includes(searchTerm.toLowerCase());
    return symbolInWatchlist && matchesSearch;
  }) || [];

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
            Your selected symbols ({watchlistSymbols.length} symbols) - {dashboardData?.latest_date}
          </p>
        </div>
        <div className="flex items-center gap-4">
          {watchlistSymbols.length > 0 && (
            <SearchBar
              placeholder="Search watchlist symbols..."
              value={searchTerm}
              onChange={setSearchTerm}
            />
          )}
          <Button onClick={refetch} variant="outline" size="sm">
            <RefreshCw className="h-4 w-4 mr-2" />
            Refresh
          </Button>
          {watchlistSymbols.length > 0 && (
            <Button onClick={handleClearWatchlist} variant="outline" size="sm">
              <Trash2 className="h-4 w-4 mr-2" />
              Clear All
            </Button>
          )}
        </div>
      </div>

      {watchlistSymbols.length === 0 ? (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Heart className="h-5 w-5 text-red-500" />
              Your Watchlist is Empty
            </CardTitle>
            <CardDescription>
              Add symbols to your watchlist to track them here
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="text-center py-8">
              <Heart className="mx-auto h-12 w-12 text-muted-foreground mb-4" />
              <h3 className="text-lg font-semibold mb-2">No symbols in watchlist</h3>
              <p className="text-muted-foreground mb-4">
                Start by browsing symbols and adding them to your watchlist using the heart icon
              </p>
              <div className="flex gap-3 justify-center">
                <Button onClick={() => navigate('/all-data')} variant="outline">
                  <Plus className="h-4 w-4 mr-2" />
                  Browse All Symbols
                </Button>
                <Button onClick={() => navigate('/triggered-data')}>
                  View Triggered Data
                </Button>
              </div>
            </div>
          </CardContent>
        </Card>
      ) : (
        <DataTable
          title={`Watchlist Symbols (${watchlistData.length})`}
          data={watchlistData}
          showTriggerChange={false}
          onSymbolClick={handleSymbolClick}
          icon={<Heart className="h-5 w-5 text-red-500" />}
        />
      )}
    </div>
  );
}
