// =============================================================================
// Nivara Returns & Refunds — Stage 4 Redesign: Product Analysis Tab
// Restrained Stripe-style 20-SKU ledger, integrated search & category filters,
// crisp right-aligned tabular numerals, subtle semantic rate badges, and benchmarks.
// =============================================================================

import React from 'react';
import { BarChart3, Search, X } from 'lucide-react';
import { returnsAnalyticsService } from '../../services/returnsAnalyticsService';
import type {
  ProductReturnMetric,
  RetailGlobalKPIs,
  ReturnsBundleMetadata,
} from '../../types/returns';
import {
  ReturnsEmptyCard,
  ReturnsErrorBanner,
  ReturnsLoadingCard,
  SortableThButton,
  formatInt,
  formatPct,
  formatUsd,
} from './returnsShared';

interface ProductsTabState {
  kpis: RetailGlobalKPIs;
  metadata: ReturnsBundleMetadata;
  products: ProductReturnMetric[];
  benchmarks: ProductReturnMetric[];
}

type ProductSortField =
  | 'productId'
  | 'productName'
  | 'category'
  | 'totalQuantityOrdered'
  | 'totalQuantityReturned'
  | 'quantityReturnRatePct'
  | 'totalGrossSalesUsd'
  | 'totalRefundAmountUsd'
  | 'refundRatePct';

