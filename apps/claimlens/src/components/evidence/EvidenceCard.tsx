// =============================================================================
// Nivara Forensic Evidence Card — "Precision Operations"
// Explicit Separation of OBSERVED Physical Facts vs INFERRED Hypotheses
// =============================================================================

import React from 'react';
import {
  FileText,
  Image as ImageIcon,
  Cpu,
  MessageSquare,
  Search,
} from 'lucide-react';
import { EvidenceSource } from '../../types';

interface EvidenceCardProps {
  evidence: EvidenceSource;
  onPreview?: (ev: EvidenceSource) => void;
}

export const EvidenceCard: React.FC<EvidenceCardProps> = ({ evidence, onPreview }) => {
  const confidencePct = Math.round((evidence.relevanceScore ?? 0.88) * 100);

  return (
    <div
      style={{
        border: '1px solid var(--border)',
        borderRadius: '8px',
        backgroundColor: 'var(--surface)',
        overflow: 'hidden',
        boxShadow: 'var(--shadow-subtle)',
        display: 'flex',
        flexDirection: 'column',
      }}
    >
      {/* Evidence Header */}
      <div
        style={{
          padding: '12px 16px',
          backgroundColor: 'var(--surface-subtle)',
          borderBottom: '1px solid var(--border)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <div
            style={{
              width: '26px',
              height: '26px',
              borderRadius: '5px',
              backgroundColor: '#FFFFFF',
              border: '1px solid var(--border)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            {evidence.type === 'IMAGE' ? (
              <ImageIcon size={14} color="var(--primary)" />
            ) : evidence.type === 'INVOICE' ? (
              <FileText size={14} color="var(--primary)" />
            ) : evidence.type === 'DIAGNOSTIC_CODE' ? (
              <Cpu size={14} color="var(--warning)" />
            ) : (
              <MessageSquare size={14} color="var(--text-secondary)" />
            )}
          </div>
          <div>
            <div style={{ fontSize: '13px', fontWeight: 650, color: 'var(--text-primary)' }}>
              {evidence.type === 'INVOICE'
                ? 'RECEIPT · Proof of Purchase'
                : evidence.type === 'IMAGE'
                ? 'PRODUCT DAMAGE · Defect Photograph'
                : evidence.title}
            </div>
            {evidence.filename && (
              <div className="mono" style={{ fontSize: '11px', color: 'var(--text-muted)' }}>
                {evidence.filename}
              </div>
            )}
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <span className={`badge ${evidence.verified ? 'badge-success' : 'badge-warning'}`}>
            {evidence.verified ? 'VERIFIED' : 'NEEDS REVIEW'}
          </span>
        </div>
      </div>

      {/* Evidence Body */}
      <div style={{ padding: '16px', display: 'flex', flexDirection: 'column', gap: '12px' }}>
        {/* CASE 1: RECEIPT / PROOF OF PURCHASE */}
        {evidence.type === 'INVOICE' && (
          <div>
            <div className="small-label" style={{ marginBottom: '8px' }}>
              AI EXTRACTED DATA
            </div>
            <div
              style={{
                backgroundColor: 'var(--surface-subtle)',
                border: '1px solid var(--border)',
                borderRadius: '6px',
                padding: '10px 12px',
                display: 'grid',
                gridTemplateColumns: 'repeat(2, 1fr)',
                gap: '8px',
                fontSize: '12px',
              }}
            >
              <div>
                <span style={{ color: 'var(--text-muted)' }}>Purchase date:</span>{' '}
                <strong className="mono">18 Jan 2026</strong>
              </div>
              <div>
                <span style={{ color: 'var(--text-muted)' }}>Model:</span>{' '}
                <strong>WM-420 Washer</strong>
              </div>
              <div>
                <span style={{ color: 'var(--text-muted)' }}>Serial:</span>{' '}
                <strong className="mono">WM420-B2604991</strong>
              </div>
              <div>
                <span style={{ color: 'var(--text-muted)' }}>Retailer:</span>{' '}
                <span>Pacific Appliance Direct</span>
              </div>
            </div>
          </div>
        )}

        {/* CASE 2: PRODUCT DAMAGE (STRICT OBSERVED VS INFERRED) */}
        {evidence.type === 'IMAGE' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
            <div className="small-label">AI OBSERVATION</div>
            <div
              style={{
                backgroundColor: 'var(--surface-subtle)',
                border: '1px solid var(--border)',
                borderRadius: '6px',
                padding: '12px',
                display: 'flex',
                flexDirection: 'column',
                gap: '8px',
                fontSize: '12px',
              }}
            >
              <div>
                <div style={{ fontWeight: 600, color: 'var(--text-primary)', marginBottom: '2px' }}>
                  Visible:
                </div>
                <div style={{ color: 'var(--text-secondary)' }}>
                  {evidence.extractedSnippet || 'Scoring and bearing rotational wear on drive pulley housing.'}
                </div>
              </div>

              <div>
                <div style={{ fontWeight: 600, color: 'var(--text-primary)', marginBottom: '2px' }}>
                  Possible:
                </div>
                <div style={{ color: 'var(--text-secondary)' }}>
                  Component bearing friction failure consistent with Batch B26-04 tolerance anomaly.
                </div>
              </div>

              <div>
                <div style={{ fontWeight: 600, color: 'var(--text-muted)', marginBottom: '2px' }}>
                  Not established:
                </div>
                <div style={{ color: 'var(--text-muted)', fontStyle: 'italic' }}>
                  Root cause of initial friction cannot be conclusively established without disassembly.
                </div>
              </div>
            </div>
          </div>
        )}

        {/* CASE 3: DIAGNOSTIC CODE OR STATEMENT */}
        {evidence.type !== 'INVOICE' && evidence.type !== 'IMAGE' && (
          <div
            style={{
              backgroundColor: 'var(--surface-subtle)',
              border: '1px solid var(--border)',
              borderRadius: '6px',
              padding: '10px 12px',
              fontSize: '13px',
              color: 'var(--text-secondary)',
              lineHeight: 1.5,
              fontFamily: evidence.type === 'DIAGNOSTIC_CODE' ? 'var(--font-mono)' : 'inherit',
            }}
          >
            {evidence.extractedSnippet || evidence.notes || 'Telemetry data logged.'}
          </div>
        )}

        {/* Footer: Confidence and Action */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            paddingTop: '8px',
            borderTop: '1px solid var(--border)',
            fontSize: '12px',
          }}
        >
          <div style={{ color: 'var(--text-secondary)' }}>
            Confidence: <strong className="mono">{confidencePct}%</strong>
          </div>

          {onPreview && (
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => onPreview(evidence)}
              style={{ padding: '3px 8px', fontSize: '11px' }}
            >
              <Search size={11} />
              <span>View evidence</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
