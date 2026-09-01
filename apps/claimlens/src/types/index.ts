// =============================================================================
// Nivara Core TypeScript Domain Models
// AI Warranty Claim Triage & Product Fault Intelligence
// =============================================================================

export type WarrantyStatus = 'VALID' | 'EXPIRED' | 'VOID_SUSPECTED_ABUSE' | 'UNVERIFIED';

export type DecisionRecommendation = 
  | 'REPAIR' 
  | 'REPLACE' 
  | 'REFUND' 
  | 'DENY' 
  | 'REQUEST_MORE_INFO';

export type ClaimStatus = 
  | 'AUTOMATED' 
  | 'IN_REVIEW' 
  | 'APPROVED' 
  | 'OVERRIDDEN' 
  | 'REJECTED' 
  | 'INFO_REQUESTED';

export type ReviewReason =
  | 'LOW_CONFIDENCE'
  | 'EVIDENCE_CONFLICT'
  | 'MISSING_DOCUMENTATION'
  | 'WARRANTY_UNESTABLISHED'
  | 'ACCIDENTAL_DAMAGE_SUSPECTED'
  | 'AI_PIPELINE_FAILURE';

export type FaultCategory = 
  | 'MECHANICAL' 
  | 'ELECTRICAL' 
  | 'FIRMWARE' 
  | 'PHYSICAL_DAMAGE' 
  | 'WEAR_AND_TEAR';

export type EvidenceType = 
  | 'INVOICE' 
  | 'IMAGE' 
  | 'AUDIO' 
  | 'DIAGNOSTIC_CODE' 
  | 'CUSTOMER_STATEMENT';

export interface Customer {
  id: string;
  name: string;
  email: string;
  phone: string;
  address: string;
  tier?: 'STANDARD' | 'VIP' | 'ENTERPRISE';
}

export interface Product {
  id: string;
  model: string;
  modelNumber: string;
  category: 'ELECTRONICS' | 'APPLIANCES';
  warrantyDurationMonths: number;
  releaseYear: number;
  serialNumberPattern: string;
  commonFaults: string[];
}

export interface EvidenceSource {
  id: string;
  type: EvidenceType;
  title: string;
  filename?: string;
  fileUrl?: string;
  mimeType?: string;
  fileSize?: number;
  extractedSnippet?: string;
  relevanceScore: number; // 0.0 - 1.0
  verified: boolean;
  notes?: string;
}

export interface WarrantyEligibility {
  status: WarrantyStatus;
  purchaseDate: string; // ISO date string
  warrantyPeriodMonths: number;
  expirationDate: string;
  isWithinPeriod: boolean;
  proofOfPurchaseVerified: boolean;
  serialNumberMatchesBatch: boolean;
  coverageType: 'COMPREHENSIVE' | 'PARTS_ONLY' | 'LIMITED' | 'EXPIRED';
  voidConditionsDetected: string[];
}

export interface Fault {
  id: string;
  componentName: string;
  faultCode: string;
  description: string;
  category: FaultCategory;
  severity: 'CRITICAL' | 'MAJOR' | 'MINOR';
  standardLaborHours: number;
  typicalPartCostUsd: number;
}

export interface Decision {
  recommendation: DecisionRecommendation;
  confidence: number; // 0 - 100
  reasoning: string[];
  evidenceFindings: string[];
  contradictions: string[];
  policyRulesTriggered: string[];
  estimatedCostUsd: number;
  estimatedTurnaroundDays: number;
  requiresHumanReview: boolean;
  reviewReasons: ReviewReason[];
}

export interface TimelineEvent {
  id: string;
  timestamp: string;
  stage: 'INTAKE' | 'OCR_EXTRACTION' | 'WARRANTY_CHECK' | 'FAULT_DETECTION' | 'AI_TRIAGE' | 'HUMAN_REVIEW' | 'RMA_ISSUED';
  actor: 'SYSTEM' | 'ROCKETRIDE_AI' | 'HUMAN_OPERATOR';
  actorName?: string;
  description: string;
  metadata?: Record<string, any>;
}

