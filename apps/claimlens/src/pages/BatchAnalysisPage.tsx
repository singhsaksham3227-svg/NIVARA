// =============================================================================
// Nivara Batch Analysis — "Precision Operations"
// High-Throughput Claims Ingestion & Unsupervised Defect Clustering Workspace
// =============================================================================

import React from 'react';
import {
  Play,
  Upload,
} from 'lucide-react';
import { getRocketRideProvider, BatchAnalysisResult, BatchAnalysisPattern } from '../services/rocketride';

interface BatchAnalysisPageProps {
  onOpenAlertReport?: (alertId: string) => void;
}

export const BatchAnalysisPage: React.FC<BatchAnalysisPageProps> = () => {
  const [selectedFile, setSelectedFile] = React.useState<{ name: string; size: number; count: number } | null>({
    name: 'historical_warranty_claims_2026_q1.csv',
    size: 142000,
    count: 1250,
  });
  const [rawCsvContent, setRawCsvContent] = React.useState<string | undefined>();
  const [isProcessing, setIsProcessing] = React.useState(false);
  const [progressPercent, setProgressPercent] = React.useState(0);
  const [processedCount, setProcessedCount] = React.useState(0);
  const [result, setResult] = React.useState<BatchAnalysisResult | null>(null);

  const handleRunBatchAnalysis = async () => {
    if (!selectedFile) return;

    setIsProcessing(true);
    setProgressPercent(20);
    setProcessedCount(250);

    await new Promise((r) => setTimeout(r, 400));
    setProgressPercent(50);
    setProcessedCount(625);

    await new Promise((r) => setTimeout(r, 450));
    setProgressPercent(82);
    setProcessedCount(1024);

    const provider = getRocketRideProvider();
    const batchResult = await provider.analyzeBatch(selectedFile.name, selectedFile.count, rawCsvContent);

    await new Promise((r) => setTimeout(r, 350));
    setProgressPercent(100);
    setProcessedCount(selectedFile.count);
    setIsProcessing(false);
    setResult(batchResult);
  };

  const loadSampleDataset = () => {
    setSelectedFile({
      name: 'historical_warranty_claims_2026_q1.csv',
      size: 142000,
      count: 1250,
    });
    setRawCsvContent(undefined);
    setResult(null);
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
      {/* Header */}
      <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', flexWrap: 'wrap', gap: '16px' }}>
        <div>
          <h1 className="page-title">Batch Analysis</h1>
          <p className="body-text" style={{ marginTop: '4px' }}>
            Analyze historical warranty claims to identify product and production anomalies.
          </p>
        </div>

        <div style={{ display: 'flex', gap: '8px' }}>
          <button className="btn btn-secondary btn-sm" onClick={loadSampleDataset}>
            Load 1,250 Records Sample
          </button>
        </div>
      </div>

      {/* Upload Dropzone Area */}
      <div className="card">
        <div className="card-header">
          <span className="card-title">Ingestion File</span>
          <span className="small-label">CSV Source</span>
        </div>
        <div className="card-body" style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
          <div className="dropzone">
            <input
              type="file"
              id="csv-upload"
              style={{ display: 'none' }}
              accept=".csv"
              onChange={async (e) => {
                const file = e.target.files?.[0];
                if (file) {
                  const text = await file.text();
                  const lineCount = Math.max(1, text.trim().split('\n').length - 1);
                  setSelectedFile({ name: file.name, size: file.size, count: lineCount });
                  setRawCsvContent(text);
                  setResult(null);
                }
              }}
            />
            <label htmlFor="csv-upload" style={{ cursor: 'pointer', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '6px' }}>
              <Upload size={22} color="var(--primary)" />
              <span style={{ fontSize: '13px', fontWeight: 600 }}>Click to select or drag warranty CSV</span>
              <span className="mono" style={{ fontSize: '11px', color: 'var(--text-muted)' }}>
                {selectedFile ? `${selectedFile.name} (${selectedFile.count.toLocaleString()} rows)` : 'No file chosen'}
              </span>
            </label>
          </div>

          <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
            <button
              type="button"
              className="btn btn-primary"
              onClick={handleRunBatchAnalysis}
              disabled={isProcessing || !selectedFile}
            >
              <Play size={13} />
              <span>Execute Ingestion & Clustering</span>
            </button>
          </div>
        </div>
      </div>

      {/* COMPACT PROCESSING SECTION */}
      {isProcessing && (
        <div className="card" style={{ borderLeft: '4px solid var(--primary)' }}>
          <div className="card-body" style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span className="small-label" style={{ color: 'var(--primary)' }}>PROCESSING {selectedFile?.count.toLocaleString()} RECORDS</span>
              <span className="mono" style={{ fontSize: '12px', fontWeight: 600 }}>{progressPercent}%</span>
            </div>

            {/* Compact Progress Bar */}
            <div style={{ height: '8px', backgroundColor: 'var(--surface-subtle)', borderRadius: '4px', overflow: 'hidden', border: '1px solid var(--border)' }}>
              <div style={{ width: `${progressPercent}%`, height: '100%', backgroundColor: 'var(--primary)', transition: 'width 0.3s ease' }} />
            </div>

            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '12px', color: 'var(--text-secondary)' }}>
              <div>Records processed: <strong className="mono">{processedCount.toLocaleString()} / {selectedFile?.count.toLocaleString()}</strong></div>
              <div>Throughput: <strong className="mono">~2,150 records/sec</strong></div>
            </div>
          </div>
        </div>
      )}

      {/* RESULTS TABLE */}
      {result && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
          {/* Summary KPIs */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '16px' }}>
            <div className="kpi-card">
              <div className="kpi-title">Records Analyzed</div>
              <div className="kpi-value">{result.totalRecords.toLocaleString()}</div>
              <div className="kpi-subtitle">Ingested in {result.processingTimeSeconds}s</div>
            </div>

            <div className="kpi-card">
              <div className="kpi-title">Defect Clusters</div>
              <div className="kpi-value">{result.detectedPatterns.length}</div>
              <div className="kpi-subtitle">Component fault patterns</div>
            </div>

            <div className="kpi-card">
              <div className="kpi-title">Critical Anomalies</div>
              <div className="kpi-value" style={{ color: 'var(--critical)' }}>
                {result.alerts.length}
              </div>
              <div className="kpi-subtitle">Statistically significant lots</div>
            </div>

            <div className="kpi-card">
              <div className="kpi-title">Est. Warranty Exposure</div>
              <div className="kpi-value">
                ${Math.round(result.detectedPatterns.reduce((acc: number, p: BatchAnalysisPattern) => acc + (p.affectedCount * 385), 0) / 1000).toLocaleString()}k
              </div>
              <div className="kpi-subtitle">Est. parts & labor cost</div>
            </div>
          </div>

          {/* Clusters Table */}
          <div className="card">
            <div className="card-header">
              <span className="card-title">Identified Defect Clusters & Signatures</span>
              <span className="small-label">{result.detectedPatterns.length} clusters identified</span>
            </div>
            <div className="table-container">
              <table className="enterprise-table">
                <thead>
                  <tr>
                    <th>Cluster</th>
                    <th>Suspected Component</th>
                    <th>Fault Code</th>
                    <th>Volume</th>
                    <th>Observed Rate</th>
                    <th>Baseline</th>
                    <th>Multiplier</th>
                    <th>Risk</th>
                  </tr>
                </thead>
                <tbody>
                  {result.detectedPatterns.map((p: BatchAnalysisPattern, idx: number) => {
                    const isCritical = p.severity === 'CRITICAL';
                    return (
                      <tr key={idx}>
                        <td className="mono" style={{ fontWeight: 600 }}>CLST-0{idx + 1}</td>
                        <td style={{ fontWeight: 500 }}>{p.componentName}</td>
                        <td className="mono">{p.faultCode}</td>
                        <td className="mono">{p.affectedCount.toLocaleString()}</td>
                        <td className="mono" style={{ fontWeight: 600, color: isCritical ? 'var(--critical)' : 'inherit' }}>
                          {p.failureRate.toFixed(1)}%
                        </td>
                        <td style={{ color: 'var(--text-muted)' }}>{p.baselineRate.toFixed(1)}%</td>
                        <td>
                          <strong className="mono" style={{ color: isCritical ? 'var(--critical)' : 'var(--success)' }}>
                            {p.anomalyMultiplier.toFixed(1)}×
                          </strong>
                        </td>
                        <td>
                          <span className={`badge ${isCritical ? 'badge-critical' : 'badge-neutral'}`}>
                            {p.severity}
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
      )}
    </div>
  );
};
