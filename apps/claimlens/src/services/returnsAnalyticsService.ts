// =============================================================================
// NIVARA Retail Product Returns & Refund Analysis — Data Provider Service
// Read-only integration layer backed by verified Phase 3 Python ETL outputs.
// Extensible via IReturnsDataProvider for future FastAPI or Oracle ORDS APIs.
// =============================================================================

import rawBundle from '../data/returnsAnalyticsBundle.json';
import type {
  BaseAuditReturnRecord,
  CategoryReturnMetric,
  ExcessAuditReturnRecord,
  MonthlyReturnTrend,
  ProductReturnMetric,
  RetailGlobalKPIs,
  ReturnPatternsData,
  ReturnReasonMetric,
  ReturnStatusMetric,
  ReturnsAnalyticsBundle,
  ReturnsBundleMetadata,
  ReturnsDataQuality,
} from '../types/returns';

export interface ProductQueryFilter {
  category?: string;
  benchmarkOnly?: boolean;
}

export interface IReturnsDataProvider {
  readonly providerId: string;
  readonly providerLabel: string;
  getMetadata(): Promise<ReturnsBundleMetadata>;
  getGlobalKPIs(): Promise<RetailGlobalKPIs>;
  getProductAnalysis(filter?: ProductQueryFilter): Promise<ProductReturnMetric[]>;
  getCategoryAnalysis(): Promise<CategoryReturnMetric[]>;
  getReturnReasons(topN?: number): Promise<ReturnReasonMetric[]>;
  getMonthlyTrends(year?: string): Promise<MonthlyReturnTrend[]>;
  getReturnStatusDistribution(): Promise<ReturnStatusMetric[]>;
  getReturnPatterns(): Promise<ReturnPatternsData>;
  getDataQuality(): Promise<ReturnsDataQuality>;
  getFullBundle(): Promise<ReturnsAnalyticsBundle>;
}

function parseCompleteness(value: string): 'PARTIAL_RETURN' | 'FULL_LINE_RETURN' {
  return value === 'PARTIAL_RETURN' ? 'PARTIAL_RETURN' : 'FULL_LINE_RETURN';
}

function parseFrequency(value: string): 'REPEATED_RETURN' | 'SINGLE_RETURN' {
  return value === 'REPEATED_RETURN' ? 'REPEATED_RETURN' : 'SINGLE_RETURN';
}

function parseAuditClassification(
  value: string
): 'ORPHAN_RETURN' | 'DUPLICATE_RETURN' | 'EXCESS_RETURN' {
  if (value === 'DUPLICATE_RETURN') return 'DUPLICATE_RETURN';
  if (value === 'EXCESS_RETURN') return 'EXCESS_RETURN';
  return 'ORPHAN_RETURN';
}

function normalizeStaticBundle(): ReturnsAnalyticsBundle {
  return {
    metadata: {
      ...rawBundle.metadata,
      domain: 'RETAIL_AND_ECOMMERCE_RETURNS',
    },
    globalKPIs: rawBundle.globalKPIs,
    products: rawBundle.products,
    categories: rawBundle.categories,
    returnReasons: rawBundle.returnReasons,
    monthlyTrends: rawBundle.monthlyTrends,
    returnStatus: rawBundle.returnStatus,
    returnPatterns: {
      summary: rawBundle.returnPatterns.summary,
      matrix: rawBundle.returnPatterns.matrix.map((row) => ({
        ...row,
        returnCompleteness: parseCompleteness(row.returnCompleteness),
        returnFrequency: parseFrequency(row.returnFrequency),
      })),
      itemFrequencyDistribution: rawBundle.returnPatterns.itemFrequencyDistribution,
    },
    dataQuality: {
      ...rawBundle.dataQuality,
      orphanRecords: rawBundle.dataQuality.orphanRecords.map(
        (rec): BaseAuditReturnRecord => ({
          ...rec,
          classification: parseAuditClassification(rec.classification),
        })
      ),
      duplicateRecords: rawBundle.dataQuality.duplicateRecords.map(
        (rec): BaseAuditReturnRecord => ({
          ...rec,
          classification: parseAuditClassification(rec.classification),
        })
      ),
      excessRecords: rawBundle.dataQuality.excessRecords.map(
        (rec): ExcessAuditReturnRecord => ({
          ...rec,
          classification: 'EXCESS_RETURN',
        })
      ),
    },
  };
}

/**
 * StaticVerifiedReturnsProvider serves verified Phase 3 Python ETL outputs
 * exported as returnsAnalyticsBundle.json without external runtime dependencies.
 */
export class StaticVerifiedReturnsProvider implements IReturnsDataProvider {
  public readonly providerId = 'static-verified-phase3';
  public readonly providerLabel = 'Phase 3 Python Verified Dataset';

  private readonly bundle: ReturnsAnalyticsBundle;

  constructor() {
    this.bundle = normalizeStaticBundle();
  }

  async getMetadata(): Promise<ReturnsBundleMetadata> {
    return this.bundle.metadata;
  }

  async getGlobalKPIs(): Promise<RetailGlobalKPIs> {
    return this.bundle.globalKPIs;
  }

  async getProductAnalysis(filter?: ProductQueryFilter): Promise<ProductReturnMetric[]> {
    let rows = this.bundle.products;
    if (filter?.category && filter.category !== 'ALL') {
      rows = rows.filter((p) => p.category === filter.category);
    }
    if (filter?.benchmarkOnly) {
      rows = rows.filter((p) => p.isBenchmark);
    }
    return rows;
  }

  async getCategoryAnalysis(): Promise<CategoryReturnMetric[]> {
    return this.bundle.categories;
  }

