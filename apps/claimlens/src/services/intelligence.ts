// =============================================================================
// Product Fault Intelligence Service
// Encapsulates batch anomaly calculations and failure baseline statistics
// =============================================================================

import { Batch, Claim, ProductAlert } from '../types';

export interface BatchDefectMetrics {
  batchNumber: string;
  productModel: string;
  componentName: string;
  totalUnitsManufactured: number;
  observedDefectCount: number;
  observedFailureRate: number; // percentage, e.g. 8.4%
  historicalBaselineRate: number; // percentage, e.g. 2.1%
  multiplier: number; // e.g. 4.0x
  status: 'POTENTIAL_BATCH_DEFECT' | 'CONFIRMED_ANOMALY' | 'UNDER_INVESTIGATION' | 'RESOLVED';
  severity: 'CRITICAL' | 'HIGH' | 'MEDIUM' | 'LOW';
  recallRiskScore: number; // 0-100
}

export interface ModelFailureDistribution {
  productModel: string;
  totalClaims: number;
  topComponent: string;
  highestDefectRate: number;
  averageTurnaroundDays: number;
  totalWarrantyCostUsd: number;
}

export class ProductIntelligenceService {
  /**
   * Calculates anomaly metrics for a given batch and component.
   * Compares observed claim frequency against historical engineering baseline.
   */
  static calculateBatchAnomaly(
    batchNumber: string,
    productModel: string,
    componentName: string,
    observedDefects: number,
    unitsProduced: number,
    baselineRate: number
  ): BatchDefectMetrics {
    const rawRate = unitsProduced > 0 ? (observedDefects / unitsProduced) * 100 : 0;
    const observedFailureRate = +rawRate.toFixed(2);
    const multiplier = baselineRate > 0 ? +(observedFailureRate / baselineRate).toFixed(1) : 1.0;

    let status: BatchDefectMetrics['status'] = 'RESOLVED';
    let severity: BatchDefectMetrics['severity'] = 'LOW';
    let recallRiskScore = Math.min(100, Math.round(multiplier * 22));

    if (multiplier >= 3.0) {
      status = 'POTENTIAL_BATCH_DEFECT';
      severity = 'CRITICAL';
      recallRiskScore = Math.min(100, 85 + Math.round(multiplier * 3));
    } else if (multiplier >= 2.0) {
      status = 'CONFIRMED_ANOMALY';
      severity = 'HIGH';
      recallRiskScore = 65;
    } else if (multiplier >= 1.4) {
      status = 'UNDER_INVESTIGATION';
      severity = 'MEDIUM';
      recallRiskScore = 40;
    }

    return {
      batchNumber,
      productModel,
      componentName,
      totalUnitsManufactured: unitsProduced,
      observedDefectCount: observedDefects,
      observedFailureRate,
      historicalBaselineRate: baselineRate,
      multiplier,
      status,
      severity,
      recallRiskScore,
    };
  }

  /**
   * Evaluates active claims against production batches to compute live anomalies.
   */
  static computeLiveAlerts(claims: Claim[], batches: Batch[]): ProductAlert[] {
    const alerts: ProductAlert[] = [];

    // Pre-configured engineering baseline definitions
    const baselines: Record<string, { component: string; code: string; baseline: number }> = {
      'WM-420': { component: 'Drum Drive Bearing Unit', code: 'E17', baseline: 2.1 },
      'DW-800': { component: 'Heating Element Relay', code: 'H02', baseline: 1.8 },
      'OLED-65X': { component: 'T-CON Driver Interface Board', code: 'DSP-01', baseline: 1.2 },
      'ROBO-VAC-X9': { component: 'Optical LiDAR Mirror Seal', code: 'LDR-09', baseline: 1.5 },
    };

    for (const batch of batches) {
      const modelKey = Object.keys(baselines).find((k) => batch.productModel.includes(k));
      if (!modelKey) continue;

      const baselineConfig = baselines[modelKey];
      const batchClaims = claims.filter((c) => c.productionBatch === batch.batchNumber);
      const componentClaims = batchClaims.filter(
        (c) => c.detectedFault?.componentName.toLowerCase() === baselineConfig.component.toLowerCase() ||
               c.diagnosticCode === baselineConfig.code
      );

      const metrics = this.calculateBatchAnomaly(
        batch.batchNumber,
        batch.productModel,
        baselineConfig.component,
        Math.max(batch.reportedDefectsCount, componentClaims.length),
        batch.totalUnitsManufactured,
        baselineConfig.baseline
      );

      if (metrics.multiplier >= 1.5) {
        alerts.push({
          id: `alert-${batch.batchNumber}-${metrics.componentName.replace(/\s+/g, '-').toLowerCase()}`,
          productModel: batch.productModel,
          batchNumber: batch.batchNumber,
          componentName: metrics.componentName,
          faultCode: baselineConfig.code,
          failureRate: metrics.observedFailureRate,
          historicalBaseline: metrics.historicalBaselineRate,
          multiplier: metrics.multiplier,
          status: metrics.status,
          affectedClaimCount: metrics.observedDefectCount,
          detectedAt: new Date().toISOString(),
          summary: `${metrics.componentName} failure rate of ${metrics.observedFailureRate}% exceeds baseline (${metrics.historicalBaselineRate}%) by ${metrics.multiplier}x across production run ${batch.batchNumber}.`,
          riskLevel: metrics.severity === 'CRITICAL' ? 'CRITICAL' : metrics.severity === 'HIGH' ? 'HIGH' : 'MEDIUM',
        });
      }
    }

    return alerts;
  }

  /**
   * Generates model breakdown metrics from claim database.
   */
  static computeModelDistribution(claims: Claim[]): ModelFailureDistribution[] {
    const models = Array.from(new Set(claims.map((c) => c.product.model)));

    return models.map((model) => {
      const modelClaims = claims.filter((c) => c.product.model === model);
      const totalWarrantyCost = modelClaims.reduce((acc, c) => acc + (c.aiDecision.estimatedCostUsd || 0), 0);

      // Find top component
      const componentCounts: Record<string, number> = {};
      modelClaims.forEach((c) => {
        const comp = c.detectedFault?.componentName || 'General Assembly';
        componentCounts[comp] = (componentCounts[comp] || 0) + 1;
      });

      let topComponent = 'Unknown';
      let maxCount = 0;
      Object.entries(componentCounts).forEach(([comp, cnt]) => {
        if (cnt > maxCount) {
          maxCount = cnt;
          topComponent = comp;
        }
      });

      return {
        productModel: model,
        totalClaims: modelClaims.length,
        topComponent,
        highestDefectRate: modelClaims.length > 0 ? +((maxCount / modelClaims.length) * 100).toFixed(1) : 0,
        averageTurnaroundDays: 3.2,
        totalWarrantyCostUsd: totalWarrantyCost,
      };
    });
  }
}
