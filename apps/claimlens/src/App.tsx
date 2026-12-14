import React from 'react';
import { Sidebar, NavRoute } from './components/layout/Sidebar';
import { TopBar } from './components/layout/TopBar';
import { DashboardPage } from './pages/DashboardPage';
import { ClaimsListPage } from './pages/ClaimsListPage';
import { NewClaimPage } from './pages/NewClaimPage';
import { ClaimDetailPage } from './pages/ClaimDetailPage';
import { ReviewQueuePage } from './pages/ReviewQueuePage';
import { ProductIntelligencePage } from './pages/ProductIntelligencePage';
import { BatchAnalysisPage } from './pages/BatchAnalysisPage';
import { ReportsPage } from './pages/ReportsPage';
import { ReturnsAnalyticsPage } from './pages/ReturnsAnalyticsPage';
import { AiSettingsModal } from './components/settings/AiSettingsModal';
import './styles/index.css';

export function App() {
  const [currentRoute, setCurrentRoute] = React.useState<NavRoute>('dashboard');
  const [selectedClaimId, setSelectedClaimId] = React.useState<string | null>(null);
  const [searchQuery, setSearchQuery] = React.useState('');
  const [claimsListInitialSearch, setClaimsListInitialSearch] = React.useState('');

  // Reports state
  const [reportType, setReportType] = React.useState<'rma' | 'defect' | 'summary'>('rma');
  const [reportClaimId, setReportClaimId] = React.useState<string | undefined>();
  const [reportId, setReportId] = React.useState<string | undefined>();

  const [isSettingsOpen, setIsSettingsOpen] = React.useState(false);
  const [isSidebarOpen, setIsSidebarOpen] = React.useState(false);

  const navigateTo = (route: NavRoute) => {
    setCurrentRoute(route);
    setSelectedClaimId(null);
    setIsSidebarOpen(false);
  };

  const handleOpenClaim = (claimId: string) => {
    setSelectedClaimId(claimId);
  };

  const handleFilterBatchClaims = (batchNumber: string) => {
    setClaimsListInitialSearch(batchNumber);
    setCurrentRoute('claims');
    setSelectedClaimId(null);
  };

  const handleOpenReport = (type: 'rma' | 'defect' | 'summary', claimId?: string, repId?: string) => {
    setReportType(type);
    setReportClaimId(claimId);
    setReportId(repId);
    setCurrentRoute('reports');
    setSelectedClaimId(null);
  };

  return (
    <div className="app-container">
      {/* Navigation Sidebar */}
      <Sidebar
        currentRoute={selectedClaimId ? 'claims' : currentRoute}
        onNavigate={navigateTo}
        onOpenSettings={() => setIsSettingsOpen(true)}
        isOpen={isSidebarOpen}
        onClose={() => setIsSidebarOpen(false)}
      />

      {/* Main Operations Area */}
      <div className="app-main">
        {/* Operations TopBar */}
        <TopBar
          currentRoute={selectedClaimId ? 'claims' : currentRoute}
          searchQuery={searchQuery}
          onSearch={(q) => {
            setSearchQuery(q);
          }}
          onSelectClaim={(claimId) => {
            handleOpenClaim(claimId);
          }}
          onOpenSettings={() => setIsSettingsOpen(true)}
          onToggleSidebar={() => setIsSidebarOpen((open) => !open)}
        />

        {/* Dynamic Route Content */}
        <main className="app-content">
          {selectedClaimId ? (
            <ClaimDetailPage
              claimId={selectedClaimId}
              onBack={() => setSelectedClaimId(null)}
              onOpenReport={(type, claimId) => handleOpenReport(type === 'rma' ? 'rma' : 'summary', claimId)}
            />
          ) : currentRoute === 'dashboard' ? (
            <DashboardPage
              onOpenClaim={handleOpenClaim}
              onNavigateToIntelligence={() => navigateTo('product-intelligence')}
              onNavigateToNewClaim={() => navigateTo('new-claim')}
            />
          ) : currentRoute === 'claims' ? (
            <ClaimsListPage
              onOpenClaim={handleOpenClaim}
              onNavigateToNewClaim={() => navigateTo('new-claim')}
              initialSearch={claimsListInitialSearch}
            />
          ) : currentRoute === 'new-claim' ? (
            <NewClaimPage
              onClaimCreated={(newClaimId) => {
                handleOpenClaim(newClaimId);
              }}
            />
          ) : currentRoute === 'review-queue' ? (
            <ReviewQueuePage
              onOpenClaim={handleOpenClaim}
            />
          ) : currentRoute === 'product-intelligence' ? (
            <ProductIntelligencePage
              onFilterBatchClaims={handleFilterBatchClaims}
              onOpenReport={(repId) => handleOpenReport('defect', undefined, repId)}
            />
          ) : currentRoute === 'batch-analysis' ? (
            <BatchAnalysisPage
              onOpenAlertReport={(alertId) => handleOpenReport('defect', undefined, alertId)}
            />
          ) : currentRoute === 'reports' ? (
            <ReportsPage
              initialReportType={reportType}
              initialClaimId={reportClaimId}
              initialReportId={reportId}
            />
          ) : currentRoute === 'returns-analytics' ? (
            <ReturnsAnalyticsPage />
          ) : null}
        </main>
      </div>

      {/* AI Settings Modal */}
      <AiSettingsModal
        isOpen={isSettingsOpen}
        onClose={() => setIsSettingsOpen(false)}
      />
    </div>
  );
}

export default App;
