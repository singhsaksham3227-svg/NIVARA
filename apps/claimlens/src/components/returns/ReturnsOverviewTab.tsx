// =============================================================================
// Nivara Returns & Refunds — Stage 3 Redesign: Executive Returns Overview
// 9 KPI Executive Grid, Prominence Monthly Combo Chart, Category Rates,
// Top 5 Return Reasons, Status Donut SVG, and Benchmark Product Cohort.
// =============================================================================

import React from 'react';
import {
  DollarSign,
  Package,
  Percent,
  RotateCcw,
  ShoppingBag,
  TrendingUp,
} from 'lucide-react';
import { returnsAnalyticsService } from '../../services/returnsAnalyticsService';
import type {
  CategoryReturnMetric,
  MonthlyReturnTrend,
  ProductReturnMetric,
  RetailGlobalKPIs,
  ReturnReasonMetric,
  ReturnStatusMetric,
} from '../../types/returns';
import {
  CHART_PALETTE,
  ReturnsEmptyCard,
  ReturnsErrorBanner,
  ReturnsLoadingCard,
  formatInt,
  formatMonthShort,
  formatPct,
  formatUsd,
} from './returnsShared';

interface OverviewState {
  kpis: RetailGlobalKPIs;
  monthlyTrends: MonthlyReturnTrend[];
  categories: CategoryReturnMetric[];
  topReasons: ReturnReasonMetric[];
  returnStatus: ReturnStatusMetric[];
  benchmarks: ProductReturnMetric[];
}

const STATUS_COLORS: Record<string, string> = {
  Approved: CHART_PALETTE[0], // #3769D6
  Processed: CHART_PALETTE[1], // #2C9A82
  Refunded: CHART_PALETTE[2], // #D49A43
};

