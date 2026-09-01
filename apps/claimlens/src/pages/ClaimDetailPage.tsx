// =============================================================================
// Nivara Claim Detail — "Precision Operations"
// Forensic Investigation Workstation: 70/30 Split Layout, Sticky AI Panel, Rationale Override
// =============================================================================

import React from 'react';
import {
  ArrowLeft,
  CheckCircle2,
  AlertTriangle,
  FileText,
  Printer,
  ShieldCheck,
  UserCheck,
  HelpCircle,
} from 'lucide-react';
import { claimStore } from '../services/claimStore';
import {
  Claim,
  DecisionRecommendation,
  EvidenceSource,
} from '../types';
import { EvidenceCard } from '../components/evidence/EvidenceCard';
import { ProcessingTimeline } from '../components/timeline/ProcessingTimeline';

interface ClaimDetailPageProps {
  claimId: string;
  onBack: () => void;
  onOpenReport?: (reportType: 'rma' | 'summary', claimId: string) => void;
}

export const ClaimDetailPage: React.FC<ClaimDetailPageProps> = ({ claimId, onBack, onOpenReport }) => {
  const [claim, setClaim] = React.useState<Claim | undefined>(claimStore.getClaimById(claimId));
  const [overrideModalOpen, setOverrideModalOpen] = React.useState(false);
  const [overrideRec, setOverrideRec] = React.useState<DecisionRecommendation>('REPAIR');
  const [overrideReason, setOverrideReason] = React.useState('');
  const [overrideError, setOverrideError] = React.useState<string | null>(null);

  const [requestInfoModalOpen, setRequestInfoModalOpen] = React.useState(false);
  const [requestInfoNote, setRequestInfoNote] = React.useState('');

  const [selectedEvidencePreview, setSelectedEvidencePreview] = React.useState<EvidenceSource | null>(null);

  React.useEffect(() => {
    const update = () => setClaim(claimStore.getClaimById(claimId));
    update();
    return claimStore.subscribe(update);
  }, [claimId]);

  if (!claim) {
    return (
      <div style={{ textAlign: 'center', padding: '48px' }}>
        <h3 className="section-title">Claim Not Found</h3>
        <p className="body-text" style={{ margin: '8px 0 16px' }}>
          Could not locate claim record matching ID: {claimId}
        </p>
        <button className="btn btn-secondary" onClick={onBack}>
          <ArrowLeft size={14} /> Back to Claims List
        </button>
      </div>
    );
  }

  const handleApprove = () => {
    claimStore.updateClaimReview(claim.id, 'APPROVE', 'Operator reviewed and confirmed AI recommendation.');
  };

  const handleOverrideSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!overrideReason.trim()) {
      setOverrideError('Mandatory override justification / engineering rationale required.');
      return;
    }
    setOverrideError(null);
    claimStore.updateClaimReview(claim.id, 'OVERRIDE', overrideReason, overrideRec);
    setOverrideModalOpen(false);
    setOverrideReason('');
  };

  const handleRequestInfoSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!requestInfoNote.trim()) return;
    claimStore.updateClaimReview(claim.id, 'REQUEST_INFO', requestInfoNote);
    setRequestInfoModalOpen(false);
    setRequestInfoNote('');
  };

  const handleGenerateRma = () => {
    const action =
      claim.aiDecision.recommendation === 'REPAIR'
        ? 'REPAIR'
        : claim.aiDecision.recommendation === 'REPLACE'
        ? 'REPLACEMENT'
        : 'REFUND';
    claimStore.generateRMA(claim.id, action);
    if (onOpenReport) {
      onOpenReport('rma', claim.id);
    }
  };

  const isApproved = claim.status === 'APPROVED';
  const isInReview = claim.status === 'IN_REVIEW';

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
      {/* WORKSTATION HEADER */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: '16px',
          backgroundColor: 'var(--surface)',
          border: '1px solid var(--border)',
          borderRadius: '10px',
          padding: '16px 20px',
          boxShadow: 'var(--shadow-subtle)',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
          <button className="btn btn-secondary btn-sm" onClick={onBack} title="Back to Claims List">
            <ArrowLeft size={13} /> Back
          </button>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
              <span className="mono" style={{ fontSize: '20px', fontWeight: 650, color: 'var(--text-primary)' }}>
                CLAIM {claim.claimNumber}
              </span>
              <span className={`badge ${isApproved ? 'badge-success' : isInReview ? 'badge-warning' : 'badge-neutral'}`}>
                {claim.status.replace(/_/g, ' ')}
              </span>
            </div>
            <div style={{ fontSize: '13px', color: 'var(--text-secondary)', marginTop: '3px' }}>
              {claim.customer.name} · {claim.product.model} · Serial: <span className="mono">{claim.serialNumber}</span>
            </div>
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <button
            className="btn btn-secondary btn-sm"
            onClick={() => onOpenReport && onOpenReport('summary', claim.id)}
          >
            <Printer size={13} /> Print Summary
          </button>

          {['REPAIR', 'REPLACE', 'REFUND'].includes(claim.aiDecision.recommendation) && (
            <button className="btn btn-secondary btn-sm" onClick={handleGenerateRma}>
              <FileText size={13} /> RMA Slip
            </button>
          )}

          {isInReview && (
            <button className="btn btn-primary btn-sm" onClick={handleApprove}>
              <CheckCircle2 size={13} /> Approve
            </button>
          )}
        </div>
      </div>

      {/* Human Override Banner if present */}
      {claim.humanOverride && (
        <div
          style={{
            backgroundColor: 'var(--warning-subtle)',
            border: '1px solid #FDE68A',
            borderRadius: '8px',
            padding: '12px 16px',
            display: 'flex',
            alignItems: 'center',
            gap: '10px',
            fontSize: '13px',
            color: '#92400E',
          }}
        >
          <UserCheck size={16} color="var(--warning)" />
          <div>
            <strong>Human Override Recorded:</strong> Overridden to <strong>{claim.humanOverride.overriddenRecommendation}</strong> by {claim.humanOverride.overriddenBy}. Rationale: "{claim.humanOverride.reason}".
          </div>
        </div>
      )}

      {/* 2-COLUMN WORKSTATION LAYOUT: 70% MAIN, 30% RIGHT */}
      <div style={{ display: 'grid', gridTemplateColumns: '1.6fr 1fr', gap: '24px', alignItems: 'start' }}>
        {/* MAIN (70%) */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
          {/* 1. Claim Summary */}
          <div className="card">
            <div className="card-header">
              <span className="card-title">Claim Summary</span>
              <span className="small-label">Customer Narrative</span>
            </div>
            <div className="card-body" style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
              <div style={{ fontSize: '13px', lineHeight: 1.6, color: 'var(--text-primary)' }}>
                "{claim.customerComplaint}"
              </div>

              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(3, 1fr)',
                  gap: '12px',
                  paddingTop: '12px',
                  borderTop: '1px solid var(--border)',
                  fontSize: '12px',
                }}
              >
                <div>
                  <span style={{ color: 'var(--text-muted)' }}>Customer:</span>
                  <div style={{ fontWeight: 600 }}>{claim.customer.name}</div>
                  <div style={{ color: 'var(--text-secondary)' }}>{claim.customer.email}</div>
                </div>
                <div>
                  <span style={{ color: 'var(--text-muted)' }}>Product:</span>
                  <div style={{ fontWeight: 600 }}>{claim.product.model}</div>
                  <div className="mono" style={{ color: 'var(--text-secondary)' }}>Batch: {claim.productionBatch}</div>
                </div>
                <div>
                  <span style={{ color: 'var(--text-muted)' }}>Purchase Date:</span>
                  <div className="mono" style={{ fontWeight: 600 }}>{claim.warranty.purchaseDate}</div>
                  <div style={{ color: 'var(--text-secondary)' }}>Term: {claim.warranty.warrantyPeriodMonths} Months</div>
                </div>
              </div>
            </div>
          </div>

          {/* 2. Warranty Eligibility */}
          <div className="card">
            <div className="card-header">
              <span className="card-title">Warranty Eligibility</span>
              <span className={`badge ${claim.warranty.status === 'VALID' ? 'badge-success' : 'badge-danger'}`}>
                {claim.warranty.status}
              </span>
            </div>
            <div className="card-body" style={{ display: 'flex', flexDirection: 'column', gap: '8px', fontSize: '13px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <span style={{ color: 'var(--text-secondary)' }}>Coverage Status:</span>
                <strong>{claim.warranty.status === 'VALID' ? 'Within Active Warranty Period' : 'Expired Warranty'}</strong>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <span style={{ color: 'var(--text-secondary)' }}>Proof of Purchase Verification:</span>
                <span style={{ color: claim.warranty.proofOfPurchaseVerified ? 'var(--success)' : 'var(--warning)', fontWeight: 600 }}>
                  {claim.warranty.proofOfPurchaseVerified ? 'Verified via Retailer OCR' : 'Pending Document Confirmation'}
                </span>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <span style={{ color: 'var(--text-secondary)' }}>Terms Expiration:</span>
                <span className="mono">{claim.warranty.expirationDate}</span>
              </div>
            </div>
          </div>

          {/* 3. Evidence */}
          <div className="card">
            <div className="card-header">
              <span className="card-title">Evidence</span>
              <span className="small-label">{claim.evidence.length} sources</span>
            </div>
            <div className="card-body" style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
              {claim.evidence.map((ev: EvidenceSource) => (
                <EvidenceCard
                  key={ev.id}
                  evidence={ev}
                  onPreview={(e: EvidenceSource) => setSelectedEvidencePreview(e)}
                />
              ))}
            </div>
          </div>

          {/* 4. Detected Fault */}
          {claim.detectedFault && (
            <div className="card">
              <div className="card-header">
                <span className="card-title">Detected Fault</span>
                <span className="mono" style={{ fontSize: '12px', fontWeight: 600, color: 'var(--primary)' }}>
                  Code: {claim.detectedFault.faultCode}
                </span>
              </div>
              <div className="card-body" style={{ display: 'flex', flexDirection: 'column', gap: '8px', fontSize: '13px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <span style={{ fontWeight: 650 }}>{claim.detectedFault.componentName}</span>
                  <span className={`badge ${claim.detectedFault.severity === 'CRITICAL' ? 'badge-critical' : 'badge-warning'}`}>
                    {claim.detectedFault.severity} SEVERITY
                  </span>
                </div>
                <div style={{ color: 'var(--text-secondary)' }}>
                  {claim.detectedFault.description}
                </div>
                <div
                  style={{
                    display: 'grid',
                    gridTemplateColumns: 'repeat(3, 1fr)',
                    gap: '8px',
                    paddingTop: '8px',
                    borderTop: '1px solid var(--border)',
                    fontSize: '12px',
                  }}
                >
                  <div>
                    <span style={{ color: 'var(--text-muted)' }}>Category:</span>{' '}
                    <strong>{claim.detectedFault.category}</strong>
                  </div>
                  <div>
                    <span style={{ color: 'var(--text-muted)' }}>Labor Time:</span>{' '}
                    <strong className="mono">{claim.detectedFault.standardLaborHours} hrs</strong>
                  </div>
                  <div>
                    <span style={{ color: 'var(--text-muted)' }}>Part Cost:</span>{' '}
                    <strong className="mono">${claim.detectedFault.typicalPartCostUsd.toFixed(2)}</strong>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* 5. Contradictions */}
          <div className="card">
            <div className="card-header">
              <span className="card-title">Contradictions</span>
              <span className="small-label">
                {claim.aiDecision.contradictions.length > 0 ? `${claim.aiDecision.contradictions.length} flags` : '0 flags'}
              </span>
            </div>
            <div className="card-body">
              {claim.aiDecision.contradictions.length === 0 ? (
                <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '13px', color: 'var(--success)' }}>
                  <ShieldCheck size={15} />
                  <span>No factual contradictions or discrepancies identified. Narrative matches multi-modal evidence.</span>
                </div>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                  {claim.aiDecision.contradictions.map((c: string, idx: number) => (
                    <div
                      key={idx}
                      style={{
                        backgroundColor: 'var(--danger-subtle)',
                        border: '1px solid #FECACA',
                        borderRadius: '6px',
                        padding: '10px 12px',
                        fontSize: '13px',
                        color: 'var(--danger)',
                        display: 'flex',
                        alignItems: 'flex-start',
                        gap: '8px',
                      }}
                    >
                      <AlertTriangle size={14} style={{ flexShrink: 0, marginTop: 2 }} />
                      <span>{c}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* 6. Processing Timeline */}
          <div className="card">
            <div className="card-header">
              <span className="card-title">Processing Timeline</span>
              <span className="small-label">Audit History</span>
            </div>
            <div className="card-body">
              <ProcessingTimeline events={claim.timeline} />
            </div>
          </div>
        </div>

        {/* RIGHT (30% - Sticky Panel) */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '20px', position: 'sticky', top: '24px' }}>
          {/* AI Assessment */}
          <div className="card">
            <div className="card-header">
              <span className="card-title">AI Assessment</span>
              <span className="small-label">Policy Evaluation</span>
            </div>
            <div className="card-body" style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
              <div>
                <span className="small-label">Recommendation</span>
                <div style={{ fontSize: '20px', fontWeight: 650, color: 'var(--primary)', marginTop: '2px' }}>
                  {claim.aiDecision.recommendation}
                </div>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '8px', fontSize: '12px' }}>
                <div style={{ padding: '8px', backgroundColor: 'var(--surface-subtle)', borderRadius: '6px' }}>
                  <div style={{ color: 'var(--text-muted)' }}>Confidence</div>
                  <div className="mono" style={{ fontSize: '15px', fontWeight: 650, color: 'var(--text-primary)', marginTop: '2px' }}>
                    {claim.aiDecision.confidence}%
                  </div>
                </div>

                <div style={{ padding: '8px', backgroundColor: 'var(--surface-subtle)', borderRadius: '6px' }}>
                  <div style={{ color: 'var(--text-muted)' }}>Evidence</div>
                  <div style={{ fontSize: '13px', fontWeight: 600, color: 'var(--success)', marginTop: '2px' }}>
                    {claim.aiDecision.confidence >= 80 ? 'Strong' : 'Moderate'}
                  </div>
                </div>

                <div style={{ padding: '8px', backgroundColor: 'var(--surface-subtle)', borderRadius: '6px' }}>
                  <div style={{ color: 'var(--text-muted)' }}>Risk</div>
                  <div style={{ fontSize: '13px', fontWeight: 600, color: claim.aiDecision.contradictions.length > 0 ? 'var(--danger)' : 'var(--text-secondary)', marginTop: '2px' }}>
                    {claim.aiDecision.contradictions.length > 0 ? 'High' : 'Low'}
                  </div>
                </div>
              </div>

              {/* Rationale items */}
              <div>
                <span className="small-label">Reasoning</span>
                <ul style={{ paddingLeft: '16px', fontSize: '12px', color: 'var(--text-secondary)', marginTop: '4px', display: 'flex', flexDirection: 'column', gap: '4px' }}>
                  {claim.aiDecision.reasoning.map((r: string, i: number) => (
                    <li key={i}>{r}</li>
                  ))}
                </ul>
              </div>
            </div>
          </div>

          {/* Operator Actions */}
          <div className="card">
            <div className="card-header">
              <span className="card-title">Operator Actions</span>
              <span className="small-label">Adjudication</span>
            </div>
            <div className="card-body" style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
              {isInReview && (
                <button
                  className="btn btn-primary"
                  onClick={handleApprove}
                  style={{ width: '100%' }}
                >
                  <CheckCircle2 size={14} /> Approve AI Verdict
                </button>
              )}

              <button
                className="btn btn-secondary"
                onClick={() => setOverrideModalOpen(true)}
                style={{ width: '100%' }}
              >
                <AlertTriangle size={14} /> Override Recommendation
              </button>

              <button
                className="btn btn-secondary"
                onClick={() => setRequestInfoModalOpen(true)}
                style={{ width: '100%' }}
              >
                <HelpCircle size={14} /> Request Information
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Override Modal */}
      {overrideModalOpen && (
        <div className="modal-backdrop" onClick={() => setOverrideModalOpen(false)}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()}>
            <div className="card-header">
              <span className="card-title">Mandatory Justified Override</span>
              <button
                onClick={() => setOverrideModalOpen(false)}
                style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text-muted)' }}
              >
                ✕
              </button>
            </div>
            <form onSubmit={handleOverrideSubmit} style={{ padding: '20px', display: 'flex', flexDirection: 'column', gap: '14px' }}>
              {overrideError && (
                <div style={{ padding: '8px 12px', backgroundColor: 'var(--danger-subtle)', border: '1px solid #FECACA', borderRadius: '6px', color: 'var(--danger)', fontSize: '13px' }}>
                  {overrideError}
                </div>
              )}

              <div className="form-group">
                <label className="form-label">New Recommendation</label>
                <select
                  className="form-select"
                  value={overrideRec}
                  onChange={(e) => setOverrideRec(e.target.value as DecisionRecommendation)}
                >
                  <option value="REPAIR">REPAIR</option>
                  <option value="REPLACE">REPLACE</option>
                  <option value="REFUND">REFUND</option>
                  <option value="DENY">DENY</option>
                  <option value="REQUEST_MORE_INFO">REQUEST MORE INFO</option>
                </select>
              </div>

              <div className="form-group">
                <label className="form-label">Mandatory Override Justification / Engineering Rationale *</label>
                <textarea
                  className="form-textarea"
                  rows={3}
                  placeholder="State the engineering or customer service reason for overriding the AI recommendation..."
                  value={overrideReason}
                  onChange={(e) => setOverrideReason(e.target.value)}
                />
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px' }}>
                <button type="button" className="btn btn-secondary" onClick={() => setOverrideModalOpen(false)}>
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary">
                  Commit Override
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Request Info Modal */}
      {requestInfoModalOpen && (
        <div className="modal-backdrop" onClick={() => setRequestInfoModalOpen(false)}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()}>
            <div className="card-header">
              <span className="card-title">Request Customer Documentation</span>
              <button
                onClick={() => setRequestInfoModalOpen(false)}
                style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text-muted)' }}
              >
                ✕
              </button>
            </div>
            <form onSubmit={handleRequestInfoSubmit} style={{ padding: '20px', display: 'flex', flexDirection: 'column', gap: '14px' }}>
              <div className="form-group">
                <label className="form-label">Required Information Note</label>
                <textarea
                  className="form-textarea"
                  rows={3}
                  placeholder="Specify what proof of purchase or photo evidence is required from the customer..."
                  value={requestInfoNote}
                  onChange={(e) => setRequestInfoNote(e.target.value)}
                />
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px' }}>
                <button type="button" className="btn btn-secondary" onClick={() => setRequestInfoModalOpen(false)}>
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary">
                  Send Request
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Evidence Preview Modal */}
      {selectedEvidencePreview && (
        <div className="modal-backdrop" onClick={() => setSelectedEvidencePreview(null)}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()} style={{ maxWidth: '640px' }}>
            <div className="card-header">
              <span className="card-title">{selectedEvidencePreview.title}</span>
              <button
                onClick={() => setSelectedEvidencePreview(null)}
                style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text-muted)' }}
              >
                ✕
              </button>
            </div>
            <div style={{ padding: '20px', display: 'flex', flexDirection: 'column', gap: '12px' }}>
              <div style={{ fontSize: '13px', color: 'var(--text-secondary)' }}>
                {selectedEvidencePreview.extractedSnippet || 'Evidence document verified.'}
              </div>
              <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
                <button className="btn btn-secondary btn-sm" onClick={() => setSelectedEvidencePreview(null)}>
                  Close
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
