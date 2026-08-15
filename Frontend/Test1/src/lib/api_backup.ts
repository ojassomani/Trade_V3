// API Service for fetching market data

// API base URL for our Django export interface SymbolApiResponse {
  success: boolean;
  data?: {
    symbol: string;
    historical_data: any[];
    latest_summary: SymbolLatestData;
    total_records: number;
  };
  error?: string;
}

// Watchlist types
export interface WatchlistItem {
  id: number;
  symbol: string;
  name: string;
  sector: string;
  added_at: string;
  latest_data?: SymbolLatestData | null;
  cached_price?: number | null;
}

export interface WatchlistResponse {
  success: boolean;
  data?: WatchlistItem[];
  count?: number;
  message?: string;
  error?: string;
}

// Watchlist management
let watchlist: string[] = JSON.parse(localStorage.getItem('watchlist') || '[]'); API_BASE_URL = 'http://localhost:8000/api/files';

// Types for market data
export interface MarketSymbol {
  id: string;
  symbol: string;
  name: string;
  sector: string;
  price: number;
  change: number;
  changePercent: number;
  volume: string;
  marketCap: string;
  pe: number;
  lastUpdate: string;
  dayHigh?: number;
  dayLow?: number;
  avgVolume?: string;
  description?: string;
}

export interface ChartDataPoint {
  date: string;
  price: number;
  volume: number;
  ema_10?: number;
  ema_25?: number;
  ema_50?: number;
  ema_100?: number;
  trigger_10?: string | null;
  trigger_25?: string | null;
  trigger_50?: string | null;
  trigger_100?: string | null;
}

// Types for individual symbol data from our backend
export interface SymbolLatestData {
  symbol: string;
  date: string;
  close_price: number;
  avg_price: number;
  volume: number | null;
  turnover: number | null;
  ema_10days: number;
  ema_25days: number;
  ema_50days: number;
  ema_100days: number;
  trigger_10days: string | null;
  trigger_25days: string | null;
  trigger_50days: string | null;
  trigger_100days: string | null;
}

export interface SymbolHistoricalData {
  DATE1: string;
  CLOSE_PRICE: number;
  AVG_PRICE: number;
  TTL_TRD_QNTY: number | null;
  TURNOVER_LACS: number | null;
  EMA_10Days: number;
  EMA_25Days: number;
  EMA_50Days: number;
  EMA_100Days: number;
  Trigger_10Days: string | null;
  Trigger_25Days: string | null;
  Trigger_50Days: string | null;
  Trigger_100Days: string | null;
}

export interface SymbolApiResponse {
  success: boolean;
  data?: {
    symbol: string;
    historical_data: SymbolHistoricalData[];
    latest_summary: SymbolLatestData;
    total_records: number;
  };
  error?: string;
}

// Watchlist management
let watchlist: string[] = JSON.parse(localStorage.getItem('watchlist') || '[]');

export const watchlistService = {
  getWatchlist: (): string[] => watchlist,
  
  addToWatchlist: (symbol: string): void => {
    if (!watchlist.includes(symbol)) {
      watchlist.push(symbol);
      localStorage.setItem('watchlist', JSON.stringify(watchlist));
    }
  },
  
  removeFromWatchlist: (symbol: string): void => {
    watchlist = watchlist.filter(s => s !== symbol);
    localStorage.setItem('watchlist', JSON.stringify(watchlist));
  },
  
  isInWatchlist: (symbol: string): boolean => {
    return watchlist.includes(symbol);
  },
  
  clearWatchlist: (): void => {
    watchlist = [];
    localStorage.removeItem('watchlist');
  },
  
  getWatchlistCount: (): number => {
    return watchlist.length;
  }
};

// Mock data generator for development
const generateMockData = (): MarketSymbol[] => {
  const symbols = [
    { symbol: "AAPL", name: "Apple Inc.", sector: "Technology" },
    { symbol: "TSLA", name: "Tesla Inc.", sector: "Automotive" },
    { symbol: "GOOGL", name: "Alphabet Inc.", sector: "Technology" },
    { symbol: "MSFT", name: "Microsoft Corp.", sector: "Technology" },
    { symbol: "AMZN", name: "Amazon.com Inc.", sector: "E-commerce" },
    { symbol: "META", name: "Meta Platforms Inc.", sector: "Technology" },
    { symbol: "NVDA", name: "NVIDIA Corporation", sector: "Technology" },
    { symbol: "BRK.B", name: "Berkshire Hathaway", sector: "Financial" },
    { symbol: "UNH", name: "UnitedHealth Group", sector: "Healthcare" },
    { symbol: "JNJ", name: "Johnson & Johnson", sector: "Healthcare" }
  ];

  return symbols.map((stock, index) => {
    const basePrice = 100 + Math.random() * 300;
    const change = (Math.random() - 0.5) * 10;
    const changePercent = (change / basePrice) * 100;
    const volume = (Math.random() * 50 + 10).toFixed(1) + "M";
    const marketCapValue = (Math.random() * 2 + 0.5).toFixed(2);
    const marketCap = parseFloat(marketCapValue) >= 1 ? `${marketCapValue}T` : `${(parseFloat(marketCapValue) * 1000).toFixed(0)}B`;
    
    return {
      id: (index + 1).toString(),
      symbol: stock.symbol,
      name: stock.name,
      sector: stock.sector,
      price: parseFloat(basePrice.toFixed(2)),
      change: parseFloat(change.toFixed(2)),
      changePercent: parseFloat(changePercent.toFixed(2)),
      volume,
      marketCap,
      pe: parseFloat((Math.random() * 40 + 15).toFixed(1)),
      lastUpdate: new Date().toLocaleTimeString(),
      dayHigh: parseFloat((basePrice * 1.05).toFixed(2)),
      dayLow: parseFloat((basePrice * 0.95).toFixed(2)),
      avgVolume: (Math.random() * 45 + 15).toFixed(1) + "M",
      description: `${stock.name} is a leading company in the ${stock.sector} sector.`
    };
  });
};

