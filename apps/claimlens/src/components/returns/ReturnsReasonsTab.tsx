// =============================================================================
// Nivara Returns & Refunds — Stage 6 Redesign: Return Reasons Analysis Tab
// Operational report layout with distinct #1 driver emphasis, ranked ledger,
// Top 5 concentration, harmonious SVG distribution, and Schema Boundary card.
// =============================================================================

import React from 'react';
import { Info, MessageSquareWarning, PieChart } from 'lucide-react';
import { returnsAnalyticsService } from '../../services/returnsAnalyticsService';
import type { ReturnReasonMetric } from '../../types/returns';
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

type ReasonSortField =
  | 'rank'
  | 'returnReason'
  | 'totalUnitsReturned'
  | 'returnEventCount'
  | 'shareOfReturnedUnitsPct'
  | 'shareOfReturnEventsPct'
  | 'totalRefundAmountUsd';

const REASON_PALETTE = [
  CHART_PALETTE[0], // #3769D6
  CHART_PALETTE[1], // #2C9A82
  CHART_PALETTE[2], // #D49A43
  CHART_PALETTE[3], // #8870C9
  CHART_PALETTE[4], // #D56F75
  CHART_PALETTE[5], // #6B91B8
  '#94A3B8',
];

export const ReturnsReasonsTab: React.FC = () => {
  const [reasons, setReasons] = React.useState<ReturnReasonMetric[] | null>(null);
  const [loading, setLoading] = React.useState<boolean>(true);
  const [error, setError] = React.useState<string | null>(null);

  const [sortField, setSortField] = React.useState<ReasonSortField>('totalUnitsReturned');
  const [sortAsc, setSortAsc] = React.useState<boolean>(false);

  React.useEffect(() => {
    let mounted = true;
    setLoading(true);
    setError(null);

    returnsAnalyticsService
      .getReturnReasons()
      .then((rows) => {
        if (!mounted) return;
        const sorted = [...rows].sort(
          (a, b) =>
            b.totalUnitsReturned - a.totalUnitsReturned ||
            b.returnEventCount - a.returnEventCount ||
            a.rank - b.rank
        );
        setReasons(sorted);
        setLoading(false);
      })
      .catch((err: unknown) => {
        if (!mounted) return;
        setError(err instanceof Error ? err.message : 'Unable to load Return Reasons data.');
        setLoading(false);
      });

    return () => {
      mounted = false;
    };
  }, []);

  if (loading) {
    return (
      <ReturnsLoadingCard
        title="Loading Return Reasons Analysis"
        subtitle="Retrieving ranked return reason event and unit breakdowns..."
      />
    );
  }

  if (error) {
    return <ReturnsErrorBanner message={error} />;
  }

  if (!reasons || reasons.length === 0) {
    return (
      <ReturnsEmptyCard
        title="No Return Reason Metrics Available"
        subtitle="The verified returns data provider returned zero return reason records."
      />
    );
  }

  const totalUnitsReturned = reasons.reduce((sum, r) => sum + r.totalUnitsReturned, 0);
  const totalReturnEvents = reasons.reduce((sum, r) => sum + r.returnEventCount, 0);
  const avgUnitsPerEvent = totalReturnEvents > 0 ? totalUnitsReturned / totalReturnEvents : null;

  const highestVolumeReason = reasons.reduce((best, r) =>
    r.totalUnitsReturned > best.totalUnitsReturned ? r : best
  );
  const mostCommonEventReason = reasons.reduce((best, r) =>
    r.returnEventCount > best.returnEventCount ? r : best
  );
  const highestRefundReason = reasons.reduce((best, r) =>
    r.totalRefundAmountUsd > best.totalRefundAmountUsd ? r : best
  );

  const top5Reasons = reasons.filter((r) => r.isTop5).slice(0, 5);
  const top5UnitsSum = top5Reasons.reduce((sum, r) => sum + r.totalUnitsReturned, 0);
  const top5EventsSum = top5Reasons.reduce((sum, r) => sum + r.returnEventCount, 0);
  const top5UnitSharePct = totalUnitsReturned > 0 ? (top5UnitsSum / totalUnitsReturned) * 100 : null;
  const top5EventSharePct = totalReturnEvents > 0 ? (top5EventsSum / totalReturnEvents) * 100 : null;

  const reasonWithHighestUnitsPerEvent = reasons.reduce((best, r) => {
    const ratio = r.returnEventCount > 0 ? r.totalUnitsReturned / r.returnEventCount : 0;
    const bestRatio = best.returnEventCount > 0 ? best.totalUnitsReturned / best.returnEventCount : 0;
    return ratio > bestRatio ? r : best;
  });
  const reasonWithLowestUnitsPerEvent = reasons.reduce((best, r) => {
    const ratio = r.returnEventCount > 0 ? r.totalUnitsReturned / r.returnEventCount : Infinity;
    const bestRatio = best.returnEventCount > 0 ? best.totalUnitsReturned / best.returnEventCount : Infinity;
    return ratio < bestRatio ? r : best;
  });

  const maxUnits = Math.max(...reasons.map((r) => r.totalUnitsReturned), 1);

  const handleSort = (field: ReasonSortField) => {
    if (sortField === field) {
      setSortAsc(!sortAsc);
    } else {
      setSortField(field);
      setSortAsc(field === 'rank' || field === 'returnReason');
    }
  };

  const sortedReasonsTable = [...reasons].sort((a, b) => {
    const cmp =
      sortField === 'returnReason'
        ? a.returnReason.localeCompare(b.returnReason)
        : a[sortField] - b[sortField];
    if (cmp !== 0) return sortAsc ? cmp : -cmp;
    return a.rank - b.rank;
  });

  const donutRadius = 66;
  const donutStroke = 20;
  const donutCircumference = 2 * Math.PI * donutRadius;
  let runningOffset = 0;
  const donutSegments = reasons.map((reason, idx) => {
    const fraction = totalUnitsReturned > 0 ? reason.totalUnitsReturned / totalUnitsReturned : 0;
    const dashLength = fraction * donutCircumference;
    const seg = {
      ...reason,
      color: REASON_PALETTE[idx % REASON_PALETTE.length],
      dashArray: `${Math.max(0, dashLength - 1.2).toFixed(2)} ${(donutCircumference - Math.max(0, dashLength - 1.2)).toFixed(2)}`,
      dashOffset: -runningOffset,
    };
    runningOffset += dashLength;
    return seg;
  });

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '22px' }}>
      {/* RETURN REASON KPI SUMMARY */}
      <div className="kpi-grid kpi-grid-3">
        <div className="kpi-card">
          <div className="kpi-title">Total Return Reasons</div>
          <div className="kpi-value num">{formatInt(reasons.length)}</div>
          <div className="kpi-subtitle">Distinct normalized customer return reasons</div>
        </div>

        <div className="kpi-card">
          <div className="kpi-title">Total Returned Units</div>
          <div className="kpi-value num">{formatInt(totalUnitsReturned)}</div>
          <div className="kpi-subtitle">Sum of valid units returned across all reasons</div>
        </div>

        <div className="kpi-card">
          <div className="kpi-title">Total Return Events</div>
          <div className="kpi-value num">{formatInt(totalReturnEvents)}</div>
          <div className="kpi-subtitle">Distinct validated return transactions</div>
        </div>

        <div className="kpi-card">
          <div className="kpi-title">Most Common Reason (Events)</div>
          <div style={{ fontSize: '18px', fontWeight: 600, lineHeight: 1.25, color: 'var(--primary)' }}>
            {mostCommonEventReason.returnReason}
          </div>
          <div className="kpi-subtitle">
            <span className="num">{formatInt(mostCommonEventReason.returnEventCount)}</span> events (
            <span className="num">{formatPct(mostCommonEventReason.shareOfReturnEventsPct)}</span> of events)
          </div>
        </div>

        <div className="kpi-card">
          <div className="kpi-title">Highest-Volume Reason (Units)</div>
          <div style={{ fontSize: '18px', fontWeight: 600, lineHeight: 1.25, color: 'var(--text-primary)' }}>
            {highestVolumeReason.returnReason}
          </div>
          <div className="kpi-subtitle">
            <span className="num">{formatInt(highestVolumeReason.totalUnitsReturned)}</span> units (
            <span className="num">{formatPct(highestVolumeReason.shareOfReturnedUnitsPct)}</span> of units)
          </div>
        </div>

        <div className="kpi-card">
          <div className="kpi-title">Avg Returned Units / Event</div>
          <div className="kpi-value num">
            {avgUnitsPerEvent !== null ? avgUnitsPerEvent.toFixed(2) : '—'}
          </div>
          <div className="kpi-subtitle">
            {formatInt(totalUnitsReturned)} units across {formatInt(totalReturnEvents)} events
          </div>
        </div>
      </div>

      {/* RANKED ANALYSIS + TABLE */}
      <div className="card">
        <div className="card-header" style={{ flexWrap: 'wrap', gap: '10px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <MessageSquareWarning size={16} color="var(--primary)" />
            <span className="card-title">Return Reason Performance Analysis (All {reasons.length} Reasons)</span>
          </div>
          <span className="badge badge-primary">
            Highest Volume: {highestVolumeReason.returnReason} ({formatInt(highestVolumeReason.totalUnitsReturned)} units)
          </span>
        </div>

        <div className="card-body" style={{ display: 'flex', flexDirection: 'column', gap: '11px', borderBottom: '1px solid var(--border)' }}>
          {reasons.map((r) => {
            const isHighest = r.returnReason === highestVolumeReason.returnReason;
            const widthPct = Math.max(4, (r.totalUnitsReturned / maxUnits) * 100);
            return (
              <div
                key={r.returnReason}
                style={{
                  padding: '11px 14px',
                  borderRadius: '8px',
                  border: '1px solid var(--border)',
                  borderLeft: isHighest ? '3px solid var(--primary)' : '1px solid var(--border)',
                  backgroundColor: isHighest ? 'var(--primary-subtle)' : 'var(--surface-hover)',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '7px',
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                    <span className={`badge num ${isHighest ? 'badge-primary' : 'badge-neutral'}`}>#{r.rank}</span>
                    <span style={{ fontSize: '13px', fontWeight: 600, color: 'var(--text-primary)' }}>
                      {r.returnReason}
                    </span>
                    {isHighest && (
                      <span className="badge badge-primary" style={{ backgroundColor: 'var(--primary)', color: '#FFFFFF', border: 'none', fontSize: '10px' }}>
                        HIGHEST VOLUME
                      </span>
                    )}
                    {r.isTop5 && !isHighest && <span className="badge badge-neutral">TOP 5</span>}
                  </div>

                  <div style={{ display: 'flex', alignItems: 'center', gap: '14px', fontSize: '12px', flexWrap: 'wrap' }}>
                    <span className="secondary-text">
                      Units: <strong className="num">{formatInt(r.totalUnitsReturned)}</strong> (
                      <span className="num">{formatPct(r.shareOfReturnedUnitsPct)}</span>)
                    </span>
                    <span className="secondary-text">
                      Events: <strong className="num">{formatInt(r.returnEventCount)}</strong> (
                      <span className="num">{formatPct(r.shareOfReturnEventsPct)}</span>)
                    </span>
                    <span className="num" style={{ fontWeight: 600, color: 'var(--text-primary)' }}>
                      {formatUsd(r.totalRefundAmountUsd)}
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
                      width: `${widthPct.toFixed(1)}%`,
                      height: '100%',
                      backgroundColor: isHighest ? 'var(--chart-blue)' : r.isTop5 ? 'var(--chart-teal)' : 'var(--chart-slate)',
                      borderRadius: '999px',
                    }}
                  />
                </div>
              </div>
            );
          })}
        </div>

        <div className="table-container">
          <table className="enterprise-table">
            <thead>
              <tr>
                <th>
                  <SortableThButton label="Rank" active={sortField === 'rank'} asc={sortAsc} onClick={() => handleSort('rank')} />
                </th>
                <th>
                  <SortableThButton label="Return Reason" active={sortField === 'returnReason'} asc={sortAsc} onClick={() => handleSort('returnReason')} />
                </th>
                <th style={{ textAlign: 'right' }}>
                  <SortableThButton label="Returned Units" active={sortField === 'totalUnitsReturned'} asc={sortAsc} onClick={() => handleSort('totalUnitsReturned')} />
                </th>
                <th style={{ textAlign: 'right' }}>
                  <SortableThButton label="Return Events" active={sortField === 'returnEventCount'} asc={sortAsc} onClick={() => handleSort('returnEventCount')} />
                </th>
                <th style={{ textAlign: 'right' }}>
                  <SortableThButton label="Unit Share" active={sortField === 'shareOfReturnedUnitsPct'} asc={sortAsc} onClick={() => handleSort('shareOfReturnedUnitsPct')} />
                </th>
                <th style={{ textAlign: 'right' }}>
                  <SortableThButton label="Event Share" active={sortField === 'shareOfReturnEventsPct'} asc={sortAsc} onClick={() => handleSort('shareOfReturnEventsPct')} />
                </th>
                <th style={{ textAlign: 'right' }}>
                  <SortableThButton label="Refund Amount" active={sortField === 'totalRefundAmountUsd'} asc={sortAsc} onClick={() => handleSort('totalRefundAmountUsd')} />
                </th>
              </tr>
            </thead>
            <tbody>
              {sortedReasonsTable.map((r) => (
                <tr key={r.returnReason}>
                  <td className="num" style={{ fontWeight: 600, color: 'var(--text-secondary)' }}>#{r.rank}</td>
                  <td>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                      <span style={{ fontWeight: 500, color: 'var(--text-primary)' }}>{r.returnReason}</span>
                      {r.isTop5 && <span className="badge badge-neutral">TOP 5</span>}
                    </div>
                  </td>
                  <td className="num" style={{ textAlign: 'right', fontWeight: 600 }}>{formatInt(r.totalUnitsReturned)}</td>
                  <td className="num" style={{ textAlign: 'right' }}>{formatInt(r.returnEventCount)}</td>
                  <td className="num" style={{ textAlign: 'right', color: 'var(--primary)', fontWeight: 600 }}>
                    {formatPct(r.shareOfReturnedUnitsPct)}
                  </td>
                  <td className="num" style={{ textAlign: 'right', color: 'var(--text-secondary)' }}>
                    {formatPct(r.shareOfReturnEventsPct)}
                  </td>
                  <td className="num" style={{ textAlign: 'right' }}>{formatUsd(r.totalRefundAmountUsd)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* TOP 5 SUMMARY + DISTRIBUTION DONUT */}
      <div className="returns-split-grid">
        <div className="card">
          <div className="card-header" style={{ flexWrap: 'wrap', gap: '8px' }}>
            <span className="card-title">Top 5 Return Reasons</span>
            <span className="badge badge-neutral num">
              {formatPct(top5UnitSharePct)} of units · {formatPct(top5EventSharePct)} of events
            </span>
          </div>
          <div className="table-container">
            <table className="enterprise-table">
              <thead>
                <tr>
                  <th>Rank</th>
                  <th>Return Reason</th>
                  <th style={{ textAlign: 'right' }}>Returned Units</th>
                  <th style={{ textAlign: 'right' }}>Events</th>
                  <th style={{ textAlign: 'right' }}>Unit Share</th>
                </tr>
              </thead>
              <tbody>
                {top5Reasons.map((r) => (
                  <tr key={r.returnReason}>
                    <td className="num" style={{ fontWeight: 600, color: 'var(--text-secondary)' }}>#{r.rank}</td>
                    <td style={{ fontWeight: 500, color: 'var(--text-primary)' }}>{r.returnReason}</td>
                    <td className="num" style={{ textAlign: 'right', fontWeight: 600 }}>{formatInt(r.totalUnitsReturned)}</td>
                    <td className="num" style={{ textAlign: 'right' }}>{formatInt(r.returnEventCount)}</td>
                    <td className="num" style={{ textAlign: 'right', color: 'var(--primary)', fontWeight: 600 }}>
                      {formatPct(r.shareOfReturnedUnitsPct)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="card-body" style={{ borderTop: '1px solid var(--border)', paddingTop: '14px', paddingBottom: '14px' }}>
            <div className="secondary-text" style={{ fontSize: '12px' }}>
              Top 5 concentration accounts for <strong className="num">{formatInt(top5UnitsSum)}</strong> of{' '}
              <strong className="num">{formatInt(totalUnitsReturned)}</strong> returned units (
              <strong className="num">{formatPct(top5UnitSharePct)}</strong>) and{' '}
              <strong className="num">{formatInt(top5EventsSum)}</strong> of{' '}
              <strong className="num">{formatInt(totalReturnEvents)}</strong> return events (
              <strong className="num">{formatPct(top5EventSharePct)}</strong>).
            </div>
          </div>
        </div>

        <div className="card">
          <div className="card-header" style={{ flexWrap: 'wrap', gap: '8px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <PieChart size={16} color="var(--primary)" />
              <span className="card-title">Return Reason Unit Distribution</span>
            </div>
            <span className="small-label">{formatInt(totalUnitsReturned)} total units</span>
          </div>

          <div
            className="card-body"
            style={{
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              gap: '18px',
            }}
          >
            <svg
              width="180"
              height="180"
              viewBox="0 0 180 180"
              role="img"
              aria-label={`Return Reason Distribution Donut Chart totaling ${totalUnitsReturned} units`}
            >
              <circle cx="90" cy="90" r={donutRadius} fill="none" stroke="#F1F4F8" strokeWidth={donutStroke} />
              {donutSegments.map((seg) => (
                <circle
                  key={seg.returnReason}
                  cx="90"
                  cy="90"
                  r={donutRadius}
                  fill="none"
                  stroke={seg.color}
                  strokeWidth={donutStroke}
                  strokeDasharray={seg.dashArray}
                  strokeDashoffset={seg.dashOffset}
                  transform="rotate(-90 90 90)"
                />
              ))}
              <text x="90" y="86" textAnchor="middle" fontSize="24" fontWeight="600" fill="#172033" fontFamily="var(--font-sans)">
                {formatInt(totalUnitsReturned)}
              </text>
              <text x="90" y="104" textAnchor="middle" fontSize="10" fontWeight="500" fill="#667085" letterSpacing="0.06em">
                UNITS RETURNED
              </text>
            </svg>

            <div style={{ width: '100%', display: 'flex', flexDirection: 'column', gap: '7px' }}>
              {donutSegments.map((seg) => (
                <div
                  key={seg.returnReason}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: '10px',
                    padding: '7px 10px',
                    borderRadius: '7px',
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
                        backgroundColor: seg.color,
                        flexShrink: 0,
                      }}
                    />
                    <span
                      style={{
                        fontSize: '12.5px',
                        fontWeight: 500,
                        color: 'var(--text-primary)',
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                        whiteSpace: 'nowrap',
                      }}
                      title={seg.returnReason}
                    >
                      {seg.returnReason}
                    </span>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexShrink: 0 }}>
                    <span className="num muted-text" style={{ fontSize: '12px' }}>
                      {formatInt(seg.totalUnitsReturned)} units
                    </span>
                    <span className="num" style={{ fontSize: '12.5px', fontWeight: 600, minWidth: '50px', textAlign: 'right' }}>
                      {formatPct(seg.shareOfReturnedUnitsPct)}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* SCHEMA BOUNDARY + DATA OBSERVATIONS */}
      <div className="returns-split-grid">
        <div className="card">
          <div className="card-header">
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <Info size={16} color="var(--text-secondary)" />
              <span className="card-title">Return Reasons by Category</span>
            </div>
            <span className="badge badge-neutral">Schema Boundary</span>
          </div>
          <div className="card-body">
            <div
              style={{
                border: '1px dashed var(--border-strong)',
                borderRadius: '8px',
                backgroundColor: 'var(--surface-hover)',
                padding: '16px',
                display: 'flex',
                flexDirection: 'column',
                gap: '8px',
              }}
            >
              <div className="small-label">Cross-Category Reason Breakdown Unavailable in Current Bundle</div>
              <p className="secondary-text" style={{ fontSize: '12.5px', lineHeight: 1.55 }}>
                The verified <span className="mono">ReturnsAnalyticsBundle</span> (schema v1.0.0) exposes aggregate
                category metrics and aggregate return-reason metrics independently, and stores only the primary{' '}
                <span className="mono">topReturnReason</span> per SKU rather than a full{' '}
                <span className="mono">Category × Return Reason</span> unit and event matrix.
              </p>
              <p className="secondary-text" style={{ fontSize: '12.5px', lineHeight: 1.55 }}>
                Per data integrity rules, cross-category unit and event counts are omitted rather than estimated or
                extrapolated from product-level primary reasons.
              </p>
            </div>
          </div>
        </div>

        <div className="card">
          <div className="card-header">
            <span className="card-title">Return Reason Data Observations</span>
            <span className="small-label">Derived from verified counts</span>
          </div>
          <div className="card-body" style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
            <div
              style={{
                padding: '11px 13px',
                borderRadius: '8px',
                backgroundColor: 'var(--surface-hover)',
                border: '1px solid var(--border)',
                fontSize: '12.5px',
                color: 'var(--text-secondary)',
              }}
            >
              <strong style={{ color: 'var(--text-primary)' }}>Most Frequent &amp; Highest-Volume Driver:</strong>{' '}
              <strong style={{ color: 'var(--text-primary)' }}>{mostCommonEventReason.returnReason}</strong> leads both
              return events (<span className="num">{formatInt(mostCommonEventReason.returnEventCount)}</span> events,{' '}
              <span className="num">{formatPct(mostCommonEventReason.shareOfReturnEventsPct)}</span>) and returned units (
              <span className="num">{formatInt(highestVolumeReason.totalUnitsReturned)}</span> units,{' '}
              <span className="num">{formatPct(highestVolumeReason.shareOfReturnedUnitsPct)}</span>).
            </div>

            <div
              style={{
                padding: '11px 13px',
                borderRadius: '8px',
                backgroundColor: 'var(--surface-hover)',
                border: '1px solid var(--border)',
                fontSize: '12.5px',
                color: 'var(--text-secondary)',
              }}
            >
              <strong style={{ color: 'var(--text-primary)' }}>Unit Share vs. Event Share Divergence:</strong>{' '}
              <strong style={{ color: 'var(--text-primary)' }}>{reasonWithHighestUnitsPerEvent.returnReason}</strong>{' '}
              averages{' '}
              <span className="num">
                {(reasonWithHighestUnitsPerEvent.totalUnitsReturned / reasonWithHighestUnitsPerEvent.returnEventCount).toFixed(2)}
              </span>{' '}
              units/event, whereas{' '}
              <strong style={{ color: 'var(--text-primary)' }}>{reasonWithLowestUnitsPerEvent.returnReason}</strong>{' '}
              averages{' '}
              <span className="num">
                {(reasonWithLowestUnitsPerEvent.totalUnitsReturned / reasonWithLowestUnitsPerEvent.returnEventCount).toFixed(2)}
              </span>{' '}
              units/event.
            </div>

            <div
              style={{
                padding: '11px 13px',
                borderRadius: '8px',
                backgroundColor: 'var(--surface-hover)',
                border: '1px solid var(--border)',
                fontSize: '12.5px',
                color: 'var(--text-secondary)',
              }}
            >
              <strong style={{ color: 'var(--text-primary)' }}>Top 5 Concentration &amp; Refund Dollar Leader:</strong>{' '}
              The top five reasons account for <span className="num">{formatPct(top5UnitSharePct)}</span> of returned
              units (<span className="num">{formatInt(top5UnitsSum)}</span>/{formatInt(totalUnitsReturned)}). By total
              refund dollars,{' '}
              <strong style={{ color: 'var(--text-primary)' }}>{highestRefundReason.returnReason}</strong> recorded{' '}
              <span className="num">{formatUsd(highestRefundReason.totalRefundAmountUsd)}</span>.
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
