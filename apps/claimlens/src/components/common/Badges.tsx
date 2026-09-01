import React from 'react';
import {
  Wrench,
  RefreshCw,
  RotateCcw,
  Ban,
  HelpCircle,
  CheckCircle2,
  AlertTriangle,
  XCircle,
  Clock,
  ShieldCheck,
} from 'lucide-react';
import { ClaimStatus, DecisionRecommendation, ReviewReason, WarrantyStatus } from '../../types';

export const RecommendationBadge: React.FC<{ recommendation: DecisionRecommendation; showIcon?: boolean }> = ({
  recommendation,
  showIcon = true,
}) => {
  switch (recommendation) {
    case 'REPAIR':
      return (
        <span className="badge badge-repair">
          {showIcon && <Wrench size={12} />}
          REPAIR
        </span>
      );
    case 'REPLACE':
      return (
        <span className="badge badge-replace">
          {showIcon && <RefreshCw size={12} />}
          REPLACE
        </span>
      );
    case 'REFUND':
      return (
        <span className="badge badge-refund">
          {showIcon && <RotateCcw size={12} />}
          REFUND
        </span>
      );
    case 'DENY':
      return (
        <span className="badge badge-deny">
          {showIcon && <Ban size={12} />}
          DENY
        </span>
      );
    case 'REQUEST_MORE_INFO':
      return (
        <span className="badge badge-info">
          {showIcon && <HelpCircle size={12} />}
          REQUEST INFO
        </span>
      );
  }
};

export const WarrantyBadge: React.FC<{ status: WarrantyStatus; showIcon?: boolean }> = ({
  status,
  showIcon = true,
}) => {
  switch (status) {
    case 'VALID':
      return (
        <span className="badge badge-valid">
          {showIcon && <ShieldCheck size={12} />}
          VALID
        </span>
      );
    case 'EXPIRED':
      return (
        <span className="badge badge-expired">
          {showIcon && <Clock size={12} />}
          EXPIRED
        </span>
      );
    case 'VOID_SUSPECTED_ABUSE':
      return (
        <span className="badge badge-void">
          {showIcon && <XCircle size={12} />}
          VOID (ABUSE)
        </span>
      );
    case 'UNVERIFIED':
      return (
        <span className="badge badge-info">
          {showIcon && <AlertTriangle size={12} />}
          UNVERIFIED
        </span>
      );
  }
};

export const ClaimStatusBadge: React.FC<{ status: ClaimStatus }> = ({ status }) => {
  switch (status) {
    case 'AUTOMATED':
      return (
        <span className="badge" style={{ backgroundColor: '#dbeafe', color: '#1e40af', border: '1px solid #bfdbfe' }}>
          <CheckCircle2 size={11} /> AUTOMATED
        </span>
      );
    case 'IN_REVIEW':
      return (
        <span className="badge badge-review">
          <Clock size={11} /> IN REVIEW
        </span>
      );
    case 'APPROVED':
      return (
        <span className="badge badge-valid">
          <CheckCircle2 size={11} /> APPROVED
        </span>
      );
    case 'OVERRIDDEN':
      return (
        <span className="badge" style={{ backgroundColor: '#fef3c7', color: '#92400e', border: '1px solid #fde68a' }}>
          <AlertTriangle size={11} /> OVERRIDDEN
        </span>
      );
    case 'REJECTED':
      return (
        <span className="badge badge-deny">
          <Ban size={11} /> REJECTED
        </span>
      );
    case 'INFO_REQUESTED':
      return (
        <span className="badge badge-info">
          <HelpCircle size={11} /> INFO REQUESTED
        </span>
      );
  }
};

export const ConfidenceGauge: React.FC<{ confidence: number; size?: 'sm' | 'md' }> = ({
  confidence,
  size = 'md',
}) => {
  const color =
    confidence >= 85
      ? 'var(--emerald-solid)'
      : confidence >= 70
      ? 'var(--amber-solid)'
      : 'var(--rose-solid)';

  return (
    <div className="confidence-meter" title={`AI Confidence: ${confidence}%`}>
      <div className="meter-track" style={{ width: size === 'sm' ? '60px' : '90px' }}>
        <div className="meter-fill" style={{ width: `${Math.min(100, Math.max(0, confidence))}%`, backgroundColor: color }} />
      </div>
      <span className="mono" style={{ fontWeight: 600, color, fontSize: size === 'sm' ? '0.72rem' : '0.8rem' }}>
        {confidence}%
      </span>
    </div>
  );
};

export const ReviewReasonBadge: React.FC<{ reason: ReviewReason }> = ({ reason }) => {
  const labels: Record<ReviewReason, string> = {
    LOW_CONFIDENCE: 'Low Confidence (<85%)',
    EVIDENCE_CONFLICT: 'Evidence Conflict',
    MISSING_DOCUMENTATION: 'Missing Documentation',
    WARRANTY_UNESTABLISHED: 'Unestablished Warranty',
    ACCIDENTAL_DAMAGE_SUSPECTED: 'Accidental Damage Suspected',
    AI_PIPELINE_FAILURE: 'Pipeline Processing Failure',
  };

  const isAlert = reason === 'ACCIDENTAL_DAMAGE_SUSPECTED' || reason === 'AI_PIPELINE_FAILURE';

  return (
    <span
      className="badge"
      style={{
        backgroundColor: isAlert ? '#fee2e2' : '#fef3c7',
        color: isAlert ? '#991b1b' : '#92400e',
        border: `1px solid ${isAlert ? '#fca5a5' : '#fde68a'}`,
        fontSize: '0.7rem',
      }}
    >
      <AlertTriangle size={10} />
      {labels[reason] || reason}
    </span>
  );
};
