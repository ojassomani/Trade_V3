import { useState } from "react";
import { Zap, Clock, TrendingUp, TrendingDown } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { SearchBar } from "@/components/SearchBar";
import { Link } from "react-router-dom";

// Mock data for triggered events
const triggeredData = [
  {
    id: "1",
    symbol: "AAPL",
    trigger: "Price Alert",
    value: 185.50,
    change: 2.5,
    changePercent: 1.37,
    timestamp: "2024-01-15 09:30:15",
    status: "active"
  },
  {
    id: "2", 
    symbol: "TSLA",
    trigger: "Volume Spike",
    value: 242.80,
    change: -5.2,
    changePercent: -2.10,
    timestamp: "2024-01-15 09:28:42",
    status: "triggered"
  },
  {
    id: "3",
    symbol: "GOOGL",
    trigger: "RSI Oversold",
    value: 142.30,
    change: 1.8,
    changePercent: 1.28,
    timestamp: "2024-01-15 09:25:18",
    status: "pending"
  }
];

export default function TriggeredDataPage() {
  const [searchTerm, setSearchTerm] = useState("");

  const filteredData = triggeredData.filter(item =>
    item.symbol.toLowerCase().includes(searchTerm.toLowerCase()) ||
    item.trigger.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const getStatusColor = (status: string) => {
    switch (status) {
      case "active": return "bg-success";
      case "triggered": return "bg-warning";
      case "pending": return "bg-muted";
      default: return "bg-muted";
    }
  };

  const getChangeColor = (change: number) => {
    return change >= 0 ? "text-data-positive" : "text-data-negative";
  };

  return (
    <div className="p-6 space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold">Triggered Data</h1>
          <p className="text-muted-foreground">Monitor triggered events and alerts</p>
        </div>
        <SearchBar
          placeholder="Search symbols or triggers..."
          value={searchTerm}
          onChange={setSearchTerm}
        />
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Active Triggers</CardTitle>
            <Zap className="h-4 w-4 text-success" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">12</div>
            <p className="text-xs text-muted-foreground">
              +2 from last hour
            </p>
          </CardContent>
        </Card>
        
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Recent Alerts</CardTitle>
            <Clock className="h-4 w-4 text-warning" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">8</div>
            <p className="text-xs text-muted-foreground">
              Last 15 minutes
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Processing Time</CardTitle>
            <TrendingUp className="h-4 w-4 text-primary" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">1.2s</div>
            <p className="text-xs text-muted-foreground">
              Average response time
            </p>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Recent Triggered Events</CardTitle>
          <CardDescription>
            Real-time monitoring of triggered conditions and alerts
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="space-y-3">
            {filteredData.map((item) => (
              <div key={item.id} className="flex items-center justify-between p-4 bg-card border border-border rounded-lg hover:bg-muted/50 transition-colors">
                <div className="flex items-center gap-4">
                  <Badge className={getStatusColor(item.status)}>
                    {item.status}
                  </Badge>
                  <div>
                    <Link 
                      to={`/symbol/${item.symbol}`}
                      className="font-medium hover:text-primary transition-colors"
                    >
                      {item.symbol}
                    </Link>
                    <p className="text-sm text-muted-foreground">{item.trigger}</p>
                  </div>
                </div>
                
                <div className="text-right">
                  <p className="font-medium">${item.value.toFixed(2)}</p>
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
                
                <div className="text-right text-sm text-muted-foreground">
                  <p>{item.timestamp.split(" ")[1]}</p>
                  <p>{item.timestamp.split(" ")[0]}</p>
                </div>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}