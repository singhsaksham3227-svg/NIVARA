// =============================================================================
// Nivara Operations TopBar — "Precision Operations"
// Clean, Restrained Operational Header with Compact AI Engine Telemetry
// =============================================================================

import React from 'react';
import { Search, Settings, RotateCcw } from 'lucide-react';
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
}

export const TopBar: React.FC<TopBarProps> = ({
  currentRoute,
  onSearch,
  searchQuery,
  onSelectClaim,
  onOpenSettings,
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
      {/* Left: Quiet Breadcrumb & Operations Context */}
      <div className="topbar-left" style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
        <span className="small-label" style={{ color: 'var(--text-muted)', fontSize: '11px', letterSpacing: '0.06em' }}>
          NIVARA
        </span>
        <span style={{ color: 'var(--border-strong)', fontSize: '12px' }}>/</span>
        <span style={{ fontSize: '13px', fontWeight: 650, color: 'var(--text-primary)' }}>
          {title}
        </span>
      </div>

      {/* Right: Search, AI Status, Settings */}
      <div className="topbar-right">
        {/* Search */}
        <div style={{ position: 'relative', width: 220 }}>
          <Search
            size={13}
            style={{
              position: 'absolute',
              left: 9,
              top: '50%',
              transform: 'translateY(-50%)',
              color: 'var(--text-muted)',
            }}
          />
          <input
            type="text"
            className="form-input"
            style={{
              paddingLeft: '28px',
              height: '32px',
              fontSize: '12px',
              backgroundColor: 'var(--surface-subtle)',
            }}
            placeholder="Search claims, serials..."
            value={searchQuery}
            onChange={(e) => onSearch(e.target.value)}
          />

          {/* Quick Search Results Dropdown */}
          {searchQuery.trim().length > 1 && matchingClaims.length > 0 && (
            <div
              style={{
                position: 'absolute',
                top: '100%',
                left: 0,
                right: 0,
                backgroundColor: '#FFFFFF',
                border: '1px solid var(--border)',
                borderRadius: '6px',
                boxShadow: 'var(--shadow-md)',
                marginTop: '4px',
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
                    padding: '8px 12px',
                    borderBottom: '1px solid var(--border)',
                    cursor: 'pointer',
                    fontSize: '12px',
                  }}
                  onMouseEnter={(e) => (e.currentTarget.style.backgroundColor = 'var(--surface-subtle)')}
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

        {/* Compact AI Status Item */}
        <div
          onClick={onOpenSettings}
          className="ai-status-pill"
          style={{ cursor: onOpenSettings ? 'pointer' : 'default' }}
          title="Click to configure AI Engine settings"
        >
          <span style={{ fontSize: '11px', fontWeight: 600, color: 'var(--text-muted)', letterSpacing: '0.03em' }}>
            AI ENGINE
          </span>
          {providerType === 'real' ? (
            aiConfigured ? (
              <div style={{ display: 'flex', alignItems: 'center', gap: '4px', color: 'var(--text-primary)', fontWeight: 500 }}>
                <span style={{ width: '6px', height: '6px', borderRadius: '50%', background: 'var(--success)' }} />
                <span>Connected</span>
              </div>
            ) : (
              <div style={{ display: 'flex', alignItems: 'center', gap: '4px', color: 'var(--text-muted)' }}>
                <span style={{ width: '6px', height: '6px', borderRadius: '50%', background: 'var(--text-disabled)' }} />
                <span>Not configured</span>
              </div>
            )
          ) : (
            <div style={{ display: 'flex', alignItems: 'center', gap: '4px', color: 'var(--text-secondary)' }}>
              <span style={{ width: '6px', height: '6px', borderRadius: '50%', background: 'var(--primary)' }} />
              <span>Development mode</span>
            </div>
          )}
        </div>

        {/* Settings Action */}
        {onOpenSettings && (
          <button
            className="btn btn-secondary btn-sm"
            style={{ padding: '6px 8px', height: '32px' }}
            onClick={onOpenSettings}
            title="Configure AI Engine"
          >
            <Settings size={13} />
          </button>
        )}

        {/* Subtle Reset Action */}
        <button
          className="btn btn-secondary btn-sm"
          style={{ padding: '6px 10px', height: '32px', fontSize: '11px', color: 'var(--text-muted)' }}
          onClick={() => claimStore.resetToDefaults()}
          title="Reset database to baseline realistic seed dataset"
        >
          <RotateCcw size={11} />
          <span>Reset</span>
        </button>
      </div>
    </header>
  );
};
