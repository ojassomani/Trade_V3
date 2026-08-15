import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Download, Search, RefreshCw, Plus, Trash2, AlertCircle, Star, TrendingUp, TrendingDown } from 'lucide-react';
import DashboardService, { WishlistService } from '@/services/dashboardService';

interface WishlistData {
  SYMBOL: string;
  DATE_prev?: string;
  DATE_today?: string;
  AVG_PRICE_prev?: number | string;
  AVG_PRICE_today?: number | string;
  EMA_10_prev?: number | string;
  EMA_10_today?: number | string;
  TRIGGER_10_prev?: string;
  TRIGGER_10_today?: string;
  EMA_25_prev?: number | string;
  EMA_25_today?: number | string;
  TRIGGER_25_prev?: string;
  TRIGGER_25_today?: string;
  [key: string]: any;
}

const WishlistDashboardNew: React.FC = () => {
  const navigate = useNavigate();
  const [wishlistSymbols, setWishlistSymbols] = useState<string[]>([]);
  const [dashboardData, setDashboardData] = useState<WishlistData[]>([]);
  const [triggerChangesData, setTriggerChangesData] = useState<WishlistData[]>([]);
  const [availableSymbols, setAvailableSymbols] = useState<string[]>([]);
  const [newSymbol, setNewSymbol] = useState('');
  const [searchTerm, setSearchTerm] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState('dashboard');

  const handleSymbolClick = (symbol: string) => {
    navigate(`/symbol/${symbol}`);
  };

  const fetchWishlist = async () => {
    try {
      const response = await WishlistService.getWishlist();
      if (response.success) {
        setWishlistSymbols(response.symbols || []);
      }
    } catch (err) {
      console.error('Failed to fetch wishlist:', err);
    }
  };

  const fetchAvailableSymbols = async () => {
    try {
      const response = await DashboardService.getAvailableSymbols();
      if (response.success) {
        setAvailableSymbols(response.symbols || []);
      }
    } catch (err) {
      console.error('Failed to fetch symbols:', err);
    }
  };

  const fetchDashboardData = async () => {
    setLoading(true);
    setError(null);
    try {
      const [dashboardResponse, triggerResponse] = await Promise.all([
        WishlistService.getWishlistDashboard(),
        WishlistService.getWishlistTriggerChanges()
      ]);

      if (dashboardResponse.success && dashboardResponse.data) {
        setDashboardData(dashboardResponse.data);
      }

      if (triggerResponse.success && triggerResponse.data) {
        setTriggerChangesData(triggerResponse.data);
      }
    } catch (err) {
      setError('Failed to fetch dashboard data');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchWishlist();
    fetchAvailableSymbols();
    fetchDashboardData();
  }, []);

  const handleAddSymbol = async () => {
    if (!newSymbol.trim()) return;

    const symbolsToAdd = newSymbol.toUpperCase().split(',').map(s => s.trim()).filter(s => s);
    
    try {
      const response = await WishlistService.addSymbols(symbolsToAdd);
      if (response.success) {
        setWishlistSymbols(response.symbols || []);
        setNewSymbol('');
        setSuccessMessage(`Added: ${symbolsToAdd.join(', ')}`);
        setTimeout(() => setSuccessMessage(null), 3000);
        fetchDashboardData();
      } else {
        setError(response.error || 'Failed to add symbols');
      }
    } catch (err) {
      setError('Failed to add symbols');
    }
  };

  const handleRemoveSymbol = async (symbol: string) => {
    try {
      const response = await WishlistService.removeSymbols([symbol]);
      if (response.success) {
        setWishlistSymbols(response.symbols || []);
        setSuccessMessage(`Removed: ${symbol}`);
        setTimeout(() => setSuccessMessage(null), 3000);
        fetchDashboardData();
      }
    } catch (err) {
      setError('Failed to remove symbol');
    }
  };

  const handleClearWishlist = async () => {
    if (!window.confirm('Are you sure you want to clear your entire wishlist?')) return;
    
    try {
      const response = await WishlistService.clearWishlist();
      if (response.success) {
        setWishlistSymbols([]);
        setDashboardData([]);
        setTriggerChangesData([]);
        setSuccessMessage('Wishlist cleared');
        setTimeout(() => setSuccessMessage(null), 3000);
      }
    } catch (err) {
      setError('Failed to clear wishlist');
    }
  };

  const filteredAvailableSymbols = availableSymbols.filter(s => 
    s.toLowerCase().includes(searchTerm.toLowerCase()) && !wishlistSymbols.includes(s)
  );

  const renderTriggerBadge = (trigger: string | null | undefined) => {
    if (!trigger || trigger === 'N/A') return <Badge variant="outline">N/A</Badge>;
    return trigger.toLowerCase() === 'buy' 
      ? <Badge className="bg-green-500 hover:bg-green-600">BUY</Badge>
      : <Badge className="bg-red-500 hover:bg-red-600">SELL</Badge>;
  };

  const formatPrice = (price: number | string | undefined) => {
    if (!price || price === 'N/A') return 'N/A';
    const num = typeof price === 'string' ? parseFloat(price) : price;
    return isNaN(num) ? 'N/A' : num.toFixed(2);
  };

  return (
    <div className="p-6 space-y-6">
      {/* Header */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div>
          <h1 className="text-3xl font-bold flex items-center gap-2">
            <Star className="h-8 w-8 text-yellow-500" />
            My Wishlist
          </h1>
          <p className="text-muted-foreground">Track your favorite stocks and their trading signals</p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" onClick={fetchDashboardData} disabled={loading}>
            <RefreshCw className={`h-4 w-4 mr-2 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </Button>
          <Button variant="destructive" onClick={handleClearWishlist} disabled={wishlistSymbols.length === 0}>
            <Trash2 className="h-4 w-4 mr-2" />
            Clear All
          </Button>
        </div>
      </div>

      {/* Messages */}
      {error && (
        <div className="bg-red-100 border border-red-400 text-red-700 px-4 py-3 rounded flex items-center gap-2">
          <AlertCircle className="h-4 w-4" />
          {error}
        </div>
      )}
      {successMessage && (
        <div className="bg-green-100 border border-green-400 text-green-700 px-4 py-3 rounded">
          {successMessage}
        </div>
      )}

      {/* Stats Cards */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Watchlist Size</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold flex items-center gap-2">
              <Star className="h-5 w-5 text-yellow-500" />
              {wishlistSymbols.length}
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Buy Signals</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-green-600 flex items-center gap-2">
              <TrendingUp className="h-5 w-5" />
              {dashboardData.filter(d => d.TRIGGER_10_today?.toLowerCase() === 'buy').length}
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Sell Signals</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-red-600 flex items-center gap-2">
              <TrendingDown className="h-5 w-5" />
              {dashboardData.filter(d => d.TRIGGER_10_today?.toLowerCase() === 'sell').length}
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Trigger Changes</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-orange-600 flex items-center gap-2">
              <AlertCircle className="h-5 w-5" />
              {triggerChangesData.length}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Add Symbol */}
      <Card>
        <CardHeader>
          <CardTitle>Add Symbols to Wishlist</CardTitle>
          <CardDescription>Enter symbol names separated by commas or search below</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex gap-2">
            <Input
              placeholder="Enter symbols (e.g., RELIANCE, TCS, INFY)"
              value={newSymbol}
              onChange={(e) => setNewSymbol(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && handleAddSymbol()}
              className="flex-1"
            />
            <Button onClick={handleAddSymbol}>
              <Plus className="h-4 w-4 mr-2" />
              Add
            </Button>
          </div>

          <div className="relative">
            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Search available symbols..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="pl-10"
            />
          </div>

          {searchTerm && (
            <div className="max-h-40 overflow-y-auto border rounded p-2">
              <div className="flex flex-wrap gap-1">
                {filteredAvailableSymbols.slice(0, 20).map(symbol => (
                  <Button
                    key={symbol}
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      setNewSymbol(newSymbol ? `${newSymbol}, ${symbol}` : symbol);
                    }}
                  >
                    {symbol}
                  </Button>
                ))}
                {filteredAvailableSymbols.length > 20 && (
                  <span className="text-sm text-muted-foreground py-1">
                    +{filteredAvailableSymbols.length - 20} more
                  </span>
                )}
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Current Wishlist */}
      {wishlistSymbols.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>Current Wishlist ({wishlistSymbols.length} symbols)</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex flex-wrap gap-2">
              {wishlistSymbols.map(symbol => (
                <Badge 
                  key={symbol} 
                  variant="secondary" 
                  className="text-sm py-1 px-3 flex items-center gap-2 cursor-pointer hover:bg-primary hover:text-primary-foreground"
                  onClick={() => handleSymbolClick(symbol)}
                >
                  {symbol}
                  <button 
                    onClick={() => handleRemoveSymbol(symbol)}
                    className="hover:text-red-500 transition-colors"
                  >
                    ×
                  </button>
                </Badge>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Dashboard Data */}
      <Tabs value={activeTab} onValueChange={setActiveTab}>
        <TabsList>
          <TabsTrigger value="dashboard">Dashboard ({dashboardData.length})</TabsTrigger>
          <TabsTrigger value="trigger_changes">Trigger Changes ({triggerChangesData.length})</TabsTrigger>
        </TabsList>

        <TabsContent value="dashboard">
          <Card>
            <CardContent className="p-0">
              {loading ? (
                <div className="flex items-center justify-center h-64">
                  <RefreshCw className="h-8 w-8 animate-spin text-muted-foreground" />
                </div>
              ) : dashboardData.length > 0 ? (
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead className="bg-muted/50">
                      <tr>
                        <th className="text-left p-4 font-medium">Symbol</th>
                        <th className="text-left p-4 font-medium">Date</th>
                        <th className="text-right p-4 font-medium">Avg Price</th>
                        <th className="text-center p-4 font-medium">10D Trigger</th>
                        <th className="text-center p-4 font-medium">25D Trigger</th>
                        <th className="text-center p-4 font-medium">Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {dashboardData.map((item, idx) => (
                        <tr key={idx} className="border-b hover:bg-muted/30">
                          <td className="p-4">
                            <button
                              onClick={() => handleSymbolClick(item.SYMBOL)}
                              className="font-medium text-blue-600 hover:text-blue-800 hover:underline"
                            >
                              {item.SYMBOL}
                            </button>
                          </td>
                          <td className="p-4 text-muted-foreground">{item.DATE_today}</td>
                          <td className="p-4 text-right">{formatPrice(item.AVG_PRICE_today)}</td>
                          <td className="p-4 text-center">{renderTriggerBadge(item.TRIGGER_10_today)}</td>
                          <td className="p-4 text-center">{renderTriggerBadge(item.TRIGGER_25_today)}</td>
                          <td className="p-4 text-center">
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => handleRemoveSymbol(item.SYMBOL)}
                            >
                              <Trash2 className="h-4 w-4 text-red-500" />
                            </Button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <div className="text-center py-12 text-muted-foreground">
                  {wishlistSymbols.length > 0 
                    ? 'Dashboard data not available. Run data processing to generate dashboard.'
                    : 'Add symbols to your wishlist to see the dashboard'
                  }
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="trigger_changes">
          <Card>
            <CardHeader>
              <CardTitle>Trigger Changes</CardTitle>
              <CardDescription>Stocks where triggers changed from previous day</CardDescription>
            </CardHeader>
            <CardContent className="p-0">
              {triggerChangesData.length > 0 ? (
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead className="bg-muted/50">
                      <tr>
                        <th className="text-left p-4 font-medium">Symbol</th>
                        <th className="text-center p-4 font-medium">10D Prev</th>
                        <th className="text-center p-4 font-medium">10D Today</th>
                        <th className="text-center p-4 font-medium">25D Prev</th>
                        <th className="text-center p-4 font-medium">25D Today</th>
                      </tr>
                    </thead>
                    <tbody>
                      {triggerChangesData.map((item, idx) => (
                        <tr key={idx} className="border-b hover:bg-muted/30">
                          <td className="p-4 font-medium">{item.SYMBOL}</td>
                          <td className="p-4 text-center">{renderTriggerBadge(item.TRIGGER_10_prev)}</td>
                          <td className="p-4 text-center">{renderTriggerBadge(item.TRIGGER_10_today)}</td>
                          <td className="p-4 text-center">{renderTriggerBadge(item.TRIGGER_25_prev)}</td>
                          <td className="p-4 text-center">{renderTriggerBadge(item.TRIGGER_25_today)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <div className="text-center py-12 text-muted-foreground">
                  No trigger changes in your wishlist stocks today
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
};

export default WishlistDashboardNew;
