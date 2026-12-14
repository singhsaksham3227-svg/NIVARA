// =============================================================================
// NIVARA Retail Product Returns & Refund Analysis — Domain TypeScript Contracts
// Strongly typed interfaces mirroring verified Phase 3 Python ETL outputs
// =============================================================================

export interface ReturnsBundleMetadata {
  schemaVersion: string;
  domain: 'RETAIL_AND_ECOMMERCE_RETURNS';
  sourcePipeline: string;
  exportedAt: string;
  rawInputHashesSha256: Record<string, string>;
  benchmarkProductIds: string[];
}

export interface RetailGlobalKPIs {
  totalOrders: number;
  totalOrderItems: number;
  totalUnitsOrdered: number;
  totalValidUnitsReturned: number;
  overallQuantityReturnRatePct: number;
  ordersWithValidReturns: number;
  orderReturnIncidencePct: number;
  totalGrossSalesUsd: number;
  totalValidRefundAmountUsd: number;
  overallRefundRatePct: number;
  totalProducts: number;
  totalCategories: number;
}

export interface ProductReturnMetric {
  productId: string;
  productName: string;
  category: string;
  isBenchmark: boolean;
  totalOrdersCount: number;
  totalOrderItems: number;
  totalQuantityOrdered: number;
  returnedOrdersCount: number;
  totalQuantityReturned: number;
  quantityReturnRatePct: number;
  orderReturnIncidencePct: number;
  totalGrossSalesUsd: number;
  totalRefundAmountUsd: number;
  refundRatePct: number;
  topReturnReason: string;
}

export interface CategoryReturnMetric {
  category: string;
  totalProducts: number;
  totalOrdersCount: number;
  totalQuantityOrdered: number;
  returnedOrdersCount: number;
  totalQuantityReturned: number;
  quantityReturnRatePct: number;
  orderReturnIncidencePct: number;
  totalGrossSalesUsd: number;
  totalRefundAmountUsd: number;
  refundRatePct: number;
}

export interface ReturnReasonMetric {
  rank: number;
  isTop5: boolean;
  returnReason: string;
  returnEventCount: number;
  totalUnitsReturned: number;
  totalRefundAmountUsd: number;
  shareOfReturnEventsPct: number;
  shareOfReturnedUnitsPct: number;
}

export interface MonthlyReturnTrend {
  monthYm: string;
  ordersPlaced: number;
  unitsOrdered: number;
  returnEvents: number;
  unitsReturned: number;
  monthlyReturnToOrderRatioPct: number | null;
  grossSalesUsd: number;
  refundAmountUsd: number;
  momRefundChangeUsd: number | null;
  cumulativeRefundRunningUsd: number;
}

export interface ReturnStatusMetric {
  returnStatus: string;
  returnEvents: number;
  unitsReturned: number;
  totalRefundAmountUsd: number;
  shareOfEventsPct: number;
  shareOfUnitsPct: number;
}

export interface ReturnPatternSummary {
  totalValidReturnEvents: number;
  partialReturnEvents: number;
  fullLineReturnEvents: number;
  repeatedReturnEvents: number;
  singleReturnEvents: number;
  repeatedReturnItems: number;
  totalValidUnitsReturned: number;
}

export interface ReturnPatternMatrixRow {
  returnCompleteness: 'PARTIAL_RETURN' | 'FULL_LINE_RETURN';
  returnFrequency: 'REPEATED_RETURN' | 'SINGLE_RETURN';
  returnEvents: number;
  unitsReturned: number;
  totalRefundUsd: number;
}

export interface ItemReturnFrequencyRow {
  returnEventsPerItem: number;
  orderItemsCount: number;
  totalUnitsOrderedOnItems: number;
  totalUnitsReturned: number;
  totalRefundUsd: number;
}

export interface ReturnPatternsData {
  summary: ReturnPatternSummary;
  matrix: ReturnPatternMatrixRow[];
  itemFrequencyDistribution: ItemReturnFrequencyRow[];
}

export interface ReturnReconciliationSummary {
  totalRawReturns: number;
  validReturns: number;
  orphanReturns: number;
  duplicateReturns: number;
  excessReturns: number;
  invalidReturns: number;
  validRetentionRatePct: number;
}

export interface CleaningAuditEvent {
  category: string;
  action: string;
  affectedRows: number;
  details: string | null;
}

export interface OrphanReasonCount {
  auditReason: string;
  count: number;
}

export interface BaseAuditReturnRecord {
  returnId: string;
  orderId: string | null;
  orderItemId: string | null;
  productId: string | null;
  returnDate: string;
  quantityReturned: number;
  refundAmountUsd: number;
  returnReason: string;
  returnStatus: string;
  classification: 'ORPHAN_RETURN' | 'DUPLICATE_RETURN' | 'EXCESS_RETURN';
  auditReason: string;
  notes: string | null;
}

export interface ExcessAuditReturnRecord extends BaseAuditReturnRecord {
  classification: 'EXCESS_RETURN';
  quantityOrdered: number;
  priorValidReturnedQty: number;
  excessQty: number;
}

export interface ReturnsDataQuality {
  reconciliation: ReturnReconciliationSummary;
  cleaningCounters: Record<string, number>;
  cleaningAuditLog: CleaningAuditEvent[];
  orphanReasonBreakdown: OrphanReasonCount[];
  orphanRecords: BaseAuditReturnRecord[];
  duplicateRecords: BaseAuditReturnRecord[];
  excessRecords: ExcessAuditReturnRecord[];
}

export interface ReturnsAnalyticsBundle {
  metadata: ReturnsBundleMetadata;
  globalKPIs: RetailGlobalKPIs;
  products: ProductReturnMetric[];
  categories: CategoryReturnMetric[];
  returnReasons: ReturnReasonMetric[];
  monthlyTrends: MonthlyReturnTrend[];
  returnStatus: ReturnStatusMetric[];
  returnPatterns: ReturnPatternsData;
  dataQuality: ReturnsDataQuality;
}
