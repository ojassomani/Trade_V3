import React, { useState } from 'react';
import Dashboard from './pages/Dashboard';
import SymbolDetail from './pages/SymbolDetail_new';
import DashboardService from './services/dashboardService';

/**
 * Example App.tsx integration with the new dashboard system
 * This shows how to integrate all the new components and services
 */

type PageType = 'dashboard' | 'symbol-detail';

const App: React.FC = () => {
  const [currentPage, setCurrentPage] = useState<PageType>('dashboard');
  const [selectedSymbol, setSelectedSymbol] = useState<string | null>(null);

  const handleNavigateToSymbol = (symbol: string) => {
    setSelectedSymbol(symbol);
    setCurrentPage('symbol-detail');
  };

  const handleNavigateToDashboard = () => {
    setCurrentPage('dashboard');
    setSelectedSymbol(null);
  };

  return (
    <div className="app">
      {/* Navigation */}
      <nav className="app-nav">
        <div className="nav-brand">
          <h1>Trading Strategy Dashboard</h1>
        </div>
        <div className="nav-menu">
          <button 
            className={currentPage === 'dashboard' ? 'active' : ''}
            onClick={handleNavigateToDashboard}
          >
            📊 Dashboard
          </button>
        </div>
      </nav>

      {/* Main Content */}
      <main className="app-main">
        {currentPage === 'dashboard' && (
          <Dashboard onSymbolSelect={handleNavigateToSymbol} />
        )}
        {currentPage === 'symbol-detail' && selectedSymbol && (
          <SymbolDetail symbol={selectedSymbol} onBack={handleNavigateToDashboard} />
        )}
      </main>

      {/* Footer */}
      <footer className="app-footer">
        <p>&copy; 2025 Trading Strategy Dashboard. All rights reserved.</p>
      </footer>
    </div>
  );
};

export default App;

/**
 * INTEGRATION CHECKLIST:
 * 
 * ✅ 1. Install dependencies
 *      npm install recharts lucide-react axios
 * 
 * ✅ 2. Copy component files
 *      - pages/Dashboard.tsx
 *      - pages/Dashboard.css
 *      - pages/SymbolDetail_new.tsx
 *      - pages/SymbolDetail_new.css
 * 
 * ✅ 3. Copy service files
 *      - services/dashboardService.ts
 * 
 * ✅ 4. Update App.tsx with this code
 * 
 * ✅ 5. Verify backend is running
 *      python manage.py runserver
 * 
 * ✅ 6. Update API_BASE_URL in dashboardService.ts if needed
 * 
 * ✅ 7. Run frontend
 *      npm run dev
 * 
 * ✅ 8. Trigger data processing
 *      - Click "Process Data" button in dashboard
 *      - Or: curl -X POST http://localhost:8000/api/process-data/
 * 
 * ✅ 9. Verify data appears in dashboard
 */

/**
 * USAGE EXAMPLES:
 * 
 * 1. Get Trigger Changes for 10 days:
 *    const data = await DashboardService.getTriggerChanges('10', '2025-12-24');
 * 
 * 2. Get symbol details:
 *    const details = await DashboardService.getSymbolDetail('RELIANCE');
 * 
 * 3. Export data:
 *    const blob = await DashboardService.exportDashboardCsv('trigger_changes');
 *    DashboardService.downloadFile(blob, 'triggers.csv');
 * 
 * 4. Filter data:
 *    const filtered = DashboardService.filterData(data, {
 *      'Trigger_Status': 'buy',
 *      'SYMBOL': 'RELIANCE'
 *    });
 * 
 * 5. Sort data:
 *    const sorted = DashboardService.sortData(data, 'Change_Price', false);
 * 
 * 6. Get statistics:
 *    const stats = DashboardService.calculateStats(data, 'Change_Price');
 *    console.log(`Min: ${stats.min}, Max: ${stats.max}, Avg: ${stats.avg}`);
 */
