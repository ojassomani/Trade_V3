import React, { useState, useEffect } from 'react';
import { useParams } from 'react-router-dom';
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer, BarChart, Bar } from 'recharts';
import { ArrowUp, ArrowDown, TrendingUp } from 'lucide-react';
import './SymbolDetail_new.css';

interface SymbolDetailProps {
  symbol?: string;
  onBack?: () => void;
}

const SymbolDetail: React.FC<SymbolDetailProps> = ({ symbol: propSymbol, onBack }) => {
  const { symbol: routeSymbol } = useParams<{ symbol: string }>();
  const symbol = propSymbol || routeSymbol;
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [chartType, setChartType] = useState('price');

  useEffect(() => {
    const fetchSymbolData = async () => {
      setLoading(true);
      setError(null);
      try {
        const response = await fetch(`/api/symbol/${symbol}/`);
        const result = await response.json();

        if (result.success) {
          setData(result);
        } else {
          setError(result.error || 'Failed to load symbol data');
        }
      } catch (error) {
        setError(error.message);
      } finally {
        setLoading(false);
      }
    };

    if (symbol) {
      fetchSymbolData();
    }
  }, [symbol]);

  if (loading) {
    return <div className="symbol-detail-container loading">Loading symbol data...</div>;
  }

  if (error) {
    return <div className="symbol-detail-container error">{error}</div>;
  }

  if (!data) {
    return <div className="symbol-detail-container">No data found</div>;
  }

  const latest = data.latest || {};
  const previous = data.previous || {};
  const allData = data.all_data || [];

  // Calculate price change
  const priceChange = latest.AVG_PRICE - previous.AVG_PRICE;
  const priceChangePercent = previous.AVG_PRICE ? ((priceChange / previous.AVG_PRICE) * 100).toFixed(2) : 0;

  // Calculate EMA changes for each period
  const emaChanges = {
    10: (latest.EMA_10Days || 0) - (previous.EMA_10Days || 0),
    25: (latest.EMA_25Days || 0) - (previous.EMA_25Days || 0),
    50: (latest.EMA_50Days || 0) - (previous.EMA_50Days || 0),
    100: (latest.EMA_100Days || 0) - (previous.EMA_100Days || 0),
  };

  const renderMetric = (label, value, change, isPositive) => (
    <div className="metric-card">
      <div className="metric-label">{label}</div>
      <div className="metric-value">{typeof value === 'number' ? value.toFixed(2) : value}</div>
      {change !== undefined && (
        <div className={`metric-change ${isPositive ? 'positive' : 'negative'}`}>
          {isPositive ? <ArrowUp size={14} /> : <ArrowDown size={14} />}
          {Math.abs(change).toFixed(2)}
        </div>
      )}
    </div>
  );

  return (
    <div className="symbol-detail-container">
      <div className="symbol-header">
        <div className="symbol-title">
          <h1>{symbol}</h1>
          <div className={`price-display ${priceChange >= 0 ? 'positive' : 'negative'}`}>
            <span className="price">{latest.AVG_PRICE?.toFixed(2) || 'N/A'}</span>
            <span className="change">
              {priceChange >= 0 ? '+' : ''}{priceChange.toFixed(2)} ({priceChangePercent}%)
            </span>
          </div>
        </div>
      </div>

      <div className="symbol-metrics">
        {renderMetric('Current Price', latest.AVG_PRICE, priceChange, priceChange >= 0)}
        {renderMetric('Delivery Volume', latest.DELIV_VOL, latest.DELIV_VOL - (previous.DELIV_VOL || 0), true)}
        {renderMetric('Total Traded Qty', latest.TTL_TRD_QNTY, undefined, true)}
      </div>

      <div className="symbol-triggers">
        <h2>🎯 Trigger Status</h2>
        <div className="trigger-grid">
          {[10, 25, 50, 100].map(days => (
            <div key={days} className="trigger-card">
              <div className="trigger-label">{days}-Day Trigger</div>
              <div className={`trigger-status ${latest[`Trigger_${days}Days`]}`}>
                {latest[`Trigger_${days}Days`] || 'N/A'}
              </div>
              <div className="trigger-ema">
                EMA: {latest[`EMA_${days}Days`]?.toFixed(2) || 'N/A'}
              </div>
              <div className={`ema-change ${emaChanges[days] >= 0 ? 'positive' : 'negative'}`}>
                {emaChanges[days] >= 0 ? '+' : ''}{emaChanges[days].toFixed(2)}
              </div>
            </div>
          ))}
        </div>
      </div>

      <div className="symbol-chart">
        <div className="chart-controls">
          <button 
            className={`chart-btn ${chartType === 'price' ? 'active' : ''}`}
            onClick={() => setChartType('price')}
          >
            Price Trend
          </button>
          <button 
            className={`chart-btn ${chartType === 'ema' ? 'active' : ''}`}
            onClick={() => setChartType('ema')}
          >
            EMA Analysis
          </button>
          <button 
            className={`chart-btn ${chartType === 'volume' ? 'active' : ''}`}
            onClick={() => setChartType('volume')}
          >
            Volume
          </button>
        </div>

        <ResponsiveContainer width="100%" height={400}>
          {chartType === 'price' ? (
            <LineChart data={allData.slice(-100)}>
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis dataKey="DATE1" />
              <YAxis />
              <Tooltip />
              <Legend />
              <Line 
                type="monotone" 
                dataKey="AVG_PRICE" 
                stroke="#667eea" 
                name="Avg Price"
                dot={false}
              />
            </LineChart>
          ) : chartType === 'ema' ? (
            <LineChart data={allData.slice(-100)}>
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis dataKey="DATE1" />
              <YAxis />
              <Tooltip />
              <Legend />
              <Line 
                type="monotone" 
                dataKey="EMA_10Days" 
                stroke="#f44336" 
                name="EMA 10"
                dot={false}
              />
              <Line 
                type="monotone" 
                dataKey="EMA_25Days" 
                stroke="#ff9800" 
                name="EMA 25"
                dot={false}
              />
              <Line 
                type="monotone" 
                dataKey="EMA_50Days" 
                stroke="#4caf50" 
                name="EMA 50"
                dot={false}
              />
              <Line 
                type="monotone" 
                dataKey="EMA_100Days" 
                stroke="#2196f3" 
                name="EMA 100"
                dot={false}
              />
            </LineChart>
          ) : chartType === 'volume' ? (
            <BarChart data={allData.slice(-100)}>
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis dataKey="DATE1" />
              <YAxis />
              <Tooltip />
              <Legend />
              <Bar dataKey="DELIV_VOL" fill="#667eea" name="Delivery Volume" />
            </BarChart>
          ) : null}
        </ResponsiveContainer>
      </div>

      <div className="symbol-data-table">
        <h2>Historical Data</h2>
        <div className="table-wrapper">
          <table>
            <thead>
              <tr>
                <th>Date</th>
                <th>Price</th>
                <th>EMA 10</th>
                <th>EMA 25</th>
                <th>Trigger 10</th>
                <th>Volume</th>
              </tr>
            </thead>
            <tbody>
              {allData.slice(-50).reverse().map((row, idx) => (
                <tr key={idx}>
                  <td>{row.DATE1}</td>
                  <td>{row.AVG_PRICE?.toFixed(2)}</td>
                  <td>{row.EMA_10Days?.toFixed(2)}</td>
                  <td>{row.EMA_25Days?.toFixed(2)}</td>
                  <td className={`trigger-${row.Trigger_10Days}`}>{row.Trigger_10Days}</td>
                  <td>{row.DELIV_VOL?.toFixed(0)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

export default SymbolDetail;
