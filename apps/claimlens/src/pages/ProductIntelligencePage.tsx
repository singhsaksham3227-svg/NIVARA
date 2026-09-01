// =============================================================================
// Nivara Product Intelligence — "Precision Operations"
// Manufacturing Defect Clustering, Early Recall Prevention & Lot Reliability
// =============================================================================

import React from 'react';
import {
  FileText,
  Filter,
} from 'lucide-react';
import { claimStore } from '../services/claimStore';
import { ProductIntelligenceService } from '../services/intelligence';
import { Batch, ProductAlert } from '../types';
import {
  getRocketRideProviderType,
  ProviderType,
} from '../services/rocketride';

interface ProductIntelligencePageProps {
  onFilterBatchClaims: (batchNumber: string) => void;
  onOpenReport: (reportId: string) => void;
}

export const ProductIntelligencePage: React.FC<ProductIntelligencePageProps> = ({
  onFilterBatchClaims,
  onOpenReport,
}) => {
  const [alerts, setAlerts] = React.useState<ProductAlert[]>(claimStore.getProductAlerts());
  const [batches, setBatches] = React.useState<Batch[]>(claimStore.getBatches());
  const [claims] = React.useState(claimStore.getClaims());
  const [providerType] = React.useState<ProviderType>(getRocketRideProviderType());
  const [aiConfigured, setAiConfigured] = React.useState(false);

  React.useEffect(() => {
    const update = () => {
      setAlerts(claimStore.getProductAlerts());
      setBatches(claimStore.getBatches());
    };
    update();
    const unsub = claimStore.subscribe(update);

    fetch('/api/ai/status')
      .then((r) => r.json())
      .then((d) => setAiConfigured(Boolean(d.configured)))
      .catch(() => {});

    return unsub;
  }, []);

  const modelDistributions = ProductIntelligenceService.computeModelDistribution(claims);
  const criticalAlert = alerts.find((a) => a.multiplier >= 3.0) || alerts[0];

  const handleGenerateReport = (alertId: string) => {
    const report = claimStore.generateEngineeringReport(alertId);
    onOpenReport(report.id);
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
      {/* PAGE HEADER */}
      <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', flexWrap: 'wrap', gap: '16px' }}>
        <div>
          <h1 className="page-title">Product Intelligence</h1>
          <p className="body-text" style={{ marginTop: '4px' }}>
            Detect abnormal component failure patterns before they become recalls.
          </p>
        </div>

        {/* Compact AI Status Item */}
        <div className="ai-status-pill">
          <span style={{ fontSize: '11px', fontWeight: 600, color: 'var(--text-muted)' }}>AI ENGINE</span>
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
      </div>

      {/* CRITICAL ALERT: Compact Alert Strip */}
      {criticalAlert && (
        <div className="critical-alert-strip">
          <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <span className="critical-alert-indicator">
                <span style={{ color: 'var(--critical)', fontSize: '8px' }}>●</span> CRITICAL ALERT
              </span>
              <span style={{ fontSize: '13px', fontWeight: 600, color: 'var(--text-primary)' }}>
                {criticalAlert.productModel} · Batch {criticalAlert.batchNumber}
              </span>
            </div>
            <div className="critical-alert-desc">
              {criticalAlert.componentName} failure rate is <strong style={{ color: 'var(--critical)' }}>{criticalAlert.multiplier.toFixed(1)}×</strong> above historical baseline ({criticalAlert.failureRate}% vs {criticalAlert.historicalBaseline}%).
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => onFilterBatchClaims(criticalAlert.batchNumber)}
            >
              <Filter size={12} />
              <span>Filter Claims ({criticalAlert.batchNumber})</span>
            </button>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => handleGenerateReport(criticalAlert.id)}
            >
              <FileText size={12} />
              <span>Advisory Report</span>
            </button>
          </div>
        </div>
      )}

      {/* FLEET HEALTH: Three Compact Metrics */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '16px' }}>
        <div className="kpi-card">
          <div className="kpi-title">Products Monitored</div>
          <div className="kpi-value">{modelDistributions.length}</div>
          <div className="kpi-subtitle">Active product lines</div>
        </div>

        <div className="kpi-card">
          <div className="kpi-title">Batches Monitored</div>
          <div className="kpi-value">{batches.length}</div>
          <div className="kpi-subtitle">Production lots across 3 facilities</div>
        </div>

        <div className="kpi-card">
          <div className="kpi-title">Active Anomalies</div>
          <div className="kpi-value" style={{ color: alerts.length > 0 ? 'var(--critical)' : 'var(--text-primary)' }}>
            {alerts.length}
          </div>
          <div className="kpi-subtitle">
            <span style={{ color: alerts.length > 0 ? 'var(--critical)' : 'var(--success)', fontWeight: 600 }}>
              {alerts.length > 0 ? 'Deviations require engineering review' : 'All lots nominal'}
            </span>
          </div>
        </div>
      </div>

      {/* FAILURE RATE ANALYSIS TABLE */}
      <div className="card">
        <div className="card-header">
          <span className="card-title">Failure Rate Analysis</span>
          <span className="small-label">Statistical lot deviations</span>
        </div>
        <div className="table-container">
          <table className="enterprise-table">
            <thead>
              <tr>
                <th>Product</th>
                <th>Batch</th>
                <th>Component</th>
                <th>Failure Rate</th>
                <th>Baseline</th>
                <th>Multiplier</th>
                <th>Status</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              {alerts.map((alert) => {
                const isCritical = alert.riskLevel === 'CRITICAL';
                return (
                  <tr key={alert.id}>
                    <td style={{ fontWeight: 600 }}>{alert.productModel}</td>
                    <td className="mono">{alert.batchNumber}</td>
                    <td>{alert.componentName}</td>
                    <td className="mono" style={{ fontWeight: 600, color: isCritical ? 'var(--critical)' : 'inherit' }}>
                      {alert.failureRate}%
                    </td>
                    <td style={{ color: 'var(--text-muted)' }}>{alert.historicalBaseline}%</td>
                    <td>
                      <strong className="mono" style={{ color: isCritical ? 'var(--critical)' : 'var(--warning)' }}>
                        {alert.multiplier.toFixed(1)}×
                      </strong>
                    </td>
                    <td>
                      <span className={`badge ${isCritical ? 'badge-critical' : 'badge-warning'}`}>
                        {isCritical ? 'CRITICAL' : 'ELEVATED'}
                      </span>
                    </td>
                    <td>
                      <button
                        className="btn btn-secondary btn-sm"
                        onClick={() => onFilterBatchClaims(alert.batchNumber)}
                        style={{ padding: '3px 8px', fontSize: '11px' }}
                      >
                        Inspect
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* BATCH HEALTH MATRIX */}
      <div className="card">
        <div className="card-header">
          <span className="card-title">Batch Health Matrix</span>
          <span className="small-label">All recorded production lots</span>
        </div>
        <div className="table-container">
          <table className="enterprise-table">
            <thead>
              <tr>
                <th>Batch Lot</th>
                <th>Model</th>
                <th>Manufacturing Facility</th>
                <th>Production Date</th>
                <th>Units Made</th>
                <th>Defects</th>
                <th>Defect Rate</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {batches.map((batch) => {
                const isAnomaly = batch.status === 'CRITICAL_DEFECT';
                const defectPct = ((batch.reportedDefectsCount / batch.totalUnitsManufactured) * 100).toFixed(1);
                return (
                  <tr key={batch.batchNumber}>
                    <td className="mono" style={{ fontWeight: 600 }}>{batch.batchNumber}</td>
                    <td>{batch.productModel}</td>
                    <td style={{ color: 'var(--text-secondary)' }}>{batch.facility}</td>
                    <td style={{ color: 'var(--text-muted)' }}>{batch.productionDate}</td>
                    <td className="mono">{batch.totalUnitsManufactured.toLocaleString()}</td>
                    <td className="mono" style={{ fontWeight: isAnomaly ? 600 : 'normal' }}>{batch.reportedDefectsCount}</td>
                    <td className="mono" style={{ fontWeight: 600, color: isAnomaly ? 'var(--critical)' : 'inherit' }}>
                      {defectPct}%
                    </td>
                    <td>
                      <span className={`badge ${isAnomaly ? 'badge-critical' : 'badge-success'}`}>
                        {isAnomaly ? 'ANOMALY' : 'NORMAL'}
                      </span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* RELIABILITY TRENDS */}
      <div className="card">
        <div className="card-header">
          <span className="card-title">Reliability Trends by Product Line</span>
          <span className="small-label">Historical fleet baseline</span>
        </div>
        <div className="card-body" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: '16px' }}>
          {modelDistributions.map((dist) => (
            <div
              key={dist.productModel}
              style={{
                border: '1px solid var(--border)',
                borderRadius: '8px',
                padding: '14px',
                backgroundColor: 'var(--surface-subtle)',
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
                <span style={{ fontSize: '13px', fontWeight: 650 }}>{dist.productModel}</span>
                <span className="badge badge-neutral">{dist.totalClaims} claims</span>
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', fontSize: '12px', marginTop: '10px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', color: 'var(--text-secondary)' }}>
                  <span>Top Component Defect:</span>
                  <span style={{ fontWeight: 600 }}>{dist.topComponent}</span>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', color: 'var(--text-secondary)' }}>
                  <span>Highest Defect Rate:</span>
                  <span className="mono" style={{ fontWeight: 600 }}>{dist.highestDefectRate.toFixed(1)}%</span>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
