import { useState, useEffect } from "react";
import { useParams } from "react-router-dom";
import { ArrowLeft, TrendingUp, TrendingDown, Activity, DollarSign, Volume, BarChart3, Heart, HeartOff, Target } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from "recharts";
import { Link } from "react-router-dom";
import { marketAPI, MarketSymbol, ChartDataPoint, watchlistService, SymbolApiResponse, SymbolLatestData } from "@/lib/api";
import { useToast } from "@/hooks/use-toast";

export default function SymbolDetailPage() {
  const { symbol } = useParams();
  const [timeframe, setTimeframe] = useState("1M");
  const [symbolData, setSymbolData] = useState<MarketSymbol | null>(null);
  const [chartData, setChartData] = useState<ChartDataPoint[]>([]);
  const [realSymbolData, setRealSymbolData] = useState<SymbolApiResponse | null>(null);
  const [latestData, setLatestData] = useState<SymbolLatestData | null>(null);
  const [loading, setLoading] = useState(true);
  const [isInWatchlist, setIsInWatchlist] = useState(false);
  const { toast } = useToast();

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
          const chartData = marketAPI.getSymbolChartData(realData);
          setChartData(chartData);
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
  }, [symbol, timeframe]);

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
  };

  if (loading) {
    return (
      <div className="p-6 flex items-center justify-center min-h-96">
        <div className="text-center">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary mx-auto"></div>
          <p className="mt-2 text-muted-foreground">Loading symbol data...</p>
        </div>
      </div>
    );
  }

  if (!symbol || !symbolData) {
    return (
      <div className="p-6">
        <Card>
          <CardContent className="p-8 text-center">
            <h2 className="text-2xl font-bold mb-4">Symbol Not Found</h2>
            <p className="text-muted-foreground mb-4">
              The symbol "{symbol}" was not found in our database.
            </p>
            <Link to="/all-data">
              <Button>Back to All Data</Button>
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
    <div className="p-6 space-y-6">
      <div className="flex items-center gap-4">
        <Link to="/all-data">
          <Button variant="outline" size="sm">
            <ArrowLeft className="h-4 w-4 mr-2" />
            Back
          </Button>
        </Link>
        
        <div className="flex-1">
          <h1 className="text-3xl font-bold">{symbolData.symbol}</h1>
          <p className="text-muted-foreground">{symbolData.name}</p>
        </div>
        
        <div className="flex items-center gap-2">
          <Button
            variant={isInWatchlist ? "default" : "outline"}
            onClick={toggleWatchlist}
            className="flex items-center gap-2"
          >
            {isInWatchlist ? <Heart className="h-4 w-4 fill-current" /> : <HeartOff className="h-4 w-4" />}
            {isInWatchlist ? "Remove from Watchlist" : "Add to Watchlist"}
          </Button>
          <Badge variant="secondary">{symbolData.sector}</Badge>
        </div>
      </div>

      {/* Summary Cards - showing real data if available, otherwise mock data */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Latest Price</CardTitle>
            <DollarSign className="h-4 w-4 text-primary" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              ₹{latestData ? latestData.avg_price.toFixed(2) : symbolData?.price.toFixed(2)}
            </div>
            <p className="text-xs text-muted-foreground">
              {latestData ? `Close: ₹${latestData.close_price.toFixed(2)}` : `${symbolData?.changePercent.toFixed(2)}%`}
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Volume</CardTitle>
            <Volume className="h-4 w-4 text-warning" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {latestData?.volume ? (latestData.volume / 1000).toFixed(1) + "K" : symbolData?.volume}
            </div>
            <p className="text-xs text-muted-foreground">
              {latestData?.turnover ? `Turnover: ₹${latestData.turnover.toFixed(2)}L` : "Trading volume"}
            </p>
          </CardContent>
        </Card>
        
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">EMA 10 Days</CardTitle>
            <Target className="h-4 w-4 text-blue-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              ₹{latestData ? latestData.ema_10days.toFixed(2) : "N/A"}
            </div>
            <div className="flex items-center gap-1">
              {latestData?.trigger_10days === "buy" ? (
                <TrendingUp className="h-3 w-3 text-green-500" />
              ) : latestData?.trigger_10days === "sell" ? (
                <TrendingDown className="h-3 w-3 text-red-500" />
              ) : null}
              <span className={`text-sm ${latestData?.trigger_10days === "buy" ? "text-green-500" : latestData?.trigger_10days === "sell" ? "text-red-500" : "text-muted-foreground"}`}>
                {latestData?.trigger_10days || "N/A"}
              </span>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">EMA 25 Days</CardTitle>
            <Target className="h-4 w-4 text-purple-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              ₹{latestData ? latestData.ema_25days.toFixed(2) : "N/A"}
            </div>
            <div className="flex items-center gap-1">
              {latestData?.trigger_25days === "buy" ? (
                <TrendingUp className="h-3 w-3 text-green-500" />
              ) : latestData?.trigger_25days === "sell" ? (
                <TrendingDown className="h-3 w-3 text-red-500" />
              ) : null}
              <span className={`text-sm ${latestData?.trigger_25days === "buy" ? "text-green-500" : latestData?.trigger_25days === "sell" ? "text-red-500" : "text-muted-foreground"}`}>
                {latestData?.trigger_25days || "N/A"}
              </span>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Additional EMA Summary Cards */}
      {latestData && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">EMA 50 Days</CardTitle>
              <Target className="h-4 w-4 text-orange-500" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">₹{latestData.ema_50days.toFixed(2)}</div>
              <div className="flex items-center gap-1">
                {latestData.trigger_50days === "buy" ? (
                  <TrendingUp className="h-3 w-3 text-green-500" />
                ) : latestData.trigger_50days === "sell" ? (
                  <TrendingDown className="h-3 w-3 text-red-500" />
                ) : null}
                <span className={`text-sm ${latestData.trigger_50days === "buy" ? "text-green-500" : latestData.trigger_50days === "sell" ? "text-red-500" : "text-muted-foreground"}`}>
                  {latestData.trigger_50days || "N/A"}
                </span>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">EMA 100 Days</CardTitle>
              <Target className="h-4 w-4 text-red-500" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">₹{latestData.ema_100days.toFixed(2)}</div>
              <div className="flex items-center gap-1">
                {latestData.trigger_100days === "buy" ? (
                  <TrendingUp className="h-3 w-3 text-green-500" />
                ) : latestData.trigger_100days === "sell" ? (
                  <TrendingDown className="h-3 w-3 text-red-500" />
                ) : null}
                <span className={`text-sm ${latestData.trigger_100days === "buy" ? "text-green-500" : latestData.trigger_100days === "sell" ? "text-red-500" : "text-muted-foreground"}`}>
                  {latestData.trigger_100days || "N/A"}
                </span>
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div>
              <CardTitle>Price & EMA Chart</CardTitle>
              <CardDescription>Average price with Exponential Moving Averages over time</CardDescription>
            </div>
            <div className="flex gap-2">
              {["1D", "1W", "1M", "3M", "1Y"].map((period) => (
                <Button
                  key={period}
                  variant={timeframe === period ? "default" : "outline"}
                  size="sm"
                  onClick={() => setTimeframe(period)}
                >
                  {period}
                </Button>
              ))}
            </div>
          </div>
        </CardHeader>
        <CardContent>
          <div className="h-96">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={chartData}>
                <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                <XAxis 
                  dataKey="date" 
                  stroke="hsl(var(--muted-foreground))"
                  fontSize={12}
                />
                <YAxis 
                  stroke="hsl(var(--muted-foreground))"
                  fontSize={12}
                  domain={['dataMin - 5', 'dataMax + 5']}
                />
                <Tooltip 
                  contentStyle={{
                    backgroundColor: "hsl(var(--card))",
                    border: "1px solid hsl(var(--border))",
                    borderRadius: "8px"
                  }}
                />
                {/* Average Price Line */}
                <Line 
                  type="monotone" 
                  dataKey="price" 
                  stroke="hsl(var(--primary))" 
                  strokeWidth={3}
                  dot={false}
                  name="Avg Price"
                />
                {/* EMA Lines */}
                {realSymbolData && (
                  <>
                    <Line 
                      type="monotone" 
                      dataKey="ema_10" 
                      stroke="#3b82f6" 
                      strokeWidth={2}
                      dot={false}
                      name="EMA 10"
                    />
                    <Line 
                      type="monotone" 
                      dataKey="ema_25" 
                      stroke="#8b5cf6" 
                      strokeWidth={2}
                      dot={false}
                      name="EMA 25"
                    />
                    <Line 
                      type="monotone" 
                      dataKey="ema_50" 
                      stroke="#f97316" 
                      strokeWidth={2}
                      dot={false}
                      name="EMA 50"
                    />
                    <Line 
                      type="monotone" 
                      dataKey="ema_100" 
                      stroke="#ef4444" 
                      strokeWidth={2}
                      dot={false}
                      name="EMA 100"
                    />
                  </>
                )}
              </LineChart>
            </ResponsiveContainer>
          </div>
        </CardContent>
      </Card>

      <Tabs defaultValue="overview" className="space-y-4">
        <TabsList>
          <TabsTrigger value="overview">Overview</TabsTrigger>
          <TabsTrigger value="analytics">Analytics</TabsTrigger>
          <TabsTrigger value="news">News</TabsTrigger>
        </TabsList>
        
        <TabsContent value="overview">
          <Card>
            <CardHeader>
              <CardTitle>Company Overview</CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-muted-foreground leading-relaxed">
                {symbolData.description}
              </p>
              
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mt-6">
                <div>
                  <p className="text-sm font-medium">Sector</p>
                  <p className="text-muted-foreground">{symbolData.sector}</p>
                </div>
                <div>
                  <p className="text-sm font-medium">Market Cap</p>
                  <p className="text-muted-foreground">${symbolData.marketCap}</p>
                </div>
                <div>
                  <p className="text-sm font-medium">P/E Ratio</p>
                  <p className="text-muted-foreground">{symbolData.pe}</p>
                </div>
                <div>
                  <p className="text-sm font-medium">Volume</p>
                  <p className="text-muted-foreground">{symbolData.volume}</p>
                </div>
              </div>
            </CardContent>
          </Card>
        </TabsContent>
        
        <TabsContent value="analytics">
          <Card>
            <CardHeader>
              <CardTitle>Technical Analytics</CardTitle>
              <CardDescription>Advanced technical indicators and analysis</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="space-y-4">
                  <h4 className="font-semibold">Key Metrics</h4>
                  <div className="space-y-2">
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">RSI (14)</span>
                      <span>64.2</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">MACD</span>
                      <span className="text-data-positive">+1.24</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">SMA (50)</span>
                      <span>${(symbolData.price * 0.98).toFixed(2)}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">SMA (200)</span>
                      <span>${(symbolData.price * 0.95).toFixed(2)}</span>
                    </div>
                  </div>
                </div>
                
                <div className="space-y-4">
                  <h4 className="font-semibold">Support & Resistance</h4>
                  <div className="space-y-2">
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">Resistance 1</span>
                      <span>${(symbolData.price * 1.05).toFixed(2)}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">Resistance 2</span>
                      <span>${(symbolData.price * 1.10).toFixed(2)}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">Support 1</span>
                      <span>${(symbolData.price * 0.95).toFixed(2)}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">Support 2</span>
                      <span>${(symbolData.price * 0.90).toFixed(2)}</span>
                    </div>
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>
        </TabsContent>
        
        <TabsContent value="news">
          <Card>
            <CardHeader>
              <CardTitle>Latest News</CardTitle>
              <CardDescription>Recent news and updates about {symbolData.name}</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                <div className="border-l-4 border-primary pl-4">
                  <h4 className="font-semibold">Quarterly Earnings Report Released</h4>
                  <p className="text-sm text-muted-foreground">2 hours ago</p>
                  <p className="text-sm mt-2">Company reports strong quarterly performance with revenue growth...</p>
                </div>
                <div className="border-l-4 border-border pl-4">
                  <h4 className="font-semibold">Analyst Upgrades Price Target</h4>
                  <p className="text-sm text-muted-foreground">1 day ago</p>
                  <p className="text-sm mt-2">Leading investment firm raises price target citing strong fundamentals...</p>
                </div>
                <div className="border-l-4 border-border pl-4">
                  <h4 className="font-semibold">New Product Launch Announcement</h4>
                  <p className="text-sm text-muted-foreground">3 days ago</p>
                  <p className="text-sm mt-2">Company announces innovative product line expected to drive growth...</p>
                </div>
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
