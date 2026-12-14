// =============================================================================
// Nivara Returns & Refunds — Stage 5 Redesign: Category Analysis Tab
// Clean horizontal bar comparison on unified scale, sortable category ledger,
// restrained palette returned-unit shares, revenue/refund exposure & product mix.
// =============================================================================

import React from 'react';
import { ChevronDown, ChevronRight, DollarSign, Layers, PieChart } from 'lucide-react';
import { returnsAnalyticsService } from '../../services/returnsAnalyticsService';
import type {
  CategoryReturnMetric,
  ProductReturnMetric,
  RetailGlobalKPIs,
} from '../../types/returns';
import {
  CHART_PALETTE,
  ReturnsEmptyCard,
  ReturnsErrorBanner,
  ReturnsLoadingCard,
  SortableThButton,
  formatInt,
  formatPct,
  formatUsd,
} from './returnsShared';

interface CategoriesTabState {
  kpis: RetailGlobalKPIs;
  categories: CategoryReturnMetric[];
  products: ProductReturnMetric[];
}

type CategorySortField =
  | 'category'
  | 'totalProducts'
  | 'totalQuantityOrdered'
  | 'totalQuantityReturned'
  | 'quantityReturnRatePct'
  | 'totalGrossSalesUsd'
  | 'totalRefundAmountUsd'
  | 'refundRatePct';

