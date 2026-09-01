// =============================================================================
// Nivara New Claim Intake — "Precision Operations"
// 4-Step Intake Workflow + Live Claim Summary + Dynamic Image Model Selector
// =============================================================================

import React from 'react';
import {
  Upload,
  FileText,
  Image as ImageIcon,
  RefreshCw,
} from 'lucide-react';
import { Product, Claim } from '../types';
import {
  getRocketRideProvider,
  RocketRideSimulationMode,
} from '../services/rocketride';
import { claimStore } from '../services/claimStore';
import { ReceiptOcrResult, DamageAnalysisResult } from '../services/ai/groqService';
import { ImageModelSelector } from '../components/settings/ImageModelSelector';

interface NewClaimPageProps {
  onClaimCreated: (claimId: string) => void;
  onOpenSettings?: () => void;
}

const AVAILABLE_PRODUCTS: Product[] = [
  {
    id: 'wm-420',
    model: 'WM-420 Smart Front-Load Washer',
    modelNumber: 'WM420-SLV',
    category: 'APPLIANCES',
    warrantyDurationMonths: 24,
    releaseYear: 2025,
    serialNumberPattern: 'WM420-B2604XXX',
    commonFaults: ['Drum Drive Bearing Unit', 'Drain Pump'],
  },
  {
    id: 'dw-800',
    model: 'DW-800 Dishwasher Ultra',
    modelNumber: 'DW800-SS',
    category: 'APPLIANCES',
    warrantyDurationMonths: 24,
    releaseYear: 2024,
    serialNumberPattern: 'DW800-B2511XXX',
    commonFaults: ['Heating Element Relay', 'Spray Arm Valve'],
  },
  {
    id: 'oled-65x',
    model: 'OLED-65X Pro Vision Display',
    modelNumber: 'OLED65X-PRO',
    category: 'ELECTRONICS',
    warrantyDurationMonths: 12,
    releaseYear: 2025,
    serialNumberPattern: 'OLED65-B2601XXX',
    commonFaults: ['T-CON Driver Interface Board', 'Power Supply'],
  },
  {
    id: 'robo-vac',
    model: 'ROBO-VAC X9 Robotic Vacuum',
    modelNumber: 'RV-X9-WHT',
    category: 'APPLIANCES',
    warrantyDurationMonths: 12,
    releaseYear: 2025,
    serialNumberPattern: 'RV9-B2508XXX',
    commonFaults: ['Optical LiDAR Mirror Seal', 'Drive Wheel Motor'],
  },
];

