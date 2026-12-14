// =============================================================================
// Nivara Returns & Refunds — "Premium Light Enterprise Analytics"
// Retail & E-Commerce Post-Sale Returns & Refund Intelligence Module
// =============================================================================

import React from 'react';
import {
  Calendar,
  LayoutGrid,
  Package,
  Layers,
  MessageSquareWarning,
  TrendingUp,
  ShieldCheck,
} from 'lucide-react';
import { returnsAnalyticsService } from '../services/returnsAnalyticsService';
import { ReturnsOverviewTab } from '../components/returns/ReturnsOverviewTab';
import { ReturnsProductsTab } from '../components/returns/ReturnsProductsTab';
import { ReturnsCategoriesTab } from '../components/returns/ReturnsCategoriesTab';
import { ReturnsReasonsTab } from '../components/returns/ReturnsReasonsTab';
import { ReturnsMonthlyTrendsTab } from '../components/returns/ReturnsMonthlyTrendsTab';
import { ReturnsDataQualityTab } from '../components/returns/ReturnsDataQualityTab';
import type { ReturnsAnalyticsBundle } from '../types/returns';

export type ReturnsTabId =
  | 'overview'
  | 'products'
  | 'categories'
  | 'return-reasons'
  | 'monthly-trends'
  | 'data-quality';

interface TabDefinition {
  id: ReturnsTabId;
  label: string;
  heading: string;
  subtitle: string;
  icon: React.ReactNode;
}

const RETURNS_TABS: TabDefinition[] = [
  {
    id: 'overview',
    label: 'Overview',
    heading: 'Returns Overview',
    subtitle: 'Monitor return performance, refund exposure and operational trends.',
    icon: <LayoutGrid size={14} strokeWidth={1.75} />,
  },
  {
    id: 'products',
    label: 'Products',
    heading: 'Product Return Analysis',
    subtitle: 'Evaluate SKU-level return rates, refund share, and verified benchmark cohorts across all 20 products.',
    icon: <Package size={14} strokeWidth={1.75} />,
  },
  {
    id: 'categories',
    label: 'Categories',
    heading: 'Category Return Performance',
    subtitle: 'Compare quantity-weighted category return rates, gross sales vs. refund exposure, and product mix.',
    icon: <Layers size={14} strokeWidth={1.75} />,
  },
  {
    id: 'return-reasons',
    label: 'Return Reasons',
    heading: 'Return Reasons Analysis',
    subtitle: 'Inspect ranked return drivers, returned units vs. transaction events, and Top 5 concentration.',
    icon: <MessageSquareWarning size={14} strokeWidth={1.75} />,
  },
  {
    id: 'monthly-trends',
    label: 'Monthly Trends',
    heading: 'Monthly Return & Refund Trends',
    subtitle: 'Track calendar-month order volume, returned units, cumulative refunds, and January 2026 spillover.',
    icon: <TrendingUp size={14} strokeWidth={1.75} />,
  },
  {
    id: 'data-quality',
    label: 'Data Quality',
    heading: 'Data Quality & Governance',
    subtitle: 'Audit raw-to-valid return reconciliation (490 -> 447), ETL field normalizations, and quarantine ledgers.',
    icon: <ShieldCheck size={14} strokeWidth={1.75} />,
  },
];

export const ReturnsAnalyticsPage: React.FC = () => {
  const [activeTab, setActiveTab] = React.useState<ReturnsTabId>('overview');
  const [bundle, setBundle] = React.useState<ReturnsAnalyticsBundle | null>(null);
  const [loading, setLoading] = React.useState<boolean>(true);
  const [error, setError] = React.useState<string | null>(null);

  const providerInfo = React.useMemo(() => returnsAnalyticsService.getProviderInfo(), []);

  React.useEffect(() => {
    let mounted = true;
    setLoading(true);
    setError(null);

    returnsAnalyticsService
      .getFullBundle()
      .then((data) => {
        if (mounted) {
          setBundle(data);
          setLoading(false);
        }
      })
      .catch((err: unknown) => {
        if (mounted) {
          const message = err instanceof Error ? err.message : 'Failed to load retail returns analytics bundle.';
          setError(message);
          setLoading(false);
        }
      });

    return () => {
      mounted = false;
    };
  }, []);

  const currentTabMeta = RETURNS_TABS.find((t) => t.id === activeTab) ?? RETURNS_TABS[0];

  const periodRange =
    bundle && bundle.monthlyTrends.length > 0
      ? `${bundle.monthlyTrends[0].monthYm} – ${bundle.monthlyTrends[bundle.monthlyTrends.length - 1].monthYm}`
      : '2025-01 – 2026-01';

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '22px' }}>
      {/* Page Header */}
      <div
        style={{
          display: 'flex',
          alignItems: 'flex-start',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: '16px',
        }}
      >
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
            <h1 className="page-title">{currentTabMeta.heading}</h1>
            <span className="badge badge-primary" style={{ fontSize: '10.5px', letterSpacing: '0.04em' }}>
              RETAIL ANALYTICS
            </span>
          </div>
          <p className="body-text" style={{ marginTop: '5px' }}>
            {currentTabMeta.subtitle}
          </p>
        </div>

        {/* Context Window + Live Data Source Telemetry Pills */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
          <div className="ai-status-pill" title="Verified dataset observation window">
            <Calendar size={12} color="var(--text-muted)" />
            <span className="num" style={{ color: 'var(--text-secondary)', fontWeight: 500 }}>
              {periodRange}
            </span>
          </div>

          <div className="ai-status-pill">
            <span className="small-label" style={{ fontSize: '10px', color: 'var(--text-muted)' }}>
              DATA SOURCE
            </span>
            <span
              className={`ai-status-indicator ${error ? 'warning' : bundle ? 'connected' : 'offline'}`}
            />
            <span style={{ fontWeight: 500, color: 'var(--text-primary)' }}>
              {loading ? 'Loading bundle...' : error ? 'Load error' : providerInfo.providerLabel}
            </span>
          </div>
        </div>
      </div>

      {/* Segmented Pill Navigation */}
      <div
        role="tablist"
        aria-label="Returns and Refunds Analytics Sections"
        className="returns-tablist"
      >
        {RETURNS_TABS.map((tab) => {
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={isActive}
              onClick={() => setActiveTab(tab.id)}
              className={`returns-tab-btn ${isActive ? 'active' : ''}`}
            >
              {tab.icon}
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* Error State (if provider failed) */}
      {error && (
        <div className="critical-alert-strip">
          <div>
            <span className="critical-alert-indicator">DATA PROVIDER ERROR</span>
            <div className="critical-alert-desc" style={{ marginTop: '4px' }}>
              {error}
            </div>
          </div>
        </div>
      )}

      {/* Active Tab View */}
      <div key={activeTab} className="tab-panel-animate">
        {activeTab === 'overview' ? (
          <ReturnsOverviewTab />
        ) : activeTab === 'products' ? (
          <ReturnsProductsTab />
        ) : activeTab === 'categories' ? (
          <ReturnsCategoriesTab />
        ) : activeTab === 'return-reasons' ? (
          <ReturnsReasonsTab />
        ) : activeTab === 'monthly-trends' ? (
          <ReturnsMonthlyTrendsTab />
        ) : (
          <ReturnsDataQualityTab />
        )}
      </div>
    </div>
  );
};

export default ReturnsAnalyticsPage;
