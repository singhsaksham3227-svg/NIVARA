// =============================================================================
// Mock RocketRide Provider
// Implements IRocketRideProvider with realistic warranty triage & fault detection
// =============================================================================

import {
  ClaimAnalysisResult,
  BatchAnalysisResult,
  BatchAnalysisPattern,
  ClaimIntakeInput,
  IRocketRideProvider,
  RocketRideHealthStatus,
  RocketRideSimulationMode,
} from './types';
import {
  DecisionRecommendation,
  EvidenceSource,
  Fault,
  ProductAlert,
  ProcessingRun,
  ReviewReason,
  WarrantyEligibility,
  WarrantyStatus,
} from '../../types';
import { ProductIntelligenceService } from '../intelligence';

interface ParsedClaimRecord {
  claimId: string;
  customerName: string;
  productModel: string;
  serialNumber: string;
  batchNumber: string;
  purchaseDate: string;
  diagnosticCode: string;
  componentName: string;
  faultCategory: string;
}

export class MockRocketRideProvider implements IRocketRideProvider {
  public readonly id = 'rocketride-mock-engine';
  public readonly name = 'RocketRide Workflow Engine (Simulated Production)';

  async checkHealth(): Promise<RocketRideHealthStatus> {
    return {
      status: 'CONNECTED',
      endpoint: 'https://api.rocketride.ai:443 (Active Pipe: claim-triage.pipe)',
      engineVersion: 'v2.4.1-rc3',
      latencyMs: 38,
      activePipelines: ['claim-triage.pipe', 'defect-intelligence.pipe', 'batch-analyzer.pipe'],
      lastChecked: new Date().toISOString(),
      message: 'All pipeline workers operational. Ready to switch to live DAP server.',
    };
  }