export const ReturnsOverviewTab: React.FC = () => {
  const [data, setData] = React.useState<OverviewState | null>(null);
  const [loading, setLoading] = React.useState<boolean>(true);
  const [error, setError] = React.useState<string | null>(null);
  const [hoveredMonthIdx, setHoveredMonthIdx] = React.useState<number | null>(null);

  React.useEffect(() => {
    let mounted = true;
    setLoading(true);
    setError(null);

    Promise.all([
      returnsAnalyticsService.getGlobalKPIs(),
      returnsAnalyticsService.getMonthlyTrends(),
      returnsAnalyticsService.getCategoryAnalysis(),
      returnsAnalyticsService.getReturnReasons(5),
      returnsAnalyticsService.getReturnStatusDistribution(),
      returnsAnalyticsService.getProductAnalysis({ benchmarkOnly: true }),
    ])
      .then(([kpis, monthlyTrends, categories, topReasons, returnStatus, benchmarks]) => {
        if (!mounted) return;
        setData({
          kpis,
          monthlyTrends,
          categories: [...categories].sort((a, b) => b.quantityReturnRatePct - a.quantityReturnRatePct),
          topReasons,
          returnStatus,
          benchmarks,
        });
        setLoading(false);
      })
      .catch((err: unknown) => {
        if (!mounted) return;
        setError(err instanceof Error ? err.message : 'Unable to load Executive Overview data.');
        setLoading(false);
      });

    return () => {
      mounted = false;
    };
  }, []);

  if (loading) {
    return (
      <ReturnsLoadingCard
        title="Loading Returns Overview"
        subtitle="Retrieving verified retail order, return, and refund telemetry..."
      />
    );
  }

  if (error) {
    return <ReturnsErrorBanner message={error} />;
  }

  if (!data) {
    return (
      <ReturnsEmptyCard
        title="No Analytics Data Available"
        subtitle="The verified returns data provider returned an empty dataset."
      />
    );
  }

  const { kpis, monthlyTrends, categories, topReasons, returnStatus, benchmarks } = data;

  // Monthly SVG chart geometry
  const svgW = 880;
  const svgH = 300;
  const padL = 56;
  const padR = 48;
  const padT = 26;
  const padB = 42;
  const plotW = svgW - padL - padR;
  const plotH = svgH - padT - padB;

  const rawMaxOrd = Math.max(...monthlyTrends.map((m) => m.unitsOrdered), 1);
  const maxOrdAxis = Math.ceil(rawMaxOrd / 300) * 300;
  const rawMaxRet = Math.max(...monthlyTrends.map((m) => m.unitsReturned), 1);
  const maxRetAxis = Math.ceil(rawMaxRet / 20) * 20;

  const slotW = monthlyTrends.length > 0 ? plotW / monthlyTrends.length : plotW;
  const barW = Math.min(28, Math.max(14, slotW * 0.44));

  const retPoints = monthlyTrends.map((m, idx) => {
    const cx = padL + idx * slotW + slotW / 2;
    const cy = padT + plotH - (m.unitsReturned / maxRetAxis) * plotH;
    return { cx, cy, m };
  });
  const retLinePath = retPoints
    .map((pt, i) => `${i === 0 ? 'M' : 'L'} ${pt.cx.toFixed(1)} ${pt.cy.toFixed(1)}`)
    .join(' ');

  const hoveredMonth = hoveredMonthIdx !== null ? monthlyTrends[hoveredMonthIdx] ?? null : null;
  const jan2026Entry = monthlyTrends.find((m) => m.monthYm === '2026-01');

  const maxCatRate = Math.max(...categories.map((c) => c.quantityReturnRatePct), 1);
  const maxReasonUnits = Math.max(...topReasons.map((r) => r.totalUnitsReturned), 1);

  // Return Status Donut geometry
  const totalStatusEvents = returnStatus.reduce((acc, s) => acc + s.returnEvents, 0);
  const donutRadius = 64;
  const donutStroke = 18;
  const donutCircumference = 2 * Math.PI * donutRadius;
  let runningOffset = 0;
  const donutSegments = returnStatus.map((item) => {
    const fraction = totalStatusEvents > 0 ? item.returnEvents / totalStatusEvents : 0;
    const dashLength = fraction * donutCircumference;
    const seg = {
      ...item,
      dashArray: `${Math.max(0, dashLength - 1.5).toFixed(2)} ${(donutCircumference - Math.max(0, dashLength - 1.5)).toFixed(2)}`,
      dashOffset: -runningOffset,
      color: STATUS_COLORS[item.returnStatus] ?? '#64748B',
    };
    runningOffset += dashLength;
    return seg;
  });

  const highestBenchmarkRate = benchmarks.reduce(
    (max, b) => (b.quantityReturnRatePct > max ? b.quantityReturnRatePct : max),
    0
  );

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '22px' }}>
      {/* SECTION 1: EXECUTIVE 9-METRIC KPI GRID (3 × 3 Desktop) */}
      <div className="kpi-grid kpi-grid-3">
        <div className="kpi-card">
          <div className="kpi-title">
            <span>Total Orders</span>
            <ShoppingBag size={14} color="var(--text-muted)" />
          </div>
          <div className="kpi-value num">{formatInt(kpis.totalOrders)}</div>
          <div className="kpi-subtitle">Unique verified retail orders</div>
        </div>

        <div className="kpi-card">
          <div className="kpi-title">
            <span>Order Items</span>
            <Package size={14} color="var(--text-muted)" />
          </div>
          <div className="kpi-value num">{formatInt(kpis.totalOrderItems)}</div>
          <div className="kpi-subtitle">Line items across {kpis.totalProducts} SKUs</div>
        </div>

        <div className="kpi-card">
          <div className="kpi-title">
            <span>Ordered Units</span>
            <Package size={14} color="var(--text-muted)" />
          </div>
          <div className="kpi-value num">{formatInt(kpis.totalUnitsOrdered)}</div>
          <div className="kpi-subtitle">Total purchased physical volume</div>
        </div>

        <div className="kpi-card">
          <div className="kpi-title">
            <span>Returned Units</span>
            <RotateCcw size={14} color="var(--text-muted)" />
          </div>
          <div className="kpi-value num">{formatInt(kpis.totalValidUnitsReturned)}</div>
          <div className="kpi-subtitle">Validated non-orphan returned units</div>
        </div>

        <div className="kpi-card">
          <div className="kpi-title">
            <span>Quantity Return Rate</span>
            <Percent size={14} color="var(--primary)" />
          </div>
          <div className="kpi-value num" style={{ color: 'var(--primary)' }}>
            {formatPct(kpis.overallQuantityReturnRatePct)}
          </div>
          <div className="kpi-subtitle">Quantity-weighted physical ratio</div>
        </div>

        <div className="kpi-card">
          <div className="kpi-title">
            <span>Order Return Incidence</span>
            <Percent size={14} color="var(--text-muted)" />
          </div>
          <div className="kpi-value num">{formatPct(kpis.orderReturnIncidencePct)}</div>
          <div className="kpi-subtitle">
            {formatInt(kpis.ordersWithValidReturns)} orders with &ge; 1 valid return
          </div>
        </div>

        <div className="kpi-card">
          <div className="kpi-title">
            <span>Gross Sales</span>
            <DollarSign size={14} color="var(--text-muted)" />
          </div>
          <div className="kpi-value num">{formatUsd(kpis.totalGrossSalesUsd)}</div>
          <div className="kpi-subtitle">Across {kpis.totalCategories} merchandise categories</div>
        </div>

        <div className="kpi-card">
          <div className="kpi-title">
            <span>Total Refunds</span>
            <DollarSign size={14} color="var(--warning)" />
          </div>
          <div className="kpi-value num" style={{ color: 'var(--navy)' }}>
            {formatUsd(kpis.totalValidRefundAmountUsd)}
          </div>
          <div className="kpi-subtitle">Validated refund exposure (447 events)</div>
        </div>

        <div className="kpi-card">
          <div className="kpi-title">
            <span>Refund Share</span>
            <Percent size={14} color="var(--warning)" />
          </div>
          <div className="kpi-value num" style={{ color: 'var(--warning)' }}>
            {formatPct(kpis.overallRefundRatePct)}
          </div>
          <div className="kpi-subtitle">Valid refunds as share of gross sales</div>
        </div>
      </div>

      {/* SECTION 2: MONTHLY ORDERS VS. RETURNS OVERVIEW (INLINE SVG) */}
      <div className="card">
        <div className="card-header" style={{ flexWrap: 'wrap', gap: '12px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <TrendingUp size={16} color="var(--primary)" />
            <span className="card-title">Monthly Orders vs. Returns Overview (Jan 2025 – Jan 2026)</span>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '16px', flexWrap: 'wrap' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '12px', color: 'var(--text-secondary)' }}>
              <span style={{ width: '10px', height: '10px', borderRadius: '2px', backgroundColor: '#DCE4F0' }} />
              <span>Units Ordered (Left Axis)</span>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '12px', color: 'var(--text-secondary)' }}>
              <span style={{ width: '14px', height: '2.5px', borderRadius: '2px', backgroundColor: '#3769D6' }} />
              <span>Units Returned (Right Axis)</span>
            </div>
          </div>
        </div>

        <div className="card-body" style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
          <div style={{ width: '100%', overflowX: 'auto' }}>
            <svg
              viewBox={`0 0 ${svgW} ${svgH}`}
              role="img"
              aria-label="Monthly Units Ordered and Units Returned from January 2025 to January 2026"
              style={{ width: '100%', minWidth: '620px', height: 'auto', display: 'block' }}
            >
              {/* Horizontal Gridlines & Left/Right Axis Ticks */}
              {[0, 0.25, 0.5, 0.75, 1].map((frac) => {
                const y = padT + plotH - frac * plotH;
                const leftVal = Math.round(maxOrdAxis * frac);
                const rightVal = Math.round(maxRetAxis * frac);
                return (
                  <g key={frac}>
                    <line
                      x1={padL}
                      y1={y}
                      x2={svgW - padR}
                      y2={y}
                      stroke="#E7EBF0"
                      strokeDasharray={frac === 0 ? undefined : '3 3'}
                    />
                    <text
                      x={padL - 8}
                      y={y + 4}
                      textAnchor="end"
                      fontSize="11"
                      fill="#98A2B3"
                      fontFamily="var(--font-sans)"
                    >
                      {formatInt(leftVal)}
                    </text>
                    <text
                      x={svgW - padR + 8}
                      y={y + 4}
                      textAnchor="start"
                      fontSize="11"
                      fill="#3769D6"
                      fontFamily="var(--font-sans)"
                    >
                      {rightVal}
                    </text>
                  </g>
                );
              })}

              {/* Axis Titles */}
              <text x={padL} y={13} fontSize="10" fontWeight="600" fill="#98A2B3" letterSpacing="0.04em">
                UNITS ORDERED
              </text>
              <text x={svgW - padR} y={13} fontSize="10" fontWeight="600" fill="#3769D6" textAnchor="end" letterSpacing="0.04em">
                UNITS RETURNED
              </text>

              {/* Bars for Units Ordered (Jan 2026 stays 0 height when unitsOrdered == 0) */}
              {monthlyTrends.map((m, idx) => {
                const cx = padL + idx * slotW + slotW / 2;
                const barH = m.unitsOrdered > 0 ? (m.unitsOrdered / maxOrdAxis) * plotH : 0;
                const barY = padT + plotH - barH;
                const isHovered = hoveredMonthIdx === idx;
                return (
                  <g
                    key={m.monthYm}
                    onMouseEnter={() => setHoveredMonthIdx(idx)}
                    onMouseLeave={() => setHoveredMonthIdx(null)}
                    style={{ cursor: 'pointer' }}
                  >
                    <rect
                      x={padL + idx * slotW}
                      y={padT}
                      width={slotW}
                      height={plotH}
                      fill={isHovered ? '#EAF1FF' : 'transparent'}
                      opacity={0.55}
                    />
                    {isHovered && (
                      <line
                        x1={cx}
                        y1={padT}
                        x2={cx}
                        y2={padT + plotH}
                        stroke="#C9DCFF"
                        strokeDasharray="3 3"
                      />
                    )}
                    {barH > 0 && (
                      <rect
                        x={cx - barW / 2}
                        y={barY}
                        width={barW}
                        height={barH}
                        rx={4}
                        fill={isHovered ? '#B7C7DF' : '#DCE4F0'}
                      />
                    )}
                    <text
                      x={cx}
                      y={svgH - 16}
                      textAnchor="middle"
                      fontSize="11"
                      fontWeight={isHovered || m.monthYm === '2026-01' ? '600' : '400'}
                      fill={m.monthYm === '2026-01' ? '#C58A27' : isHovered ? '#172033' : '#667085'}
                    >
                      {formatMonthShort(m.monthYm)}
                    </text>
                  </g>
                );
              })}

              {/* Line + Markers for Units Returned */}
              {retLinePath && (
                <path
                  d={retLinePath}
                  fill="none"
                  stroke="#3769D6"
                  strokeWidth={2.4}
                  strokeLinejoin="round"
                  strokeLinecap="round"
                  pointerEvents="none"
                />
              )}
              {retPoints.map(({ cx, cy, m }, idx) => {
                const isHovered = hoveredMonthIdx === idx;
                const isSpillover = m.unitsOrdered === 0;
                return (
                  <g key={m.monthYm} pointerEvents="none">
                    <circle
                      cx={cx}
                      cy={cy}
                      r={isHovered ? 5.5 : 4}
                      fill={isSpillover ? '#D49A43' : '#3769D6'}
                      stroke="#FFFFFF"
                      strokeWidth={2}
                    />
                    <text
                      x={cx}
                      y={cy - 10}
                      textAnchor="middle"
                      fontSize="10.5"
                      fontWeight="600"
                      fill={isSpillover ? '#C58A27' : '#233B65'}
                    >
                      {m.unitsReturned}
                    </text>
                  </g>
                );
              })}
            </svg>
          </div>

          {/* Interactive Hover Readout / Spillover Note Bar */}
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              flexWrap: 'wrap',
              gap: '12px',
              padding: '10px 14px',
              borderRadius: '8px',
              backgroundColor: 'var(--surface-hover)',
              border: '1px solid var(--border)',
              fontSize: '12.5px',
            }}
          >
            {hoveredMonth ? (
              <div style={{ display: 'flex', alignItems: 'center', gap: '18px', flexWrap: 'wrap' }}>
                <span className="badge badge-primary mono" style={{ fontWeight: 600 }}>
                  {hoveredMonth.monthYm}
                </span>
                <span>
                  Orders: <strong className="num">{formatInt(hoveredMonth.ordersPlaced)}</strong>
                </span>
                <span>
                  Units Ordered: <strong className="num">{formatInt(hoveredMonth.unitsOrdered)}</strong>
                </span>
                <span>
                  Units Returned:{' '}
                  <strong className="num" style={{ color: 'var(--primary)' }}>
                    {formatInt(hoveredMonth.unitsReturned)}
                  </strong>{' '}
                  <span className="muted-text">({hoveredMonth.returnEvents} events)</span>
                </span>
                <span>
                  Return Ratio:{' '}
                  <strong className="num">
                    {hoveredMonth.monthlyReturnToOrderRatioPct !== null
                      ? `${hoveredMonth.monthlyReturnToOrderRatioPct.toFixed(2)}%`
                      : 'N/A (0 orders placed)'}
                  </strong>
                </span>
                <span>
                  Refunds: <strong className="num">{formatUsd(hoveredMonth.refundAmountUsd)}</strong>
                </span>
              </div>
            ) : (
              <span className="secondary-text">
                Hover any month column to inspect monthly order volume, returned units, return-to-order ratio, and refunds.
              </span>
            )}

            {jan2026Entry && jan2026Entry.unitsOrdered === 0 && (
              <span className="badge badge-warning">
                Jan 2026: {jan2026Entry.unitsReturned} spillover returns · 0 orders placed
              </span>
            )}
          </div>
        </div>
      </div>

      {/* ROW: CATEGORY RETURN RATE + TOP 5 RETURN REASONS */}
      <div className="returns-split-grid">
        {/* Category Return Rate */}
        <div className="card">
          <div className="card-header">
            <span className="card-title">Category Return Rate (Quantity-Weighted)</span>
            <span className="small-label">{categories.length} categories</span>
          </div>
          <div className="card-body" style={{ display: 'flex', flexDirection: 'column', gap: '15px' }}>
            {categories.map((cat, idx) => {
              const barPct = Math.max(4, (cat.quantityReturnRatePct / maxCatRate) * 100);
              const isLeader = idx === 0;
              return (
                <div key={cat.category} style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: '8px' }}>
                    <span style={{ fontSize: '13px', fontWeight: 500, color: 'var(--text-primary)' }}>
                      {cat.category}
                    </span>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                      <span className="muted-text num" style={{ fontSize: '11.5px' }}>
                        {formatInt(cat.totalQuantityReturned)} / {formatInt(cat.totalQuantityOrdered)} units
                      </span>
                      <span
                        className="num"
                        style={{
                          fontSize: '13px',
                          fontWeight: 600,
                          color: isLeader ? 'var(--primary)' : 'var(--text-primary)',
                          minWidth: '50px',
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
                      backgroundColor: 'var(--surface-subtle)',
                      overflow: 'hidden',
                    }}
                  >
                    <div
                      style={{
                        width: `${barPct.toFixed(1)}%`,
                        height: '100%',
                        backgroundColor: isLeader ? 'var(--chart-blue)' : 'var(--chart-slate)',
                        borderRadius: '999px',
                      }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Top 5 Return Reasons */}
        <div className="card">
          <div className="card-header">
            <span className="card-title">Top 5 Return Reasons</span>
            <span className="small-label">By returned units</span>
          </div>
          <div className="card-body" style={{ display: 'flex', flexDirection: 'column', gap: '15px' }}>
            {topReasons.map((reason) => {
              const barPct = Math.max(4, (reason.totalUnitsReturned / maxReasonUnits) * 100);
              const isFirst = reason.rank === 1;
              return (
                <div key={reason.returnReason} style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: '8px' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', minWidth: 0 }}>
                      <span className={`badge num ${isFirst ? 'badge-primary' : 'badge-neutral'}`}>
                        #{reason.rank}
                      </span>
                      <span
                        style={{
                          fontSize: '13px',
                          fontWeight: isFirst ? 600 : 500,
                          color: 'var(--text-primary)',
                          overflow: 'hidden',
                          textOverflow: 'ellipsis',
                          whiteSpace: 'nowrap',
                        }}
                        title={reason.returnReason}
                      >
                        {reason.returnReason}
                      </span>
                    </div>

                    <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexShrink: 0 }}>
                      <span className="muted-text num" style={{ fontSize: '11.5px' }}>
                        {reason.totalUnitsReturned} units ({reason.returnEventCount} events)
                      </span>
                      <span
                        className="num"
                        style={{
                          fontSize: '13px',
                          fontWeight: 600,
                          color: 'var(--text-primary)',
                          minWidth: '50px',
                          textAlign: 'right',
                        }}
                      >
                        {formatPct(reason.shareOfReturnedUnitsPct)}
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
                        width: `${barPct.toFixed(1)}%`,
                        height: '100%',
                        backgroundColor: isFirst ? 'var(--chart-blue)' : 'var(--chart-teal)',
                        opacity: isFirst ? 1 : 0.78,
                        borderRadius: '999px',
                      }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* ROW: BENCHMARK PRODUCT HIGHLIGHTS + RETURN STATUS DONUT */}
      <div className="returns-split-grid-wide">
        <div className="card">
          <div className="card-header" style={{ flexWrap: 'wrap', gap: '8px' }}>
            <span className="card-title">Benchmark Product Highlights</span>
            <span className="small-label">5 verified cohort SKUs</span>
          </div>
          <div className="table-container">
            <table className="enterprise-table">
              <thead>
                <tr>
                  <th>SKU</th>
                  <th>Product Name</th>
                  <th style={{ textAlign: 'right' }}>Units Ordered</th>
                  <th style={{ textAlign: 'right' }}>Units Returned</th>
                  <th style={{ textAlign: 'right' }}>Return Rate</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {benchmarks.map((prod) => {
                  const isHighest = prod.quantityReturnRatePct === highestBenchmarkRate && highestBenchmarkRate > 0;
                  return (
                    <tr key={prod.productId}>
                      <td className="mono" style={{ fontWeight: 500, color: 'var(--text-secondary)' }}>
                        {prod.productId}
                      </td>
                      <td>
                        <div style={{ fontWeight: 500, color: 'var(--text-primary)' }}>{prod.productName}</div>
                        <div className="muted-text" style={{ fontSize: '11.5px' }}>{prod.category}</div>
                      </td>
                      <td className="num" style={{ textAlign: 'right' }}>{formatInt(prod.totalQuantityOrdered)}</td>
                      <td className="num" style={{ textAlign: 'right' }}>{formatInt(prod.totalQuantityReturned)}</td>
                      <td
                        className="num"
                        style={{
                          textAlign: 'right',
                          fontWeight: 600,
                          color: isHighest
                            ? 'var(--danger)'
                            : prod.quantityReturnRatePct >= 10
                              ? 'var(--warning)'
                              : 'var(--text-primary)',
                        }}
                      >
                        {formatPct(prod.quantityReturnRatePct)}
                      </td>
                      <td>
                        {isHighest ? (
                          <span className="badge badge-danger">HIGHEST RETURN</span>
                        ) : prod.quantityReturnRatePct >= 10 ? (
                          <span className="badge badge-warning">ELEVATED</span>
                        ) : (
                          <span className="badge badge-success">NOMINAL</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>

        {/* Return Status Distribution */}
        <div className="card">
          <div className="card-header">
            <span className="card-title">Return Status Distribution</span>
            <span className="small-label">{formatInt(totalStatusEvents)} valid returns</span>
          </div>
          <div
            className="card-body"
            style={{
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '20px',
            }}
          >
            <svg
              width="176"
              height="176"
              viewBox="0 0 176 176"
              role="img"
              aria-label={`Return Status Donut Chart totaling ${totalStatusEvents} valid returns`}
            >
              <circle
                cx="88"
                cy="88"
                r={donutRadius}
                fill="none"
                stroke="#F1F4F8"
                strokeWidth={donutStroke}
              />
              {donutSegments.map((seg) => (
                <circle
                  key={seg.returnStatus}
                  cx="88"
                  cy="88"
                  r={donutRadius}
                  fill="none"
                  stroke={seg.color}
                  strokeWidth={donutStroke}
                  strokeDasharray={seg.dashArray}
                  strokeDashoffset={seg.dashOffset}
                  transform="rotate(-90 88 88)"
                />
              ))}
              <text
                x="88"
                y="84"
                textAnchor="middle"
                fontSize="24"
                fontWeight="600"
                fill="#172033"
                fontFamily="var(--font-sans)"
              >
                {formatInt(totalStatusEvents)}
              </text>
              <text
                x="88"
                y="102"
                textAnchor="middle"
                fontSize="10"
                fontWeight="500"
                fill="#667085"
                letterSpacing="0.06em"
              >
                VALID RETURNS
              </text>
            </svg>

            <div style={{ width: '100%', display: 'flex', flexDirection: 'column', gap: '8px' }}>
              {donutSegments.map((seg) => (
                <div
                  key={seg.returnStatus}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    padding: '9px 12px',
                    borderRadius: '8px',
                    backgroundColor: 'var(--surface-hover)',
                    border: '1px solid var(--border)',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <span
                      style={{
                        width: '9px',
                        height: '9px',
                        borderRadius: '50%',
                        backgroundColor: seg.color,
                        flexShrink: 0,
                      }}
                    />
                    <span style={{ fontSize: '13px', fontWeight: 500, color: 'var(--text-primary)' }}>
                      {seg.returnStatus}
                    </span>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                    <span className="num" style={{ fontSize: '13px', fontWeight: 600, color: 'var(--text-primary)' }}>
                      {formatInt(seg.returnEvents)}
                    </span>
                    <span className="num muted-text" style={{ fontSize: '12px', minWidth: '50px', textAlign: 'right' }}>
                      {formatPct(seg.shareOfEventsPct)}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
