// =============================================================================
// RocketRide Pipeline Service Types & Integration Contracts
// =============================================================================

import {
  EvidenceSource,
  Fault,
  ProductAlert,
  ProcessingRun,
  WarrantyEligibility,
  Decision,
} from '../../types';

export interface ClaimIntakeInput {
  customerName: string;
  customerEmail: string;
  customerPhone?: string;
  customerAddress?: string;
  productModel: string;
  serialNumber: string;
  productionBatch: string;
  purchaseDate: string; // YYYY-MM-DD
  warrantyPeriodMonths: number;
  customerComplaint: string;
  diagnosticCode?: string;
  invoiceFile?: File | { name: string; size: number; type: string };
  productImageFiles?: (File | { name: string; size: number; type: string })[];
  audioFile?: File | { name: string; size: number; type: string };
}

export type RocketRideSimulationMode =
  | 'NORMAL'
  | 'LOW_CONFIDENCE'
  | 'EVIDENCE_CONFLICT'
  | 'UNVERIFIED_WARRANTY'
  | 'SUSPECTED_ABUSE'
  | 'ROCKETRIDE_UNAVAILABLE'
  | 'MODEL_TIMEOUT'
  | 'PROCESSING_FAILURE'
  | 'MALFORMED_RESPONSE';

export interface RocketRideHealthStatus {
  status: 'CONNECTED' | 'DISCONNECTED' | 'DEGRADED';
  endpoint: string;
  engineVersion: string;
  latencyMs: number;
  activePipelines: string[];
  lastChecked: string;
  message?: string;
}

export interface ClaimAnalysisResult {
  success: boolean;
  run: ProcessingRun;
  warranty: WarrantyEligibility;
  detectedFault?: Fault;
  decision: Decision;
  extractedEvidence: EvidenceSource[];
  error?: {
    code: 'ROCKETRIDE_UNAVAILABLE' | 'TIMEOUT' | 'PROCESSING_FAILED' | 'MALFORMED_OUTPUT' | 'INVALID_INPUT';
    message: string;
    details?: string;
    requiresHumanTriage: boolean;
  };
}

export interface BatchAnalysisPattern {
  id: string;
  componentName: string;
  faultCode: string;
  category: string;
  affectedCount: number;
  failureRate: number; // percentage
  baselineRate: number; // percentage
  anomalyMultiplier: number; // e.g. 4.0
  severity: 'CRITICAL' | 'MAJOR' | 'MINOR';
}

export interface BatchAnalysisResult {
  success: boolean;
  run: ProcessingRun;
  fileName: string;
  totalRecords: number;
  validRecords: number;
  errorRecords: number;
  processingTimeSeconds: number;
  estimatedCostUsd: number;
  detectedPatterns: BatchAnalysisPattern[];
  affectedProducts: { model: string; count: number }[];
  affectedBatches: { batchNumber: string; model: string; defectRate: number; alertTriggered: boolean }[];
  alerts: ProductAlert[];
  error?: {
    code: string;
    message: string;
  };
}

export interface IRocketRideProvider {
  readonly id: string;
  readonly name: string;
  checkHealth(): Promise<RocketRideHealthStatus>;
  analyzeClaim(input: ClaimIntakeInput, mode?: RocketRideSimulationMode): Promise<ClaimAnalysisResult>;
  analyzeBatch(
    fileName: string,
    recordsCount: number,
    csvContent?: string,
    mode?: RocketRideSimulationMode
  ): Promise<BatchAnalysisResult>;
}