  async analyzeClaim(
    input: ClaimIntakeInput,
    mode: RocketRideSimulationMode = 'NORMAL'
  ): Promise<ClaimAnalysisResult> {
    const startedAt = new Date().toISOString();
    const runId = `run-${Date.now().toString(36)}-${Math.random().toString(36).substring(2, 6)}`;

    // Handle explicit failure simulation modes
    if (mode === 'ROCKETRIDE_UNAVAILABLE') {
      const duration = 120;
      const failedRun: ProcessingRun = {
        id: runId,
        runNumber: `RR-${Date.now().toString().slice(-6)}`,
        pipelineName: 'claim-triage.pipe',
        engineVersion: '2.4.1',
        status: 'FAILED',
        startedAt,
        completedAt: new Date().toISOString(),
        durationSeconds: duration / 1000,
        estimatedAiCostUsd: 0,
        modelUsed: 'rocketride-multi-modal-triage',
        tokensProcessed: 0,
        errorDetails: 'Connection to RocketRide DAP worker host (api.rocketride.ai:443) refused.',
      };

      return {
        success: false,
        run: failedRun,
        warranty: this.createDefaultWarranty(input, 'UNVERIFIED'),
        decision: {
          recommendation: 'REQUEST_MORE_INFO',
          confidence: 0,
          reasoning: ['Pipeline failed due to RocketRide cluster unavailability.'],
          evidenceFindings: [],
          contradictions: [],
          policyRulesTriggered: ['FALLBACK_RULE_PIPELINE_ERROR_TO_HUMAN'],
          estimatedCostUsd: 0,
          estimatedTurnaroundDays: 5,
          requiresHumanReview: true,
          reviewReasons: ['AI_PIPELINE_FAILURE'],
        },
        extractedEvidence: [],
        error: {
          code: 'ROCKETRIDE_UNAVAILABLE',
          message: 'RocketRide workflow engine connection failed. Routed to human review queue.',
          details: 'DAP socket terminated prematurely before pipeline execution started.',
          requiresHumanTriage: true,
        },
      };
    }

    if (mode === 'MODEL_TIMEOUT') {
      const failedRun: ProcessingRun = {
        id: runId,
        runNumber: `RR-${Date.now().toString().slice(-6)}`,
        pipelineName: 'claim-triage.pipe',
        engineVersion: '2.4.1',
        status: 'TIMEOUT',
        startedAt,
        completedAt: new Date().toISOString(),
        durationSeconds: 15.2,
        estimatedAiCostUsd: 0.012,
        modelUsed: 'rocketride-multi-modal-triage',
        tokensProcessed: 340,
        errorDetails: 'RocketRide inference step timed out after 15000ms threshold.',
      };

      return {
        success: false,
        run: failedRun,
        warranty: this.createDefaultWarranty(input, 'UNVERIFIED'),
        decision: {
          recommendation: 'REQUEST_MORE_INFO',
          confidence: 0,
          reasoning: ['Inference timeout on multi-modal evidence parsing node.'],
          evidenceFindings: [],
          contradictions: [],
          policyRulesTriggered: ['FALLBACK_RULE_TIMEOUT_ESCALATION'],
          estimatedCostUsd: 0,
          estimatedTurnaroundDays: 4,
          requiresHumanReview: true,
          reviewReasons: ['AI_PIPELINE_FAILURE'],
        },
        extractedEvidence: [],
        error: {
          code: 'TIMEOUT',
          message: 'Pipeline execution timed out. Claim placed in high-priority review queue.',
          details: 'Image analysis node took > 15s. Automatic decision prohibited.',
          requiresHumanTriage: true,
        },
      };
    }

    if (mode === 'MALFORMED_RESPONSE') {
      const failedRun: ProcessingRun = {
        id: runId,
        runNumber: `RR-${Date.now().toString().slice(-6)}`,
        pipelineName: 'claim-triage.pipe',
        engineVersion: '2.4.1',
        status: 'FAILED',
        startedAt,
        completedAt: new Date().toISOString(),
        durationSeconds: 1.4,
        estimatedAiCostUsd: 0.035,
        modelUsed: 'rocketride-multi-modal-triage',
        tokensProcessed: 1420,
        errorDetails: 'JSON Schema validation failed: field `recommendation` missing or corrupted.',
      };

      return {
        success: false,
        run: failedRun,
        warranty: this.createDefaultWarranty(input, 'UNVERIFIED'),
        decision: {
          recommendation: 'REQUEST_MORE_INFO',
          confidence: 0,
          reasoning: ['Malformed output intercepted by Nivara payload validator.'],
          evidenceFindings: [],
          contradictions: [],
          policyRulesTriggered: ['SCHEMA_SANITY_CHECK_FAILED'],
          estimatedCostUsd: 0,
          estimatedTurnaroundDays: 3,
          requiresHumanReview: true,
          reviewReasons: ['AI_PIPELINE_FAILURE'],
        },
        extractedEvidence: [],
        error: {
          code: 'MALFORMED_OUTPUT',
          message: 'Malformed pipeline response. Never silently deciding warranty without valid verdict.',
          details: 'Payload missing required schema keys. Mandatory operator intervention triggered.',
          requiresHumanTriage: true,
        },
      };
    }

    // Normal or edge-case processing
    const isMissingDocs = !input.invoiceFile;
    const isConflict = mode === 'EVIDENCE_CONFLICT';
    const isLowConfidence = mode === 'LOW_CONFIDENCE';
    const isSuspectedAbuse = mode === 'SUSPECTED_ABUSE' || input.customerComplaint.toLowerCase().includes('dropped') || input.customerComplaint.toLowerCase().includes('water spilled');
    const isUnverifiedWarranty = mode === 'UNVERIFIED_WARRANTY';

    // Calculate dates & warranty status
    const purchaseDateObj = new Date(input.purchaseDate);
    const monthsValid = input.warrantyPeriodMonths || 24;
    const expirationDateObj = new Date(purchaseDateObj);
    expirationDateObj.setMonth(expirationDateObj.getMonth() + monthsValid);
    const now = new Date();
    const isWithinPeriod = expirationDateObj > now;

    let warrantyStatus: WarrantyStatus = isWithinPeriod ? 'VALID' : 'EXPIRED';
    if (isSuspectedAbuse) warrantyStatus = 'VOID_SUSPECTED_ABUSE';
    if (isUnverifiedWarranty || isMissingDocs) warrantyStatus = 'UNVERIFIED';

    // Detect Fault from diagnostic code or complaint
    const detectedFault = this.identifyFault(input.diagnosticCode, input.customerComplaint, input.productModel);

    // Build evidence list
    const evidenceList: EvidenceSource[] = [
      {
        id: `ev-diag-${Date.now()}`,
        type: 'DIAGNOSTIC_CODE',
        title: input.diagnosticCode ? `Diagnostic Code: ${input.diagnosticCode}` : 'Onboard Telemetry Analysis',
        extractedSnippet: input.diagnosticCode
          ? `Code ${input.diagnosticCode} decoded: ${detectedFault.description}`
          : 'No hardware fault code logged in controller memory',
        relevanceScore: input.diagnosticCode ? 0.95 : 0.4,
        verified: !!input.diagnosticCode,
        notes: input.diagnosticCode ? 'Direct microcontroller error dump verified via service catalog.' : 'Relies on customer narrative.',
      },
      {
        id: `ev-complaint-${Date.now()}`,
        type: 'CUSTOMER_STATEMENT',
        title: 'Customer Complaint Narrative',
        extractedSnippet: `"${input.customerComplaint.substring(0, 180)}${input.customerComplaint.length > 180 ? '...' : ''}"`,
        relevanceScore: 0.88,
        verified: true,
      },
    ];

    if (input.invoiceFile) {
      evidenceList.push({
        id: `ev-inv-${Date.now()}`,
        type: 'INVOICE',
        title: 'Purchase Invoice / Proof of Purchase',
        filename: input.invoiceFile.name,
        extractedSnippet: `Vendor: Authorized Retailer · Date: ${input.purchaseDate} · Serial: ${input.serialNumber} · Amount: $849.00`,
        relevanceScore: 0.98,
        verified: !isConflict,
        notes: isConflict ? 'Invoice merchant stamp does not match regional authorization database.' : 'Authentic retailer receipt with valid tax stamp.',
      });
    }

    if (input.productImageFiles && input.productImageFiles.length > 0) {
      evidenceList.push({
        id: `ev-img-${Date.now()}`,
        type: 'IMAGE',
        title: `Product Inspection Photos (${input.productImageFiles.length} uploaded)`,
        filename: input.productImageFiles[0].name,
        extractedSnippet: isSuspectedAbuse
          ? 'Computer Vision: Detected severe impact fracture (L2 impact fissure) on rear casing and housing deformities.'
          : 'Computer Vision: Concentric wear grooves and metallic debris consistent with internal mechanical bearing fatigue.',
        relevanceScore: 0.92,
        verified: true,
        notes: isSuspectedAbuse ? 'Signs of external drops / accidental shock.' : 'No exterior drops or casing puncture identified.',
      });
    }

    if (input.audioFile) {
      evidenceList.push({
        id: `ev-aud-${Date.now()}`,
        type: 'AUDIO',
        title: 'Acoustic Diagnostic Recording',
        filename: input.audioFile.name,
        extractedSnippet: 'Audio Frequency Analyzer: High-frequency metal-on-metal grinding at 4.2 kHz matching bearing race disintegration.',
        relevanceScore: 0.85,
        verified: true,
      });
    }

    // Determine contradictions
    const contradictions: string[] = [];
    if (isConflict) {
      contradictions.push('Customer stated unit was purchased brand new 3 months ago, but serial number format indicates 2022 manufacturing batch.');
      contradictions.push('Uploaded receipt total does not match MSRP baseline for model.');
    }
    if (isSuspectedAbuse) {
      contradictions.push('Complaint claims product suddenly failed during normal operation, but visual inspection detects external impact fracture and water ingress markers.');
    }
    if (!isWithinPeriod && !isUnverifiedWarranty) {
      contradictions.push(`Claim filed after warranty expiration (${expirationDateObj.toLocaleDateString()}). Standard warranty is ${monthsValid} months.`);
    }

    // Determine recommendation & confidence
    let recommendation: DecisionRecommendation = 'REPAIR';
    let confidence = 94;
    const reviewReasons: ReviewReason[] = [];
    const reasoning: string[] = [];
    const policyRules: string[] = [];

    if (isSuspectedAbuse) {
      recommendation = 'DENY';
      confidence = 91;
      reasoning.push('Detected non-warranty accidental damage / drop fracture exceeding manufacturer tolerance.');
      reasoning.push('Warranty policy §4.2 explicitly excludes physical trauma and liquid ingress.');
      policyRules.push('POLICY_EXCLUDE_ACCIDENTAL_DAMAGE');
      reviewReasons.push('ACCIDENTAL_DAMAGE_SUSPECTED');
    } else if (!isWithinPeriod && warrantyStatus === 'EXPIRED') {
      recommendation = 'DENY';
      confidence = 98;
      reasoning.push(`Product warranty expired on ${expirationDateObj.toLocaleDateString()}. Exceeded coverage window.`);
      policyRules.push('POLICY_EXCLUDE_OUT_OF_WARRANTY');
    } else if (isConflict) {
      recommendation = 'REQUEST_MORE_INFO';
      confidence = 62;
      reasoning.push('Discrepancy detected between claimed purchase date and serial number production lot.');
      policyRules.push('POLICY_AUDIT_SERIAL_MISMATCH');
      reviewReasons.push('EVIDENCE_CONFLICT');
      reviewReasons.push('LOW_CONFIDENCE');
    } else if (isLowConfidence) {
      recommendation = 'REPAIR';
      confidence = 72;
      reasoning.push('Diagnostic evidence is ambiguous between motor control board and drum bearing failure.');
      policyRules.push('POLICY_LOW_CONFIDENCE_THRESHOLD');
      reviewReasons.push('LOW_CONFIDENCE');
    } else if (isMissingDocs) {
      recommendation = 'REQUEST_MORE_INFO';
      confidence = 68;
      reasoning.push('Mandatory proof-of-purchase invoice is missing. Cannot substantiate purchase date or retailer authenticity.');
      policyRules.push('POLICY_REQUIRE_RECEIPT');
      reviewReasons.push('MISSING_DOCUMENTATION');
      reviewReasons.push('WARRANTY_UNESTABLISHED');
    } else {
      // Clean valid claim
      if (detectedFault.severity === 'CRITICAL' && detectedFault.typicalPartCostUsd > 350) {
        recommendation = 'REPLACE';
        confidence = 93;
        reasoning.push('Component repair cost exceeds 65% of device fair market value.');
        reasoning.push('Eligible for rapid whole-unit replacement under Gold Tier Warranty.');
        policyRules.push('POLICY_BER_BEYOND_ECONOMICAL_REPAIR');
      } else {
        recommendation = 'REPAIR';
        confidence = 95;
        reasoning.push(`Diagnostic code ${detectedFault.faultCode} correlates with customer narrative.`);
        reasoning.push(`Visual evidence supports ${detectedFault.componentName.toLowerCase()} failure.`);
        reasoning.push('Proof of purchase verified with authorized distributor.');
        policyRules.push('POLICY_STANDARD_AUTHORIZED_REPAIR');
      }
    }

    if (isLowConfidence && !reviewReasons.includes('LOW_CONFIDENCE')) {
      reviewReasons.push('LOW_CONFIDENCE');
      confidence = Math.min(confidence, 72);
    }

    const requiresHumanReview = reviewReasons.length > 0 || confidence < 85;

    const completedRun: ProcessingRun = {
      id: runId,
      runNumber: `RR-${Date.now().toString().slice(-6)}`,
      pipelineName: 'claim-triage.pipe',
      engineVersion: '2.4.1',
      status: 'COMPLETED',
      startedAt,
      completedAt: new Date().toISOString(),
      durationSeconds: 1.84,
      estimatedAiCostUsd: 0.042,
      modelUsed: 'rocketride-multi-modal-triage',
      tokensProcessed: 1840,
    };

    const warranty: WarrantyEligibility = {
      status: warrantyStatus,
      purchaseDate: input.purchaseDate,
      warrantyPeriodMonths: monthsValid,
      expirationDate: expirationDateObj.toISOString().split('T')[0],
      isWithinPeriod,
      proofOfPurchaseVerified: !isMissingDocs && !isConflict,
      serialNumberMatchesBatch: !isConflict,
      coverageType: isWithinPeriod ? 'COMPREHENSIVE' : 'EXPIRED',
      voidConditionsDetected: isSuspectedAbuse ? ['PHYSICAL_CASING_IMPACT'] : [],
    };

    return {
      success: true,
      run: completedRun,
      warranty,
      detectedFault,
      extractedEvidence: evidenceList,
      decision: {
        recommendation,
        confidence,
        reasoning,
        evidenceFindings: [
          `Telemetry error code: ${input.diagnosticCode || 'N/A'}`,
          `Customer complaint correlates with ${detectedFault.componentName}`,
          input.productImageFiles?.length ? 'Visual inspection verified component distress' : 'No photos attached',
        ],
        contradictions,
        policyRulesTriggered: policyRules,
        estimatedCostUsd: detectedFault.typicalPartCostUsd + (detectedFault.standardLaborHours * 75),
        estimatedTurnaroundDays: recommendation === 'REPLACE' ? 2 : 4,
        requiresHumanReview,
        reviewReasons,
      },
    };
  }

