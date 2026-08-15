import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Download, Search, RefreshCw, TrendingUp, TrendingDown, AlertCircle } from 'lucide-react';
import DashboardService from '@/services/dashboardService';

interface ETFData {
  SYMBOL: string;
  DATE1_prev: string;
  DATE1_today: string;
  AVG_PRICE_prev: number | null;
  AVG_PRICE_today: number | null;
  EMA_10Days_prev: number | null;
  EMA_10Days_today: number | null;
  Trigger_10Days_prev: string | null;
  Trigger_10Days_today: string | null;
  EMA_25Days_prev: number | null;
  EMA_25Days_today: number | null;
  Trigger_25Days_prev: string | null;
  Trigger_25Days_today: string | null;
  EMA_50Days_prev: number | null;
  EMA_50Days_today: number | null;
  Trigger_50Days_prev: string | null;
  Trigger_50Days_today: string | null;
  EMA_100Days_prev: number | null;
  EMA_100Days_today: number | null;
  Trigger_100Days_prev: string | null;
  Trigger_100Days_today: string | null;
}

const ETFDashboard: React.FC = () => {
  const navigate = useNavigate();
  const [data, setData] = useState<ETFData[]>([]);
  const [triggerChangesData, setTriggerChangesData] = useState<ETFData[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [activeTab, setActiveTab] = useState('all');

  const handleSymbolClick = (symbol: string) => {
    navigate(`/symbol/${symbol}`);
  };

  const fetchData = async () => {
    setLoading(true);
    setError(null);
    try {
      const [etfResponse, triggerResponse] = await Promise.all([
        DashboardService.getEtfDashboard(),
        DashboardService.getEtfTriggerChanges()
      ]);

      if (etfResponse.success && etfResponse.data) {
        setData(etfResponse.data);
      } else {
        setError(etfResponse.error || 'Failed to fetch ETF data');
      }

      if (triggerResponse.success && triggerResponse.data) {
        setTriggerChangesData(triggerResponse.data);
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

  const filteredData = (activeTab === 'trigger_changes' ? triggerChangesData : data)
    .filter(item => 
      item.SYMBOL?.toLowerCase().includes(searchTerm.toLowerCase())
    );

  const handleExport = async () => {
    const blob = await DashboardService.exportDashboardCsv('etf');
    if (blob) {
      DashboardService.downloadFile(blob, 'etf_dashboard.csv');
    }
  };

  const renderTriggerBadge = (trigger: string | null | undefined) => {
    if (!trigger) return <Badge variant="outline">N/A</Badge>;
    return trigger.toLowerCase() === 'buy' 
      ? <Badge className="bg-green-500 hover:bg-green-600">BUY</Badge>
      : <Badge className="bg-red-500 hover:bg-red-600">SELL</Badge>;
  };

  const getPriceChangeClass = (prev: number | null, today: number | null) => {
    if (!prev || !today) return '';
    return today > prev ? 'text-green-600' : today < prev ? 'text-red-600' : '';
  };

  const stats = {
    total: data.length,
    buySignals10: data.filter(d => d.Trigger_10Days_today?.toLowerCase() === 'buy').length,
    sellSignals10: data.filter(d => d.Trigger_10Days_today?.toLowerCase() === 'sell').length,
    triggerChanges: triggerChangesData.length
  };

  return (
    <div className="p-6 space-y-6">
      {/* Header */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div>
          <h1 className="text-3xl font-bold">ETF Dashboard</h1>
          <p className="text-muted-foreground">Monitor Exchange Traded Funds and their trading signals</p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" onClick={fetchData} disabled={loading}>
            <RefreshCw className={`h-4 w-4 mr-2 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </Button>
          <Button variant="outline" onClick={handleExport}>
            <Download className="h-4 w-4 mr-2" />
            Export
          </Button>
        </div>
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Total ETFs</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{stats.total}</div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Buy Signals (10D)</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-green-600 flex items-center gap-2">
              <TrendingUp className="h-5 w-5" />
              {stats.buySignals10}
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Sell Signals (10D)</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-red-600 flex items-center gap-2">
              <TrendingDown className="h-5 w-5" />
              {stats.sellSignals10}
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
              {stats.triggerChanges}
            </div>
          </CardContent>
        </Card>
      </div>

      {error && (
        <div className="bg-red-100 border border-red-400 text-red-700 px-4 py-3 rounded">
          {error}
        </div>
      )}

      {/* Search and Tabs */}
      <div className="flex flex-col md:flex-row gap-4 items-center">
        <div className="relative flex-1 max-w-sm">
          <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Search ETFs..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="pl-10"
          />
        </div>
        <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full md:w-auto">
          <TabsList>
            <TabsTrigger value="all">All ETFs ({data.length})</TabsTrigger>
            <TabsTrigger value="trigger_changes">Trigger Changes ({triggerChangesData.length})</TabsTrigger>
          </TabsList>
        </Tabs>
      </div>

      {/* Data Table */}
      <Card>
        <CardHeader>
          <CardTitle className="text-xl">ETF Data</CardTitle>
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
                    <th className="text-left p-4 font-medium">Symbol</th>
                    <th className="text-left p-4 font-medium">Date</th>
                    <th className="text-right p-4 font-medium">Avg Price</th>
                    <th className="text-center p-4 font-medium">10D Trigger</th>
                    <th className="text-center p-4 font-medium">25D Trigger</th>
                    <th className="text-center p-4 font-medium">50D Trigger</th>
                    <th className="text-center p-4 font-medium">100D Trigger</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredData.map((item, idx) => (
                    <tr key={idx} className="border-b hover:bg-muted/30">
                      <td className="p-4">
                        <button
                          onClick={() => handleSymbolClick(item.SYMBOL)}
                          className="font-medium text-blue-600 hover:text-blue-800 hover:underline"
                        >
                          {item.SYMBOL}
                        </button>
                      </td>
                      <td className="p-4 text-muted-foreground">{item.DATE1_today}</td>
                      <td className={`p-4 text-right ${getPriceChangeClass(item.AVG_PRICE_prev, item.AVG_PRICE_today)}`}>
                        {item.AVG_PRICE_today?.toFixed(2) ?? 'N/A'}
                      </td>
                      <td className="p-4 text-center">{renderTriggerBadge(item.Trigger_10Days_today)}</td>
                      <td className="p-4 text-center">{renderTriggerBadge(item.Trigger_25Days_today)}</td>
                      <td className="p-4 text-center">{renderTriggerBadge(item.Trigger_50Days_today)}</td>
                      <td className="p-4 text-center">{renderTriggerBadge(item.Trigger_100Days_today)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {filteredData.length === 0 && (
                <div className="text-center py-8 text-muted-foreground">
                  No ETFs found
                </div>
              )}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
};

export default ETFDashboard;