// API functions
export const marketAPI = {
  // Fetch all market data
  getAllSymbols: async (): Promise<MarketSymbol[]> => {
    try {
      // Replace with real API call
      // const response = await fetch(`${API_BASE_URL}/symbols`);
      // return await response.json();
      
      // For now, return mock data
      return new Promise(resolve => {
        setTimeout(() => resolve(generateMockData()), 500);
      });
    } catch (error) {
      console.error('Error fetching symbols:', error);
      return generateMockData();
    }
  },

  // Fetch specific symbol data
  getSymbol: async (symbol: string): Promise<MarketSymbol | null> => {
    try {
      // Replace with real API call
      // const response = await fetch(`${API_BASE_URL}/symbols/${symbol}`);
      // return await response.json();
      
      // For now, find in mock data
      const allSymbols = await marketAPI.getAllSymbols();
      return allSymbols.find(s => s.symbol === symbol) || null;
    } catch (error) {
      console.error(`Error fetching symbol ${symbol}:`, error);
      return null;
    }
  },

  // Fetch chart data for a symbol
  getChartData: async (symbol: string, timeframe: string = '1M'): Promise<ChartDataPoint[]> => {
    try {
      // Replace with real API call
      // const response = await fetch(`${API_BASE_URL}/symbols/${symbol}/chart?timeframe=${timeframe}`);
      // return await response.json();
      
      // For now, generate mock chart data
      const symbolData = await marketAPI.getSymbol(symbol);
      if (!symbolData) return [];
      
      const basePrice = symbolData.price;
      const data: ChartDataPoint[] = [];
      
      for (let i = 30; i >= 0; i--) {
        const date = new Date();
        date.setDate(date.getDate() - i);
        const volatility = Math.random() * 0.1 - 0.05;
        const price = basePrice * (1 + volatility * i / 30);
        
        data.push({
          date: date.toISOString().split('T')[0],
          price: parseFloat(price.toFixed(2)),
          volume: Math.floor(Math.random() * 50 + 20)
        });
      }
      
      return data;
    } catch (error) {
      console.error(`Error fetching chart data for ${symbol}:`, error);
      return [];
    }
  },

  // Fetch individual symbol data from our backend
  getSymbolData: async (symbol: string): Promise<SymbolApiResponse | null> => {
    try {
      const response = await fetch(`${API_BASE_URL}/symbol/${symbol}/`);
      const data: SymbolApiResponse = await response.json();
      
      if (!data.success) {
        throw new Error(data.error || 'Failed to fetch symbol data');
      }
      
      return data;
    } catch (error) {
      console.error(`Error fetching symbol data for ${symbol}:`, error);
      return null;
    }
  },

  // Convert backend data to chart format for AVG price and EMA lines
  getSymbolChartData: (symbolData: SymbolApiResponse): ChartDataPoint[] => {
    if (!symbolData?.data?.historical_data) return [];
    
    return symbolData.data.historical_data.map(record => ({
      date: record.DATE1,
      price: record.AVG_PRICE,
      volume: record.TTL_TRD_QNTY || 0,
      ema_10: record.EMA_10Days,
      ema_25: record.EMA_25Days,
      ema_50: record.EMA_50Days,
      ema_100: record.EMA_100Days,
      trigger_10: record.Trigger_10Days,
      trigger_25: record.Trigger_25Days,
      trigger_50: record.Trigger_50Days,
      trigger_100: record.Trigger_100Days
    }));
  },

  // Fetch watchlist symbols
  getWatchlistSymbols: async (): Promise<MarketSymbol[]> => {
    const watchlistSymbols = watchlistService.getWatchlist();
    const allSymbols = await marketAPI.getAllSymbols();
    return allSymbols.filter(symbol => watchlistSymbols.includes(symbol.symbol));
  },

  // Search symbols
  searchSymbols: async (query: string): Promise<MarketSymbol[]> => {
    const allSymbols = await marketAPI.getAllSymbols();
    return allSymbols.filter(symbol => 
      symbol.symbol.toLowerCase().includes(query.toLowerCase()) ||
      symbol.name.toLowerCase().includes(query.toLowerCase())
    );
  }
};