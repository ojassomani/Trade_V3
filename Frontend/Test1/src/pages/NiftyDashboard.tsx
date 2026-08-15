import React, { useState, useEffect, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Download, RefreshCw, BarChart3, TrendingUp, TrendingDown, List, LineChart as LineChartIcon, Activity, ChartLine, AlertTriangle, Layers, CalendarDays } from 'lucide-react';
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer, Area, ComposedChart } from 'recharts';
import { NiftyService } from '@/services/dashboardService';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

interface NiftyIndexData {
  SYMBOL: string;
  SERIES?: string;
  DATE1?: string;
  AVG_PRICE?: number;
  EMA_10Days?: number;
  EMA_25Days?: number;
  EMA_50Days?: number;
  EMA_100Days?: number;
  Trigger_10Days?: string;
  Trigger_25Days?: string;
  Trigger_50Days?: string;
  Trigger_100Days?: string;
  [key: string]: any;
}

const NiftyDashboard: React.FC = () => {
  const navigate = useNavigate();
  const [indices, setIndices] = useState<string[]>([]);
  const [selectedIndex, setSelectedIndex] = useState<string | null>(null);
  const [indexData, setIndexData] = useState<NiftyIndexData[]>([]);
  const [individualSymbols, setIndividualSymbols] = useState<string[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [timeframe, setTimeframe] = useState('3M');
  const [customStartDate, setCustomStartDate] = useState("");
  const [customEndDate, setCustomEndDate] = useState("");
  const [showCustomDatePicker, setShowCustomDatePicker] = useState(false);
  const [visibleLines, setVisibleLines] = useState({
    price: true,
    signal_1: true,
    signal_2_5: true,
    signal_5: false,
    signal_10: false
  });

  const handleSymbolClick = (symbol: string) => {
    navigate(`/symbol/${symbol}`);
  };

  // Filter chart data based on timeframe or custom date range
  const filteredIndexData = useMemo(() => {
    if (!indexData || indexData.length === 0) return [];
    
    // Handle custom date range
    if (timeframe === 'Custom' && customStartDate && customEndDate) {
      const startDate = new Date(customStartDate);
      const endDate = new Date(customEndDate);
      return indexData.filter(item => {
        if (!item.DATE1) return false;
        const itemDate = new Date(item.DATE1);
        return itemDate >= startDate && itemDate <= endDate;
      });
    }
    
    let daysToShow = 90; // default 3M
    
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
        return indexData; // Return all data
      case 'Custom':
        return indexData; // Return all if custom dates not set
      default:
        daysToShow = 90;
    }
    
    return indexData.slice(-daysToShow);
  }, [indexData, timeframe, customStartDate, customEndDate]);

  const fetchIndices = async () => {
    try {
      const response = await NiftyService.getIndices();
      if (response.success && response.indices) {
        setIndices(response.indices);
        if (response.indices.length > 0 && !selectedIndex) {
          setSelectedIndex(response.indices[0]);
        }
      }
    } catch (err) {
      setError('Failed to fetch NIFTY indices');
    }
  };

  const fetchIndexData = async (indexName: string) => {
    setLoading(true);
    setError(null);
    try {
      const response = await NiftyService.getIndexData(indexName);
      if (response.success) {
        setIndexData(response.data || []);
        setIndividualSymbols(response.individual_symbols || []);
      } else {
        setError(response.error || 'Failed to fetch index data');
        setIndexData([]);
        setIndividualSymbols([]);
      }
    } catch (err) {
      setError('Failed to fetch index data');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchIndices();
  }, []);

  useEffect(() => {
    if (selectedIndex) {
      fetchIndexData(selectedIndex);
    }
  }, [selectedIndex]);

  const renderTriggerBadge = (trigger: string | null | undefined) => {
    if (!trigger || trigger === 'N/A' || trigger === 'nan') return <Badge variant="outline" className="bg-muted/50">N/A</Badge>;
    return trigger.toLowerCase() === 'buy' 
      ? <Badge className="bg-emerald-500/20 text-emerald-400 border-0 hover:bg-emerald-500/30">BUY</Badge>
      : <Badge className="bg-rose-500/20 text-rose-400 border-0 hover:bg-rose-500/30">SELL</Badge>;
  };

  const latestData = indexData.length > 0 ? indexData[indexData.length - 1] : null;

  return (
    <div className="p-6 space-y-6 animate-fadeIn">
      {/* Header */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div className="flex items-center gap-3">
          <div className="p-2.5 rounded-xl bg-indigo-500/10">
            <BarChart3 className="h-6 w-6 text-indigo-400" />
          </div>
          <div>
            <h1 className="text-3xl font-bold tracking-tight">NIFTY Indices</h1>
            <p className="text-muted-foreground">Track NIFTY 50, Mid Cap, Small Cap, and Multi Cap indices</p>
          </div>
        </div>
        <Button variant="outline" onClick={fetchIndices} disabled={loading} className="gap-2 border-border/50">
          <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
          Refresh
        </Button>
      </div>

      {error && (
        <Card className="bg-destructive/10 border-destructive/30">
          <CardContent className="py-4 flex items-center gap-3">
            <AlertTriangle className="h-5 w-5 text-destructive" />
            <span className="text-destructive">{error}</span>
          </CardContent>
        </Card>
      )}

      {/* Index Selection */}
      {indices.length > 0 ? (
        <Card className="border-border/50 bg-card/50 backdrop-blur-sm">
          <CardHeader className="pb-3">
            <CardTitle className="flex items-center gap-2 text-base">
              <Layers className="h-4 w-4 text-primary" />
              Select Index
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex flex-wrap gap-2">
              {indices.map(index => (
                <Button
                  key={index}
                  variant={selectedIndex === index ? 'default' : 'outline'}
                  onClick={() => setSelectedIndex(index)}
                  className={`rounded-xl ${selectedIndex === index ? '' : 'border-border/50'}`}
                >
                  {index}
                </Button>
              ))}
            </div>
          </CardContent>
        </Card>
      ) : (
        <Card className="bg-amber-500/10 border-amber-500/30">
          <CardContent className="pt-6">
            <p className="text-amber-400">
              No NIFTY indices configured yet. Run the data processing script with index 
              configuration files (e.g., "Nifty 50.txt", "Nifty small cap.txt") to create indices.
            </p>
          </CardContent>
        </Card>
      )}

      {/* Selected Index Data */}
      {selectedIndex && (
        <>
          {/* Index Summary */}
          {latestData && (
            <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
              <Card className="card-hover border-border/50 bg-gradient-to-br from-indigo-500/10 to-indigo-500/5 border-indigo-500/20">
                <CardHeader className="pb-2">
                  <CardTitle className="text-xs uppercase tracking-wider text-indigo-400/80 font-medium">Index Name</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="text-xl font-bold text-indigo-400">{selectedIndex}</div>
                </CardContent>
              </Card>
              <Card className="card-hover border-border/50 bg-card/50 backdrop-blur-sm">
                <CardHeader className="pb-2">
                  <CardTitle className="text-xs uppercase tracking-wider text-muted-foreground font-medium">Latest Price</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="text-xl font-bold">
                    ₹{latestData.AVG_PRICE?.toFixed(2) ?? 'N/A'}
                  </div>
                </CardContent>
              </Card>
              <Card className="card-hover border-border/50 bg-card/50 backdrop-blur-sm">
                <CardHeader className="pb-2">
                  <CardTitle className="text-xs uppercase tracking-wider text-muted-foreground font-medium">10D Signal</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="flex items-center gap-2">
                    {latestData.Trigger_10Days?.toLowerCase() === 'buy' 
                      ? <TrendingUp className="h-5 w-5 text-emerald-400" />
                      : <TrendingDown className="h-5 w-5 text-rose-400" />
                    }
                    {renderTriggerBadge(latestData.Trigger_10Days)}
                  </div>
                </CardContent>
              </Card>
              <Card className="card-hover border-border/50 bg-card/50 backdrop-blur-sm">
                <CardHeader className="pb-2">
                  <CardTitle className="text-xs uppercase tracking-wider text-muted-foreground font-medium">Constituent Stocks</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="text-xl font-bold flex items-center gap-2">
                    <List className="h-5 w-5 text-primary" />
                    {individualSymbols.length}
                  </div>
                </CardContent>
              </Card>
            </div>
          )}

          {/* Tabs for Index Data and Constituents */}
          <Tabs defaultValue="chart" className="w-full">
            <TabsList className="bg-muted/50 p-1 rounded-xl">
              <TabsTrigger value="chart" className="gap-2 rounded-lg data-[state=active]:bg-background data-[state=active]:shadow-sm">
                <ChartLine className="h-4 w-4" />
                Price Chart
              </TabsTrigger>
              <TabsTrigger value="signals" className="gap-2 rounded-lg data-[state=active]:bg-background data-[state=active]:shadow-sm">
                <Activity className="h-4 w-4" />
                Trading Signals
              </TabsTrigger>
              <TabsTrigger value="historical" className="gap-2 rounded-lg data-[state=active]:bg-background data-[state=active]:shadow-sm">
                <BarChart3 className="h-4 w-4" />
                Historical Data
              </TabsTrigger>
              <TabsTrigger value="constituents" className="gap-2 rounded-lg data-[state=active]:bg-background data-[state=active]:shadow-sm">
                <List className="h-4 w-4" />
                Constituents ({individualSymbols.length})
              </TabsTrigger>
            </TabsList>

            <TabsContent value="chart">
              <Card className="border-border/50 bg-card/50 backdrop-blur-sm">
                <CardHeader>
                  <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                    <div className="flex items-center gap-3">
                      <div className="p-2 rounded-lg bg-primary/10">
                        <LineChartIcon className="h-5 w-5 text-primary" />
                      </div>
                      <div>
                        <CardTitle>Price & EMA Chart</CardTitle>
                        <CardDescription>Historical price movement with EMA indicators for {selectedIndex}</CardDescription>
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
                    
                    {/* Signal Line Toggles */}
                    <div className="flex flex-wrap gap-1.5 bg-muted/50 p-1 rounded-xl ml-4">
                      <span className="text-xs text-muted-foreground self-center px-2">Lines:</span>
                      <Button
                        variant={visibleLines.price ? "default" : "ghost"}
                        size="sm"
                        onClick={() => setVisibleLines(prev => ({ ...prev, price: !prev.price }))}
                        className="rounded-lg"
                        style={{ backgroundColor: visibleLines.price ? 'hsl(var(--primary))' : undefined }}
                      >
                        Avg Price
                      </Button>
                      <Button
                        variant={visibleLines.signal_1 ? "default" : "ghost"}
                        size="sm"
                        onClick={() => setVisibleLines(prev => ({ ...prev, signal_1: !prev.signal_1 }))}
                        className="rounded-lg"
                        style={{ backgroundColor: visibleLines.signal_1 ? '#22c55e' : undefined, color: visibleLines.signal_1 ? 'white' : undefined }}
                      >
                        Signal 1.00
                      </Button>
                      <Button
                        variant={visibleLines.signal_2_5 ? "default" : "ghost"}
                        size="sm"
                        onClick={() => setVisibleLines(prev => ({ ...prev, signal_2_5: !prev.signal_2_5 }))}
                        className="rounded-lg"
                        style={{ backgroundColor: visibleLines.signal_2_5 ? '#f59e0b' : undefined, color: visibleLines.signal_2_5 ? 'white' : undefined }}
                      >
                        Signal 2.50
                      </Button>
                      <Button
                        variant={visibleLines.signal_5 ? "default" : "ghost"}
                        size="sm"
                        onClick={() => setVisibleLines(prev => ({ ...prev, signal_5: !prev.signal_5 }))}
                        className="rounded-lg"
                        style={{ backgroundColor: visibleLines.signal_5 ? '#ef4444' : undefined, color: visibleLines.signal_5 ? 'white' : undefined }}
                      >
                        Signal 5.00
                      </Button>
                      <Button
                        variant={visibleLines.signal_10 ? "default" : "ghost"}
                        size="sm"
                        onClick={() => setVisibleLines(prev => ({ ...prev, signal_10: !prev.signal_10 }))}
                        className="rounded-lg"
                        style={{ backgroundColor: visibleLines.signal_10 ? '#8b5cf6' : undefined, color: visibleLines.signal_10 ? 'white' : undefined }}
                      >
                        Signal 10.00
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
                            {filteredIndexData.length} data points
                          </Badge>
                        )}
                      </div>
                    </div>
                  )}
                </CardHeader>
                <CardContent>
                  {loading ? (
                    <div className="flex flex-col items-center justify-center h-64 gap-4">
                      <div className="relative">
                        <div className="w-12 h-12 border-4 border-primary/20 rounded-full"></div>
                        <div className="w-12 h-12 border-4 border-primary border-t-transparent rounded-full animate-spin absolute top-0 left-0"></div>
                      </div>
                      <span className="text-muted-foreground text-sm">Loading chart data...</span>
                    </div>
                  ) : indexData.length > 0 ? (
                    <div className="h-96">
                      <ResponsiveContainer width="100%" height="100%">
                        <ComposedChart data={filteredIndexData} margin={{ top: 10, right: 30, left: 0, bottom: 0 }}>
                          <defs>
                            <linearGradient id="colorPrice" x1="0" y1="0" x2="0" y2="1">
                              <stop offset="5%" stopColor="hsl(var(--primary))" stopOpacity={0.3}/>
                              <stop offset="95%" stopColor="hsl(var(--primary))" stopOpacity={0}/>
                            </linearGradient>
                          </defs>
                          <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" opacity={0.5} />
                          <XAxis 
                            dataKey="DATE1" 
                            tick={{ fontSize: 11 }}
                            tickLine={false}
                            axisLine={false}
                            stroke="hsl(var(--muted-foreground))"
                            tickFormatter={(value) => value?.slice(5) || ''}
                          />
                          <YAxis 
                            tick={{ fontSize: 11 }}
                            tickLine={false}
                            axisLine={false}
                            stroke="hsl(var(--muted-foreground))"
                            domain={['auto', 'auto']}
                            tickFormatter={(value) => `₹${value?.toFixed(0)}`}
                          />
                          <Tooltip 
                            contentStyle={{ 
                              backgroundColor: 'hsl(var(--card))', 
                              border: '1px solid hsl(var(--border))', 
                              borderRadius: '12px',
                              boxShadow: '0 4px 12px rgba(0,0,0,0.3)'
                            }}
                            labelStyle={{ color: 'hsl(var(--foreground))' }}
                            formatter={(value: number) => [`₹${value?.toFixed(2)}`, '']}
                          />
                          <Legend />
                          {visibleLines.price && (
                            <Area 
                              type="monotone" 
                              dataKey="AVG_PRICE" 
                              stroke="hsl(var(--primary))" 
                              fillOpacity={1} 
                              fill="url(#colorPrice)"
                              name="Avg Price"
                              strokeWidth={2}
                            />
                          )}
                          {visibleLines.signal_1 && (
                            <Line type="monotone" dataKey="EMA_10Days" stroke="#22c55e" dot={false} strokeWidth={2} name="Signal 1.00 (EMA 10D)" connectNulls={true} />
                          )}
                          {visibleLines.signal_2_5 && (
                            <Line type="monotone" dataKey="EMA_25Days" stroke="#f59e0b" dot={false} strokeWidth={2} name="Signal 2.50 (EMA 25D)" connectNulls={true} />
                          )}
                          {visibleLines.signal_5 && (
                            <Line type="monotone" dataKey="EMA_50Days" stroke="#ef4444" dot={false} strokeWidth={2} name="Signal 5.00 (EMA 50D)" connectNulls={true} />
                          )}
                          {visibleLines.signal_10 && (
                            <Line type="monotone" dataKey="EMA_100Days" stroke="#8b5cf6" dot={false} strokeWidth={2} name="Signal 10.00 (EMA 100D)" connectNulls={true} />
                          )}
                        </ComposedChart>
                      </ResponsiveContainer>
                    </div>
                  ) : (
                    <div className="text-center text-muted-foreground py-12">
                      <ChartLine className="h-12 w-12 mx-auto mb-4 opacity-30" />
                      <p>No chart data available for this index</p>
                    </div>
                  )}
                </CardContent>
              </Card>
            </TabsContent>

            <TabsContent value="signals">
              <Card className="border-border/50 bg-card/50 backdrop-blur-sm">
                <CardHeader>
                  <CardTitle>Latest Trading Signals</CardTitle>
                  <CardDescription>EMA-based trading signals for {selectedIndex}</CardDescription>
                </CardHeader>
                <CardContent>
                  {loading ? (
                    <div className="flex items-center justify-center h-32">
                      <RefreshCw className="h-8 w-8 animate-spin text-muted-foreground" />
                    </div>
                  ) : latestData ? (
                    <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                      <div className="p-4 bg-muted/20 rounded-xl">
                        <div className="text-xs uppercase tracking-wider text-muted-foreground mb-2 font-medium">10 Days EMA</div>
                        <div className="text-lg font-bold mb-2">
                          ₹{latestData.EMA_10Days?.toFixed(2) ?? 'N/A'}
                        </div>
                        {renderTriggerBadge(latestData.Trigger_10Days)}
                      </div>
                      <div className="p-4 bg-muted/20 rounded-xl">
                        <div className="text-xs uppercase tracking-wider text-muted-foreground mb-2 font-medium">25 Days EMA</div>
                        <div className="text-lg font-bold mb-2">
                          ₹{latestData.EMA_25Days?.toFixed(2) ?? 'N/A'}
                        </div>
                        {renderTriggerBadge(latestData.Trigger_25Days)}
                      </div>
                      <div className="p-4 bg-muted/20 rounded-xl">
                        <div className="text-xs uppercase tracking-wider text-muted-foreground mb-2 font-medium">50 Days EMA</div>
                        <div className="text-lg font-bold mb-2">
                          ₹{latestData.EMA_50Days?.toFixed(2) ?? 'N/A'}
                        </div>
                        {renderTriggerBadge(latestData.Trigger_50Days)}
                      </div>
                      <div className="p-4 bg-muted/20 rounded-xl">
                        <div className="text-xs uppercase tracking-wider text-muted-foreground mb-2 font-medium">100 Days EMA</div>
                        <div className="text-lg font-bold mb-2">
                          ₹{latestData.EMA_100Days?.toFixed(2) ?? 'N/A'}
                        </div>
                        {renderTriggerBadge(latestData.Trigger_100Days)}
                      </div>
                    </div>
                  ) : (
                    <div className="text-center text-muted-foreground py-12">
                      <Activity className="h-12 w-12 mx-auto mb-4 opacity-30" />
                      <p>No signal data available for this index</p>
                    </div>
                  )}
                </CardContent>
              </Card>
            </TabsContent>

            <TabsContent value="historical">
              <Card className="border-border/50 bg-card/50 backdrop-blur-sm">
                <CardHeader>
                  <CardTitle>Historical Data</CardTitle>
                  <CardDescription>Last {indexData.length} records for {selectedIndex}</CardDescription>
                </CardHeader>
                <CardContent className="p-0">
                  {loading ? (
                    <div className="flex items-center justify-center h-32">
                      <RefreshCw className="h-8 w-8 animate-spin text-muted-foreground" />
                    </div>
                  ) : (
                    <div className="overflow-x-auto">
                      <table className="w-full text-sm">
                        <thead className="bg-muted/50">
                          <tr>
                            <th className="text-left p-4 font-medium">Date</th>
                            <th className="text-right p-4 font-medium">Avg Price</th>
                            <th className="text-right p-4 font-medium">EMA 10D</th>
                            <th className="text-center p-4 font-medium">10D Signal</th>
                            <th className="text-right p-4 font-medium">EMA 25D</th>
                            <th className="text-center p-4 font-medium">25D Signal</th>
                            <th className="text-right p-4 font-medium">EMA 50D</th>
                            <th className="text-center p-4 font-medium">50D Signal</th>
                            <th className="text-right p-4 font-medium">EMA 100D</th>
                            <th className="text-center p-4 font-medium">100D Signal</th>
                          </tr>
                        </thead>
                        <tbody>
                          {indexData.slice(-20).reverse().map((item, idx) => (
                            <tr key={idx} className="border-b hover:bg-muted/30">
                              <td className="p-4">{item.DATE1}</td>
                              <td className="p-4 text-right">{item.AVG_PRICE?.toFixed(2) ?? 'N/A'}</td>
                              <td className="p-4 text-right">{item.EMA_10Days?.toFixed(2) ?? 'N/A'}</td>
                              <td className="p-4 text-center">{renderTriggerBadge(item.Trigger_10Days)}</td>
                              <td className="p-4 text-right">{item.EMA_25Days?.toFixed(2) ?? 'N/A'}</td>
                              <td className="p-4 text-center">{renderTriggerBadge(item.Trigger_25Days)}</td>
                              <td className="p-4 text-right">{item.EMA_50Days?.toFixed(2) ?? 'N/A'}</td>
                              <td className="p-4 text-center">{renderTriggerBadge(item.Trigger_50Days)}</td>
                              <td className="p-4 text-right">{item.EMA_100Days?.toFixed(2) ?? 'N/A'}</td>
                              <td className="p-4 text-center">{renderTriggerBadge(item.Trigger_100Days)}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </CardContent>
              </Card>
            </TabsContent>

            <TabsContent value="constituents">
              <Card>
                <CardHeader>
                  <CardTitle>Index Constituents</CardTitle>
                  <CardDescription>Stocks included in {selectedIndex} - Click on a symbol to view details</CardDescription>
                </CardHeader>
                <CardContent>
                  {individualSymbols.length > 0 ? (
                    <div className="flex flex-wrap gap-2">
                      {individualSymbols.map(symbol => (
                        <Badge 
                          key={symbol} 
                          variant="outline" 
                          className="text-sm py-1 px-3 cursor-pointer hover:bg-primary hover:text-primary-foreground transition-colors"
                          onClick={() => handleSymbolClick(symbol)}
                        >
                          {symbol}
                        </Badge>
                      ))}
                    </div>
                  ) : (
                    <div className="text-center text-muted-foreground py-8">
                      No constituent data available
                    </div>
                  )}
                </CardContent>
              </Card>
            </TabsContent>
          </Tabs>
        </>
      )}

      {/* Info Card */}
      <Card className="bg-blue-50 border-blue-200">
        <CardContent className="pt-6">
          <h3 className="font-semibold text-blue-800 mb-2">About NIFTY Index Analysis</h3>
          <p className="text-blue-700 text-sm">
            This dashboard aggregates individual stock data for popular NIFTY indices. 
            The index value is calculated as a weighted average based on trading volume, 
            and EMA-based trading signals are generated for the aggregated index.
          </p>
        </CardContent>
      </Card>
    </div>
  );
};

export default NiftyDashboard;
