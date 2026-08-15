import { useState, useEffect } from "react";
import { Heart, Plus, TrendingUp, TrendingDown, Star } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { SearchBar } from "@/components/SearchBar";
import { Link } from "react-router-dom";
import { marketAPI, MarketSymbol } from "@/lib/api";

export default function WatchlistPage() {
  const [searchTerm, setSearchTerm] = useState("");
  const [watchlistItems, setWatchlistItems] = useState<MarketSymbol[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchWatchlistData = async () => {
      setLoading(true);
      try {
        const data = await marketAPI.getWatchlistSymbols();
        setWatchlistItems(data);
      } catch (error) {
        console.error('Error fetching watchlist data:', error);
      } finally {
        setLoading(false);
      }
    };

    fetchWatchlistData();
  }, []);

  const filteredItems = watchlistItems.filter(item =>
    item.symbol.toLowerCase().includes(searchTerm.toLowerCase()) ||
    item.name.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const getChangeColor = (change: number) => {
    return change >= 0 ? "text-data-positive" : "text-data-negative";
  };

  const totalValue = watchlistItems.reduce((sum, item) => sum + item.price, 0);
  const totalChange = watchlistItems.reduce((sum, item) => sum + item.change, 0);

  if (loading) {
    return (
      <div className="p-6 flex items-center justify-center min-h-96">
        <div className="text-center">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary mx-auto"></div>
          <p className="mt-2 text-muted-foreground">Loading watchlist...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="p-6 space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold">My Watchlist</h1>
          <p className="text-muted-foreground">Track your favorite symbols and investments</p>
        </div>
        <div className="flex items-center gap-4">
          <SearchBar
            placeholder="Search watchlist..."
            value={searchTerm}
            onChange={setSearchTerm}
          />
          <Button className="flex items-center gap-2">
            <Plus className="h-4 w-4" />
            Add Symbol
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Items</CardTitle>
            <Heart className="h-4 w-4 text-destructive" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{watchlistItems.length}</div>
            <p className="text-xs text-muted-foreground">
              symbols in watchlist
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Active Alerts</CardTitle>
            <Star className="h-4 w-4 text-warning" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">0</div>
            <p className="text-xs text-muted-foreground">
              price alerts set
            </p>
          </CardContent>
        </Card>
        
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Portfolio Value</CardTitle>
            <TrendingUp className="h-4 w-4 text-success" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">${totalValue.toLocaleString()}</div>
            <p className="text-xs text-muted-foreground">
              combined value
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Daily Change</CardTitle>
            {totalChange >= 0 ? (
              <TrendingUp className="h-4 w-4 text-data-positive" />
            ) : (
              <TrendingDown className="h-4 w-4 text-data-negative" />
            )}
          </CardHeader>
          <CardContent>
            <div className={`text-2xl font-bold ${getChangeColor(totalChange)}`}>
              {totalChange >= 0 ? "+" : ""}{totalChange.toFixed(2)}
            </div>
            <p className="text-xs text-muted-foreground">
              total change today
            </p>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Watchlist Items</CardTitle>
          <CardDescription>
            Your tracked symbols with real-time price updates
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="space-y-3">
            {filteredItems.map((item) => (
              <div key={item.id} className="flex items-center justify-between p-4 bg-card border border-border rounded-lg hover:bg-muted/50 transition-colors">
                <div className="flex items-center gap-4">
                  <div>
                    <Link 
                      to={`/symbol/${item.symbol}`}
                      className="font-medium text-lg hover:text-primary transition-colors"
                    >
                      {item.symbol}
                    </Link>
                    <p className="text-sm text-muted-foreground">{item.name}</p>
                  </div>
                </div>
                
                <div className="text-center">
                  <p className="font-medium text-lg">${item.price.toFixed(2)}</p>
                  <div className="flex items-center gap-1">
                    {item.change >= 0 ? (
                      <TrendingUp className="h-3 w-3 text-data-positive" />
                    ) : (
                      <TrendingDown className="h-3 w-3 text-data-negative" />
                    )}
                    <span className={`text-sm ${getChangeColor(item.change)}`}>
                      {item.change >= 0 ? "+" : ""}{item.change.toFixed(2)} ({item.changePercent.toFixed(2)}%)
                    </span>
                  </div>
                </div>

                <div className="text-right">
                  <Badge variant="outline">{item.volume}</Badge>
                  <p className="text-xs text-muted-foreground mt-1">{item.lastUpdate}</p>
                </div>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}