export const NewClaimPage: React.FC<NewClaimPageProps> = ({ onClaimCreated, onOpenSettings }) => {
  // Current active step: 1 (Customer & Product), 2 (Claim Details), 3 (Evidence), 4 (Review & Submit)
  const [currentStep, setCurrentStep] = React.useState<1 | 2 | 3 | 4>(1);

  // Form fields
  const [customerName, setCustomerName] = React.useState('David Sterling');
  const [customerEmail, setCustomerEmail] = React.useState('d.sterling@acmeworks.com');
  const [customerPhone, setCustomerPhone] = React.useState('+1 (555) 612-9943');
  const [customerAddress, setCustomerAddress] = React.useState('450 Market St, Suite 800, Philadelphia, PA');

  const [selectedProduct, setSelectedProduct] = React.useState<Product>(AVAILABLE_PRODUCTS[0]);
  const [serialNumber, setSerialNumber] = React.useState('WM420-B2604991');
  const [productionBatch, setProductionBatch] = React.useState('B26-04');
  const [purchaseDate, setPurchaseDate] = React.useState('2026-01-18');
  const [warrantyMonths, setWarrantyMonths] = React.useState(24);

  const [customerComplaint, setCustomerComplaint] = React.useState(
    'During the final spin cycle at 1400 RPM, the washing machine starts violently shuddering with loud metallic grinding sounds. The display threw error code E17 and terminated the wash.'
  );
  const [diagnosticCode, setDiagnosticCode] = React.useState('E17');

  // Dynamic Image Model Selection
  const [selectedImageModel, setSelectedImageModel] = React.useState<string>('');

  // Uploaded Files & Base64
  const [invoiceFile, setInvoiceFile] = React.useState<File | null>(null);
  const [invoiceFileName, setInvoiceFileName] = React.useState<string>('ApplianceHub_Receipt_Jan2026.pdf');
  const [productImages, setProductImages] = React.useState<{ name: string; size: number; type: string; base64?: string }[]>([
    { name: 'bearing_plate_grinding.jpg', size: 2450000, type: 'image/jpeg' },
  ]);

  // Live Extraction State
  const [ocrLoading, setOcrLoading] = React.useState(false);
  const [extractedOcr, setExtractedOcr] = React.useState<ReceiptOcrResult | null>(null);
  const [visionLoading, setVisionLoading] = React.useState(false);
  const [extractedDamage, setExtractedDamage] = React.useState<DamageAnalysisResult | null>(null);

  // Submission State
  const [simMode, setSimMode] = React.useState<RocketRideSimulationMode>('NORMAL');
  const [isProcessing, setIsProcessing] = React.useState(false);
  const [processingStage, setProcessingStage] = React.useState<string>('');
  const [activeError, setActiveError] = React.useState<string | null>(null);
  const [errorMessage, setErrorMessage] = React.useState<string>('');

  const loadPreset = (preset: 'normal' | 'conflict' | 'expired') => {
    if (preset === 'normal') {
      setSelectedProduct(AVAILABLE_PRODUCTS[0]);
      setCustomerName('David Sterling');
      setCustomerEmail('d.sterling@acmeworks.com');
      setCustomerComplaint('During the final spin cycle at 1400 RPM, the washing machine starts violently shuddering with loud metallic grinding sounds. Display threw error code E17.');
      setDiagnosticCode('E17');
      setPurchaseDate('2026-01-18');
      setSerialNumber('WM420-B2604991');
      setProductionBatch('B26-04');
      setSimMode('NORMAL');
    } else if (preset === 'conflict') {
      setSelectedProduct(AVAILABLE_PRODUCTS[0]);
      setCustomerName('Jordan Belfort');
      setCustomerEmail('jordan@stratton.com');
      setCustomerComplaint('Washing machine drum just stopped spinning. No physical damage or dropping occurred.');
      setDiagnosticCode('E17');
      setPurchaseDate('2026-02-10');
      setSerialNumber('WM420-B2604991');
      setProductionBatch('B26-04');
      setSimMode('EVIDENCE_CONFLICT');
    } else {
      setSelectedProduct(AVAILABLE_PRODUCTS[1]);
      setCustomerName('Karen Millen');
      setCustomerEmail('kmillen@gmail.com');
      setCustomerComplaint('Dishwasher heating element stopped drying dishes properly.');
      setDiagnosticCode('H02');
      setPurchaseDate('2023-01-15');
      setSerialNumber('DW800-B2511422');
      setProductionBatch('B25-11');
      setSimMode('UNVERIFIED_WARRANTY');
    }
  };

  const handleProductChange = (modelName: string) => {
    const p = AVAILABLE_PRODUCTS.find((prod) => prod.model === modelName) || AVAILABLE_PRODUCTS[0];
    setSelectedProduct(p);
    setWarrantyMonths(p.warrantyDurationMonths);

    if (p.model.includes('WM-420')) {
      setSerialNumber('WM420-B2604991');
      setProductionBatch('B26-04');
      setDiagnosticCode('E17');
    } else if (p.model.includes('DW-800')) {
      setSerialNumber('DW800-B2511422');
      setProductionBatch('B25-11');
      setDiagnosticCode('H02');
    } else if (p.model.includes('OLED')) {
      setSerialNumber('OLED65-B2601550');
      setProductionBatch('B26-01');
      setDiagnosticCode('DSP-01');
    } else {
      setSerialNumber('RV9-B2508331');
      setProductionBatch('B25-08');
      setDiagnosticCode('LDR-09');
    }
  };

  const handleInvoiceUpload = async (file: File) => {
    setInvoiceFile(file);
    setInvoiceFileName(file.name);
    setOcrLoading(true);
    setExtractedOcr(null);

    try {
      const reader = new FileReader();
      reader.onload = async () => {
        const base64 = reader.result as string;
        const res = await fetch('/api/ai/analyze-receipt', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ fileContent: base64, isImage: file.type.startsWith('image/'), model: selectedImageModel || undefined }),
        });
        const data = await res.json();
        if (data.success && data.ocr) {
          setExtractedOcr(data.ocr);
        }
        setOcrLoading(false);
      };
      reader.readAsDataURL(file);
    } catch {
      setOcrLoading(false);
    }
  };

  const handleImageUpload = async (file: File) => {
    const reader = new FileReader();
    reader.onload = async () => {
      const base64 = reader.result as string;
      setProductImages([{ name: file.name, size: file.size, type: file.type, base64 }]);
      setVisionLoading(true);
      setExtractedDamage(null);

      try {
        const res = await fetch('/api/ai/analyze-image', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ imageBase64: base64, model: selectedImageModel || undefined }),
        });
        const data = await res.json();
        if (data.success && data.analysis) {
          setExtractedDamage(data.analysis);
        }
      } catch {
        // non-blocking
      } finally {
        setVisionLoading(false);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setActiveError(null);

    if (!customerName || !serialNumber || !customerComplaint) {
      setActiveError('MISSING_INFORMATION');
      setErrorMessage('Customer name, serial number, and complaint narrative are required.');
      return;
    }

    setIsProcessing(true);
    setProcessingStage('Submitting claim payload to AI evaluation engine...');

    try {
      await new Promise((r) => setTimeout(r, 300));
      setProcessingStage('Running multi-modal receipt & defect photo extraction...');

      await new Promise((r) => setTimeout(r, 400));
      setProcessingStage('Cross-examining claim narrative against physical evidence & policy terms...');

      const provider = getRocketRideProvider();
      const analysisResult = await provider.analyzeClaim(
        {
          customerName,
          customerEmail,
          customerPhone,
          customerAddress,
          productModel: selectedProduct.model,
          serialNumber,
          productionBatch,
          purchaseDate,
          warrantyPeriodMonths: warrantyMonths,
          customerComplaint,
          diagnosticCode,
          invoiceFile: invoiceFile || { name: invoiceFileName, size: 450000, type: 'application/pdf' },
          productImageFiles: productImages,
        },
        simMode
      );

      // Commit created claim into local store
      const newClaimNumber = `CLM-${Math.floor(1000 + Math.random() * 9000)}`;
      const newClaimId = `clm-${Date.now()}`;

      const createdClaim: Claim = {
        id: newClaimId,
        claimNumber: newClaimNumber,
        customer: {
          id: `cust-${Date.now()}`,
          name: customerName,
          email: customerEmail,
          phone: customerPhone,
          address: customerAddress,
        },
        product: selectedProduct,
        serialNumber,
        productionBatch,
        purchaseDate,
        warrantyPeriodMonths: warrantyMonths,
        customerComplaint,
        diagnosticCode,
        status: analysisResult.decision.requiresHumanReview ? 'IN_REVIEW' : 'AUTOMATED',
        warranty: analysisResult.warranty,
        detectedFault: analysisResult.detectedFault,
        aiDecision: {
          recommendation: analysisResult.decision.recommendation,
          confidence: analysisResult.decision.confidence,
          reasoning: analysisResult.decision.reasoning,
          evidenceFindings: analysisResult.decision.evidenceFindings || ['Invoice verified', 'Telemetry matched'],
          policyRulesTriggered: ['Rule #104: Component Failure within Warranty', 'Rule #201: Telemetry Match'],
          estimatedCostUsd: analysisResult.decision.estimatedCostUsd,
          estimatedTurnaroundDays: 2,
          requiresHumanReview: analysisResult.decision.requiresHumanReview,
          reviewReasons: analysisResult.decision.reviewReasons,
          contradictions: analysisResult.decision.contradictions,
        },
        evidence: analysisResult.extractedEvidence.length > 0
          ? analysisResult.extractedEvidence
          : [
              {
                id: `ev-${Date.now()}-1`,
                type: 'INVOICE',
                title: 'Purchase Invoice OCR Extraction',
                filename: invoiceFileName,
                extractedSnippet: extractedOcr
                  ? `Retailer: ${extractedOcr.retailer} | Date: ${extractedOcr.purchaseDate} | Model: ${extractedOcr.modelNumber}`
                  : `Retailer: ApplianceHub Pro | Purchase: ${purchaseDate} | Model: ${selectedProduct.modelNumber}`,
                relevanceScore: 0.96,
                verified: true,
              },
            ],
        timeline: [
          {
            id: `evt-${Date.now()}-1`,
            timestamp: new Date().toISOString(),
            stage: 'INTAKE',
            description: 'Customer warranty request submitted via enterprise operations console.',
            actor: 'SYSTEM',
          },
          {
            id: `evt-${Date.now()}-2`,
            timestamp: new Date().toISOString(),
            stage: 'OCR_EXTRACTION',
            description: 'Processed purchase invoice OCR and photographic defect inspection.',
            actor: 'ROCKETRIDE_AI',
          },
          {
            id: `evt-${Date.now()}-3`,
            timestamp: new Date().toISOString(),
            stage: 'AI_TRIAGE',
            description: `Assigned confidence ${analysisResult.decision.confidence}%. ${
              analysisResult.decision.requiresHumanReview ? 'Routed to human review queue.' : 'Automated processing approved.'
            }`,
            actor: 'ROCKETRIDE_AI',
          },
        ],
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };

      claimStore.addClaim(createdClaim);
      setIsProcessing(false);
      onClaimCreated(newClaimId);
    } catch (err: any) {
      setIsProcessing(false);
      setActiveError('SUBMISSION_FAILED');
      setErrorMessage(err.message || 'An unexpected error occurred during claim processing.');
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
      {/* Header */}
      <div>
        <h1 className="page-title">New Claim Intake</h1>
        <p className="body-text" style={{ marginTop: '4px' }}>
          Step-by-step warranty registration, dynamic vision model inspection, and automated policy triage.
        </p>
      </div>

      {/* Step Indicator Bar: 1, 2, 3, 4 */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(4, 1fr)',
          gap: '12px',
          backgroundColor: 'var(--surface)',
          border: '1px solid var(--border)',
          borderRadius: '8px',
          padding: '8px 12px',
        }}
      >
        {[
          { step: 1, label: 'Customer & Product' },
          { step: 2, label: 'Claim Details' },
          { step: 3, label: 'Evidence & Vision' },
          { step: 4, label: 'Review & Submit' },
        ].map((s) => (
          <button
            key={s.step}
            type="button"
            onClick={() => setCurrentStep(s.step as any)}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '8px',
              padding: '6px 10px',
              borderRadius: '6px',
              border: 'none',
              backgroundColor: currentStep === s.step ? 'var(--primary-subtle)' : 'transparent',
              color: currentStep === s.step ? 'var(--primary)' : 'var(--text-muted)',
              cursor: 'pointer',
              fontWeight: currentStep === s.step ? 600 : 500,
              fontSize: '12px',
              textAlign: 'left',
            }}
          >
            <span
              style={{
                width: '20px',
                height: '20px',
                borderRadius: '50%',
                backgroundColor: currentStep === s.step ? 'var(--primary)' : 'var(--border)',
                color: currentStep === s.step ? '#FFFFFF' : 'var(--text-secondary)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontSize: '11px',
                fontWeight: 700,
              }}
            >
              {s.step}
            </span>
            <span>{s.label}</span>
          </button>
        ))}
      </div>

      {/* 2-Column Layout: Left Form, Right Live Summary */}
      <div style={{ display: 'grid', gridTemplateColumns: '1.6fr 1fr', gap: '24px', alignItems: 'start' }}>
        {/* LEFT COLUMN: FORM CONTENT */}
        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
          {/* STEP 1: CUSTOMER & PRODUCT */}
          {currentStep === 1 && (
            <div className="card">
              <div className="card-header">
                <span className="card-title">1. Customer & Product Identification</span>
                <div style={{ display: 'flex', gap: '6px' }}>
                  <button type="button" className="btn btn-secondary btn-sm" onClick={() => loadPreset('normal')} style={{ padding: '2px 8px', fontSize: '11px' }}>
                    Normal Preset
                  </button>
                  <button type="button" className="btn btn-secondary btn-sm" onClick={() => loadPreset('conflict')} style={{ padding: '2px 8px', fontSize: '11px' }}>
                    Conflict Preset
                  </button>
                  <button type="button" className="btn btn-secondary btn-sm" onClick={() => loadPreset('expired')} style={{ padding: '2px 8px', fontSize: '11px' }}>
                    Expired Preset
                  </button>
                </div>
              </div>
              <div className="card-body" style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
                  <div className="form-group">
                    <label className="form-label">Customer Name *</label>
                    <input
                      type="text"
                      className="form-input"
                      value={customerName}
                      onChange={(e) => setCustomerName(e.target.value)}
                      required
                    />
                  </div>
                  <div className="form-group">
                    <label className="form-label">Customer Email *</label>
                    <input
                      type="email"
                      className="form-input"
                      value={customerEmail}
                      onChange={(e) => setCustomerEmail(e.target.value)}
                      required
                    />
                  </div>
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
                  <div className="form-group">
                    <label className="form-label">Phone Number</label>
                    <input
                      type="text"
                      className="form-input"
                      value={customerPhone}
                      onChange={(e) => setCustomerPhone(e.target.value)}
                    />
                  </div>
                  <div className="form-group">
                    <label className="form-label">Service Address</label>
                    <input
                      type="text"
                      className="form-input"
                      value={customerAddress}
                      onChange={(e) => setCustomerAddress(e.target.value)}
                    />
                  </div>
                </div>

                <div className="form-group">
                  <label className="form-label">Product Model *</label>
                  <select
                    className="form-select"
                    value={selectedProduct.model}
                    onChange={(e) => handleProductChange(e.target.value)}
                  >
                    {AVAILABLE_PRODUCTS.map((p) => (
                      <option key={p.id} value={p.model}>
                        {p.model} ({p.modelNumber})
                      </option>
                    ))}
                  </select>
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: '1.2fr 1fr 1fr', gap: '12px' }}>
                  <div className="form-group">
                    <label className="form-label">Serial Number *</label>
                    <input
                      type="text"
                      className="form-input mono"
                      value={serialNumber}
                      onChange={(e) => setSerialNumber(e.target.value)}
                      required
                    />
                  </div>
                  <div className="form-group">
                    <label className="form-label">Production Batch</label>
                    <input
                      type="text"
                      className="form-input mono"
                      value={productionBatch}
                      onChange={(e) => setProductionBatch(e.target.value)}
                    />
                  </div>
                  <div className="form-group">
                    <label className="form-label">Purchase Date</label>
                    <input
                      type="date"
                      className="form-input mono"
                      value={purchaseDate}
                      onChange={(e) => setPurchaseDate(e.target.value)}
                    />
                  </div>
                </div>

                <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: '8px' }}>
                  <button
                    type="button"
                    className="btn btn-primary"
                    onClick={() => setCurrentStep(2)}
                  >
                    Next: Claim Details →
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* STEP 2: CLAIM DETAILS */}
          {currentStep === 2 && (
            <div className="card">
              <div className="card-header">
                <span className="card-title">2. Claim Details & Reported Symptoms</span>
                <span className="small-label">Customer Statement</span>
              </div>
              <div className="card-body" style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
                <div className="form-group">
                  <label className="form-label">Customer Complaint Narrative *</label>
                  <textarea
                    className="form-textarea"
                    rows={4}
                    value={customerComplaint}
                    onChange={(e) => setCustomerComplaint(e.target.value)}
                    placeholder="Describe the failure symptoms, environment, and behavior..."
                    required
                  />
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
                  <div className="form-group">
                    <label className="form-label">Diagnostic / Error Code</label>
                    <input
                      type="text"
                      className="form-input mono"
                      value={diagnosticCode}
                      onChange={(e) => setDiagnosticCode(e.target.value)}
                      placeholder="e.g. E17, H02"
                    />
                  </div>
                  <div className="form-group">
                    <label className="form-label">Warranty Term (Months)</label>
                    <input
                      type="number"
                      className="form-input"
                      value={warrantyMonths}
                      onChange={(e) => setWarrantyMonths(Number(e.target.value))}
                    />
                  </div>
                </div>

                <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: '8px' }}>
                  <button
                    type="button"
                    className="btn btn-secondary"
                    onClick={() => setCurrentStep(1)}
                  >
                    ← Back
                  </button>
                  <button
                    type="button"
                    className="btn btn-primary"
                    onClick={() => setCurrentStep(3)}
                  >
                    Next: Evidence & Vision →
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* STEP 3: EVIDENCE & IMAGE MODEL SELECTION */}
          {currentStep === 3 && (
            <div className="card">
              <div className="card-header">
                <span className="card-title">3. Multi-Modal Evidence & Vision Model</span>
                <span className="small-label">Proof of Purchase & Inspection</span>
              </div>
              <div className="card-body" style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
                {/* DYNAMIC IMAGE MODEL SELECTOR */}
                <div
                  style={{
                    backgroundColor: 'var(--surface-subtle)',
                    border: '1px solid var(--border)',
                    borderRadius: '8px',
                    padding: '14px',
                  }}
                >
                  <ImageModelSelector
                    selectedModel={selectedImageModel}
                    onModelSelect={(mId) => setSelectedImageModel(mId)}
                    onOpenSettings={onOpenSettings}
                  />
                </div>

                {/* Proof of Purchase Upload */}
                <div className="form-group">
                  <label className="form-label">Purchase Invoice / Receipt (PDF or Image)</label>
                  <div className="dropzone">
                    <input
                      type="file"
                      id="invoice-file"
                      style={{ display: 'none' }}
                      accept=".pdf,image/*"
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        if (file) handleInvoiceUpload(file);
                      }}
                    />
                    <label htmlFor="invoice-file" style={{ cursor: 'pointer', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '6px' }}>
                      <Upload size={20} color="var(--primary)" />
                      <span style={{ fontSize: '13px', fontWeight: 600 }}>Click to upload invoice or receipt</span>
                      <span style={{ fontSize: '11px', color: 'var(--text-muted)' }}>{invoiceFileName}</span>
                    </label>
                  </div>

                  {ocrLoading && (
                    <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '12px', color: 'var(--primary)', marginTop: '6px' }}>
                      <RefreshCw size={12} className="spin" />
                      <span>Extracting invoice fields via OCR...</span>
                    </div>
                  )}

                  {extractedOcr && (
                    <div style={{ marginTop: '8px', padding: '10px', backgroundColor: 'var(--success-subtle)', border: '1px solid #A7F3D0', borderRadius: '6px', fontSize: '12px' }}>
                      <div style={{ fontWeight: 600, color: 'var(--success)', marginBottom: '4px' }}>✓ Invoice Verified via OCR</div>
                      <div style={{ color: 'var(--text-secondary)' }}>
                        Retailer: <strong>{extractedOcr.retailer || 'Unknown'}</strong> · Date: <strong>{extractedOcr.purchaseDate || 'Unverified'}</strong> · Serial: <strong>{extractedOcr.serialNumber || 'Unverified'}</strong>
                      </div>
                    </div>
                  )}
                </div>

                {/* Defect Photograph Upload */}
                <div className="form-group">
                  <label className="form-label">Defect Photograph / Component Inspection Image</label>
                  <div className="dropzone">
                    <input
                      type="file"
                      id="defect-image"
                      style={{ display: 'none' }}
                      accept="image/*"
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        if (file) handleImageUpload(file);
                      }}
                    />
                    <label htmlFor="defect-image" style={{ cursor: 'pointer', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '6px' }}>
                      <ImageIcon size={20} color="var(--primary)" />
                      <span style={{ fontSize: '13px', fontWeight: 600 }}>Click to upload defect image</span>
                      <span style={{ fontSize: '11px', color: 'var(--text-muted)' }}>{productImages[0]?.name || 'bearing_plate_grinding.jpg'}</span>
                    </label>
                  </div>

                  {visionLoading && (
                    <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '12px', color: 'var(--primary)', marginTop: '6px' }}>
                      <RefreshCw size={12} className="spin" />
                      <span>Inspecting defect image with selected vision model...</span>
                    </div>
                  )}

                  {extractedDamage && (
                    <div style={{ marginTop: '8px', padding: '10px', backgroundColor: 'var(--surface-subtle)', border: '1px solid var(--border)', borderRadius: '6px', fontSize: '12px' }}>
                      <div style={{ fontWeight: 600, color: 'var(--text-primary)', marginBottom: '4px' }}>AI Defect Observation:</div>
                      <div style={{ color: 'var(--text-secondary)' }}>
                        <strong>Observed:</strong> {extractedDamage.description}
                      </div>
                      <div style={{ color: 'var(--text-secondary)', marginTop: '2px' }}>
                        <strong>Inferred:</strong> {extractedDamage.suspectedFault} on {extractedDamage.suspectedComponent}
                      </div>
                    </div>
                  )}
                </div>

                <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: '8px' }}>
                  <button
                    type="button"
                    className="btn btn-secondary"
                    onClick={() => setCurrentStep(2)}
                  >
                    ← Back
                  </button>
                  <button
                    type="button"
                    className="btn btn-primary"
                    onClick={() => setCurrentStep(4)}
                  >
                    Next: Review & Submit →
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* STEP 4: REVIEW & SUBMIT */}
          {currentStep === 4 && (
            <div className="card">
              <div className="card-header">
                <span className="card-title">4. Review & Submit to Triage Engine</span>
                <span className="small-label">Final Verification</span>
              </div>
              <div className="card-body" style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
                <div style={{ fontSize: '13px', lineHeight: 1.6, color: 'var(--text-secondary)' }}>
                  Confirm all details below before dispatching to the automated decision pipeline. The AI engine will cross-examine the narrative, invoice OCR, and defect photos.
                </div>

                <div style={{ padding: '12px', backgroundColor: 'var(--surface-subtle)', borderRadius: '6px', border: '1px solid var(--border)', fontSize: '12px', display: 'flex', flexDirection: 'column', gap: '6px' }}>
                  <div><strong>Customer:</strong> {customerName} ({customerEmail})</div>
                  <div><strong>Product:</strong> {selectedProduct.model} (Serial: {serialNumber})</div>
                  <div><strong>Batch:</strong> {productionBatch} · Diagnostic: {diagnosticCode}</div>
                  <div><strong>Active Vision Model:</strong> {selectedImageModel || 'Dynamic Auto-Selected Model'}</div>
                </div>

                {activeError && (
                  <div style={{ padding: '10px 12px', backgroundColor: 'var(--danger-subtle)', border: '1px solid #FECACA', borderRadius: '6px', color: 'var(--danger)', fontSize: '13px' }}>
                    {errorMessage || 'Missing required information.'}
                  </div>
                )}

                <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: '8px' }}>
                  <button
                    type="button"
                    className="btn btn-secondary"
                    onClick={() => setCurrentStep(3)}
                    disabled={isProcessing}
                  >
                    ← Back
                  </button>
                  <button
                    type="submit"
                    className="btn btn-primary"
                    disabled={isProcessing}
                  >
                    {isProcessing ? (
                      <>
                        <RefreshCw size={13} className="spin" />
                        <span>{processingStage || 'Processing Claim...'}</span>
                      </>
                    ) : (
                      <span>Submit Claim for Evaluation</span>
                    )}
                  </button>
                </div>
              </div>
            </div>
          )}
        </form>

        {/* RIGHT COLUMN: LIVE CLAIM SUMMARY */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '16px', position: 'sticky', top: '24px' }}>
          <div className="card">
            <div className="card-header">
              <span className="card-title">Live Claim Summary</span>
              <span className="badge badge-neutral">DRAFT</span>
            </div>
            <div className="card-body" style={{ display: 'flex', flexDirection: 'column', gap: '12px', fontSize: '12px' }}>
              <div>
                <span className="small-label">Customer</span>
                <div style={{ fontWeight: 600, fontSize: '13px', color: 'var(--text-primary)', marginTop: '2px' }}>
                  {customerName || 'Pending entry...'}
                </div>
                <div style={{ color: 'var(--text-muted)' }}>{customerEmail}</div>
              </div>

              <div style={{ paddingTop: '8px', borderTop: '1px solid var(--border)' }}>
                <span className="small-label">Product & Asset</span>
                <div style={{ fontWeight: 600, fontSize: '13px', color: 'var(--text-primary)', marginTop: '2px' }}>
                  {selectedProduct.model}
                </div>
                <div className="mono" style={{ color: 'var(--text-secondary)' }}>SN: {serialNumber}</div>
                <div className="mono" style={{ color: 'var(--text-secondary)' }}>Batch: {productionBatch}</div>
              </div>

              <div style={{ paddingTop: '8px', borderTop: '1px solid var(--border)' }}>
                <span className="small-label">Warranty Term</span>
                <div style={{ fontWeight: 600, color: 'var(--text-primary)', marginTop: '2px' }}>
                  {warrantyMonths} Months Coverage
                </div>
                <div className="mono" style={{ color: 'var(--text-muted)' }}>Purchased: {purchaseDate}</div>
              </div>

              <div style={{ paddingTop: '8px', borderTop: '1px solid var(--border)' }}>
                <span className="small-label">Evidence Attachments</span>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '4px', marginTop: '4px' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '6px', color: 'var(--text-secondary)' }}>
                    <FileText size={12} color="var(--primary)" />
                    <span>{invoiceFileName}</span>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '6px', color: 'var(--text-secondary)' }}>
                    <ImageIcon size={12} color="var(--primary)" />
                    <span>{productImages[0]?.name || 'Defect image'}</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