export interface Claim {
  id: string;
  claimNumber: string;
  customer: Customer;
  product: Product;
  serialNumber: string;
  productionBatch: string;
  purchaseDate: string;
  warrantyPeriodMonths: number;
  customerComplaint: string;
  diagnosticCode?: string;
  evidence: EvidenceSource[];
  warranty: WarrantyEligibility;
  detectedFault?: Fault;
  aiDecision: Decision;
  status: ClaimStatus;
  createdAt: string;
  updatedAt: string;
  timeline: TimelineEvent[];
  reviewerNotes?: string;
  humanOverride?: {
    originalRecommendation: DecisionRecommendation;
    overriddenRecommendation: DecisionRecommendation;
    overriddenBy: string;
    reason: string;
    timestamp: string;
  };
}

export interface ReviewItem {
  id: string;
  claimId: string;
  claimNumber: string;
  customerName: string;
  productModel: string;
  productionBatch: string;
  aiRecommendation: DecisionRecommendation;
  confidence: number;
  reviewReasons: ReviewReason[];
  assignedTo?: string;
  priority: 'HIGH' | 'MEDIUM' | 'LOW';
  createdAt: string;
  status: 'PENDING' | 'RESOLVED';
}

export interface Batch {
  batchNumber: string;
  productModel: string;
  productionDate: string;
  facility: string;
  totalUnitsManufactured: number;
  reportedDefectsCount: number;
  defectRatePercentage: number;
  status: 'NORMAL' | 'ELEVATED' | 'CRITICAL_DEFECT';
}

export interface ProductAlert {
  id: string;
  productModel: string;
  batchNumber: string;
  componentName: string;
  faultCode: string;
  failureRate: number; // e.g. 8.4
  historicalBaseline: number; // e.g. 2.1
  multiplier: number; // e.g. 4.0x
  status: 'POTENTIAL_BATCH_DEFECT' | 'CONFIRMED_ANOMALY' | 'UNDER_INVESTIGATION' | 'RESOLVED';
  affectedClaimCount: number;
  detectedAt: string;
  summary: string;
  riskLevel: 'CRITICAL' | 'HIGH' | 'MEDIUM';
}

export interface ProcessingRun {
  id: string;
  runNumber: string;
  pipelineName: string;
  engineVersion: string;
  status: 'QUEUED' | 'RUNNING' | 'COMPLETED' | 'FAILED' | 'TIMEOUT';
  startedAt: string;
  completedAt?: string;
  durationSeconds: number;
  estimatedAiCostUsd: number;
  modelUsed: string;
  tokensProcessed: number;
  errorDetails?: string;
}

export interface RMA {
  id: string;
  rmaNumber: string;
  claimId: string;
  claimNumber: string;
  customerName: string;
  customerAddress: string;
  productModel: string;
  serialNumber: string;
  action: 'REPAIR' | 'REPLACEMENT' | 'REFUND';
  authorizedBy: string;
  authorizedAt: string;
  expiresAt: string;
  shippingCarrier: string;
  trackingNumber: string;
  returnCenterAddress: string;
  barcodeValue: string;
  specialInstructions: string[];
}

export interface EngineeringReport {
  id: string;
  reportNumber: string;
  title: string;
  productModel: string;
  targetBatch: string;
  faultCategory: FaultCategory;
  componentName: string;
  observedFailureRate: number;
  baselineFailureRate: number;
  anomalyMultiplier: number;
  affectedClaimsCount: number;
  generatedAt: string;
  rootCauseAnalysis: string;
  recommendation: 'TARGETED_RECALL' | 'SERVICE_BULLETIN' | 'SUPPLIER_AUDIT' | 'MONITOR_BATCH';
  engineeringLead: string;
}
