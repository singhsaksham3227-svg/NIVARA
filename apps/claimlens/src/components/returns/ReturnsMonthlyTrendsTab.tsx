// =============================================================================
// Nivara Returns & Refunds — Stage 7 Redesign: Monthly Trends Analysis Tab
// Clean dual-series time-series experience, restrained palette, interactive
// hover/pin readout, explicit Jan 2026 spillover handling, and null-safe ledger.
// =============================================================================

import React from 'react';
import { Calendar, DollarSign, TrendingUp } from 'lucide-react';
import { returnsAnalyticsService } from '../../services/returnsAnalyticsService';
import type { MonthlyReturnTrend, RetailGlobalKPIs } from '../../types/returns';
import {
  ReturnsEmptyCard,
  ReturnsErrorBanner,
  ReturnsLoadingCard,
  SortableThButton,
  formatInt,
  formatMonthShort,
  formatPct,
  formatPctOrNa,
  formatSignedUsd,
  formatUsd,
} from './returnsShared';

interface MonthlyTabState {
  kpis: RetailGlobalKPIs;
  trends: MonthlyReturnTrend[];
}

type MonthlySortField =
  | 'monthYm'
  | 'ordersPlaced'
  | 'unitsOrdered'
  | 'unitsReturned'
  | 'monthlyReturnToOrderRatioPct'
  | 'returnEvents'
  | 'grossSalesUsd'
  | 'refundAmountUsd'
  | 'refundPctOfSales'
  | 'momRefundChangeUsd'
  | 'cumulativeRefundRunningUsd';

