import React from 'react';
import {
  Printer,
} from 'lucide-react';
import { claimStore } from '../services/claimStore';
import { Claim, EngineeringReport, RMA } from '../types';

interface ReportsPageProps {
  initialReportType?: 'rma' | 'defect' | 'summary';
  initialClaimId?: string;
  initialReportId?: string;
}

export const ReportsPage: React.FC<ReportsPageProps> = ({
  initialReportType = 'rma',
  initialClaimId,
  initialReportId,
}) => {
  const [activeTab, setActiveTab] = React.useState<'rma' | 'defect' | 'summary'>(initialReportType);

  const [claims, setClaims] = React.useState<Claim[]>(claimStore.getClaims());
  const [rmas, setRmas] = React.useState<RMA[]>(claimStore.getRMAs());
  const [reports, setReports] = React.useState<EngineeringReport[]>(claimStore.getEngineeringReports());

  const [selectedClaimId, setSelectedClaimId] = React.useState<string>(
    initialClaimId || (claims.length > 0 ? claims[0].id : '')
  );
  const [selectedRmaId, setSelectedRmaId] = React.useState<string>(
    rmas.length > 0 ? rmas[0].id : ''
  );
  const [selectedReportId, setSelectedReportId] = React.useState<string>(
    initialReportId || (reports.length > 0 ? reports[0].id : '')
  );

  React.useEffect(() => {
    const update = () => {
      setClaims(claimStore.getClaims());
      setRmas(claimStore.getRMAs());
      setReports(claimStore.getEngineeringReports());
    };
    update();
    return claimStore.subscribe(update);
  }, []);

  const handlePrint = () => {
    window.print();
  };

  const currentClaim = claims.find((c) => c.id === selectedClaimId) || claims[0];
  const currentRma =
    rmas.find((r) => r.id === selectedRmaId) ||
    rmas.find((r) => r.claimId === selectedClaimId) ||
    rmas[0];
  const currentReport =
    reports.find((r) => r.id === selectedReportId) ||
    reports[0];

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
      {/* Top Header & Tab Controls (Hidden during print) */}
      <div className="no-print" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '1rem' }}>
        <div>
          <h2 style={{ fontSize: '1.25rem', fontWeight: 700, color: 'var(--text-primary)' }}>
            Official Documentation & Engineering Reports
          </h2>
          <p style={{ fontSize: '0.8rem', color: 'var(--text-secondary)' }}>
            Generate and print verified Return Authorizations (RMA), Defect Advisories, and Claim Decision Summaries.
          </p>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
          {/* Document Type Switcher */}
          <div style={{ display: 'flex', backgroundColor: 'var(--bg-subtle)', padding: '3px', borderRadius: 6, border: '1px solid var(--border-light)' }}>
            <button
              style={{
                border: 'none',
                padding: '0.35rem 0.75rem',
                borderRadius: 4,
                fontSize: '0.78rem',
                fontWeight: 600,
                cursor: 'pointer',
                backgroundColor: activeTab === 'rma' ? '#ffffff' : 'transparent',
                color: activeTab === 'rma' ? 'var(--text-primary)' : 'var(--text-secondary)',
                boxShadow: activeTab === 'rma' ? 'var(--shadow-sm)' : 'none',
              }}
              onClick={() => setActiveTab('rma')}
            >
              RMA Authorization Slip
            </button>

            <button
              style={{
                border: 'none',
                padding: '0.35rem 0.75rem',
                borderRadius: 4,
                fontSize: '0.78rem',
                fontWeight: 600,
                cursor: 'pointer',
                backgroundColor: activeTab === 'defect' ? '#ffffff' : 'transparent',
                color: activeTab === 'defect' ? 'var(--text-primary)' : 'var(--text-secondary)',
                boxShadow: activeTab === 'defect' ? 'var(--shadow-sm)' : 'none',
              }}
              onClick={() => setActiveTab('defect')}
            >
              Product Defect Report
            </button>

            <button
              style={{
                border: 'none',
                padding: '0.35rem 0.75rem',
                borderRadius: 4,
                fontSize: '0.78rem',
                fontWeight: 600,
                cursor: 'pointer',
                backgroundColor: activeTab === 'summary' ? '#ffffff' : 'transparent',
                color: activeTab === 'summary' ? 'var(--text-primary)' : 'var(--text-secondary)',
                boxShadow: activeTab === 'summary' ? 'var(--shadow-sm)' : 'none',
              }}
              onClick={() => setActiveTab('summary')}
            >
              Claim Decision Summary
            </button>
          </div>

          <button className="btn btn-primary" onClick={handlePrint}>
            <Printer size={14} /> Print Document / Save PDF
          </button>
        </div>
      </div>

      {/* Selectors Bar (Hidden during print) */}
      <div className="no-print card" style={{ padding: '0.75rem 1.25rem', display: 'flex', alignItems: 'center', gap: '1rem', flexWrap: 'wrap' }}>
        {activeTab === 'rma' && (
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <span style={{ fontSize: '0.78rem', fontWeight: 600, color: 'var(--text-secondary)' }}>Select RMA Record:</span>
            <select
              className="form-select"
              style={{ width: 'auto', fontSize: '0.78rem' }}
              value={selectedRmaId}
              onChange={(e) => setSelectedRmaId(e.target.value)}
            >
              {rmas.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.rmaNumber} · {r.customerName} ({r.action})
                </option>
              ))}
            </select>
          </div>
        )}

        {activeTab === 'defect' && (
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <span style={{ fontSize: '0.78rem', fontWeight: 600, color: 'var(--text-secondary)' }}>Select Defect Investigation:</span>
            <select
              className="form-select"
              style={{ width: 'auto', fontSize: '0.78rem' }}
              value={selectedReportId}
              onChange={(e) => setSelectedReportId(e.target.value)}
            >
              {reports.map((rep) => (
                <option key={rep.id} value={rep.id}>
                  {rep.reportNumber} · {rep.productModel} (Batch {rep.targetBatch})
                </option>
              ))}
            </select>
          </div>
        )}

        {activeTab === 'summary' && (
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <span style={{ fontSize: '0.78rem', fontWeight: 600, color: 'var(--text-secondary)' }}>Select Claim Record:</span>
            <select
              className="form-select"
              style={{ width: 'auto', fontSize: '0.78rem' }}
              value={selectedClaimId}
              onChange={(e) => setSelectedClaimId(e.target.value)}
            >
              {claims.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.claimNumber} · {c.customer.name} ({c.aiDecision.recommendation})
                </option>
              ))}
            </select>
          </div>
        )}
      </div>

      {/* Printable Sheet Container */}
      <div
        className="print-document card"
        style={{
          backgroundColor: '#ffffff',
          padding: '2.5rem 3rem',
          maxWidth: '850px',
          margin: '0 auto',
          width: '100%',
          boxShadow: 'var(--shadow-md)',
          color: '#0f172a',
          fontSize: '0.85rem',
        }}
      >
        {/* ========================================================= */}
        {/* TAB 1: RETURN MERCHANDISE AUTHORIZATION (RMA) SLIP         */}
        {/* ========================================================= */}
        {activeTab === 'rma' && currentRma && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
            {/* Header with Barcode & Logo */}
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', borderBottom: '2px solid #0f172a', paddingBottom: '1rem' }}>
              <div>
                <div style={{ fontSize: '1.4rem', fontWeight: 800, letterSpacing: '-0.02em' }}>
                  NIVARA RETURN AUTHORIZATION
                </div>
                <div style={{ fontSize: '0.8rem', color: '#475569' }}>
                  Authorized Electronics Warranty Depot Return Slip
                </div>
              </div>

              <div style={{ textAlign: 'right' }}>
                <div className="mono" style={{ fontSize: '1.15rem', fontWeight: 800 }}>
                  {currentRma.rmaNumber}
                </div>
                <div style={{ fontSize: '0.72rem', color: '#64748b' }}>
                  ISSUED: {new Date(currentRma.authorizedAt).toLocaleDateString()} · EXPIRES: {new Date(currentRma.expiresAt).toLocaleDateString()}
                </div>
              </div>
            </div>

            {/* Visual Barcode Block */}
            <div style={{ backgroundColor: '#f8fafc', border: '1px dashed #94a3b8', borderRadius: 6, padding: '1rem', textAlign: 'center' }}>
              <div className="mono" style={{ fontSize: '1.35rem', letterSpacing: '0.25em', fontWeight: 800 }}>
                ||| | |||| || ||| |||| | ||||| ||| |||
              </div>
              <div className="mono" style={{ fontSize: '0.75rem', marginTop: '0.35rem', color: '#475569' }}>
                *{currentRma.barcodeValue}*
              </div>
              <div style={{ fontSize: '0.7rem', color: '#64748b', marginTop: '0.2rem' }}>
                Carrier: {currentRma.shippingCarrier} · Tracking: {currentRma.trackingNumber}
              </div>
            </div>

            {/* Address Columns */}
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '2rem' }}>
              <div style={{ border: '1px solid #e2e8f0', borderRadius: 6, padding: '1rem' }}>
                <div style={{ fontSize: '0.75rem', fontWeight: 700, textTransform: 'uppercase', color: '#64748b', marginBottom: '0.35rem' }}>
                  SHIP FROM (CUSTOMER)
                </div>
                <div style={{ fontWeight: 700, fontSize: '0.95rem' }}>{currentRma.customerName}</div>
                <div style={{ color: '#475569', marginTop: '0.2rem', lineHeight: 1.4 }}>
                  {currentRma.customerAddress}
                </div>
                <div className="mono" style={{ fontSize: '0.75rem', marginTop: '0.45rem', color: '#64748b' }}>
                  Claim Reference: {currentRma.claimNumber}
                </div>
              </div>

              <div style={{ border: '1px solid #e2e8f0', borderRadius: 6, padding: '1rem', backgroundColor: '#f8fafc' }}>
                <div style={{ fontSize: '0.75rem', fontWeight: 700, textTransform: 'uppercase', color: '#64748b', marginBottom: '0.35rem' }}>
                  SHIP TO (RETURN LOGISTICS HUB)
                </div>
                <div style={{ fontWeight: 700, fontSize: '0.95rem' }}>Nivara Electronics Depot Hub 4</div>
                <div style={{ color: '#475569', marginTop: '0.2rem', lineHeight: 1.4 }}>
                  {currentRma.returnCenterAddress}
                </div>
                <div className="mono" style={{ fontSize: '0.75rem', marginTop: '0.45rem', color: '#64748b' }}>
                  Attention: Inbound Quality Triage
                </div>
              </div>
            </div>

            {/* Product & Action Table */}
            <table style={{ width: '100%', borderCollapse: 'collapse', border: '1px solid #e2e8f0' }}>
              <thead>
                <tr style={{ backgroundColor: '#f1f5f9', textAlign: 'left', fontSize: '0.75rem' }}>
                  <th style={{ padding: '0.6rem 0.85rem', borderBottom: '1px solid #cbd5e1' }}>Product Model</th>
                  <th style={{ padding: '0.6rem 0.85rem', borderBottom: '1px solid #cbd5e1' }}>Serial Number</th>
                  <th style={{ padding: '0.6rem 0.85rem', borderBottom: '1px solid #cbd5e1' }}>Authorized Action</th>
                  <th style={{ padding: '0.6rem 0.85rem', borderBottom: '1px solid #cbd5e1' }}>Authorized By</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td style={{ padding: '0.75rem 0.85rem', fontWeight: 600 }}>{currentRma.productModel}</td>
                  <td className="mono" style={{ padding: '0.75rem 0.85rem' }}>{currentRma.serialNumber}</td>
                  <td style={{ padding: '0.75rem 0.85rem', fontWeight: 700, color: '#2563eb' }}>{currentRma.action}</td>
                  <td style={{ padding: '0.75rem 0.85rem', fontSize: '0.78rem', color: '#475569' }}>{currentRma.authorizedBy}</td>
                </tr>
              </tbody>
            </table>

            {/* Return Instructions */}
            <div style={{ border: '1px solid #e2e8f0', borderRadius: 6, padding: '1rem' }}>
              <div style={{ fontWeight: 700, fontSize: '0.85rem', marginBottom: '0.45rem' }}>
                Packing & Shipping Instructions
              </div>
              <ul style={{ paddingLeft: '1.2rem', color: '#475569', display: 'flex', flexDirection: 'column', gap: '0.25rem' }}>
                {currentRma.specialInstructions.map((ins: string, i: number) => (
                  <li key={i}>{ins}</li>
                ))}
              </ul>
            </div>

            {/* Signature & Disclaimer Footer */}
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '2rem', marginTop: '1rem', paddingTop: '1rem', borderTop: '1px solid #e2e8f0' }}>
              <div>
                <div style={{ height: '35px', borderBottom: '1px solid #94a3b8' }} />
                <div style={{ fontSize: '0.72rem', color: '#64748b', marginTop: '0.35rem' }}>Customer Signature / Date</div>
              </div>
              <div>
                <div style={{ height: '35px', borderBottom: '1px solid #94a3b8' }} />
                <div style={{ fontSize: '0.72rem', color: '#64748b', marginTop: '0.35rem' }}>Receiving Depot Quality Inspector Sign-off</div>
              </div>
            </div>
          </div>
        )}

        {/* ========================================================= */}
        {/* TAB 2: PRODUCT DEFECT ENGINEERING REPORT                 */}
        {/* ========================================================= */}
        {activeTab === 'defect' && currentReport && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', borderBottom: '2px solid #dc2626', paddingBottom: '1rem' }}>
              <div>
                <div style={{ fontSize: '1.35rem', fontWeight: 800, color: '#991b1b' }}>
                  ENGINEERING PRODUCT DEFECT ADVISORY
                </div>
                <div style={{ fontSize: '0.8rem', color: '#475569' }}>
                  Reliability Engineering & Quality Assurance Division
                </div>
              </div>

              <div style={{ textAlign: 'right' }}>
                <div className="mono" style={{ fontSize: '1.15rem', fontWeight: 800 }}>
                  {currentReport.reportNumber}
                </div>
                <div style={{ fontSize: '0.72rem', color: '#64748b' }}>
                  DATE: {new Date(currentReport.generatedAt).toLocaleDateString()}
                </div>
              </div>
            </div>

            {/* Defect Metrics Summary Box */}
            <div style={{ backgroundColor: '#fff5f5', border: '1px solid #fed7d7', borderRadius: 6, padding: '1rem' }}>
              <div style={{ fontWeight: 800, fontSize: '1rem', color: '#991b1b', marginBottom: '0.75rem' }}>
                {currentReport.title}
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '0.75rem', textAlign: 'center' }}>
                <div style={{ backgroundColor: '#ffffff', padding: '0.5rem', borderRadius: 4 }}>
                  <div style={{ fontSize: '0.7rem', color: '#64748b' }}>Target Batch</div>
                  <div className="mono" style={{ fontWeight: 800, fontSize: '1rem' }}>{currentReport.targetBatch}</div>
                </div>
                <div style={{ backgroundColor: '#ffffff', padding: '0.5rem', borderRadius: 4 }}>
                  <div style={{ fontSize: '0.7rem', color: '#64748b' }}>Observed Defect Rate</div>
                  <div className="mono" style={{ fontWeight: 800, fontSize: '1rem', color: '#dc2626' }}>
                    {currentReport.observedFailureRate}%
                  </div>
                </div>
                <div style={{ backgroundColor: '#ffffff', padding: '0.5rem', borderRadius: 4 }}>
                  <div style={{ fontSize: '0.7rem', color: '#64748b' }}>Baseline Rate</div>
                  <div className="mono" style={{ fontWeight: 800, fontSize: '1rem' }}>{currentReport.baselineFailureRate}%</div>
                </div>
                <div style={{ backgroundColor: '#ffffff', padding: '0.5rem', borderRadius: 4 }}>
                  <div style={{ fontSize: '0.7rem', color: '#64748b' }}>Deviation Multiplier</div>
                  <div className="mono" style={{ fontWeight: 800, fontSize: '1rem', color: '#b45309' }}>
                    {currentReport.anomalyMultiplier}x
                  </div>
                </div>
              </div>
            </div>

            {/* Root Cause Analysis */}
            <div style={{ border: '1px solid #e2e8f0', borderRadius: 6, padding: '1rem' }}>
              <div style={{ fontWeight: 700, fontSize: '0.85rem', marginBottom: '0.45rem', textTransform: 'uppercase', color: '#475569' }}>
                Root Cause Engineering Hypothesis & Metallurgy Findings
              </div>
              <div style={{ color: '#1e293b', lineHeight: 1.6, fontSize: '0.82rem' }}>
                {currentReport.rootCauseAnalysis}
              </div>
            </div>

            {/* Recommendation & Mitigation */}
            <div style={{ border: '1px solid #e2e8f0', borderRadius: 6, padding: '1rem', backgroundColor: '#f8fafc' }}>
              <div style={{ fontWeight: 700, fontSize: '0.85rem', marginBottom: '0.45rem', textTransform: 'uppercase', color: '#475569' }}>
                Recommended Corrective Action
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                <span
                  style={{
                    backgroundColor: '#fee2e2',
                    color: '#991b1b',
                    fontWeight: 800,
                    fontSize: '0.78rem',
                    padding: '0.25rem 0.65rem',
                    borderRadius: 4,
                  }}
                >
                  {currentReport.recommendation.replace(/_/g, ' ')}
                </span>
                <span style={{ fontSize: '0.8rem', color: '#334155' }}>
                  Quarantine remaining unsold units in Batch {currentReport.targetBatch} and initiate proactive customer service outreach.
                </span>
              </div>
            </div>

            {/* Sign-off */}
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', marginTop: '1.5rem', paddingTop: '1rem', borderTop: '1px solid #e2e8f0' }}>
              <div>
                <div style={{ fontWeight: 700 }}>{currentReport.engineeringLead}</div>
                <div style={{ fontSize: '0.75rem', color: '#64748b' }}>VP Quality & Reliability Engineering</div>
              </div>
              <div style={{ textAlign: 'right' }}>
                <div className="mono" style={{ fontSize: '0.75rem', color: '#64748b' }}>
                  Validated via Nivara Fault Intelligence Engine
                </div>
              </div>
            </div>
          </div>
        )}

        {/* ========================================================= */}
        {/* TAB 3: CLAIM DECISION SUMMARY                             */}
        {/* ========================================================= */}
        {activeTab === 'summary' && currentClaim && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', borderBottom: '2px solid #0f172a', paddingBottom: '1rem' }}>
              <div>
                <div style={{ fontSize: '1.35rem', fontWeight: 800 }}>
                  WARRANTY CLAIM DECISION SUMMARY
                </div>
                <div style={{ fontSize: '0.8rem', color: '#475569' }}>
                  Nivara Multi-Modal Triage & Audit Record
                </div>
              </div>

              <div style={{ textAlign: 'right' }}>
                <div className="mono" style={{ fontSize: '1.15rem', fontWeight: 800 }}>
                  {currentClaim.claimNumber}
                </div>
                <div style={{ fontSize: '0.72rem', color: '#64748b' }}>
                  FILED: {new Date(currentClaim.createdAt).toLocaleDateString()}
                </div>
              </div>
            </div>

            {/* Dossier Grid */}
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1.5rem' }}>
              <div style={{ border: '1px solid #e2e8f0', borderRadius: 6, padding: '0.85rem' }}>
                <div style={{ fontSize: '0.72rem', fontWeight: 700, color: '#64748b', textTransform: 'uppercase' }}>CUSTOMER</div>
                <div style={{ fontWeight: 700, marginTop: '0.2rem' }}>{currentClaim.customer.name}</div>
                <div style={{ fontSize: '0.78rem', color: '#475569' }}>{currentClaim.customer.email}</div>
                <div style={{ fontSize: '0.78rem', color: '#475569' }}>{currentClaim.customer.address}</div>
              </div>

              <div style={{ border: '1px solid #e2e8f0', borderRadius: 6, padding: '0.85rem' }}>
                <div style={{ fontSize: '0.72rem', fontWeight: 700, color: '#64748b', textTransform: 'uppercase' }}>PRODUCT & BATCH</div>
                <div style={{ fontWeight: 700, marginTop: '0.2rem' }}>{currentClaim.product.model}</div>
                <div className="mono" style={{ fontSize: '0.78rem', color: '#475569' }}>SN: {currentClaim.serialNumber}</div>
                <div className="mono" style={{ fontSize: '0.78rem', color: '#475569' }}>Batch: {currentClaim.productionBatch}</div>
              </div>
            </div>

            {/* Verdict Box */}
            <div style={{ backgroundColor: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: 6, padding: '1rem' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.5rem' }}>
                <div>
                  <span style={{ fontSize: '0.75rem', fontWeight: 700, color: '#64748b', textTransform: 'uppercase' }}>
                    DECISION RECOMMENDATION:
                  </span>
                  <span style={{ marginLeft: '0.5rem', fontWeight: 800, fontSize: '1rem', color: '#2563eb' }}>
                    {currentClaim.aiDecision.recommendation}
                  </span>
                </div>
                <div className="mono" style={{ fontWeight: 700 }}>
                  Confidence: {currentClaim.aiDecision.confidence}%
                </div>
              </div>

              <div style={{ fontSize: '0.8rem', color: '#334155', lineHeight: 1.5 }}>
                {currentClaim.aiDecision.reasoning.map((r: string, i: number) => (
                  <div key={i}>• {r}</div>
                ))}
              </div>
            </div>

            {/* Evidence Ledger */}
            <div style={{ border: '1px solid #e2e8f0', borderRadius: 6, padding: '1rem' }}>
              <div style={{ fontWeight: 700, fontSize: '0.8rem', textTransform: 'uppercase', color: '#64748b', marginBottom: '0.45rem' }}>
                Attached Multi-Modal Evidence
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.35rem' }}>
                {currentClaim.evidence.map((ev) => (
                  <div key={ev.id} style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.78rem', borderBottom: '1px solid #f1f5f9', paddingBottom: '0.25rem' }}>
                    <span>
                      <strong>{ev.title}</strong> {ev.filename ? `(${ev.filename})` : ''}
                    </span>
                    <span style={{ color: ev.verified ? '#059669' : '#d97706', fontWeight: 600 }}>
                      {ev.verified ? 'Verified' : 'Unverified'} ({Math.round(ev.relevanceScore * 100)}%)
                    </span>
                  </div>
                ))}
              </div>
            </div>

            {/* Financial estimate */}
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', backgroundColor: '#f1f5f9', padding: '0.75rem 1rem', borderRadius: 6 }}>
              <span style={{ fontWeight: 600 }}>Estimated Cost of Resolution:</span>
              <span className="mono" style={{ fontWeight: 800, fontSize: '1.05rem', color: '#16a34a' }}>
                ${currentClaim.aiDecision.estimatedCostUsd.toFixed(2)} USD
              </span>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
