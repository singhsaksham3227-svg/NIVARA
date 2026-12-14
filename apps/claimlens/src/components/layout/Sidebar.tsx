// =============================================================================
// Nivara Enterprise Sidebar — "Premium Light Enterprise Analytics"
// White 245px navigation console with subtle borders, domain groups & drawer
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
  Settings,
  RotateCcw,
  X,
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
  | 'reports'
  | 'returns-analytics';

interface SidebarProps {
  currentRoute: NavRoute;
  onNavigate: (route: NavRoute) => void;
  onOpenSettings?: () => void;
  isOpen?: boolean;
  onClose?: () => void;
}

export const Sidebar: React.FC<SidebarProps> = ({
  currentRoute,
  onNavigate,
  onOpenSettings,
  isOpen = false,
  onClose,
}) => {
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
    <>
      <div
        className={`sidebar-backdrop ${isOpen ? 'open' : ''}`}
        onClick={onClose}
        aria-hidden="true"
      />

      <aside className={`app-sidebar no-print ${isOpen ? 'open' : ''}`} aria-label="Main navigation">
        {/* Brand Header */}
        <div className="sidebar-brand-container">
          <div className="sidebar-brand-left">
            <div className="sidebar-logo-icon" aria-hidden="true">
              <svg width="17" height="17" viewBox="0 0 24 24" fill="none">
                <path
                  d="M5.5 17.5V6.5L13 15.5V6.5M18.5 6.5V17.5"
                  stroke="#FFFFFF"
                  strokeWidth="2.2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            </div>
            <div>
              <div className="sidebar-brand-name">Nivara</div>
              <div className="sidebar-brand-subtitle">Analytics Suite</div>
            </div>
          </div>

          {onClose && (
            <button
              type="button"
              className="sidebar-mobile-close"
              onClick={onClose}
              aria-label="Close navigation menu"
            >
              <X size={15} />
            </button>
          )}
        </div>

        {/* Main Navigation */}
        <nav style={{ display: 'flex', flexDirection: 'column', flex: 1 }}>
          {/* GROUP 1: OPERATIONS */}
          <div className="sidebar-nav-group">
            <div className="sidebar-section-label">OPERATIONS</div>
            <ul className="sidebar-nav-list">
              <li>
                <button
                  type="button"
                  className={`sidebar-nav-row ${currentRoute === 'dashboard' ? 'active' : ''}`}
                  onClick={() => onNavigate('dashboard')}
                >
                  <div className="sidebar-nav-left">
                    <LayoutDashboard size={15} strokeWidth={1.75} />
                    <span>Dashboard</span>
                  </div>
                </button>
              </li>

              <li>
                <button
                  type="button"
                  className={`sidebar-nav-row ${currentRoute === 'claims' ? 'active' : ''}`}
                  onClick={() => onNavigate('claims')}
                >
                  <div className="sidebar-nav-left">
                    <FileCheck2 size={15} strokeWidth={1.75} />
                    <span>Claims</span>
                  </div>
                  <span className="sidebar-badge">{claimsCount}</span>
                </button>
              </li>

              <li>
                <button
                  type="button"
                  className={`sidebar-nav-row ${currentRoute === 'new-claim' ? 'active' : ''}`}
                  onClick={() => onNavigate('new-claim')}
                >
                  <div className="sidebar-nav-left">
                    <PlusCircle size={15} strokeWidth={1.75} />
                    <span>New Claim</span>
                  </div>
                </button>
              </li>

              <li>
                <button
                  type="button"
                  className={`sidebar-nav-row ${currentRoute === 'review-queue' ? 'active' : ''}`}
                  onClick={() => onNavigate('review-queue')}
                >
                  <div className="sidebar-nav-left">
                    <Clock3 size={15} strokeWidth={1.75} />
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
                  type="button"
                  className={`sidebar-nav-row ${currentRoute === 'product-intelligence' ? 'active' : ''}`}
                  onClick={() => onNavigate('product-intelligence')}
                >
                  <div className="sidebar-nav-left">
                    <Flame size={15} strokeWidth={1.75} />
                    <span>Product Intelligence</span>
                  </div>
                </button>
              </li>

              <li>
                <button
                  type="button"
                  className={`sidebar-nav-row ${currentRoute === 'batch-analysis' ? 'active' : ''}`}
                  onClick={() => onNavigate('batch-analysis')}
                >
                  <div className="sidebar-nav-left">
                    <FileSpreadsheet size={15} strokeWidth={1.75} />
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
                  type="button"
                  className={`sidebar-nav-row ${currentRoute === 'reports' ? 'active' : ''}`}
                  onClick={() => onNavigate('reports')}
                >
                  <div className="sidebar-nav-left">
                    <FileText size={15} strokeWidth={1.75} />
                    <span>Reports</span>
                  </div>
                </button>
              </li>
            </ul>
          </div>

          {/* GROUP 4: RETAIL ANALYTICS */}
          <div className="sidebar-nav-group">
            <div className="sidebar-section-label">RETAIL ANALYTICS</div>
            <ul className="sidebar-nav-list">
              <li>
                <button
                  type="button"
                  className={`sidebar-nav-row ${currentRoute === 'returns-analytics' ? 'active' : ''}`}
                  onClick={() => onNavigate('returns-analytics')}
                >
                  <div className="sidebar-nav-left">
                    <RotateCcw size={15} strokeWidth={1.75} />
                    <span>Returns &amp; Refunds</span>
                  </div>
                </button>
              </li>
            </ul>
          </div>
        </nav>

        {/* Footer: Compact AI Engine Status */}
        <div className="sidebar-footer">
          <div style={{ display: 'flex', flexDirection: 'column', gap: '2px' }}>
            <span style={{ fontSize: '10px', fontWeight: 600, letterSpacing: '0.05em', color: 'var(--text-muted)' }}>
              AI ENGINE
            </span>
            <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '12px', color: 'var(--text-primary)', fontWeight: 500 }}>
              {providerType === 'real' ? (
                aiConfigured ? (
                  <>
                    <span className="ai-status-indicator connected" />
                    <span>Connected</span>
                  </>
                ) : (
                  <>
                    <span className="ai-status-indicator offline" />
                    <span>Not configured</span>
                  </>
                )
              ) : (
                <>
                  <span style={{ width: '7px', height: '7px', borderRadius: '50%', backgroundColor: 'var(--primary)' }} />
                  <span>Development mode</span>
                </>
              )}
            </div>
          </div>

          {onOpenSettings && (
            <button
              type="button"
              onClick={onOpenSettings}
              style={{
                background: 'var(--surface-subtle)',
                border: '1px solid var(--border)',
                color: 'var(--text-secondary)',
                cursor: 'pointer',
                padding: '6px',
                borderRadius: '6px',
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
              title="Configure AI Engine"
              aria-label="Configure AI Engine"
            >
              <Settings size={14} strokeWidth={1.75} />
            </button>
          )}
        </div>
      </aside>
    </>
  );
};
