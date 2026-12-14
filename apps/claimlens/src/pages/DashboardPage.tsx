// =============================================================================
// Nivara Dashboard — "Precision Operations"
// High-Density Operations Console: 6 Uniform KPIs, Compact Alert Strip, Dense Tables
// =============================================================================

import React from 'react';
import {
  ArrowRight,
  ChevronRight,
} from 'lucide-react';
import { claimStore } from '../services/claimStore';
import { Claim, ProductAlert, Batch } from '../types';

interface DashboardPageProps {
  onOpenClaim: (claimId: string) => void;
  onNavigateToIntelligence: () => void;
  onNavigateToNewClaim: () => void;
}

export const DashboardPage: React.FC<DashboardPageProps> = ({
  onOpenClaim,
  onNavigateToIntelligence,
  onNavigateToNewClaim,
}) => {
  const [kpis, setKpis] = React.useState(claimStore.getKPIs());
  const [recentClaims, setRecentClaims] = React.useState<Claim[]>(claimStore.getClaims().slice(0, 6));
  const [alerts, setAlerts] = React.useState<ProductAlert[]>(claimStore.getProductAlerts());
  const [batches, setBatches] = React.useState<Batch[]>(claimStore.getBatches());

  React.useEffect(() => {
    const update = () => {
      setKpis(claimStore.getKPIs());
      setRecentClaims(claimStore.getClaims().slice(0, 6));
      setAlerts(claimStore.getProductAlerts());
      setBatches(claimStore.getBatches());
    };

    update();
    const unsubStore = claimStore.subscribe(update);

    return () => {
      unsubStore();
    };
  }, []);

  const totalDecisions =
    kpis.breakdown.repair +
    kpis.breakdown.replace +
    kpis.breakdown.refund +
    kpis.breakdown.deny +
    kpis.breakdown.requestInfo;

  const topAlert = alerts[0];

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
      {/* Top Operations Header */}
      <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', flexWrap: 'wrap', gap: '16px' }}>
        <div>
          <h1 className="page-title">Warranty Operations</h1>
          <p className="body-text" style={{ marginTop: '4px' }}>
            AI-assisted warranty triage and product reliability monitoring.
          </p>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
          <button className="btn btn-primary" onClick={onNavigateToNewClaim}>
            Intake New Claim
          </button>
        </div>
      </div>

      {/* Compact Critical Alert Strip: 72–88px height */}
      {topAlert && (
        <div className="critical-alert-strip">
          <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <span className="critical-alert-indicator">
                <span style={{ color: 'var(--critical)', fontSize: '8px' }}>●</span> CRITICAL
              </span>
              <span style={{ fontSize: '13px', fontWeight: 600, color: 'var(--text-primary)' }}>
                {topAlert.productModel} · Batch {topAlert.batchNumber}
              </span>
            </div>
            <div className="critical-alert-desc">
              {topAlert.componentName} failure rate is <strong style={{ color: 'var(--critical)' }}>{topAlert.multiplier.toFixed(1)}×</strong> above historical baseline.
            </div>
          </div>

          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={onNavigateToIntelligence}
            style={{ whiteSpace: 'nowrap', display: 'flex', alignItems: 'center', gap: '6px' }}
          >
            <span>View alert</span>
            <ArrowRight size={13} />
          </button>
        </div>
      )}

      {/* 6 Consistent, Uniform KPI Cards */}
      <div className="kpi-grid">
        {/* KPI 1: Claims Processed */}
        <div className="kpi-card">
          <div className="kpi-title">Claims Processed</div>
          <div className="kpi-value num">{kpis.totalClaims}</div>
          <div className="kpi-subtitle">
            <span style={{ color: 'var(--success)', fontWeight: 600 }}>+12.4%</span> this month
          </div>
        </div>

        {/* KPI 2: Auto-Decision Rate */}
        <div className="kpi-card">
          <div className="kpi-title">Auto-Decision Rate</div>
          <div className="kpi-value num">{kpis.automatedPercentage}%</div>
          <div className="kpi-subtitle">
            Target <span style={{ fontWeight: 600 }}>80.0%</span>
          </div>
        </div>

        {/* KPI 3: Human Review */}
        <div className="kpi-card">
          <div className="kpi-title">Human Review</div>
          <div className="kpi-value num">{kpis.humanReviewCount}</div>
          <div className="kpi-subtitle">
            <span style={{ color: kpis.humanReviewCount > 0 ? 'var(--warning)' : 'var(--text-muted)', fontWeight: 600 }}>
              {((kpis.humanReviewCount / (kpis.totalClaims || 1)) * 100).toFixed(1)}%
            </span>{' '}
            of claims
          </div>
        </div>

        {/* KPI 4: Avg Processing Time */}
        <div className="kpi-card">
          <div className="kpi-title">Avg Processing</div>
          <div className="kpi-value num">{kpis.avgProcessingTimeSeconds}s</div>
          <div className="kpi-subtitle">Evidence to decision</div>
        </div>

        {/* KPI 5: AI Cost / Claim */}
        <div className="kpi-card">
          <div className="kpi-title">AI Cost / Claim</div>
          <div className="kpi-value num">${kpis.estimatedAiCostUsd}</div>
          <div className="kpi-subtitle">Inference tokens</div>
        </div>

        {/* KPI 6: Defect Alerts */}
        <div className="kpi-card">
          <div className="kpi-title">Defect Alerts</div>
          <div className="kpi-value num" style={{ color: alerts.length > 0 ? 'var(--critical)' : 'var(--text-primary)' }}>
            {alerts.length}
          </div>
          <div className="kpi-subtitle">
            <span style={{ color: alerts.length > 0 ? 'var(--critical)' : 'var(--text-muted)', fontWeight: 600 }}>
              {alerts.length} require attention
            </span>
          </div>
        </div>
      </div>

      {/* ROW 1: Decision Distribution + Active Alerts */}
      <div className="warranty-split-grid">
        {/* Left: Decision Distribution */}
        <div className="card">
          <div className="card-header">
            <span className="card-title">Decision Distribution</span>
            <span className="small-label">{totalDecisions} evaluated</span>
          </div>
          <div className="card-body" style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
            {/* Multi-Segment Distribution Bar */}
            <div
              style={{
                height: '10px',
                borderRadius: '999px',
                display: 'flex',
                overflow: 'hidden',
                backgroundColor: 'var(--surface-subtle)',
              }}
            >
              <div style={{ width: `${(kpis.breakdown.repair / (totalDecisions || 1)) * 100}%`, backgroundColor: 'var(--chart-blue)' }} title="Repair" />
              <div style={{ width: `${(kpis.breakdown.replace / (totalDecisions || 1)) * 100}%`, backgroundColor: 'var(--chart-teal)' }} title="Replace" />
              <div style={{ width: `${(kpis.breakdown.refund / (totalDecisions || 1)) * 100}%`, backgroundColor: 'var(--chart-amber)' }} title="Refund" />
              <div style={{ width: `${(kpis.breakdown.deny / (totalDecisions || 1)) * 100}%`, backgroundColor: 'var(--chart-rose)' }} title="Deny" />
              <div style={{ width: `${(kpis.breakdown.requestInfo / (totalDecisions || 1)) * 100}%`, backgroundColor: 'var(--chart-slate)' }} title="Request Info" />
            </div>

            {/* Metrics Breakdown Grid */}
            <div className="decision-breakdown-grid">
              <div style={{ padding: '10px 8px', border: '1px solid var(--border)', borderRadius: '8px', textAlign: 'center', backgroundColor: 'var(--surface-hover)' }}>
                <div className="small-label">Repair</div>
                <div className="num" style={{ fontSize: '18px', fontWeight: 600, color: 'var(--text-primary)', marginTop: '4px' }}>
                  {kpis.breakdown.repair}
                </div>
                <div style={{ fontSize: '11px', color: 'var(--text-muted)' }}>
                  {Math.round((kpis.breakdown.repair / (totalDecisions || 1)) * 100)}%
                </div>
              </div>

              <div style={{ padding: '10px 8px', border: '1px solid var(--border)', borderRadius: '8px', textAlign: 'center', backgroundColor: 'var(--surface-hover)' }}>
                <div className="small-label">Replace</div>
                <div className="num" style={{ fontSize: '18px', fontWeight: 600, color: 'var(--text-primary)', marginTop: '4px' }}>
                  {kpis.breakdown.replace}
                </div>
                <div style={{ fontSize: '11px', color: 'var(--text-muted)' }}>
                  {Math.round((kpis.breakdown.replace / (totalDecisions || 1)) * 100)}%
                </div>
              </div>

              <div style={{ padding: '10px 8px', border: '1px solid var(--border)', borderRadius: '8px', textAlign: 'center', backgroundColor: 'var(--surface-hover)' }}>
                <div className="small-label">Refund</div>
                <div className="num" style={{ fontSize: '18px', fontWeight: 600, color: 'var(--text-primary)', marginTop: '4px' }}>
                  {kpis.breakdown.refund}
                </div>
                <div style={{ fontSize: '11px', color: 'var(--text-muted)' }}>
                  {Math.round((kpis.breakdown.refund / (totalDecisions || 1)) * 100)}%
                </div>
              </div>

              <div style={{ padding: '10px 8px', border: '1px solid var(--border)', borderRadius: '8px', textAlign: 'center', backgroundColor: 'var(--surface-hover)' }}>
                <div className="small-label">Deny</div>
                <div className="num" style={{ fontSize: '18px', fontWeight: 600, color: 'var(--text-primary)', marginTop: '4px' }}>
                  {kpis.breakdown.deny}
                </div>
                <div style={{ fontSize: '11px', color: 'var(--text-muted)' }}>
                  {Math.round((kpis.breakdown.deny / (totalDecisions || 1)) * 100)}%
                </div>
              </div>

              <div style={{ padding: '10px 8px', border: '1px solid var(--border)', borderRadius: '8px', textAlign: 'center', backgroundColor: 'var(--surface-hover)' }}>
                <div className="small-label">Request Info</div>
                <div className="num" style={{ fontSize: '18px', fontWeight: 600, color: 'var(--text-primary)', marginTop: '4px' }}>
                  {kpis.breakdown.requestInfo}
                </div>
                <div style={{ fontSize: '11px', color: 'var(--text-muted)' }}>
                  {Math.round((kpis.breakdown.requestInfo / (totalDecisions || 1)) * 100)}%
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Right: Active Alerts List */}
        <div className="card">
          <div className="card-header">
            <span className="card-title">Active Alerts</span>
            <button
              type="button"
              onClick={onNavigateToIntelligence}
              style={{ background: 'none', border: 'none', color: 'var(--primary)', fontSize: '12px', fontWeight: 600, cursor: 'pointer' }}
            >
              All alerts ({alerts.length}) →
            </button>
          </div>
          <div className="card-body" style={{ padding: '12px 16px', display: 'flex', flexDirection: 'column', gap: '10px' }}>
            {alerts.slice(0, 3).map((a) => (
              <div
                key={a.id}
                onClick={onNavigateToIntelligence}
                style={{
                  padding: '10px 12px',
                  border: '1px solid var(--border)',
                  borderLeft: a.riskLevel === 'CRITICAL' ? '3px solid var(--danger)' : '1px solid var(--border)',
                  borderRadius: '8px',
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  backgroundColor: 'var(--surface-hover)',
                  transition: 'border-color 0.14s ease',
                }}
              >
                <div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                    <span className={`badge ${a.riskLevel === 'CRITICAL' ? 'badge-critical' : 'badge-warning'}`}>
                      {a.riskLevel}
                    </span>
                    <span style={{ fontSize: '13px', fontWeight: 600, color: 'var(--text-primary)' }}>{a.productModel}</span>
                  </div>
                  <div style={{ fontSize: '12px', color: 'var(--text-secondary)', marginTop: '4px' }}>
                    {a.componentName} · {a.multiplier.toFixed(1)}× baseline
                  </div>
                </div>
                <ChevronRight size={14} color="var(--text-muted)" />
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* ROW 2: Recent Claims Full-Width Table */}
      <div className="card">
        <div className="card-header">
          <span className="card-title">Recent Claims</span>
          <span className="secondary-text">Updated in real time</span>
        </div>
        <div className="table-container">
          <table className="enterprise-table">
            <thead>
              <tr>
                <th>Claim ID</th>
                <th>Product</th>
                <th>Customer</th>
                <th>Status</th>
                <th>Recommendation</th>
                <th>Confidence</th>
                <th>Incident Date</th>
              </tr>
            </thead>
            <tbody>
              {recentClaims.map((c) => {
                const isApproved = c.status === 'APPROVED';
                const isInReview = c.status === 'IN_REVIEW';
                return (
                  <tr key={c.id} onClick={() => onOpenClaim(c.id)}>
                    <td className="mono" style={{ fontWeight: 600 }}>{c.claimNumber}</td>
                    <td style={{ fontWeight: 500 }}>{c.product.model}</td>
                    <td style={{ color: 'var(--text-secondary)' }}>{c.customer.name}</td>
                    <td>
                      <span
                        className={`badge ${
                          isApproved ? 'badge-success' : isInReview ? 'badge-warning' : 'badge-neutral'
                        }`}
                      >
                        {c.status.replace(/_/g, ' ')}
                      </span>
                    </td>
                    <td>
                      <span style={{ fontWeight: 600, fontSize: '12px' }}>
                        {c.aiDecision.recommendation}
                      </span>
                    </td>
                    <td>
                      <span className="mono" style={{ fontWeight: 600 }}>
                        {c.aiDecision.confidence}%
                      </span>
                    </td>
                    <td style={{ color: 'var(--text-muted)' }}>
                      {new Date(c.createdAt).toLocaleDateString()}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* ROW 3: Product Health Summary */}
      <div className="card">
        <div className="card-header">
          <span className="card-title">Product & Lot Reliability Summary</span>
          <span className="small-label">Production lots monitored</span>
        </div>
        <div className="table-container">
          <table className="enterprise-table">
            <thead>
              <tr>
                <th>Batch Lot</th>
                <th>Model</th>
                <th>Units Manufactured</th>
                <th>Defects Reported</th>
                <th>Observed Rate</th>
                <th>Historical Baseline</th>
                <th>Multiplier</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {batches.map((b) => {
                const observedRate = ((b.reportedDefectsCount / b.totalUnitsManufactured) * 100).toFixed(1);
                const isCritical = b.status === 'CRITICAL_DEFECT';
                return (
                  <tr key={b.batchNumber}>
                    <td className="mono" style={{ fontWeight: 600 }}>{b.batchNumber}</td>
                    <td>{b.productModel}</td>
                    <td className="mono">{b.totalUnitsManufactured.toLocaleString()}</td>
                    <td className="mono" style={{ fontWeight: isCritical ? 600 : 'normal' }}>{b.reportedDefectsCount}</td>
                    <td className="mono" style={{ fontWeight: isCritical ? 600 : 'normal', color: isCritical ? 'var(--critical)' : 'inherit' }}>
                      {observedRate}%
                    </td>
                    <td style={{ color: 'var(--text-muted)' }}>2.1%</td>
                    <td>
                      <strong className="mono" style={{ color: isCritical ? 'var(--critical)' : 'var(--success)' }}>
                        {isCritical ? '4.0×' : '1.0×'}
                      </strong>
                    </td>
                    <td>
                      <span className={`badge ${isCritical ? 'badge-critical' : 'badge-success'}`}>
                        {isCritical ? 'CRITICAL' : 'HEALTHY'}
                      </span>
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
