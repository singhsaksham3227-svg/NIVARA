// =============================================================================
// Nivara Returns & Refunds — Stage 8 Redesign: Data Quality & Governance Tab
// Enterprise data-governance console with exact 490 = 447 + 20 + 8 + 15 + 0
// visual reconciliation, status strip, audit log, and anomaly ledgers.
// =============================================================================

import React from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Copy,
  FileWarning,
  ShieldAlert,
  ShieldCheck,
} from 'lucide-react';
import { returnsAnalyticsService } from '../../services/returnsAnalyticsService';
import type { ReturnPatternsData, ReturnsDataQuality } from '../../types/returns';
import {
  CHART_PALETTE,
  ReturnsEmptyCard,
  ReturnsErrorBanner,
  ReturnsLoadingCard,
  formatInt,
  formatUsd,
} from './returnsShared';

interface DataQualityState {
  dq: ReturnsDataQuality;
  patterns: ReturnPatternsData;
}

const COUNTER_LABELS: Record<string, string> = {
  whitespace_trimmed: 'Whitespace Trimmed',
  missing_value_detected: 'Missing Values Detected',
  date_format_standardized: 'Mixed Dates Standardized',
  casing_normalized: 'Text Casing Normalized',
  duplicate_returns_isolated: 'Duplicate Returns Isolated',
  invalid_returns_isolated: 'Invalid Returns Isolated',
  orphan_returns_isolated: 'Orphan Returns Isolated',
  excess_returns_isolated: 'Excess Returns Isolated',
  valid_returns_retained: 'Valid Returns Retained',
};

