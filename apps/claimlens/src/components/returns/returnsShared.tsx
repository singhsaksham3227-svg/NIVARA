// =============================================================================
// NIVARA Returns & Refunds — Shared Formatting, Loading, Error & Table Helpers
// Prevents duplication across the 6 Returns Analytics views.
// =============================================================================

import React from 'react';
import { AlertCircle, ArrowDown, ArrowUp, ArrowUpDown, Loader2 } from 'lucide-react';

const intFmt = new Intl.NumberFormat('en-US');
const usdFmt = new Intl.NumberFormat('en-US', {
  style: 'currency',
  currency: 'USD',
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

export function formatInt(val: number | null | undefined): string {
  return typeof val === 'number' && Number.isFinite(val) ? intFmt.format(val) : '—';
}

export function formatUsd(val: number | null | undefined): string {
  return typeof val === 'number' && Number.isFinite(val) ? usdFmt.format(val) : '—';
}

export function formatSignedUsd(val: number | null | undefined): string {
  if (typeof val !== 'number' || !Number.isFinite(val)) return '—';
  const sign = val > 0 ? '+' : val < 0 ? '-' : '';
  return `${sign}${usdFmt.format(Math.abs(val))}`;
}

export function formatPct(val: number | null | undefined): string {
  return typeof val === 'number' && Number.isFinite(val) ? `${val.toFixed(2)}%` : '—';
}

export function formatPctOrNa(val: number | null | undefined): string {
  return typeof val === 'number' && Number.isFinite(val) ? `${val.toFixed(2)}%` : 'N/A';
}

export function formatMonthShort(monthYm: string): string {
  const parts = monthYm.split('-');
  if (parts.length !== 2) return monthYm;
  const names = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const idx = Number(parts[1]) - 1;
  return idx >= 0 && idx < 12 ? `${names[idx]} ${parts[0].slice(2)}` : monthYm;
}

export const CHART_PALETTE = [
  '#3769D6',
  '#2C9A82',
  '#D49A43',
  '#8870C9',
  '#D56F75',
  '#6B91B8',
] as const;

export const ReturnsLoadingCard: React.FC<{ title: string; subtitle: string }> = ({
  title,
  subtitle,
}) => (
  <div className="card">
    <div
      className="card-body"
      style={{
        padding: '44px 24px',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        gap: '10px',
        textAlign: 'center',
      }}
    >
      <Loader2 size={20} className="spin" color="var(--primary)" />
      <div style={{ fontSize: '14px', fontWeight: 600, color: 'var(--text-primary)' }}>{title}</div>
      <p className="secondary-text">{subtitle}</p>
    </div>
  </div>
);

export const ReturnsErrorBanner: React.FC<{ message: string }> = ({ message }) => (
  <div className="critical-alert-strip">
    <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
      <AlertCircle size={18} color="var(--danger)" />
      <div>
        <span className="critical-alert-indicator">ANALYTICS LOAD ERROR</span>
        <div className="critical-alert-desc" style={{ marginTop: '4px' }}>
          {message}
        </div>
      </div>
    </div>
  </div>
);

export const ReturnsEmptyCard: React.FC<{ title: string; subtitle: string }> = ({
  title,
  subtitle,
}) => (
  <div className="card">
    <div className="card-body" style={{ padding: '40px 24px', textAlign: 'center' }}>
      <div style={{ fontSize: '14px', fontWeight: 600, color: 'var(--text-primary)' }}>{title}</div>
      <p className="secondary-text" style={{ marginTop: '6px' }}>
        {subtitle}
      </p>
    </div>
  </div>
);

interface SortableThButtonProps {
  label: string;
  active: boolean;
  asc: boolean;
  onClick: () => void;
}

export const SortableThButton: React.FC<SortableThButtonProps> = ({
  label,
  active,
  asc,
  onClick,
}) => (
  <button
    type="button"
    onClick={onClick}
    style={{
      background: 'none',
      border: 'none',
      padding: 0,
      font: 'inherit',
      color: active ? 'var(--text-primary)' : 'inherit',
      textTransform: 'inherit',
      letterSpacing: 'inherit',
      display: 'inline-flex',
      alignItems: 'center',
      gap: '5px',
      cursor: 'pointer',
    }}
  >
    <span>{label}</span>
    {!active ? (
      <ArrowUpDown size={12} style={{ opacity: 0.4 }} />
    ) : asc ? (
      <ArrowUp size={12} color="var(--primary)" />
    ) : (
      <ArrowDown size={12} color="var(--primary)" />
    )}
  </button>
);