export const ReturnsMonthlyTrendsTab: React.FC = () => {
  const [data, setData] = React.useState<MonthlyTabState | null>(null);
  const [loading, setLoading] = React.useState<boolean>(true);
  const [error, setError] = React.useState<string | null>(null);

  const [hoveredIdx, setHoveredIdx] = React.useState<number | null>(null);
  const [pinnedIdx, setPinnedIdx] = React.useState<number | null>(null);
  const [sortField, setSortField] = React.useState<MonthlySortField>('monthYm');
  const [sortAsc, setSortAsc] = React.useState<boolean>(true);

  React.useEffect(() => {
    let mounted = true;
    setLoading(true);
    setError(null);

    Promise.all([
      returnsAnalyticsService.getGlobalKPIs(),
      returnsAnalyticsService.getMonthlyTrends(),
    ])
      .then(([kpis, trends]) => {
        if (!mounted) return;
        const chronological = [...trends].sort((a, b) => a.monthYm.localeCompare(b.monthYm));
        setData({ kpis, trends: chronological });
        setLoading(false);
      })
      .catch((err: unknown) => {
        if (!mounted) return;
        setError(err instanceof Error ? err.message : 'Unable to load Monthly Trends data.');
        setLoading(false);
      });

    return () => {
      mounted = false;
    };
  }, []);

  if (loading) {
    return (
      <ReturnsLoadingCard
        title="Loading Monthly Trends Analysis"
        subtitle="Retrieving chronological order, return, and refund series..."
      />
    );
  }

  if (error) {
    return <ReturnsErrorBanner message={error} />;
  }

  if (!data || data.trends.length === 0) {
    return (
      <ReturnsEmptyCard
        title="No Monthly Trend Data Available"
        subtitle="The verified returns data provider returned zero monthly trend records."
      />
    );
  }

  const { kpis, trends } = data;

  const totalReturnEvents = trends.reduce((sum, m) => sum + m.returnEvents, 0);
  const totalMonthlyUnitsOrdered = trends.reduce((sum, m) => sum + m.unitsOrdered, 0);
  const totalMonthlyUnitsReturned = trends.reduce((sum, m) => sum + m.unitsReturned, 0);
  const totalMonthlyRefunds = trends.reduce((sum, m) => sum + m.refundAmountUsd, 0);

  const spilloverMonths = trends.filter((m) => m.unitsOrdered === 0 && m.unitsReturned > 0);
  const jan2026 = trends.find((m) => m.monthYm === '2026-01') ?? null;

  const validRatioMonths = trends.filter(
    (m): m is MonthlyReturnTrend & { monthlyReturnToOrderRatioPct: number } =>
      typeof m.monthlyReturnToOrderRatioPct === 'number' && Number.isFinite(m.monthlyReturnToOrderRatioPct)
  );
  const highestValidRatioMonth =
    validRatioMonths.length > 0
      ? validRatioMonths.reduce((best, m) =>
          m.monthlyReturnToOrderRatioPct > best.monthlyReturnToOrderRatioPct ? m : best
        )
      : null;
  const lowestValidRatioMonth =
    validRatioMonths.length > 0
      ? validRatioMonths.reduce((best, m) =>
          m.monthlyReturnToOrderRatioPct < best.monthlyReturnToOrderRatioPct ? m : best
        )
      : null;

  const highestReturnVolumeMonth = trends.reduce((best, m) =>
    m.unitsReturned > best.unitsReturned ? m : best
  );
  const highestRefundMonth = trends.reduce((best, m) =>
    m.refundAmountUsd > best.refundAmountUsd ? m : best
  );

  const validMomMonths = trends.filter(
    (m): m is MonthlyReturnTrend & { momRefundChangeUsd: number } =>
      typeof m.momRefundChangeUsd === 'number' && Number.isFinite(m.momRefundChangeUsd)
  );
  const largestMomIncrease =
    validMomMonths.length > 0
      ? validMomMonths.reduce((best, m) => (m.momRefundChangeUsd > best.momRefundChangeUsd ? m : best))
      : null;
  const largestMomDecrease =
    validMomMonths.length > 0
      ? validMomMonths.reduce((best, m) => (m.momRefundChangeUsd < best.momRefundChangeUsd ? m : best))
      : null;

  const activeIdx = pinnedIdx !== null ? pinnedIdx : hoveredIdx;
  const activeMonth = activeIdx !== null ? trends[activeIdx] ?? null : null;

  // Chart geometry
  const svgW = 860;
  const svgH = 290;
  const padL = 56;
  const padR = 50;
  const padT = 26;
  const padB = 42;
  const plotW = svgW - padL - padR;
  const plotH = svgH - padT - padB;

  const maxOrdAxis = Math.ceil(Math.max(...trends.map((m) => m.unitsOrdered), 1) / 300) * 300;
  const maxRetAxis = Math.ceil(Math.max(...trends.map((m) => m.unitsReturned), 1) / 20) * 20;
  const slotW = plotW / trends.length;
  const subBarW = Math.min(18, Math.max(10, slotW * 0.28));

  const ratioH = 230;
  const ratioPlotH = ratioH - padT - padB;
  const maxRatioAxis = Math.max(
    12,
    Math.ceil(Math.max(...validRatioMonths.map((m) => m.monthlyReturnToOrderRatioPct), 1) / 2) * 2
  );
  const validRatioPoints = trends
    .map((m, idx) => {
      if (m.monthlyReturnToOrderRatioPct === null) return null;
      const cx = padL + idx * slotW + slotW / 2;
      const cy = padT + ratioPlotH - (m.monthlyReturnToOrderRatioPct / maxRatioAxis) * ratioPlotH;
      return { cx, cy, m, idx };
    })
    .filter((pt): pt is { cx: number; cy: number; m: MonthlyReturnTrend; idx: number } => pt !== null);

  const ratioPath = validRatioPoints
    .map((pt, i) => `${i === 0 ? 'M' : 'L'} ${pt.cx.toFixed(1)} ${pt.cy.toFixed(1)}`)
    .join(' ');
  const overallRefY =
    padT + ratioPlotH - (kpis.overallQuantityReturnRatePct / maxRatioAxis) * ratioPlotH;

  const refSvgH = 240;
  const refPlotH = refSvgH - padT - padB;
  const maxMonthlyRefundAxis =
    Math.ceil(Math.max(...trends.map((m) => m.refundAmountUsd), 1) / 4000) * 4000;
  const maxCumRefundAxis =
    Math.ceil(Math.max(...trends.map((m) => m.cumulativeRefundRunningUsd), 1) / 30000) * 30000;

  const cumLinePoints = trends.map((m, idx) => {
    const cx = padL + idx * slotW + slotW / 2;
    const cy = padT + refPlotH - (m.cumulativeRefundRunningUsd / maxCumRefundAxis) * refPlotH;
    return { cx, cy, m };
  });
  const cumLinePath = cumLinePoints
    .map((pt, i) => `${i === 0 ? 'M' : 'L'} ${pt.cx.toFixed(1)} ${pt.cy.toFixed(1)}`)
    .join(' ');

  const enrichedTrends = trends.map((m) => ({
    ...m,
    refundPctOfSales:
      m.grossSalesUsd > 0 ? Number(((m.refundAmountUsd / m.grossSalesUsd) * 100).toFixed(2)) : null,
  }));

  const handleSort = (field: MonthlySortField) => {
    if (sortField === field) {
      setSortAsc(!sortAsc);
    } else {
      setSortField(field);
      setSortAsc(field === 'monthYm');
    }
  };

  const sortedTableRows = [...enrichedTrends].sort((a, b) => {
    if (sortField === 'monthYm') {
      const cmp = a.monthYm.localeCompare(b.monthYm);
      return sortAsc ? cmp : -cmp;
    }
    const valA = a[sortField];
    const valB = b[sortField];
    const aNull = valA === null || valA === undefined || !Number.isFinite(valA);
    const bNull = valB === null || valB === undefined || !Number.isFinite(valB);
    if (aNull && bNull) return a.monthYm.localeCompare(b.monthYm);
    if (aNull) return 1;
    if (bNull) return -1;
    const cmp = (valA as number) - (valB as number);
    if (cmp !== 0) return sortAsc ? cmp : -cmp;
    return a.monthYm.localeCompare(b.monthYm);
  });

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '22px', minWidth: 0 }}>
      {/* MONTHLY KPI SUMMARY */}
      <div className="kpi-grid kpi-grid-3">
        <div className="kpi-card">
          <div className="kpi-title">Total Months Analyzed</div>
          <div className="kpi-value num">{formatInt(trends.length)}</div>
          <div className="kpi-subtitle">
            {trends[0].monthYm} to {trends[trends.length - 1].monthYm} ({spilloverMonths.length} spillover month)
          </div>
        </div>

        <div className="kpi-card">
          <div className="kpi-title">Total Units Ordered</div>
          <div className="kpi-value num">{formatInt(totalMonthlyUnitsOrdered)}</div>
          <div className="kpi-subtitle">Grouped by order date ({formatInt(kpis.totalOrders)} orders)</div>
        </div>

        <div className="kpi-card">
          <div className="kpi-title">Total Units Returned</div>
          <div className="kpi-value num">{formatInt(totalMonthlyUnitsReturned)}</div>
          <div className="kpi-subtitle">Grouped by return date (incl. spillover)</div>
        </div>

        <div className="kpi-card">
          <div className="kpi-title">Overall Quantity Return Rate</div>
          <div className="kpi-value num" style={{ color: 'var(--primary)' }}>
            {formatPct(kpis.overallQuantityReturnRatePct)}
          </div>
          <div className="kpi-subtitle">Period-wide rate (order incidence: {formatPct(kpis.orderReturnIncidencePct)})</div>
        </div>

        <div className="kpi-card">
          <div className="kpi-title">Total Return Events</div>
          <div className="kpi-value num">{formatInt(totalReturnEvents)}</div>
          <div className="kpi-subtitle">Distinct validated return transactions</div>
        </div>

        <div className="kpi-card">
          <div className="kpi-title">Total Refund Amount</div>
          <div className="kpi-value num" style={{ color: 'var(--navy)' }}>
            {formatUsd(totalMonthlyRefunds)}
          </div>
          <div className="kpi-subtitle">{formatPct(kpis.overallRefundRatePct)} of total gross sales</div>
        </div>
      </div>

      {/* DUAL-SERIES MONTHLY BAR CHART */}
      <div className="card" style={{ minWidth: 0 }}>
        <div className="card-header" style={{ flexWrap: 'wrap', gap: '12px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <Calendar size={16} color="var(--primary)" />
            <span className="card-title">Monthly Units Ordered vs. Units Returned (2025-01 – 2026-01)</span>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '14px', flexWrap: 'wrap', fontSize: '12px' }}>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', color: 'var(--text-secondary)' }}>
              <span style={{ width: '10px', height: '10px', borderRadius: '2px', backgroundColor: '#DCE4F0' }} />
              Units Ordered (Left Axis)
            </span>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', color: 'var(--text-secondary)' }}>
              <span style={{ width: '10px', height: '10px', borderRadius: '2px', backgroundColor: '#3769D6' }} />
              Units Returned (Right Axis)
            </span>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', color: 'var(--warning)' }}>
              <span style={{ width: '10px', height: '10px', borderRadius: '2px', backgroundColor: '#D49A43' }} />
              Spillover Only (0 Orders)
            </span>
          </div>
        </div>

        <div className="card-body" style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
          <div style={{ width: '100%', overflowX: 'auto' }}>
            <svg
              viewBox={`0 0 ${svgW} ${svgH}`}
              role="img"
              aria-label="Dual-series monthly bar chart showing Units Ordered and Units Returned from Jan 2025 to Jan 2026"
              style={{ width: '100%', minWidth: '620px', height: 'auto', display: 'block' }}
            >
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
                    <text x={padL - 8} y={y + 4} textAnchor="end" fontSize="11" fill="#98A2B3" fontFamily="var(--font-sans)">
                      {formatInt(leftVal)}
                    </text>
                    <text x={svgW - padR + 8} y={y + 4} textAnchor="start" fontSize="11" fill="#3769D6" fontFamily="var(--font-sans)">
                      {rightVal}
                    </text>
                  </g>
                );
              })}

              <text x={padL} y={13} fontSize="10" fontWeight="600" fill="#98A2B3" letterSpacing="0.04em">
                UNITS ORDERED (BY ORDER DATE)
              </text>
              <text x={svgW - padR} y={13} fontSize="10" fontWeight="600" fill="#3769D6" textAnchor="end" letterSpacing="0.04em">
                UNITS RETURNED (BY RETURN DATE)
              </text>

              {trends.map((m, idx) => {
                const slotStart = padL + idx * slotW;
                const cx = slotStart + slotW / 2;
                const isSelected = activeIdx === idx;
                const isSpillover = m.unitsOrdered === 0 && m.unitsReturned > 0;

                const ordBarH = m.unitsOrdered > 0 ? (m.unitsOrdered / maxOrdAxis) * plotH : 0;
                const ordBarY = padT + plotH - ordBarH;

                const retBarH = m.unitsReturned > 0 ? (m.unitsReturned / maxRetAxis) * plotH : 0;
                const retBarY = padT + plotH - retBarH;

                const ordX = cx - subBarW - 1.5;
                const retX = cx + 1.5;

                return (
                  <g
                    key={m.monthYm}
                    onMouseEnter={() => setHoveredIdx(idx)}
                    onMouseLeave={() => setHoveredIdx(null)}
                    onClick={() => setPinnedIdx(pinnedIdx === idx ? null : idx)}
                    style={{ cursor: 'pointer' }}
                  >
                    <rect
                      x={slotStart}
                      y={padT}
                      width={slotW}
                      height={plotH}
                      fill={
                        isSelected
                          ? 'rgba(55, 105, 214, 0.08)'
                          : isSpillover
                            ? 'rgba(212, 154, 67, 0.08)'
                            : 'transparent'
                      }
                    />
                    {ordBarH > 0 && (
                      <rect
                        x={ordX}
                        y={ordBarY}
                        width={subBarW}
                        height={ordBarH}
                        rx={3}
                        fill={isSelected ? '#B7C7DF' : '#DCE4F0'}
                      />
                    )}
                    {retBarH > 0 && (
                      <rect
                        x={retX}
                        y={retBarY}
                        width={subBarW}
                        height={retBarH}
                        rx={3}
                        fill={isSpillover ? '#D49A43' : isSelected ? '#233B65' : '#3769D6'}
                      />
                    )}
                    <text
                      x={retX + subBarW / 2}
                      y={retBarY - 6}
                      textAnchor="middle"
                      fontSize="10"
                      fontWeight="600"
                      fill={isSpillover ? '#C58A27' : '#233B65'}
                    >
                      {m.unitsReturned}
                    </text>
                    <text
                      x={cx}
                      y={svgH - 16}
                      textAnchor="middle"
                      fontSize="10.5"
                      fontWeight={isSelected || isSpillover ? '600' : '400'}
                      fill={isSpillover ? '#C58A27' : isSelected ? '#172033' : '#667085'}
                    >
                      {formatMonthShort(m.monthYm)}
                    </text>
                  </g>
                );
              })}
            </svg>
          </div>

          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              flexWrap: 'wrap',
              gap: '12px',
              padding: '11px 14px',
              borderRadius: '8px',
              backgroundColor: 'var(--surface-hover)',
              border: '1px solid var(--border)',
              fontSize: '12.5px',
            }}
          >
            {activeMonth ? (
              <div style={{ display: 'flex', alignItems: 'center', gap: '16px', flexWrap: 'wrap' }}>
                <span className="badge badge-primary mono" style={{ fontWeight: 600 }}>
                  {activeMonth.monthYm}
                  {pinnedIdx !== null ? ' (PINNED)' : ''}
                </span>
                <span>
                  Orders: <strong className="num">{formatInt(activeMonth.ordersPlaced)}</strong>
                </span>
                <span>
                  Ordered: <strong className="num">{formatInt(activeMonth.unitsOrdered)}</strong>
                </span>
                <span>
                  Returned:{' '}
                  <strong className="num" style={{ color: 'var(--primary)' }}>
                    {formatInt(activeMonth.unitsReturned)}
                  </strong>{' '}
                  <span className="muted-text">({formatInt(activeMonth.returnEvents)} events)</span>
                </span>
                <span>
                  Return Ratio:{' '}
                  <strong className="num">
                    {activeMonth.monthlyReturnToOrderRatioPct !== null
                      ? `${activeMonth.monthlyReturnToOrderRatioPct.toFixed(2)}%`
                      : 'N/A (0 orders placed)'}
                  </strong>
                </span>
                <span>
                  Refunds: <strong className="num">{formatUsd(activeMonth.refundAmountUsd)}</strong>
                </span>
              </div>
            ) : (
              <span className="secondary-text">
                Hover or click any month column to inspect monthly order units, returned units, return-to-order ratio, and refunds.
              </span>
            )}

            {jan2026 && (
              <span className="badge badge-warning">
                Spillover Period (2026-01): {formatInt(jan2026.unitsReturned)} returned ·{' '}
                {formatInt(jan2026.unitsOrdered)} ordered · Ratio: N/A
              </span>
            )}
          </div>
        </div>
      </div>

      {/* RATIO TREND + MONTHLY REFUNDS */}
      <div className="returns-split-grid">
        <div className="card" style={{ minWidth: 0 }}>
          <div className="card-header" style={{ flexWrap: 'wrap', gap: '8px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <TrendingUp size={16} color="var(--primary)" />
              <span className="card-title">Monthly Return-to-Order Ratio Trend</span>
            </div>
            <span className="small-label">Jan 2026 omitted from line (N/A)</span>
          </div>

          <div className="card-body" style={{ display: 'flex', flexDirection: 'column', gap: '12px', minWidth: 0 }}>
            <div style={{ width: '100%', overflowX: 'auto' }}>
              <svg
                viewBox={`0 0 ${svgW} ${ratioH}`}
                role="img"
                aria-label="Monthly return-to-order ratio trend from Jan 2025 to Dec 2025 with Jan 2026 marked N/A"
                style={{ width: '100%', minWidth: '500px', height: 'auto', display: 'block' }}
              >
                {[0, 0.25, 0.5, 0.75, 1].map((frac) => {
                  const y = padT + ratioPlotH - frac * ratioPlotH;
                  const val = (maxRatioAxis * frac).toFixed(0);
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
                      <text x={padL - 8} y={y + 4} textAnchor="end" fontSize="11" fill="#98A2B3" fontFamily="var(--font-sans)">
                        {val}%
                      </text>
                    </g>
                  );
                })}

                <line x1={padL} y1={overallRefY} x2={svgW - padR} y2={overallRefY} stroke="#98A2B3" strokeDasharray="5 4" />
                <text x={svgW - padR} y={overallRefY - 6} textAnchor="end" fontSize="10" fill="#667085">
                  Overall Period Rate ({kpis.overallQuantityReturnRatePct.toFixed(2)}%)
                </text>

                {ratioPath && (
                  <path d={ratioPath} fill="none" stroke="#3769D6" strokeWidth={2.4} strokeLinejoin="round" strokeLinecap="round" />
                )}

                {validRatioPoints.map(({ cx, cy, m }) => (
                  <g key={m.monthYm}>
                    <circle cx={cx} cy={cy} r={4} fill="#3769D6" stroke="#FFFFFF" strokeWidth={2} />
                    <text x={cx} y={cy - 10} textAnchor="middle" fontSize="9.5" fontWeight="600" fill="#233B65">
                      {m.monthlyReturnToOrderRatioPct?.toFixed(1)}%
                    </text>
                  </g>
                ))}

                {trends.map((m, idx) => {
                  const cx = padL + idx * slotW + slotW / 2;
                  const isNullRatio = m.monthlyReturnToOrderRatioPct === null;
                  return (
                    <g key={m.monthYm}>
                      {isNullRatio && (
                        <text x={cx} y={padT + ratioPlotH - 12} textAnchor="middle" fontSize="10" fontWeight="600" fill="#C58A27">
                          N/A
                        </text>
                      )}
                      <text
                        x={cx}
                        y={ratioH - 16}
                        textAnchor="middle"
                        fontSize="10"
                        fontWeight={isNullRatio ? '600' : '400'}
                        fill={isNullRatio ? '#C58A27' : '#667085'}
                      >
                        {formatMonthShort(m.monthYm)}
                      </text>
                    </g>
                  );
                })}
              </svg>
            </div>

            <div className="muted-text" style={{ fontSize: '12px', lineHeight: 1.55 }}>
              Monthly Return-to-Order Ratio compares units returned in a calendar month against units ordered in that same
              month (distinct from order return incidence of <span className="num">{formatPct(kpis.orderReturnIncidencePct)}</span>).
            </div>
          </div>
        </div>

        <div className="card" style={{ minWidth: 0 }}>
          <div className="card-header" style={{ flexWrap: 'wrap', gap: '8px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <DollarSign size={16} color="var(--warning)" />
              <span className="card-title">Monthly Refunds &amp; Cumulative Exposure</span>
            </div>
            <span className="small-label">Running total: {formatUsd(totalMonthlyRefunds)}</span>
          </div>

          <div className="card-body" style={{ display: 'flex', flexDirection: 'column', gap: '12px', minWidth: 0 }}>
            <div style={{ width: '100%', overflowX: 'auto' }}>
              <svg
                viewBox={`0 0 ${svgW} ${refSvgH}`}
                role="img"
                aria-label="Monthly refund amount bars and running cumulative refund curve"
                style={{ width: '100%', minWidth: '500px', height: 'auto', display: 'block' }}
              >
                {[0, 0.25, 0.5, 0.75, 1].map((frac) => {
                  const y = padT + refPlotH - frac * refPlotH;
                  const leftUsd = Math.round((maxMonthlyRefundAxis * frac) / 1000);
                  const rightUsd = Math.round((maxCumRefundAxis * frac) / 1000);
                  return (
                    <g key={frac}>
                      <line x1={padL} y1={y} x2={svgW - padR} y2={y} stroke="#E7EBF0" strokeDasharray={frac === 0 ? undefined : '3 3'} />
                      <text x={padL - 8} y={y + 4} textAnchor="end" fontSize="10.5" fill="#C58A27">
                        ${leftUsd}k
                      </text>
                      <text x={svgW - padR + 8} y={y + 4} textAnchor="start" fontSize="10.5" fill="#233B65">
                        ${rightUsd}k
                      </text>
                    </g>
                  );
                })}

                <text x={padL} y={13} fontSize="10" fontWeight="600" fill="#C58A27" letterSpacing="0.04em">
                  MONTHLY REFUNDS ($)
                </text>
                <text x={svgW - padR} y={13} fontSize="10" fontWeight="600" fill="#233B65" textAnchor="end" letterSpacing="0.04em">
                  RUNNING CUMULATIVE ($)
                </text>

                {trends.map((m, idx) => {
                  const cx = padL + idx * slotW + slotW / 2;
                  const barW = Math.min(24, Math.max(12, slotW * 0.44));
                  const barH = (m.refundAmountUsd / maxMonthlyRefundAxis) * refPlotH;
                  const barY = padT + refPlotH - barH;
                  return (
                    <g key={m.monthYm}>
                      <rect x={cx - barW / 2} y={barY} width={barW} height={Math.max(2, barH)} rx={3} fill="#D49A43" opacity={0.85} />
                      <text
                        x={cx}
                        y={refSvgH - 16}
                        textAnchor="middle"
                        fontSize="10"
                        fill={m.monthYm === '2026-01' ? '#C58A27' : '#667085'}
                        fontWeight={m.monthYm === '2026-01' ? '600' : '400'}
                      >
                        {formatMonthShort(m.monthYm)}
                      </text>
                    </g>
                  );
                })}

                {cumLinePath && <path d={cumLinePath} fill="none" stroke="#233B65" strokeWidth={2.2} strokeLinejoin="round" />}
                {cumLinePoints.map(({ cx, cy, m }) => (
                  <circle key={m.monthYm} cx={cx} cy={cy} r={3.5} fill="#233B65" stroke="#FFFFFF" strokeWidth={1.5} />
                ))}
              </svg>
            </div>

            <div className="muted-text" style={{ fontSize: '12px', lineHeight: 1.55 }}>
              Monthly refunds peaked in <strong style={{ color: 'var(--text-primary)' }}>{highestRefundMonth.monthYm}</strong> at{' '}
              <span className="num">{formatUsd(highestRefundMonth.refundAmountUsd)}</span>, while the running cumulative total across all 13 months reconciles to{' '}
              <span className="num">{formatUsd(totalMonthlyRefunds)}</span>.
            </div>
          </div>
        </div>
      </div>

      {/* MONTHLY LEDGER */}
      <div className="card" style={{ minWidth: 0 }}>
        <div className="card-header" style={{ flexWrap: 'wrap', gap: '8px' }}>
          <span className="card-title">Monthly Return &amp; Refund Ledger (All {trends.length} Months)</span>
          <span className="small-label">Chronological by default · click headers to sort</span>
        </div>

        <div className="table-container">
          <table className="enterprise-table">
            <thead>
              <tr>
                <th><SortableThButton label="Month" active={sortField === 'monthYm'} asc={sortAsc} onClick={() => handleSort('monthYm')} /></th>
                <th style={{ textAlign: 'right' }}><SortableThButton label="Units Ordered" active={sortField === 'unitsOrdered'} asc={sortAsc} onClick={() => handleSort('unitsOrdered')} /></th>
                <th style={{ textAlign: 'right' }}><SortableThButton label="Units Returned" active={sortField === 'unitsReturned'} asc={sortAsc} onClick={() => handleSort('unitsReturned')} /></th>
                <th style={{ textAlign: 'right' }}><SortableThButton label="Return Ratio" active={sortField === 'monthlyReturnToOrderRatioPct'} asc={sortAsc} onClick={() => handleSort('monthlyReturnToOrderRatioPct')} /></th>
                <th style={{ textAlign: 'right' }}><SortableThButton label="Return Events" active={sortField === 'returnEvents'} asc={sortAsc} onClick={() => handleSort('returnEvents')} /></th>
                <th style={{ textAlign: 'right' }}><SortableThButton label="Gross Sales" active={sortField === 'grossSalesUsd'} asc={sortAsc} onClick={() => handleSort('grossSalesUsd')} /></th>
                <th style={{ textAlign: 'right' }}><SortableThButton label="Refund Amount" active={sortField === 'refundAmountUsd'} asc={sortAsc} onClick={() => handleSort('refundAmountUsd')} /></th>
                <th style={{ textAlign: 'right' }}><SortableThButton label="Refund % of Sales" active={sortField === 'refundPctOfSales'} asc={sortAsc} onClick={() => handleSort('refundPctOfSales')} /></th>
                <th style={{ textAlign: 'right' }}><SortableThButton label="MoM Refund Change" active={sortField === 'momRefundChangeUsd'} asc={sortAsc} onClick={() => handleSort('momRefundChangeUsd')} /></th>
              </tr>
            </thead>
            <tbody>
              {sortedTableRows.map((m) => {
                const isSpillover = m.unitsOrdered === 0 && m.unitsReturned > 0;
                return (
                  <tr
                    key={m.monthYm}
                    style={{
                      backgroundColor: isSpillover ? 'var(--warning-subtle)' : undefined,
                    }}
                  >
                    <td style={{ whiteSpace: 'nowrap' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                        <span className="mono" style={{ fontWeight: 600 }}>{m.monthYm}</span>
                        {isSpillover && <span className="badge badge-warning">SPILLOVER</span>}
                      </div>
                    </td>
                    <td className="num" style={{ textAlign: 'right' }}>{formatInt(m.unitsOrdered)}</td>
                    <td className="num" style={{ textAlign: 'right', fontWeight: 600 }}>{formatInt(m.unitsReturned)}</td>
                    <td style={{ textAlign: 'right', whiteSpace: 'nowrap' }}>
                      {m.monthlyReturnToOrderRatioPct !== null ? (
                        <span className="badge badge-neutral num">{formatPctOrNa(m.monthlyReturnToOrderRatioPct)}</span>
                      ) : (
                        <span className="badge badge-warning num">N/A</span>
                      )}
                    </td>
                    <td className="num" style={{ textAlign: 'right' }}>{formatInt(m.returnEvents)}</td>
                    <td className="num" style={{ textAlign: 'right' }}>{formatUsd(m.grossSalesUsd)}</td>
                    <td className="num" style={{ textAlign: 'right', fontWeight: 600 }}>{formatUsd(m.refundAmountUsd)}</td>
                    <td className="num" style={{ textAlign: 'right', color: 'var(--text-secondary)' }}>{formatPctOrNa(m.refundPctOfSales)}</td>
                    <td
                      className="num"
                      style={{
                        textAlign: 'right',
                        color:
                          m.momRefundChangeUsd === null
                            ? 'var(--text-muted)'
                            : m.momRefundChangeUsd > 0
                              ? 'var(--danger)'
                              : m.momRefundChangeUsd < 0
                                ? 'var(--success)'
                                : 'var(--text-primary)',
                      }}
                    >
                      {formatSignedUsd(m.momRefundChangeUsd)}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* DATA OBSERVATIONS */}
      <div className="card" style={{ minWidth: 0 }}>
        <div className="card-header">
          <span className="card-title">Monthly Trend Data Observations</span>
          <span className="small-label">Computed dynamically · null ratios excluded from rankings</span>
        </div>
        <div className="card-body" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: '12px' }}>
          {highestValidRatioMonth && lowestValidRatioMonth && (
            <div style={{ padding: '12px 14px', borderRadius: '8px', backgroundColor: 'var(--surface-hover)', border: '1px solid var(--border)', fontSize: '12.5px', color: 'var(--text-secondary)' }}>
              <strong style={{ color: 'var(--text-primary)' }}>Valid Ratio Range (Excl. Spillover):</strong> Highest
              valid monthly return-to-order ratio occurred in{' '}
              <strong className="mono" style={{ color: 'var(--text-primary)' }}>{highestValidRatioMonth.monthYm}</strong>{' '}
              at <span className="num">{formatPctOrNa(highestValidRatioMonth.monthlyReturnToOrderRatioPct)}</span> (
              {formatInt(highestValidRatioMonth.unitsReturned)} returned vs.{' '}
              {formatInt(highestValidRatioMonth.unitsOrdered)} ordered); lowest valid ratio occurred in{' '}
              <strong className="mono" style={{ color: 'var(--text-primary)' }}>{lowestValidRatioMonth.monthYm}</strong>{' '}
              at <span className="num">{formatPctOrNa(lowestValidRatioMonth.monthlyReturnToOrderRatioPct)}</span>.
            </div>
          )}

          <div style={{ padding: '12px 14px', borderRadius: '8px', backgroundColor: 'var(--surface-hover)', border: '1px solid var(--border)', fontSize: '12.5px', color: 'var(--text-secondary)' }}>
            <strong style={{ color: 'var(--text-primary)' }}>Peak Return Volume &amp; Peak Refunds:</strong> Highest
            monthly returned unit volume occurred in{' '}
            <strong className="mono" style={{ color: 'var(--text-primary)' }}>{highestReturnVolumeMonth.monthYm}</strong>{' '}
            (<span className="num">{formatInt(highestReturnVolumeMonth.unitsReturned)}</span> units across{' '}
            <span className="num">{formatInt(highestReturnVolumeMonth.returnEvents)}</span> events), while highest
            monthly refund dollars occurred in{' '}
            <strong className="mono" style={{ color: 'var(--text-primary)' }}>{highestRefundMonth.monthYm}</strong>{' '}
            (<span className="num">{formatUsd(highestRefundMonth.refundAmountUsd)}</span>).
          </div>

          {largestMomIncrease && largestMomDecrease && (
            <div style={{ padding: '12px 14px', borderRadius: '8px', backgroundColor: 'var(--surface-hover)', border: '1px solid var(--border)', fontSize: '12.5px', color: 'var(--text-secondary)' }}>
              <strong style={{ color: 'var(--text-primary)' }}>Month-over-Month Refund Swings:</strong> Largest
              monthly refund increase was observed in{' '}
              <strong className="mono" style={{ color: 'var(--text-primary)' }}>{largestMomIncrease.monthYm}</strong>{' '}
              (<span className="num">{formatSignedUsd(largestMomIncrease.momRefundChangeUsd)}</span>), and largest
              decrease in{' '}
              <strong className="mono" style={{ color: 'var(--text-primary)' }}>{largestMomDecrease.monthYm}</strong>{' '}
              (<span className="num">{formatSignedUsd(largestMomDecrease.momRefundChangeUsd)}</span>).
            </div>
          )}

          {jan2026 && (
            <div style={{ padding: '12px 14px', borderRadius: '8px', backgroundColor: 'var(--surface-hover)', border: '1px solid var(--warning-border)', borderLeft: '3px solid var(--warning)', fontSize: '12.5px', color: 'var(--text-secondary)' }}>
              <strong style={{ color: 'var(--text-primary)' }}>January 2026 Spillover Period:</strong> Recorded{' '}
              <span className="num">{formatInt(jan2026.unitsReturned)}</span> returned units across{' '}
              <span className="num">{formatInt(jan2026.returnEvents)}</span> return events (
              <span className="num">{formatUsd(jan2026.refundAmountUsd)}</span> refunded) with{' '}
              <span className="num">0</span> new orders placed. Monthly return-to-order ratio and refund % of sales
              are preserved as <span className="mono">N/A</span> rather than zero.
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