export const ReturnsDataQualityTab: React.FC = () => {
  const [data, setData] = React.useState<DataQualityState | null>(null);
  const [loading, setLoading] = React.useState<boolean>(true);
  const [error, setError] = React.useState<string | null>(null);

  const [orphanReasonFilter, setOrphanReasonFilter] = React.useState<string>('ALL');
  const [showOrphans, setShowOrphans] = React.useState<boolean>(true);
  const [showDuplicates, setShowDuplicates] = React.useState<boolean>(true);
  const [showExcess, setShowExcess] = React.useState<boolean>(true);

  React.useEffect(() => {
    let mounted = true;
    setLoading(true);
    setError(null);

    Promise.all([
      returnsAnalyticsService.getDataQuality(),
      returnsAnalyticsService.getReturnPatterns(),
    ])
      .then(([dq, patterns]) => {
        if (!mounted) return;
        setData({ dq, patterns });
        setLoading(false);
      })
      .catch((err: unknown) => {
        if (!mounted) return;
        setError(err instanceof Error ? err.message : 'Unable to load Data Quality report.');
        setLoading(false);
      });

    return () => {
      mounted = false;
    };
  }, []);

  if (loading) {
    return (
      <ReturnsLoadingCard
        title="Loading Data Quality & Reconciliation"
        subtitle="Retrieving cleaning audit logs and isolated return anomaly ledgers..."
      />
    );
  }

  if (error) {
    return <ReturnsErrorBanner message={error} />;
  }

  if (!data) {
    return (
      <ReturnsEmptyCard
        title="No Data Quality Report Available"
        subtitle="The verified returns data provider returned an empty data quality report."
      />
    );
  }

  const { dq, patterns } = data;
  const rec = dq.reconciliation;

  const excludedAnomaliesCount =
    rec.orphanReturns + rec.duplicateReturns + rec.excessReturns + rec.invalidReturns;
  const reconciledSum = rec.validReturns + excludedAnomaliesCount;
  const isReconciledExact = reconciledSum === rec.totalRawReturns;
  const anomalySharePct =
    rec.totalRawReturns > 0 ? (excludedAnomaliesCount / rec.totalRawReturns) * 100 : 0;

  const totalRawCleaningAdjustments =
    (dq.cleaningCounters.whitespace_trimmed ?? 0) +
    (dq.cleaningCounters.missing_value_detected ?? 0) +
    (dq.cleaningCounters.date_format_standardized ?? 0) +
    (dq.cleaningCounters.casing_normalized ?? 0);

  const totalExcessUnitsQuarantined = dq.excessRecords.reduce((sum, r) => sum + r.excessQty, 0);

  const filteredOrphans =
    orphanReasonFilter === 'ALL'
      ? dq.orphanRecords
      : dq.orphanRecords.filter((r) => r.auditReason === orphanReasonFilter);

  const pctOfRaw = (count: number): string =>
    rec.totalRawReturns > 0 ? `${((count / rec.totalRawReturns) * 100).toFixed(2)}%` : '0.00%';

  const reconciliationRows = [
    {
      label: 'Valid Returns Retained',
      count: rec.validReturns,
      pct: pctOfRaw(rec.validReturns),
      disposition: 'RETAINED IN ANALYTICS',
      badgeClass: 'badge-success',
      color: 'var(--success)',
      explanation:
        'Passed schema, date, duplicate, parent-child FK, and cumulative ordered-quantity validations.',
    },
    {
      label: 'Orphan Records Excluded',
      count: rec.orphanReturns,
      pct: pctOfRaw(rec.orphanReturns),
      disposition: 'QUARANTINED',
      badgeClass: 'badge-danger',
      color: 'var(--danger)',
      explanation:
        'Missing or unmatched order_id / order_item_id references excluded from product & category denominators.',
    },
    {
      label: 'Duplicate Records Excluded',
      count: rec.duplicateReturns,
      pct: pctOfRaw(rec.duplicateReturns),
      disposition: 'QUARANTINED',
      badgeClass: 'badge-warning',
      color: CHART_PALETTE[2],
      explanation:
        'Repeated return_id webhook retries discarded after retaining one canonical occurrence.',
    },
    {
      label: 'Excess Quantity Records Excluded',
      count: rec.excessReturns,
      pct: pctOfRaw(rec.excessReturns),
      disposition: 'QUARANTINED',
      badgeClass: 'badge-neutral',
      color: CHART_PALETTE[3],
      explanation:
        'Valid parent FK, but cumulative returned quantity exceeded quantity_ordered on the order line.',
    },
    {
      label: 'Invalid Records Excluded',
      count: rec.invalidReturns,
      pct: pctOfRaw(rec.invalidReturns),
      disposition: 'QUARANTINED',
      badgeClass: 'badge-neutral',
      color: 'var(--chart-slate)',
      explanation:
        'Records failing structural rules (missing return_id, unparseable date, non-positive qty, or negative refund).',
    },
  ];

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '22px', minWidth: 0 }}>
      {/* DATA QUALITY KPI CARDS */}
      <div className="kpi-grid kpi-grid-3">
        <div className="kpi-card">
          <div className="kpi-title">Raw Return Records</div>
          <div className="kpi-value num">{formatInt(rec.totalRawReturns)}</div>
          <div className="kpi-subtitle">Total records ingested from returns_raw.csv</div>
        </div>

        <div className="kpi-card">
          <div className="kpi-title">Valid Returns</div>
          <div className="kpi-value num" style={{ color: 'var(--success)' }}>
            {formatInt(rec.validReturns)}
          </div>
          <div className="kpi-subtitle">{rec.validRetentionRatePct.toFixed(2)}% retained in analytics</div>
        </div>

        <div className="kpi-card">
          <div className="kpi-title">Orphan Records</div>
          <div className="kpi-value num" style={{ color: 'var(--danger)' }}>
            {formatInt(rec.orphanReturns)}
          </div>
          <div className="kpi-subtitle">Missing or unmatched parent order/item keys</div>
        </div>

        <div className="kpi-card">
          <div className="kpi-title">Duplicate Records</div>
          <div className="kpi-value num" style={{ color: 'var(--warning)' }}>
            {formatInt(rec.duplicateReturns)}
          </div>
          <div className="kpi-subtitle">Repeated return_id occurrences isolated</div>
        </div>

        <div className="kpi-card">
          <div className="kpi-title">Excess Returns</div>
          <div className="kpi-value num" style={{ color: CHART_PALETTE[3] }}>
            {formatInt(rec.excessReturns)}
          </div>
          <div className="kpi-subtitle">{formatInt(totalExcessUnitsQuarantined)} excess units quarantined</div>
        </div>

        <div className="kpi-card">
          <div className="kpi-title">Invalid Returns</div>
          <div className="kpi-value num">{formatInt(rec.invalidReturns)}</div>
          <div className="kpi-subtitle">Malformed dates, IDs, or negative/zero values</div>
        </div>
      </div>

      {/* RAW-TO-VALID RECORD RECONCILIATION */}
      <div className="card" style={{ minWidth: 0 }}>
        <div className="card-header" style={{ flexWrap: 'wrap', gap: '10px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <ShieldCheck size={16} color="var(--primary)" />
            <span className="card-title">Raw-to-Valid Record Reconciliation</span>
          </div>
          <span className={`badge mono ${isReconciledExact ? 'badge-success' : 'badge-danger'}`}>
            {formatInt(rec.totalRawReturns)} = {formatInt(rec.validReturns)} + {formatInt(rec.orphanReturns)} +{' '}
            {formatInt(rec.duplicateReturns)} + {formatInt(rec.excessReturns)} + {formatInt(rec.invalidReturns)}
          </span>
        </div>

        <div className="card-body" style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
          <div
            style={{
              height: '12px',
              borderRadius: '999px',
              display: 'flex',
              overflow: 'hidden',
              backgroundColor: 'var(--surface-subtle)',
            }}
            aria-label="Raw return classification reconciliation bar"
          >
            {reconciliationRows
              .filter((r) => r.count > 0)
              .map((row) => (
                <div
                  key={row.label}
                  style={{
                    width: `${(row.count / (rec.totalRawReturns || 1)) * 100}%`,
                    backgroundColor: row.color,
                    height: '100%',
                  }}
                  title={`${row.label}: ${row.count} (${row.pct})`}
                />
              ))}
          </div>

          <div className="table-container">
            <table className="enterprise-table">
              <thead>
                <tr>
                  <th>Classification Bucket</th>
                  <th style={{ textAlign: 'right' }}>Record Count</th>
                  <th style={{ textAlign: 'right' }}>Share of Raw</th>
                  <th>Pipeline Disposition</th>
                  <th>Audit Explanation</th>
                </tr>
              </thead>
              <tbody>
                {reconciliationRows.map((row) => (
                  <tr key={row.label}>
                    <td>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                        <span
                          style={{
                            width: '9px',
                            height: '9px',
                            borderRadius: '2px',
                            backgroundColor: row.color,
                            flexShrink: 0,
                          }}
                        />
                        <span style={{ fontWeight: 500, color: 'var(--text-primary)' }}>{row.label}</span>
                      </div>
                    </td>
                    <td className="num" style={{ textAlign: 'right', fontWeight: 600 }}>{formatInt(row.count)}</td>
                    <td className="num" style={{ textAlign: 'right' }}>{row.pct}</td>
                    <td>
                      <span className={`badge ${row.badgeClass}`}>{row.disposition}</span>
                    </td>
                    <td className="secondary-text" style={{ fontSize: '12.5px' }}>{row.explanation}</td>
                  </tr>
                ))}
                <tr style={{ backgroundColor: 'var(--surface-hover)' }}>
                  <td style={{ fontWeight: 600, color: 'var(--text-primary)' }}>Total Reconciled Raw Returns</td>
                  <td className="num" style={{ textAlign: 'right', fontWeight: 600 }}>
                    {formatInt(reconciledSum)} / {formatInt(rec.totalRawReturns)}
                  </td>
                  <td className="num" style={{ textAlign: 'right', fontWeight: 600 }}>100.00%</td>
                  <td>
                    <span className={`badge ${isReconciledExact ? 'badge-success' : 'badge-danger'}`}>
                      {isReconciledExact ? 'EXACT MATCH' : 'MISMATCH'}
                    </span>
                  </td>
                  <td className="secondary-text" style={{ fontSize: '12.5px' }}>
                    Every ingested row is accounted for without silent deletion.
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* DATA QUALITY STATUS & GOVERNANCE SUMMARY */}
      <div className="card" style={{ minWidth: 0 }}>
        <div className="card-header" style={{ flexWrap: 'wrap', gap: '8px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <AlertTriangle size={16} color="var(--warning)" />
            <span className="card-title">Data Quality Status &amp; Analytical Readiness</span>
          </div>
          <span className="badge badge-warning">RAW SOURCE CONTAINS ANOMALIES · QUARANTINE ACTIVE</span>
        </div>
        <div className="card-body">
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: '14px' }}>
            <div
              style={{
                padding: '15px',
                borderRadius: '8px',
                border: '1px solid var(--border)',
                borderLeft: '3px solid var(--success)',
                backgroundColor: 'var(--surface-hover)',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '6px', marginBottom: '6px' }}>
                <CheckCircle2 size={15} color="var(--success)" />
                <span className="small-label" style={{ color: 'var(--success)' }}>Retained in Analytical Dataset</span>
              </div>
              <div className="num" style={{ fontSize: '20px', fontWeight: 600, color: 'var(--text-primary)' }}>
                {formatInt(rec.validReturns)} Valid Records ({rec.validRetentionRatePct.toFixed(2)}%)
              </div>
              <p className="secondary-text" style={{ fontSize: '12px', marginTop: '6px' }}>
                Includes <span className="num">{formatInt(patterns.summary.partialReturnEvents)}</span> partial return
                events and <span className="num">{formatInt(patterns.summary.repeatedReturnEvents)}</span> valid
                incremental repeated-return events across{' '}
                <span className="num">{formatInt(patterns.summary.repeatedReturnItems)}</span> order items.
              </p>
            </div>

            <div
              style={{
                padding: '15px',
                borderRadius: '8px',
                border: '1px solid var(--border)',
                borderLeft: '3px solid var(--danger)',
                backgroundColor: 'var(--surface-hover)',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '6px', marginBottom: '6px' }}>
                <ShieldAlert size={15} color="var(--danger)" />
                <span className="small-label" style={{ color: 'var(--danger)' }}>Excluded Anomaly Records</span>
              </div>
              <div className="num" style={{ fontSize: '20px', fontWeight: 600, color: 'var(--text-primary)' }}>
                {formatInt(excludedAnomaliesCount)} Quarantined Records ({anomalySharePct.toFixed(2)}%)
              </div>
              <p className="secondary-text" style={{ fontSize: '12px', marginTop: '6px' }}>
                {formatInt(rec.orphanReturns)} orphan + {formatInt(rec.duplicateReturns)} duplicate +{' '}
                {formatInt(rec.excessReturns)} excess + {formatInt(rec.invalidReturns)} invalid rows excluded from
                product/category return-rate and refund totals.
              </p>
            </div>

            <div
              style={{
                padding: '15px',
                borderRadius: '8px',
                border: '1px solid var(--border)',
                borderLeft: '3px solid var(--warning)',
                backgroundColor: 'var(--surface-hover)',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '6px', marginBottom: '6px' }}>
                <FileWarning size={15} color="var(--warning)" />
                <span className="small-label" style={{ color: 'var(--warning)' }}>Source Dataset Condition</span>
              </div>
              <div className="num" style={{ fontSize: '20px', fontWeight: 600, color: 'var(--text-primary)' }}>
                {formatInt(totalRawCleaningAdjustments)} Field Adjustments
              </div>
              <p className="secondary-text" style={{ fontSize: '12px', marginTop: '6px' }}>
                The raw CSV intake is not defect-free: {formatInt(excludedAnomaliesCount)} return anomalies required
                quarantine and {formatInt(totalRawCleaningAdjustments)} field-level normalizations were logged prior to
                analytics publication.
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* ETL CLEANING AUDIT LOG & COUNTERS */}
      <div className="card" style={{ minWidth: 0 }}>
        <div className="card-header" style={{ flexWrap: 'wrap', gap: '8px' }}>
          <span className="card-title">ETL Cleaning Counters &amp; Audit Log</span>
          <span className="small-label">{dq.cleaningAuditLog.length} logged audit actions</span>
        </div>

        <div className="card-body" style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(195px, 1fr))', gap: '10px' }}>
            {Object.entries(dq.cleaningCounters).map(([key, count]) => (
              <div
                key={key}
                style={{
                  padding: '10px 12px',
                  borderRadius: '7px',
                  border: '1px solid var(--border)',
                  backgroundColor: 'var(--surface-hover)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: '8px',
                }}
              >
                <span style={{ fontSize: '12px', fontWeight: 500, color: 'var(--text-secondary)' }}>
                  {COUNTER_LABELS[key] ?? key.replace(/_/g, ' ')}
                </span>
                <span className="num" style={{ fontSize: '13px', fontWeight: 600, color: 'var(--text-primary)' }}>
                  {formatInt(count)}
                </span>
              </div>
            ))}
          </div>

          <div className="table-container">
            <table className="enterprise-table">
              <thead>
                <tr>
                  <th>Audit Category</th>
                  <th>Cleaning / Classification Action</th>
                  <th style={{ textAlign: 'right' }}>Affected Rows</th>
                  <th>Details</th>
                </tr>
              </thead>
              <tbody>
                {dq.cleaningAuditLog.length === 0 ? (
                  <tr>
                    <td colSpan={4} style={{ textAlign: 'center', padding: '24px' }} className="secondary-text">
                      No cleaning audit entries recorded.
                    </td>
                  </tr>
                ) : (
                  dq.cleaningAuditLog.map((ev, idx) => (
                    <tr key={`${ev.category}-${idx}`}>
                      <td>
                        <span className="badge badge-neutral">
                          {COUNTER_LABELS[ev.category] ?? ev.category}
                        </span>
                      </td>
                      <td style={{ fontWeight: 500, color: 'var(--text-primary)' }}>{ev.action}</td>
                      <td className="num" style={{ textAlign: 'right', fontWeight: 600 }}>
                        {formatInt(ev.affectedRows)}
                      </td>
                      <td className="muted-text" style={{ fontSize: '12px' }}>
                        {ev.details ?? '—'}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* ORPHAN RETURN RECORDS */}
      <div className="card" style={{ minWidth: 0 }}>
        <div className="card-header" style={{ flexWrap: 'wrap', gap: '10px' }}>
          <button
            type="button"
            aria-expanded={showOrphans}
            onClick={() => setShowOrphans((v) => !v)}
            style={{
              background: 'none',
              border: 'none',
              padding: 0,
              display: 'inline-flex',
              alignItems: 'center',
              gap: '8px',
              cursor: 'pointer',
              color: 'var(--text-primary)',
            }}
          >
            {showOrphans ? <ChevronDown size={16} /> : <ChevronRight size={16} />}
            <span className="card-title">Orphan Return Records ({formatInt(dq.orphanRecords.length)})</span>
          </button>

          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
            {dq.orphanReasonBreakdown.map((item) => (
              <span key={item.auditReason} className="badge badge-danger mono">
                {item.auditReason}: {item.count}
              </span>
            ))}
            <select
              className="form-select"
              aria-label="Filter orphan records by audit reason"
              value={orphanReasonFilter}
              onChange={(e) => setOrphanReasonFilter(e.target.value)}
              style={{ width: '215px', maxWidth: '100%', height: '32px', padding: '0 8px', fontSize: '12px' }}
            >
              <option value="ALL">All Orphan Reasons ({dq.orphanRecords.length})</option>
              {dq.orphanReasonBreakdown.map((item) => (
                <option key={item.auditReason} value={item.auditReason}>
                  {item.auditReason} ({item.count})
                </option>
              ))}
            </select>
          </div>
        </div>

        {showOrphans && (
          <div className="table-container">
            <table className="enterprise-table">
              <thead>
                <tr>
                  <th>Return ID</th>
                  <th>Order / Item ID</th>
                  <th>Product ID</th>
                  <th>Return Date</th>
                  <th style={{ textAlign: 'right' }}>Qty</th>
                  <th style={{ textAlign: 'right' }}>Refund ($)</th>
                  <th>Audit Reason</th>
                  <th>Notes</th>
                </tr>
              </thead>
              <tbody>
                {filteredOrphans.length === 0 ? (
                  <tr>
                    <td colSpan={8} style={{ textAlign: 'center', padding: '24px' }} className="secondary-text">
                      No orphan return records match the selected filter.
                    </td>
                  </tr>
                ) : (
                  filteredOrphans.map((recRow) => (
                    <tr key={recRow.returnId}>
                      <td className="mono" style={{ fontWeight: 600, whiteSpace: 'nowrap' }}>{recRow.returnId}</td>
                      <td className="mono" style={{ whiteSpace: 'nowrap', fontSize: '12px' }}>
                        <div>{recRow.orderId ?? <span className="badge badge-danger">NULL</span>}</div>
                        <div className="muted-text" style={{ marginTop: '2px' }}>
                          {recRow.orderItemId ?? <span className="badge badge-danger">NULL</span>}
                        </div>
                      </td>
                      <td className="mono" style={{ whiteSpace: 'nowrap' }}>{recRow.productId ?? '—'}</td>
                      <td className="mono" style={{ whiteSpace: 'nowrap' }}>{recRow.returnDate}</td>
                      <td className="num" style={{ textAlign: 'right' }}>{formatInt(recRow.quantityReturned)}</td>
                      <td className="num" style={{ textAlign: 'right' }}>{formatUsd(recRow.refundAmountUsd)}</td>
                      <td>
                        <span className="badge badge-danger mono">{recRow.auditReason}</span>
                      </td>
                      <td className="secondary-text" style={{ fontSize: '12px' }}>{recRow.notes ?? '—'}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* DUPLICATE RETURN RECORDS */}
      <div className="card" style={{ minWidth: 0 }}>
        <div className="card-header" style={{ flexWrap: 'wrap', gap: '10px' }}>
          <button
            type="button"
            aria-expanded={showDuplicates}
            onClick={() => setShowDuplicates((v) => !v)}
            style={{
              background: 'none',
              border: 'none',
              padding: 0,
              display: 'inline-flex',
              alignItems: 'center',
              gap: '8px',
              cursor: 'pointer',
              color: 'var(--text-primary)',
            }}
          >
            {showDuplicates ? <ChevronDown size={16} /> : <ChevronRight size={16} />}
            <Copy size={15} color="var(--warning)" />
            <span className="card-title">Duplicate Return ID Records ({formatInt(dq.duplicateRecords.length)})</span>
          </button>

          <span className="badge badge-warning">
            First canonical occurrence retained · {formatInt(dq.duplicateRecords.length)} retries excluded
          </span>
        </div>

        {showDuplicates && (
          <div className="table-container">
            <table className="enterprise-table">
              <thead>
                <tr>
                  <th>Return ID</th>
                  <th>Order / Item ID</th>
                  <th>Product ID</th>
                  <th>Return Date</th>
                  <th style={{ textAlign: 'right' }}>Qty</th>
                  <th style={{ textAlign: 'right' }}>Refund ($)</th>
                  <th>Status</th>
                  <th>Audit Reason &amp; Notes</th>
                </tr>
              </thead>
              <tbody>
                {dq.duplicateRecords.length === 0 ? (
                  <tr>
                    <td colSpan={8} style={{ textAlign: 'center', padding: '24px' }} className="secondary-text">
                      No duplicate return records detected.
                    </td>
                  </tr>
                ) : (
                  dq.duplicateRecords.map((recRow, idx) => (
                    <tr key={`${recRow.returnId}-${idx}`}>
                      <td className="mono" style={{ fontWeight: 600, whiteSpace: 'nowrap' }}>{recRow.returnId}</td>
                      <td className="mono" style={{ whiteSpace: 'nowrap', fontSize: '12px' }}>
                        <div>{recRow.orderId ?? '—'}</div>
                        <div className="muted-text">{recRow.orderItemId ?? '—'}</div>
                      </td>
                      <td className="mono" style={{ whiteSpace: 'nowrap' }}>{recRow.productId ?? '—'}</td>
                      <td className="mono" style={{ whiteSpace: 'nowrap' }}>{recRow.returnDate}</td>
                      <td className="num" style={{ textAlign: 'right' }}>{formatInt(recRow.quantityReturned)}</td>
                      <td className="num" style={{ textAlign: 'right' }}>{formatUsd(recRow.refundAmountUsd)}</td>
                      <td><span className="badge badge-neutral">{recRow.returnStatus}</span></td>
                      <td style={{ fontSize: '12px' }}>
                        <div style={{ fontWeight: 500, color: 'var(--text-primary)' }}>{recRow.auditReason}</div>
                        {recRow.notes && (
                          <div className="muted-text" style={{ fontSize: '11.5px', marginTop: '2px' }}>{recRow.notes}</div>
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* EXCESS QUANTITY RETURN RECORDS */}
      <div className="card" style={{ minWidth: 0 }}>
        <div className="card-header" style={{ flexWrap: 'wrap', gap: '10px' }}>
          <button
            type="button"
            aria-expanded={showExcess}
            onClick={() => setShowExcess((v) => !v)}
            style={{
              background: 'none',
              border: 'none',
              padding: 0,
              display: 'inline-flex',
              alignItems: 'center',
              gap: '8px',
              cursor: 'pointer',
              color: 'var(--text-primary)',
            }}
          >
            {showExcess ? <ChevronDown size={16} /> : <ChevronRight size={16} />}
            <span className="card-title">Excess Quantity Return Records ({formatInt(dq.excessRecords.length)})</span>
          </button>

          <span className="badge badge-danger num">
            {formatInt(totalExcessUnitsQuarantined)} total excess units quarantined
          </span>
        </div>

        <div className="card-body" style={{ borderBottom: '1px solid var(--border)', paddingTop: '12px', paddingBottom: '12px' }}>
          <p className="secondary-text" style={{ fontSize: '12.5px' }}>
            Each record below passed parent foreign-key validation, but evaluating returns chronologically at the{' '}
            <span className="mono">order_item_id</span> grain caused{' '}
            <span className="mono">priorValidReturnedQty + attemptedQty &gt; quantityOrdered</span>. Excess records
            are excluded so valid returned units never exceed ordered units.
          </p>
        </div>

        {showExcess && (
          <div className="table-container">
            <table className="enterprise-table">
              <thead>
                <tr>
                  <th>Return ID</th>
                  <th>Order / Item ID</th>
                  <th>Product ID</th>
                  <th>Return Date</th>
                  <th style={{ textAlign: 'right' }}>Ordered Qty</th>
                  <th style={{ textAlign: 'right' }}>Prior Valid Qty</th>
                  <th style={{ textAlign: 'right' }}>Attempted Qty</th>
                  <th style={{ textAlign: 'right' }}>Excess Units</th>
                  <th style={{ textAlign: 'right' }}>Refund ($)</th>
                  <th>Audit Condition</th>
                </tr>
              </thead>
              <tbody>
                {dq.excessRecords.length === 0 ? (
                  <tr>
                    <td colSpan={10} style={{ textAlign: 'center', padding: '24px' }} className="secondary-text">
                      No excess-quantity return records detected.
                    </td>
                  </tr>
                ) : (
                  dq.excessRecords.map((recRow) => (
                    <tr key={recRow.returnId}>
                      <td className="mono" style={{ fontWeight: 600, whiteSpace: 'nowrap' }}>{recRow.returnId}</td>
                      <td className="mono" style={{ whiteSpace: 'nowrap', fontSize: '12px' }}>
                        <div>{recRow.orderId ?? '—'}</div>
                        <div className="muted-text">{recRow.orderItemId ?? '—'}</div>
                      </td>
                      <td className="mono" style={{ whiteSpace: 'nowrap' }}>{recRow.productId ?? '—'}</td>
                      <td className="mono" style={{ whiteSpace: 'nowrap' }}>{recRow.returnDate}</td>
                      <td className="num" style={{ textAlign: 'right' }}>{formatInt(recRow.quantityOrdered)}</td>
                      <td className="num" style={{ textAlign: 'right' }}>{formatInt(recRow.priorValidReturnedQty)}</td>
                      <td className="num" style={{ textAlign: 'right', fontWeight: 600 }}>{formatInt(recRow.quantityReturned)}</td>
                      <td style={{ textAlign: 'right' }}>
                        <span className="badge badge-danger num">+{formatInt(recRow.excessQty)}</span>
                      </td>
                      <td className="num" style={{ textAlign: 'right' }}>{formatUsd(recRow.refundAmountUsd)}</td>
                      <td className="mono secondary-text" style={{ fontSize: '11.5px' }}>{recRow.auditReason}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};
