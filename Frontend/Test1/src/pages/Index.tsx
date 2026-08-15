import { useState, useEffect } from "react";
import { TrendingUp, Upload, Zap, Heart, Database, BarChart3, Activity, RefreshCw } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Link } from "react-router-dom";
import { watchlistService } from "@/lib/api";
import { useDashboardData } from "@/hooks/useDashboardData";

const Index = () => {
  const [watchlistCount, setWatchlistCount] = useState(0);
  const { dashboardData, loading, error, refetch } = useDashboardData();

  useEffect(() => {
    setWatchlistCount(watchlistService.getWatchlistCount());
    
    // Listen for watchlist changes
    const handleStorageChange = () => {
      setWatchlistCount(watchlistService.getWatchlistCount());
    };
    
    window.addEventListener('storage', handleStorageChange);
    return () => window.removeEventListener('storage', handleStorageChange);
  }, []);

  const quickStats = [
    { 
      title: "Active Symbols", 
      value: dashboardData?.all_data?.length?.toString() || "Loading...", 
      icon: Database, 
      color: "text-primary" 
    },
    { 
      title: "Triggered Alerts", 
      value: dashboardData?.triggered_data?.length?.toString() || "Loading...", 
      icon: Zap, 
      color: "text-warning" 
    },
    { 
      title: "Watchlist Items", 
      value: watchlistCount.toString(), 
      icon: Heart, 
      color: "text-destructive" 
    }
  ];

  const quickActions = [
    {
      title: "Upload Data",
      description: "Upload CSV files for instant processing",
      icon: Upload,
      href: "/upload",
      color: "bg-primary"
    },
    {
      title: "View Triggered Data", 
      description: "Monitor triggered events and alerts",
      icon: Zap,
      href: "/triggered",
      color: "bg-warning"
    },
    {
      title: "My Watchlist",
      description: "Track your favorite symbols",
      icon: Heart,
      href: "/wishlist",
      color: "bg-destructive"
    },
    {
      title: "All Data",
      description: "Browse all symbols and data",
      icon: Database,
      href: "/all-data",
      color: "bg-secondary"
    }
  ];

  return (
    <div className="p-6 space-y-6">
      {/* Header Section */}
      <div className="flex items-center justify-between">
        <div>
          <div className="flex items-center gap-3 mb-2">
            <BarChart3 className="h-8 w-8 text-primary" />
            <h1 className="text-3xl font-bold">Trading Dashboard</h1>
          </div>
          <p className="text-muted-foreground">
            Monitor, analyze, and track your trading symbols - {dashboardData?.latest_date || "Loading..."}
          </p>
        </div>
        <div className="flex items-center gap-4">
          <Button onClick={refetch} variant="outline" size="sm" disabled={loading}>
            <RefreshCw className={`h-4 w-4 mr-2 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </Button>
        </div>
      </div>

      {/* Quick Stats */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {quickStats.map((stat, index) => (
          <Card key={index} className="relative overflow-hidden">
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">
                {stat.title}
              </CardTitle>
              <stat.icon className={`h-4 w-4 ${stat.color}`} />
            </CardHeader>
            <CardContent>
              <div className={`text-2xl font-bold ${stat.color}`}>
                {stat.value}
              </div>
            </CardContent>
            <div className="absolute inset-0 bg-gradient-to-r from-transparent to-primary/5 pointer-events-none" />
          </Card>
        ))}
      </div>

      {/* Quick Actions */}
      <Card>
        <CardHeader>
          <CardTitle>Quick Actions</CardTitle>
          <CardDescription>Access key features and navigate your trading workspace</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
            {quickActions.map((action, index) => (
              <Card key={index} className="group cursor-pointer hover:shadow-lg transition-all duration-300 hover:-translate-y-1">
                <Link to={action.href} className="block h-full">
                  <CardHeader className="text-center">
                    <div className={`inline-flex h-12 w-12 items-center justify-center rounded-lg ${action.color} mx-auto mb-4 group-hover:scale-110 transition-transform duration-300`}>
                      <action.icon className="h-6 w-6 text-white" />
                    </div>
                    <CardTitle className="text-lg group-hover:text-primary transition-colors">
                      {action.title}
                    </CardTitle>
                    <CardDescription className="text-sm">
                      {action.description}
                    </CardDescription>
                  </CardHeader>
                </Link>
              </Card>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* Recent Activity Preview */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Activity className="h-5 w-5" />
            Recent Activity
          </CardTitle>
          <CardDescription>
            Latest market updates and system activity
          </CardDescription>
        </CardHeader>
        <CardContent>
          {loading ? (
            <div className="flex items-center justify-center py-8">
              <div className="flex items-center gap-2">
                <RefreshCw className="h-4 w-4 animate-spin" />
                <span>Loading activity...</span>
              </div>
            </div>
          ) : error ? (
            <div className="text-center py-8">
              <p className="text-muted-foreground mb-4">Unable to load recent activity</p>
              <Button onClick={refetch} variant="outline" size="sm">
                <RefreshCw className="h-4 w-4 mr-2" />
                Retry
              </Button>
            </div>
          ) : (
            <>
              <div className="space-y-4">
                {dashboardData?.triggered_data?.slice(0, 3).map((item, index) => (
                  <div key={index} className="flex items-center justify-between p-4 rounded-lg bg-muted/50">
                    <div className="flex items-center gap-3">
                      <div className={`h-2 w-2 rounded-full ${
                        item.Trigger_10Days_today === 'buy' ? 'bg-green-500 animate-pulse' : 
                        item.Trigger_10Days_today === 'sell' ? 'bg-red-500 animate-pulse' : 'bg-blue-500'
                      }`} />
                      <span className="font-medium">
                        {item.SYMBOL} - {item.Trigger_10Days_today === 'buy' ? 'Buy' : item.Trigger_10Days_today === 'sell' ? 'Sell' : 'Signal'} trigger
                      </span>
                    </div>
                    <Link to={`/symbol/${item.SYMBOL}`}>
                      <Button variant="ghost" size="sm">View</Button>
                    </Link>
                  </div>
                )) || (
                  <div className="text-center py-8">
                    <Activity className="mx-auto h-12 w-12 text-muted-foreground mb-4" />
                    <p className="text-muted-foreground">No recent activity available</p>
                  </div>
                )}
              </div>
              <div className="mt-6 text-center">
                <Button asChild>
                  <Link to="/triggered">
                    <Zap className="h-4 w-4 mr-2" />
                    View All Triggered Data
                  </Link>
                </Button>
              </div>
            </>
          )}
        </CardContent>
      </Card>
    </div>
  );
};

export default Index;
