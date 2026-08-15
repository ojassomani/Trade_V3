import { useState, useEffect, useMemo } from "react";
import { useParams } from "react-router-dom";
import { ArrowLeft, TrendingUp, TrendingDown, Activity, DollarSign, Volume, BarChart3, Heart, HeartOff, Target, Loader2, AlertTriangle, Calendar, ChartLine, Newspaper, Info, CalendarDays } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, AreaChart, Area } from "recharts";
import { Link } from "react-router-dom";
import { marketAPI, MarketSymbol, ChartDataPoint, watchlistService, SymbolApiResponse, SymbolLatestData } from "@/lib/api";
import { useToast } from "@/hooks/use-toast";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export default function SymbolDetailPage() {
  const { symbol } = useParams();
  const [timeframe, setTimeframe] = useState("1M");
  const [symbolData, setSymbolData] = useState<MarketSymbol | null>(null);
  const [chartData, setChartData] = useState<ChartDataPoint[]>([]);
  const [realSymbolData, setRealSymbolData] = useState<SymbolApiResponse | null>(null);
  const [latestData, setLatestData] = useState<SymbolLatestData | null>(null);
  const [loading, setLoading] = useState(true);
  const [isInWatchlist, setIsInWatchlist] = useState(false);
  const [visibleLines, setVisibleLines] = useState({
    price: true,
    ema_10: true,
    ema_25: true,
    ema_50: false,
    ema_100: false
  });
  const [customStartDate, setCustomStartDate] = useState("");
  const [customEndDate, setCustomEndDate] = useState("");
  const [showCustomDatePicker, setShowCustomDatePicker] = useState(false);
  const { toast } = useToast();

  // Filter chart data based on timeframe or custom date range
  const filteredChartData = useMemo(() => {
    if (!chartData || chartData.length === 0) return [];
    
    // Handle custom date range
    if (timeframe === 'Custom' && customStartDate && customEndDate) {
      const startDate = new Date(customStartDate);
      const endDate = new Date(customEndDate);
      return chartData.filter(item => {
        const itemDate = new Date(item.date);
        return itemDate >= startDate && itemDate <= endDate;
      });
    }
    
    const now = new Date();
    let daysToShow = 30; // default 1M
    
    switch (timeframe) {
      case '1D':
        daysToShow = 1;
        break;
      case '1W':
        daysToShow = 7;
        break;
      case '1M':
        daysToShow = 30;
        break;
      case '3M':
        daysToShow = 90;
        break;
      case '6M':
        daysToShow = 180;
        break;
      case '1Y':
        daysToShow = 365;
        break;
      case 'All':
        return chartData; // Return all data
      case 'Custom':
        return chartData; // Return all if custom dates not set
      default:
        daysToShow = 30;
    }
    
    // Get the last N days of data
    return chartData.slice(-daysToShow);
  }, [chartData, timeframe, customStartDate, customEndDate]);

  useEffect(() => {
    if (!symbol) return;

    const fetchSymbolData = async () => {
      setLoading(true);
      try {
        // Fetch real symbol data from our backend
        const realData = await marketAPI.getSymbolData(symbol);
        
        if (realData && realData.success) {
          setRealSymbolData(realData);
          setLatestData(realData.data!.latest_summary);
          
          // Convert to chart format
          const chartDataFromApi = marketAPI.getSymbolChartData(realData);
          setChartData(chartDataFromApi);
        }
        
        // Also fetch mock data for compatibility
        const [data, chart] = await Promise.all([
          marketAPI.getSymbol(symbol),
          marketAPI.getChartData(symbol, timeframe)
        ]);
        
        setSymbolData(data);
        // Only use mock chart data if we don't have real data
        if (!realData || !realData.success) {
          setChartData(chart);
        }
        
        setIsInWatchlist(watchlistService.isInWatchlist(symbol));
      } catch (error) {
        console.error('Error fetching symbol data:', error);
        // Fallback to mock data
        try {
          const [data, chart] = await Promise.all([
            marketAPI.getSymbol(symbol),
            marketAPI.getChartData(symbol, timeframe)
          ]);
          setSymbolData(data);
          setChartData(chart);
        } catch (fallbackError) {
          console.error('Fallback error:', fallbackError);
        }
      } finally {
        setLoading(false);
      }
    };

    fetchSymbolData();
  }, [symbol]); // Remove timeframe dependency to avoid re-fetching

  const toggleWatchlist = () => {
    if (!symbol) return;

    if (isInWatchlist) {
      watchlistService.removeFromWatchlist(symbol);
      setIsInWatchlist(false);
      toast({
        title: "Removed from Watchlist",
        description: `${symbol} has been removed from your watchlist.`,
      });
    } else {
      watchlistService.addToWatchlist(symbol);
      setIsInWatchlist(true);
      toast({
        title: "Added to Watchlist",
        description: `${symbol} has been added to your watchlist.`,
      });
    }
    
    // Trigger a storage event to update other components
    window.dispatchEvent(new Event('storage'));
  };

  if (loading) {
    return (
      <div className="p-6 flex items-center justify-center min-h-96">
        <div className="flex flex-col items-center gap-4">
          <div className="relative">
            <div className="w-16 h-16 border-4 border-primary/20 rounded-full"></div>
            <div className="w-16 h-16 border-4 border-primary border-t-transparent rounded-full animate-spin absolute top-0 left-0"></div>
          </div>
          <span className="text-muted-foreground">Loading {symbol} data...</span>
        </div>
      </div>
    );
  }

  if (!symbol || (!realSymbolData || !realSymbolData.success)) {
    return (
      <div className="p-6">
        <Card className="border-border/50">
          <CardContent className="p-12 text-center">
            <div className="w-16 h-16 mx-auto mb-4 rounded-full bg-destructive/10 flex items-center justify-center">
              <AlertTriangle className="w-8 h-8 text-destructive" />
            </div>
            <h2 className="text-2xl font-bold mb-2">Symbol Not Found</h2>
            <p className="text-muted-foreground mb-6">
              The symbol "{symbol}" was not found in our database.
            </p>
            <Link to="/all-data">
              <Button className="gap-2">
                <ArrowLeft className="h-4 w-4" />
                Back to All Data
              </Button>
            </Link>
          </CardContent>
        </Card>
      </div>
    );
  }

  const getChangeColor = (change: number) => {
    return change >= 0 ? "text-data-positive" : "text-data-negative";
  };

  return (
    <div className="p-6 space-y-6 animate-fadeIn">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center gap-4">
        <Link to="/all-data">
          <Button variant="outline" size="sm" className="gap-2 border-border/50">
            <ArrowLeft className="h-4 w-4" />
            Back
          </Button>
        </Link>
        
        <div className="flex-1">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-xl bg-primary/10">
              <ChartLine className="h-6 w-6 text-primary" />
            </div>
            <div>
              <h1 className="text-3xl font-bold tracking-tight">{realSymbolData?.data?.symbol || symbol}</h1>
              <p className="text-muted-foreground">{symbolData?.name || `${symbol} Stock Details`}</p>
            </div>
          </div>
        </div>
        
        <div className="flex items-center gap-3">
          <Button
            variant={isInWatchlist ? "default" : "outline"}
            onClick={toggleWatchlist}
            className={`gap-2 ${isInWatchlist ? 'bg-rose-500 hover:bg-rose-600' : 'border-border/50'}`}
          >
            {isInWatchlist ? <Heart className="h-4 w-4 fill-current" /> : <HeartOff className="h-4 w-4" />}
            {isInWatchlist ? "In Watchlist" : "Add to Watchlist"}
          </Button>
          <Badge variant="secondary" className="px-3 py-1">{symbolData?.sector || "Stock"}</Badge>
        </div>
      </div>

      {/* Summary Cards - showing real data if available, otherwise mock data */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <Card className="card-hover border-border/50 bg-card/50 backdrop-blur-sm">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-xs uppercase tracking-wider text-muted-foreground font-medium">Latest Price</CardTitle>
            <div className="p-2 rounded-lg bg-primary/10">
              <DollarSign className="h-4 w-4 text-primary" />
            </div>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              ₹{latestData ? latestData.avg_price.toFixed(2) : symbolData?.price.toFixed(2)}
            </div>
            <p className="text-xs text-muted-foreground mt-1">
              {latestData ? `Close: ₹${latestData.close_price.toFixed(2)}` : `${symbolData?.changePercent.toFixed(2)}%`}
            </p>
          </CardContent>
        </Card>

        <Card className="card-hover border-border/50 bg-card/50 backdrop-blur-sm">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-xs uppercase tracking-wider text-muted-foreground font-medium">Volume</CardTitle>
            <div className="p-2 rounded-lg bg-amber-500/10">
              <BarChart3 className="h-4 w-4 text-amber-400" />
            </div>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {latestData?.volume ? (latestData.volume / 1000).toFixed(1) + "K" : symbolData?.volume}
            </div>
            <p className="text-xs text-muted-foreground mt-1">
              {latestData?.turnover ? `Turnover: ₹${latestData.turnover.toFixed(2)}L` : "Trading volume"}
            </p>
          </CardContent>
        </Card>
        
        <Card className="card-hover border-border/50 bg-card/50 backdrop-blur-sm">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-xs uppercase tracking-wider text-muted-foreground font-medium">Signal 1.00</CardTitle>
            <div className="p-2 rounded-lg bg-cyan-500/10">
              <Target className="h-4 w-4 text-cyan-400" />
            </div>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              ₹{latestData ? latestData.ema_10days.toFixed(2) : "N/A"}
            </div>
            <div className="flex items-center gap-1.5 mt-1">
              {latestData?.trigger_10days === "buy" ? (
                <Badge className="bg-emerald-500/20 text-emerald-400 border-0 text-xs">
                  <TrendingUp className="h-3 w-3 mr-1" />
                  BUY
                </Badge>
              ) : latestData?.trigger_10days === "sell" ? (
                <Badge className="bg-rose-500/20 text-rose-400 border-0 text-xs">
                  <TrendingDown className="h-3 w-3 mr-1" />
                  SELL
                </Badge>
              ) : <span className="text-xs text-muted-foreground">N/A</span>}
            </div>
          </CardContent>
        </Card>

        <Card className="card-hover border-border/50 bg-card/50 backdrop-blur-sm">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-xs uppercase tracking-wider text-muted-foreground font-medium">Signal 2.50</CardTitle>
            <div className="p-2 rounded-lg bg-purple-500/10">
              <Target className="h-4 w-4 text-purple-400" />
            </div>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              ₹{latestData ? latestData.ema_25days.toFixed(2) : "N/A"}
            </div>
            <div className="flex items-center gap-1.5 mt-1">
              {latestData?.trigger_25days === "buy" ? (
                <Badge className="bg-emerald-500/20 text-emerald-400 border-0 text-xs">
                  <TrendingUp className="h-3 w-3 mr-1" />
                  BUY
                </Badge>
              ) : latestData?.trigger_25days === "sell" ? (
                <Badge className="bg-rose-500/20 text-rose-400 border-0 text-xs">
                  <TrendingDown className="h-3 w-3 mr-1" />
                  SELL
                </Badge>
              ) : <span className="text-xs text-muted-foreground">N/A</span>}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Additional EMA Summary Cards */}
      {latestData && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <Card className="card-hover border-border/50 bg-card/50 backdrop-blur-sm">
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-xs uppercase tracking-wider text-muted-foreground font-medium">Signal 5.00</CardTitle>
              <div className="p-2 rounded-lg bg-orange-500/10">
                <Target className="h-4 w-4 text-orange-400" />
              </div>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">₹{latestData.ema_50days.toFixed(2)}</div>
              <div className="flex items-center gap-1.5 mt-1">
                {latestData.trigger_50days === "buy" ? (
                  <Badge className="bg-emerald-500/20 text-emerald-400 border-0 text-xs">
                    <TrendingUp className="h-3 w-3 mr-1" />
                    BUY
                  </Badge>
                ) : latestData.trigger_50days === "sell" ? (
                  <Badge className="bg-rose-500/20 text-rose-400 border-0 text-xs">
                    <TrendingDown className="h-3 w-3 mr-1" />
                    SELL
                  </Badge>
                ) : <span className="text-xs text-muted-foreground">N/A</span>}
              </div>
            </CardContent>
          </Card>

          <Card className="card-hover border-border/50 bg-card/50 backdrop-blur-sm">
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-xs uppercase tracking-wider text-muted-foreground font-medium">Signal 10.00</CardTitle>
              <div className="p-2 rounded-lg bg-rose-500/10">
                <Target className="h-4 w-4 text-rose-400" />
              </div>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">₹{latestData.ema_100days.toFixed(2)}</div>
              <div className="flex items-center gap-1.5 mt-1">
                {latestData.trigger_100days === "buy" ? (
                  <Badge className="bg-emerald-500/20 text-emerald-400 border-0 text-xs">
                    <TrendingUp className="h-3 w-3 mr-1" />
                    BUY
                  </Badge>
                ) : latestData.trigger_100days === "sell" ? (
                  <Badge className="bg-rose-500/20 text-rose-400 border-0 text-xs">
                    <TrendingDown className="h-3 w-3 mr-1" />
                    SELL
                  </Badge>
                ) : <span className="text-xs text-muted-foreground">N/A</span>}
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      <Card className="border-border/50 bg-card/50 backdrop-blur-sm">
        <CardHeader>
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-lg bg-primary/10">
                <ChartLine className="h-5 w-5 text-primary" />
              </div>
              <div>
                <CardTitle>Price & EMA Chart</CardTitle>
                <CardDescription>Average price with Exponential Moving Averages over time</CardDescription>
              </div>
            </div>
            <div className="flex flex-wrap gap-1.5 bg-muted/50 p-1 rounded-xl">
              {["1D", "1W", "1M", "3M", "6M", "1Y", "All"].map((period) => (
                <Button
                  key={period}
                  variant={timeframe === period ? "default" : "ghost"}
                  size="sm"
                  onClick={() => {
                    setTimeframe(period);
                    setShowCustomDatePicker(false);
                  }}
                  className={`rounded-lg ${timeframe === period ? '' : 'hover:bg-background/50'}`}
                >
                  {period}
                </Button>
              ))}
              <Button
                variant={timeframe === "Custom" ? "default" : "ghost"}
                size="sm"
                onClick={() => {
                  setTimeframe("Custom");
                  setShowCustomDatePicker(true);
                }}
                className={`rounded-lg flex items-center gap-1 ${timeframe === "Custom" ? '' : 'hover:bg-background/50'}`}
              >
                <CalendarDays className="h-3.5 w-3.5" />
                Custom
              </Button>
            </div>
          </div>
          
          {/* Custom Date Range Picker */}
          {showCustomDatePicker && (
            <div className="mt-4 p-4 rounded-lg bg-muted/30 border border-border/50">
              <div className="flex flex-wrap items-end gap-4">
                <div className="space-y-2">
                  <Label htmlFor="startDate" className="text-sm font-medium">Start Date</Label>
                  <Input
                    id="startDate"
                    type="date"
                    value={customStartDate}
                    onChange={(e) => setCustomStartDate(e.target.value)}
                    className="w-40"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="endDate" className="text-sm font-medium">End Date</Label>
                  <Input
                    id="endDate"
                    type="date"
                    value={customEndDate}
                    onChange={(e) => setCustomEndDate(e.target.value)}
                    className="w-40"
                  />
                </div>
                {customStartDate && customEndDate && (
                  <Badge variant="secondary" className="mb-1">
                    {filteredChartData.length} data points
                  </Badge>
                )}
              </div>
            </div>
          )}
          
          {/* EMA Toggle Controls */}
          <div className="mt-4 space-y-3">
            <div className="flex flex-wrap gap-2">
              <Button
                variant={visibleLines.price ? "default" : "outline"}
                size="sm"
                onClick={() => setVisibleLines(prev => ({ ...prev, price: !prev.price }))}
                className="flex items-center gap-2 rounded-lg"
              >
                <div className="w-3 h-0.5 bg-primary rounded-full"></div>
                Avg Price
              </Button>
              
              <Button
                variant={visibleLines.ema_10 ? "default" : "outline"}
                size="sm"
                onClick={() => setVisibleLines(prev => ({ ...prev, ema_10: !prev.ema_10 }))}
                className="flex items-center gap-2 rounded-lg"
              >
                <div className="w-3 h-0.5 bg-cyan-500 rounded-full"></div>
                Signal 1.00
              </Button>
              
              <Button
                variant={visibleLines.ema_25 ? "default" : "outline"}
                size="sm"
                onClick={() => setVisibleLines(prev => ({ ...prev, ema_25: !prev.ema_25 }))}
                className="flex items-center gap-2 rounded-lg"
              >
                <div className="w-3 h-0.5 bg-purple-500 rounded-full"></div>
                Signal 2.50
              </Button>
              
              <Button
                variant={visibleLines.ema_50 ? "default" : "outline"}
                size="sm"
                onClick={() => setVisibleLines(prev => ({ ...prev, ema_50: !prev.ema_50 }))}
                className="flex items-center gap-2 rounded-lg"
              >
                <div className="w-3 h-0.5 bg-orange-500 rounded-full"></div>
                Signal 5.00
              </Button>
              
              <Button
                variant={visibleLines.ema_100 ? "default" : "outline"}
                size="sm"
                onClick={() => setVisibleLines(prev => ({ ...prev, ema_100: !prev.ema_100 }))}
                className="flex items-center gap-2 rounded-lg"
              >
                <div className="w-3 h-0.5 bg-red-500 rounded-full"></div>
                Signal 10.00
              </Button>
            </div>
            
            {/* Legend */}
            <div className="flex flex-wrap gap-4 text-sm text-muted-foreground bg-muted/30 p-3 rounded-lg">
              {visibleLines.price && (
                <div className="flex items-center gap-2">
                  <div className="w-4 h-0.5 bg-primary rounded-full"></div>
                  <span>Average Price</span>
                </div>
              )}
              {visibleLines.ema_10 && (
                <div className="flex items-center gap-2">
                  <div className="w-4 h-0.5 bg-cyan-500 rounded-full"></div>
                  <span>Signal 1.00</span>
                </div>
              )}
              {visibleLines.ema_25 && (
                <div className="flex items-center gap-2">
                  <div className="w-4 h-0.5 bg-purple-500 rounded-full"></div>
                  <span>Signal 2.50</span>
                </div>
              )}
              {visibleLines.ema_50 && (
                <div className="flex items-center gap-2">
                  <div className="w-4 h-0.5 bg-orange-500 rounded-full"></div>
                  <span>Signal 5.00</span>
                </div>
              )}
              {visibleLines.ema_100 && (
                <div className="flex items-center gap-2">
                  <div className="w-4 h-0.5 bg-red-500 rounded-full"></div>
                  <span>Signal 10.00</span>
                </div>
              )}
            </div>
          </div>
        </CardHeader>
        <CardContent>
          <div className="h-96">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={filteredChartData}>
                <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" opacity={0.5} />
                <XAxis 
                  dataKey="date" 
                  stroke="hsl(var(--muted-foreground))"
                  fontSize={11}
                  tickLine={false}
                  axisLine={false}
                />
                <YAxis 
                  stroke="hsl(var(--muted-foreground))"
                  fontSize={11}
                  tickLine={false}
                  axisLine={false}
                  domain={['dataMin - 5', 'dataMax + 5']}
                  tickFormatter={(value) => `₹${value.toFixed(0)}`}
                />
                <Tooltip 
                  contentStyle={{
                    backgroundColor: "hsl(var(--card))",
                    border: "1px solid hsl(var(--border))",
                    borderRadius: "12px",
                    boxShadow: "0 4px 12px rgba(0,0,0,0.3)"
                  }}
                  formatter={(value: any, name: string) => [
                    typeof value === 'number' ? `₹${value.toFixed(2)}` : value,
                    name
                  ]}
                  labelFormatter={(label) => `Date: ${label}`}
                />
                {/* Average Price Line */}
                {visibleLines.price && (
                  <Line 
                    type="monotone" 
                    dataKey="price" 
                    stroke="hsl(var(--primary))" 
                    strokeWidth={3}
                    dot={false}
                    name="Avg Price"
                  />
                )}
                {/* EMA Lines */}
                {realSymbolData && (
                  <>
                    {visibleLines.ema_10 && (
                      <Line 
                        type="monotone" 
                        dataKey="ema_10" 
                        stroke="#06b6d4" 
                        strokeWidth={2}
                        dot={false}
                        name="Signal 1.00"
                      />
                    )}
                    {visibleLines.ema_25 && (
                      <Line 
                        type="monotone" 
                        dataKey="ema_25" 
                        stroke="#8b5cf6" 
                        strokeWidth={2}
                        dot={false}
                        name="Signal 2.50"
                      />
                    )}
                    {visibleLines.ema_50 && (
                      <Line 
                        type="monotone" 
                        dataKey="ema_50" 
                        stroke="#f97316" 
                        strokeWidth={2}
                        dot={false}
                        name="Signal 5.00"
                      />
                    )}
                    {visibleLines.ema_100 && (
                      <Line 
                        type="monotone" 
                        dataKey="ema_100" 
                        stroke="#ef4444" 
                        strokeWidth={2}
                        dot={false}
                        name="Signal 10.00"
                      />
                    )}
                  </>
                )}
              </LineChart>
            </ResponsiveContainer>
          </div>
        </CardContent>
      </Card>

      <Tabs defaultValue="overview" className="space-y-4">
        <TabsList className="bg-muted/50 p-1 rounded-xl">
          <TabsTrigger value="overview" className="gap-2 rounded-lg data-[state=active]:bg-background data-[state=active]:shadow-sm">
            <Info className="h-4 w-4" />
            Overview
          </TabsTrigger>
          <TabsTrigger value="analytics" className="gap-2 rounded-lg data-[state=active]:bg-background data-[state=active]:shadow-sm">
            <Activity className="h-4 w-4" />
            Analytics
          </TabsTrigger>
          <TabsTrigger value="news" className="gap-2 rounded-lg data-[state=active]:bg-background data-[state=active]:shadow-sm">
            <Newspaper className="h-4 w-4" />
            News
          </TabsTrigger>
        </TabsList>
        
        <TabsContent value="overview">
          <Card className="border-border/50 bg-card/50 backdrop-blur-sm">
            <CardHeader>
              <CardTitle>Company Overview</CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-muted-foreground leading-relaxed">
                {symbolData?.description || `${symbol} is a stock symbol. Detailed information is available in the charts and technical analysis above.`}
              </p>
              
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mt-6">
                <div className="p-4 rounded-xl bg-muted/30">
                  <p className="text-xs uppercase tracking-wider text-muted-foreground font-medium">Sector</p>
                  <p className="font-semibold mt-1">{symbolData?.sector || "N/A"}</p>
                </div>
                <div className="p-4 rounded-xl bg-muted/30">
                  <p className="text-xs uppercase tracking-wider text-muted-foreground font-medium">Market Cap</p>
                  <p className="font-semibold mt-1">{symbolData?.marketCap || "N/A"}</p>
                </div>
                <div className="p-4 rounded-xl bg-muted/30">
                  <p className="text-xs uppercase tracking-wider text-muted-foreground font-medium">P/E Ratio</p>
                  <p className="font-semibold mt-1">{symbolData?.pe || "N/A"}</p>
                </div>
                <div className="p-4 rounded-xl bg-muted/30">
                  <p className="text-xs uppercase tracking-wider text-muted-foreground font-medium">Volume</p>
                  <p className="font-semibold mt-1">{symbolData?.volume || (latestData?.volume ? `${(latestData.volume / 1000).toFixed(1)}K` : "N/A")}</p>
                </div>
              </div>
            </CardContent>
          </Card>
        </TabsContent>
        
        <TabsContent value="analytics">
          <Card className="border-border/50 bg-card/50 backdrop-blur-sm">
            <CardHeader>
              <CardTitle>Technical Analytics</CardTitle>
              <CardDescription>EMA-based technical indicators from your data</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="space-y-4 p-4 rounded-xl bg-muted/20">
                  <h4 className="font-semibold flex items-center gap-2">
                    <Target className="h-4 w-4 text-primary" />
                    Signal Values
                  </h4>
                  <div className="space-y-3">
                    <div className="flex justify-between items-center p-2 rounded-lg hover:bg-muted/30 transition-colors">
                      <span className="text-muted-foreground">Signal 1.00</span>
                      <span className="font-semibold">₹{latestData?.ema_10days?.toFixed(2) || "N/A"}</span>
                    </div>
                    <div className="flex justify-between items-center p-2 rounded-lg hover:bg-muted/30 transition-colors">
                      <span className="text-muted-foreground">Signal 2.50</span>
                      <span className="font-semibold">₹{latestData?.ema_25days?.toFixed(2) || "N/A"}</span>
                    </div>
                    <div className="flex justify-between items-center p-2 rounded-lg hover:bg-muted/30 transition-colors">
                      <span className="text-muted-foreground">Signal 5.00</span>
                      <span className="font-semibold">₹{latestData?.ema_50days?.toFixed(2) || "N/A"}</span>
                    </div>
                    <div className="flex justify-between items-center p-2 rounded-lg hover:bg-muted/30 transition-colors">
                      <span className="text-muted-foreground">Signal 10.00</span>
                      <span className="font-semibold">₹{latestData?.ema_100days?.toFixed(2) || "N/A"}</span>
                    </div>
                  </div>
                </div>
                
                <div className="space-y-4 p-4 rounded-xl bg-muted/20">
                  <h4 className="font-semibold flex items-center gap-2">
                    <Activity className="h-4 w-4 text-primary" />
                    Trading Signals
                  </h4>
                  <div className="space-y-3">
                    <div className="flex justify-between items-center p-2 rounded-lg hover:bg-muted/30 transition-colors">
                      <span className="text-muted-foreground">Signal 1.00</span>
                      <Badge className={latestData?.trigger_10days === "buy" ? "bg-emerald-500/20 text-emerald-400 border-0" : latestData?.trigger_10days === "sell" ? "bg-rose-500/20 text-rose-400 border-0" : "bg-muted text-muted-foreground border-0"}>
                        {latestData?.trigger_10days?.toUpperCase() || "N/A"}
                      </Badge>
                    </div>
                    <div className="flex justify-between items-center p-2 rounded-lg hover:bg-muted/30 transition-colors">
                      <span className="text-muted-foreground">Signal 2.50</span>
                      <Badge className={latestData?.trigger_25days === "buy" ? "bg-emerald-500/20 text-emerald-400 border-0" : latestData?.trigger_25days === "sell" ? "bg-rose-500/20 text-rose-400 border-0" : "bg-muted text-muted-foreground border-0"}>
                        {latestData?.trigger_25days?.toUpperCase() || "N/A"}
                      </Badge>
                    </div>
                    <div className="flex justify-between items-center p-2 rounded-lg hover:bg-muted/30 transition-colors">
                      <span className="text-muted-foreground">Signal 5.00</span>
                      <Badge className={latestData?.trigger_50days === "buy" ? "bg-emerald-500/20 text-emerald-400 border-0" : latestData?.trigger_50days === "sell" ? "bg-rose-500/20 text-rose-400 border-0" : "bg-muted text-muted-foreground border-0"}>
                        {latestData?.trigger_50days?.toUpperCase() || "N/A"}
                      </Badge>
                    </div>
                    <div className="flex justify-between items-center p-2 rounded-lg hover:bg-muted/30 transition-colors">
                      <span className="text-muted-foreground">Signal 10.00</span>
                      <Badge className={latestData?.trigger_100days === "buy" ? "bg-emerald-500/20 text-emerald-400 border-0" : latestData?.trigger_100days === "sell" ? "bg-rose-500/20 text-rose-400 border-0" : "bg-muted text-muted-foreground border-0"}>
                        {latestData?.trigger_100days?.toUpperCase() || "N/A"}
                      </Badge>
                    </div>
                  </div>
                </div>
              </div>
              
              {/* Price Information */}
              <div className="mt-6 pt-6 border-t border-border/50">
                <h4 className="font-semibold mb-4 flex items-center gap-2">
                  <DollarSign className="h-4 w-4 text-primary" />
                  Price Information
                </h4>
                <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                  <div className="p-4 rounded-xl bg-muted/30">
                    <p className="text-xs uppercase tracking-wider text-muted-foreground font-medium">Close Price</p>
                    <p className="font-bold text-lg mt-1">₹{latestData?.close_price?.toFixed(2) || "N/A"}</p>
                  </div>
                  <div className="p-4 rounded-xl bg-muted/30">
                    <p className="text-xs uppercase tracking-wider text-muted-foreground font-medium">Avg Price</p>
                    <p className="font-bold text-lg mt-1">₹{latestData?.avg_price?.toFixed(2) || "N/A"}</p>
                  </div>
                  <div className="p-4 rounded-xl bg-muted/30">
                    <p className="text-xs uppercase tracking-wider text-muted-foreground font-medium">Volume</p>
                    <p className="font-bold text-lg mt-1">{latestData?.volume ? (latestData.volume / 1000).toFixed(1) + "K" : "N/A"}</p>
                  </div>
                  <div className="p-4 rounded-xl bg-muted/30">
                    <p className="text-xs uppercase tracking-wider text-muted-foreground font-medium">Turnover</p>
                    <p className="font-bold text-lg mt-1">₹{latestData?.turnover?.toFixed(2) || "N/A"}L</p>
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>
        </TabsContent>
        
        <TabsContent value="news">
          <Card className="border-border/50 bg-card/50 backdrop-blur-sm">
            <CardHeader>
              <CardTitle>Latest News</CardTitle>
              <CardDescription>Recent news and updates about {symbolData?.name || symbol}</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                <div className="p-4 rounded-xl bg-primary/5 border-l-4 border-primary">
                  <h4 className="font-semibold">Quarterly Earnings Report Released</h4>
                  <p className="text-xs text-muted-foreground mt-1">2 hours ago</p>
                  <p className="text-sm mt-2 text-muted-foreground">Company reports strong quarterly performance with revenue growth...</p>
                </div>
                <div className="p-4 rounded-xl bg-muted/20 border-l-4 border-border">
                  <h4 className="font-semibold">Analyst Upgrades Price Target</h4>
                  <p className="text-xs text-muted-foreground mt-1">1 day ago</p>
                  <p className="text-sm mt-2 text-muted-foreground">Leading investment firm raises price target citing strong fundamentals...</p>
                </div>
                <div className="p-4 rounded-xl bg-muted/20 border-l-4 border-border">
                  <h4 className="font-semibold">New Product Launch Announcement</h4>
                  <p className="text-xs text-muted-foreground mt-1">3 days ago</p>
                  <p className="text-sm mt-2 text-muted-foreground">Company announces innovative product line expected to drive growth...</p>
                </div>
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