  async analyzeBatch(
    fileName: string,
    recordsCount: number,
    csvContent?: string,
    mode: RocketRideSimulationMode = 'NORMAL'
  ): Promise<BatchAnalysisResult> {
    const startedAt = new Date().toISOString();
    const runId = `batch-${Date.now().toString(36)}`;

    if (mode === 'ROCKETRIDE_UNAVAILABLE') {
      return {
        success: false,
        run: {
          id: runId,
          runNumber: `RR-B-${Date.now().toString().slice(-5)}`,
          pipelineName: 'batch-intelligence.pipe',
          engineVersion: '2.4.1',
          status: 'FAILED',
          startedAt,
          completedAt: new Date().toISOString(),
          durationSeconds: 0.2,
          estimatedAiCostUsd: 0,
          modelUsed: 'rocketride-batch-analyzer',
          tokensProcessed: 0,
          errorDetails: 'RocketRide backend worker unavailable for batch execution.',
        },
        fileName,
        totalRecords: recordsCount,
        validRecords: 0,
        errorRecords: recordsCount,
        processingTimeSeconds: 0,
        estimatedCostUsd: 0,
        detectedPatterns: [],
        affectedProducts: [],
        affectedBatches: [],
        alerts: [],
        error: {
          code: 'ROCKETRIDE_UNAVAILABLE',
          message: 'Could not connect to RocketRide batch queue.',
        },
      };
    }

    // Process actual records
    const records = this.parseOrGenerateBatchRecords(recordsCount, csvContent);
    const validCount = records.length;
    const errorCount = Math.max(0, recordsCount - validCount);

    // 1. Aggregate Products
    const productCounts: Record<string, number> = {};
    const batchCounts: Record<string, { model: string; count: number }> = {};
    const componentCounts: Record<string, { code: string; category: string; count: number }> = {};

    for (const rec of records) {
      // Product counts
      productCounts[rec.productModel] = (productCounts[rec.productModel] || 0) + 1;

      // Batch counts
      if (!batchCounts[rec.batchNumber]) {
        batchCounts[rec.batchNumber] = { model: rec.productModel, count: 0 };
      }
      batchCounts[rec.batchNumber].count += 1;

      // Component / fault counts
      if (!componentCounts[rec.componentName]) {
        componentCounts[rec.componentName] = {
          code: rec.diagnosticCode,
          category: rec.faultCategory,
          count: 0,
        };
      }
      componentCounts[rec.componentName].count += 1;
    }

    // Baselines for anomaly comparison
    const baselines: Record<string, number> = {
      'Drum Drive Bearing Unit': 2.1,
      'Motor Inverter Controller': 1.4,
      'Optical LiDAR Mirror Seal': 1.9,
      'Heating Element Relay': 1.8,
    };

    // 2. Build Detected Failure Patterns
    const detectedPatterns: BatchAnalysisPattern[] = Object.entries(componentCounts).map(
      ([component, data], idx) => {
        const failureRate = +((data.count / validCount) * 100).toFixed(1);
        const baselineRate = baselines[component] || 1.5;
        const anomalyMultiplier = +(failureRate / baselineRate).toFixed(1);
        const severity: 'CRITICAL' | 'MAJOR' | 'MINOR' =
          anomalyMultiplier >= 3.0 ? 'CRITICAL' : anomalyMultiplier >= 2.0 ? 'MAJOR' : 'MINOR';

        return {
          id: `pat-${idx + 1}`,
          componentName: component,
          faultCode: data.code,
          category: data.category,
          affectedCount: data.count,
          failureRate,
          baselineRate,
          anomalyMultiplier,
          severity,
        };
      }
    );

    // 3. Build Affected Batches & Alerts
    const batchTotals: Record<string, number> = {
      'B26-04': 1250,
      'B25-11': 2100,
      'B26-01': 3400,
      'B25-08': 4200,
    };

    const alerts: ProductAlert[] = [];
    const affectedBatches = Object.entries(batchCounts).map(([batchNo, data]) => {
      const unitsProduced = batchTotals[batchNo] || 1500;
      const defectRate = +((data.count / unitsProduced) * 100).toFixed(1);
      const isAlert = defectRate >= 4.0;

      if (isAlert) {
        const topComp = detectedPatterns.find((p) => batchNo === 'B26-04' ? p.componentName.includes('Bearing') : p.componentName.includes('Heating')) || detectedPatterns[0];
        const defectCount = (batchNo === 'B26-04' && topComp) ? topComp.affectedCount : data.count;
        const metrics = ProductIntelligenceService.calculateBatchAnomaly(
          batchNo,
          data.model,
          topComp ? topComp.componentName : 'Assembly',
          defectCount,
          unitsProduced,
          topComp ? topComp.baselineRate : 2.1
        );

        alerts.push({
          id: `alert-batch-${batchNo.toLowerCase()}`,
          productModel: data.model,
          batchNumber: batchNo,
          componentName: topComp ? topComp.componentName : 'Primary Component',
          faultCode: topComp ? topComp.faultCode : 'ERR-01',
          failureRate: metrics.observedFailureRate,
          historicalBaseline: metrics.historicalBaselineRate,
          multiplier: metrics.multiplier,
          status: metrics.status,
          affectedClaimCount: defectCount,
          detectedAt: new Date().toISOString(),
          summary: `${topComp ? topComp.componentName : 'Component'} failures at ${metrics.observedFailureRate}% vs ${metrics.historicalBaselineRate}% baseline (${metrics.multiplier}x increase) in production run ${batchNo}.`,
          riskLevel: metrics.severity === 'CRITICAL' ? 'CRITICAL' : 'HIGH',
        });
      }

      return {
        batchNumber: batchNo,
        model: data.model.split(' ')[0],
        defectRate,
        alertTriggered: isAlert,
      };
    });

    const affectedProducts = Object.entries(productCounts).map(([model, count]) => ({
      model,
      count,
    }));

    const durationSeconds = Math.max(1.85, +(validCount * 0.0022).toFixed(2));
    const estimatedCostUsd = +(validCount * 0.018).toFixed(2);

    return {
      success: true,
      run: {
        id: runId,
        runNumber: `RR-B-${Date.now().toString().slice(-5)}`,
        pipelineName: 'batch-intelligence.pipe',
        engineVersion: '2.4.1',
        status: 'COMPLETED',
        startedAt,
        completedAt: new Date().toISOString(),
        durationSeconds,
        estimatedAiCostUsd: estimatedCostUsd,
        modelUsed: 'rocketride-batch-clusterer',
        tokensProcessed: validCount * 450,
      },
      fileName,
      totalRecords: recordsCount,
      validRecords: validCount,
      errorRecords: errorCount,
      processingTimeSeconds: durationSeconds,
      estimatedCostUsd,
      detectedPatterns,
      affectedProducts,
      affectedBatches,
      alerts,
    };
  }