  async getReturnReasons(topN?: number): Promise<ReturnReasonMetric[]> {
    if (typeof topN === 'number' && topN > 0) {
      return this.bundle.returnReasons.slice(0, topN);
    }
    return this.bundle.returnReasons;
  }

  async getMonthlyTrends(year?: string): Promise<MonthlyReturnTrend[]> {
    if (year && year !== 'ALL') {
      return this.bundle.monthlyTrends.filter((m) => m.monthYm.startsWith(year));
    }
    return this.bundle.monthlyTrends;
  }

  async getReturnStatusDistribution(): Promise<ReturnStatusMetric[]> {
    return this.bundle.returnStatus;
  }

  async getReturnPatterns(): Promise<ReturnPatternsData> {
    return this.bundle.returnPatterns;
  }

  async getDataQuality(): Promise<ReturnsDataQuality> {
    return this.bundle.dataQuality;
  }

  async getFullBundle(): Promise<ReturnsAnalyticsBundle> {
    return this.bundle;
  }
}

/**
 * ApiReturnsDataProvider connects ClaimLens to the Python Analytics / Oracle Views
 * REST bridge (analytics/python/returns_api_server.py) or compatible Oracle ORDS API.
 */
export class ApiReturnsDataProvider implements IReturnsDataProvider {
  public readonly providerId: string;
  public readonly providerLabel: string;
  private readonly baseUrl: string;

  constructor(
    baseUrl = '/api/returns',
    providerId = 'oracle-python-api',
    providerLabel = 'Live Analytics API (Oracle / Python)'
  ) {
    this.baseUrl = baseUrl.replace(/\/+$/, '');
    this.providerId = providerId;
    this.providerLabel = providerLabel;
  }

  private async fetchJson<T>(endpoint: string): Promise<T> {
    const response = await fetch(`${this.baseUrl}${endpoint}`);
    if (!response.ok) {
      throw new Error(`Returns API request failed (${response.status} ${response.statusText}) at ${endpoint}`);
    }
    return (await response.json()) as T;
  }

  getMetadata(): Promise<ReturnsBundleMetadata> {
    return this.fetchJson<ReturnsBundleMetadata>('/metadata');
  }

  getGlobalKPIs(): Promise<RetailGlobalKPIs> {
    return this.fetchJson<RetailGlobalKPIs>('/kpis');
  }

  getProductAnalysis(filter?: ProductQueryFilter): Promise<ProductReturnMetric[]> {
    const params = new URLSearchParams();
    if (filter?.category && filter.category !== 'ALL') {
      params.set('category', filter.category);
    }
    if (filter?.benchmarkOnly) {
      params.set('benchmarkOnly', 'true');
    }
    const qs = params.toString();
    return this.fetchJson<ProductReturnMetric[]>(`/products${qs ? `?${qs}` : ''}`);
  }

  getCategoryAnalysis(): Promise<CategoryReturnMetric[]> {
    return this.fetchJson<CategoryReturnMetric[]>('/categories');
  }

  getReturnReasons(topN?: number): Promise<ReturnReasonMetric[]> {
    const qs = typeof topN === 'number' && topN > 0 ? `?topN=${topN}` : '';
    return this.fetchJson<ReturnReasonMetric[]>(`/reasons${qs}`);
  }

  getMonthlyTrends(year?: string): Promise<MonthlyReturnTrend[]> {
    const qs = year && year !== 'ALL' ? `?year=${encodeURIComponent(year)}` : '';
    return this.fetchJson<MonthlyReturnTrend[]>(`/monthly${qs}`);
  }

  getReturnStatusDistribution(): Promise<ReturnStatusMetric[]> {
    return this.fetchJson<ReturnStatusMetric[]>('/status');
  }

  getReturnPatterns(): Promise<ReturnPatternsData> {
    return this.fetchJson<ReturnPatternsData>('/patterns');
  }

  getDataQuality(): Promise<ReturnsDataQuality> {
    return this.fetchJson<ReturnsDataQuality>('/data-quality');
  }

  getFullBundle(): Promise<ReturnsAnalyticsBundle> {
    return this.fetchJson<ReturnsAnalyticsBundle>('/bundle');
  }
}

export function createDefaultReturnsProvider(): IReturnsDataProvider {
  const env = (import.meta as unknown as { env?: Record<string, string | undefined> }).env;
  const apiUrl = env?.VITE_RETURNS_API_URL?.trim();
  if (apiUrl) {
    return new ApiReturnsDataProvider(apiUrl);
  }
  return new StaticVerifiedReturnsProvider();
}

let activeProvider: IReturnsDataProvider = createDefaultReturnsProvider();

export function getReturnsDataProvider(): IReturnsDataProvider {
  return activeProvider;
}

export function setReturnsDataProvider(provider: IReturnsDataProvider): void {
  activeProvider = provider;
}

export const returnsAnalyticsService = {
  getProviderInfo: () => ({
    providerId: activeProvider.providerId,
    providerLabel: activeProvider.providerLabel,
  }),
  getMetadata: () => activeProvider.getMetadata(),
  getGlobalKPIs: () => activeProvider.getGlobalKPIs(),
  getProductAnalysis: (filter?: ProductQueryFilter) => activeProvider.getProductAnalysis(filter),
  getCategoryAnalysis: () => activeProvider.getCategoryAnalysis(),
  getReturnReasons: (topN?: number) => activeProvider.getReturnReasons(topN),
  getMonthlyTrends: (year?: string) => activeProvider.getMonthlyTrends(year),
  getReturnStatusDistribution: () => activeProvider.getReturnStatusDistribution(),
  getReturnPatterns: () => activeProvider.getReturnPatterns(),
  getDataQuality: () => activeProvider.getDataQuality(),
  getFullBundle: () => activeProvider.getFullBundle(),
};
