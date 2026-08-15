import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Download, Search, RefreshCw, TrendingUp, Package, ArrowUpRight, ChevronLeft, ChevronRight, Calendar } from 'lucide-react';
import DashboardService from '@/services/dashboardService';

interface DeliveryQuantityData {
  SYMBOL: string;
  DATE: string;
  DELIV_QTY: number;
  AVG_DELIV_QTY_100D: number;
  RATIO_VS_AVG: number;
  AVG_PRICE: number;
  RANK: number;
  Trigger_10Days: string;
  Trigger_25Days: string;
  Trigger_50Days: string;
  Trigger_100Days: string;
}

const DeliveryVolumeDashboard: React.FC = () => {
  const navigate = useNavigate();
  const [data, setData] = useState<DeliveryQuantityData[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedDate, setSelectedDate] = useState<string | undefined>(undefined);
  const [availableDates, setAvailableDates] = useState<string[]>([]);
  const [currentDate, setCurrentDate] = useState<string>('');

  const handleSymbolClick = (symbol: string) => {
    navigate(`/symbol/${symbol}`);
  };

  const fetchData = async (date?: string) => {
    setLoading(true);
    setError(null);
    try {
      const response = await DashboardService.getDeliveryVolume(date);
      if (response.success && response.data) {
        setData(response.data);
        if (response.available_dates) {
          setAvailableDates(response.available_dates);
        }
        if (response.date) {
          setCurrentDate(response.date);
          setSelectedDate(response.date);
        }
      } else {
        setError(response.error || 'Failed to fetch delivery quantity data');
        if (response.available_dates) {
          setAvailableDates(response.available_dates);
        }
      }
    } catch (err) {
      setError('Failed to fetch data');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  const handleDateChange = (date: string) => {
    setSelectedDate(date);
    fetchData(date);
  };

  const currentDateIndex = availableDates.indexOf(currentDate);

  const goToPrevDate = () => {
    if (currentDateIndex > 0) {
      handleDateChange(availableDates[currentDateIndex - 1]);
    }
  };

  const goToNextDate = () => {
    if (currentDateIndex < availableDates.length - 1) {
      handleDateChange(availableDates[currentDateIndex + 1]);
    }
  };

  const filteredData = data.filter(item => 
    item.SYMBOL?.toLowerCase().includes(searchTerm.toLowerCase())
  );

  // Sort by rank ascending
  const sortedData = [...filteredData].sort((a, b) => (a.RANK || 99) - (b.RANK || 99));

  const handleExport = async () => {
    const blob = await DashboardService.exportDashboardCsv('delivery-volume');
    if (blob) {
      DashboardService.downloadFile(blob, 'delivery_quantity_dashboard.csv');
    }
  };

  const formatQuantity = (qty: number | null | undefined) => {
    if (!qty && qty !== 0) return 'N/A';
    if (qty >= 10000000) return `${(qty / 10000000).toFixed(2)} Cr`;
    if (qty >= 100000) return `${(qty / 100000).toFixed(2)} L`;
    if (qty >= 1000) return `${(qty / 1000).toFixed(1)} K`;
    return qty.toLocaleString();
  };

  const getRankBadge = (rank: number) => {
    if (rank === 1) return 'bg-yellow-500 text-white';
    if (rank === 2) return 'bg-gray-400 text-white';
    if (rank === 3) return 'bg-orange-600 text-white';
    return 'bg-blue-500 text-white';
  };

  const renderTriggerBadge = (trigger: string | null | undefined) => {
    if (!trigger || trigger === 'N/A' || trigger === 'nan') return <Badge variant="outline" className="bg-muted/50 text-xs">N/A</Badge>;
    return trigger.toLowerCase() === 'buy' 
      ? <Badge className="bg-emerald-500/20 text-emerald-400 border-0 text-xs">BUY</Badge>
      : <Badge className="bg-rose-500/20 text-rose-400 border-0 text-xs">SELL</Badge>;
  };

  const stats = {
    total: data.length,
    rank1Count: data.filter(d => d.RANK === 1).length,
    avgRatio: data.length > 0 ? (data.reduce((sum, d) => sum + (d.RATIO_VS_AVG || 0), 0) / data.length).toFixed(1) : '0',
    topQty: data.length > 0 ? Math.max(...data.map(d => d.DELIV_QTY || 0)) : 0,
  };

  return (
    <div className="p-6 space-y-6">
      {/* Header */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div>
          <h1 className="text-3xl font-bold">Top Delivery Quantity</h1>
          <p className="text-muted-foreground">Stocks where delivery quantity is in the top 5 of the past 100 days</p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" onClick={() => fetchData(selectedDate)} disabled={loading}>
            <RefreshCw className={`h-4 w-4 mr-2 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </Button>
          <Button variant="outline" onClick={handleExport}>
            <Download className="h-4 w-4 mr-2" />
            Export
          </Button>
        </div>
      </div>

      {/* Date Navigator */}
      {availableDates.length > 0 && (
        <Card>
          <CardContent className="py-3 px-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <Calendar className="h-5 w-5 text-muted-foreground" />
                <span className="text-sm font-medium text-muted-foreground">Date:</span>
                <select
                  className="bg-background border rounded-md px-3 py-1.5 text-sm font-medium focus:outline-none focus:ring-2 focus:ring-ring"
                  value={currentDate}
                  onChange={(e) => handleDateChange(e.target.value)}
                >
                  {[...availableDates].reverse().map((d) => (
                    <option key={d} value={d}>{d}</option>
                  ))}
                </select>
              </div>
              <div className="flex items-center gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={goToPrevDate}
                  disabled={currentDateIndex <= 0 || loading}
                >
                  <ChevronLeft className="h-4 w-4" />
                  Prev
                </Button>
                <span className="text-xs text-muted-foreground min-w-[80px] text-center">
                  {currentDateIndex + 1} / {availableDates.length}
                </span>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={goToNextDate}
                  disabled={currentDateIndex >= availableDates.length - 1 || loading}
                >
                  Next
                  <ChevronRight className="h-4 w-4" />
                </Button>
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Stats Cards */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Stocks in Top 5</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold flex items-center gap-2">
              <Package className="h-5 w-5 text-blue-500" />
              {stats.total}
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Rank #1 (Highest Ever)</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-yellow-600 flex items-center gap-2">
              <TrendingUp className="h-5 w-5" />
              {stats.rank1Count}
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Avg Ratio vs 100D Avg</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-green-600 flex items-center gap-2">
              <ArrowUpRight className="h-5 w-5" />
              {stats.avgRatio}x
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Highest Delivery Qty</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {formatQuantity(stats.topQty)}
            </div>
          </CardContent>
        </Card>
      </div>

      {error && (
        <div className="bg-red-100 border border-red-400 text-red-700 px-4 py-3 rounded">
          {error}
        </div>
      )}

      {/* Search */}
      <div className="relative max-w-sm">
        <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-muted-foreground" />
        <Input
          placeholder="Search stocks..."
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          className="pl-10"
        />
      </div>

      {/* Data Table */}
      <Card>
        <CardHeader>
          <CardTitle>Top Delivery Quantity Stocks</CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          {loading ? (
            <div className="flex items-center justify-center h-64">
              <RefreshCw className="h-8 w-8 animate-spin text-muted-foreground" />
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-muted/50">
                  <tr>
                    <th className="text-left p-4 font-medium w-16">Rank</th>
                    <th className="text-left p-4 font-medium">Symbol</th>
                    <th className="text-left p-4 font-medium">Date</th>
                    <th className="text-right p-4 font-medium">Delivery Qty</th>
                    <th className="text-right p-4 font-medium">100D Avg Qty</th>
                    <th className="text-right p-4 font-medium">Ratio</th>
                    <th className="text-right p-4 font-medium">Avg Price</th>
                    <th className="text-center p-4 font-medium">10D</th>
                    <th className="text-center p-4 font-medium">25D</th>
                    <th className="text-center p-4 font-medium">50D</th>
                    <th className="text-center p-4 font-medium">100D</th>
                  </tr>
                </thead>
                <tbody>
                  {sortedData.map((item, idx) => (
                    <tr key={idx} className="border-b hover:bg-muted/30">
                      <td className="p-4">
                        <Badge className={getRankBadge(item.RANK)}>
                          #{item.RANK}
                        </Badge>
                      </td>
                      <td className="p-4">
                        <button
                          onClick={() => handleSymbolClick(item.SYMBOL)}
                          className="font-medium text-blue-600 hover:text-blue-800 hover:underline"
                        >
                          {item.SYMBOL}
                        </button>
                      </td>
                      <td className="p-4 text-muted-foreground">{item.DATE}</td>
                      <td className="p-4 text-right font-mono font-medium">
                        {formatQuantity(item.DELIV_QTY)}
                      </td>
                      <td className="p-4 text-right font-mono text-muted-foreground">
                        {formatQuantity(item.AVG_DELIV_QTY_100D)}
                      </td>
                      <td className="p-4 text-right">
                        <Badge variant="outline" className={
                          (item.RATIO_VS_AVG || 0) >= 3 ? 'bg-emerald-100 text-emerald-700 border-emerald-300' :
                          (item.RATIO_VS_AVG || 0) >= 2 ? 'bg-blue-100 text-blue-700 border-blue-300' :
                          'bg-muted text-muted-foreground'
                        }>
                          {item.RATIO_VS_AVG ? `${item.RATIO_VS_AVG}x` : 'N/A'}
                        </Badge>
                      </td>
                      <td className="p-4 text-right font-mono">
                        ₹{item.AVG_PRICE ? Number(item.AVG_PRICE).toFixed(2) : 'N/A'}
                      </td>
                      <td className="p-4 text-center">{renderTriggerBadge(item.Trigger_10Days)}</td>
                      <td className="p-4 text-center">{renderTriggerBadge(item.Trigger_25Days)}</td>
                      <td className="p-4 text-center">{renderTriggerBadge(item.Trigger_50Days)}</td>
                      <td className="p-4 text-center">{renderTriggerBadge(item.Trigger_100Days)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {sortedData.length === 0 && (
                <div className="text-center py-8 text-muted-foreground">
                  No stocks with delivery quantity in top 5 of last 100 days
                </div>
              )}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Info Card */}
      <Card className="bg-blue-50 border-blue-200">
        <CardContent className="pt-6">
          <h3 className="font-semibold text-blue-800 mb-2">About Delivery Quantity Dashboard</h3>
          <p className="text-blue-700 text-sm">
            This dashboard shows stocks where today's delivery quantity ranks in the <strong>top 5</strong> compared 
            to the last 100 trading days. A high delivery quantity relative to the historical average suggests 
            strong conviction buying/selling by institutional investors. The <strong>Ratio</strong> column shows 
            how many times today's delivery is compared to the 100-day average.
          </p>
        </CardContent>
      </Card>
    </div>
  );
};

export default DeliveryVolumeDashboard;
