// =============================================================================
// Nivara Operations TopBar — "Premium Light Enterprise Analytics"
// Clean breadcrumb header, domain context pill, search & telemetry controls
// =============================================================================

import React from 'react';
import { Menu, Search, Settings, RotateCcw } from 'lucide-react';
import { claimStore } from '../../services/claimStore';
import {
  getRocketRideProviderType,
  subscribeProviderChange,
  ProviderType,
} from '../../services/rocketride';
import { NavRoute } from './Sidebar';

interface TopBarProps {
  currentRoute: NavRoute;
  onSearch: (query: string) => void;
  searchQuery: string;
  onSelectClaim?: (claimId: string) => void;
  onOpenSettings?: () => void;
  onToggleSidebar?: () => void;
}

export const TopBar: React.FC<TopBarProps> = ({
  currentRoute,
  onSearch,
  searchQuery,
  onSelectClaim,
  onOpenSettings,
  onToggleSidebar,
}) => {
  const [claims, setClaims] = React.useState(claimStore.getClaims());
  const [providerType, setProviderType] = React.useState<ProviderType>(getRocketRideProviderType());
  const [aiConfigured, setAiConfigured] = React.useState(false);

  React.useEffect(() => {
    const update = () => {
      setClaims(claimStore.getClaims());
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

  const getRouteDetails = () => {
    switch (currentRoute) {
      case 'dashboard':
        return {
          title: 'Warranty Operations',
          subtitle: 'AI-assisted warranty triage and product reliability monitoring.',
        };
      case 'claims':
        return {
          title: 'Warranty Claims',
          subtitle: `${claims.length} active records in operations ledger.`,
        };
      case 'new-claim':
        return {
          title: 'New Claim Intake',
          subtitle: 'Multi-modal document extraction and automated policy evaluation.',
        };
      case 'review-queue':
        return {
          title: 'Review Queue',
          subtitle: 'Warranty claims requiring human review and discretionary judgment.',
        };
      case 'product-intelligence':
        return {
          title: 'Product Intelligence',
          subtitle: 'Detect abnormal component failure patterns before they become recalls.',
        };
      case 'batch-analysis':
        return {
          title: 'Batch Analysis',
          subtitle: 'Analyze historical warranty claims to identify product and production anomalies.',
        };
      case 'reports':
        return {
          title: 'Reports & Advisories',
          subtitle: 'Official return authorizations and manufacturing technical bulletins.',
        };
      case 'returns-analytics':
        return {
          title: 'Returns & Refunds',
          subtitle: 'Monitor return performance, refund exposure and operational trends.',
        };
    }
  };

  const matchingClaims = searchQuery.trim()
    ? claims.filter(
        (c) =>
          c.claimNumber.toLowerCase().includes(searchQuery.toLowerCase()) ||
          c.customer.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
          c.serialNumber.toLowerCase().includes(searchQuery.toLowerCase()) ||
          c.productionBatch.toLowerCase().includes(searchQuery.toLowerCase())
      )
    : [];

  const { title } = getRouteDetails();

  return (
    <header className="app-topbar no-print">
      {/* Left: Drawer Trigger + Quiet Breadcrumb */}
      <div className="topbar-left">
        {onToggleSidebar && (
          <button
            type="button"
            className="topbar-menu-btn"
            onClick={onToggleSidebar}
            aria-label="Toggle navigation menu"
          >
            <Menu size={16} />
          </button>
        )}
        <span className="small-label" style={{ color: 'var(--text-muted)', fontSize: '11px', letterSpacing: '0.06em' }}>
          NIVARA
        </span>
        <span style={{ color: 'var(--border-strong)', fontSize: '13px' }}>/</span>
        <span style={{ fontSize: '13.5px', fontWeight: 600, color: 'var(--text-primary)' }}>
          {title}
        </span>
        {currentRoute === 'returns-analytics' && (
          <span className="badge badge-primary" style={{ fontSize: '10px', letterSpacing: '0.04em' }}>
            RETAIL ANALYTICS
          </span>
        )}
      </div>

      {/* Right: Search, AI Telemetry, Settings, Reset */}
      <div className="topbar-right">
        <div className="topbar-search-wrap">
          <Search
            size={13}
            style={{
              position: 'absolute',
              left: 10,
              top: '50%',
              transform: 'translateY(-50%)',
              color: 'var(--text-muted)',
              pointerEvents: 'none',
            }}
          />
          <input
            type="text"
            className="form-input"
            style={{
              paddingLeft: '30px',
              height: '32px',
              fontSize: '12.5px',
              backgroundColor: 'var(--surface-hover)',
            }}
            placeholder="Search claims, serials..."
            value={searchQuery}
            onChange={(e) => onSearch(e.target.value)}
          />

          {searchQuery.trim().length > 1 && matchingClaims.length > 0 && (
            <div
              style={{
                position: 'absolute',
                top: '100%',
                left: 0,
                right: 0,
                backgroundColor: 'var(--surface)',
                border: '1px solid var(--border)',
                borderRadius: '8px',
                boxShadow: 'var(--shadow-md)',
                marginTop: '6px',
                zIndex: 40,
                maxHeight: '220px',
                overflowY: 'auto',
              }}
            >
              {matchingClaims.map((c) => (
                <div
                  key={c.id}
                  onClick={() => {
                    if (onSelectClaim) onSelectClaim(c.id);
                    onSearch('');
                  }}
                  style={{
                    padding: '9px 12px',
                    borderBottom: '1px solid var(--border)',
                    cursor: 'pointer',
                    fontSize: '12px',
                  }}
                  onMouseEnter={(e) => (e.currentTarget.style.backgroundColor = 'var(--surface-hover)')}
                  onMouseLeave={(e) => (e.currentTarget.style.backgroundColor = 'transparent')}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontWeight: 600 }}>
                    <span className="mono">{c.claimNumber}</span>
                    <span style={{ fontSize: '11px', color: 'var(--text-secondary)' }}>{c.aiDecision.recommendation}</span>
                  </div>
                  <div style={{ color: 'var(--text-muted)', fontSize: '11px' }}>
                    {c.customer.name} · {c.product.model}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* AI Engine Pill */}
        <button
          type="button"
          onClick={onOpenSettings}
          className="ai-status-pill"
          style={{ cursor: onOpenSettings ? 'pointer' : 'default' }}
          title="Configure AI Engine settings"
        >
          <span
            className={`ai-status-indicator ${
              providerType === 'real' ? (aiConfigured ? 'connected' : 'offline') : ''
            }`}
            style={providerType !== 'real' ? { backgroundColor: 'var(--primary)' } : undefined}
          />
          <span className="topbar-ai-label" style={{ fontSize: '11px', fontWeight: 600, color: 'var(--text-muted)' }}>
            AI ENGINE
          </span>
          <span style={{ color: 'var(--text-primary)', fontWeight: 500 }}>
            {providerType === 'real'
              ? aiConfigured
                ? 'Connected'
                : 'Not configured'
              : 'Development mode'}
          </span>
        </button>

        {onOpenSettings && (
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            style={{ padding: '6px 8px', height: '32px' }}
            onClick={onOpenSettings}
            title="Configure AI Engine"
            aria-label="Configure AI Engine"
          >
            <Settings size={13} />
          </button>
        )}

        <button
          type="button"
          className="btn btn-secondary btn-sm"
          style={{ padding: '6px 10px', height: '32px', fontSize: '12px', color: 'var(--text-secondary)' }}
          onClick={() => claimStore.resetToDefaults()}
          title="Reset claims dataset to baseline seed"
        >
          <RotateCcw size={12} />
          <span>Reset</span>
        </button>
      </div>
    </header>
  );
};