export const ReturnsProductsTab: React.FC = () => {
  const [data, setData] = React.useState<ProductsTabState | null>(null);
  const [loading, setLoading] = React.useState<boolean>(true);
  const [error, setError] = React.useState<string | null>(null);

  const [searchQuery, setSearchQuery] = React.useState<string>('');
  const [selectedCategory, setSelectedCategory] = React.useState<string>('ALL');
  const [sortField, setSortField] = React.useState<ProductSortField>('quantityReturnRatePct');
  const [sortAsc, setSortAsc] = React.useState<boolean>(false);

  React.useEffect(() => {
    let mounted = true;
    setLoading(true);
    setError(null);

    Promise.all([
      returnsAnalyticsService.getGlobalKPIs(),
      returnsAnalyticsService.getMetadata(),
      returnsAnalyticsService.getProductAnalysis(),
      returnsAnalyticsService.getProductAnalysis({ benchmarkOnly: true }),
    ])
      .then(([kpis, metadata, products, benchmarks]) => {
        if (!mounted) return;
        setData({ kpis, metadata, products, benchmarks });
        setLoading(false);
      })
      .catch((err: unknown) => {
        if (!mounted) return;
        setError(err instanceof Error ? err.message : 'Unable to load Product Analysis data.');
        setLoading(false);
      });

    return () => {
      mounted = false;
    };
  }, []);

  if (loading) {
    return (
      <ReturnsLoadingCard
        title="Loading Product Analysis"
        subtitle="Retrieving SKU-level retail order, return, and refund telemetry..."
      />
    );
  }

  if (error) {
    return <ReturnsErrorBanner message={error} />;
  }

  if (!data || data.products.length === 0) {
    return (
      <ReturnsEmptyCard
        title="No Product Metrics Available"
        subtitle="The verified returns data provider returned zero product records."
      />
    );
  }

  const { kpis, metadata, products, benchmarks } = data;
  const benchmarkSet = new Set(metadata.benchmarkProductIds);

  const distinctCategories = Array.from(new Set(products.map((p) => p.category))).sort((a, b) =>
    a.localeCompare(b)
  );

  const normalizedQuery = searchQuery.trim().toLowerCase();
  const hasActiveFilters = normalizedQuery !== '' || selectedCategory !== 'ALL';

  const handleClearFilters = () => {
    setSearchQuery('');
    setSelectedCategory('ALL');
  };

  const handleSort = (field: ProductSortField) => {
    if (sortField === field) {
      setSortAsc(!sortAsc);
    } else {
      setSortField(field);
      const isTextField = field === 'productId' || field === 'productName' || field === 'category';
      setSortAsc(isTextField);
    }
  };

  const filteredProducts = products.filter((p) => {
    const matchesQuery =
      normalizedQuery === '' ||
      p.productId.toLowerCase().includes(normalizedQuery) ||
      p.productName.toLowerCase().includes(normalizedQuery);
    const matchesCategory = selectedCategory === 'ALL' || p.category === selectedCategory;
    return matchesQuery && matchesCategory;
  });

  const sortedProducts = [...filteredProducts].sort((a, b) => {
    let cmp = 0;
    switch (sortField) {
      case 'productId':
        cmp = a.productId.localeCompare(b.productId);
        break;
      case 'productName':
        cmp = a.productName.localeCompare(b.productName);
        break;
      case 'category':
        cmp = a.category.localeCompare(b.category);
        break;
      default: {
        cmp = a[sortField] - b[sortField];
        break;
      }
    }
    if (cmp === 0) {
      cmp = a.productId.localeCompare(b.productId);
    }
    return sortAsc ? cmp : -cmp;
  });

  const productsByRateDesc = [...products].sort(
    (a, b) => b.quantityReturnRatePct - a.quantityReturnRatePct || a.productId.localeCompare(b.productId)
  );
  const productsByRateAsc = [...products].sort(
    (a, b) => a.quantityReturnRatePct - b.quantityReturnRatePct || a.productId.localeCompare(b.productId)
  );

  const top5Highest = productsByRateDesc.slice(0, 5);
  const bottom5Lowest = productsByRateAsc.slice(0, 5);
  const maxCatalogRate = Math.max(...products.map((p) => p.quantityReturnRatePct), 1);

  const orderedBenchmarks = [...benchmarks].sort((a, b) => a.productId.localeCompare(b.productId));
  const highestBenchmarkRate = orderedBenchmarks.reduce(
    (max, b) => (b.quantityReturnRatePct > max ? b.quantityReturnRatePct : max),
    0
  );

  const getRateBadgeClass = (rate: number): string => {
    if (rate >= 15) return 'badge-danger';
    if (rate >= 8) return 'badge-warning';
    return 'badge-neutral';
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '22px' }}>
      {/* SECTION A: PRODUCT KPI SUMMARY */}
      <div className="kpi-grid kpi-grid-3">
        <div className="kpi-card">
          <div className="kpi-title">Total Products</div>
          <div className="kpi-value num">{formatInt(kpis.totalProducts)}</div>
          <div className="kpi-subtitle">
            {orderedBenchmarks.length} benchmark SKUs tracked across {kpis.totalCategories} categories
          </div>
        </div>

        <div className="kpi-card">
          <div className="kpi-title">Total Units Ordered</div>
          <div className="kpi-value num">{formatInt(kpis.totalUnitsOrdered)}</div>
          <div className="kpi-subtitle">Across {formatInt(kpis.totalOrderItems)} order line items</div>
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
          <div className="kpi-subtitle">Quantity-weighted across all {kpis.totalProducts} SKUs</div>
        </div>

        <div className="kpi-card">
          <div className="kpi-title">Total Gross Sales</div>
          <div className="kpi-value num">{formatUsd(kpis.totalGrossSalesUsd)}</div>
          <div className="kpi-subtitle">Gross catalog merchandise revenue</div>
        </div>

        <div className="kpi-card">
          <div className="kpi-title">Total Refund Amount</div>
          <div className="kpi-value num" style={{ color: 'var(--navy)' }}>
            {formatUsd(kpis.totalValidRefundAmountUsd)}
          </div>
          <div className="kpi-subtitle">{formatPct(kpis.overallRefundRatePct)} share of gross sales</div>
        </div>
      </div>

      {/* SECTION B: PRODUCT PERFORMANCE LEDGER */}
      <div className="card">
        <div className="card-header" style={{ flexWrap: 'wrap', gap: '12px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
            <span className="card-title">Product Performance Ledger</span>
            <span className="badge badge-neutral num">
              Showing {sortedProducts.length} of {products.length} products
            </span>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
            <div style={{ position: 'relative', width: '220px', maxWidth: '100%' }}>
              <Search
                size={13}
                style={{
                  position: 'absolute',
                  left: '10px',
                  top: '50%',
                  transform: 'translateY(-50%)',
                  color: 'var(--text-muted)',
                  pointerEvents: 'none',
                }}
              />
              <input
                type="text"
                className="form-input"
                aria-label="Search products by name or ID"
                placeholder="Search product name or ID..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                style={{ paddingLeft: '30px', height: '34px', fontSize: '12.5px' }}
              />
            </div>

            <select
              className="form-select"
              aria-label="Filter products by category"
              value={selectedCategory}
              onChange={(e) => setSelectedCategory(e.target.value)}
              style={{ width: '195px', height: '34px', padding: '0 10px', fontSize: '12.5px' }}
            >
              <option value="ALL">All Categories ({distinctCategories.length})</option>
              {distinctCategories.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>

            {hasActiveFilters && (
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={handleClearFilters}
                style={{ height: '34px' }}
              >
                <X size={13} />
                <span>Clear Filters</span>
              </button>
            )}
          </div>
        </div>

        <div className="table-container">
          <table className="enterprise-table">
            <thead>
              <tr>
                <th>
                  <SortableThButton
                    label="Product ID"
                    active={sortField === 'productId'}
                    asc={sortAsc}
                    onClick={() => handleSort('productId')}
                  />
                </th>
                <th>
                  <SortableThButton
                    label="Product Name"
                    active={sortField === 'productName'}
                    asc={sortAsc}
                    onClick={() => handleSort('productName')}
                  />
                </th>
                <th>
                  <SortableThButton
                    label="Category"
                    active={sortField === 'category'}
                    asc={sortAsc}
                    onClick={() => handleSort('category')}
                  />
                </th>
                <th style={{ textAlign: 'right' }}>
                  <SortableThButton
                    label="Units Ordered"
                    active={sortField === 'totalQuantityOrdered'}
                    asc={sortAsc}
                    onClick={() => handleSort('totalQuantityOrdered')}
                  />
                </th>
                <th style={{ textAlign: 'right' }}>
                  <SortableThButton
                    label="Units Returned"
                    active={sortField === 'totalQuantityReturned'}
                    asc={sortAsc}
                    onClick={() => handleSort('totalQuantityReturned')}
                  />
                </th>
                <th style={{ textAlign: 'right' }}>
                  <SortableThButton
                    label="Return Rate"
                    active={sortField === 'quantityReturnRatePct'}
                    asc={sortAsc}
                    onClick={() => handleSort('quantityReturnRatePct')}
                  />
                </th>
                <th style={{ textAlign: 'right' }}>
                  <SortableThButton
                    label="Gross Sales"
                    active={sortField === 'totalGrossSalesUsd'}
                    asc={sortAsc}
                    onClick={() => handleSort('totalGrossSalesUsd')}
                  />
                </th>
                <th style={{ textAlign: 'right' }}>
                  <SortableThButton
                    label="Refund Amount"
                    active={sortField === 'totalRefundAmountUsd'}
                    asc={sortAsc}
                    onClick={() => handleSort('totalRefundAmountUsd')}
                  />
                </th>
                <th style={{ textAlign: 'right' }}>
                  <SortableThButton
                    label="Refund % of Sales"
                    active={sortField === 'refundRatePct'}
                    asc={sortAsc}
                    onClick={() => handleSort('refundRatePct')}
                  />
                </th>
              </tr>
            </thead>
            <tbody>
              {sortedProducts.length === 0 ? (
                <tr>
                  <td colSpan={9} style={{ textAlign: 'center', padding: '36px 16px' }}>
                    <div className="small-label">No Matching Products</div>
                    <p className="secondary-text" style={{ margin: '6px 0 12px' }}>
                      No products matched your current search or category filter criteria.
                    </p>
                    <button type="button" className="btn btn-secondary btn-sm" onClick={handleClearFilters}>
                      Clear Filters
                    </button>
                  </td>
                </tr>
              ) : (
                sortedProducts.map((prod) => {
                  const isBench = prod.isBenchmark || benchmarkSet.has(prod.productId);
                  return (
                    <tr key={prod.productId}>
                      <td className="mono" style={{ fontWeight: 500, color: 'var(--text-secondary)', whiteSpace: 'nowrap' }}>
                        {prod.productId}
                      </td>
                      <td>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                          <span style={{ fontWeight: 500, color: 'var(--text-primary)' }}>
                            {prod.productName}
                          </span>
                          {isBench && (
                            <span className="badge badge-primary" style={{ fontSize: '10px' }}>
                              BENCHMARK
                            </span>
                          )}
                        </div>
                      </td>
                      <td style={{ color: 'var(--text-secondary)', whiteSpace: 'nowrap' }}>{prod.category}</td>
                      <td className="num" style={{ textAlign: 'right' }}>
                        {formatInt(prod.totalQuantityOrdered)}
                      </td>
                      <td className="num" style={{ textAlign: 'right' }}>
                        {formatInt(prod.totalQuantityReturned)}
                      </td>
                      <td style={{ textAlign: 'right', whiteSpace: 'nowrap' }}>
                        <span className={`badge num ${getRateBadgeClass(prod.quantityReturnRatePct)}`}>
                          {formatPct(prod.quantityReturnRatePct)}
                        </span>
                      </td>
                      <td className="num" style={{ textAlign: 'right' }}>
                        {formatUsd(prod.totalGrossSalesUsd)}
                      </td>
                      <td className="num" style={{ textAlign: 'right' }}>
                        {formatUsd(prod.totalRefundAmountUsd)}
                      </td>
                      <td className="num" style={{ textAlign: 'right', color: 'var(--text-secondary)' }}>
                        {formatPct(prod.refundRatePct)}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* SECTION C: PRODUCT RETURN RATE COMPARISON (MOBILE-SAFE RESPONSIVE BARS) */}
      <div className="card">
        <div className="card-header" style={{ flexWrap: 'wrap', gap: '12px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <BarChart3 size={16} color="var(--primary)" />
            <span className="card-title">Product Return Rate Comparison (All {products.length} SKUs)</span>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '14px', flexWrap: 'wrap', fontSize: '11.5px' }}>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: '5px', color: 'var(--text-secondary)' }}>
              <span style={{ width: '9px', height: '9px', borderRadius: '2px', backgroundColor: 'var(--danger)' }} />
              &ge; 15.00%
            </span>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: '5px', color: 'var(--text-secondary)' }}>
              <span style={{ width: '9px', height: '9px', borderRadius: '2px', backgroundColor: 'var(--warning)' }} />
              8.00% – 14.99%
            </span>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: '5px', color: 'var(--text-secondary)' }}>
              <span style={{ width: '9px', height: '9px', borderRadius: '2px', backgroundColor: 'var(--chart-blue)' }} />
              &lt; 8.00%
            </span>
          </div>
        </div>

        <div className="card-body" style={{ display: 'flex', flexDirection: 'column', gap: '13px' }}>
          {productsByRateDesc.map((prod) => {
            const widthPct = Math.max(2, (prod.quantityReturnRatePct / maxCatalogRate) * 100);
            const barColor =
              prod.quantityReturnRatePct >= 15
                ? 'var(--danger)'
                : prod.quantityReturnRatePct >= 8
                  ? 'var(--warning)'
                  : 'var(--chart-blue)';

            return (
              <div key={prod.productId} style={{ display: 'flex', flexDirection: 'column', gap: '5px' }}>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '10px', flexWrap: 'wrap' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px', minWidth: 0 }}>
                    <span className="mono" style={{ fontSize: '11.5px', fontWeight: 500, color: 'var(--text-muted)' }}>
                      {prod.productId}
                    </span>
                    <span
                      style={{
                        fontSize: '13px',
                        fontWeight: 500,
                        color: 'var(--text-primary)',
                      }}
                    >
                      {prod.productName}
                    </span>
                  </div>

                  <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexShrink: 0 }}>
                    <span className="num muted-text" style={{ fontSize: '11.5px' }}>
                      {formatInt(prod.totalQuantityReturned)} / {formatInt(prod.totalQuantityOrdered)} units
                    </span>
                    <span
                      className="num"
                      style={{
                        fontSize: '12.5px',
                        fontWeight: 600,
                        color: prod.quantityReturnRatePct >= 15 ? 'var(--danger)' : 'var(--text-primary)',
                        minWidth: '52px',
                        textAlign: 'right',
                      }}
                    >
                      {formatPct(prod.quantityReturnRatePct)}
                    </span>
                  </div>
                </div>

                <div
                  style={{
                    height: '7px',
                    borderRadius: '999px',
                    backgroundColor: 'var(--surface-subtle)',
                    overflow: 'hidden',
                  }}
                >
                  <div
                    style={{
                      width: `${widthPct.toFixed(1)}%`,
                      height: '100%',
                      backgroundColor: barColor,
                      borderRadius: '999px',
                    }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* SECTION D: TOP 5 HIGHEST & LOWEST COHORTS */}
      <div className="returns-split-grid">
        <div className="card">
          <div className="card-header">
            <span className="card-title">Highest Return Rates (Top 5)</span>
            <span className="small-label">Descending by rate</span>
          </div>
          <div className="card-body" style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
            {top5Highest.map((prod, idx) => (
              <div
                key={prod.productId}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: '12px',
                  padding: '11px 13px',
                  borderRadius: '8px',
                  border: '1px solid var(--border)',
                  borderLeft: prod.quantityReturnRatePct >= 15 ? '3px solid var(--danger)' : '1px solid var(--border)',
                  backgroundColor: 'var(--surface-hover)',
                }}
              >
                <div style={{ minWidth: 0 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                    <span className="badge badge-neutral num">#{idx + 1}</span>
                    <span className="mono" style={{ fontSize: '12px', fontWeight: 500, color: 'var(--text-muted)' }}>
                      {prod.productId}
                    </span>
                    <span style={{ fontSize: '13px', fontWeight: 500, color: 'var(--text-primary)' }}>
                      {prod.productName}
                    </span>
                  </div>
                  <div className="muted-text" style={{ fontSize: '12px', marginTop: '3px' }}>
                    {prod.category} · <span className="num">{formatInt(prod.totalQuantityReturned)} / {formatInt(prod.totalQuantityOrdered)}</span> units
                  </div>
                </div>
                <span className={`badge num ${getRateBadgeClass(prod.quantityReturnRatePct)}`} style={{ flexShrink: 0 }}>
                  {formatPct(prod.quantityReturnRatePct)}
                </span>
              </div>
            ))}
          </div>
        </div>

        <div className="card">
          <div className="card-header">
            <span className="card-title">Lowest Return Rates (Bottom 5)</span>
            <span className="small-label">Ascending by rate</span>
          </div>
          <div className="card-body" style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
            {bottom5Lowest.map((prod, idx) => (
              <div
                key={prod.productId}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: '12px',
                  padding: '11px 13px',
                  borderRadius: '8px',
                  border: '1px solid var(--border)',
                  backgroundColor: 'var(--surface-hover)',
                }}
              >
                <div style={{ minWidth: 0 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                    <span className="badge badge-neutral num">#{idx + 1}</span>
                    <span className="mono" style={{ fontSize: '12px', fontWeight: 500, color: 'var(--text-muted)' }}>
                      {prod.productId}
                    </span>
                    <span style={{ fontSize: '13px', fontWeight: 500, color: 'var(--text-primary)' }}>
                      {prod.productName}
                    </span>
                  </div>
                  <div className="muted-text" style={{ fontSize: '12px', marginTop: '3px' }}>
                    {prod.category} · <span className="num">{formatInt(prod.totalQuantityReturned)} / {formatInt(prod.totalQuantityOrdered)}</span> units
                  </div>
                </div>
                <span className="badge badge-success num" style={{ flexShrink: 0 }}>
                  {formatPct(prod.quantityReturnRatePct)}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* SECTION E: BENCHMARK PRODUCT COMPARISON */}
      <div className="card">
        <div className="card-header" style={{ flexWrap: 'wrap', gap: '10px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
            <span className="card-title">Benchmark Product Comparison</span>
            <span className="muted-text" style={{ fontSize: '12px' }}>
              Cohort SKUs ({orderedBenchmarks.map((b) => b.productId).join(', ')})
            </span>
          </div>
          <span className="badge badge-neutral">Verified Cohort</span>
        </div>

        <div className="table-container">
          <table className="enterprise-table">
            <thead>
              <tr>
                <th>Product ID</th>
                <th>Product Name</th>
                <th style={{ textAlign: 'right' }}>Units Ordered</th>
                <th style={{ textAlign: 'right' }}>Units Returned</th>
                <th style={{ textAlign: 'right' }}>Quantity Return Rate</th>
                <th style={{ minWidth: '170px' }}>Visual Comparison</th>
                <th>Cohort Highlight</th>
              </tr>
            </thead>
            <tbody>
              {orderedBenchmarks.map((prod) => {
                const isHighest =
                  prod.quantityReturnRatePct === highestBenchmarkRate && highestBenchmarkRate > 0;
                const barWidthPct =
                  highestBenchmarkRate > 0
                    ? Math.max(4, (prod.quantityReturnRatePct / highestBenchmarkRate) * 100)
                    : 0;

                return (
                  <tr key={prod.productId}>
                    <td className="mono" style={{ fontWeight: 500, color: 'var(--text-secondary)' }}>
                      {prod.productId}
                    </td>
                    <td>
                      <div style={{ fontWeight: 500, color: 'var(--text-primary)' }}>{prod.productName}</div>
                      <div className="muted-text" style={{ fontSize: '11.5px' }}>{prod.category}</div>
                    </td>
                    <td className="num" style={{ textAlign: 'right' }}>
                      {formatInt(prod.totalQuantityOrdered)}
                    </td>
                    <td className="num" style={{ textAlign: 'right' }}>
                      {formatInt(prod.totalQuantityReturned)}
                    </td>
                    <td
                      className="num"
                      style={{
                        textAlign: 'right',
                        fontWeight: 600,
                        color: isHighest ? 'var(--danger)' : 'var(--text-primary)',
                      }}
                    >
                      {formatPct(prod.quantityReturnRatePct)}
                    </td>
                    <td>
                      <div
                        style={{
                          height: '7px',
                          borderRadius: '999px',
                          backgroundColor: 'var(--surface-subtle)',
                          overflow: 'hidden',
                        }}
                      >
                        <div
                          style={{
                            width: `${barWidthPct.toFixed(1)}%`,
                            height: '100%',
                            backgroundColor: isHighest
                              ? 'var(--danger)'
                              : prod.quantityReturnRatePct >= 10
                                ? 'var(--warning)'
                                : 'var(--chart-blue)',
                            borderRadius: '999px',
                          }}
                        />
                      </div>
                    </td>
                    <td>
                      {isHighest ? (
                        <span className="badge badge-danger">HIGHEST BENCHMARK RATE</span>
                      ) : (
                        <span className="badge badge-neutral">BENCHMARK SKU</span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
