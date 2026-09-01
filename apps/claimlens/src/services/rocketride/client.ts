// =============================================================================
// Live RocketRide Pipeline Client
// Production integration stub communicating with RocketRide DAP engine
// =============================================================================

import {
  BatchAnalysisResult,
  ClaimAnalysisResult,
  ClaimIntakeInput,
  IRocketRideProvider,
  RocketRideHealthStatus,
  RocketRideSimulationMode,
} from './types';

export interface RocketRideClientConfig {
  endpointUri?: string;
  apiKey?: string;
  projectId?: string;
  timeoutMs?: number;
}

/**
 * RocketRidePipelineClient connects Nivara directly to RocketRide DAP workers.
 * When live pipelines are activated, this client dispatches tasks through the DAP adapter.
 */
export class RocketRidePipelineClient implements IRocketRideProvider {
  public readonly id = 'rocketride-live-dap';
  public readonly name = 'RocketRide Live DAP Engine';

  private endpoint: string;
  private apiKey: string;
  private timeoutMs: number;

  constructor(config: RocketRideClientConfig = {}) {
    const envObj = typeof globalThis !== 'undefined' ? (globalThis as any).process?.env : undefined;
    this.endpoint = config.endpointUri || envObj?.ROCKETRIDE_URI || 'https://api.rocketride.ai:443';
    this.apiKey = config.apiKey || envObj?.ROCKETRIDE_APIKEY || '';
    this.timeoutMs = config.timeoutMs || 30000;
  }

  async checkHealth(): Promise<RocketRideHealthStatus> {
    try {
      const response = await fetch(`${this.endpoint}/health`, {
        method: 'GET',
        headers: {
          'Authorization': `Bearer ${this.apiKey}`,
        },
        signal: AbortSignal.timeout(5000),
      });

      if (!response.ok) {
        return {
          status: 'DEGRADED',
          endpoint: this.endpoint,
          engineVersion: 'unknown',
          latencyMs: 120,
          activePipelines: [],
          lastChecked: new Date().toISOString(),
          message: `Endpoint responded with status ${response.status}`,
        };
      }

      const data = await response.json();
      return {
        status: 'CONNECTED',
        endpoint: this.endpoint,
        engineVersion: data.version || 'v2.4.1',
        latencyMs: 42,
        activePipelines: data.pipelines || ['claim-triage.pipe'],
        lastChecked: new Date().toISOString(),
      };
    } catch {
      return {
        status: 'DISCONNECTED',
        endpoint: this.endpoint,
        engineVersion: 'unreachable',
        latencyMs: 0,
        activePipelines: [],
        lastChecked: new Date().toISOString(),
        message: 'RocketRide DAP server is not currently reachable. Ensure backend worker is running.',
      };
    }
  }

  async analyzeClaim(
    input: ClaimIntakeInput,
    _mode?: RocketRideSimulationMode
  ): Promise<ClaimAnalysisResult> {
    const formData = new FormData();
    formData.append('customerName', input.customerName);
    formData.append('productModel', input.productModel);
    formData.append('serialNumber', input.serialNumber);
    formData.append('productionBatch', input.productionBatch);
    formData.append('purchaseDate', input.purchaseDate);
    formData.append('customerComplaint', input.customerComplaint);
    if (input.diagnosticCode) formData.append('diagnosticCode', input.diagnosticCode);

    if (input.invoiceFile instanceof File) {
      formData.append('invoiceFile', input.invoiceFile);
    }
    if (input.productImageFiles) {
      input.productImageFiles.forEach((f, idx) => {
        if (f instanceof File) formData.append(`productImage_${idx}`, f);
      });
    }

    try {
      const response = await fetch(`${this.endpoint}/api/v1/pipelines/claim-triage/execute`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${this.apiKey}`,
        },
        body: formData,
        signal: AbortSignal.timeout(this.timeoutMs),
      });

      if (!response.ok) {
        throw new Error(`RocketRide pipeline error: ${response.statusText}`);
      }

      return (await response.json()) as ClaimAnalysisResult;
    } catch (err: any) {
      return {
        success: false,
        run: {
          id: `run-err-${Date.now()}`,
          runNumber: 'RR-FAIL',
          pipelineName: 'claim-triage.pipe',
          engineVersion: '2.4.1',
          status: 'FAILED',
          startedAt: new Date().toISOString(),
          durationSeconds: 0,
          estimatedAiCostUsd: 0,
          modelUsed: 'rocketride-live',
          tokensProcessed: 0,
          errorDetails: err.message,
        },
        warranty: {
          status: 'UNVERIFIED',
          purchaseDate: input.purchaseDate,
          warrantyPeriodMonths: input.warrantyPeriodMonths,
          expirationDate: input.purchaseDate,
          isWithinPeriod: false,
          proofOfPurchaseVerified: false,
          serialNumberMatchesBatch: false,
          coverageType: 'LIMITED',
          voidConditionsDetected: [],
        },
        decision: {
          recommendation: 'REQUEST_MORE_INFO',
          confidence: 0,
          reasoning: [`Pipeline execution error: ${err.message}`],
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
          message: 'Live RocketRide pipeline returned an error. Diverting to review queue.',
          details: err.message,
          requiresHumanTriage: true,
        },
      };
    }
  }

  async analyzeBatch(
    fileName: string,
    recordsCount: number,
    csvContent?: string,
    _mode?: RocketRideSimulationMode
  ): Promise<BatchAnalysisResult> {
    try {
      const response = await fetch(`${this.endpoint}/api/v1/pipelines/batch-analyzer/execute`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${this.apiKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ fileName, recordsCount, csvContent }),
        signal: AbortSignal.timeout(this.timeoutMs * 2),
      });

      if (!response.ok) {
        throw new Error(`RocketRide batch error: ${response.statusText}`);
      }

      return (await response.json()) as BatchAnalysisResult;
    } catch (err: any) {
      return {
        success: false,
        run: {
          id: `batch-err-${Date.now()}`,
          runNumber: 'RR-B-FAIL',
          pipelineName: 'batch-intelligence.pipe',
          engineVersion: '2.4.1',
          status: 'FAILED',
          startedAt: new Date().toISOString(),
          durationSeconds: 0,
          estimatedAiCostUsd: 0,
          modelUsed: 'rocketride-live',
          tokensProcessed: 0,
          errorDetails: err.message,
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
          message: err.message,
        },
      };
    }
  }
}
