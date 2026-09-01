// =============================================================================
// Nivara Enterprise Sidebar — "Precision Operations"
// Restrained, High-Density 240px Industrial Navigation Console
// =============================================================================

import React from 'react';
import {
  LayoutDashboard,
  FileCheck2,
  PlusCircle,
  Clock3,
  Flame,
  FileSpreadsheet,
  FileText,
  Shield,
  Settings,
} from 'lucide-react';
import { claimStore } from '../../services/claimStore';
import {
  getRocketRideProviderType,
  subscribeProviderChange,
  ProviderType,
} from '../../services/rocketride';

export type NavRoute =
  | 'dashboard'
  | 'claims'
  | 'new-claim'
  | 'review-queue'
  | 'product-intelligence'
  | 'batch-analysis'
  | 'reports';

interface SidebarProps {
  currentRoute: NavRoute;
  onNavigate: (route: NavRoute) => void;
  onOpenSettings?: () => void;
}

export const Sidebar: React.FC<SidebarProps> = ({ currentRoute, onNavigate, onOpenSettings }) => {
  const [reviewCount, setReviewCount] = React.useState(0);
  const [claimsCount, setClaimsCount] = React.useState(0);
  const [providerType, setProviderType] = React.useState<ProviderType>(getRocketRideProviderType());
  const [aiConfigured, setAiConfigured] = React.useState(false);

  React.useEffect(() => {
    const update = () => {
      const kpis = claimStore.getKPIs();
      setReviewCount(kpis.humanReviewCount);
      setClaimsCount(kpis.totalClaims);
      setProviderType(getRocketRideProviderType());
    };

    update();
    const unsubStore = claimStore.subscribe(update);
    const unsubProvider = subscribeProviderChange(update);

    fetch('/api/ai/status')
      .then((r) => r.json())
      .then((d) => setAiConfigured(Boolean(d.configured)))
      .catch(() => {});

    return () => {
      unsubStore();
      unsubProvider();
    };
  }, []);

  return (
    <aside className="app-sidebar no-print">
      {/* Brand Header */}
      <div className="sidebar-brand-container">
        <div className="sidebar-logo-icon">
          <Shield size={16} />
        </div>
        <div>
          <div className="sidebar-brand-name">Nivara</div>
          <div className="sidebar-brand-subtitle">WARRANTY OPERATIONS</div>
        </div>
      </div>

      {/* Main Navigation */}
      <nav style={{ display: 'flex', flexDirection: 'column', flex: 1 }}>
        {/* GROUP 1: OPERATIONS */}
        <div className="sidebar-nav-group">
          <div className="sidebar-section-label">OPERATIONS</div>
          <ul className="sidebar-nav-list">
            <li>
              <button
                className={`sidebar-nav-row ${currentRoute === 'dashboard' ? 'active' : ''}`}
                onClick={() => onNavigate('dashboard')}
              >
                <div className="sidebar-nav-left">
                  <LayoutDashboard size={15} />
                  <span>Dashboard</span>
                </div>
              </button>
            </li>

            <li>
              <button
                className={`sidebar-nav-row ${currentRoute === 'claims' ? 'active' : ''}`}
                onClick={() => onNavigate('claims')}
              >
                <div className="sidebar-nav-left">
                  <FileCheck2 size={15} />
                  <span>Claims</span>
                </div>
                <span className="sidebar-badge">{claimsCount}</span>
              </button>
            </li>

            <li>
              <button
                className={`sidebar-nav-row ${currentRoute === 'new-claim' ? 'active' : ''}`}
                onClick={() => onNavigate('new-claim')}
              >
                <div className="sidebar-nav-left">
                  <PlusCircle size={15} />
                  <span>New Claim</span>
                </div>
              </button>
            </li>

            <li>
              <button
                className={`sidebar-nav-row ${currentRoute === 'review-queue' ? 'active' : ''}`}
                onClick={() => onNavigate('review-queue')}
              >
                <div className="sidebar-nav-left">
                  <Clock3 size={15} />
                  <span>Review Queue</span>
                </div>
                {reviewCount > 0 && <span className="sidebar-badge danger">{reviewCount}</span>}
              </button>
            </li>
          </ul>
        </div>

        {/* GROUP 2: INTELLIGENCE */}
        <div className="sidebar-nav-group">
          <div className="sidebar-section-label">INTELLIGENCE</div>
          <ul className="sidebar-nav-list">
            <li>
              <button
                className={`sidebar-nav-row ${currentRoute === 'product-intelligence' ? 'active' : ''}`}
                onClick={() => onNavigate('product-intelligence')}
              >
                <div className="sidebar-nav-left">
                  <Flame size={15} />
                  <span>Product Intelligence</span>
                </div>
              </button>
            </li>

            <li>
              <button
                className={`sidebar-nav-row ${currentRoute === 'batch-analysis' ? 'active' : ''}`}
                onClick={() => onNavigate('batch-analysis')}
              >
                <div className="sidebar-nav-left">
                  <FileSpreadsheet size={15} />
                  <span>Batch Analysis</span>
                </div>
              </button>
            </li>
          </ul>
        </div>

        {/* GROUP 3: OUTPUT */}
        <div className="sidebar-nav-group">
          <div className="sidebar-section-label">OUTPUT</div>
          <ul className="sidebar-nav-list">
            <li>
              <button
                className={`sidebar-nav-row ${currentRoute === 'reports' ? 'active' : ''}`}
                onClick={() => onNavigate('reports')}
              >
                <div className="sidebar-nav-left">
                  <FileText size={15} />
                  <span>Reports</span>
                </div>
              </button>
            </li>
          </ul>
        </div>
      </nav>

      {/* Footer: Compact AI Status */}
      <div
        style={{
          borderTop: '1px solid #1E293B',
          paddingTop: '14px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
        }}
      >
        <div style={{ display: 'flex', flexDirection: 'column', gap: '2px' }}>
          <span style={{ fontSize: '10px', fontWeight: 600, letterSpacing: '0.05em', color: '#64748B' }}>
            AI ENGINE
          </span>
          <div style={{ display: 'flex', alignItems: 'center', gap: '5px', fontSize: '12px', color: '#CBD5E1' }}>
            {providerType === 'real' ? (
              aiConfigured ? (
                <>
                  <span style={{ color: '#10B981', fontSize: '10px' }}>●</span>
                  <span>Connected</span>
                </>
              ) : (
                <>
                  <span style={{ color: '#94A3B8', fontSize: '10px' }}>○</span>
                  <span>Not configured</span>
                </>
              )
            ) : (
              <>
                <span style={{ color: '#60A5FA', fontSize: '10px' }}>○</span>
                <span>Development mode</span>
              </>
            )}
          </div>
        </div>

        {onOpenSettings && (
          <button
            onClick={onOpenSettings}
            style={{
              background: 'transparent',
              border: 'none',
              color: '#64748B',
              cursor: 'pointer',
              padding: '4px',
              borderRadius: '4px',
            }}
            title="Configure AI Engine"
          >
            <Settings size={14} />
          </button>
        )}
      </div>
    </aside>
  );
};