export const ReturnsCategoriesTab: React.FC = () => {
  const [data, setData] = React.useState<CategoriesTabState | null>(null);
  const [loading, setLoading] = React.useState<boolean>(true);
  const [error, setError] = React.useState<string | null>(null);

  const [sortField, setSortField] = React.useState<CategorySortField>('quantityReturnRatePct');
  const [sortAsc, setSortAsc] = React.useState<boolean>(false);
  const [expandedCategories, setExpandedCategories] = React.useState<Record<string, boolean>>({});

  React.useEffect(() => {
    let mounted = true;
    setLoading(true);
    setError(null);

    Promise.all([
      returnsAnalyticsService.getGlobalKPIs(),
      returnsAnalyticsService.getCategoryAnalysis(),
      returnsAnalyticsService.getProductAnalysis(),
    ])
      .then(([kpis, categories, products]) => {
        if (!mounted) return;
        const sortedCats = [...categories].sort(
          (a, b) => b.quantityReturnRatePct - a.quantityReturnRatePct || a.category.localeCompare(b.category)
        );
        const initialExpanded: Record<string, boolean> = {};
        if (sortedCats.length > 0) {
          initialExpanded[sortedCats[0].category] = true;
        }
        setExpandedCategories(initialExpanded);
        setData({ kpis, categories: sortedCats, products });
        setLoading(false);
      })
      .catch((err: unknown) => {
        if (!mounted) return;
        setError(err instanceof Error ? err.message : 'Unable to load Category Analysis data.');
        setLoading(false);
      });

    return () => {
      mounted = false;
    };
  }, []);

  if (loading) {
    return (
      <ReturnsLoadingCard
        title="Loading Category Analysis"
        subtitle="Retrieving quantity-weighted merchandise category metrics..."
      />
    );
  }

  if (error) {
    return <ReturnsErrorBanner message={error} />;
  }

  if (!data || data.categories.length === 0) {
    return (
      <ReturnsEmptyCard
        title="No Category Metrics Available"
        subtitle="The verified returns data provider returned zero category records."
      />
    );
  }

  const { kpis, categories, products } = data;

  const highestReturnRate = categories.reduce(
    (max, c) => (c.quantityReturnRatePct > max ? c.quantityReturnRatePct : max),
    0
  );
  const highestRefundSalesPct = categories.reduce(
    (max, c) => (c.refundRatePct > max ? c.refundRatePct : max),
    0
  );
  const highestRefundCategory = categories.find((c) => c.refundRatePct === highestRefundSalesPct);
  const highestRateCategory = categories.find((c) => c.quantityReturnRatePct === highestReturnRate);

  const totalReturnedUnitsAcrossCats = categories.reduce(
    (sum, c) => sum + c.totalQuantityReturned,
    0
  );
  const maxGrossSales = Math.max(...categories.map((c) => c.totalGrossSalesUsd), 1);

  const handleSort = (field: CategorySortField) => {
    if (sortField === field) {
      setSortAsc(!sortAsc);
    } else {
      setSortField(field);
      setSortAsc(field === 'category');
    }
  };

  const sortedTableCategories = [...categories].sort((a, b) => {
    const cmp =
      sortField === 'category'
        ? a.category.localeCompare(b.category)
        : a[sortField] - b[sortField];
    if (cmp !== 0) return sortAsc ? cmp : -cmp;
    return a.category.localeCompare(b.category);
  });

  const categoriesByContribution = [...categories]
    .map((cat, idx) => ({
      ...cat,
      unitSharePct:
        totalReturnedUnitsAcrossCats > 0
          ? Number(((cat.totalQuantityReturned / totalReturnedUnitsAcrossCats) * 100).toFixed(2))
          : null,
      color: CHART_PALETTE[idx % CHART_PALETTE.length],
    }))
    .sort((a, b) => b.totalQuantityReturned - a.totalQuantityReturned || a.category.localeCompare(b.category));

  const categoriesByRefundExposure = [...categories].sort(
    (a, b) => b.refundRatePct - a.refundRatePct || a.category.localeCompare(b.category)
  );

  const productsByCategory = new Map<string, ProductReturnMetric[]>();
  for (const prod of products) {
    const list = productsByCategory.get(prod.category) ?? [];
    list.push(prod);
    productsByCategory.set(prod.category, list);
  }
  for (const [catName, list] of productsByCategory.entries()) {
    list.sort(
      (a, b) => b.quantityReturnRatePct - a.quantityReturnRatePct || a.productId.localeCompare(b.productId)
    );
    productsByCategory.set(catName, list);
  }

  const toggleCategoryExpand = (catName: string) => {
    setExpandedCategories((prev) => ({
      ...prev,
      [catName]: !prev[catName],
    }));
  };

  const setAllExpanded = (expanded: boolean) => {
    const next: Record<string, boolean> = {};
    for (const c of categories) {
      next[c.category] = expanded;
    }
    setExpandedCategories(next);
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '22px' }}>
      {/* CATEGORY KPI SUMMARY */}
      <div className="kpi-grid kpi-grid-3">
        <div className="kpi-card">
          <div className="kpi-title">Total Categories</div>
          <div className="kpi-value num">{formatInt(categories.length)}</div>
          <div className="kpi-subtitle">Active merchandise categories ({formatInt(kpis.totalProducts)} SKUs)</div>
        </div>

        <div className="kpi-card">
          <div className="kpi-title">Total Units Ordered</div>
          <div className="kpi-value num">{formatInt(kpis.totalUnitsOrdered)}</div>
          <div className="kpi-subtitle">Reconciled across all {categories.length} categories</div>
        </div>

        <div className="kpi-card">
          <div className="kpi-title">Total Units Returned</div>
          <div className="kpi-value num">{formatInt(kpis.totalValidUnitsReturned)}</div>
          <div className="kpi-subtitle">Validated non-orphan returned units</div>
        </div>

        <div className="kpi-card">
          <div className="kpi-title">Overall Quantity Return Rate</div>
          <div className="kpi-value num" style={{ color: 'var(--primary)' }}>
            {formatPct(kpis.overallQuantityReturnRatePct)}
          </div>
          <div className="kpi-subtitle">
            Quantity-weighted ({formatInt(kpis.totalValidUnitsReturned)} / {formatInt(kpis.totalUnitsOrdered)})
          </div>
        </div>

        <div className="kpi-card">
          <div className="kpi-title">Total Gross Sales</div>
          <div className="kpi-value num">{formatUsd(kpis.totalGrossSalesUsd)}</div>
          <div className="kpi-subtitle">Across {formatInt(kpis.totalOrders)} unique orders</div>
        </div>

        <div className="kpi-card">
          <div className="kpi-title">Total Refund Amount</div>
          <div className="kpi-value num" style={{ color: 'var(--navy)' }}>
            {formatUsd(kpis.totalValidRefundAmountUsd)}
          </div>
          <div className="kpi-subtitle">{formatPct(kpis.overallRefundRatePct)} of gross sales</div>
        </div>
      </div>

      {/* CATEGORY PERFORMANCE HORIZONTAL BARS */}
      <div className="card">
        <div className="card-header" style={{ flexWrap: 'wrap', gap: '10px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <Layers size={16} color="var(--primary)" />
            <span className="card-title">Category Return Rate Comparison (Quantity-Weighted)</span>
          </div>
          {highestRateCategory && (
            <span className="badge badge-danger">
              Highest Rate: {highestRateCategory.category} ({formatPct(highestRateCategory.quantityReturnRatePct)})
            </span>
          )}
        </div>

        <div className="card-body" style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
          {categories.map((cat) => {
            const isHighest = cat.quantityReturnRatePct === highestReturnRate && highestReturnRate > 0;
            const barWidthPct = highestReturnRate > 0 ? Math.max(4, (cat.quantityReturnRatePct / highestReturnRate) * 100) : 0;

            return (
              <div
                key={cat.category}
                style={{
                  padding: '13px 16px',
                  borderRadius: '8px',
                  border: '1px solid var(--border)',
                  borderLeft: isHighest ? '3px solid var(--danger)' : '1px solid var(--border)',
                  backgroundColor: 'var(--surface-hover)',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '9px',
                }}
              >
                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    flexWrap: 'wrap',
                    gap: '8px',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                    <span style={{ fontSize: '13.5px', fontWeight: 600, color: 'var(--text-primary)' }}>
                      {cat.category}
                    </span>
                    {isHighest && <span className="badge badge-danger">HIGHEST RETURN RATE</span>}
                  </div>

                  <div style={{ display: 'flex', alignItems: 'center', gap: '16px', flexWrap: 'wrap', fontSize: '12px' }}>
                    <span className="secondary-text">
                      Units: <strong className="num">{formatInt(cat.totalQuantityReturned)}</strong> /{' '}
                      <span className="num">{formatInt(cat.totalQuantityOrdered)}</span>
                    </span>
                    <span className="secondary-text">
                      Sales: <strong className="num">{formatUsd(cat.totalGrossSalesUsd)}</strong>
                    </span>
                    <span className="secondary-text">
                      Refunds: <strong className="num">{formatUsd(cat.totalRefundAmountUsd)}</strong>
                    </span>
                    <span
                      className="num"
                      style={{
                        fontSize: '14px',
                        fontWeight: 600,
                        color: isHighest ? 'var(--danger)' : 'var(--primary)',
                        minWidth: '54px',
                        textAlign: 'right',
                      }}
                    >
                      {formatPct(cat.quantityReturnRatePct)}
                    </span>
                  </div>
                </div>

                <div
                  style={{
                    height: '7px',
                    borderRadius: '999px',
                    backgroundColor: '#FFFFFF',
                    border: '1px solid var(--border)',
                    overflow: 'hidden',
                  }}
                >
                  <div
                    style={{
                      width: `${barWidthPct.toFixed(1)}%`,
                      height: '100%',
                      backgroundColor: isHighest ? 'var(--chart-rose)' : 'var(--chart-blue)',
                      borderRadius: '999px',
                    }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* CATEGORY PERFORMANCE LEDGER */}
      <div className="card">
        <div className="card-header" style={{ flexWrap: 'wrap', gap: '8px' }}>
          <span className="card-title">Category Performance Ledger</span>
          <span className="small-label">All {categories.length} categories · click headers to sort</span>
        </div>
        <div className="table-container">
          <table className="enterprise-table">
            <thead>
              <tr>
                <th>
                  <SortableThButton label="Category" active={sortField === 'category'} asc={sortAsc} onClick={() => handleSort('category')} />
                </th>
                <th style={{ textAlign: 'right' }}>
                  <SortableThButton label="Products" active={sortField === 'totalProducts'} asc={sortAsc} onClick={() => handleSort('totalProducts')} />
                </th>
                <th style={{ textAlign: 'right' }}>
                  <SortableThButton label="Units Ordered" active={sortField === 'totalQuantityOrdered'} asc={sortAsc} onClick={() => handleSort('totalQuantityOrdered')} />
                </th>
                <th style={{ textAlign: 'right' }}>
                  <SortableThButton label="Units Returned" active={sortField === 'totalQuantityReturned'} asc={sortAsc} onClick={() => handleSort('totalQuantityReturned')} />
                </th>
                <th style={{ textAlign: 'right' }}>
                  <SortableThButton label="Quantity Return Rate" active={sortField === 'quantityReturnRatePct'} asc={sortAsc} onClick={() => handleSort('quantityReturnRatePct')} />
                </th>
                <th style={{ textAlign: 'right' }}>
                  <SortableThButton label="Gross Sales" active={sortField === 'totalGrossSalesUsd'} asc={sortAsc} onClick={() => handleSort('totalGrossSalesUsd')} />
                </th>
                <th style={{ textAlign: 'right' }}>
                  <SortableThButton label="Refund Amount" active={sortField === 'totalRefundAmountUsd'} asc={sortAsc} onClick={() => handleSort('totalRefundAmountUsd')} />
                </th>
                <th style={{ textAlign: 'right' }}>
                  <SortableThButton label="Refund % of Gross Sales" active={sortField === 'refundRatePct'} asc={sortAsc} onClick={() => handleSort('refundRatePct')} />
                </th>
              </tr>
            </thead>
            <tbody>
              {sortedTableCategories.map((cat) => {
                const isHighestRate = cat.quantityReturnRatePct === highestReturnRate && highestReturnRate > 0;
                return (
                  <tr key={cat.category}>
                    <td>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                        <span style={{ fontWeight: 500, color: 'var(--text-primary)' }}>{cat.category}</span>
                        {isHighestRate && <span className="badge badge-danger">HIGHEST RATE</span>}
                      </div>
                    </td>
                    <td className="num" style={{ textAlign: 'right' }}>{formatInt(cat.totalProducts)}</td>
                    <td className="num" style={{ textAlign: 'right' }}>{formatInt(cat.totalQuantityOrdered)}</td>
                    <td className="num" style={{ textAlign: 'right' }}>{formatInt(cat.totalQuantityReturned)}</td>
                    <td style={{ textAlign: 'right' }}>
                      <span className={`badge num ${isHighestRate ? 'badge-danger' : 'badge-neutral'}`}>
                        {formatPct(cat.quantityReturnRatePct)}
                      </span>
                    </td>
                    <td className="num" style={{ textAlign: 'right' }}>{formatUsd(cat.totalGrossSalesUsd)}</td>
                    <td className="num" style={{ textAlign: 'right' }}>{formatUsd(cat.totalRefundAmountUsd)}</td>
                    <td className="num" style={{ textAlign: 'right', fontWeight: 600 }}>{formatPct(cat.refundRatePct)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* CONTRIBUTION SHARE & REVENUE EXPOSURE */}
      <div className="returns-split-grid">
        <div className="card">
          <div className="card-header" style={{ flexWrap: 'wrap', gap: '8px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <PieChart size={16} color="var(--primary)" />
              <span className="card-title">Category Share of Total Returned Units</span>
            </div>
            <span className="small-label">{formatInt(totalReturnedUnitsAcrossCats)} returned units</span>
          </div>

          <div className="card-body" style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
            <div
              style={{
                height: '12px',
                borderRadius: '999px',
                display: 'flex',
                overflow: 'hidden',
                backgroundColor: 'var(--surface-subtle)',
              }}
              aria-label="Proportional share of returned units by category"
            >
              {categoriesByContribution.map((cat) => (
                <div
                  key={cat.category}
                  style={{
                    width: `${cat.unitSharePct ?? 0}%`,
                    backgroundColor: cat.color,
                    height: '100%',
                  }}
                  title={`${cat.category}: ${formatInt(cat.totalQuantityReturned)} units (${formatPct(cat.unitSharePct)})`}
                />
              ))}
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
              {categoriesByContribution.map((cat) => (
                <div
                  key={cat.category}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: '12px',
                    padding: '9px 12px',
                    borderRadius: '8px',
                    backgroundColor: 'var(--surface-hover)',
                    border: '1px solid var(--border)',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px', minWidth: 0 }}>
                    <span
                      style={{
                        width: '9px',
                        height: '9px',
                        borderRadius: '2px',
                        backgroundColor: cat.color,
                        flexShrink: 0,
                      }}
                    />
                    <span style={{ fontSize: '13px', fontWeight: 500, color: 'var(--text-primary)' }}>
                      {cat.category}
                    </span>
                  </div>

                  <div style={{ display: 'flex', alignItems: 'center', gap: '12px', flexShrink: 0 }}>
                    <span className="num muted-text" style={{ fontSize: '12px' }}>
                      {formatInt(cat.totalQuantityReturned)} units
                    </span>
                    <span className="num" style={{ fontSize: '13px', fontWeight: 600, minWidth: '52px', textAlign: 'right' }}>
                      {formatPct(cat.unitSharePct)}
                    </span>
                  </div>
                </div>
              ))}
            </div>

            <div className="muted-text" style={{ fontSize: '11.5px' }}>
              Contribution shares measure returned unit volume relative to {formatInt(totalReturnedUnitsAcrossCats)} valid returned units.
            </div>
          </div>
        </div>

        <div className="card">
          <div className="card-header" style={{ flexWrap: 'wrap', gap: '8px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <DollarSign size={16} color="var(--warning)" />
              <span className="card-title">Revenue vs. Refund Exposure</span>
            </div>
            {highestRefundCategory && (
              <span className="badge badge-warning">
                Highest Refund %: {highestRefundCategory.category} ({formatPct(highestRefundCategory.refundRatePct)})
              </span>
            )}
          </div>

          <div className="card-body" style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
            {categoriesByRefundExposure.map((cat) => {
              const isHighestRefund = cat.refundRatePct === highestRefundSalesPct && highestRefundSalesPct > 0;
              const salesBarPct = Math.max(4, (cat.totalGrossSalesUsd / maxGrossSales) * 100);
              const refundBarPct = Math.max(2, (cat.totalRefundAmountUsd / maxGrossSales) * 100);

              return (
                <div
                  key={cat.category}
                  style={{
                    padding: '10px 12px',
                    borderRadius: '8px',
                    border: '1px solid var(--border)',
                    borderLeft: isHighestRefund ? '3px solid var(--warning)' : '1px solid var(--border)',
                    backgroundColor: 'var(--surface-hover)',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '7px',
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                      <span style={{ fontSize: '13px', fontWeight: 500, color: 'var(--text-primary)' }}>
                        {cat.category}
                      </span>
                      {isHighestRefund && <span className="badge badge-warning">HIGHEST REFUND % OF SALES</span>}
                    </div>
                    <span className="num" style={{ fontSize: '12.5px', fontWeight: 600, color: isHighestRefund ? 'var(--warning)' : 'var(--text-primary)' }}>
                      {formatPct(cat.refundRatePct)} of sales
                    </span>
                  </div>

                  <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                      <span className="small-label" style={{ width: '54px', fontSize: '10px' }}>Sales</span>
                      <div style={{ flex: 1, height: '6px', backgroundColor: '#FFFFFF', borderRadius: '999px', overflow: 'hidden', border: '1px solid var(--border)' }}>
                        <div style={{ width: `${salesBarPct.toFixed(1)}%`, height: '100%', backgroundColor: 'var(--chart-slate)' }} />
                      </div>
                      <span className="num" style={{ fontSize: '11.5px', minWidth: '88px', textAlign: 'right' }}>
                        {formatUsd(cat.totalGrossSalesUsd)}
                      </span>
                    </div>

                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                      <span className="small-label" style={{ width: '54px', fontSize: '10px' }}>Refunds</span>
                      <div style={{ flex: 1, height: '6px', backgroundColor: '#FFFFFF', borderRadius: '999px', overflow: 'hidden', border: '1px solid var(--border)' }}>
                        <div style={{ width: `${refundBarPct.toFixed(1)}%`, height: '100%', backgroundColor: 'var(--chart-amber)' }} />
                      </div>
                      <span className="num" style={{ fontSize: '11.5px', minWidth: '88px', textAlign: 'right', color: 'var(--warning)', fontWeight: 600 }}>
                        {formatUsd(cat.totalRefundAmountUsd)}
                      </span>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* PRODUCT MIX WITHIN CATEGORIES */}
      <div className="card">
        <div className="card-header" style={{ flexWrap: 'wrap', gap: '10px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
            <span className="card-title">Product Mix Within Categories</span>
            <span className="muted-text" style={{ fontSize: '12px' }}>
              {formatInt(products.length)} SKUs grouped across {categories.length} categories
            </span>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <button type="button" className="btn btn-secondary btn-sm" onClick={() => setAllExpanded(true)}>
              Expand All
            </button>
            <button type="button" className="btn btn-secondary btn-sm" onClick={() => setAllExpanded(false)}>
              Collapse All
            </button>
          </div>
        </div>

        <div className="card-body" style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
          {categories.map((cat) => {
            const catProducts = productsByCategory.get(cat.category) ?? [];
            const isExpanded = Boolean(expandedCategories[cat.category]);
            const isHighestCat = cat.quantityReturnRatePct === highestReturnRate && highestReturnRate > 0;

            return (
              <div
                key={cat.category}
                style={{
                  border: '1px solid var(--border)',
                  borderRadius: '8px',
                  overflow: 'hidden',
                }}
              >
                <button
                  type="button"
                  aria-expanded={isExpanded}
                  onClick={() => toggleCategoryExpand(cat.category)}
                  style={{
                    width: '100%',
                    border: 'none',
                    backgroundColor: isExpanded ? 'var(--surface-hover)' : 'var(--surface)',
                    padding: '12px 16px',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    flexWrap: 'wrap',
                    gap: '10px',
                    cursor: 'pointer',
                    textAlign: 'left',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                    {isExpanded ? (
                      <ChevronDown size={15} color="var(--text-secondary)" />
                    ) : (
                      <ChevronRight size={15} color="var(--text-secondary)" />
                    )}
                    <span style={{ fontSize: '13.5px', fontWeight: 600, color: 'var(--text-primary)' }}>
                      {cat.category}
                    </span>
                    <span className="badge badge-neutral num">{catProducts.length} SKUs</span>
                    {isHighestCat && <span className="badge badge-danger">HIGHEST RATE</span>}
                  </div>

                  <div style={{ display: 'flex', alignItems: 'center', gap: '14px', fontSize: '12px' }}>
                    <span className="secondary-text">
                      Units: <strong className="num">{formatInt(cat.totalQuantityReturned)}</strong> /{' '}
                      <span className="num">{formatInt(cat.totalQuantityOrdered)}</span>
                    </span>
                    <span
                      className="num"
                      style={{
                        fontWeight: 600,
                        color: isHighestCat ? 'var(--danger)' : 'var(--primary)',
                      }}
                    >
                      {formatPct(cat.quantityReturnRatePct)}
                    </span>
                  </div>
                </button>

                {isExpanded && (
                  <div className="table-container" style={{ borderTop: '1px solid var(--border)' }}>
                    <table className="enterprise-table">
                      <thead>
                        <tr>
                          <th>Product ID</th>
                          <th>Product Name</th>
                          <th style={{ textAlign: 'right' }}>Units Ordered</th>
                          <th style={{ textAlign: 'right' }}>Units Returned</th>
                          <th style={{ textAlign: 'right' }}>Quantity Return Rate</th>
                        </tr>
                      </thead>
                      <tbody>
                        {catProducts.map((prod) => (
                          <tr key={prod.productId}>
                            <td className="mono" style={{ fontWeight: 500, color: 'var(--text-secondary)' }}>
                              {prod.productId}
                            </td>
                            <td>
                              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                                <span style={{ fontWeight: 500, color: 'var(--text-primary)' }}>
                                  {prod.productName}
                                </span>
                                {prod.isBenchmark && (
                                  <span className="badge badge-primary" style={{ fontSize: '10px' }}>
                                    BENCHMARK
                                  </span>
                                )}
                              </div>
                            </td>
                            <td className="num" style={{ textAlign: 'right' }}>{formatInt(prod.totalQuantityOrdered)}</td>
                            <td className="num" style={{ textAlign: 'right' }}>{formatInt(prod.totalQuantityReturned)}</td>
                            <td style={{ textAlign: 'right' }}>
                              <span
                                className={`badge num ${
                                  prod.quantityReturnRatePct >= 15
                                    ? 'badge-danger'
                                    : prod.quantityReturnRatePct >= 8
                                      ? 'badge-warning'
                                      : 'badge-neutral'
                                }`}
                              >
                                {formatPct(prod.quantityReturnRatePct)}
                              </span>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
