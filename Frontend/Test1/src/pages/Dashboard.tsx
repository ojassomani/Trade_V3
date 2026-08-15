import React, { useState, useEffect } from 'react';
import { BarChart, Bar, LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer, ScatterChart, Scatter } from 'recharts';
import { Download, RefreshCw, Calendar, Filter } from 'lucide-react';
import './Dashboard.css';

interface DashboardProps {
  onSymbolSelect?: (symbol: string) => void;
}

const Dashboard: React.FC<DashboardProps> = ({ onSymbolSelect }) => {
  const [dashboardType, setDashboardType] = useState('trigger_changes');
  const [triggerDays, setTriggerDays] = useState('10');
  const [data, setData] = useState([]);
  const [filteredData, setFilteredData] = useState([]);
  const [loading, setLoading] = useState(false);
  const [dates, setDates] = useState([]);
  const [selectedDate, setSelectedDate] = useState(new Date().toISOString().split('T')[0]);
  const [symbols, setSymbols] = useState([]);
  const [selectedSymbols, setSelectedSymbols] = useState([]);
  const [error, setError] = useState(null);
  const [stats, setStats] = useState<{
    totalCount?: number;
    buySignals?: number;
    sellSignals?: number;
    avgPriceChange?: number;
  }>({});

  // Fetch available dates
  useEffect(() => {
    const fetchDates = async () => {
      try {
        const response = await fetch('/api/files/dashboards/available-dates/');
        const result = await response.json();
        if (result.success) {
          setDates(result.dates);
        }
      } catch (error) {
        console.error('Error fetching dates:', error);
      }
    };
    fetchDates();
  }, []);

  // Fetch available symbols
  useEffect(() => {
    const fetchSymbols = async () => {
      try {
        const response = await fetch('/api/files/dashboards/available-symbols/');
        const result = await response.json();
        if (result.success) {
          setSymbols(result.symbols);
        }
      } catch (error) {
        console.error('Error fetching symbols:', error);
      }
    };
    fetchSymbols();
  }, []);

  // Fetch dashboard data
  const fetchDashboardData = async () => {
    setLoading(true);
    setError(null);
    try {
      let url = '';
      
      if (dashboardType === 'trigger_changes') {
        url = `/api/files/dashboards/trigger-changes/${triggerDays}/?date=${selectedDate}`;
      } else if (dashboardType === 'combined') {
        url = `/api/files/dashboards/combined/?date=${selectedDate}`;
      } else if (dashboardType === 'etf') {
        url = `/api/files/dashboards/etf/?date=${selectedDate}`;
      } else if (dashboardType === 'delivery_volume') {
        url = `/api/files/dashboards/delivery-volume/?date=${selectedDate}`;
      } else if (dashboardType === 'all_market') {
        url = `/api/files/dashboards/all-market/?date=${selectedDate}`;
      }

      const response = await fetch(url);
      const result = await response.json();

      if (result.success) {
        setData(result.data);
        filterAndCalculateStats(result.data);
      } else {
        setError(result.error || 'Failed to fetch data');
      }
    } catch (error) {
      setError(error.message);
    } finally {
      setLoading(false);
    }
  };

  const filterAndCalculateStats = (rawData) => {
    let filtered = rawData;

    // Filter by selected symbols if any
    if (selectedSymbols.length > 0) {
      filtered = filtered.filter(item => selectedSymbols.includes(item.SYMBOL || item.Symbol));
    }

    setFilteredData(filtered);

    // Calculate statistics
    const calculateStats = () => {
      const totalCount = filtered.length;
      const buySignals = filtered.filter(item => item.Trigger_Status === 'buy' || item.TRIGGER === 'buy').length;
      const sellSignals = filtered.filter(item => item.Trigger_Status === 'sell' || item.TRIGGER === 'sell').length;

      const priceChanges = filtered
        .map(item => item.Change_Price || item.Percentage_Change_Price || 0)
        .filter(val => typeof val === 'number');

      const avgPriceChange = priceChanges.length > 0
        ? parseFloat((priceChanges.reduce((a, b) => a + b, 0) / priceChanges.length).toFixed(2))
        : 0;

      return {
        totalCount,
        buySignals,
        sellSignals,
        avgPriceChange
      };
    };

    setStats(calculateStats());
  };

  // Process data when dashboard type or date changes
  useEffect(() => {
    fetchDashboardData();
  }, [dashboardType, triggerDays, selectedDate]);

  // Refilter when selected symbols change
  useEffect(() => {
    filterAndCalculateStats(data);
  }, [selectedSymbols, data]);

  const handleExport = async () => {
    try {
      const filename = `${dashboardType}_${selectedDate}.csv`;
      const response = await fetch(`/api/files/dashboards/export/${dashboardType}/?date=${selectedDate}`);
      
      if (response.ok) {
        const blob = await response.blob();
        const url = window.URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = filename;
        link.click();
      }
    } catch (error) {
      setError('Failed to export data');
    }
  };

  const handleProcessData = async () => {
    if (!window.confirm('This will trigger a full data processing pipeline. Continue?')) {
      return;
    }

    setLoading(true);
    try {
      const response = await fetch('/api/files/dashboards/process-data/', { method: 'POST' });
      const result = await response.json();
      
      if (result.success) {
        alert('Data processing started. Please wait...');
        // Refresh data after processing
        setTimeout(() => fetchDashboardData(), 2000);
      } else {
        setError(result.error || 'Processing failed');
      }
    } catch (error) {
      setError('Failed to process data');
    } finally {
      setLoading(false);
    }
  };

  const renderChart = () => {
    if (filteredData.length === 0) return <div className="chart-placeholder">No data available</div>;

    if (dashboardType === 'trigger_changes' || dashboardType === 'combined') {
      return (
        <ResponsiveContainer width="100%" height={400}>
          <BarChart data={filteredData.slice(0, 20)}>
            <CartesianGrid strokeDasharray="3 3" />
            <XAxis dataKey="Symbol" angle={-45} textAnchor="end" height={100} />
            <YAxis />
            <Tooltip />
            <Legend />
            <Bar dataKey="Change_Price" fill="#8884d8" name="Price Change" />
          </BarChart>
        </ResponsiveContainer>
      );
    }

    if (dashboardType === 'etf') {
      return (
        <ResponsiveContainer width="100%" height={400}>
          <LineChart data={filteredData.slice(0, 20)}>
            <CartesianGrid strokeDasharray="3 3" />
            <XAxis dataKey="SYMBOL" />
            <YAxis />
            <Tooltip />
            <Legend />
            <Line type="monotone" dataKey="AVG_PRICE_today" stroke="#82ca9d" />
          </LineChart>
        </ResponsiveContainer>
      );
    }

    return <div className="chart-placeholder">Chart not available for this dashboard</div>;
  };

  return (
    <div className="dashboard-container">
      <div className="dashboard-header">
        <h1>📊 Trading Dashboard</h1>
        <div className="header-controls">
          <button onClick={handleProcessData} disabled={loading} className="btn-primary">
            <RefreshCw size={18} /> Process Data
          </button>
          <button onClick={handleExport} disabled={loading} className="btn-secondary">
            <Download size={18} /> Export
          </button>
        </div>
      </div>

      {error && <div className="error-message">{error}</div>}

      <div className="dashboard-controls">
        <div className="control-group">
          <label>Dashboard Type</label>
          <select value={dashboardType} onChange={(e) => setDashboardType(e.target.value)}>
            <option value="trigger_changes">Trigger Changes</option>
            <option value="combined">Combined</option>
            <option value="etf">ETF</option>
            <option value="delivery_volume">Delivery Quantity</option>
            <option value="all_market">All Market</option>
          </select>
        </div>

        {dashboardType === 'trigger_changes' && (
          <div className="control-group">
            <label>Days</label>
            <select value={triggerDays} onChange={(e) => setTriggerDays(e.target.value)}>
              <option value="10">10 Days</option>
              <option value="25">25 Days</option>
              <option value="50">50 Days</option>
              <option value="100">100 Days</option>
            </select>
          </div>
        )}

        <div className="control-group">
          <label>Date</label>
          <select value={selectedDate} onChange={(e) => setSelectedDate(e.target.value)}>
            {dates.map(date => (
              <option key={date} value={date}>{date}</option>
            ))}
          </select>
        </div>

        <div className="control-group">
          <label>Filter Symbols</label>
          <select multiple value={selectedSymbols} onChange={(e) => setSelectedSymbols(Array.from(e.target.selectedOptions, option => option.value))}>
            {symbols.map(symbol => (
              <option key={symbol} value={symbol}>{symbol}</option>
            ))}
          </select>
        </div>
      </div>

      <div className="dashboard-stats">
        <div className="stat-card">
          <div className="stat-value">{stats.totalCount || 0}</div>
          <div className="stat-label">Total Symbols</div>
        </div>
        <div className="stat-card">
          <div className="stat-value" style={{ color: '#4caf50' }}>{stats.buySignals || 0}</div>
          <div className="stat-label">Buy Signals</div>
        </div>
        <div className="stat-card">
          <div className="stat-value" style={{ color: '#f44336' }}>{stats.sellSignals || 0}</div>
          <div className="stat-label">Sell Signals</div>
        </div>
        <div className="stat-card">
          <div className="stat-value">{stats.avgPriceChange || 0}%</div>
          <div className="stat-label">Avg Price Change</div>
        </div>
      </div>

      <div className="dashboard-chart">
        {loading ? <div className="loading">Loading...</div> : renderChart()}
      </div>

      <div className="dashboard-table">
        <h2>Data Table</h2>
        <div className="table-wrapper">
          <table>
            <thead>
              <tr>
                {filteredData.length > 0 && Object.keys(filteredData[0]).slice(0, 8).map(key => (
                  <th key={key}>{key}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {filteredData.slice(0, 50).map((row, idx) => (
                <tr key={idx}>
                  {Object.values(row).slice(0, 8).map((val, i) => (
                    <td key={i}>{String(val).substring(0, 30)}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

export default Dashboard;
