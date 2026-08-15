import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route } from "react-router-dom";
import { Layout } from "@/components/Layout";
import Index from "./pages/Index";
import UploadEnhanced from "./pages/UploadEnhanced";
import TriggeredData from "./pages/TriggeredData";
import Watchlist from "./pages/Watchlist";
import AllData from "./pages/AllData";
import SymbolDetail from "./pages/SymbolDetail";
import Dashboard from "./pages/Dashboard";
import SymbolDetailNew from "./pages/SymbolDetail_new";
import ETFDashboard from "./pages/ETFDashboard";
import DeliveryVolumeDashboard from "./pages/DeliveryVolumeDashboard";
import NiftyDashboard from "./pages/NiftyDashboard";
import WishlistDashboard from "./pages/WishlistDashboard";
import CustomListsDashboard from "./pages/CustomListsDashboard";
import NotFound from "./pages/NotFound";

const queryClient = new QueryClient();

const App = () => (
  <QueryClientProvider client={queryClient}>
    <TooltipProvider>
      <Toaster />
      <Sonner />
      <BrowserRouter>
        <Layout>
          <Routes>
            <Route path="/" element={<Index />} />
            <Route path="/dashboard" element={<Dashboard />} />
            <Route path="/upload" element={<UploadEnhanced />} />
            <Route path="/triggered" element={<TriggeredData />} />
            <Route path="/watchlist" element={<Watchlist />} />
            <Route path="/wishlist" element={<WishlistDashboard />} />
            <Route path="/etf" element={<ETFDashboard />} />
            <Route path="/delivery-volume" element={<DeliveryVolumeDashboard />} />
            <Route path="/nifty" element={<NiftyDashboard />} />
            <Route path="/custom-lists" element={<CustomListsDashboard />} />
            <Route path="/all-data" element={<AllData />} />
            <Route path="/symbol/:symbol" element={<SymbolDetail />} />
            <Route path="/symbol-detail/:symbol" element={<SymbolDetailNew />} />
            {/* ADD ALL CUSTOM ROUTES ABOVE THE CATCH-ALL "*" ROUTE */}
            <Route path="*" element={<NotFound />} />
          </Routes>
        </Layout>
      </BrowserRouter>
    </TooltipProvider>
  </QueryClientProvider>
);

export default App;
