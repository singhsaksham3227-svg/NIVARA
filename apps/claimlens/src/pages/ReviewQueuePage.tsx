// =============================================================================
// Nivara Review Queue — "Precision Operations"
// Dense Operations Workbench: Fast Adjudication Table + Detail Review Workspace
// =============================================================================

import React from 'react';
import {
  CheckCircle2,
  AlertTriangle,
  HelpCircle,
  ExternalLink,
} from 'lucide-react';
import { claimStore } from '../services/claimStore';
import { Claim, DecisionRecommendation, ReviewItem, ReviewReason } from '../types';

interface ReviewQueuePageProps {
  onOpenClaim: (claimId: string) => void;
}

export const ReviewQueuePage: React.FC<ReviewQueuePageProps> = ({ onOpenClaim }) => {
  const [reviewItems, setReviewItems] = React.useState<ReviewItem[]>(claimStore.getReviewQueue());
  const [selectedClaimId, setSelectedClaimId] = React.useState<string | null>(
    reviewItems.length > 0 ? reviewItems[0].claimId : null
  );
  const [selectedClaim, setSelectedClaim] = React.useState<Claim | undefined>(
    reviewItems.length > 0 ? claimStore.getClaimById(reviewItems[0].claimId) : undefined
  );

  const [statusFilter, setStatusFilter] = React.useState<'PENDING' | 'RESOLVED' | 'ALL'>('PENDING');
  const [reasonFilter, setReasonFilter] = React.useState<string>('ALL');

  // Reviewer actions
  const [reviewerNote, setReviewerNote] = React.useState('');
  const [overrideChoice, setOverrideChoice] = React.useState<DecisionRecommendation>('REPAIR');
  const [actionErrorMsg, setActionErrorMsg] = React.useState<string | null>(null);
  const [actionSuccessMsg, setActionSuccessMsg] = React.useState<string | null>(null);

  React.useEffect(() => {
    const update = () => {
      const q = claimStore.getReviewQueue();
      setReviewItems(q);
      if (selectedClaimId) {
        setSelectedClaim(claimStore.getClaimById(selectedClaimId));
      } else if (q.length > 0) {
        setSelectedClaimId(q[0].claimId);
        setSelectedClaim(claimStore.getClaimById(q[0].claimId));
      }
    };
    update();
    return claimStore.subscribe(update);
  }, [selectedClaimId]);

  const filteredItems = reviewItems
    .filter((item) => (statusFilter === 'ALL' ? true : item.status === statusFilter))
    .filter((item) => {
      if (reasonFilter === 'ALL') return true;
      return item.reviewReasons.includes(reasonFilter as ReviewReason);
    });

  const selectClaim = (claimId: string) => {
    setSelectedClaimId(claimId);
    setSelectedClaim(claimStore.getClaimById(claimId));
    setActionSuccessMsg(null);
    setActionErrorMsg(null);
  };

  const handleApprove = () => {
    if (!selectedClaim) return;
    setActionErrorMsg(null);
    claimStore.updateClaimReview(
      selectedClaim.id,
      'APPROVE',
      reviewerNote || 'Reviewer approved AI recommendation after manual inspection.'
    );
    setReviewerNote('');
    setActionSuccessMsg(`Claim ${selectedClaim.claimNumber} APPROVED.`);
  };

  const handleOverride = () => {
    if (!selectedClaim) return;
    if (!reviewerNote.trim()) {
      setActionErrorMsg('Mandatory override justification / engineering rationale required.');
      return;
    }
    setActionErrorMsg(null);
    claimStore.updateClaimReview(selectedClaim.id, 'OVERRIDE', reviewerNote, overrideChoice);
    setReviewerNote('');
    setActionSuccessMsg(`Claim ${selectedClaim.claimNumber} OVERRIDDEN to ${overrideChoice}.`);
  };

  const handleRequestInfo = () => {
    if (!selectedClaim) return;
    if (!reviewerNote.trim()) {
      setActionErrorMsg('Please specify what information or document is requested.');
      return;
    }
    setActionErrorMsg(null);
    claimStore.updateClaimReview(selectedClaim.id, 'REQUEST_INFO', reviewerNote);
    setReviewerNote('');
    setActionSuccessMsg(`Customer documentation requested for ${selectedClaim.claimNumber}.`);
  };

  const formatReasonLabel = (r: ReviewReason) => {
    switch (r) {
      case 'EVIDENCE_CONFLICT':
        return 'Evidence Conflict';
      case 'LOW_CONFIDENCE':
        return 'Low Confidence';
      case 'MISSING_DOCUMENTATION':
        return 'Missing Docs';
      case 'WARRANTY_UNESTABLISHED':
        return 'Unverified Term';
      case 'ACCIDENTAL_DAMAGE_SUSPECTED':
        return 'Abuse Suspected';
      case 'AI_PIPELINE_FAILURE':
        return 'Pipeline Anomaly';
      default:
        return r;
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
      {/* Page Header */}
      <div>
        <h1 className="page-title">Review Queue</h1>
        <p className="body-text" style={{ marginTop: '4px' }}>
          Warranty claims requiring human judgment and engineering discretion.
        </p>
      </div>

      {/* Filters Bar */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: '12px',
          backgroundColor: 'var(--surface)',
          border: '1px solid var(--border)',
          borderRadius: '8px',
          padding: '10px 16px',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
          {(['PENDING', 'RESOLVED', 'ALL'] as const).map((tab) => (
            <button
              key={tab}
              type="button"
              onClick={() => setStatusFilter(tab)}
              className={`btn btn-sm ${statusFilter === tab ? 'btn-primary' : 'btn-secondary'}`}
              style={{ padding: '4px 10px', fontSize: '12px' }}
            >
              {tab === 'PENDING' ? 'Pending Review' : tab === 'RESOLVED' ? 'Resolved' : 'All Claims'}
            </button>
          ))}
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <label className="small-label" style={{ margin: 0 }}>Reason Filter:</label>
          <select
            className="form-select"
            value={reasonFilter}
            onChange={(e) => setReasonFilter(e.target.value)}
            style={{ width: 'auto', height: '32px', fontSize: '12px', padding: '4px 10px' }}
          >
            <option value="ALL">All Reasons</option>
            <option value="EVIDENCE_CONFLICT">Evidence Conflict</option>
            <option value="LOW_CONFIDENCE">Low Confidence</option>
            <option value="MISSING_DOCUMENTATION">Missing Documents</option>
            <option value="WARRANTY_UNESTABLISHED">Unverified Term</option>
            <option value="ACCIDENTAL_DAMAGE_SUSPECTED">Suspected Abuse</option>
            <option value="AI_PIPELINE_FAILURE">Pipeline Anomaly</option>
          </select>
        </div>
      </div>

      {/* DENSE REVIEW TABLE */}
      <div className="card">
        <div className="card-header">
          <span className="card-title">Claims Requiring Discretionary Review</span>
          <span className="small-label">{filteredItems.length} records</span>
        </div>
        <div className="table-container">
          <table className="enterprise-table">
            <thead>
              <tr>
                <th>Claim</th>
                <th>Product</th>
                <th>Issue</th>
                <th>Reason</th>
                <th>AI Confidence</th>
                <th>Age</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              {filteredItems.map((item) => {
                const claim = claimStore.getClaimById(item.claimId);
                if (!claim) return null;
                const isSelected = selectedClaimId === claim.id;
                const primaryReason = item.reviewReasons[0] || 'LOW_CONFIDENCE';
                const isCriticalReason = primaryReason === 'EVIDENCE_CONFLICT' || primaryReason === 'ACCIDENTAL_DAMAGE_SUSPECTED';

                return (
                  <tr
                    key={item.id}
                    onClick={() => selectClaim(claim.id)}
                    style={{
                      backgroundColor: isSelected ? 'var(--primary-subtle)' : undefined,
                    }}
                  >
                    <td className="mono" style={{ fontWeight: 600 }}>{claim.claimNumber}</td>
                    <td style={{ fontWeight: 500 }}>{claim.product.model}</td>
                    <td style={{ color: 'var(--text-secondary)', maxWidth: '280px', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                      {claim.customerComplaint}
                    </td>
                    <td>
                      <span className={`badge ${isCriticalReason ? 'badge-critical' : 'badge-warning'}`}>
                        {formatReasonLabel(primaryReason)}
                      </span>
                    </td>
                    <td>
                      <span className="mono" style={{ fontWeight: 600 }}>{claim.aiDecision.confidence}%</span>
                    </td>
                    <td style={{ color: 'var(--text-muted)' }}>
                      {Math.max(1, Math.round((Date.now() - new Date(item.createdAt).getTime()) / (1000 * 60 * 60)))}h ago
                    </td>
                    <td>
                      <button
                        type="button"
                        className="btn btn-secondary btn-sm"
                        onClick={(e) => {
                          e.stopPropagation();
                          selectClaim(claim.id);
                        }}
                        style={{ padding: '3px 8px', fontSize: '11px' }}
                      >
                        Review
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* REVIEW WORKSPACE (When a claim is selected) */}
      {selectedClaim && (
        <div className="card" style={{ borderLeft: '4px solid var(--primary)' }}>
          <div className="card-header">
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <span className="card-title">Review Workspace: {selectedClaim.claimNumber}</span>
              <span className="badge badge-warning">IN REVIEW</span>
            </div>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => onOpenClaim(selectedClaim.id)}
            >
              <span>Full Dossier</span>
              <ExternalLink size={12} />
            </button>
          </div>
          <div className="card-body" style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
            {actionSuccessMsg && (
              <div style={{ padding: '10px 12px', backgroundColor: 'var(--success-subtle)', border: '1px solid #A7F3D0', borderRadius: '6px', color: 'var(--success)', fontSize: '13px' }}>
                {actionSuccessMsg}
              </div>
            )}
            {actionErrorMsg && (
              <div style={{ padding: '10px 12px', backgroundColor: 'var(--danger-subtle)', border: '1px solid #FECACA', borderRadius: '6px', color: 'var(--danger)', fontSize: '13px' }}>
                {actionErrorMsg}
              </div>
            )}

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '12px', fontSize: '13px' }}>
              <div>
                <span className="small-label">Customer & Product</span>
                <div style={{ fontWeight: 600, marginTop: '2px' }}>{selectedClaim.customer.name}</div>
                <div style={{ color: 'var(--text-secondary)' }}>{selectedClaim.product.model}</div>
                <div className="mono" style={{ color: 'var(--text-muted)' }}>SN: {selectedClaim.serialNumber}</div>
              </div>

              <div>
                <span className="small-label">AI Recommendation</span>
                <div style={{ fontSize: '15px', fontWeight: 650, color: 'var(--primary)', marginTop: '2px' }}>
                  {selectedClaim.aiDecision.recommendation} ({selectedClaim.aiDecision.confidence}%)
                </div>
                <div style={{ color: 'var(--text-secondary)' }}>
                  Est. Cost: ${selectedClaim.aiDecision.estimatedCostUsd.toFixed(2)}
                </div>
              </div>

              <div>
                <span className="small-label">Exceptions Requiring Attention</span>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '4px', marginTop: '4px' }}>
                  {selectedClaim.aiDecision.reviewReasons.map((r, i) => (
                    <span key={i} className="badge badge-warning">
                      {formatReasonLabel(r as ReviewReason)}
                    </span>
                  ))}
                </div>
              </div>
            </div>

            {/* Complaint and Contradictions */}
            <div style={{ padding: '12px', backgroundColor: 'var(--surface-subtle)', borderRadius: '6px', border: '1px solid var(--border)', fontSize: '13px' }}>
              <strong>Reported Complaint:</strong> "{selectedClaim.customerComplaint}"
            </div>

            {selectedClaim.aiDecision.contradictions.length > 0 && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                <span className="small-label" style={{ color: 'var(--danger)' }}>Flagged Contradictions:</span>
                {selectedClaim.aiDecision.contradictions.map((c, i) => (
                  <div key={i} style={{ padding: '8px 12px', backgroundColor: 'var(--danger-subtle)', border: '1px solid #FECACA', borderRadius: '4px', fontSize: '12px', color: 'var(--danger)' }}>
                    {c}
                  </div>
                ))}
              </div>
            )}

            {/* Reviewer Note / Rationale Entry */}
            <div className="form-group">
              <label className="form-label">Reviewer Engineering Note / Override Rationale *</label>
              <textarea
                className="form-textarea"
                rows={2}
                placeholder="Enter operator rationale before committing approval or override..."
                value={reviewerNote}
                onChange={(e) => setReviewerNote(e.target.value)}
              />
            </div>

            {/* Actions Bar */}
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '12px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <select
                  className="form-select"
                  value={overrideChoice}
                  onChange={(e) => setOverrideChoice(e.target.value as DecisionRecommendation)}
                  style={{ width: 'auto', height: '34px', fontSize: '12px' }}
                >
                  <option value="REPAIR">OVERRIDE TO REPAIR</option>
                  <option value="REPLACE">OVERRIDE TO REPLACE</option>
                  <option value="REFUND">OVERRIDE TO REFUND</option>
                  <option value="DENY">OVERRIDE TO DENY</option>
                </select>
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={handleOverride}
                >
                  <AlertTriangle size={13} /> Commit Override
                </button>
              </div>

              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={handleRequestInfo}
                >
                  <HelpCircle size={13} /> Request Info
                </button>
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={handleApprove}
                >
                  <CheckCircle2 size={13} /> Approve Recommendation
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