  private parseOrGenerateBatchRecords(count: number, csvContent?: string): ParsedClaimRecord[] {
    if (csvContent && csvContent.trim().length > 0) {
      const lines = csvContent.trim().split('\n');
      const records: ParsedClaimRecord[] = [];

      // Skip header line
      for (let i = 1; i < lines.length; i++) {
        const line = lines[i].trim();
        if (!line) continue;
        const parts = line.split(',');
        if (parts.length >= 5) {
          const claimId = parts[0]?.replace(/"/g, '').trim() || `CLM-${i}`;
          const customerName = parts[1]?.replace(/"/g, '').trim() || `Customer ${i}`;
          const productModel = parts[2]?.replace(/"/g, '').trim() || 'WM-420 Smart Front-Load Washer';
          const serialNumber = parts[3]?.replace(/"/g, '').trim() || `SN-${i}`;
          const batchNumber = parts[4]?.replace(/"/g, '').trim() || 'B26-04';
          const purchaseDate = parts[5]?.replace(/"/g, '').trim() || '2026-01-10';
          const diagnosticCode = parts[6]?.replace(/"/g, '').trim() || 'E17';
          const fault = this.identifyFault(diagnosticCode, parts[7] || '', productModel);

          records.push({
            claimId,
            customerName,
            productModel,
            serialNumber,
            batchNumber,
            purchaseDate,
            diagnosticCode: diagnosticCode || fault.faultCode,
            componentName: fault.componentName,
            faultCategory: fault.category,
          });
        }
      }

      if (records.length > 0) return records;
    }

    // Generate deterministic records matching realistic historical claims dataset
    const records: ParsedClaimRecord[] = [];
    const targetCount = count || 1250;

    // Component distributions (105 bearing, 48 inverter, 58 heater, 26 lidar, rest general non-bearing)
    const bearingCount = Math.round(targetCount * 0.084); // exactly 105 (8.4%)
    const inverterCount = Math.round(targetCount * 0.038); // 48 (3.8%)
    const heaterCount = Math.round(targetCount * 0.046); // 58 (4.6%)
    const lidarCount = Math.round(targetCount * 0.021); // 26 (2.1%)

    for (let i = 0; i < targetCount; i++) {
      let productModel = 'WM-420 Smart Front-Load Washer';
      let batchNumber = 'B26-04';
      let diagnosticCode = 'E17';
      let componentName = 'Drum Drive Bearing Unit';
      let faultCategory = 'MECHANICAL';

      if (i < bearingCount) {
        productModel = 'WM-420 Smart Front-Load Washer';
        batchNumber = 'B26-04';
        diagnosticCode = 'E17';
        componentName = 'Drum Drive Bearing Unit';
        faultCategory = 'MECHANICAL';
      } else if (i < bearingCount + inverterCount) {
        productModel = 'WM-420 Smart Front-Load Washer';
        batchNumber = 'B26-02';
        diagnosticCode = 'F04';
        componentName = 'Motor Inverter Controller';
        faultCategory = 'ELECTRICAL';
      } else if (i < bearingCount + inverterCount + heaterCount) {
        productModel = 'DW-800 Dishwasher Ultra';
        batchNumber = 'B25-11';
        diagnosticCode = 'H02';
        componentName = 'Heating Element Relay';
        faultCategory = 'ELECTRICAL';
      } else if (i < bearingCount + inverterCount + heaterCount + lidarCount) {
        productModel = 'ROBO-VAC X9 Robotic Vacuum';
        batchNumber = 'B25-08';
        diagnosticCode = 'LDR-09';
        componentName = 'Optical LiDAR Mirror Seal';
        faultCategory = 'OPTICAL';
      } else {
        const mod = i % 4;
        if (mod === 0) {
          productModel = 'WM-420 Smart Front-Load Washer';
          batchNumber = 'B26-04';
          diagnosticCode = 'D01';
          componentName = 'Drain Pump Assembly';
          faultCategory = 'MECHANICAL';
        } else if (mod === 1) {
          productModel = 'DW-800 Dishwasher Ultra';
          batchNumber = 'B25-11';
          diagnosticCode = 'S03';
          componentName = 'Spray Arm Valve Diverter';
          faultCategory = 'MECHANICAL';
        } else if (mod === 2) {
          productModel = 'OLED-65X Pro Vision Display';
          batchNumber = 'B26-01';
          diagnosticCode = 'PWR-02';
          componentName = 'Internal Power Supply Unit';
          faultCategory = 'ELECTRICAL';
        } else {
          productModel = 'ROBO-VAC X9 Robotic Vacuum';
          batchNumber = 'B25-08';
          diagnosticCode = 'MOT-01';
          componentName = 'Left Drive Wheel Motor';
          faultCategory = 'MECHANICAL';
        }
      }

      records.push({
        claimId: `CLM-HIST-${1000 + i}`,
        customerName: `Customer ${i + 1}`,
        productModel,
        serialNumber: `SN-${productModel.slice(0, 3)}-${10000 + i}`,
        batchNumber,
        purchaseDate: '2026-01-15',
        diagnosticCode,
        componentName,
        faultCategory,
      });
    }

    return records;
  }

  private identifyFault(code?: string, complaint = '', model = ''): Fault {
    const c = (code || '').toUpperCase().trim();
    const text = complaint.toLowerCase();

    if (c === 'E17' || text.includes('grinding') || text.includes('bearing') || text.includes('drum')) {
      return {
        id: 'fault-bearing-wm',
        componentName: 'Drum Drive Bearing Unit',
        faultCode: code || 'E17',
        description: 'Micro-fractures and raceway spalling in main drum bearing assembly causing severe grinding during spin cycle.',
        category: 'MECHANICAL',
        severity: 'CRITICAL',
        standardLaborHours: 2.5,
        typicalPartCostUsd: 145.0,
      };
    }

    if (c === 'F04' || text.includes('inverter') || text.includes('motor won\'t spin') || text.includes('tripping breaker')) {
      return {
        id: 'fault-inverter',
        componentName: 'Motor Inverter Control Board',
        faultCode: code || 'F04',
        description: 'IGBT power bridge thermal breakdown resulting in motor driver cutoff.',
        category: 'ELECTRICAL',
        severity: 'CRITICAL',
        standardLaborHours: 1.2,
        typicalPartCostUsd: 220.0,
      };
    }

    if (c === 'H02' || text.includes('not heating') || text.includes('lukewarm') || text.includes('water cold')) {
      return {
        id: 'fault-heater',
        componentName: 'Flow-Through Heating Element',
        faultCode: code || 'H02',
        description: 'Resistive heating coil open-circuit due to localized calcification thermal stress.',
        category: 'ELECTRICAL',
        severity: 'MAJOR',
        standardLaborHours: 1.0,
        typicalPartCostUsd: 85.0,
      };
    }

    if (text.includes('screen') || text.includes('flicker') || text.includes('line on display') || model.includes('OLED')) {
      return {
        id: 'fault-display',
        componentName: 'T-CON Driver Interface Board',
        faultCode: code || 'DSP-01',
        description: 'Intermittent signal dropout on LVDS ribbon connectors producing horizontal banding.',
        category: 'ELECTRICAL',
        severity: 'MAJOR',
        standardLaborHours: 1.5,
        typicalPartCostUsd: 290.0,
      };
    }

    return {
      id: 'fault-general',
      componentName: 'Primary Mechanical Actuator',
      faultCode: code || 'GEN-01',
      description: 'Component failure consistent with operational wear or manufacturing assembly tolerance deviation.',
      category: 'MECHANICAL',
      severity: 'MAJOR',
      standardLaborHours: 1.5,
      typicalPartCostUsd: 110.0,
    };
  }

  private createDefaultWarranty(input: ClaimIntakeInput, status: WarrantyStatus): WarrantyEligibility {
    const purchaseDateObj = new Date(input.purchaseDate || Date.now());
    const expirationDateObj = new Date(purchaseDateObj);
    expirationDateObj.setMonth(expirationDateObj.getMonth() + (input.warrantyPeriodMonths || 24));

    return {
      status,
      purchaseDate: input.purchaseDate,
      warrantyPeriodMonths: input.warrantyPeriodMonths || 24,
      expirationDate: expirationDateObj.toISOString().split('T')[0],
      isWithinPeriod: status === 'VALID',
      proofOfPurchaseVerified: false,
      serialNumberMatchesBatch: false,
      coverageType: 'LIMITED',
      voidConditionsDetected: [],
    };
  }
}
