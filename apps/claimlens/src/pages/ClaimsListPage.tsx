import React from 'react';
import {
  Search,
  Download,
  Plus,
  RotateCcw,
} from 'lucide-react';
import { claimStore } from '../services/claimStore';
import { Claim } from '../types';
import { RecommendationBadge, WarrantyBadge, ConfidenceGauge, ClaimStatusBadge } from '../components/common/Badges';

interface ClaimsListPageProps {
  onOpenClaim: (claimId: string) => void;
  onNavigateToNewClaim: () => void;
  initialSearch?: string;
}

export const ClaimsListPage: React.FC<ClaimsListPageProps> = ({
  onOpenClaim,
  onNavigateToNewClaim,
  initialSearch = '',
}) => {
  const [claims, setClaims] = React.useState<Claim[]>(claimStore.getClaims());
  const [search, setSearch] = React.useState(initialSearch);
  const [recommendationFilter, setRecommendationFilter] = React.useState<string>('ALL');
  const [warrantyFilter, setWarrantyFilter] = React.useState<string>('ALL');
  const [statusFilter, setStatusFilter] = React.useState<string>('ALL');
  const [batchFilter, setBatchFilter] = React.useState<string>('ALL');

  React.useEffect(() => {
    const update = () => setClaims(claimStore.getClaims());
    update();
    return claimStore.subscribe(update);
  }, []);

  React.useEffect(() => {
    if (initialSearch) setSearch(initialSearch);
  }, [initialSearch]);

  const uniqueBatches = Array.from(new Set(claims.map((c) => c.productionBatch)));

  const filteredClaims = claims.filter((claim) => {
    const matchesSearch =
      search === '' ||
      claim.claimNumber.toLowerCase().includes(search.toLowerCase()) ||
      claim.customer.name.toLowerCase().includes(search.toLowerCase()) ||
      claim.product.model.toLowerCase().includes(search.toLowerCase()) ||
      claim.serialNumber.toLowerCase().includes(search.toLowerCase()) ||
      claim.customerComplaint.toLowerCase().includes(search.toLowerCase()) ||
      (claim.diagnosticCode && claim.diagnosticCode.toLowerCase().includes(search.toLowerCase()));

    const matchesRec =
      recommendationFilter === 'ALL' || claim.aiDecision.recommendation === recommendationFilter;

    const matchesWarranty =
      warrantyFilter === 'ALL' || claim.warranty.status === warrantyFilter;

    const matchesStatus =
      statusFilter === 'ALL' || claim.status === statusFilter;

    const matchesBatch =
      batchFilter === 'ALL' || claim.productionBatch === batchFilter;

    return matchesSearch && matchesRec && matchesWarranty && matchesStatus && matchesBatch;
  });

  type SortField = 'claimNumber' | 'customer' | 'model' | 'batch' | 'warranty' | 'recommendation' | 'confidence' | 'date';
  const [sortField, setSortField] = React.useState<SortField>('date');
  const [sortAsc, setSortAsc] = React.useState(false);

  const toggleSort = (field: SortField) => {
    if (sortField === field) {
      setSortAsc(!sortAsc);
    } else {
      setSortField(field);
      setSortAsc(field === 'claimNumber' || field === 'customer');
    }
  };

  const sortedClaims = [...filteredClaims].sort((a, b) => {
    let valA: string | number = '';
    let valB: string | number = '';

    switch (sortField) {
      case 'claimNumber':
        valA = a.claimNumber;
        valB = b.claimNumber;
        break;
      case 'customer':
        valA = a.customer.name;
        valB = b.customer.name;
        break;
      case 'model':
        valA = a.product.model;
        valB = b.product.model;
        break;
      case 'batch':
        valA = a.productionBatch;
        valB = b.productionBatch;
        break;
      case 'warranty':
        valA = a.warranty.status;
        valB = b.warranty.status;
        break;
      case 'recommendation':
        valA = a.aiDecision.recommendation;
        valB = b.aiDecision.recommendation;
        break;
      case 'confidence':
        valA = a.aiDecision.confidence;
        valB = b.aiDecision.confidence;
        break;
      case 'date':
        valA = new Date(a.createdAt).getTime();
        valB = new Date(b.createdAt).getTime();
        break;
    }

    if (valA < valB) return sortAsc ? -1 : 1;
    if (valA > valB) return sortAsc ? 1 : -1;
    return 0;
  });

  const exportCSV = () => {
    const headers = ['Claim ID', 'Customer', 'Product', 'Batch', 'Serial', 'Warranty', 'Recommendation', 'Confidence', 'Status', 'Date'];
    const rows = filteredClaims.map((c) => [
      c.claimNumber,
      `"${c.customer.name}"`,
      `"${c.product.model}"`,
      c.productionBatch,
      c.serialNumber,
      c.warranty.status,
      c.aiDecision.recommendation,
      `${c.aiDecision.confidence}%`,
      c.status,
      c.createdAt.split('T')[0],
    ]);

    const csvContent = 'data:text/csv;charset=utf-8,' + [headers.join(','), ...rows.map((e) => e.join(','))].join('\n');
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `nivara_export_${new Date().toISOString().split('T')[0]}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const resetFilters = () => {
    setSearch('');
    setRecommendationFilter('ALL');
    setWarrantyFilter('ALL');
    setStatusFilter('ALL');
    setBatchFilter('ALL');
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
      {/* Header with Actions */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '1rem' }}>
        <div>
          <h1 className="page-title">Warranty Claims</h1>
          <p className="body-text" style={{ marginTop: '4px' }}>
            Search, filter, and inspect warranty claims triaged across all product lines.
          </p>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
          <button className="btn btn-secondary" onClick={exportCSV}>
            <Download size={14} /> Export CSV
          </button>
          <button className="btn btn-primary" onClick={onNavigateToNewClaim}>
            <Plus size={14} /> Intake New Claim
          </button>
        </div>
      </div>

      {/* Filter Toolbar Card */}
      <div className="card" style={{ padding: '1rem' }}>
        <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr 1fr 1fr 1fr auto', gap: '0.75rem', alignItems: 'end' }}>
          {/* Search Box */}
          <div>
            <label className="form-label" style={{ display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
              <Search size={12} /> Search Query
            </label>
            <input
              type="text"
              className="form-input"
              placeholder="Search ID, customer, serial, fault..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>

          {/* AI Recommendation Filter */}
          <div>
            <label className="form-label">AI Recommendation</label>
            <select
              className="form-select"
              value={recommendationFilter}
              onChange={(e) => setRecommendationFilter(e.target.value)}
            >
              <option value="ALL">All Recommendations</option>
              <option value="REPAIR">REPAIR</option>
              <option value="REPLACE">REPLACE</option>
              <option value="REFUND">REFUND</option>
              <option value="DENY">DENY</option>
              <option value="REQUEST_MORE_INFO">REQUEST MORE INFO</option>
            </select>
          </div>

          {/* Warranty Status Filter */}
          <div>
            <label className="form-label">Warranty Status</label>
            <select
              className="form-select"
              value={warrantyFilter}
              onChange={(e) => setWarrantyFilter(e.target.value)}
            >
              <option value="ALL">All Warranties</option>
              <option value="VALID">VALID</option>
              <option value="EXPIRED">EXPIRED</option>
              <option value="VOID_SUSPECTED_ABUSE">VOID (ABUSE)</option>
              <option value="UNVERIFIED">UNVERIFIED</option>
            </select>
          </div>

          {/* Triage Status Filter */}
          <div>
            <label className="form-label">Lifecycle Status</label>
            <select
              className="form-select"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
            >
              <option value="ALL">All Statuses</option>
              <option value="AUTOMATED">AUTOMATED</option>
              <option value="IN_REVIEW">IN REVIEW</option>
              <option value="APPROVED">APPROVED</option>
              <option value="OVERRIDDEN">OVERRIDDEN</option>
              <option value="REJECTED">REJECTED</option>
              <option value="INFO_REQUESTED">INFO REQUESTED</option>
            </select>
          </div>

          {/* Batch Filter */}
          <div>
            <label className="form-label">Production Batch</label>
            <select
              className="form-select"
              value={batchFilter}
              onChange={(e) => setBatchFilter(e.target.value)}
            >
              <option value="ALL">All Batches</option>
              {uniqueBatches.map((b) => (
                <option key={b} value={b}>
                  Batch {b}
                </option>
              ))}
            </select>
          </div>

          {/* Reset Filters */}
          <div>
            <button
              className="btn btn-secondary"
              onClick={resetFilters}
              title="Reset all search filters"
              style={{ height: 35, padding: '0 0.75rem' }}
            >
              <RotateCcw size={13} />
            </button>
          </div>
        </div>

        <div style={{ marginTop: '0.75rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '0.75rem', color: 'var(--text-tertiary)' }}>
          <span>
            Showing <strong>{filteredClaims.length}</strong> of <strong>{claims.length}</strong> total claims recorded
          </span>
          <span>Click any row to open multi-modal evidence dossier</span>
        </div>
      </div>

      {/* Claims Table */}
      <div className="table-container card">
        <table className="enterprise-table">
          <thead>
            <tr>
              <th onClick={() => toggleSort('claimNumber')} style={{ cursor: 'pointer', userSelect: 'none' }}>
                Claim ID {sortField === 'claimNumber' ? (sortAsc ? '▲' : '▼') : '↕'}
              </th>
              <th onClick={() => toggleSort('customer')} style={{ cursor: 'pointer', userSelect: 'none' }}>
                Customer {sortField === 'customer' ? (sortAsc ? '▲' : '▼') : '↕'}
              </th>
              <th onClick={() => toggleSort('model')} style={{ cursor: 'pointer', userSelect: 'none' }}>
                Product Model {sortField === 'model' ? (sortAsc ? '▲' : '▼') : '↕'}
              </th>
              <th onClick={() => toggleSort('batch')} style={{ cursor: 'pointer', userSelect: 'none' }}>
                Batch {sortField === 'batch' ? (sortAsc ? '▲' : '▼') : '↕'}
              </th>
              <th>Issue / Diagnostic</th>
              <th onClick={() => toggleSort('warranty')} style={{ cursor: 'pointer', userSelect: 'none' }}>
                Warranty {sortField === 'warranty' ? (sortAsc ? '▲' : '▼') : '↕'}
              </th>
              <th onClick={() => toggleSort('recommendation')} style={{ cursor: 'pointer', userSelect: 'none' }}>
                AI Recommendation {sortField === 'recommendation' ? (sortAsc ? '▲' : '▼') : '↕'}
              </th>
              <th onClick={() => toggleSort('confidence')} style={{ cursor: 'pointer', userSelect: 'none' }}>
                Confidence {sortField === 'confidence' ? (sortAsc ? '▲' : '▼') : '↕'}
              </th>
              <th>Status</th>
              <th onClick={() => toggleSort('date')} style={{ cursor: 'pointer', userSelect: 'none' }}>
                Date {sortField === 'date' ? (sortAsc ? '▲' : '▼') : '↕'}
              </th>
            </tr>
          </thead>
          <tbody>
            {sortedClaims.length === 0 ? (
              <tr>
                <td colSpan={10} style={{ textAlign: 'center', padding: '3rem', color: 'var(--text-tertiary)' }}>
                  No claims matched your search or filter criteria.
                </td>
              </tr>
            ) : (
              sortedClaims.map((claim) => (
                <tr
                  key={claim.id}
                  className="clickable"
                  onClick={() => onOpenClaim(claim.id)}
                >
                  <td>
                    <span className="mono" style={{ fontWeight: 700, color: 'var(--primary-600)' }}>
                      {claim.claimNumber}
                    </span>
                  </td>

                  <td>
                    <div style={{ fontWeight: 600 }}>{claim.customer.name}</div>
                    <div style={{ fontSize: '0.7rem', color: 'var(--text-tertiary)' }}>
                      {claim.customer.email}
                    </div>
                  </td>

                  <td>
                    <div style={{ fontSize: '0.82rem', fontWeight: 500 }}>{claim.product.model}</div>
                    <div className="mono" style={{ fontSize: '0.7rem', color: 'var(--text-tertiary)' }}>
                      SN: {claim.serialNumber}
                    </div>
                  </td>

                  <td>
                    <span
                      className="mono"
                      style={{
                        padding: '0.15rem 0.4rem',
                        borderRadius: '4px',
                        backgroundColor: claim.productionBatch === 'B26-04' ? '#fee2e2' : 'var(--bg-subtle)',
                        color: claim.productionBatch === 'B26-04' ? '#991b1b' : 'var(--text-secondary)',
                        fontWeight: 600,
                        fontSize: '0.75rem',
                      }}
                      title={claim.productionBatch === 'B26-04' ? 'Known Defect Anomaly Batch (4.0x bearing failure)' : ''}
                    >
                      {claim.productionBatch}
                    </span>
                  </td>

                  <td style={{ maxWidth: '240px' }}>
                    <div style={{ fontSize: '0.8rem', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                      {claim.customerComplaint}
                    </div>
                    {claim.diagnosticCode && (
                      <span
                        className="mono"
                        style={{
                          fontSize: '0.68rem',
                          fontWeight: 600,
                          color: '#d97706',
                          backgroundColor: '#fffbeb',
                          padding: '0.1rem 0.35rem',
                          borderRadius: '3px',
                          border: '1px solid #fde68a',
                        }}
                      >
                        Code: {claim.diagnosticCode}
                      </span>
                    )}
                  </td>

                  <td>
                    <WarrantyBadge status={claim.warranty.status} />
                  </td>

                  <td>
                    <RecommendationBadge recommendation={claim.aiDecision.recommendation} />
                  </td>

                  <td>
                    <ConfidenceGauge confidence={claim.aiDecision.confidence} size="sm" />
                  </td>

                  <td>
                    <ClaimStatusBadge status={claim.status} />
                  </td>

                  <td style={{ whiteSpace: 'nowrap', fontSize: '0.78rem', color: 'var(--text-tertiary)' }}>
                    {claim.createdAt.split('T')[0]}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
};
