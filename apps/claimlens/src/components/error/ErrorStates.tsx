import React from 'react';
import {
  AlertOctagon,
  AlertTriangle,
  FileWarning,
  Clock,
  ServerCrash,
  FileX2,
  FileQuestion,
  UserCheck,
  RotateCcw,
} from 'lucide-react';

export type ErrorStateType =
  | 'ROCKETRIDE_UNAVAILABLE'
  | 'MODEL_TIMEOUT'
  | 'PROCESSING_FAILURE'
  | 'MALFORMED_RESPONSE'
  | 'INVALID_FILE'
  | 'UNSUPPORTED_FILE'
  | 'MISSING_INFORMATION'
  | 'CLAIM_REQUIRES_HUMAN_REVIEW';

interface ErrorStateProps {
  type: ErrorStateType;
  message?: string;
  details?: string;
  onRetry?: () => void;
  onEscalateToHuman?: () => void;
}

export const ErrorStateDisplay: React.FC<ErrorStateProps> = ({
  type,
  message,
  details,
  onRetry,
  onEscalateToHuman,
}) => {
  const getErrorConfig = () => {
    switch (type) {
      case 'ROCKETRIDE_UNAVAILABLE':
        return {
          icon: <ServerCrash size={32} color="#dc2626" />,
          title: 'RocketRide Workflow Engine Unavailable',
          defaultMessage: 'Cannot connect to the RocketRide DAP service host (api.rocketride.ai:443).',
          explanation:
            'Nivara policy strictly prohibits producing silent or synthetic decisions when the load-bearing RocketRide workflow engine is unreachable.',
          actionLabel: 'Escalate to Review Queue',
          colorBg: '#fef2f2',
          borderColor: '#fecaca',
        };
      case 'MODEL_TIMEOUT':
        return {
          icon: <Clock size={32} color="#d97706" />,
          title: 'AI Multi-Modal Inference Timeout (>15s)',
          defaultMessage: 'Vision inspection and telemetry analysis pipeline exceeded maximum latency threshold.',
          explanation:
            'Automated decision is blocked to prevent stale or truncated reasoning. Routed to human operations.',
          actionLabel: 'Assign to Reviewer',
          colorBg: '#fffbeb',
          borderColor: '#fde68a',
        };
      case 'PROCESSING_FAILURE':
        return {
          icon: <AlertOctagon size={32} color="#dc2626" />,
          title: 'Pipeline Node Processing Failure',
          defaultMessage: 'RocketRide document extraction node failed while parsing uploaded receipt.',
          explanation:
            'Pipeline execution halted at OCR stage. Safety policy requires human verification of documentation.',
          actionLabel: 'Route to Review Queue',
          colorBg: '#fef2f2',
          borderColor: '#fecaca',
        };
      case 'MALFORMED_RESPONSE':
        return {
          icon: <FileWarning size={32} color="#d97706" />,
          title: 'Malformed AI Pipeline Response Intercepted',
          defaultMessage: 'RocketRide payload validation failed: schema mismatch or missing mandatory decision keys.',
          explanation:
            'The system rejected unvalidated output. Automated decision aborted and claim escalated.',
          actionLabel: 'Escalate to Human',
          colorBg: '#fffbeb',
          borderColor: '#fde68a',
        };
      case 'INVALID_FILE':
        return {
          icon: <FileX2 size={32} color="#dc2626" />,
          title: 'Corrupted or Unreadable File Uploaded',
          defaultMessage: 'The uploaded file payload contains invalid header bytes or checksum mismatch.',
          explanation: 'File cannot be passed into the multi-modal evidence ingestion pipeline.',
          actionLabel: 'Request Re-upload',
          colorBg: '#fef2f2',
          borderColor: '#fecaca',
        };
      case 'UNSUPPORTED_FILE':
        return {
          icon: <FileWarning size={32} color="#d97706" />,
          title: 'Unsupported File Format',
          defaultMessage: 'File extension is not supported for automated telemetry or image inspection.',
          explanation: 'Supported formats: PDF, PNG, JPG, WEBP, MP3, M4A, WAV, CSV.',
          actionLabel: 'Choose Supported Format',
          colorBg: '#fffbeb',
          borderColor: '#fde68a',
        };
      case 'MISSING_INFORMATION':
        return {
          icon: <FileQuestion size={32} color="#d97706" />,
          title: 'Mandatory Claim Information Missing',
          defaultMessage: 'Proof of purchase invoice or product serial number is missing.',
          explanation:
            'Warranty eligibility cannot be confirmed. System cannot issue repair or replacement authorizations without proof of sale.',
          actionLabel: 'Request More Information',
          colorBg: '#fffbeb',
          borderColor: '#fde68a',
        };
      case 'CLAIM_REQUIRES_HUMAN_REVIEW':
        return {
          icon: <AlertTriangle size={32} color="#d97706" />,
          title: 'Human Review Mandatory',
          defaultMessage: 'Claim contains evidence contradictions, low confidence (<85%), or suspected accidental trauma.',
          explanation: 'AI triage recommendations on high-risk or ambiguous claims require human review sign-off.',
          actionLabel: 'Open Review Queue',
          colorBg: '#fffbeb',
          borderColor: '#fde68a',
        };
    }
  };

  const config = getErrorConfig();

  return (
    <div
      style={{
        backgroundColor: config.colorBg,
        border: `1px solid ${config.borderColor}`,
        borderRadius: '8px',
        padding: '1.25rem',
        display: 'flex',
        flexDirection: 'column',
        gap: '0.75rem',
      }}
    >
      <div style={{ display: 'flex', alignItems: 'flex-start', gap: '0.85rem' }}>
        <div style={{ flexShrink: 0, marginTop: '2px' }}>{config.icon}</div>
        <div style={{ flex: 1 }}>
          <div style={{ fontWeight: 700, fontSize: '0.95rem', color: 'var(--text-primary)' }}>
            {config.title}
          </div>
          <div style={{ fontSize: '0.84rem', color: 'var(--text-secondary)', marginTop: '0.25rem' }}>
            {message || config.defaultMessage}
          </div>
          <div
            style={{
              fontSize: '0.78rem',
              color: 'var(--text-tertiary)',
              marginTop: '0.45rem',
              backgroundColor: 'rgba(255, 255, 255, 0.7)',
              padding: '0.5rem 0.75rem',
              borderRadius: '4px',
              borderLeft: '3px solid #64748b',
            }}
          >
            <strong>Safety Invariant:</strong> {config.explanation}
          </div>

          {details && (
            <div
              className="mono"
              style={{
                fontSize: '0.72rem',
                color: '#64748b',
                backgroundColor: 'rgba(0,0,0,0.04)',
                padding: '0.35rem 0.55rem',
                borderRadius: '4px',
                marginTop: '0.45rem',
              }}
            >
              Trace: {details}
            </div>
          )}
        </div>
      </div>

      <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.5rem', marginTop: '0.25rem' }}>
        {onRetry && (
          <button className="btn btn-secondary btn-sm" onClick={onRetry}>
            <RotateCcw size={12} /> Retry Pipeline
          </button>
        )}
        {onEscalateToHuman && (
          <button className="btn btn-primary btn-sm" onClick={onEscalateToHuman}>
            <UserCheck size={12} /> {config.actionLabel}
          </button>
        )}
      </div>
    </div>
  );
};
